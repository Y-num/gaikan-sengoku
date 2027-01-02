import { describe, expect, it } from 'vitest';
import * as B from '../src/saga/bespoke';
import * as F from '../src/saga/fight';
import { depart, newGame, revive, worthOf } from '../src/saga/game';
import { RAR_MAX } from '../src/saga/gear';
import { mulberry32, setRandom } from '../src/saga/rng';
import { SITES, siteTale } from '../src/saga/towns';
import { nextVeil } from '../src/saga/unveil';

describe('冒険地の手ごたえ', () => {
  it('主は同じ敵より強く、段が上がるほど敵も礼も増える', () => {
    setRandom(mulberry32(3)); const s = SITES.find((x) => x.kind === 'boss' && !x.lead?.startsWith('B:'))!; const meet = (lv: number) => { const g = newGame('noa'); depart(g, siteTale(s.id, lv)); return F.startBattle(g, g.trip!.tokens.find((k) => k.boss)!).fighters.filter((f) => f.side === 'foe'); };
    const low = meet(1); expect(low[0]!.lord).toBe(true); expect(low[0]!.name).toMatch(/のあるじ$/); expect(low.slice(1).every((f) => !f.lord)).toBe(true); expect(meet(9)[0]!.max).toBeGreaterThan(low[0]!.max * 2);
    const pay = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((lv) => siteTale(s.id, lv).gold); pay.slice(1).forEach((n, i) => expect(n).toBeGreaterThan(pay[i]!)); expect(pay[8]!).toBeGreaterThan(pay[0]! * 3);
  });
});

describe('注文打ち', () => {
  it('選んだ芯がかならず付き、打たせるほど高くなる。売ってもうけることはできない', () => {
    setRandom(mulberry32(9)); const g = newGame('noa'); g.gold = 1e7; for (const f of B.FORMS) for (const c of B.coresOf(g, f)) { const cost = B.orderCost(g, f); const was = g.gold; const w = B.order(g, f, c.id)!; expect(g.gold).toBe(was - cost); expect(w.mods.find((m) => m.id === c.id)!.n).toBe(c.n); expect(new Set(w.mods.map((m) => m.id)).size).toBe(w.mods.length); expect(w.rar).toBeGreaterThanOrEqual(RAR_MAX - 1); expect(w.hex).toBeUndefined(); expect(worthOf(g, w.id)).toBeLessThan(cost); }
    const a = newGame('noa'); const first = B.orderCost(a, 'bow'); a.orders = 3; expect(B.orderCost(a, 'bow')).toBeGreaterThan(first * 1.5); a.gold = 10; expect(B.order(a, 'bow', B.coresOf(a, 'bow')[0]!.id)).toBeNull(); expect(a.gold).toBe(10);
  });
  it('育った街では、もっと上の品が打てる。数はセーブに残る', () => { const g = newGame('noa'); const low = B.bodyOf(g, 'sword').rank; g.towns[g.at] = 999; g.guild = 9999; expect(B.bodyOf(g, 'sword').rank).toBeGreaterThan(low); g.orders = 4; expect(revive(JSON.parse(JSON.stringify(g)))!.orders).toBe(4); });
  it('頼みの言葉から形を読む。ほかの頼みは読まない', () => { expect(B.readBespoke('弓を注文したい')).toBe('bow'); expect(B.readBespoke('短剣を特注で')).toBe('dagger'); expect(B.readBespoke('注文したい')).toBe('any'); expect(B.readBespoke('剣を鍛えて')).toBeNull(); });
  it('お金も旅も足りないうちは、出会わない', () => { const g = newGame('noa'); for (let i = 0; i < 40; i++) { g.day++; const x = nextVeil(g); expect(x).not.toBe('order'); if (x) g.told[`v:${x}`] = true; } });
});

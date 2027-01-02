import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as G from '../src/saga/game';
import { bestFit, bonusOf, sheetOf } from '../src/saga/grow';
import { CORE, LINES, ORB_MAX, RANK_TOP, SLOTS, SPOT, TRIS, bestOpen, keysOf, openSlot, openSlots, rankFee, rankLock, rankUp, useOrb } from '../src/saga/rank';
import { PERSON } from '../src/saga/people';
import { useItem } from '../src/saga/trip';
import { HEROES, HERO } from '../src/saga/tales';
import { mulberry32, setRandom } from '../src/saga/rng';
import type { Panel } from '../src/saga/types';
import { run, town } from './auto';

beforeEach(() => setRandom(mulberry32(7))); afterEach(() => setRandom(Math.random));
const rich = () => { const g = G.newGame('noa'); g.gold = 99999; g.bag.orb = 20; return { g, m: g.members.noa! }; };

describe('盤の形', () => {
  it('19の場所は重ならず、そろいはどれも3つの別の場所', () => { expect(new Set(SPOT.map(String)).size).toBe(SLOTS); for (const s of [...LINES, ...TRIS]) expect(new Set(s).size).toBe(3); expect(TRIS).toHaveLength(24); expect(LINES).toHaveLength(27); });
});
describe('ランクと拡張の宝珠', () => {
  it('はじめは7スロットで、外がわは開けられない', () => { const { m } = rich(); expect(openSlots(m)).toHaveLength(CORE); expect(openSlot(m, 7)).toBe(false); });
  it('功績とお金がそろうとランクが上がり、スロットを1つ開けられる', () => {
    const { g, m } = rich(); expect(rankUp(g, m)).toBe(false); m.merit = 3; const fee = rankFee(m); g.gold = fee - 1; expect(rankLock(g, m)).toContain('お金'); g.gold = fee; expect(rankUp(g, m)).toBe(true); expect([g.gold, m.merit, m.rank, keysOf(m)]).toEqual([0, 0, 1, 1]);
    expect(openSlot(m, 9)).toBe(true); expect(openSlot(m, 10)).toBe(false); expect(openSlots(m)).toContain(9);
  });
  it('宝珠は持っている数だけ、1人6回まで使える', () => { const { g, m } = rich(); for (let i = 0; i < ORB_MAX; i++) expect(useOrb(g, m)).toBe(true); expect(useOrb(g, m)).toBe(false); expect(g.bag.orb).toBe(20 - ORB_MAX); g.bag.orb = 0; expect(useOrb(g, g.members.garm!)).toBe(false); });
  it('冒険の途中でも道具として使える', () => { const { g, m } = rich(); G.depart(g, HERO.noa!.tales[0]!); expect(useItem(g, 'orb', 'noa')).not.toBeNull(); expect(keysOf(m)).toBe(1); });
  it('ランクと宝珠を最後まで使うと19スロットになり、それ以上は増えない', () => {
    const { g, m } = rich(); m.merit = 999; while (rankUp(g, m)); while (useOrb(g, m)); expect(m.rank).toBe(RANK_TOP); while (keysOf(m)) expect(openSlot(m, bestOpen(m, PERSON.noa!.apt))).toBe(true); expect(new Set(openSlots(m)).size).toBe(SLOTS);
  });
  it('外がわにはめたパネルも能力とそろいに効き、おすすめの候補にもなる', () => {
    const { g, m } = rich(); useOrb(g, m); openSlot(m, 7); const p: Panel = { kind: 'sword', lv: 5 }; const a = sheetOf(m).stats.str; G.setPanel(g, 'noa', p, 7); expect(sheetOf(m).stats.str).toBeGreaterThan(a); m.board[0] = p; m.board[1] = p; const l = bonusOf(m.board).lines; expect(l.some((x) => x.includes(7) && x.includes(0) && x.includes(1))).toBe(true);
    m.board[7] = null; for (let i = 0; i < CORE; i++) m.board[i] = { kind: 'sword', lv: 5 }; expect(bestFit(m, [{ kind: 'heavy', lv: 1 }]).slot).toBe(7);
  });
  it('冒険を果たすと功績がたまり、留守番は半分', () => { const { g } = rich(); G.join(g, 'melchi'); G.join(g, 'tsubame'); G.join(g, 'rufus'); g.party = ['noa', 'garm']; G.depart(g, HERO.noa!.tales[0]!); const was = g.members.melchi!.merit; G.finish(g); expect(g.members.noa!.merit).toBeGreaterThan(g.members.melchi!.merit - was); expect(g.members.noa!.merit).toBeGreaterThanOrEqual(3); });
  it('宝珠は使うほど値が上がる', () => { const { g, m } = rich(); g.bag.orb = 1; const a = G.price(g, 'orb'); useOrb(g, m); expect(G.price(g, 'orb')).toBe(a); G.buy(g, 'orb'); expect(G.price(g, 'orb')).toBeGreaterThan(a); });
});
describe('保存', () => {
  it('開けたスロットとパネルが戻る', () => { const { g, m } = rich(); m.merit = 30; rankUp(g, m); useOrb(g, m); openSlot(m, 12); openSlot(m, 18); m.board[18] = { kind: 'fire', lv: 2 }; expect(G.revive(JSON.parse(JSON.stringify(g)))).toEqual(g); });
  it('7スロットの前のセーブも読め、果たした冒険の分の功績が入る', () => { const { g } = rich(); g.record.tales = 4; const x = JSON.parse(JSON.stringify(g)); for (const m of Object.values(x.members) as Record<string, unknown>[]) { m.board = (m.board as unknown[]).slice(0, 7); delete m.rank; delete m.merit; delete m.orbs; delete m.open; } const r = G.revive(x)!; expect(r.members.noa!.board).toHaveLength(SLOTS); expect(r.members.noa!.merit).toBe(12); expect(openSlots(r.members.noa!)).toHaveLength(CORE); });
  it('書きかえられた値は、正しい範囲に直る', () => { const { g } = rich(); const x = JSON.parse(JSON.stringify(g)); Object.assign(x.members.noa, { rank: 99, orbs: -3, open: [1, 7, 7, 99, 'a', 8, 9, 10, 11, 12, 13] }); x.members.noa.board[17] = { kind: 'fire', lv: 2 }; const m = G.revive(x)!.members.noa!; expect(m.rank).toBe(RANK_TOP); expect(m.orbs).toBe(0); expect(m.open).toEqual([7, 8, 9, 10, 11, 12]); expect(m.board[17]).toBeNull(); });
});
it('物語を終えるころには、主人公のランクが何段か上がっている', () => {
  const out: number[] = []; for (const h of HEROES) for (let s = 1; s <= 3; s++) { setRandom(mulberry32(s * 17)); const g = G.newGame(h.id); for (let n = 0; n < 40 && !g.ended; n++) { const sub = n % 2 && g.subs[0] ? g.subs[0] : G.mainTale(g)!; if (run(g, sub) === 'ok') G.finish(g); else G.retreat(g); town(g); } out.push(g.members[h.id]!.rank); }
  console.log('ランク', out.join(',')); for (const r of out) expect(r).toBeGreaterThanOrEqual(2);
}, 20000);

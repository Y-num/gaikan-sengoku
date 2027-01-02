import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import * as G from '../src/saga/game';
import * as P from '../src/saga/pub';
import { PLAY } from '../src/ui/Pub';
import { TOWNS } from '../src/saga/wares';
import { denHere, drinkCost } from '../src/saga/tavern';
import * as S from '../src/saga/sites';
import { mulberry32, setRandom } from '../src/saga/rng';

beforeEach(() => setRandom(mulberry32(3))); afterAll(() => setRandom(null));
const at = (t: string) => { const g = G.newGame('noa'); for (const x of TOWNS) S.hear(g, x.id); g.at = t; return g; };

describe('酒場の遊び', () => {
  it('16の店に、16のちがう遊びがある。入口の言葉も、画面も重ならない', () => { const l = TOWNS.map((t) => P.PUB[t.id]!); expect(new Set(l.map((x) => x.id)).size).toBe(16); expect(new Set(l.map((x) => x.scene)).size).toBe(16); expect(new Set(l.map((x) => x.call)).size).toBe(16); expect(new Set(l.map((x) => PLAY[x.id])).size).toBe(16); });
  it('勝てばその店の品が手に入り、負けると何もない。大きく勝つほど値打ちが上がる', () => {
    for (const t of TOWNS) { const id = P.PUB[t.id]!.id; const g = at(t.id); if (id === 'sin') continue; expect(P.endPub(g, 0, 3).got, t.id).toEqual([]); for (const n of [1, 2, 3]) { const h = at(t.id); const r = P.endPub(h, n, 3, undefined, { brew: n, pot: 50 }); expect(r.got.length, `${t.id}${n}`).toBeGreaterThan(0); for (const x of r.got) expect(x.tag + x.name + (x.text ?? '')).not.toMatch(/undefined|NaN/); const back = G.revive(JSON.parse(JSON.stringify(h)))!; expect(back.flask ?? null).toEqual(h.flask ?? null); } expect(P.endPub(at(t.id), 3, 3, undefined, { pot: 9 }).v).toBeGreaterThan(P.endPub(at(t.id), 1, 3, undefined, { pot: 9 }).v); }
    const d = at('dusk'); P.endPub(d, 1, 3); expect(denHere(d)).toBeTruthy();
  });
  it('遊べるのは1日に1度。負けた日だけ、1杯おごるともう1度遊べる', () => { const g = at('fort'); expect(P.played(g)).toBe(false); P.sit(g); expect(P.played(g)).toBe(true); expect(P.canRetry(g)).toBe(false); P.endPub(g, 0, 1); expect(P.canRetry(g)).toBe(true); g.gold = 0; expect(P.retry(g)).toBe(false); g.gold = 500; const n = drinkCost(g); expect(P.retry(g)).toBe(true); expect(g.gold).toBe(500 - n); expect(P.canRetry(g)).toBe(false); g.day++; expect(P.played(g)).toBe(false); const w = at('fort'); P.endPub(w, 2, 1); expect(P.canRetry(w)).toBe(false); });
  it('持ち帰った一杯は、次の旅のはじめから効く', () => { const g = at('forest'); P.endPub(g, 3, 3, undefined, { brew: 1 }); expect(g.flask).toHaveLength(1); G.depart(g, G.mainTale(g)!); expect(g.trip!.boons.some((b) => b.id === 'hide')).toBe(true); expect(g.flask).toBeUndefined(); });
  it('告解は言葉ごとに結果がちがい、その後は次に来たときに1度だけ届く', () => { for (const s of P.SINS) expect(new Set(s.say.map((x) => x[2])).size).toBe(3); const g = at('cathedral'); for (let d = 0; d < 9; d++) { g.day++; const i = P.sinOf(g); expect(P.endPub(g, 1, 3, undefined, { sin: [i, d % 3] }).got.length).toBeGreaterThan(0); expect(P.sinNews(g)).toBeNull(); g.day++; const news = P.sinNews(g); if (d < 8) expect(news).toBe(P.SINS[i]!.say[d % 3]![2]); expect(P.sinNews(g)).toBeNull(); } });
  it('どの遊びにも、目的と手順とほうびの決まりがある。杯の札の本当とうそは、言った枚数と合う', () => { const ids = TOWNS.map((x) => P.PUB[x.id]!.id); for (const id of ids) { const r = P.RULES[id]; expect(r.goal.length, id).toBeGreaterThan(5); expect(r.how.length, id).toBeGreaterThanOrEqual(2); expect(r.prize.length, id).toBeGreaterThan(2); } expect(new Set(ids.map((id) => P.RULES[id].goal)).size).toBe(16); for (let i = 0; i < 60; i++) for (const n of [3, 4] as const) { const c = P.cupGame(n); expect(c.real).toHaveLength(c.says.length); expect(c.real.filter(Boolean)).toHaveLength(c.truth); } });
  it('どの問題も解ける。答えは1つに決まる', () => {
    for (let i = 0; i < 120; i++) {
      for (const n of [3, 4] as const) { const c = P.cupGame(n); expect(c.says.length).toBeGreaterThanOrEqual(3); expect(c.says[c.ans]).toBeTruthy(); } const pr = P.propGame(); expect(pr.best).toBeGreaterThanOrEqual(4); const d = P.deadGame(); expect(new Set(d.list.map((m) => m.traits.join())).size).toBe(8);
      const e = P.earGame(); const all = e.beats.flat().join(); for (const a of e.asks) { expect(a.list).toContain(a.ans); expect(all).toContain(`${a.ans}`); } for (const b of e.beats) expect(b.filter((x) => x.startsWith('「') && !x.includes('去年'))).toHaveLength(1);
      const pass = P.passGame(); expect(pass).toHaveLength(4); expect(new Set(pass.map((x) => x.bad)).size).toBe(4); for (const w of P.iceGame()) expect([...w.mix].sort()).toEqual([...w.word].sort());
      const s = P.sipGame(); expect(s.left).toBeGreaterThan(s.most); const k = P.sipMove(s.left, s.most); expect(k).toBeGreaterThan(0); expect(k).toBeLessThanOrEqual(s.most); expect(P.sipMove(1, 3)).toBe(1);
      const b = P.annBid(P.dice(), { n: 1 + (i % 8), face: 1 + (i % 6) }); if (b) { expect(P.over(b, { n: 1 + (i % 8), face: 1 + (i % 6) })).toBe(true); expect(b.n).toBeLessThanOrEqual(8); } expect(P.annBid(P.dice(), null)).toBeTruthy();
    }
    expect(P.sapTaste([1, 1, 2], [1, 2, 3])).toEqual({ ear: 1, nose: 1 }); expect(P.sapTaste([0, 1, 2], [0, 1, 2])).toEqual({ ear: 3, nose: 0 }); for (const a of P.ARMS) { const r = P.ARMS.map((b) => P.armWins(a[0], b[0])); expect([...r].sort()).toEqual([-1, 0, 1]); } for (const [, re, ans] of P.ZEN) if (ans !== 'よろこび') expect(re.test(ans), ans).toBe(true); expect(P.ZEN[2]![1].test('喜び')).toBe(true); expect(new Set(P.zenGame(at('cloud')).map((x) => x[2])).size).toBe(3);
  });
});

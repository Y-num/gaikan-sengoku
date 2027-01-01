import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import * as R from '../src/saga/rite';
import * as L from '../src/saga/lab';
import * as G from '../src/saga/game';
import { ELEMS } from '../src/saga/kinds';
import { ARTS } from '../src/saga/arts';
import { artId, keyOf, type Recipe } from '../src/saga/weave';
import { mulberry32, pick, setRandom } from '../src/saga/rng';
import type { Elem } from '../src/saga/types';

beforeEach(() => setRandom(mulberry32(11))); afterAll(() => setRandom(null));
const open = (hard = 0) => R.startRite({ el: 'fire', mix: 'none', form: 'bolt', hard, skill: 2, seat: 1 });
/** 空の陣に、決めた結晶だけを置く */
const bare = (put: [number, Elem, number?][], hand: Elem) => { const r = open(); r.cells = r.cells.map(() => null); r.stars = []; let id = 900; for (const [k, el, lv] of put) r.cells[k] = { id: id++, el, lv: lv ?? 1 }; r.hand[0] = { id: id++, el: hand, lv: 1 }; return r; };
const [n0, n1, n2, n3] = R.NEAR[R.CORE]! as [number, number, number, number];

describe('魔法陣', () => {
  it('陣は19の穴で、中央は6つと隣り合う', () => { expect(R.SPOTS).toHaveLength(19); expect(R.NEAR[R.CORE]).toHaveLength(6); R.NEAR.forEach((l, i) => l.forEach((k) => expect(R.NEAR[k]).toContain(i))); });
  it('風を3つつなぐと、火が1つ生まれる', () => { const r = bare([[n0, 'wood'], [n1, 'wood']], 'wood'); const ev = R.place(r, 0, R.CORE); expect(ev.filter((e) => e.t === 'fuse')).toHaveLength(1); expect(r.cells[R.CORE]).toMatchObject({ el: 'fire', lv: 2 }); expect(r.cells[n0]).toBeNull(); expect(r.score).toBeGreaterThan(0); });
  it('2つでは溶け合わない', () => { const r = bare([[n0, 'wood']], 'wood'); expect(R.place(r, 0, R.CORE).some((e) => e.t === 'fuse')).toBe(false); });
  it('生まれた結晶の隣に同じ属性が1つあれば、連鎖する。先読みと同じ結果になる', () => { const r = bare([[n0, 'wood'], [n1, 'wood'], [n2, 'fire'], [n3, 'earth']], 'wood'); const f = R.foresee(r, 0, R.CORE); R.place(r, 0, R.CORE); expect(r.best).toBe(3); expect(f).toEqual({ chain: 3, gain: r.score }); expect(r.cells[R.CORE]).toMatchObject({ el: 'metal', lv: 4 }); });
  it('溶け合わない手が続くと濁りが落ち、隣で溶け合わせると消える', () => { const r = bare([], 'wood'); const far = [0, 2, 16]; far.forEach((k, i) => { r.hand[0] = { id: 500 + i, el: ELEMS[i]!, lv: 1 }; R.place(r, 0, k); }); expect(r.cells.filter((c) => c?.el === 'mud')).toHaveLength(1); const q = bare([[n0, 'wood'], [n1, 'wood']], 'wood'); q.cells[n3] = { id: 1, el: 'mud', lv: 1 }; R.place(q, 0, R.CORE); expect(q.cells[n3]).toBeNull(); });
  it('穴がすべてふさがると爆発し、目標を越えていれば自分で終えられる', () => { const r = open(); r.cells = r.cells.map((_, i) => ({ id: i, el: 'mud' as const, lv: 1 })); r.cells[0] = null; r.hand[0] = { id: 77, el: 'water', lv: 1 }; R.place(r, 0, 0); expect(r.over).toBe('boom'); expect(R.riteGrade(r)).toBe('bomb'); const q = open(); R.finish(q); expect(q.over).toBeNull(); q.score = q.goal; R.finish(q); expect(q.over).toBe('done'); expect(R.riteGrade(q)).toBe('good'); });
  it('3つの技は手数を使わず、回数だけ使える', () => { const r = bare([[R.CORE, 'fire'], [n0, 'water']], 'wood'); const left = r.left; R.useTool(r, 'swap', R.CORE, n0); expect([r.cells[R.CORE]!.el, r.cells[n0]!.el]).toEqual(['water', 'fire']); R.useTool(r, 'lift', n0); expect(r.cells[n0]!.lv).toBe(2); R.useTool(r, 'wipe', n0); expect(r.cells[n0]).toBeNull(); expect(r.left).toBe(left); expect(r.tools).toEqual({ swap: 0, lift: 0, wipe: 0 }); });
  it('どんな手を打っても必ず終わり、ひらめきは途中で選べる', () => { let perks = 0; let won = 0; for (let n = 0; n < 120; n++) { const r = R.startRite({ el: pick(ELEMS), mix: pick(ELEMS), form: pick(['bolt', 'bane', 'ward', 'rain'] as const), hard: n % 7, skill: n % 6, seat: 1 + (n % 3) }); let t = 0; while (!r.over) { expect(++t).toBeLessThan(200); if (r.draft) { expect(new Set(r.draft).size).toBe(3); R.choose(r, pick(r.draft)); } else if (r.score >= r.goal && r.cells.filter((c) => !c).length < 3) R.finish(r); else R.place(r, ...R.botMove(r)); } perks += r.perks.length; if (r.over === 'done') won++; } expect(perks / 120).toBeGreaterThan(2); expect(won).toBeGreaterThan(80); });
});
describe('冴え', () => {
  const rec: Recipe = { el: 'fire', form: 'bolt', mix: 'none' };
  it('出来のよい研究は冴えが付き、極めたあとも磨き直せる。下がることはない', () => { const g = G.newGame('noa'); g.gold = 9999; for (const e of ELEMS) g.lab.motes[e] = 90; const m = g.members.noa!; m.know.fire = 6; m.tower = { id: 'red', rank: 3, pts: 24 }; g.at = 'cathedral'; L.study(g, rec, 'great', 2); L.study(g, rec, 'good', 1); L.study(g, rec, 'good', 0); expect([L.madeLv(g, keyOf(rec)), L.fineNow(g, keyOf(rec))]).toEqual([3, 2]); L.study(g, rec, 'great', 5); expect([L.madeLv(g, keyOf(rec)), L.fineNow(g, keyOf(rec))]).toEqual([3, 5]); const a = ARTS[artId(keyOf(rec), 3)]!; expect(L.fineRate(g, a.id)).toBeCloseTo(1.3); expect(L.fineRate(g, 'cut')).toBe(1); expect(G.revive(JSON.parse(JSON.stringify(g)))!.lab.fine).toEqual({ [keyOf(rec)]: 5 }); });
});

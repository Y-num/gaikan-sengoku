import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import * as G from '../src/saga/game';
import * as L from '../src/saga/lab';
import * as A from '../src/saga/alchemy';
import * as W from '../src/saga/tower';
import { craft, own } from '../src/saga/gear';
import { ELEMS } from '../src/saga/kinds';
import { keyOf, type Recipe } from '../src/saga/weave';
import { mulberry32, setRandom } from '../src/saga/rng';
import type { Game } from '../src/saga/types';

beforeEach(() => setRandom(mulberry32(5))); afterAll(() => setRandom(null));
const R: Recipe = { el: 'fire', form: 'bolt', mix: 'none' };
const rich = (rank = 0): Game => { const g = G.newGame('noa'); g.gold = 9000; for (const e of ELEMS) { g.lab.motes[e] = 60; g.members[g.hero]!.know[e] = 5; } for (const k of Object.keys(g.bag) as (keyof typeof g.bag)[]) g.bag[k] = 9; if (rank) g.members[g.hero]!.tower = { rank, pts: W.SEAT_AT[rank]! }; return g; };

describe('魔術師塔', () => {
  it('入門した仲間がいないと、研究も錬金もできず、何も減らない', () => { const g = rich(); const was = JSON.stringify([g.lab.motes, g.gold, g.bag]); expect(L.study(g, R, 'great').ok).toBe(false); expect(L.rise(g, 'fire', 'great').ok).toBe(false); expect(A.brew(g, A.BREW.salve!, 'great').ok).toBe(false); expect(A.transmute(g, 'fire', 'water')).toBe(false); expect(JSON.stringify([g.lab.motes, g.gold, g.bag])).toBe(was); });
  it('魔術師の仲間は、はじめから入門している。その仲間がいれば研究できる', () => { const g = G.newGame('noa'); expect(W.fellows(g)).toHaveLength(0); G.join(g, 'melchi'); expect(W.seatOf(g.members.melchi!)).toBe(2); for (const e of ELEMS) g.lab.motes[e] = 60; g.gold = 900; g.members.melchi!.know.fire = 3; expect(L.mate(g, 'fire', 1).id).toBe('melchi'); expect(L.study(g, R, 'good').ok).toBe(true); });
  it('研究するのは入門ずみの仲間。もっと詳しくても、入門前の者は受けもたない', () => { const g = rich(); g.members.garm!.tower = { rank: 1, pts: 0 }; expect(L.studyCheck(g, R).who).toBe('garm'); expect(A.brewCheck(g, A.BREW.whet!).who).toBe('garm'); });
  it('入門は1人ずつ。試験と門番は1日1度、寄進は必ず入れる', () => { const g = rich(); expect(W.enter(g, 'exam', 'noa', 'miss').ok).toBe(false); expect(W.gateShut(g, 'word')).toBeTruthy(); expect(W.enter(g, 'gift', 'noa', 'good').ok).toBe(true); expect(g.gold).toBe(9000 - 40 - 400); expect(W.seatOf(g.members.noa!)).toBe(1); expect(W.seatOf(g.members.garm!)).toBe(0); g.day += 1; expect(W.enter(g, 'word', 'garm', 'good').ok).toBe(true); });
  it('位が上がるほど、深い研究ができる', () => { const g = rich(1); expect(L.study(g, R, 'great').lv).toBe(1); g.members.noa!.tower = { rank: 1, pts: 0 }; expect(L.study(g, R, 'great').ok).toBe(false); let up: string | null = null; for (let i = 0; i < 9 && !up; i++) up = W.merit(g.members.noa!, 2); expect(up).toContain('術師'); expect(L.study(g, R, 'good').lv).toBe(2); });
  it('セーブしても位は残る。前の版で研究していた隊には、位があてられる', () => { const g = rich(2); expect(G.revive(JSON.parse(JSON.stringify(g)))!.members.noa!.tower).toEqual({ rank: 2, pts: 8 }); const old = JSON.parse(JSON.stringify(rich())); old.lab.made = { [keyOf(R)]: 3 }; delete old.lab.exam; expect(W.topSeat(G.revive(old)!)).toBe(3); const none = JSON.parse(JSON.stringify(rich())); delete none.lab.exam; expect(W.topSeat(G.revive(none)!)).toBe(0); });
});
describe('錬金術', () => {
  it('素材と魔素が、道具に変わる。しくじっても手がかりが残る', () => { const g = rich(1); const b = A.BREW.salve!; const r = A.brew(g, b, 'good'); expect(r.ok).toBe(true); expect([g.bag.salve, g.bag.food, g.lab.motes.water]).toEqual([11, 8, 58]); const rate = A.brewCheck(g, A.BREW.whet!).rate; A.brew(g, A.BREW.whet!, 'miss'); expect(g.bag.iron).toBe(9); expect(A.brewCheck(g, A.BREW.whet!).rate).toBeGreaterThanOrEqual(rate); expect(A.brewLack(g, A.BREW.orb!)).toContain('導師'); });
  it('同じ希少度の予備2つが、1つ上の品になる。身につけた品は使えない', () => { const g = rich(2); const a = own(g, craft('longsword', 3, { rar: 1 })); const b = own(g, craft('knife', 3, { rar: 1 })); const n = g.weapons.length; const r = A.fuse(g, a, b, 'good', 3); expect(r.ok).toBe(true); expect([r.got!.rar, r.got!.def, r.got!.plus, r.got!.shop, g.weapons.length]).toEqual([2, 'longsword', 0, undefined, n - 1]); const held = g.weapons.find((w) => g.members.noa!.arms.includes(w.id))!; expect(A.fuseLack(g, held, r.got!)).toBeTruthy(); });
  it('自由に書いた頼みから、作る物を読む', () => { expect(A.readBrew('ポーションを作って')).toMatchObject({ t: 'brew', b: { id: 'salve' } }); expect(A.readBrew('鉄を黄金に変えたい')).toMatchObject({ b: { id: 'gold' } }); expect(A.readBrew('剣を2本かけ合わせて')).toEqual({ t: 'fuse' }); expect(A.readBrew('火の魔法を作る')).toBeNull(); });
});

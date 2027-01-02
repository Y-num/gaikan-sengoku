import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import * as G from '../src/saga/game';
import * as L from '../src/saga/lab';
import * as A from '../src/saga/alchemy';
import * as W from '../src/saga/tower';
import * as V from '../src/saga/mages';
import { MAGES, TOWER, TOWERS, towerOf, type TowerId } from '../src/saga/spire';
import { newQuest } from '../src/saga/quests';
import { craft, own } from '../src/saga/gear';
import { ELEMS } from '../src/saga/kinds';
import { knows, regionOpen } from '../src/saga/sites';
import { TOWN, TOWN_IDS } from '../src/saga/wares';
import { keyOf, type Recipe } from '../src/saga/weave';
import { mulberry32, setRandom } from '../src/saga/rng';
import type { Game } from '../src/saga/types';

beforeEach(() => setRandom(mulberry32(5))); afterAll(() => setRandom(null));
const R: Recipe = { el: 'fire', form: 'bolt', mix: 'none' };
/** 主人公が何でも知っている隊。rank があれば、その塔に所属して塔にいる */
const rich = (rank = 0, id: TowerId = 'red'): Game => { const g = G.newGame('noa'); g.gold = 9000; for (const e of ELEMS) { g.lab.motes[e] = 60; g.members[g.hero]!.know[e] = 5; } for (const k of Object.keys(g.bag) as (keyof typeof g.bag)[]) g.bag[k] = 9; if (rank) g.members[g.hero]!.tower = { id, rank, pts: W.SEAT_AT[rank]! }; g.at = TOWER[id].at; return g; };
/** その街の術士と、紹介状をもらえるまで仲良くする */
const befriend = (g: Game) => { let days = 0; while (V.bondOf(g) < V.BOND && days < 20) { V.chat(g); V.debate(g, 'good'); V.present(g); g.day += 1; days += 1; } return days; };

describe('三つの塔', () => {
  it('塔は世界に3つ。5つの魔素は、どれも1つの塔だけがあつかう', () => { expect(TOWERS).toHaveLength(3); expect(new Set(TOWERS.map((t) => t.at)).size).toBe(3); expect(TOWERS.flatMap((t) => t.els).sort()).toEqual([...ELEMS].sort()); for (const t of TOWERS) { expect(TOWN[t.at]).toBeTruthy(); expect(['castle', 'cloud', 'dusk']).not.toContain(t.at); expect(Object.values(MAGES).some((m) => t.els.includes(m.el) && TOWN[m.at]!.land === 'west')).toBe(true); expect(A.brewsAt(t.id).length).toBeGreaterThan(0); } });
  it('塔のない街では、所属する仲間がいても研究も錬金もできず、何も減らない', () => { const g = rich(3); g.at = 'fort'; const was = JSON.stringify([g.lab, g.gold, g.bag]); expect(W.towerAt(g)).toBeNull(); expect(L.study(g, R, 'great')).toMatchObject({ ok: false }); expect(L.rise(g, 'fire', 'great').ok).toBe(false); expect(A.brew(g, A.BREW.smoke!, 'great').ok).toBe(false); expect(A.transmute(g, 'water', 'fire')).toBe(false); expect(W.enterLack(g, 'garm')).toBeTruthy(); expect(JSON.stringify([g.lab, g.gold, g.bag])).toBe(was); });
  it('塔では、あつかう魔素の魔法だけを研究できる', () => { const g = rich(3); expect(L.study(g, R, 'good').ok).toBe(true); expect(L.study(g, { ...R, el: 'water' }, 'good').text).toContain('蒼の塔'); expect(L.rise(g, 'earth', 'good').text).toContain('黒の塔'); expect(L.buyMote(g, 'metal')).toBe(true); expect(L.buyMote(g, 'water')).toBe(false); expect(A.transmute(g, 'water', 'fire')).toBe(true); expect(A.transmute(g, 'fire', 'water')).toBe(false); });
  it('よその塔の魔素を混ぜるには、その塔の仲間がいる', () => { const g = rich(2); const r: Recipe = { ...R, mix: 'water' }; expect(L.study(g, r, 'good').text).toContain('蒼の塔'); g.members.garm!.tower = { id: 'blue', rank: 1, pts: 0 }; expect(L.study(g, r, 'good').ok).toBe(true); });
  it('研究するのは、その塔の仲間。よその塔の者や入門前の者は受けもたない', () => { const g = rich(); g.members.garm!.tower = { id: 'red', rank: 1, pts: 0 }; g.members.noa!.tower = { id: 'blue', rank: 3, pts: 24 }; expect(L.studyCheck(g, R).who).toBe('garm'); expect(W.seatHere(g)).toBe(1); expect(W.topSeat(g)).toBe(3); });
  it('位が上がるほど、深い研究ができる', () => { const g = rich(1); expect(L.study(g, R, 'great').lv).toBe(1); g.members.noa!.tower = { id: 'red', rank: 1, pts: 0 }; expect(L.study(g, R, 'great').ok).toBe(false); let up: string | null = null; for (let i = 0; i < 9 && !up; i++) up = W.merit(g.members.noa!, 2); expect(up).toContain('緋の塔の術士'); expect(L.study(g, R, 'good').lv).toBe(2); });
});
describe('入門', () => {
  it('紹介がなければ入れない。紹介状と寄付金がそろうと入れて、紹介状は1通で1人ぶん', () => { const g = rich(); expect(W.passOf(g)).toBeNull(); expect(W.enter(g, 'noa').ok).toBe(false); g.letters.blue = 3; expect(W.enter(g, 'noa').ok).toBe(false); g.letters.red = 1; g.gold = W.DUES - 1; expect(W.enter(g, 'noa').ok).toBe(false); expect(g.letters.red).toBe(1); g.gold = 1000; expect(W.enter(g, 'noa').ok).toBe(true); expect(g.gold).toBe(1000 - W.DUES); expect(g.members.noa!.tower).toEqual({ id: 'red', rank: 1, pts: 0 }); expect(g.letters.red).toBeUndefined(); expect(W.enter(g, 'garm').ok).toBe(false); });
  it('術士の仲間がいれば、紹介状はいらない。寄付金はいる', () => { const g = rich(); G.join(g, 'melchi'); g.letters.red = 1; expect(W.passOf(g)).toEqual({ by: 'mate', who: 'melchi', gold: W.DUES }); expect(W.enter(g, 'noa').ok).toBe(true); expect([g.gold, g.letters.red]).toEqual([9000 - W.DUES, 1]); });
  it('導師の仲間がいれば、寄付金もなしですぐ入れる', () => { const g = rich(3); g.gold = 0; expect(W.passOf(g)!.by).toBe('master'); expect(W.enter(g, 'garm').ok).toBe(true); expect(g.gold).toBe(0); });
  it('よその塔の導師では、口ききにならない。1人が入れる塔は1つだけ', () => { const g = rich(3); g.at = TOWER.blue.at; expect(W.passOf(g)).toBeNull(); g.letters.blue = 2; expect(W.enterLack(g, 'noa')).toContain('緋の塔に所属'); expect(W.enter(g, 'noa').ok).toBe(false); expect(W.enter(g, 'garm').ok).toBe(true); expect(g.members.noa!.tower!.id).toBe('red'); });
  it('魔術師の仲間は、はじめから塔に所属していて、塔への道も知っている', () => { const g = G.newGame('noa'); for (const [id, t] of [['melchi', 'red'], ['kohaku', 'blue'], ['oswald', 'black']] as const) { G.join(g, id); expect(g.members[id]!.tower).toMatchObject({ id: t, rank: 2 }); } expect(regionOpen(g, 'north')).toBe(false); expect(W.leadTo(g, 'blue').land).toBeTruthy(); expect(regionOpen(g, 'north') && knows(g, 'frost')).toBe(true); expect(W.leadTo(g, 'blue').land).toBeUndefined(); });
});
describe('街の術士', () => {
  it('仲良くなるまでは書いてもらえない。通ううちに紹介状がもらえ、塔への道もわかる', () => { for (const at of TOWN_IDS) { const g = rich(); g.at = at; const t = towerOf(MAGES[at]!.el); expect(V.pen(g).letter).toBeUndefined(); expect(g.letters).toEqual({}); const days = befriend(g); expect(days).toBeGreaterThan(1); expect(days).toBeLessThan(4); const r = V.pen(g); expect(r.letter!.id).toBe(t.id); expect(g.letters[t.id]).toBe(1); expect(knows(g, t.at)).toBe(true); expect(G.townsOpen(g)).toContain(t.at); expect(V.pen(g).letter).toBeUndefined(); g.day += 1; expect(V.pen(g).letter).toBeTruthy(); } });
  it('話す・談義・贈り物は、それぞれ1日に1度。しくじった談義では近づかない', () => { const g = rich(); g.at = 'fort'; V.chat(g); const a = V.bondOf(g); V.chat(g); expect(V.bondOf(g)).toBe(a); V.debate(g, 'miss'); expect(V.bondOf(g)).toBe(a); V.debate(g, 'great'); expect(V.bondOf(g)).toBe(a); const n = g.lab.motes.fire; V.present(g); V.present(g); expect(g.lab.motes.fire).toBe(n - V.GIFT_MOTES); expect(V.bondOf(g)).toBe(a + 1); });
  it('街の術士からは、その人の魔素だけを買える', () => { const g = rich(); g.at = 'mine'; expect(L.buyMote(g, 'earth')).toBe(true); expect(L.buyMote(g, 'fire')).toBe(false); });
  it('書いた言葉から、たのみごとを読む', () => { for (const [s, x] of [['塔に入門したいので紹介状を書いて', 'pen'], ['緋の塔はどこにあるの？', 'where'], ['火の魔法について語ろう', 'lore'], ['これをあげる', 'gift'], ['火の魔素を売ってほしい', 'motes'], ['こんにちは、元気？', 'talk'], ['ぬぬぬ', null]] as const) expect(V.readMage(s), s).toBe(x); expect(V.aboutTower('魔術師塔に入門したい')).toBe(true); expect(V.aboutTower('蜃気楼の塔へ行きたい')).toBe(false); });
  it('行ける塔に仲間がいないあいだは、掲示板に紹介状のクエストが並ぶ', () => { const forms = (g: Game) => { const out = new Set<string>(); for (let i = 0; i < 400; i++) { const q = newQuest(g, 'fort', 2, []); if (q && ['study', 'brew'].includes(q.form)) out.add(q.stat); } return [...out].sort(); }; const g = G.newGame('noa'); expect(forms(g)).toEqual([]); g.told['v:mage'] = true; expect(forms(g)).toEqual(['letter']); G.join(g, 'melchi'); expect(forms(g)).toEqual(['letter']); W.leadTo(g, 'red'); expect(forms(g)).toEqual(['brew', 'study']); });
});
describe('残る記録', () => {
  it('所属と位、紹介状、なじみがセーブに残る。壊れた値は捨てる', () => { const g = rich(2, 'blue'); g.letters.red = 2; g.at = 'fort'; V.chat(g); const b = G.revive(JSON.parse(JSON.stringify(g)))!; expect(b.members.noa!.tower).toEqual({ id: 'blue', rank: 2, pts: 8 }); expect([b.letters, b.folk, b.spoke]).toEqual([g.letters, g.folk, g.spoke]); const bad = JSON.parse(JSON.stringify(g)); bad.letters = { red: 99, nope: 3, blue: 0 }; bad.folk = { 'fort:m': 2, 'zip:m': 3, 'fort:m:x:y': 1 }; const x = G.revive(bad)!; expect(x.letters.red).toBe(9); expect(Object.keys(x.letters)).not.toContain('nope'); expect(x.folk).toEqual({ 'fort:m': 2 }); });
  it('塔が1つだった前の版では、その人の塔か、いちばん詳しい属性の塔に入る', () => { const g = rich(2); G.join(g, 'kohaku'); const old = JSON.parse(JSON.stringify(g)); delete old.letters; old.members.noa.know = { water: 5 }; delete old.members.noa.tower.id; old.members.kohaku.tower = { rank: 1, pts: 3 }; const x = G.revive(old)!; expect(x.members.noa!.tower).toEqual({ id: 'blue', rank: 2, pts: 8 }); expect(x.members.kohaku!.tower).toMatchObject({ id: 'blue', rank: 2 }); expect(x.letters).toEqual({}); });
  it('もっと前の版で研究していた隊には、位があてられる', () => { const old = JSON.parse(JSON.stringify(rich())); old.lab.made = { [keyOf(R)]: 3 }; delete old.lab.exam; expect(W.topSeat(G.revive(old)!)).toBe(3); const none = JSON.parse(JSON.stringify(rich())); delete none.lab.exam; expect(W.topSeat(G.revive(none)!)).toBe(0); });
});
describe('錬金術', () => {
  it('素材と魔素が、道具に変わる。しくじっても手がかりが残る', () => { const g = rich(1, 'blue'); const r = A.brew(g, A.BREW.salve!, 'good'); expect(r.ok).toBe(true); expect([g.bag.salve, g.bag.food, g.lab.motes.water]).toEqual([11, 8, 58]); expect(A.brewLack(g, A.BREW.whet!)).toContain('黒の塔'); const b = rich(1, 'black'); const rate = A.brewCheck(b, A.BREW.whet!).rate; A.brew(b, A.BREW.whet!, 'miss'); expect(b.bag.iron).toBe(9); expect(A.brewCheck(b, A.BREW.whet!).rate).toBeGreaterThanOrEqual(rate); expect(A.brewLack(b, A.BREW.orb!)).toContain('導師'); });
  it('黒の塔では、同じ希少度の予備2つが、1つ上の品になる。身につけた品は使えない', () => { const g = rich(2, 'black'); const a = own(g, craft('longsword', 3, { rar: 1 })); const b = own(g, craft('knife', 3, { rar: 1 })); g.at = TOWER.red.at; expect(A.fuseLack(g, a, b)).toContain('黒の塔'); g.at = TOWER.black.at; const n = g.weapons.length; const r = A.fuse(g, a, b, 'good', 3); expect(r.ok).toBe(true); expect([r.got!.rar, r.got!.def, r.got!.plus, r.got!.shop, g.weapons.length]).toEqual([2, 'longsword', 0, undefined, n - 1]); const held = g.weapons.find((w) => g.members.noa!.arms.includes(w.id))!; expect(A.fuseLack(g, held, r.got!)).toBeTruthy(); });
  it('自由に書いた頼みから、作る物を読む', () => { expect(A.readBrew('ポーションを作って')).toMatchObject({ t: 'brew', b: { id: 'salve' } }); expect(A.readBrew('鉄を黄金に変えたい')).toMatchObject({ b: { id: 'gold' } }); expect(A.readBrew('剣を2本かけ合わせて')).toEqual({ t: 'fuse' }); expect(A.readBrew('火の魔法を作る')).toBeNull(); });
});

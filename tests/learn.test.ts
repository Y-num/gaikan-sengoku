/** 技能の身につけ方：使いこむ、秘伝、教わる、盗む、ひらめく */
import { beforeEach, describe, expect, it } from 'vitest';
import type { Game, Grade, Kind } from '../src/saga/types';
import { bookPrice, buyBook, depart, finish, newGame, retreat, revive } from '../src/saga/game';
import { floorTale } from '../src/saga/depths';
import { HAPPENINGS } from '../src/saga/happenings';
import { MASTERS } from '../src/saga/masters';
import { ALL_KINDS, KINDS } from '../src/saga/kinds';
import { FOES } from '../src/saga/foes';
import { KNOW_MAX, bestPupil, foeKind, grasped, harvest, learn, mark, needFor, readBook } from '../src/saga/learn';
import { sheetOf } from '../src/saga/grow';
import { mulberry32, setRandom } from '../src/saga/rng';
import { MASTER_MAX } from '../src/gm/deeds';
import { readRuling, ruleLocal, tidy } from '../src/gm/gm';
import * as T from '../src/saga/trip';

const out = (seed = 5) => { setRandom(mulberry32(seed)); const g = newGame('noa'); depart(g, floorTale(3)); return g; };
const read = (g: Game, s: string) => ruleLocal(g, s, null);
const go = (g: Game, s: string, grade: Grade = 'good') => { const r = read(g, s); return T.choose(g, r.choice, grade, T.choiceCheck(g, r.choice, r.who), true); };
const copy = (g: Game) => revive(JSON.parse(JSON.stringify(g)))!;
beforeEach(() => { setRandom(mulberry32(1)); grasped.length = 0; });

describe('使いこむ', () => {
  it('旅の行いで熟練がたまり、果たしたときに一定値を超えていれば身につく', () => {
    const g = out(); const m = g.members.noa!; expect(sheetOf(m).skills.lore).toBeUndefined(); for (let i = 0; i < 2; i++) mark(m, 'lore', 'good'); expect(m.know.lore).toBeUndefined(); expect(grasped).toHaveLength(0); mark(m, 'lore', 'good'); expect(grasped[0]).toContain('探索'); expect(m.know.lore).toBeUndefined();
    finish(g); expect(m.know.lore).toBe(1); expect(sheetOf(m).skills.lore).toBe(1); expect(g.reward!.mastery!.got).toContainEqual({ who: 'noa', k: 'lore', lv: 1 }); expect(copy(g)).toEqual(g);
  });
  it('足りなければ身につかず、残りは次の冒険へ持ちこす', () => { const g = out(); const m = g.members.noa!; mark(m, 'eye', 'good'); finish(g); expect(m.know.eye).toBeUndefined(); expect(g.reward!.mastery!.near.some((x) => x.k === 'eye' && x.have === 3)).toBe(true); g.reward = null; depart(g, floorTale(3)); mark(m, 'eye', 'good'); mark(m, 'eye', 'good'); finish(g); expect(m.know.eye).toBe(1); expect(m.prac.eye).toBeUndefined(); });
  it('逃げ帰っても熟練は残るが、身につくのは果たしたとき', () => { const g = out(); const m = g.members.noa!; for (let i = 0; i < 5; i++) mark(m, 'lore', 'good'); retreat(g); expect(m.know.lore).toBeUndefined(); expect(m.prac.lore).toBe(15); });
  it('段が上がるほど多く要り、武器と術は戦いで使うぶん多く要る。上限で止まる', () => { for (let i = 1; i < KNOW_MAX; i++) expect(needFor('lock', i)).toBeGreaterThan(needFor('lock', i - 1)); expect(needFor('sword', 0)).toBeGreaterThan(needFor('lock', 0) * 2); const g = out(); const m = g.members.noa!; m.prac.lock = 99999; harvest(g); expect(m.know.lock).toBe(KNOW_MAX); expect(learn(m, 'lock')).toBe(false); expect(sheetOf(m).skills.lock).toBeLessThanOrEqual(6); });
  it('身についた技能は札を替えても残り、同じ札で1段上がる', () => { const g = newGame('noa'); const m = g.members.noa!; learn(m, 'aid'); learn(m, 'aid'); expect(sheetOf(m).skills.aid).toBe(2); expect(sheetOf(m, m.board.map(() => null)).skills.aid).toBe(2); expect(sheetOf(m, [null, { kind: 'aid', lv: 1 }, null, null, null, null, null]).skills.aid).toBe(3); });
});
describe('秘伝', () => {
  it('名人との出来事で手に入り、選んだ者が身につける', () => {
    expect(MASTERS.length).toBeGreaterThanOrEqual(10); const got = new Set(MASTERS.flatMap((h) => h.choices.map((c) => c.good!.skill!.k))); for (const k of ALL_KINDS) expect(got.has(k), KINDS[k].name).toBe(true); for (const h of MASTERS) expect(HAPPENINGS).toContain(h);
    const g = out(); const c = MASTERS[0]!.choices[0]!; expect(T.foretell(g, c.good).join()).toContain('スキルブック'); const r = T.choose(g, c, 'good', T.eventCheck(g, c)); expect(r.text).toContain('「鍵開け」のスキルブック'); expect(g.books).toEqual(['lock']); expect(copy(g).books).toEqual(['lock']); expect(readBook(g, 'lock', 'garm')).toBe(true); expect(g.members.garm!.know.lock).toBe(1); expect(g.books).toEqual([]); expect(readBook(g, 'lock', 'garm')).toBe(false);
    const n = out(); T.choose(n, c, 'miss', T.eventCheck(n, c)); expect(n.books).toEqual([]);
  });
  it('宝箱と店からも手に入る', () => { const g = out(); const cell = T.here(g.trip!); cell.chest = { diff: 1, locked: false, trap: null, read: false, open: false, loot: { t: 'book', k: 'fire' } }; expect(T.chest(g, 'open', 'good', 'noa').text).toContain('火魔法'); expect(g.books).toEqual(['fire']); let n = 0; for (let s = 1; s < 60; s++) { setRandom(mulberry32(s)); const x = newGame('noa'); depart(x, floorTale(1 + (s % 40))); n += x.trip!.cells.filter((c) => c.chest?.loot.t === 'book').length; } expect(n).toBeGreaterThan(5);
    const h = newGame('noa'); expect(h.shelf).toHaveLength(3); const k = h.shelf[0]!; h.gold = 0; expect(buyBook(h, k)).toBe(false); h.gold = bookPrice(h); expect(buyBook(h, k)).toBe(true); expect(h.gold).toBe(0); expect(h.shelf).not.toContain(k); expect(h.books).toEqual([k]); });
  it('おすすめの相手は、かならず身につけられる者', () => { const g = newGame('noa'); for (const k of ALL_KINDS) { for (const m of Object.values(g.members)) m.know[k] = KNOW_MAX; delete g.members.garm!.know[k]; expect(bestPupil(g, k).id).toBe('garm'); } });
});
describe('書いて学ぶ', () => {
  it('仲間に教わると、名指した者の熟練がたまる', () => { const g = out(); const r = read(g, 'ガルムがノアに工作を教える'); expect(r.choice.deed).toBe('lesson'); expect(r.who).toBe('garm'); expect(r.choice.good!.drill).toMatchObject({ k: 'build', who: 'noa' }); go(g, 'ガルムがノアに工作を教える'); expect(g.members.noa!.prac.build).toBeGreaterThan(0); const p = read(g, 'ノアがガルムに手当てを教わる'); expect(p.who).toBe('garm'); expect(p.choice.good!.drill).toMatchObject({ k: 'aid', who: 'noa' }); });
  it('心得のある者がいなければ、名人をさがす。1つの旅で際限なくは会えない', () => { const g = out(); const k: Kind = 'fire'; expect(g.party.some((id) => sheetOf(g.members[id]!).skills[k])).toBe(false); go(g, '火の術を習う'); expect(read(g, '火の術を習う').choice.good!.skill).toBeUndefined(); for (let i = 0; i < 5; i++) { T.here(g.trip!).did = []; go(g, '火の術を習う'); } expect(g.books).toHaveLength(MASTER_MAX); expect(read(g, '秘伝の巻物を探す').choice.good!.skill).toBeUndefined(); });
  it('稽古、秘伝さがし、師匠さがしを読み分ける', () => { const g = out(); for (const [s, id] of [['剣の稽古をする', 'train'], ['弓の練習をする', 'train'], ['秘伝書を探す', 'scroll'], ['弓の指南書を探す', 'scroll'], ['師匠を探す', 'lesson'], ['魔法を習う', 'lesson'], ['泳ぎを覚える', 'lesson'], ['道を教えてもらう', 'ask'], ['弟子をとる', 'recruit']] as const) expect(read(g, s).choice.deed, s).toBe(id); expect(read(g, '弓の稽古をする').choice.good!.drill!.k).toBe('bow'); });
  it('同じ場所でくり返すと、実りは小さい', () => { const g = out(); const a = read(g, '剣の稽古をする').choice.good!.drill!.n; go(g, '剣の稽古をする'); expect(read(g, '剣の稽古をする').choice.good!.drill!.n).toBeLessThan(a); });
  it('敵の技を見て盗む', () => { const g = out(); const t = g.trip!; const k = t.tokens.find((x) => !x.boss)!; t.meet = k.id; const c = read(g, '敵の技を盗む').choice; expect(c.deed).toBe('m-mimic'); expect(c.good!.drill!.k).toBe(foeKind(k.foes[0]!)); for (const id of Object.keys(FOES)) expect(ALL_KINDS).toContain(foeKind(id)); });
  it('心得のない物づくりをやってのけると、その場で身につく', () => { const g = out(); expect(g.party.some((id) => sheetOf(g.members[id]!).skills.fire)).toBe(false); const r = read(g, '火の玉を飛ばして岩を焼く'); const c = { ...r.choice, kind: 'fire' as Kind, need: { lv: 1, mats: {} } }; const ck = T.choiceCheck(g, c); expect(ck.rate).toBeLessThan(10); const x = T.choose(g, c, 'good', ck, true); expect(x.text).toContain('ひらめいた'); expect(g.members[ck.who]!.know.fire).toBe(1); });
  it('AIの裁定でも、熟練だけが認められ、秘伝は渡せない', () => { expect(tidy({ drill: { k: 'bow', n: 99 }, skill: { k: 'bow' } }, true)).toEqual({ drill: { k: 'bow', n: 8 } }); expect(tidy({ drill: { k: 'zzz', n: 3 } }, true).drill).toBeUndefined(); const g = out(); const r = readRuling(g, JSON.stringify({ kind: 'talk', diff: 1, ok: 'あ', ng: 'い', good: { gold: 100 } }), '火の術を習う', null)!; expect(r.choice.good!.skill!.k).toBe('fire'); });
});
it('前の版のセーブは、技能の記録なしで読みこめる', () => { const g = out(); const x = JSON.parse(JSON.stringify(g)); delete x.books; delete x.shelf; for (const m of Object.values(x.members) as Record<string, unknown>[]) { delete m.know; delete m.prac; } const r = revive(x)!; expect(r.members.noa!.know).toEqual({}); expect(r.books).toEqual([]); expect(r.shelf).toHaveLength(3); x.books = ['zzz', 'bow']; x.members.noa.know = { zzz: 3, bow: 99 }; const y = revive(x)!; expect(y.books).toEqual(['bow']); expect(y.members.noa!.know).toEqual({ bow: KNOW_MAX }); finish(r); });

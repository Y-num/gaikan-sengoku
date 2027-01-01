import { hurtOf, sapsOf } from '../src/saga/edge';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import * as G from '../src/saga/game';
import * as L from '../src/saga/lab';
import * as M from '../src/saga/spells';
import { ARTS } from '../src/saga/arts';
import { FORMS, RECIPES, artId, keyOf, nameOfRecipe, readIdea, type Recipe } from '../src/saga/weave';
import { TOWNS } from '../src/saga/wares';
import { MAGES, TOWER, type TowerId } from '../src/saga/spire';
import { ELEMS } from '../src/saga/kinds';
import { artsFor, sheetOf } from '../src/saga/grow';
import { startBattle, side, unleash } from '../src/saga/fight';
import { okRate } from '../src/saga/reel';
import { gap, neighbors } from '../src/saga/board';
import { mulberry32, setRandom } from '../src/saga/rng';
import type { Elem, Game, Trip } from '../src/saga/types';

beforeEach(() => setRandom(mulberry32(5))); afterAll(() => setRandom(null));
const R = (el: Elem, form: Recipe['form'], mix: Recipe['mix'] = 'none'): Recipe => ({ el, form, mix });
/** 主人公を、その塔の導師にして、塔に立たせる */
const seat = (g: Game, id: TowerId) => { g.members[g.hero]!.tower = { id, rank: 3, pts: 24 }; g.at = TOWER[id].at; return g; };
/** 主人公だけが、その属性を n 段で使える */
const mage = (n = 5, els: Elem[] = ELEMS) => { const g = G.newGame('noa'); for (const m of Object.values(g.members)) { m.board = m.board.map((p) => (p && (ELEMS as string[]).includes(p.kind) ? null : p)); m.know = {}; } for (const e of els) g.members[g.hero]!.know[e] = n; g.gold = 99999; for (const e of ELEMS) g.lab.motes[e] = 99; return seat(g, 'red'); };
const trip = (g: Game): Trip => { G.depart(g, G.mainTale(g)!); const t = g.trip!; t.cells.forEach((c) => { c.seen = true; delete c.trap; }); return t; };

describe('研究所', () => {
  it('術士はどの街にもいて、得意な属性は5つともそろう', () => { for (const t of TOWNS) expect(MAGES[t.id]?.at).toBe(t.id); expect(new Set(Object.values(MAGES).map((x) => x.el)).size).toBe(5); expect(new Set(Object.values(MAGES).map((x) => x.name)).size).toBe(16); });
  it('240種類の魔法は、名前がどれもちがい、もとの技ともかぶらない', () => { expect(RECIPES.length).toBe(240); const names = RECIPES.map(nameOfRecipe); expect(new Set(names).size).toBe(240); const old = Object.values(ARTS).filter((a) => !a.id.startsWith('w:')).map((a) => a.name); expect(names.filter((n) => old.includes(n))).toEqual([]); for (const r of RECIPES) for (const lv of [1, 2, 3]) expect(ARTS[artId(keyOf(r), lv)]!.power).toBeGreaterThan(0); });
  it('スキル・魔素・お金のどれが欠けても研究できない', () => {
    const g = mage(1, ['fire']); const r = R('fire', 'bolt'); const no = (x: Recipe) => L.lack(g, x.el, L.costOf(g, x)); expect(no(r)).toBeNull(); expect(no(R('fire', 'lance'))).toMatch('火魔法'); expect(no(R('water', 'bolt'))).toMatch('水魔法'); g.lab.motes.fire = 0; expect(no(r)).toMatch('魔素'); g.lab.motes.fire = 9; g.gold = 0; expect(no(r)).toMatch('お金');
  });
  it('成功で段が上がり、大成功は2段。できた魔法は研究した者が覚え、戦いで選べる', () => {
    const g = mage(); const r = R('fire', 'wave', 'metal'); const k = keyOf(r); const c = L.costOf(g, r); const gold = g.gold; const x = L.study(g, r, 'good'); expect(x).toMatchObject({ ok: true, lv: 1, who: g.hero }); expect(g.gold).toBe(gold - c.gold); expect(g.lab.motes.metal).toBe(99 - c.motes.metal!);
    const m = g.members[g.hero]!; expect(artsFor(g, m).map((a) => a.art)).toContain(artId(k, 1)); L.study(g, r, 'great'); expect(L.madeLv(g, k)).toBe(3); expect(artsFor(g, m).map((a) => a.art)).toContain(artId(k, 3)); L.forget(m, k); expect(artsFor(g, m).some((a) => a.art.startsWith('w:'))).toBe(false);
  });
  it('しくじっても手がかりが残り、次の成功の目が増える。大失敗は魔素が残らない', () => {
    const g = seat(mage(3), 'blue'); const r = R('water', 'lance'); const before = okRate(L.studyCheck(g, r).eyes); const c = L.costOf(g, r).motes.water!; L.study(g, r, 'miss'); expect(g.lab.motes.water).toBe(99 - Math.ceil(c / 2)); g.lab.motes.water = 99; expect(L.study(g, r, 'bomb').boom).toBe(true); expect(g.lab.motes.water).toBe(99 - c); expect(okRate(L.studyCheck(g, r).eyes)).toBeGreaterThan(before); expect(L.madeLv(g, keyOf(r))).toBe(0);
  });
  it('覚えられるのは3つまで。スキルが足りない者は覚えられない', () => { const g = seat(mage(), 'blue'); const m = g.members[g.hero]!; for (const f of FORMS) L.study(g, R('wood', f.id), 'good'); expect(m.spells.length).toBe(L.SPELL_MAX); const other = Object.values(g.members).find((x) => x.id !== g.hero)!; expect(L.teach(g, other, 'wood:bolt:none')).toBe(false); });
  it('書いた言葉から、魔法を読み取る', () => {
    const ok = (s: string, x: Partial<Recipe>) => expect(readIdea(s), s).toMatchObject(x); ok('炎の雨で敵を凍らせる', { el: 'fire', form: 'rain', mix: 'water' }); ok('氷の槍', { el: 'water', form: 'lance' }); ok('味方全員を水で回復する', { el: 'water', form: 'heal', mix: 'wood' }); ok('雷で敵全体をしびれさせる', { el: 'metal', form: 'wave', mix: 'metal' }); ok('風で毒をまく', { el: 'wood', form: 'bane' }); ok('岩の壁で仲間を守る', { el: 'earth', form: 'ward' }); ok('火で敵の守りを下げる', { el: 'fire', mix: 'earth' }); ok('水で毒を治す', { el: 'water', form: 'heal', mix: 'metal' }); ok('仲間の攻めを上げる火', { el: 'fire', form: 'brave' }); expect(readIdea('おなかがすいた')).toBeNull();
  });
  it('混ぜた力が、戦いでほんとうに効く', () => {
    const cast = (r: Recipe, hurt = false) => { const g = mage(); trip(g); const t = g.trip!; const k = t.tokens.find((x) => !x.boss) ?? t.tokens[0]!; t.meet = k.id; const b = startBattle(g, k); const me = side(b, 'ally').find((f) => f.ref === g.hero)!; if (hurt) for (const f of side(b, 'ally')) { f.hp = 5; f.ail = { poison: 3, weak: 2 }; } for (const f of side(b, 'foe')) { f.hp = f.max = 99999; f.lp = 99; } const ev = unleash(g, b, [{ plan: { who: me.uid, art: artId(keyOf(r), 3), weapon: null, target: hurt ? me.uid : side(b, 'foe')[0]!.uid }, lv: 5 }]); return { b, me, ev }; };
    const all = cast(R('water', 'heal', 'wood'), true); expect(side(all.b, 'ally').every((f) => f.hp > 5)).toBe(true); const clean = cast(R('earth', 'ward', 'metal'), true); expect(clean.me.ail.poison).toBeUndefined(); expect(clean.me.ail.guard).toBeGreaterThan(0); const both = cast(R('fire', 'brave', 'earth'), true); expect(both.me.ail.guard && both.me.ail.might).toBeTruthy();
    let soft = 0; for (let i = 0; i < 20; i++) soft += Number(cast(R('fire', 'bolt', 'earth')).ev.some((e) => e.t === 'ail' && e.ail === 'soft')); expect(soft).toBeGreaterThan(8); expect(cast(R('fire', 'rain', 'wood')).ev.filter((e) => e.t === 'hit' || e.t === 'miss').length).toBeGreaterThanOrEqual(4);
  });
  it('段を上げるほど強く、どの魔法も、もとの大魔法を大きくは超えない', () => { for (const r of RECIPES) { const [a, , c] = [1, 2, 3].map((n) => ARTS[artId(keyOf(r), n)]!); expect(c!.power).toBeGreaterThan(a!.power); if (!a!.aid) { expect(a!.power * a!.hits).toBeLessThan(2.3); expect(c!.power * c!.hits).toBeLessThan(3.4); } } });
});

describe('盤の魔法を究める', () => {
  it('段が上がると、とどく距離と使い道が増え、疲れが減る', () => {
    const g = mage(3); const t = trip(g); const ids = () => new Set(M.aims(g, 'wood').map((a) => a.use.id)); expect(ids().has('carry')).toBe(false); const far = () => Math.max(0, ...M.aims(g, 'wood').map((a) => gap(t.cells[t.at]!, t.cells[a.cell]!))); g.lab.school.wood = 1; expect(ids().has('carry')).toBe(true); const was = far(); g.lab.school.wood = 2; expect(far()).toBe(was + 1); expect(M.tollOf(g, 'wood')).toBe(5); g.lab.school.wood = 4; expect(M.tollOf(g, 'wood')).toBe(2);
  });
  it('風で飛ぶと隊が移り、泉は1度、主には遠くから手が出せる', () => {
    const g = mage(6); for (const e of ELEMS) g.lab.school[e] = 4; const t = trip(g); const use = (el: Elem, id: string) => M.aims(g, el, [id])[0]; const c = use('wood', 'carry')!; M.cast(g, c, 'good'); expect(t.at).toBe(c.cell); const w = use('water', 'well')!; M.cast(g, w, 'good'); expect(t.cells[w.cell]!.kind).toBe('spring'); expect(use('water', 'well')).toBeUndefined(); const o = use('earth', 'raise')!; M.cast(g, o, 'good'); expect(t.cells[o.cell]!.kind).toBe('ore');
    const box = t.cells.find((x) => x.kind === 'chest')!; box.chest!.locked = true; t.at = neighbors(t.cells, box)[0]!.id; const f = M.aims(g, 'metal', ['fuse']).find((a) => a.cell === box.id)!; M.cast(g, f, 'good'); expect(box.chest).toMatchObject({ locked: false, trap: null });
    const boss = t.tokens.find((k) => k.boss)!; delete t.door; t.at = neighbors(t.cells, t.cells[boss.at]!)[0]!.id; M.cast(g, use('fire', 'kfire')!, 'good'); M.cast(g, use('earth', 'kcrack')!, 'good'); expect(sapsOf(boss)).toEqual(['burn', 'soft']); expect(hurtOf(boss)).toBeGreaterThan(0.1); expect(use('earth', 'kcrack')).toBeUndefined(); for (let i = 0; i < 9 && use('fire', 'kfire'); i++) M.cast(g, use('fire', 'kfire')!, 'good'); expect(use('fire', 'kfire')).toBeUndefined(); expect(hurtOf(boss)).toBeCloseTo(0.42, 2);
  });
  it('研究は4段まで。盤で魔法を決めると魔素が残る', () => { const g = mage(6); for (let i = 1; i <= 4; i++) expect(L.rise(g, 'fire', 'good').lv).toBe(i); expect(L.schoolText('fire', 5)).toBe(''); for (const e of ELEMS) { expect(M.USES.filter((u) => u.el === e && u.need === 1).length).toBe(1); expect(M.USES.filter((u) => u.el === e && u.need === 3).length).toBe(1); } trip(g); const a = M.aims(g, 'fire')[0]!; const n = (g.lab.motes.fire = 10); M.cast(g, a, 'good'); expect(g.lab.motes.fire).toBe(n + 1); });
});

describe('残る記録', () => {
  it('冒険を果たすと魔素が手に入る', () => { const g = mage(); for (const e of ELEMS) g.lab.motes[e] = 0; G.depart(g, G.mainTale(g)!); const r = G.finish(g); expect(r.mote!.n).toBeGreaterThan(0); expect(g.lab.motes[r.mote!.el]).toBe(r.mote!.n); });
  it('セーブしても残り、古いセーブには魔素が少し入る。壊れた値は捨てる', () => {
    const g = mage(); L.study(g, R('fire', 'bolt'), 'great'); L.rise(g, 'metal', 'good'); const b = G.revive(JSON.parse(JSON.stringify(g)))!; expect(b.lab).toEqual(g.lab); expect(b.members[g.hero]!.spells).toEqual(['fire:bolt:none']); expect(sheetOf(b.members[g.hero]!).max).toBe(sheetOf(g.members[g.hero]!).max);
    const old = JSON.parse(JSON.stringify(g)); delete old.lab; for (const m of Object.values(old.members) as { spells?: unknown }[]) delete m.spells; const o = G.revive(old)!; expect(o.lab.motes).toEqual(L.noMotes(4)); expect(o.members[g.hero]!.spells).toEqual([]);
    const bad = JSON.parse(JSON.stringify(g)); bad.lab = { motes: { fire: 1e9, zip: 3 }, made: { 'fire:bolt:none': 99, nope: 2 }, tries: 5, school: { fire: -4, wood: 88 } }; bad.members[g.hero].spells = ['nope', 'fire:bolt:none', 7]; const x = G.revive(bad)!; expect(x.lab.motes).toMatchObject({ fire: 99, wood: 0 }); expect(x.lab.made).toEqual({ 'fire:bolt:none': 3 }); expect(x.lab.school).toEqual({ fire: 0, wood: 4 }); expect(x.members[g.hero]!.spells).toEqual(['fire:bolt:none']);
  });
});

import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import * as G from '../src/saga/game';
import * as U from '../src/saga/rune';
import { ELEMS } from '../src/saga/kinds';
import { WEARS, craft, modsOf, own, plain, refit } from '../src/saga/gear';
import { RECIPES, artId, keyOf } from '../src/saga/weave';
import { artsFor } from '../src/saga/grow';
import { endRound, foeAct, side, startBattle, unleash } from '../src/saga/fight';
import { ARTS } from '../src/saga/arts';
import { nameOf } from '../src/saga/people';
import { mulberry32, setRandom } from '../src/saga/rng';
import type { BattleEvent, Game, Weapon } from '../src/saga/types';

beforeEach(() => setRandom(mulberry32(7))); afterAll(() => setRandom(null));
const RAIN = 'fire:rain:metal'; const HEAL = 'water:heal:wood'; const BOLT = 'fire:bolt:none';
const rich = (): Game => { const g = G.newGame('noa'); for (const e of ELEMS) { g.members[g.hero]!.know[e] = 5; g.lab.motes[e] = 99; } g.gold = 99999; g.bag.iron = 50; g.bag.cloth = 50; for (const k of [RAIN, HEAL, BOLT]) g.lab.made[k] = 1; return g; };
const arm = (g: Game): Weapon => g.weapons.find((w) => w.id === g.members[g.hero]!.arms[0])!;
const wear = (g: Game, slot: 0 | 1): Weapon => { const w = own(g, craft(WEARS.find((x) => x.slot === slot)!.id, 1, { rar: 1 })); g.members[g.hero]!.wear[slot] = w.id; refit(g, g.members[g.hero]!); return w; };
const fightOf = (g: Game) => { G.depart(g, G.mainTale(g)!); const t = g.trip!; delete t.door; const b = startBattle(g, t.tokens.find((k) => !k.boss)!); for (const f of side(b, 'foe')) { f.hp = f.max = 9e6; f.lp = f.maxLp = 999; } return b; };
const names = (ev: BattleEvent[]) => ev.flatMap((e) => (e.t === 'act' ? [e.name] : []));

describe('品への付与', () => {
  it('つくった魔法だけを、枠のある品に、素材を払って付けられる', () => {
    const g = rich(); const w = arm(g); w.rar = 0; expect(U.imbue(g, w, 'earth:bolt:none')).toBe(false); g.bag.iron = 0; expect(U.runeLack(g, 'fire', U.imbueCost(g, w, RAIN))).toMatch('足りない'); expect(U.imbue(g, w, RAIN)).toBe(false); g.bag.iron = 3; const gold = g.gold; const c = U.imbueCost(g, w, RAIN);
    expect(U.imbue(g, w, RAIN)).toBe(true); expect(w.runes).toEqual([{ k: RAIN, lv: 1 }]); expect(g.bag.iron).toBe(2); expect(g.gold).toBe(gold - c.gold); expect(g.lab.motes.metal).toBe(99 - c.motes.metal!); expect(U.imbue(g, w, BOLT)).toBe(false); w.rar = 2; expect(U.imbue(g, w, RAIN)).toBe(false); expect(U.imbue(g, w, BOLT)).toBe(true); expect([0, 1, 2, 3, 4].map((rar) => U.slotsOf({ rar, plus: 0 }))).toEqual([1, 1, 2, 2, 3]); expect([0, 3, 6].map((plus) => U.slotsOf({ rar: 0, plus }))).toEqual([1, 2, 3]);
    expect(modsOf(w).some((m) => m.id === 'e:fire')).toBe(true);
  });
  it('強めると段が上がり、しくじっても下がらない。大成功は2段、上限は5段', () => {
    const g = rich(); const w = arm(g); U.imbue(g, w, RAIN); const r = w.runes![0]!; const easy = U.boostCheck(g, r).diff; const was = g.lab.motes.fire; const c = U.boostCost(g, w, r); expect(U.boost(g, w, r, 'miss').ok).toBe(false); expect(r.lv).toBe(1); expect(g.lab.motes.fire).toBe(was - Math.ceil(c.motes.fire! / 2)); expect(U.boostCheck(g, r).diff).toBeLessThan(easy); expect(U.boost(g, w, r, 'bomb').boom).toBe(true); expect(r.lv).toBe(1); U.boost(g, w, r, 'great'); expect(r.lv).toBe(3); U.boost(g, w, r, 'great'); U.boost(g, w, r, 'great'); expect(r.lv).toBe(U.RUNE_MAX);
  });
  it('武器の魔法は、振るうとひとりでに放たれる。見込みは段とともに上がる', () => {
    const run = (lv: number) => { const g = rich(); const w = arm(g); w.runes = [{ k: RAIN, lv }]; w.dur = w.top = 999; const b = fightOf(g); const f = b.fighters.find((x) => x.ref === g.hero)!; f.max = f.hp = 9e5; const art = artsFor(g, g.members[g.hero]!).find((a) => a.weapon === w.id && !a.art.startsWith('w:'))!; let n = 0; for (let i = 0; i < 400; i++) { const ev = unleash(g, b, [{ plan: { who: f.uid, art: art.art, weapon: w.id, target: side(b, 'foe')[0]!.uid }, lv: 2 }]); if (names(ev).includes(ARTS[artId(RAIN, 1)]!.name)) n++; } return n / 400; };
    const a = run(1); const z = run(5); expect(a).toBeGreaterThan(0.2); expect(a).toBeLessThan(0.37); expect(z).toBeGreaterThan(0.44); expect(z).toBeLessThan(0.6);
  });
  it('3段の武器からは、心得がなくても放てる。HPは減らず、武器がすり減る', () => {
    const g = rich(); const m = g.members[g.hero]!; m.know = {}; m.board = m.board.map((p) => (p && (ELEMS as string[]).includes(p.kind) ? null : p)); const w = arm(g); w.mods = []; w.runes = [{ k: BOLT, lv: 2 }]; expect(artsFor(g, m).some((a) => a.art.startsWith('w:'))).toBe(false); w.runes[0]!.lv = 3; const a = artsFor(g, m).find((x) => x.art === artId(BOLT, 2))!; expect(a.weapon).toBe(w.id);
    const b = fightOf(g); const f = b.fighters.find((x) => x.ref === g.hero)!; const hp = f.hp; const dur = w.dur; const foe = side(b, 'foe')[0]!; const was = foe.hp; unleash(g, b, [{ plan: { who: f.uid, art: a.art, weapon: a.weapon, target: foe.uid }, lv: 2 }]); expect(f.hp).toBe(hp); expect(w.dur).toBe(dur - 4); expect(foe.hp).toBeLessThan(was);
  });
  it('防具の魔法は攻撃を受けたとき、飾りの魔法はターンの終わりに放たれる', () => {
    const g = rich(); wear(g, 0).runes = [{ k: BOLT, lv: 5 }]; wear(g, 1).runes = [{ k: HEAL, lv: 5 }]; const b = fightOf(g); const f = b.fighters.find((x) => x.ref === g.hero)!; f.mod = {}; let hit = 0; let heal = 0;
    for (let i = 0; i < 300; i++) { for (const x of side(b, 'ally')) { x.max = 9e6; x.hp = 4e6; x.lp = x.maxLp; x.ail = {}; } const foe = side(b, 'foe')[0]!; foe.ail = {}; foe.next = [{ i: 0 }]; const ev = foeAct(g, b, foe.uid, [f.uid]); if (names(ev).includes(ARTS[artId(BOLT, 3)]!.name)) hit++; for (const x of side(b, 'ally')) x.ail = {}; const was = side(b, 'ally').map((x) => x.hp); const end = endRound(g, b, side(b, 'ally').map((x) => x.uid)); if (names(end).includes(ARTS[artId(HEAL, 3)]!.name)) { heal++; expect(side(b, 'ally').every((x, j) => x.hp > was[j]!)).toBe(true); } }
    expect(hit / 300).toBeGreaterThan(0.3); expect(heal / 300).toBeGreaterThan(0.36); expect(heal / 300).toBeLessThan(0.56);
  });
  it('240種類のどれを付けても、3つの場所で戦いが壊れない', () => {
    for (const r of RECIPES) { const k = keyOf(r); const g = rich(); arm(g).runes = [{ k, lv: 5 }]; wear(g, 0).runes = [{ k, lv: 5 }]; wear(g, 1).runes = [{ k, lv: 5 }]; const b = fightOf(g); const f = b.fighters.find((x) => x.ref === g.hero)!; const w = arm(g); for (let i = 0; i < 4; i++) { const foe = side(b, 'foe')[0]!; f.hp = f.max; f.lp = f.maxLp; f.ail = {}; w.dur = w.top; for (const a of artsFor(g, g.members[g.hero]!).filter((x) => x.weapon === w.id)) unleash(g, b, [{ plan: { who: f.uid, art: a.art, weapon: w.id, target: ARTS[a.art]!.aid ? f.uid : foe.uid }, lv: 2 }]); foe.ail = {}; foeAct(g, b, foe.uid, [f.uid]); endRound(g, b, [f.uid]); } for (const x of b.fighters) { expect(Number.isFinite(x.hp), k).toBe(true); expect(x.hp).toBeGreaterThanOrEqual(0); } }
  });
  it('はがすと魔素にもどり、知らない魔法は魔導書に写せる。移す、とかすもできる', () => {
    const g = rich(); const w = arm(g); w.runes = [{ k: BOLT, lv: 2 }]; g.lab.motes.fire = 0; expect(U.peel(g, w, w.runes[0]!).fresh).toBe(false); expect(g.lab.motes.fire).toBe(3); expect(w.runes).toBeUndefined(); const k = 'earth:lance:none'; w.runes = [{ k, lv: 1 }]; expect(U.peel(g, w, w.runes[0]!).fresh).toBe(true); expect(g.lab.made[k]).toBe(1);
    const found = own(g, craft(w.def, 1, { rar: 2 })); const x = own(g, plain(w.def)); w.runes = [{ k: RAIN, lv: 4 }]; expect(U.homes(g, w, w.runes[0]!)).not.toContain(found); found.runes = undefined; expect(U.imbue(g, found, RAIN)).toBe(false); expect(U.homes(g, w, w.runes[0]!)).toContain(x); expect(U.melt(g, w)).toBeNull(); expect(U.move(g, w, w.runes[0]!, x)).toBe(true); expect(x.runes).toEqual([{ k: RAIN, lv: 4 }]); expect(w.runes).toBeUndefined(); const metal = g.lab.motes.metal = 0; expect(U.melt(g, x)).toBeTruthy(); expect(g.lab.motes.metal).toBeGreaterThan(metal); expect(g.weapons).not.toContain(x);
  });
  it('セーブに残り、こわれた中身は捨てる。鍛えても消えない', () => {
    const g = rich(); const w = arm(g); w.rar = 2; w.runes = [{ k: RAIN, lv: 4 }]; w.used = 999; expect(G.forge(g, w.id, 'iron')).toBe(true); expect(w.runes).toEqual([{ k: RAIN, lv: 4 }]); g.lab.tries[`r:${RAIN}`] = 2; const raw = JSON.parse(JSON.stringify(g)); const h = G.revive(raw)!; expect(arm(h).runes).toEqual([{ k: RAIN, lv: 4 }]); expect(h.lab.tries[`r:${RAIN}`]).toBe(2);
    raw.weapons.find((x: Weapon) => x.id === w.id).runes = [{ k: 'nope', lv: 2 }, { k: RAIN, lv: 99 }, { k: RAIN, lv: 1 }, null]; expect(arm(G.revive(raw)!).runes).toEqual([{ k: RAIN, lv: 5 }]);
  });
  it('良い品には、はじめから魔法が宿っていることがある', () => { const n = (rar: number) => Array.from({ length: 400 }, () => craft('catclaw', 3, { rar })).filter((w) => w.runes).length / 400; expect(n(1)).toBe(0); expect(n(2)).toBeGreaterThan(0.1); expect(n(4)).toBeGreaterThan(0.18); });
  it('鍛冶屋への頼みを読み取る', () => {
    const g = rich(); const w = arm(g); wear(g, 0); const ask = (s: string) => U.readOrder(g, s, nameOf);
    expect(ask('剣に炎の雨を付けて')).toMatchObject({ job: 'imbue', k: RAIN, unknown: false }); expect(ask('鎧に回復の魔法をまとわせたい')).toMatchObject({ job: 'imbue', k: HEAL }); expect(U.placeOf(ask('鎧に回復の魔法をまとわせたい')!.w)).toBe(1); expect(ask('武器に風の魔法を込めて')).toMatchObject({ job: 'imbue', k: null, unknown: true }); expect(ask('プラズマレインを武器に')).toMatchObject({ k: RAIN });
    expect(ask('武器を鍛えて')?.job).toBe('forge'); expect(ask('武器を直して')?.job).toBe('repair'); expect(ask('武器を打ち直して')?.job).toBe('retune'); expect(ask('武器を強くして')?.job).toBe('forge'); w.runes = [{ k: RAIN, lv: 1 }]; expect(ask('武器の魔法を強くして')).toMatchObject({ job: 'boost', w: { id: w.id } }); expect(ask('魔法をはがして')).toMatchObject({ job: 'peel', w: { id: w.id } }); expect(ask('武器を鋼で鍛えて')).toMatchObject({ job: 'forge', part: 'alloy' }); expect(ask('武器に黒鋼を使って')).toMatchObject({ job: 'forge', part: 'steel' }); expect(ask('武器に刻印を押して')?.job).toBe('brand'); expect(ask('いらない品をとかして')?.job).toBe('melt'); expect(ask('今日はいい天気だね')).toBeNull();
  });
});

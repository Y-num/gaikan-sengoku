import { afterAll, describe, expect, it } from 'vitest';
import { depart, join, mainTale, newGame } from '../src/saga/game';
import { HERO, HEROES } from '../src/saga/tales';
import { lampNeed, makeTrip, neighbors, steps } from '../src/saga/board';
import { floorTale } from '../src/saga/depths';
import { bonusOf, sheetOf } from '../src/saga/grow';
import { aims, cast, schools, spoken, USES } from '../src/saga/spells';
import * as T from '../src/saga/trip';
import { mulberry32, setRandom } from '../src/saga/rng';
import type { Cell, CellKind, Elem, Game } from '../src/saga/types';

afterAll(() => setRandom(null));
const mages = (seed = 3): Game => { setRandom(mulberry32(seed)); const g = newGame('noa'); join(g, 'melchi'); for (const m of Object.values(g.members)) m.know = { fire: 4, metal: 4, water: 4, wood: 4, earth: 4 }; depart(g, mainTale(g)!); g.trip!.tokens = g.trip!.tokens.filter((k) => k.boss); return g; };
/** となりのマスを、ためしたい物に変える */
const put = (g: Game, kind: CellKind, more: Partial<Cell> = {}) => { const t = g.trip!; const c = t.cells.find((x) => x.id && steps(t.cells, 0, true).get(x.id) === 1)!; delete c.chest; delete c.beast; delete c.trap; delete c.block; Object.assign(c, { kind, seen: true, done: false }, more); return c; };
const shoot = (g: Game, el: Elem, id: number, use: string) => { const a = aims(g, el, [use]).find((x) => x.cell === id); expect(a, use).toBeTruthy(); return cast(g, a!, 'good'); };

describe('広い盤', () => {
  it('まっすぐ進むだけでは終わらない広さと、わかれ道がある', () => { for (const h of HEROES) for (const tale of h.tales) { let cells = 0; let forks = 0; for (let s = 1; s <= 12; s++) { setRandom(mulberry32(s)); const t = makeTrip(tale); cells += t.cells.length; const on = t.cells.filter((c) => !c.block); const d = steps(t.cells, 0); forks += on.filter((c) => on.filter((x) => Math.abs((d.get(x.id) ?? 0) - (d.get(c.id) ?? 0)) === 1 && T.canStep({ ...t, at: c.id, door: undefined } as never, x.id)).length >= 3).length; } expect(cells / 12, tale.id).toBeGreaterThan(tale.size * 4); expect(forks / 12, tale.id).toBeGreaterThan(3); } });
  it('奥の扉は、灯をともすまで通れず、主も見えない', () => { for (const tale of [HERO.noa!.tales[0]!, floorTale(10), floorTale(37)]) for (let s = 1; s <= 20; s++) {
    setRandom(mulberry32(s)); const g = newGame('noa'); depart(g, tale); const t = g.trip!; expect(t.door!.need).toBe(lampNeed(tale)); const goal = t.cells.find((c) => c.kind === 'goal')!; const d = steps(t.cells, 0); const lamps = t.cells.filter((c) => c.kind === 'lamp'); expect(lamps.length).toBeGreaterThan(t.door!.need); for (const l of lamps) expect(d.has(l.id)).toBe(true);
    t.at = neighbors(t.cells, goal).find((c) => !c.block)!.id; expect(T.canStep(t, goal.id)).toBe(false); const boss = t.tokens.find((k) => k.boss); if (boss) expect(T.shown(t, boss)).toBe(false);
    for (const l of lamps.slice(0, t.door!.need)) T.kindle(g, l.id); expect(T.shutDoor(t)).toBe(0); expect(goal.seen).toBe(true); expect(T.canStep(t, goal.id)).toBe(true); if (boss) expect(T.shown(t, boss)).toBe(true);
  } });
  it('集める冒険に扉はない', () => { const t = HEROES.flatMap((h) => h.tales).find((x) => x.goal.kind === 'gather')!; setRandom(mulberry32(1)); expect(makeTrip(t).door).toBeUndefined(); });
});
describe('盤で使う魔法', () => {
  it('火は深い森を焼いて視界を広げる', () => { const g = mages(); const c = put(g, 'wood'); const r = shoot(g, 'fire', c.id, 'grove'); expect(c.kind).toBe('ash'); expect(r.flips.length).toBeGreaterThan(0); });
  it('雷は装置を動かし、灯に電気を通す', () => { const g = mages(); const c = put(g, 'engine'); shoot(g, 'metal', c.id, 'power'); expect(c.done).toBe(true); expect(g.trip!.door!.lit).toBe(1); const b = mages(5); const l = put(b, 'lamp'); shoot(b, 'metal', l.id, 'bulb'); expect(l.done).toBe(true); });
  it('氷は川を凍らせ、歩いて渡れるようにする', () => { const g = mages(); const c = put(g, 'block', { block: { type: 'water', diff: 3, open: false } }); expect(T.canStep(g.trip!, c.id)).toBe(false); shoot(g, 'water', c.id, 'freeze'); expect(c.block!.by).toBe('ice'); expect(T.canStep(g.trip!, c.id)).toBe(true); });
  it('足を止めた敵は、その間は動かない', () => { const g = mages(); const t = g.trip!; const far = t.cells.find((c) => steps(t.cells, 0).get(c.id) === 2 && !c.block)!; far.seen = true; t.tokens.push({ id: 99, at: far.id, foes: ['wolf'], mode: 'hunt', boss: false, weak: false }); shoot(g, 'water', far.id, 'hold'); const k = t.tokens.find((x) => x.id === 99)!; for (let i = 0; i < 4; i++) { T.tick(g); expect(k.at).toBe(far.id); } });
  it('どの使い道も、条件のそろった盤で働く。スキルがなければ使えない', () => {
    const seen = new Set<string>(); const kinds: CellKind[] = ['wood', 'lamp', 'engine', 'ice', 'nest', 'miasma', 'ore', 'burn', 'mire', 'herb', 'fog', 'warp']; for (const k of kinds) { const g = mages(7); put(g, k); for (const el of schools(g)) for (const a of aims(g, el)) { const copy: Game = JSON.parse(JSON.stringify(g)); expect(cast(copy, aims(copy, el).find((x) => x.cell === a.cell)!, 'great').text.length).toBeGreaterThan(4); seen.add(a.use.id); } }
    for (const type of ['water', 'cliff', 'thorn', 'ward', 'gate'] as const) { const g = mages(7); const c = put(g, 'block', { block: { type, diff: 3, open: false } }); for (const el of schools(g)) for (const a of aims(g, el)) { if (a.cell !== c.id) continue; const copy: Game = JSON.parse(JSON.stringify(g)); cast(copy, aims(copy, el).find((x) => x.cell === a.cell)!, 'good'); expect(copy.trip!.cells[c.id]!.block!.open).toBe(true); seen.add(a.use.id); } }
    { const g = mages(7); const c = put(g, 'plain', { trap: { type: 'pit', diff: 3, known: true, live: true } }); g.trip!.tokens.push({ id: 99, at: c.id, foes: ['wolf', 'wolf'], mode: 'roam', boss: false, weak: false }); for (const el of schools(g)) for (const u of USES.filter((x) => x.el === el)) { const copy: Game = JSON.parse(JSON.stringify(g)); const a = aims(copy, el, [u.id])[0]; if (a) { cast(copy, a, 'great'); seen.add(u.id); } } }
    // 研究所で究めると使えるもの。究めていないうちは、どこにも使えない
    for (const u of USES.filter((x) => x.need)) { expect(seen.has(u.id), u.id).toBe(false); const g = mages(7); const c = put(g, u.id === 'fuse' ? 'chest' : 'plain', u.id === 'fuse' ? { chest: { diff: 3, locked: true, trap: 'gas', read: true, open: false, loot: { t: 'gold', n: 5 } } } : {}); g.trip!.tokens = g.trip!.tokens.filter((k) => k.at !== c.id); if (u.need === 3) { delete g.trip!.door; g.trip!.tokens.push({ id: 99, at: c.id, foes: ['wolf'], mode: 'guard', boss: true, weak: false }); } expect(aims(g, u.el, [u.id]), u.id).toEqual([]); g.lab.school[u.el] = u.need!; let at = c.id; if (u.id === 'carry') { /* 隣へは飛べない。2マス先なら飛べる */ expect(aims(g, u.el, [u.id]).some((x) => x.cell === c.id)).toBe(false); const d = steps(g.trip!.cells, 0, true); const o = g.trip!.cells.find((x) => d.get(x.id) === 2)!; delete o.chest; delete o.trap; delete o.block; Object.assign(o, { kind: 'plain', seen: true, done: false }); g.trip!.tokens = g.trip!.tokens.filter((k) => k.at !== o.id); at = o.id; } const a = aims(g, u.el, [u.id]).find((x) => x.cell === at); expect(a, u.id).toBeTruthy(); cast(g, a!, 'great'); seen.add(u.id); }
    expect(USES.filter((u) => !seen.has(u.id)).map((u) => u.id)).toEqual([]); const g = newGame('noa'); for (const m of Object.values(g.members)) { m.board = m.board.map(() => null); m.know = {}; } depart(g, mainTale(g)!); expect(schools(g)).toEqual([]);
  });
  it('書いた文から、魔法と使い道を読む。料理や合図の火とはまちがえない', () => { const g = mages(); put(g, 'wood'); expect(spoken(g, '森を燃やして視界を広げる')?.el).toBe('fire'); expect(spoken(g, '森を燃やして視界を広げる')?.only).toContain('grove'); const r = mages(); put(r, 'block', { block: { type: 'water', diff: 3, open: false } }); expect(spoken(r, '川を凍らせて渡る')?.only).toContain('freeze'); const e = mages(); put(e, 'engine'); expect(spoken(e, '雷で装置を動かす')?.only).toContain('power'); for (const s of ['肉を火で焼いて食べる', 'たき火をして休む', '新たな仲間を募る', '石を投げる']) expect(spoken(g, s)).toBeNull(); });
});
describe('連結', () => { it('となりあう同じ組は連結になり、同じスキルどうしは共鳴する', () => { const g = newGame('noa'); const m = g.members.noa!; const b = m.board.map(() => null) as typeof m.board; b[0] = { kind: 'sword', lv: 2 }; const one = sheetOf(m, b); b[1] = { kind: 'sword', lv: 2 }; const two = sheetOf(m, b); expect(bonusOf(b).chains[0]!.slots).toEqual([0, 1]); expect(bonusOf(b).twins).toEqual([0, 1]); expect((two.mod.dmg ?? 0) - (one.mod.dmg ?? 0)).toBe(3); expect(two.skills.sword! - one.skills.sword!).toBe(1); }); });

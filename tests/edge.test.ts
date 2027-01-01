import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import * as F from '../src/saga/fight';
import * as G from '../src/saga/game';
import * as P from '../src/saga/ploy';
import * as T from '../src/saga/trip';
import * as Z from '../src/saga/snipe';
import * as M from '../src/saga/spells';
import { ARTS } from '../src/saga/arts';
import { CAP, LORD, aloft, hurtOf, sap, sapsOf, wound } from '../src/saga/edge';
import { TRAIT, TRAITS, alive, answers, mightOf, pierce, riseOf, traitsOfFoe, wardOf } from '../src/saga/traits';
import { odds } from '../src/saga/odds';
import { readOrders } from '../src/saga/fray';
import { WEARS, craft, own } from '../src/saga/gear';
import { FOES } from '../src/saga/foes';
import { neighbors } from '../src/saga/board';
import { ALL_KINDS } from '../src/saga/kinds';
import { mulberry32, setRandom } from '../src/saga/rng';
import type { Fighter, Game, Link, Token } from '../src/saga/types';

beforeEach(() => setRandom(mulberry32(11))); afterAll(() => setRandom(null));
const field = (know = 3): Game => { const g = G.newGame('noa'); G.join(g, 'melchi'); for (const m of Object.values(g.members)) for (const k of ALL_KINDS) m.know[k] = know; G.depart(g, G.mainTale(g)!); const t = g.trip!; delete t.door; t.cells.forEach((c) => { c.seen = true; }); return g; };
const near = (g: Game, foes = ['wolf']): Token => { const t = g.trip!; const c = neighbors(t.cells, T.here(t)).find((x) => !x.block || x.block.open)!; const k = t.tokens.find((x) => !x.boss)!; t.tokens = [k, ...t.tokens.filter((x) => x.boss)]; k.foes = foes; k.at = c.id; c.seen = true; return k; };
const foesOf = (g: Game, k: Token) => { g.trip!.meet = k.id; return F.startBattle(g, k); };
const swing = (g: Game, foe: string, art: string, prep: (f: Fighter) => void = () => {}) => { let n = 0; for (let s = 1; s <= 30; s++) { setRandom(mulberry32(s)); const k = near(g, [foe]); const b = foesOf(g, k); const f = F.side(b, 'foe')[0]!; f.hp = f.max = 9e5; f.lp = f.maxLp = 900; f.firm = 0; prep(f); F.unleash(g, b, [{ plan: { who: F.side(b, 'ally')[0]!.uid, art, weapon: null, target: f.uid }, lv: 3 } as Link]); n += f.max - f.hp; } return n; };

describe('戦う前の備え', () => {
  it('傷は重なり、上限で止まり、戦いのはじめのHPに出る', () => { const g = field(); const k = near(g); const full = F.side(foesOf(g, k), 'foe')[0]!.hp; wound(k, 0.2); wound(k, 0.1); expect(hurtOf(k)).toBeCloseTo(0.3); expect(F.side(foesOf(g, k), 'foe')[0]!.hp / full).toBeCloseTo(0.7, 1); for (let i = 0; i < 9; i++) wound(k, 0.3); expect(hurtOf(k)).toBe(CAP); const lord = g.trip!.tokens.find((x) => x.boss)!; for (let i = 0; i < 9; i++) wound(lord, 0.3); expect(hurtOf(lord)).toBe(LORD); });
  it('不調はいくつでも仕込め、同じものは重ならない', () => { const g = field(); const k = near(g); sap(k, 'burn'); sap(k, 'soft'); sap(k, 'burn'); expect(sapsOf(k)).toEqual(['burn', 'soft']); expect(F.side(foesOf(g, k), 'foe')[0]!.ail).toMatchObject({ burn: 3, soft: 3 }); });
  it('狙い撃ちは、届く敵だけをねらい、当たれば傷を負わせて気づかれる', () => { const g = field(); const k = near(g); k.mode = 'roam'; const ck = Z.shotCheck(g, k)!; expect(Z.marks(g)).toContain(k); expect(ck.rate).toBeGreaterThan(0); Z.shoot(g, k, 'miss', ck); expect(hurtOf(k)).toBe(0); Z.shoot(g, k, 'good', ck); expect(hurtOf(k)).toBeGreaterThan(0.1); expect(k.mode).toBe('hunt'); const none = field(0); for (const m of Object.values(none.members)) m.board = m.board.map(() => null) as typeof m.board; near(none); expect(Z.marks(none)).toEqual([]); });
  it('炎は同じ敵に何度でも重なる', () => { const g = field(); const k = near(g); let n = 0; while (n < 20) { const a = M.aims(g, 'fire').find((x) => x.cell === k.at && x.use.id === 'scorch'); if (!a) break; M.cast(g, a, 'good'); n++; } expect(n).toBeGreaterThan(1); expect(hurtOf(k)).toBeGreaterThan(0.3); });
  it('風をまとうと、川をこえられ、先手で空から襲う', () => { const g = field(); const t = g.trip!; const a = M.aims(g, 'wood').find((x) => x.use.id === 'soar')!; expect(a.cell).toBe(t.at); const c = neighbors(t.cells, T.here(t))[0]!; t.tokens = t.tokens.filter((k) => k.at !== c.id); c.block = { type: 'water', open: false } as never; expect(T.canStep(t, c.id)).toBe(false); M.cast(g, a, 'good'); expect(aloft(t)).toBe(true); expect(T.canStep(t, c.id)).toBe(true); c.block = { type: 'gate', open: false } as never; expect(T.canStep(t, c.id)).toBe(false); const k = near(g); for (const f of F.side(foesOf(g, k), 'ally')) expect(f.ail.high).toBeGreaterThan(0); });
  it('退くと、倒した敵は消え、残りの敵の傷はそのまま残る', () => { const g = field(); const t = g.trip!; const k = near(g, ['wolf', 'wolf']); const b = foesOf(g, k); t.at = k.at; const [x, y] = F.side(b, 'foe'); x!.out = true; x!.hp = 0; y!.hp = y!.max * 0.5; expect(P.breakOff(g, b)).toBe(true); expect(k.foes).toEqual(['wolf']); expect(hurtOf(k)).toBeCloseTo(0.5, 1); expect(t.at).not.toBe(k.at); expect(t.meet).toBeNull(); });
  it('退く手は言葉でも選べる。うまくいけば戦いが終わる', () => { const g = field(); const k = near(g); const b = foesOf(g, k); const me = F.side(b, 'ally')[0]!; expect(readOrders(g, b, 'いったん退く', [], null, me.uid).plan[0]?.art).toBe('m:flee'); for (let i = 0; i < 30 && !b.result; i++) P.deed(g, b, { who: me.uid, art: 'm:flee', weapon: null, target: me.uid }); expect(b).toMatchObject({ result: 'flee', back: true }); });
  it('備えるほど、勝算が上がる。見立ては、いまの旅を変えない', () => { const g = field(0); const k = g.trip!.tokens.find((x) => x.boss)!; g.trip!.meet = k.id; for (const m of Object.values(g.members)) m.lp = Math.min(m.lp, 3); const was = JSON.stringify(g); const raw = odds(g, 30).rate; expect(JSON.stringify(g)).toBe(was); k.hurt = LORD; k.ail = 'stun'; k.more = ['soft', 'weak']; g.trip!.edge = 'ally'; expect(odds(g, 30).rate).toBeGreaterThan(raw); });
});
describe('敵の性質', () => {
  it('どの性質にも、もつ敵と破る手がある', () => { for (const x of TRAITS) { expect(Object.keys(FOES).some((id) => traitsOfFoe(id).includes(x)), x.name).toBe(true); expect(answers(field(), x), x.name).toBe(true); } });
  it('硬い殻は武器を半分にし、守り低下や体勢くずれで消える', () => { const g = field(); const plain = swing(g, 'crab', 'punch'); const soft = swing(g, 'crab', 'punch', (f) => { f.ail.down = 2; }); expect(soft / plain).toBeGreaterThan(2); const k = near(g, ['crab']); const f = F.side(foesOf(g, k), 'foe')[0]!; expect(alive(f)).toContain(TRAIT.shell); f.ail.soft = 2; expect(alive(f)).toEqual([]); });
  it('切り札と地形は、性質をつらぬく', () => { const g = field(); for (const id of ['crab', 'wisp', 'moth', 'acolyte']) { const f = F.side(foesOf(g, near(g, [id])), 'foe')[0]!; for (const a of Object.values(ARTS)) if (a.heat || a.prop) expect(pierce(f, a, false).rate).toBe(1); } });
  it('魔法を宿した武器は、実体のない敵にも通る', () => { const g = field(); const f = F.side(foesOf(g, near(g, ['wisp'])), 'foe')[0]!; expect(pierce(f, ARTS.punch!, false).rate).toBeLessThan(0.5); expect(pierce(f, ARTS.punch!, false, ['fire']).rate).toBe(1); });
  it('防具に宿した魔法は、同じ属性の攻撃だけを弱める', () => { const g = field(); const id = g.hero; const w = own(g, craft(WEARS.find((x) => x.slot === 0)!.id, 1, { rar: 1 })); g.members[id]!.wear[0] = w.id; w.runes = [{ k: 'fire:bolt:none', lv: 3 }]; const b = foesOf(g, near(g)); const me = F.side(b, 'ally').find((x) => x.ref === id)!; expect(wardOf(g, me, 'fire')).toBeGreaterThan(0.2); expect(wardOf(g, me, 'water')).toBe(0); });
});
describe('敵の強さ', () => { it('隊が見合う強さをこえると、敵のHPも攻めも上がる。技の数では上がらない', () => { const g = field(); const k = near(g); const a = F.side(foesOf(g, k), 'foe')[0]!; const m0 = mightOf(g); for (const m of Object.values(g.members)) m.arts = [...m.arts]; expect(mightOf(g)).toBe(m0); for (const m of Object.values(g.members)) m.grown += 900; expect(riseOf(g, g.trip!.tale)).toBeGreaterThan(1.2); const z = F.side(foesOf(g, k), 'foe')[0]!; expect(z.max).toBeGreaterThan(a.max * 1.2); expect(z.atk).toBeGreaterThan(a.atk * 1.2); }); });

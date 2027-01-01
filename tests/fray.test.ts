import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import * as F from '../src/saga/fight';
import * as G from '../src/saga/game';
import * as P from '../src/saga/ploy';
import * as T from '../src/saga/tactics';
import { ARTS } from '../src/saga/arts';
import { DUOS, PROPS, SECRETS, ULTS, WHIMS } from '../src/saga/secret';
import { readOrders } from '../src/saga/fray';
import { ALL_KINDS } from '../src/saga/kinds';
import { chance, mulberry32, setRandom } from '../src/saga/rng';
import type { Battle, BattleEvent, Fighter, Game, Link } from '../src/saga/types';

beforeEach(() => setRandom(mulberry32(7))); afterAll(() => setRandom(null));
const begin = (foes = ['wolf', 'thug']): { g: Game; b: Battle; foe: Fighter; me: Fighter } => { const g = G.newGame('noa'); G.join(g, 'melchi'); for (const m of Object.values(g.members)) for (const k of ALL_KINDS) m.know[k] = 4; G.depart(g, G.mainTale(g)!); const t = g.trip!; delete t.door; const k = t.tokens.find((x) => !x.boss)!; k.foes = foes; t.meet = k.id; const b = F.startBattle(g, k); for (const f of b.fighters) { f.hp = f.max = 9e5; if (f.side === 'foe') f.lp = f.maxLp = 900; } return { g, b, foe: F.side(b, 'foe')[0]!, me: F.side(b, 'ally')[0]! }; };
const link = (who: Fighter, art: string, to: Fighter, lv = 3, mate?: string): Link => ({ plan: { who: who.uid, art, weapon: null, target: to.uid, ...(mate ? { mate } : {}) }, lv });
const has = (ev: BattleEvent[], t: BattleEvent['t']) => ev.some((e) => e.t === t);

describe('戦いの手', () => {
  it('切り札・合体技・地形・とっさの一手は、名前も印も重ならない', () => { const n = Object.values(ARTS).map((a) => a.name); expect(SECRETS.map((a) => a.name).filter((x) => n.filter((y) => y === x).length > 1)).toEqual([]); expect(new Set(SECRETS.map((a) => a.id)).size).toBe(SECRETS.length); expect(ULTS).toHaveLength(11); });
  it('切り札は闘志を使う。足りなければ出ない', () => { const { g, b, foe, me } = begin(); b.heat = 59; expect(has(F.unleash(g, b, [link(me, 'u:fist', foe)]), 'hit')).toBe(false); b.heat = 80; expect(has(F.unleash(g, b, [link(me, 'u:fist', foe)]), 'hit')).toBe(true); expect(b.heat).toBeLessThan(45); expect(b.tal.ult).toBe(1); });
  it('どの切り札・合体技・地形・一手も、最後まで放てる', () => { for (const a of [...ULTS, ...DUOS, ...PROPS, ...WHIMS]) { const { g, b, foe, me } = begin(); b.heat = 100; if (a.prop && a.id.startsWith('p:')) b.props = [a.id]; const mate = a.mate ? F.side(b, 'ally')[1]!.uid : undefined; const ev = F.unleash(g, b, [link(me, a.id, foe, 3, mate)]); expect(has(ev, 'act'), a.name).toBe(true); expect(has(ev, a.aid ? (a.aid === 'heal' ? 'heal' : 'ail') : 'hit'), a.name).toBe(true); if (a.prop) { expect(b.props).not.toContain(a.id); expect(has(F.unleash(g, b, [link(me, a.id, foe)]), 'act')).toBe(false); } } });
  it('合体技の相手は、別の、動ける仲間', () => { const { g, b } = begin(); for (const f of F.side(b, 'ally')) for (const d of P.duosOf(g, b, f)) { expect(d.mate).not.toBe(f.uid); expect(F.find(b, d.mate!).side).toBe('ally'); } expect(F.side(b, 'ally').some((f) => P.duosOf(g, b, f).length)).toBe(true); });
  it('反応は、不調と技の種類で決まり、もとの不調は消える', () => { for (const r of T.REACTS) { const { g, b, foe, me } = begin(); foe.ail = { [r.has]: 3 }; const art = Object.values(ARTS).find((a) => a.kind === r.by[0] && !a.aid && !a.heat && !a.prop && !a.ail && !a.id.startsWith('w:')) ?? Object.values(ARTS).find((a) => a.kind === r.by[0] && !a.aid && !a.heat && !a.prop)!; const ev = F.unleash(g, b, [link(me, art.id, foe)]); expect(ev.find((e) => e.t === 'react'), r.name).toMatchObject({ name: r.name }); expect(!!foe.ail[r.has], r.name).toBe(!!r.stay); } });
  it('体勢がくずれた敵は動けず、傷が深くなる', () => { const { g, b, foe } = begin(); const out: BattleEvent[] = []; foe.next = [{ i: 0, big: true }]; F.rock(b, foe, 9999, out); expect(has(out, 'down')).toBe(true); expect(F.charging(foe)).toBe(false); expect(F.foeAct(g, b, foe.uid, [])).toEqual([]); F.endRound(g, b, []); expect(foe.ail.down).toBe(1); expect(foe.ail.stun).toBeUndefined(); F.endRound(g, b, []); expect(foe.ail.down).toBeUndefined(); });
});
describe('行動', () => {
  const go = (g: Game, b: Battle, who: Fighter, art: string, to: Fighter) => P.deed(g, b, { who: who.uid, art, weapon: null, target: to.uid });
  const taken = (f: (x: ReturnType<typeof begin>) => void) => { let n = 0; for (let s = 1; s <= 60; s++) { setRandom(mulberry32(s)); const x = begin(['thug']); f(x); x.foe.next = [{ i: 0 }]; const was = x.me.hp; F.foeAct(x.g, x.b, x.foe.uid, [x.me.uid]); n += was - x.me.hp; } return n; };
  it('身構えると、受ける傷が半分ほどになる。円陣ならさらに減る', () => { const plain = taken(() => {}); const held = taken(({ g, b, me }) => go(g, b, me, 'm:brace', me)); expect(held / plain).toBeGreaterThan(0.4); expect(held / plain).toBeLessThan(0.6); expect(taken(({ b }) => { b.form = 'circle'; })).toBeLessThan(plain * 0.85); });
  it('かばう・挑発・高い所は、ねらわれる者を変える', () => { const { g, b, foe, me } = begin(['thug']); const pal = F.side(b, 'ally')[1]!; const hitOf = () => { foe.next = [{ i: 0 }]; foe.ail = {}; return F.foeAct(g, b, foe.uid, [me.uid, pal.uid]).find((e): e is Extract<BattleEvent, { t: 'act' }> => e.t === 'act')!.targets[0]; }; go(g, b, pal, 'm:bait', pal); for (let i = 0; i < 8; i++) expect(hitOf()).toBe(pal.uid); go(g, b, me, 'm:cover', pal); for (let i = 0; i < 8; i++) expect(hitOf()).toBe(me.uid); F.endRound(g, b, []); expect(me.cover).toBeUndefined(); go(g, b, me, 'm:high', me); for (let i = 0; i < 8; i++) expect(hitOf()).toBe(pal.uid); });
  it('ためた次の攻撃だけが強くなる', () => { const sum = (c: boolean) => { let n = 0; for (let s = 1; s <= 40; s++) { setRandom(mulberry32(s)); const { g, b, foe, me } = begin(); foe.firm = 0; if (c) me.ail.focus = 3; const was = foe.hp; F.unleash(g, b, [link(me, 'punch', foe)]); n += was - foe.hp; expect(me.ail.focus).toBeUndefined(); } return n; }; expect(sum(true) / sum(false)).toBeGreaterThan(1.6); });
  it('罠は次に動いた敵の手を止める。盗みは1体1度。道具は持っている分だけ', () => { const { g, b, foe, me } = begin(['thug']); go(g, b, me, 'm:trap', me); foe.next = [{ i: 0 }]; const ev = F.foeAct(g, b, foe.uid, [me.uid]); expect(ev.some((e) => e.t === 'act')).toBe(false); expect(b.traps).toHaveLength(0); for (let i = 0; i < 30; i++) go(g, b, me, 'm:steal', foe); expect(b.tal.stole).toBe(1); g.bag.salve = 1; me.hp = 1; go(g, b, me, 'i:salve', me); expect(me.hp).toBeGreaterThan(60); const hp = me.hp; go(g, b, me, 'i:salve', me); expect([g.bag.salve, me.hp]).toEqual([0, hp]); g.bag.smoke = 1; go(g, b, me, 'i:smoke', me); expect(b.result).toBe('flee'); });
  it('技能のない者には、技能の要る行動が出ない', () => { const { g, b, me } = begin(); const m = g.members[me.ref]!; const all = P.movesFor(g, b, me, []).length; m.know = {}; const l = P.movesFor(g, b, me, []); expect(l.length).toBeLessThan(all); expect(l.some((v) => v.id === 'm:brace')).toBe(true); });
  it('敵の特別な手は、どれも最後まで行われる', () => { for (const s of T.SPECIALS) { const { g, b, foe, me } = begin(['wisp', 'wolf']); foe.hp = 1000; foe.next = [{ i: 0, sp: s.id }]; expect(F.intents(foe)[0]!.name).toBe(s.name); const ev = F.foeAct(g, b, foe.uid, [me.uid]); expect(ev.find((e) => e.t === 'act'), s.name).toMatchObject({ name: s.name }); if (s.id === 'shift') expect(T.weakOf(foe)).toBe(foe.weak); } });
  it('おまかせは、いつも5つまでで、闘志を使いすぎない', () => { for (let s = 1; s <= 60; s++) { setRandom(mulberry32(s)); const { g, b } = begin(chance(0.5) ? ['wolf', 'thug', 'wisp'] : ['B:alpha']); b.heat = s * 1.6; const p = P.advise(g, b); expect(p).toHaveLength(F.ACTS); expect(P.heatOf(p)).toBeLessThanOrEqual(b.heat); expect(T.FORM[P.bestForm(b, p)]).toBeTruthy(); } });
});
describe('自由に書く作戦', () => {
  const say = (text: string, f?: (b: Battle, g: Game) => void) => { const { g, b, foe } = begin(); b.props = ['p:cart']; g.bag.salve = 2; f?.(b, g); return { ...readOrders(g, b, text, [], foe.uid, 'a:noa'), b }; };
  const arts = (text: string, f?: (b: Battle, g: Game) => void) => say(text, f).plan.map((p) => `${p.who.slice(2)}:${p.art}`);
  it.each([
    ['ガルムがノアをかばう', 'garm:m:cover'], ['ノアは身構える', 'noa:m:brace'], ['荷車を突っこませろ', 'noa:p:cart'], ['砂を目にかける', 'noa:x:sand'], ['足をひっかけて転ばせる', 'noa:x:trip'], ['ガルムが敵を挑発する', 'garm:m:bait'], ['ノアにポーションを飲ませる', ':i:salve'], ['罠をしかける', 'noa:m:trap'], ['ノアが盗む', 'noa:m:steal'], ['力をためる', 'noa:m:charge'],
  ])('「%s」', (text, want) => { expect(arts(text)[0]).toContain(want); });
  it('名前・相手・順番を読む', () => { const r = say('メルキオラが火でならず者を焼いて、ノアが斬る'); expect(r.plan.map((p) => p.who)).toEqual(['a:melchi', 'a:noa']); expect(ARTS[r.plan[0]!.art]!.kind).toBe('fire'); expect(r.plan.every((p) => p.target === 'f:1')).toBe(true); });
  it('かばう相手、全員、陣形、切り札、しないこと', () => { expect(say('ガルムがノアをかばう').plan[0]!.target).toBe('a:noa'); expect(say('全員で攻撃').plan.length).toBe(4); expect(say('円陣を組む').form).toBe('circle'); expect(ARTS[say('ノアの切り札で倒す', (b) => { b.heat = 90; }).plan[0]!.art]!.heat).toBe(60); expect(say('ノアの切り札で倒す', (b) => { b.heat = 10; }).plan).toEqual([]); expect(say('攻撃しない').plan).toEqual([]); expect(say('むにゃむにゃ').ok).toBe(false); });
});

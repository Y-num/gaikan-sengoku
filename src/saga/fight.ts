/** 戦い。1ターンに5回まで行動を決め、1つずつリールを止める。つないだ技はまとめて放たれ、強くなる */
import type { Ail, Battle, BattleEvent, Fighter, Game, Kind, Link, Plan, Rune, Stat, Token, Weapon, Elem } from './types';
import { savor } from './bento';
import { FOES, type FoeAct } from './foes';
import { ARTS, type Art } from './arts';
import { fineRate, gather } from './lab';
import { runeArt, runeRate } from './rune';
import { artId } from './weave';
import { ELEM, ELEMS, KINDS, isElem } from './kinds';
import { nameOf } from './people';
import { artsFor, sheetOf, sparkArt, sparkRate, weaponName, weaponOf, weaponPower } from './grow';
import { AIL_MODS, DULL, WEAR, addUp, dull as blunt, find as findGear, fullPower, localMods, own, wearIn } from './gear';
import { addPart, strip, type Haul } from './parts';
import { bestMod, gain } from './gifts';
import { addBook, anyKind, foeKind } from './learn';
import { present } from './crew';
import { raise } from './elites';
import { kataOf, sumOf } from './kata';
import { hardOf } from './cells';
import { LV_RATE } from './reel';
import { mark, spendBoon } from './trip';
import { chance, clamp, irand, pick, rnd, shuffle } from './rng';
import { known, type Veil } from './unveil';
import { AIM, AIMS, FORM, SPECIAL, SPECIALS, isWeak, reactOf, shakyOf, weakOf } from './tactics';
import { PROPS } from './secret';
import { PLACES, elemRate } from './places';
import { aloft, hurtOf, sapsOf } from './edge';
import { alive as traitsOn, charmed, pierce, riseOf, scalds, wardOf } from './traits';

export const ACTS = 5;
/** 敵の強さの全体のつまみ。自動プレイの結果を見て決めた */
export const TOUGH = { hp: 10, bossHp: 12, bossLp: 8, atk: 3.4, mob: 1.5, deep: 0.9, deepHp: 1, deepBoss: 1.6, bare: 1, rise: 0.14 };
/** 冒険地の主は、同じ名の敵より、ひとまわり強い */
/** 冒険地のふつうの敵への上乗せ */
export const WILD = { hp: 2.2, atk: 2.1 };
export const LORD = { hp: 7, atk: 2.1, lp: 6 };
export const CHAIN = [1, 1, 1.35, 1.7, 2.1, 2.6];
export const AIL: Record<Ail, { name: string; mark: string; good: boolean }> = { stun: { name: '動けない', mark: '止', good: false }, poison: { name: '毒', mark: '毒', good: false }, soft: { name: '守り低下', mark: '脆', good: false }, weak: { name: '攻め低下', mark: '弱', good: false }, guard: { name: '守り上昇', mark: '盾', good: true }, might: { name: '攻め上昇', mark: '力', good: true }, burn: { name: '燃える', mark: '火', good: false }, wet: { name: '濡れ', mark: '水', good: false }, bleed: { name: '出血', mark: '血', good: false }, mark: { name: '急所', mark: '急', good: false }, down: { name: '体勢くずれ', mark: '崩', good: false }, brace: { name: '身構え', mark: '構', good: true }, focus: { name: '力ため', mark: '溜', good: true }, bait: { name: '挑発', mark: '挑', good: true }, high: { name: '高い所', mark: '高', good: true } };
/** ターンの終わりに減るHPの割合。[ふつう, 主] */
const DOT: Partial<Record<Ail, [number, number]>> = { poison: [0.08, 0.04], burn: [0.06, 0.03], bleed: [0.05, 0.025] };
/** 闘志をためる */
export const HEAT_MAX = 100;
export const warm = (b: Battle, n: number) => { b.heat = clamp(b.heat + n * (n > 0 ? 1 + FORM[b.form]!.heat / 100 : 1), 0, HEAT_MAX); };
const NO: Record<Stat, number> = { str: 0, skl: 0, spd: 0, mnd: 0, mag: 0, vit: 0 };

/** まだ知らない手は、戦いの目標にしない */
const AIM_VEIL: Partial<Record<string, Veil>> = { react: 'ult', ult: 'ult', duo: 'ult', prop: 'props', move: 'moves' };
export function startBattle(g: Game, k: Token): Battle {
  const t = g.trip!; const fighters: Fighter[] = [];
  for (const id of g.party) { const m = g.members[id]!; if (m.lp <= 0 || !present(t, id)) continue; const s = sheetOf(m); fighters.push({ uid: `a:${id}`, ref: id, name: nameOf(id), side: 'ally', hp: m.hp, max: s.max, lp: m.lp, maxLp: s.maxLp, stats: { ...s.stats }, atk: 0, def: s.stats.vit, rank: 0, ail: {}, out: false, boss: false, mod: s.mod, lp0: m.lp }); }
  const power = t.tale.power ?? 1; const rise = riseOf(g, t.tale); const down = 1 - Math.exp(-(t.tale.floor ?? 0) / 10); if (aloft(t)) for (const f of fighters) { f.ail.high = 2; f.ail.might = 2; } const pet = spendBoon(t, 'beast'); if (spendBoon(t, 'feast')) for (const f of fighters) f.ail.might = 3; const same = new Map<string, number>(); k.foes.forEach((f) => same.set(f, (same.get(f) ?? 0) + 1)); const seen = new Map<string, number>();
  k.foes.forEach((id, i) => { const f = FOES[id]!; const n = seen.get(id) ?? 0; seen.set(id, n + 1); const cut = (1 - hurtOf(k)) * (pet ? 0.8 : 1); const top = Math.round(f.hp * power * rise * (id.startsWith('B:') ? TOUGH.bossHp * (1 + down * TOUGH.deepBoss) : TOUGH.hp * (1 + down * TOUGH.deepHp)) * (1 + f.rank * TOUGH.rise)); const lp = f.lp + (id.startsWith('B:') ? TOUGH.bossLp + Math.floor(f.rank * 0.8) + Math.floor((t.tale.floor ?? 0) / 6) : Math.floor(f.rank / 3)); const hp = Math.round(top * cut); fighters.push({ uid: `f:${i}`, ref: id, name: f.name + (same.get(id)! > 1 ? 'ABCDE'[n] : ''), side: 'foe', hp, max: top, lp, maxLp: lp, stats: { ...NO, spd: f.spd }, atk: Math.round(f.atk * power ** 0.86 * rise * TOUGH.atk * (id.startsWith('B:') ? 1 : TOUGH.mob) * (1 + down * TOUGH.deep) * (1 + f.rank * TOUGH.rise)), def: Math.round(f.def * power ** 0.35), rank: f.rank, ail: Object.fromEntries(sapsOf(k).map((a) => [a, a === 'stun' ? 1 : 3])), out: false, boss: id.startsWith('B:'), lp0: lp }); if (t.tale.site && !g.run) { const x = fighters[fighters.length - 1]!; x.hp = Math.round(x.hp * WILD.hp); x.max = Math.round(x.max * WILD.hp); x.atk = Math.round(x.atk * WILD.atk); } if (i === 0 && k.boss && t.tale.site && !id.startsWith('B:')) { const x = fighters[fighters.length - 1]!; x.lord = true; x.name = `${f.name}のあるじ`; x.hp = Math.round(x.hp * LORD.hp); x.max = Math.round(x.max * LORD.hp); x.atk = Math.round(x.atk * LORD.atk); x.lp += LORD.lp; x.maxLp += LORD.lp; x.lp0 = x.lp; x.moves = Math.max(2, f.moves ?? 1); } if (i === 0 && k.elite) raise(fighters[fighters.length - 1]!, k.elite, f.moves ?? 1); });
  for (const f of fighters) if (f.side === 'foe') { f.firm = f.poise = f.boss ? 120 + f.rank * 16 : (f.lord ? 2 : f.elite ? 1.5 : 1) * (34 + f.rank * 7); forecast(f, 1); }
  const land = PLACES[t.tale.place]!.terrain; const b: Battle = { id: `${t.tale.id}-${t.turn}-${k.id}`, place: t.tale.place, fighters, round: 1, elems: { ...t.elems }, cuts: [], result: null, boss: k.boss, token: k.id, best: 0, kata: [], cracks: 0, fives: 0, heat: Math.min(60, 15 + (t.heat ?? 0)), form: 'line', traps: [], props: shuffle(PROPS.filter((x) => x.at.includes(land))).slice(0, k.boss ? 3 : 2).map((x) => x.id), tried: [], aim: '', tal: { react: 0, down: 0, ult: 0, duo: 0, prop: 0, weak: 0, held: 0, stole: 0, whim: 0, ails: [], who: [] } };
  b.aim = pick(AIMS.filter((x) => (!x.can || x.can(b)) && (!AIM_VEIL[x.id] || known(g, AIM_VEIL[x.id]!)))).id; savor(g, b); return b;
}
export const side = (b: Battle, s: Fighter['side']) => b.fighters.filter((f) => f.side === s && !f.out);
export const find = (b: Battle, uid: string) => b.fighters.find((f) => f.uid === uid)!;
const memberOf = (g: Game, f: Fighter) => g.members[f.ref]!;

/* ───── 敵のねらい ───── */
/** 大技の重さ */
export const BIG = 1.55;
export const movesOf = (f: Fighter) => f.moves ?? FOES[f.ref]?.moves ?? 1;
/** 次のターンの手を決める。大技は、いつもターンの最後に来る */
function forecast(f: Fighter, round: number) {
  const acts = FOES[f.ref]!.acts; const one = () => { let r = rnd() * acts.reduce((s, a) => s + a.w, 0); for (let i = 0; i < acts.length; i++) { r -= acts[i]!.w; if (r <= 0) return i; } return 0; };
  const odd = SPECIALS.filter((s) => s.sort.includes(FOES[f.ref]!.sort) && f.rank >= s.rank);
  const was = f.next?.some((x) => x.big); f.next = Array.from({ length: movesOf(f) }, () => ({ i: one() })); if (round > 1 && !was && chance(f.wild ? 0.6 : f.boss ? 0.4 : f.elite ? 0.35 : f.rank >= 3 ? 0.14 : 0)) f.next[f.next.length - 1] = { i: acts.reduce((b, a, i) => (a.power * (a.all ? 1.6 : 1) > acts[b]!.power * (acts[b]!.all ? 1.6 : 1) ? i : b), 0), big: true };
  else if (round > 1 && odd.length && chance(f.boss ? 0.3 : 0.2)) f.next[0] = { i: 0, sp: pick(odd).id };
}
/** 見えている敵の手 */
export const intents = (f: Fighter): { name: string; all: boolean; big: boolean; ail: Ail | null; what?: string }[] => (f.next ?? []).map((x) => { if (x.sp) return { name: SPECIAL[x.sp]!.name, all: false, big: false, ail: null, what: SPECIAL[x.sp]!.what }; const a = FOES[f.ref]!.acts[x.i]!; return { name: a.name, all: !!a.all, big: !!x.big && !x.broken, ail: a.ail?.a ?? null }; });
export const charging = (f: Fighter) => !!f.next?.some((x) => x.big && !x.broken);
/** 主はLPが半分を切ると本気になる */
function rouse(t: Fighter, out: BattleEvent[]) { if (!t.boss || t.wild || t.out || t.lp > t.maxLp / 2) return; t.wild = true; t.ail = { might: 3 }; out.push({ t: 'say', uid: t.uid, text: '本気になった' }, { t: 'ail', uid: t.uid, ail: 'might', on: true }); }
/** 勝ちの見事さ。星1つにつき、分け前が増える */
export const goalTurns = (b: Battle) => (b.boss ? 5 : 2);
export const starsOf = (b: Battle) => ({ safe: b.fighters.every((f) => f.side === 'foe' || f.lp >= f.lp0), chain: b.best >= 3, swift: b.round <= goalTurns(b) });

/* ───── 割り込み ───── */
/** 敵の手番を行動と行動のあいだに散らす。速い味方が多いほど遅い位置になる */
export function dealCuts(b: Battle, acts: number, edge: 'ally' | 'foe' | null, swift = 0) {
  const al = side(b, 'ally'); const spd = al.reduce((s, f) => s + f.stats.spd, 0) / Math.max(1, al.length) + swift * 3; b.cuts = [];
  for (const f of side(b, 'foe')) { if (f.ail.stun) continue; const n = movesOf(f) - (edge === 'ally' && b.round === 1 ? 1 : 0); for (let i = 0; i < n; i++) { const k = clamp(1 + (spd - f.stats.spd) / 24, 0.55, 1.8) * (edge === 'foe' && b.round === 1 ? 0.4 : 1); b.cuts.push({ uid: f.uid, gap: Math.min(acts - 1, Math.floor(acts * rnd() ** (1 / k))) }); } if (n > 0 && charging(f)) b.cuts[b.cuts.length - 1]!.gap = acts - 1; }
}
/** 次のすき間で割り込まれる恐れ(%)。残りの敵の手数と、残りのすき間から出す */
export function danger(b: Battle, at: number, acts: number): number { const rest = b.cuts.filter((c) => c.gap >= at && !find(b, c.uid).out).length; const gaps = acts - at; if (gaps <= 0 || !rest) return 0; return Math.round((1 - (1 - 1 / gaps) ** rest) * 100); }

/* ───── 技を放つ ───── */
const lose = (f: Fighter, n: number) => { f.lp = Math.max(0, f.lp - n); };
/** 打つ側の効果。クリティカルと、LPを削る力の上乗せ(%) */
interface Edge { crit: number; lp: number }
export function strike(t: Fighter, dmg0: number, lpPow: number, lv: number, chain: number, out: BattleEvent[], edge: Edge = { crit: 0, lp: 0 }): number {
  if (t.ail.mark) edge = { crit: edge.crit + 20, lp: edge.lp }; const md = t.mod ?? {}; if (md.dodge && chance(Math.min(0.5, md.dodge / 100))) { out.push({ t: 'miss', uid: t.uid }); return 0; } const crit = edge.crit > 0 && chance(edge.crit / 100); const dmg = dmg0 * (crit ? 1.8 : 1) * Math.max(0.35, 1 - (md.ward ?? 0) / 100) * (t.ail.brace ? 0.5 : 1) * (t.ail.down ? 1.3 : 1);
  const soft = t.ail.soft ? 0.55 : 1; const guard = t.ail.guard ? 1.7 : 1; const d = Math.max(1, Math.round(dmg * (100 / (100 + t.def * 2.6 * soft * guard)) * (0.92 + rnd() * 0.16))); const before = t.hp; t.hp = Math.max(0, t.hp - d);
  // HPはLPを守る鎧。減っているほど、その下のLPへ届きやすい
  const gone = 1 - t.hp / t.max; const p = before <= 0 ? 1 : clamp((t.side === 'ally' ? 0.01 : 0.05) + 0.85 * gone ** 1.7 + ((lv - 1) * 0.03 + (chain - 1) * 0.06 + edge.lp / 100) * (t.side === 'foe' ? 0.15 + 0.85 * gone : 1) + (t.ail.mark || t.ail.down ? 0.08 : 0) - (t.ail.brace ? 0.15 : 0), 0, 0.97); let lp = 0; if (lpPow > 0 && chance(p)) lp = lpPow >= 2 && (before <= 0 || chance(0.55)) ? irand(Math.ceil(lpPow / 2), lpPow) : 1;
  if (lp && t.side === 'foe' && chain >= 3) lp += 1; if (t.side === 'ally' && lp) lp = Math.min(lp, Math.max(1, lpPow)) + (before <= 0 ? TOUGH.bare : 0); if (lp >= t.lp && md.grit && !t.grit && lp > 0) { t.grit = true; lp = t.lp - 1; t.hp = Math.max(t.hp, Math.round(t.max * 0.25)); out.push({ t: 'say', uid: t.uid, text: 'まだ、倒れない' }); } lose(t, lp); out.push({ t: 'hit', uid: t.uid, dmg: d, hp: t.hp, lp: t.lp, lpDmg: lp, chain, ...(crit ? { crit } : {}) }); if (t.lp <= 0 && !t.out) { t.out = true; out.push({ t: 'out', uid: t.uid }); } return d;
}
export function inflict(t: Fighter, a: { a: Ail; turns: number; p: number }, out: BattleEvent[], boost = 1) { if (t.out) return; const p = a.p * boost * (t.boss && a.a === 'stun' ? 0.35 : 1) * (1 - Math.min(0.9, (t.mod?.clear ?? 0) / 100)); if (!chance(p)) return; t.ail[a.a] = Math.max(t.ail[a.a] ?? 0, a.turns); out.push({ t: 'ail', uid: t.uid, ail: a.a, on: true }); }

export const BAD: Ail[] = ['poison', 'stun', 'soft', 'weak', 'burn', 'bleed', 'wet'];
/** 体勢をけずる。0になるとくずれ、そのターンは動けず、次のターンまで傷が深くなる */
export function rock(b: Battle, t: Fighter, n: number, out: BattleEvent[]) {
  if (t.out || t.side !== 'foe' || t.ail.down || !t.firm) return; t.poise = Math.max(0, t.poise! - n); out.push({ t: 'poise', uid: t.uid, v: t.poise / t.firm }); if (t.poise > 0) return;
  t.ail.down = 2; t.ail.stun = Math.max(t.ail.stun ?? 0, 1); t.firm *= 1.35; t.poise = t.firm; const big = t.next?.find((x) => x.big); if (big) big.broken = true; b.tal.down += 1; warm(b, 12); out.push({ t: 'down', uid: t.uid }, { t: 'ail', uid: t.uid, ail: 'down', on: true }, { t: 'poise', uid: t.uid, v: 1 });
}
/** 味方への効き目。なおす・守る・攻めを上げる・不調を消す */
function aidTo(to: Fighter, art: Art, n: number, turns: number, cure: boolean, out: BattleEvent[]) {
  for (const a of art.also ? [art.aid!, art.also] : [art.aid!]) if (a === 'heal') { to.hp = Math.min(to.max, to.hp + n); if (cure && to.ail.poison) { delete to.ail.poison; out.push({ t: 'ail', uid: to.uid, ail: 'poison', on: false }); } out.push({ t: 'heal', uid: to.uid, hp: to.hp, n }); } else { to.ail[a] = Math.max(to.ail[a] ?? 0, turns + (art.more ?? 0)); out.push({ t: 'ail', uid: to.uid, ail: a, on: true }); }
  if (art.clean) for (const a of BAD) if (to.ail[a]) { delete to.ail[a]; out.push({ t: 'ail', uid: to.uid, ail: a, on: false }); }
}
/** 品に宿った魔法が、ひとりでに放たれる。腕のよい者ほど、術の心得がなくても強く出る */
function loose(g: Game, b: Battle, f: Fighter, r: Rune, prey: Fighter | null, out: BattleEvent[]): boolean {
  const a = ARTS[artId(r.k, runeArt(r))]!; const el = a.kind as Elem; const base = (9 + Math.max(f.stats.mag, f.stats.str, f.stats.skl) * 1.9) * elemRate(b.elems[el]) * (0.34 + r.lv * 0.06) * a.power * fineRate(g, a.id); const act = (to: Fighter[], style: 'self' | 'spell') => out.push({ t: 'act', uid: f.uid, name: a.name, lv: 0, style, fx: a.fx, targets: to.map((x) => x.uid) });
  if (a.aid) { const al = side(b, 'ally'); const to = a.all ? al : [a.aid === 'heal' ? al.reduce((x, y) => (y.hp / y.max < x.hp / x.max ? y : x)) : f]; if (a.aid === 'heal' && !a.also && !a.clean && to.every((x) => x.hp >= x.max)) return false; act(to, 'self'); for (const x of to) aidTo(x, a, Math.round(base * (1 + (f.mod?.heal ?? 0) / 100)), 2, false, out); return true; }
  const foes = side(b, 'foe'); if (!foes.length) return false; const to = a.all ? foes : [prey && !prey.out ? prey : pick(foes)]; act(to, 'spell');
  for (const t of to) { const weak = weakOf(t) === el ? 1.4 : 1; for (let h = 0; h < a.hits; h++) if (!t.out) strike(t, base * weak * (1 + (f.mod?.spell ?? 0) / 100), a.lp, 1, 1, out); if (a.ail) inflict(t, a.ail, out, 0.7); if (a.ail2) inflict(t, a.ail2, out, 0.7); rouse(t, out); } return true;
}
/** つないだ技をまとめて放つ。broken は敵に割り込まれて崩れた連携 */
export function unleash(g: Game, b: Battle, links: Link[], broken = false): BattleEvent[] {
  const out: BattleEvent[] = []; const n = links.length; if (!n) return out; if (n > 1) out.push({ t: 'chain', n, broken }); const rate = broken ? 1 : CHAIN[Math.min(5, n)]!; if (!broken) b.best = Math.max(b.best, n); if (!broken && n >= 5) b.fives += 1;
  const form = broken ? [] : kataOf(links.map((l) => ({ who: l.plan.who, kind: ARTS[l.plan.art]!.kind, lv: l.lv, ult: !!ARTS[l.plan.art]!.heat || !!ARTS[l.plan.art]!.solo, prop: !!ARTS[l.plan.art]!.prop })), new Set(side(b, 'foe').flatMap((x) => weakOf(x) ?? []))); const plus = sumOf(form); if (form.length) { b.kata.push(...form.map((k) => k.id)); out.push({ t: 'kata', names: form.map((k) => k.name) }); }
  const fm = FORM[b.form]!; if (n > 1 && !broken) warm(b, n * 2.5 + form.length * 4);
  links.forEach((l, i) => {
    const f = find(b, l.plan.who); if (f.out || f.ail.stun) return; const m = memberOf(g, f); let lv = broken ? Math.max(1, Math.floor(l.lv / 2)) : l.lv; let art = ARTS[l.plan.art]!; const w = weaponOf(g, l.plan.weapon); const loc = addUp(localMods(w)); const v = (id: string) => (f.mod?.[id] ?? 0) + (loc[id] ?? 0);
    const foes = side(b, 'foe'); if (!foes.length && !art.aid) return; const top = Math.max(1, ...foes.map((x) => x.rank));
    if (art.heat) { if (b.heat < art.heat) { out.push({ t: 'note', uid: f.uid, text: '闘志が足りない', tell: `${f.name}の「${art.name}」は、闘志が足りず不発に終わった` }); return; } b.heat -= art.heat; b.tal.ult += 1; if (art.mate) b.tal.duo += 1; }
    if (art.prop) { if (b.tried.includes(art.id)) return; b.tried.push(art.id); if (b.props.includes(art.id)) { b.props = b.props.filter((x) => x !== art.id); b.tal.prop += 1; } else b.tal.whim += 1; }
    if (art.solo) { const k = `${art.id}:${f.uid}`; if (b.tried.includes(k)) return; b.tried.push(k); b.tal.ult += 1; } if (!b.tal.who.includes(f.uid)) b.tal.who.push(f.uid);
    if (!broken && !art.heat && !art.prop && !art.solo && chance(sparkRate(m, art.id, lv, top, v('spark')))) { const got = sparkArt(m, art.id); if (got) { m.arts.push(got); g.record.arts += 1; art = ARTS[got]!; lv = Math.max(2, lv); out.push({ t: 'learn', uid: f.uid, art: got }); } }
    const spell = isElem(art.kind); /* 武器に宿った魔法は、HPのかわりに武器がすり減る */ mark(m, art.kind); if (!(spell && w)) f.hp = Math.max(0, f.hp - art.cost); const sharp = !blunt(w); const miss = spell ? 0 : loc.miss ?? 0; if (w) { const n = spell ? 4 : art.wear; wearIn(w, n); if (!(loc.save && chance(loc.save / 100))) w.dur = Math.max(0, w.dur - n); }
    const pal = l.plan.mate ? find(b, l.plan.mate) : null; const use = (k: Kind) => Math.max(f.stats[KINDS[k].stat], pal ? pal.stats[KINDS[k].stat] : 0); if (pal && !b.tal.who.includes(pal.uid)) b.tal.who.push(pal.uid); const stat = pal && art.mate ? use(art.kind) + use(art.mate) * 0.55 : f.stats[KINDS[art.kind].stat]; const pent = !!f.ail.focus && !art.aid; if (pent) delete f.ail.focus; const el = isElem(art.kind) ? elemRate(b.elems[art.kind]) : 1; const base = (art.prop ? 9 + Math.max(f.stats.str, f.stats.skl, f.stats.mag) * 1.9 : spell ? 9 + stat * 1.9 : w && !sharp ? (fullPower(w) + stat * 1.15) * DULL : (w ? fullPower(w) : weaponPower(w)) + stat * 1.15) * (pent ? 1.8 : 1) * (art.aid ? 1 : 1 + (fm.hit + (spell ? fm.spell : fm.arms)) / 100) * LV_RATE[lv]! * (spell && w ? 0.8 : 1) * el * rate * fineRate(g, art.id) * (f.ail.might ? 1.35 : 1) * (f.ail.weak ? 0.72 : 1);
    // 装備とタレントの上乗せは足し算でまとめる
    const cloak = ELEMS.filter((e) => loc[`e:${e}`]); const lift = v('dmg') + plus.dmg + (spell ? v('spell') : 0) + (i > 0 && !broken ? v('link') : 0) + (b.round === 1 ? v('first') : 0) + v('rage') * (1 - f.hp / f.max) + cloak.reduce((s, e) => s + loc[`e:${e}`]!, 0); let drained = 0; let burnt = 0; const dull = new Set<string>();
    let one = find(b, l.plan.target); if (art.aid) { if (one?.side !== 'ally' || one.out) one = f; } else if (!one || one.out || one.side !== 'foe') one = foes.sort((x, y) => x.lp - y.lp || x.hp - y.hp)[0]!;
    const targets = art.aid ? (art.all ? side(b, 'ally') : [one]) : art.all ? side(b, 'foe') : [one]; out.push({ t: 'act', uid: f.uid, name: art.name, lv, style: art.aid ? 'self' : spell ? 'spell' : art.fx === 'arrow' ? 'shot' : 'melee', fx: art.fx, targets: targets.map((x) => x.uid) }); if (pent) out.push({ t: 'ail', uid: f.uid, ail: 'focus', on: false });
    if (art.aid) for (const to of targets) aidTo(to, art, Math.round(base * art.power * (1 + v('heal') / 100)), 2 + Math.floor(lv / 2), lv >= 4, out);
    else for (const t of targets) { if (miss && !art.prop && chance(miss / 100)) { out.push({ t: 'miss', uid: t.uid }); continue; } const hole = isWeak(t, art.kind); const el = spell ? [] : charmed(w); const wall = pierce(t, art, hole, el, !!f.ail.high); if (wall.by && !dull.has(wall.by.id)) { dull.add(wall.by.id); out.push({ t: 'note', uid: t.uid, text: wall.by.name, tell: `${t.name}の「${wall.by.name}」に阻まれた` }); } const weak = (hole ? (spell ? 1.4 : 1.15) : 1) * (el.includes(weakOf(t)!) ? 1.3 : 1) * wall.rate; if (scalds(t, art)) burnt += 1; if (hole) { b.tal.weak += 1; warm(b, 2); } const re = broken ? undefined : reactOf(t, art.kind); const mul = re?.mul ?? 1; if (re) { b.tal.react += 1; warm(b, 6); out.push({ t: 'react', uid: t.uid, name: re.name }); } const foe = FOES[t.ref]; const soak = spell || !cloak.some((e) => foe?.weak === e) ? 1 : 1.25; const times = art.hits + Number(v('twin') > 0 && chance(v('twin') / 100));
      for (let h = 0; h < times; h++) if (!t.out) drained += strike(t, base * art.power * weak * soak * mul * (h < art.hits ? 1 : 0.6) * (1 + (lift + (foe ? v(`s:${foe.sort}`) + v(`v:${t.ref}`) : 0) + (t.hp < t.max * 0.4 ? v('end') : 0)) / 100), art.lp, lv, n > 1 && !broken ? i + 1 : 1, out, { crit: v('crit') + plus.crit, lp: v('lp') + plus.lp + (re?.lp ?? 0) }); for (const [id, ail, turns] of AIL_MODS) if (loc[id]) inflict(t, { a: ail, turns, p: loc[id]! / 100 }, out); if (art.ail) inflict(t, art.ail, out, 0.8 + lv * 0.12); if (art.ail2) inflict(t, art.ail2, out, 0.8 + lv * 0.12); if (spell && !art.ail) { if (art.kind === 'fire') inflict(t, { a: 'burn', turns: 3, p: 0.22 + lv * 0.06 }, out); if (art.kind === 'water') inflict(t, { a: 'wet', turns: 3, p: 0.5 + lv * 0.1 }, out); }
      if (re) { if (!re.stay && t.ail[re.has] && art.ail?.a !== re.has) { delete t.ail[re.has]; out.push({ t: 'ail', uid: t.uid, ail: re.has, on: false }); } if (re.ail) inflict(t, re.ail, out); for (const o of side(b, 'foe')) if (o !== t) { if (re.splash && !art.all) strike(o, base * art.power * art.hits * mul * re.splash, 1, lv, 1, out); if (re.pass) inflict(o, { a: re.has, turns: 3, p: 1 }, out); } }
      for (const a of BAD) if (t.ail[a] && !b.tal.ails.includes(a)) b.tal.ails.push(a); if (t.ail.mark && !b.tal.ails.includes('mark')) b.tal.ails.push('mark'); rock(b, t, 9 * art.power * Math.sqrt(art.hits) * (0.7 + lv * 0.12) * (art.poise ?? 1) * (hole ? 1.9 : 1) * (1 + fm.poise / 100) * (broken ? 0.6 : 1 + i * 0.12) + (re?.poise ?? 0), out);
      if (!broken && i >= 2 && !t.out && charging(t)) { t.next!.find((x) => x.big)!.broken = true; t.ail.soft = Math.max(t.ail.soft ?? 0, 2); b.cracks += 1; warm(b, 10); out.push({ t: 'crack', uid: t.uid }); } rouse(t, out); }
    if (burnt) { const n = Math.round(f.max * 0.07 * (1 - Math.max(wardOf(g, f, 'fire'), wardOf(g, f, 'water')) * 1.6)); if (n > 0) { f.hp = Math.max(1, f.hp - n); out.push({ t: 'hit', uid: f.uid, dmg: n, hp: f.hp, lp: f.lp, lpDmg: 0, chain: 0 }); } }
    if (art.rise) for (const x of b.fighters) if (x.side === 'ally' && x.out) { x.out = false; x.ail = {}; x.lp = Math.max(1, Math.round(x.maxLp * 0.25)); x.hp = Math.round(x.max * art.rise); out.push({ t: 'rise', uid: x.uid, hp: x.hp, lp: x.lp }); }
    for (const k of art.boon ?? []) for (const x of side(b, 'ally')) { x.ail[k.a] = Math.max(x.ail[k.a] ?? 0, k.turns); out.push({ t: 'ail', uid: x.uid, ail: k.a, on: true }); } if (art.zeal) warm(b, art.zeal);
    const sip = Math.min(40, v('drain')) + (art.drink ?? 0); if (drained && sip && f.hp < f.max) { const h = Math.min(f.max - f.hp, Math.round((drained * sip) / 100)); if (h > 0) { f.hp += h; out.push({ t: 'heal', uid: f.uid, hp: f.hp, n: h }); } }
    if (w && !spell && sharp) for (const r of w.runes ?? []) if (side(b, 'foe').length && chance(runeRate(0, r.lv) / 100) && loose(g, b, f, r, one, out)) shift(b, ARTS[artId(r.k, 1)]!.kind as Elem);
    if (isElem(art.kind)) shift(b, art.kind); if (sharp && blunt(w)) out.push({ t: 'break', uid: f.uid, name: weaponName(w!) });
  });
  if (plus.heal) for (const id of new Set(links.map((l) => l.plan.who))) { const f = find(b, id); const h = f.out ? 0 : Math.min(f.max - f.hp, Math.round((f.max * plus.heal) / 100)); if (h > 0) { f.hp += h; out.push({ t: 'heal', uid: id, hp: f.hp, n: h }); } }
  settle(g, b); return out;
}
/** 術を使うと、その場の属性が少し動く */
function shift(b: Battle, k: (typeof ELEMS)[number]) { b.elems[k] = Math.min(9, b.elems[k] + 1); const next = ELEMS[(ELEMS.indexOf(k) + 2) % 5]!; b.elems[next] = Math.max(0, b.elems[next] - 1); }

/** 身につけた防具(0)か飾り(1)に宿った魔法 */
const worn = (g: Game, f: Fighter, slot: 0 | 1): Rune[] => (f.side === 'ally' ? memberOf(g, f).wear : []).flatMap((id) => { const w = g.wears.find((x) => x.id === id); return w && WEAR[w.def]!.slot === slot ? w.runes ?? [] : []; });
/** 敵の1手。このターンに行動する者だけをねらう。held は止められた連携の数 */
export function foeAct(g: Game, b: Battle, uid: string, acting: string[], held = 0): BattleEvent[] {
  const f = find(b, uid); const out: BattleEvent[] = []; if (f.out || f.ail.stun) return out; const nx = f.next?.shift(); if (nx?.broken) return out; const all = side(b, 'ally'); const pool = all.filter((x) => acting.includes(x.uid)); const near = pool.length ? pool : all; if (!near.length) return out;
  const quit = () => { settle(g, b); return out; }; const tell = (name: string, to: Fighter[], fx: string, style: 'self' | 'melee') => out.push({ t: 'act', uid, name, lv: 0, style, fx, targets: to.map((x) => x.uid) }); let slow = 1;
  // しかけた罠は、次に動いた敵にかかる
  if (b.traps.length) { const pw = b.traps.shift()!; out.push({ t: 'note', uid, text: '罠にかかった', tell: `${f.name}が罠にかかった`, fx: 'smash' }); strike(f, pw, 1, 3, 1, out); rock(b, f, 34, out); if (f.out || f.ail.down || !f.boss) return quit(); slow = 0.7; }
  if (nx?.sp === 'howl') { const pals = side(b, 'foe'); tell(SPECIAL.howl!.name, pals, 'claw', 'self'); for (const x of pals) { x.ail.might = Math.max(x.ail.might ?? 0, 2); out.push({ t: 'ail', uid: x.uid, ail: 'might', on: true }); } return quit(); }
  if (nx?.sp === 'wall') { tell(SPECIAL.wall!.name, [f], 'smash', 'self'); f.ail.guard = 2; f.poise = Math.min(f.firm!, f.poise! + f.firm! * 0.5); out.push({ t: 'ail', uid, ail: 'guard', on: true }, { t: 'poise', uid, v: f.poise / f.firm! }); return quit(); }
  if (nx?.sp === 'shift') { tell(SPECIAL.shift!.name, [f], 'dark', 'self'); f.weak = pick(ELEMS.filter((e) => e !== weakOf(f))); out.push({ t: 'note', uid, text: `弱点が${ELEM[f.weak].name}に`, tell: `${f.name}の弱点が${ELEM[f.weak].name}に変わった` }); return quit(); }
  if (nx?.sp === 'mend') { const to = side(b, 'foe').reduce((x, y) => (y.hp / y.max < x.hp / x.max ? y : x)); tell(SPECIAL.mend!.name, [to], 'heal', 'self'); const n = Math.min(to.max - to.hp, Math.round(to.max * (to.boss ? 0.07 : 0.22))); to.hp += n; if (n > 0) out.push({ t: 'heal', uid: to.uid, hp: to.hp, n }); return quit(); }
  const suck = nx?.sp === 'drain'; const act: FoeAct = suck ? { name: SPECIAL.drain!.name, power: 0.9, fx: 'dark', w: 1, style: 'spell' } : FOES[f.ref]!.acts[nx?.i ?? 0]!; const fm = FORM[b.form]!;
  // だれをねらうか。挑発、縦隊の先頭、弱った者の順に引かれる
  const open = act.style === 'melee' && near.some((x) => !x.ail.high) ? near.filter((x) => !x.ail.high) : near; let one = near.find((x) => x.ail.bait) ?? (fm.lead ? near.find((x) => x.uid === b.lead) : undefined) ?? pick([...open, ...open.filter((x) => x.hp < x.max * 0.4)]);
  const cover = act.all ? undefined : all.find((x) => x.cover === one.uid && !x.ail.stun); if (cover) { one = cover; slow *= 0.65; b.tal.held += 1; } slow *= 1 + (fm.take + (act.all ? fm.wide : 0)) / 100; const targets = act.all ? near : [one]; const sting = 1 + Number(!!nx?.big) + Number((g.trip?.tale.floor ?? 0) >= 8) + Number((g.trip?.tale.floor ?? 0) >= 80); out.push({ t: 'act', uid, name: nx?.big ? `渾身の${act.name}` : act.name, lv: 0, style: act.style, fx: act.fx, targets: targets.map((x) => x.uid) });
  const pow = f.atk * 1.75 * act.power * (nx?.big ? BIG : 1) * (1 + held * 0.22) * slow * (f.ail.burn ? 0.9 : 1) * (f.ail.weak ? 0.72 : 1) * (f.ail.might ? 1.35 : 1); for (const t of targets) { const d = strike(t, pow * (1 - wardOf(g, t, act.fx)) * (t.ail.high && act.style === 'melee' ? 0.6 : 1), sting, 1 + Math.floor(f.rank / 3), 1, out); warm(b, t.ail.brace ? 7 : 2); if (d && t.ail.brace) b.tal.held += 1; if (d && suck && !f.out) { const h = Math.min(f.max - f.hp, Math.round(d * (f.boss ? 1.2 : 2))); if (h > 0) { f.hp += h; out.push({ t: 'heal', uid, hp: f.hp, n: h }); } } if (d && !act.ail && act.fx === 'fire') inflict(t, { a: 'burn', turns: 2, p: 0.16 }, out); if (d && !act.ail && act.fx === 'claw') inflict(t, { a: 'bleed', turns: 2, p: 0.1 }, out); if (d && act.ail) inflict(t, act.ail, out); if (d && f.venom) inflict(t, { a: 'poison', turns: 3, p: 0.4 }, out); const back = t.mod?.thorn ?? 0; if (d && back && !f.out) { const n = Math.max(1, Math.round((d * back) / 100)); f.hp = Math.max(0, f.hp - n); const lp = f.hp <= 0 && chance(0.4) ? 1 : 0; lose(f, lp); out.push({ t: 'hit', uid: f.uid, dmg: n, hp: f.hp, lp: f.lp, lpDmg: lp, chain: 0 }); if (f.lp <= 0) { f.out = true; out.push({ t: 'out', uid: f.uid }); } }
    if (d && !t.out && !f.out) for (const r of worn(g, t, 0)) if (!f.out && chance(runeRate(1, r.lv) / 100)) loose(g, b, t, r, f, out); } settle(g, b); return out;
}
/** ターンの終わり。休んだ味方は回復し、毒が回る */
export function endRound(g: Game, b: Battle, acted: string[]): BattleEvent[] {
  const out: BattleEvent[] = []; for (const f of b.fighters) { if (f.out) continue;
    for (const a of Object.keys(DOT) as Ail[]) if (f.ail[a] && !f.out) { const d = Math.max(3, Math.round(f.max * DOT[a]![f.boss ? 1 : 0])); f.hp = Math.max(0, f.hp - d); let lp = 0; if (f.hp <= 0 && chance(0.35) && (f.side === 'foe' || f.lp > 1)) { lp = 1; lose(f, 1); } out.push({ t: 'hit', uid: f.uid, dmg: d, hp: f.hp, lp: f.lp, lpDmg: lp, chain: 0 }); if (f.lp <= 0) { f.out = true; out.push({ t: 'out', uid: f.uid }); } } if (f.out) continue; delete f.cover; if (f.firm && !f.ail.down && f.poise! < f.firm) { f.poise = Math.min(f.firm, f.poise! + f.firm * 0.12); out.push({ t: 'poise', uid: f.uid, v: f.poise / f.firm }); }
    if (f.side === 'ally' && !acted.includes(f.uid)) { const n = Math.min(f.max - f.hp, Math.round(f.max * (0.2 + (f.mod?.regen ?? 0) / 100))); if (n > 0) { f.hp += n; out.push({ t: 'heal', uid: f.uid, hp: f.hp, n }); } }
    else if (f.side === 'foe' && f.hp < f.max && traitsOn(f).some((x) => x.id === 'regen')) { const n = Math.min(f.max - f.hp, Math.round(f.max * (f.boss ? 0.05 : 0.09))); f.hp += n; out.push({ t: 'heal', uid: f.uid, hp: f.hp, n }); }
    else if (f.mod?.regen && f.hp < f.max) { const n = Math.min(f.max - f.hp, Math.round((f.max * f.mod.regen) / 100)); if (n > 0) { f.hp += n; out.push({ t: 'heal', uid: f.uid, hp: f.hp, n }); } }
    for (const a of Object.keys(f.ail) as Ail[]) { f.ail[a]! -= 1; if (f.ail[a]! <= 0) { delete f.ail[a]; out.push({ t: 'ail', uid: f.uid, ail: a, on: false }); } } }
  for (const f of side(b, 'ally')) for (const r of worn(g, f, 1)) if (chance(runeRate(2, r.lv) / 100)) loose(g, b, f, r, null, out);
  for (const f of side(b, 'foe')) rouse(f, out); b.round += 1; b.cuts = []; delete b.lead; for (const f of side(b, 'foe')) forecast(f, b.round); settle(g, b); return out;
}
export function settle(g: Game, b: Battle) { for (const f of b.fighters) if (f.side === 'ally') { const m = memberOf(g, f); m.hp = Math.round(f.hp); m.lp = f.lp; } if (!side(b, 'foe').length) b.result = 'win'; else if (!side(b, 'ally').length || b.fighters.some((f) => f.ref === g.hero && f.side === 'ally' && f.out)) b.result = 'lose'; if (b.result && g.trip) g.trip.heat = Math.round(b.heat * 0.5); }

/** 勝ったあとの分け前 */
export function spoils(g: Game, b: Battle): { gold: number; item: 'salve' | 'whet' | 'log' | 'iron' | 'food' | 'cloth' | null; gear: Weapon | null; grew: string[]; book: Kind | null; stars: number; met: boolean; mote: { el: Elem; n: number }; haul: Haul } {
  const met = !!AIM[b.aim]?.test(b); const st = starsOf(b); const stars = Number(st.safe) + Number(st.chain) + Number(st.swift); const elite = b.fighters.some((f) => f.elite); const foes = b.fighters.filter((f) => f.side === 'foe'); const gold = Math.round(foes.reduce((s, f) => s + (f.boss ? 60 : 9) * f.rank, 0) * (1 + (g.trip?.tale.floor ?? 0) / 40) * (0.85 + rnd() * 0.3) * (1 + bestMod(g, 'gold') / 100) * (1 + stars * 0.15) * (elite ? 1.5 : 1) * (met ? 1.3 : 1)); g.gold += gold; const hard = g.trip ? hardOf(g.trip.tale) : 1; const luck = bestMod(g, 'luck'); gain(g, (b.boss ? 14 : 4 + foes.length) + stars + (elite ? 5 : 0) + (met ? 3 : 0));
  // 敵の持ち物。主は必ず良い品を落とす
  const drop = b.boss || elite || chance(0.13 + stars * 0.03 + luck / 250) ? own(g, findGear(g.trip?.tale.floor ? hard * 0.85 : hard, hard, { luck, min: b.boss ? 2 : elite ? 1 : 0 })) : null; g.record.wins += 1; g.record.chain = Math.max(g.record.chain, b.best); const item = chance(0.28) ? pick(['salve', 'whet', 'log', 'iron', 'food', 'cloth'] as const) : null; if (item) g.bag[item] += 1; const book = chance(b.boss ? 0.5 : 0.04) ? (chance(0.6) ? foeKind(foes[0]!.ref) : anyKind()) : null; if (book) addBook(g, book); const grew: string[] = [];
  for (const f of side(b, 'ally')) { const m = memberOf(g, f); if (m.grown < 40 + b.fighters.length * 30 && chance(0.4)) { const n = irand(2, 4); m.grown += n; m.hp += n; grew.push(f.name); } } const haul = strip(FOES[foes[0]!.ref]?.sort ?? 'beast', hard, b.boss || elite); for (const [id, n] of Object.entries(haul)) addPart(g, id, n); /* 身につけた防具と飾りも、戦うほどなじむ */ for (const f of side(b, 'ally')) for (const id of memberOf(g, f).wear) { const w = g.wears.find((x) => x.id === id); if (w) wearIn(w, 3 + Math.min(6, b.round)); } return { gold, item, haul, gear: drop, grew, book, stars, met, mote: gather(g, b.elems, (b.boss ? 3 : elite ? 2 : 1) + Number(met)) };
}

/* ───── おまかせ ───── */
/** ねらいを1体に集め、違う者どうしが続くように並べる */
export function suggest(g: Game, b: Battle, have: Plan[] = []): Plan[] {
  const out = [...have]; const foes = side(b, 'foe'); const al = side(b, 'ally').filter((f) => !f.ail.stun); if (!foes.length || !al.length) return out; const focus = have.find((p) => ARTS[p.art] && !ARTS[p.art]!.aid)?.target ?? [...foes].sort((x, y) => (x.hp / x.max + x.lp * 0.25) - (y.hp / y.max + y.lp * 0.25))[0]!.uid; const tired = al.filter((f) => f.hp < f.max * 0.28 && f.lp <= 3); const able = al.filter((f) => !tired.includes(f)); const crew = able.length ? able : al; const ft = find(b, focus);
  const value = (f: Fighter, id: string, weapon: number | null) => { const a = ARTS[id]!; if (a.aid) return -1; const st = f.stats[KINDS[a.kind].stat]; const el = isElem(a.kind); const base = el ? (weapon !== null ? 0.8 : 1) * (9 + st * 1.9) * elemRate(b.elems[a.kind as (typeof ELEMS)[number]]) * (weakOf(ft) === a.kind ? 1.4 : 1) /* 鈍った武器は、体の力ものらない */ : (weaponPower(weaponOf(g, weapon)) + st * 1.15 * (blunt(weaponOf(g, weapon)) ? DULL : 1)) * (shakyOf(ft).includes(a.kind as never) ? 1.15 : 1); const sk = sheetOf(memberOf(g, f)).skills[a.kind] ?? 0; const wm = addUp(localMods(weaponOf(g, weapon))); return base * pierce(ft, a, isWeak(ft, a.kind), charmed(weaponOf(g, weapon)), !!f.ail.high).rate * (scalds(ft, a) ? 0.75 : 1) * (1 + ((wm.dmg ?? 0) + (wm.crit ?? 0) * 0.8 + ELEMS.reduce((s, e) => s + (wm[`e:${e}`] ?? 0), 0)) / 100) * fineRate(g, id) * (1 - (el ? 0 : wm.miss ?? 0) / 100) * a.power * a.hits * (reactOf(ft, a.kind)?.mul ?? 1) * (a.all ? Math.min(3, foes.length) * 0.75 : 1) * (1 + sk * 0.1) + a.lp * 4 * (ft.hp < ft.max * 0.4 ? 2 : 1) - (el && weapon !== null ? 0 : a.cost) * (f.hp < f.max * 0.4 ? 1.5 : 0.35); };
  const hurt = al.filter((f) => f.hp < f.max * 0.45).sort((x, y) => x.hp / x.max - y.hp / y.max)[0]; if (hurt && !have.length) { const d = crew.flatMap((f) => artsFor(g, memberOf(g, f)).filter((a) => ARTS[a.art]!.aid === 'heal').map((a) => ({ f, id: a.art, n: ARTS[a.art]!.power * (ARTS[a.art]!.all ? 1.6 : 1) }))).sort((x, y) => y.n - x.n)[0]; if (d) out.push({ who: d.f.uid, art: d.id, weapon: null, target: hurt.uid }); }
  let i = 0; while (out.length < ACTS) { const order = crew.length > 1 ? crew.filter((f) => f.uid !== out[out.length - 1]?.who) : crew; const count = (f: Fighter) => out.filter((p) => p.who === f.uid).length; const f = [...order].sort((x, y) => count(x) - count(y))[0]!; const o = artsFor(g, memberOf(g, f)).map((a) => ({ ...a, v: value(f, a.art, a.weapon) })).sort((x, y) => y.v - x.v)[0]!; out.push({ who: f.uid, art: o.art, weapon: o.weapon, target: focus }); if (++i > 9) break; } return out.slice(0, ACTS);
}
/** 次の行動へつなげるか。ちがう者が、同じ敵をねらうときだけ */
export function canLink(a: Plan | undefined, b: Plan | undefined): boolean { if (!a || !b || a.who === b.who) return false; const x = ARTS[a.art]; const y = ARTS[b.art]; if (!x || !y || a.mate === b.who || b.mate === a.who || x.aid || y.aid) return false; return a.target === b.target || !!x.all || !!y.all; }

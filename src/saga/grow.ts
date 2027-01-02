/** 人の強さ。スロットにはめたパネルの種類・レベル・場所で決まる */
import { newPath } from './paths';
import { present } from './crew';
import type { Game, Kind, Member, Mod, Panel, Stat, Weapon } from './types';
import { LINES, SLOTS, TRIS, openSlots, slotStat, touch } from './rank';
import { ALL_KINDS, ARMS, KINDS, STATS, isArms, isElem, type Group } from './kinds';
import { MOD, addUp, addedMods, fullPower, isWear, localMods, plain, modWorth, modsOf, own, refit, rollMod, weaponName, weaponPower, WEAR } from './gear';
import { PERSON, PEOPLE } from './people';
import { ARTS, artsOf, baseArt } from './arts';
import { FORM, RECIPE, artId } from './weave';
import { WEAPON } from './goods';
import { chance, clamp, pick, rnd, shuffle } from './rng';

/** となりあう同じ組のパネルのつながり。2枚からはじまり、長いほど強い */
export interface Chain { group: Group; slots: number[] }
/** links は、つながっているスロットの組。twins は、同じスキルどうしがとなりあう所 */
export interface Bonus { lines: number[][]; tris: number[][]; chains: Chain[]; links: [number, number][]; twins: number[] }
/** 連結で得る効果。組ごとにちがう */
export function chainMods(c: Chain): Mod[] { const n = Math.min(8, c.slots.length) - 1; return c.group === 'arms' ? [{ id: 'dmg', n: n * 3 }] : c.group === 'spell' ? [{ id: 'spell', n: n * 4 }] : c.group === 'trait' ? [{ id: 'hpp', n: n * 3 }] : [{ id: 'learn', n: n * 5 }, ...(n >= 2 ? [{ id: 'aim', n: Math.floor(n / 2) }] : [])]; }
/** となりあうスロットの組。盤の形は変わらないので、1度だけ調べる */
let pairs: [number, number][] | null = null; const PAIRS = () => (pairs ??= Array.from({ length: SLOTS }, (_, a) => a).flatMap((a) => Array.from({ length: SLOTS - a - 1 }, (_, i) => a + 1 + i).filter((b) => touch(a, b)).map((b): [number, number] => [a, b])));
/** 同じ並びの盤は、覚えておいた答えを返す。種類の並びだけで決まる */
const known = new Map<string, Bonus>();
/** 同じ組のパネルが一列・三角にそろった所 */
export function bonusOf(board: (Panel | null)[]): Bonus { let key = ''; for (const x of board) key += `${x?.kind ?? ''},`; let b = known.get(key); if (!b) { if (known.size > 400) known.clear(); b = findBonus(board); known.set(key, b); } return b; }
function findBonus(board: (Panel | null)[]): Bonus {
  const same = (s: number[]) => { const g = s.map((i) => (board[i] ? KINDS[board[i]!.kind].group : null)); return g[0] !== null && g.every((x) => x === g[0]); };
  const group = (i: number) => (board[i] ? KINDS[board[i]!.kind].group : null); const links = PAIRS().filter(([a, b]) => !!board[a] && group(a) === group(b));
  const chains: Chain[] = []; const seen = new Set<number>(); for (const [s] of links) { if (seen.has(s)) continue; const slots = [s]; seen.add(s); for (const x of slots) for (const [a, b] of links) { const o = a === x ? b : b === x ? a : -1; if (o >= 0 && !seen.has(o)) { seen.add(o); slots.push(o); } } chains.push({ group: group(s)!, slots: slots.sort((a, b) => a - b) }); }
  const twins = [...new Set(links.filter(([a, b]) => board[a]!.kind === board[b]!.kind).flat())];
  return { lines: LINES.filter(same), tris: TRIS.filter(same), chains: chains.sort((a, b) => b.slots.length - a.slots.length), links, twins };
}
const KEY = Object.fromEntries(ALL_KINDS.map((k) => [k, `k:${k}`])) as Record<Kind, string>;
export interface Sheet { stats: Record<Stat, number>; max: number; maxLp: number; skills: Partial<Record<Kind, number>>; bonus: Bonus; /** 装備・パネルの付加効果・タレントの効果の合計 */ mod: Record<string, number> }
export function sheetOf(m: Member, board = m.board): Sheet {
  const p = PERSON[m.id]!; const bonus = bonusOf(board); const stats = { ...p.base }; const skills: Partial<Record<Kind, number>> = {}; let max = p.hp + m.grown;
  const line = new Set(bonus.lines.flat()); const tri = new Set(bonus.tris.flat()); const twin = new Set(bonus.twins);
  board.forEach((x, i) => {
    if (!x) return; const slot = slotStat(i); const k = KINDS[x.kind]; const boost = line.has(i) ? 1.5 : tri.has(i) ? 1.25 : 1;
    if (slot === 'hp') max += Math.round(x.lv * 9 * boost); else { stats[slot] += Math.round(x.lv * (0.5 + p.apt[slot] * 0.42) * boost); if (k.stat === slot) stats[slot] += x.lv; }
    if (x.kind === 'tough') max += x.lv * 11;
    skills[x.kind] = Math.min(6, Math.max(skills[x.kind] ?? 0, x.lv + (line.has(i) || twin.has(i) ? 1 : 0)));
  });
  // 身についたスキル。同じスキルのパネルをはめると、さらに1段高くなる
  for (const k of ALL_KINDS) { const n = m.know?.[k]; if (!n) continue; skills[k] = Math.min(6, Math.max(skills[k] ?? 0, n) + (skills[k] ? 1 : 0)); if (k === 'tough') max += n * 8; }
  const gem = m.gem?.add ?? {}; for (const s of STATS) stats[s] += gem[s] ?? 0; max += gem.hp ?? 0;
  const mod = addUp([...(m.gear ?? []), ...board.flatMap((x) => (x?.mod ? [x.mod] : [])), ...bonus.chains.flatMap(chainMods), ...(m.gifts ?? []).flatMap((x) => x.mods), ...(m.boost ?? []).flatMap((x) => x.mods)]);
  for (const s of STATS) if (mod[s]) stats[s] = Math.max(1, stats[s] + mod[s]);
  for (const k of ALL_KINDS) { const n = mod[KEY[k]]; if (n) skills[k] = clamp((skills[k] ?? 0) + n, 1, 6); } max = Math.max(20, Math.round((max + (mod.hp ?? 0)) * Math.max(0.4, 1 + (mod.hpp ?? 0) / 100)));
  return { stats, max, maxLp: p.lp + (gem.lp ?? 0) + (mod.lpmax ?? 0), skills, bonus, mod };
}
export const skillOf = (m: Member, k: Kind) => sheetOf(m).skills[k] ?? 0;

export function newMember(g: { weapons: Weapon[]; wears: Weapon[]; seq: number }, id: string, lift = 0): Member {
  const p = PERSON[id]!; const arms: [number | null, number | null] = [null, null];
  p.arms.forEach((d, i) => { arms[i] = own(g, plain(d, undefined, Array.from({ length: Math.min(3, lift) }, () => 'iron'))).id; });
  // 途中で加わる仲間は、物語の進みに合わせてパネルが育っている
  const board = Array.from({ length: SLOTS }, (_, i) => p.board[i] ?? null).map((x) => (x ? { kind: x.kind, lv: clamp(x.lv + Math.floor(lift / 2), 1, 5) } : null));
  const m: Member = { id, hp: 0, lp: p.lp, board, arts: [...(p.arts ?? [])], spells: [], arms, grown: lift * 8, used: {}, path: newPath(), know: {}, prac: {}, rank: 0, merit: Math.round(lift * 3), orbs: 0, open: [], wear: [null, null], gear: [], gifts: [], boost: [], ...(p.seat ? { tower: { ...p.seat, pts: p.seat.rank > 1 ? 8 : 0 } } : {}) };
  refit(g, m); m.hp = sheetOf(m).max; return m;
}

/** いま使える技。持っている武器の基本技とひらめいた技、パネルで覚えた術 */
export function artsFor(g: Game, m: Member): { art: string; weapon: number | null }[] {
  const out: { art: string; weapon: number | null }[] = []; const sk = sheetOf(m).skills;
  for (const id of m.arms) { const w = g.weapons.find((x) => x.id === id); if (!w) continue; const k = WEAPON[w.def]!.kind; for (const a of artsOf(k)) if ((a.tier === 0 || m.arts.includes(a.id)) && !out.some((o) => o.art === a.id)) out.push({ art: a.id, weapon: w.id }); }
  for (const id of m.arms) { const w = g.weapons.find((x) => x.id === id); if (w && w.dur > 0) for (const r of w.runes ?? []) { const art = artId(r.k, Math.min(3, Math.ceil(r.lv / 2))); if (r.lv >= 3 && !out.some((o) => o.art === art)) out.push({ art, weapon: w.id }); } }
  if (!out.some((o) => ARTS[o.art]!.kind === 'fist')) for (const a of artsOf('fist')) if (a.tier === 0 || m.arts.includes(a.id)) out.push({ art: a.id, weapon: null });
  for (const k of ALL_KINDS) if (isElem(k) && sk[k]) for (const a of artsOf(k)) if (sk[k]! >= (a.tier >= 4 ? 5 : a.tier > 0 ? 3 : 1)) out.push({ art: a.id, weapon: null });
  for (const key of m.spells) { const r = RECIPE[key]!; const lv = g.lab.made[key]; if (lv && (sk[r.el] ?? 0) >= FORM[r.form].need && !out.some((o) => o.art === artId(key, lv))) out.push({ art: artId(key, lv), weapon: null }); }
  return out;
}
export const weaponOf = (g: Game, id: number | null) => (id === null ? undefined : g.weapons.find((w) => w.id === id));
export { weaponName, weaponPower };
/** 誰も持っていない武器 */
export const spare = (g: Game) => g.weapons.filter((w) => !Object.values(g.members).some((m) => m.arms.includes(w.id)));
/** 誰も身につけていない防具と飾り */
export const spareWear = (g: Game, slot?: 0 | 1) => g.wears.filter((w) => (slot === undefined || WEAR[w.def]!.slot === slot) && !Object.values(g.members).some((m) => m.wear.includes(w.id)));
/** その武器を持てるか。獣は、爪に着ける武器だけ */
export const canHold = (id: string, w: Weapon) => isWear(w) || !PERSON[id]?.claw || WEAPON[w.def]!.kind === 'fist';
/** その人が持ったときの良さ。武器は得意なほど、振るう時の効果も数える */
export function fitOf(m: Member, w: Weapon): number {
  if (isWear(w)) return own2(m, modsOf(w)) + 0.1 + (w.runes ?? []).reduce((s, r) => s + r.lv, 0); if (!canHold(m.id, w)) return 0; const k = WEAPON[w.def]!.kind; const s = sheetOf(m); const loc = localMods(w); return (fullPower(w) + s.stats[KINDS[k].stat] * 1.15) * (1 + (s.skills[k] ?? 0) * 0.12 + (PERSON[m.id]!.arms.some((a) => WEAPON[a]!.kind === k) ? 0.12 : 0)) * (1 + modWorth(loc) / 90 + (w.runes ?? []).reduce((s, r) => s + r.lv, 0) * 0.03) + own2(m, addedMods(w).filter((x) => !MOD[x.id]!.local));
}
const own2 = (m: Member, ms: Mod[]) => ms.reduce((v, x) => { const k = x.id.startsWith('k:') ? (x.id.slice(2) as Kind) : null; if (k && isArms(k)) return v + (PERSON[m.id]!.arms.some((a) => WEAPON[a]!.kind === k) ? 6 : 0) * x.n; const st = STATS.find((q) => q === x.id); return v + modWorth([x]) * (st ? 0.4 + PERSON[m.id]!.apt[st] * 0.22 : 1); }, 0);
/** 持ち物の中から、いちばん合う装備を選んで身につける。変わった数を返す */
export function dressUp(g: Game, m: Member): number {
  let n = 0; const mine = [...spare(g), ...g.weapons.filter((w) => m.arms.includes(w.id))].filter((w) => canHold(m.id, w)).sort((a, b) => fitOf(m, b) - fitOf(m, a)); const a = mine[0]; const b = mine.find((w) => a && WEAPON[w.def]!.kind !== WEAPON[a.def]!.kind && fitOf(m, w) > fitOf(m, a) * 0.55) ?? mine[1]; const arms: Member['arms'] = [a?.id ?? null, b?.id ?? null];
  if (arms.some((x, i) => x !== null && !m.arms.includes(x) && i < 2)) { n += arms.filter((x) => x !== null && !m.arms.includes(x)).length; m.arms = arms; }
  for (const s of [0, 1] as const) { const o = [...spareWear(g, s), ...g.wears.filter((w) => w.id === m.wear[s])].sort((x, y) => fitOf(m, y) - fitOf(m, x))[0]; if (o && o.id !== m.wear[s]) { m.wear[s] = o.id; n++; } } refit(g, m); return n;
}

/* ───── 冒険のあとの成長 ───── */
/** その冒険でよく使ったスキルから2枚、得意なものから1枚、思いがけないものを1枚 */
export function offersFor(m: Member, rank: number): Panel[] {
  const used = (Object.entries(m.used) as [Kind, number][]).sort((a, b) => b[1] - a[1] + (rnd() - 0.5)); const own = m.board.flatMap((x) => (x ? [x.kind] : [])); const p = PERSON[m.id]!;
  const fond = STATS.filter((s) => p.apt[s] >= 4); const like = ALL_KINDS.filter((k) => fond.includes(KINDS[k].stat));
  const kinds: Kind[] = []; const push = (k: Kind | undefined) => { if (k && !kinds.includes(k)) kinds.push(k); };
  used.slice(0, 2).forEach(([k]) => push(k)); if (own.length) push(pick(own)); if (like.length) push(pick(like)); for (const k of shuffle(ALL_KINDS)) { if (kinds.length >= 4) break; push(k); }
  return shuffle(kinds.slice(0, 4).map((kind, i) => ({ kind, lv: clamp(Math.round(rank * 0.72 + rnd() * 1.2 + Math.min(1, (m.used[kind] ?? 0) / 8) + (i === 3 ? 0.5 : 0)), 1, 5), ...engraved(rank) })));
}
/** ときどき、効果の付加効果が入ったパネルが出る。手ごわい冒険ほど多い */
const engraved = (rank: number): { mod?: Mod } => { const m = chance(0.24 + rank * 0.05) ? rollMod('p', Math.max(1, rank)) : null; return m ? { mod: m } : {}; };
/** 盤ぜんたいの良さ。おすすめを選ぶためのめやす */
export function worth(m: Member, board: (Panel | null)[]): number {
  const s = sheetOf(m, board); const p = PERSON[m.id]!; let v = s.max * 0.12; for (const k of STATS) v += s.stats[k] * (0.4 + p.apt[k] * 0.14);
  for (const [k, lv] of Object.entries(s.skills) as [Kind, number][]) { const arms = (ARMS as Kind[]).includes(k); const held = !arms || p.arms.some((d) => WEAPON[d]!.kind === k) || k === 'fist'; v += lv * (held ? (arms ? 3 : 1.7) : 0.4); }
  for (const x of board) if (x?.mod && !x.mod.id.startsWith('k:') && !STATS.some((q) => q === x.mod!.id) && x.mod.id !== 'hp') v += modWorth([x.mod]);
  return v;
}
export function bestFit(m: Member, panels: Panel[]): { panel: number; slot: number } {
  let best = { panel: 0, slot: 0 }; let top = -Infinity;
  panels.forEach((p, i) => { for (const s of openSlots(m)) { const b = [...m.board]; b[s] = p; const v = worth(m, b); if (v > top) { top = v; best = { panel: i, slot: s }; } } }); return best;
}
/** 武器を振るって新しい技をひらめく確率 */
export function sparkRate(m: Member, art: string, lv: number, rank: number, more = 0): number {
  const a = ARTS[art]; if (!a || isElem(a.kind)) return 0; const left = artsOf(a.kind).filter((x) => x.tier > 0 && !m.arts.includes(x.id)); if (!left.length) return 0;
  const sk = sheetOf(m).skills; return clamp(0.02 + lv * 0.022 + rank * 0.012 + (sk[a.kind] ?? 0) * 0.012 + (sk.focus ?? 0) * 0.03 + more / 100, 0, 0.55);
}
export function sparkArt(m: Member, art: string): string | null {
  const a = ARTS[art]!; if (isElem(a.kind)) return null; const left = artsOf(a.kind).filter((x) => x.tier > 0 && !m.arts.includes(x.id)); if (!left.length) return null;
  // やさしい技から順にひらめきやすい
  let r = rnd() * left.reduce((s, x) => s + 1 / x.tier, 0); for (const x of left) { r -= 1 / x.tier; if (r <= 0) return x.id; } return left[0]!.id;
}
export const bestSkill = (g: Game, k: Kind): Member => { const st = KINDS[k].stat; return g.party.map((id) => g.members[id]!).filter((m) => m.lp > 0 && present(g.trip, m.id)).sort((a, b) => { const x = sheetOf(a); const y = sheetOf(b); return (y.skills[k] ?? 0) * 1.4 + y.stats[st] / 4 - ((x.skills[k] ?? 0) * 1.4 + x.stats[st] / 4); })[0]!; };
export const allPeople = PEOPLE.map((p) => p.id); export { baseArt };

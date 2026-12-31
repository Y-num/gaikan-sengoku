/** 人の強さ。7つの穴にはめた札の種類・レベル・場所で決まる */
import type { Game, Kind, Member, Panel, Stat, Weapon } from './types';
import { ALL_KINDS, ARMS, KINDS, SLOT, STATS, isElem } from './kinds';
import { PERSON, PEOPLE } from './people';
import { ARTS, artsOf, baseArt } from './arts';
import { WEAPON } from './goods';
import { clamp, pick, rnd, shuffle } from './rng';

export interface Bonus { lines: number[][]; tris: number[][] }
const LINES = [[1, 0, 4], [2, 0, 5], [3, 0, 6]];
const TRIS = [[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 5], [0, 5, 6], [0, 6, 1]];
/** 同じ組の札が一列・三角にそろった所 */
export function bonusOf(board: (Panel | null)[]): Bonus {
  const same = (s: number[]) => { const g = s.map((i) => (board[i] ? KINDS[board[i]!.kind].group : null)); return g[0] !== null && g.every((x) => x === g[0]); };
  return { lines: LINES.filter(same), tris: TRIS.filter(same) };
}
export interface Sheet { stats: Record<Stat, number>; max: number; maxLp: number; skills: Partial<Record<Kind, number>>; bonus: Bonus }
export function sheetOf(m: Member, board = m.board): Sheet {
  const p = PERSON[m.id]!; const bonus = bonusOf(board); const stats = { ...p.base }; const skills: Partial<Record<Kind, number>> = {}; let max = p.hp + m.grown;
  const line = new Set(bonus.lines.flat()); const tri = new Set(bonus.tris.flat());
  board.forEach((x, i) => {
    if (!x) return; const slot = SLOT[i]!; const k = KINDS[x.kind]; const boost = line.has(i) ? 1.5 : tri.has(i) ? 1.25 : 1;
    if (slot === 'hp') max += Math.round(x.lv * 9 * boost); else { stats[slot] += Math.round(x.lv * (0.5 + p.apt[slot] * 0.42) * boost); if (k.stat === slot) stats[slot] += x.lv; }
    if (x.kind === 'tough') max += x.lv * 11;
    skills[x.kind] = Math.min(6, Math.max(skills[x.kind] ?? 0, x.lv + (line.has(i) ? 1 : 0)));
  });
  return { stats, max, maxLp: p.lp, skills, bonus };
}
export const skillOf = (m: Member, k: Kind) => sheetOf(m).skills[k] ?? 0;

export function newMember(g: { weapons: Weapon[]; seq: number }, id: string, lift = 0): Member {
  const p = PERSON[id]!; const arms: [number | null, number | null] = [null, null];
  p.arms.forEach((d, i) => { g.seq += 1; g.weapons.push({ id: g.seq, def: d, dur: WEAPON[d]!.dur, plus: 0 }); arms[i] = g.seq; });
  // 途中で加わる仲間は、物語の進みに合わせて札が育っている
  const board = p.board.map((x) => (x ? { kind: x.kind, lv: clamp(x.lv + Math.floor(lift / 2), 1, 5) } : null));
  const m: Member = { id, hp: 0, lp: p.lp, board, arts: [...(p.arts ?? [])], arms, grown: lift * 8, used: {} };
  m.hp = sheetOf(m).max; return m;
}

/** いま使える技。持っている武器の基本技とひらめいた技、札で覚えた術 */
export function artsFor(g: Game, m: Member): { art: string; weapon: number | null }[] {
  const out: { art: string; weapon: number | null }[] = []; const sk = sheetOf(m).skills;
  for (const id of m.arms) { const w = g.weapons.find((x) => x.id === id); if (!w || w.dur <= 0) continue; const k = WEAPON[w.def]!.kind; for (const a of artsOf(k)) if ((a.tier === 0 || m.arts.includes(a.id)) && !out.some((o) => o.art === a.id)) out.push({ art: a.id, weapon: w.id }); }
  if (!out.some((o) => ARTS[o.art]!.kind === 'fist')) for (const a of artsOf('fist')) if (a.tier === 0 || m.arts.includes(a.id)) out.push({ art: a.id, weapon: null });
  for (const k of ALL_KINDS) if (isElem(k) && sk[k]) for (const a of artsOf(k)) if (a.tier === 0 || sk[k]! >= 3) out.push({ art: a.id, weapon: null });
  return out;
}
export const weaponOf = (g: Game, id: number | null) => (id === null ? undefined : g.weapons.find((w) => w.id === id));
export const weaponPower = (w: Weapon | undefined) => (w ? Math.round(WEAPON[w.def]!.power * (1 + w.plus * 0.12)) : 6);
export const weaponName = (w: Weapon) => WEAPON[w.def]!.name + (w.plus ? `+${w.plus}` : '');
/** 誰も持っていない武器 */
export const spare = (g: Game) => g.weapons.filter((w) => !Object.values(g.members).some((m) => m.arms.includes(w.id)));

/* ───── 冒険のあとの成長 ───── */
/** その冒険でよく使った技能から2枚、得意なものから1枚、思いがけないものを1枚 */
export function offersFor(m: Member, rank: number): Panel[] {
  const used = (Object.entries(m.used) as [Kind, number][]).sort((a, b) => b[1] - a[1] + (rnd() - 0.5)); const own = m.board.flatMap((x) => (x ? [x.kind] : [])); const p = PERSON[m.id]!;
  const fond = STATS.filter((s) => p.apt[s] >= 4); const like = ALL_KINDS.filter((k) => fond.includes(KINDS[k].stat));
  const kinds: Kind[] = []; const push = (k: Kind | undefined) => { if (k && !kinds.includes(k)) kinds.push(k); };
  used.slice(0, 2).forEach(([k]) => push(k)); if (own.length) push(pick(own)); if (like.length) push(pick(like)); for (const k of shuffle(ALL_KINDS)) { if (kinds.length >= 4) break; push(k); }
  return shuffle(kinds.slice(0, 4).map((kind, i) => ({ kind, lv: clamp(Math.round(rank * 0.72 + rnd() * 1.2 + Math.min(1, (m.used[kind] ?? 0) / 8) + (i === 3 ? 0.5 : 0)), 1, 5) })));
}
/** 盤ぜんたいの良さ。おすすめを選ぶためのめやす */
export function worth(m: Member, board: (Panel | null)[]): number {
  const s = sheetOf(m, board); const p = PERSON[m.id]!; let v = s.max * 0.12; for (const k of STATS) v += s.stats[k] * (0.4 + p.apt[k] * 0.14);
  for (const [k, lv] of Object.entries(s.skills) as [Kind, number][]) { const arms = (ARMS as Kind[]).includes(k); const held = !arms || p.arms.some((d) => WEAPON[d]!.kind === k) || k === 'fist'; v += lv * (held ? (arms ? 3 : 1.7) : 0.4); }
  return v;
}
export function bestFit(m: Member, panels: Panel[]): { panel: number; slot: number } {
  let best = { panel: 0, slot: 0 }; let top = -Infinity;
  panels.forEach((p, i) => { for (let s = 0; s < 7; s++) { const b = [...m.board]; b[s] = p; const v = worth(m, b); if (v > top) { top = v; best = { panel: i, slot: s }; } } }); return best;
}
/** 武器を振るって新しい技をひらめく確率 */
export function sparkRate(m: Member, art: string, lv: number, rank: number): number {
  const a = ARTS[art]; if (!a || isElem(a.kind)) return 0; const left = artsOf(a.kind).filter((x) => x.tier > 0 && !m.arts.includes(x.id)); if (!left.length) return 0;
  const sk = sheetOf(m).skills; return clamp(0.02 + lv * 0.022 + rank * 0.012 + (sk[a.kind] ?? 0) * 0.012 + (sk.focus ?? 0) * 0.03, 0, 0.42);
}
export function sparkArt(m: Member, art: string): string | null {
  const a = ARTS[art]!; if (isElem(a.kind)) return null; const left = artsOf(a.kind).filter((x) => x.tier > 0 && !m.arts.includes(x.id)); if (!left.length) return null;
  // やさしい技から順にひらめきやすい
  let r = rnd() * left.reduce((s, x) => s + 1 / x.tier, 0); for (const x of left) { r -= 1 / x.tier; if (r <= 0) return x.id; } return left[0]!.id;
}
export const bestSkill = (g: Game, k: Kind): Member => { const st = KINDS[k].stat; return g.party.map((id) => g.members[id]!).filter((m) => m.lp > 0).sort((a, b) => { const x = sheetOf(a); const y = sheetOf(b); return (y.skills[k] ?? 0) * 1.4 + y.stats[st] / 4 - ((x.skills[k] ?? 0) * 1.4 + x.stats[st] / 4); })[0]!; };
export const allPeople = PEOPLE.map((p) => p.id); export { baseArt };

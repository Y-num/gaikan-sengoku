/** 結晶の術の土台。数の決まりと、記録の読み書き。ほかの仕組みから気軽に読めるように、ここは何にも頼らない */
import type { Dark, GemSize, Life, Mod, PlantId, Soul, Stat, Tie } from './types';
import { TOWN } from './wares';
import { clamp } from './rng';

export const SIZES: GemSize[] = ['s', 'm', 'l', 'k'];
/** pts は結晶の重さ。使うときは、この重さで数える */
export const GEM: Record<GemSize, { name: string; pts: number; gold: number }> = { s: { name: 'くず結晶', pts: 1, gold: 35 }, m: { name: '魔晶', pts: 3, gold: 120 }, l: { name: '大魔晶', pts: 8, gold: 360 }, k: { name: '王晶', pts: 24, gold: 1300 } };
export const PLANT_IDS: PlantId[] = ['furnace', 'vat', 'still', 'cellar', 'case'];
export const blankDark = (): Dark => ({ lore: 0, tries: 0, n: { gem: 0, king: 0, soul: 0, brew: 0, glass: 0 }, gems: { s: 0, m: 0, l: 0, k: 0 }, souls: [], gone: [], plant: { furnace: 0, vat: 0, still: 0, cellar: 0, case: 0 }, base: null, rite: null, pins: {}, pinned: 0, glass: {} });
export const blankLife = (): Life => ({ ties: {}, heat: {}, homes: {} });
type Holder = { dark?: Dark; life?: Life };
export const darkOf = (g: Holder): Dark => (g.dark ??= blankDark());
export const lifeOf = (g: Holder): Life => (g.life ??= blankLife());
export const loreOf = (g: Holder) => g.dark?.lore ?? 0;
export const plantOf = (g: Holder, id: PlantId) => g.dark?.plant[id] ?? 0;
/** 持っている結晶の重さ */
export const gemPts = (g: Holder) => SIZES.reduce((n, k) => n + (g.dark?.gems[k] ?? 0) * GEM[k].pts, 0);
/** 重さで払う。小さい物から使い、余りは小さな結晶でもどる */
export function payGems(g: Holder, pts: number): boolean {
  if (gemPts(g) < pts) return false; const d = darkOf(g); let left = pts;
  for (const k of SIZES) { const n = Math.min(d.gems[k], Math.floor(left / GEM[k].pts)); d.gems[k] -= n; left -= n * GEM[k].pts; }
  if (left > 0) { const k = SIZES.find((x) => d.gems[x] > 0 && GEM[x].pts >= left)!; d.gems[k] -= 1; let back = GEM[k].pts - left; for (const x of ['l', 'm', 's'] as const) { const n = Math.floor(back / GEM[x].pts); d.gems[x] += n; back -= n * GEM[x].pts; } } return true;
}
export const isGlass = (g: Holder, at: string) => (g.dark?.glass[at] ?? 0) > 0;
/** 物語で加わるはずの仲間が、もう結晶になっている */
export const isGone = (g: Holder, id: string) => !!g.dark?.gone.includes(id);
export const heatOf = (g: Holder, at: string) => g.life?.heat[at] ?? 0;
export const addHeat = (g: Holder, at: string, n: number) => { const l = lifeOf(g); const v = clamp(Math.round((l.heat[at] ?? 0) + n), 0, 100); if (v) l.heat[at] = v; else delete l.heat[at]; };
/** 飾ってある人の結晶、手のひらの街、伴侶から、隊の全員が受ける力 */
export const SHOW_PER = 2; export const MATE_HP = 20; export const GLASS_HP = 15;
export const darkMods = (g: Holder): Mod[] => [
  ...(g.dark?.souls ?? []).filter((x) => x.show).map((x) => ({ id: x.stat, n: SHOW_PER * x.pow })),
  ...Object.keys(g.dark?.glass ?? {}).flatMap((id) => (TOWN[id] ? [{ id: 'hp', n: GLASS_HP }, TOWN[id]!.pride] : [])),
  ...(g.life?.mate ? [{ id: 'hp', n: MATE_HP }, { id: g.life.mate.stat, n: 3 }] : []),
];

/* ───── 読みこみ ───── */
type Any = Record<string, unknown>; const obj = (x: unknown): x is Any => typeof x === 'object' && x !== null && !Array.isArray(x);
const int = (x: unknown, lo: number, hi: number, d = lo) => (typeof x === 'number' && Number.isFinite(x) ? clamp(Math.floor(x), lo, hi) : d);
const STAT_IDS: Stat[] = ['str', 'skl', 'spd', 'mnd', 'mag', 'vit']; export const readStat = (x: unknown): Stat => (STAT_IDS.includes(x as Stat) ? (x as Stat) : 'vit');
export const KIN_ID = /^([a-z]+)\.(\d)\.(\d)$/; const isKin = (k: unknown): k is string => typeof k === 'string' && !!TOWN[KIN_ID.exec(k)?.[1] ?? ''];
const towns = <T,>(x: unknown, f: (v: unknown) => T | null): Record<string, T> => (obj(x) ? Object.fromEntries(Object.entries(x).flatMap(([k, v]) => { const r = TOWN[k] ? f(v) : null; return r === null ? [] : [[k, r]]; })) : {});
export const LORE_TOP = 5; export const PLANT_TOP: Record<PlantId, number> = { furnace: 5, vat: 3, still: 3, cellar: 3, case: 3 };
/** 記録を確かめる。結晶になった仲間の中身は、仲間と同じ道具で確かめてから渡してもらう */
export function readDark(x: unknown, members: Record<string, Soul['member']>): Dark | undefined {
  if (!obj(x)) return undefined; const b = blankDark(); const n = obj(x.n) ? x.n : {}; const gems = obj(x.gems) ? x.gems : {}; const plant = obj(x.plant) ? x.plant : {};
  const souls = (Array.isArray(x.souls) ? x.souls : []).flatMap((s): Soul[] => { if (!obj(s) || typeof s.id !== 'string' || typeof s.name !== 'string' || typeof s.role !== 'string' || typeof s.at !== 'string' || (!isKin(s.id) && !members[s.id])) return []; return [{ id: s.id, name: s.name.slice(0, 16), role: s.role.slice(0, 20), at: TOWN[s.at] ? s.at : 'fort', day: int(s.day, 1, 1e9), stat: readStat(s.stat), pow: int(s.pow, 1, 5), ...(s.show === true ? { show: true } : {}), ...(members[s.id] ? { member: members[s.id]! } : {}) }]; }).slice(0, 99);
  const r = x.rite; const rite = obj(r) && typeof r.id === 'string' && r.id.length < 24 ? { id: r.id, step: int(r.step, 0, 3), day: int(r.day, 0, 1e9), did: int(r.did, 0, 9) } : null;
  return { lore: int(x.lore, 0, LORE_TOP), tries: int(x.tries, 0, 4), n: Object.fromEntries(Object.keys(b.n).map((k) => [k, int(n[k], 0, 1e6)])) as Dark['n'], gems: Object.fromEntries(SIZES.map((k) => [k, int(gems[k], 0, 99999)])) as Dark['gems'], souls, gone: (Array.isArray(x.gone) ? x.gone : []).filter((k, i, a): k is string => typeof k === 'string' && a.indexOf(k) === i).slice(0, 99), plant: Object.fromEntries(PLANT_IDS.map((k) => [k, int(plant[k], 0, PLANT_TOP[k])])) as Dark['plant'], base: typeof x.base === 'string' && TOWN[x.base] ? x.base : null, rite, pins: towns(x.pins, (v) => int(v, 0, 4) || null), pinned: int(x.pinned, 0, 1e9), glass: towns(x.glass, (v) => int(v, 1, 1e9)) };
}
const BY = ['buy', 'con', 'oust', 'wed', 'empty'];
/** pals は、隊にいる仲間の id。町の人のほかに、この者たちとの仲だけを読む */
export function readLife(x: unknown, pals: readonly string[] = []): Life | undefined {
  if (!obj(x)) return undefined; const isOne = (k: unknown): k is string => isKin(k) || (typeof k === 'string' && pals.includes(k)); const ties = obj(x.ties) ? Object.fromEntries(Object.entries(x.ties).flatMap(([k, t]) => { if (!isOne(k) || !obj(t)) return []; const y: Tie = { love: int(t.love, 0, 100), fear: int(t.fear, 0, 100) }; if (typeof t.bond === 'number') y.bond = int(t.bond, 0, 100); if (t.st === 'lover' || t.st === 'wed' || t.st === 'soul') y.st = t.st; if (typeof t.day === 'number') { y.day = int(t.day, 0, 1e9); y.acts = (Array.isArray(t.acts) ? t.acts : []).filter((a): a is string => typeof a === 'string' && a.length < 12).slice(0, 20); } if (typeof t.purse === 'number') y.purse = int(t.purse, 0, 1e9); if (typeof t.lost === 'number') y.lost = int(t.lost, 0, 1e9); return [[k, y]]; })) : {};
  const m = x.mate; const mate = obj(m) && isOne(m.id) && ties[m.id]?.st === 'wed' ? { id: m.id, name: String(m.name).slice(0, 16), stat: readStat(m.stat) } : null;
  return { ties, heat: towns(x.heat, (v) => int(v, 0, 100) || null), homes: towns(x.homes, (v) => (obj(v) && BY.includes(String(v.by)) ? { hh: int(v.hh, 0, 9), by: v.by as Life['homes'][string]['by'] } : null)), ...(mate ? { mate } : {}), ...(typeof x.row === 'number' ? { row: int(x.row, 0, 1e9) } : {}) };
}

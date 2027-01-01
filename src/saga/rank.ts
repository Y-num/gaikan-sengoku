/** 冒険者ランクと、スキルスロットの拡張。盤は中央1＋内がわ6＋外がわ12 */
import type { Game, Member, Stat } from './types';
import { SLOT } from './kinds';

/** はじめから使えるスロットの数 / 外がわまで入れた全部の数 */
export const CORE = 7; export const SLOTS = 19;
export const RANKS = ['F', 'E', 'D', 'C', 'B', 'A', 'S']; export const RANK_TOP = RANKS.length - 1;
/** 拡張の宝珠を使える回数 */
export const ORB_MAX = 6;
/** 次のランクに要る功績とお金 */
export const MERIT_AT = [3, 6, 10, 15, 21, 28]; const MERIT = MERIT_AT; const FEE = [60, 130, 240, 400, 600, 900];
export const meritNeed = (m: Member) => MERIT[m.rank] ?? 0; export const rankFee = (m: Member) => FEE[m.rank] ?? 0;
/** ランクアップできるか。できないときは理由 */
export function rankLock(g: Game, m: Member): string | null { return m.rank >= RANK_TOP ? 'いちばん上のランクです' : m.merit < meritNeed(m) ? `功績があと${meritNeed(m) - m.merit}必要です` : g.gold < rankFee(m) ? `お金が${rankFee(m)}必要です` : null; }
export function rankUp(g: Game, m: Member): boolean { if (rankLock(g, m)) return false; g.gold -= rankFee(m); m.merit -= meritNeed(m); m.rank += 1; return true; }
/** 冒険を果たすと功績がたまる。留守番の仲間にも半分入る */
export function earn(g: Game, n: number) { for (const [id, m] of Object.entries(g.members)) m.merit += g.party.includes(id) ? n : Math.floor(n / 2); }
export function useOrb(g: Game, m: Member): boolean { if (!g.bag.orb || m.orbs >= ORB_MAX || slotsFull(m)) return false; g.bag.orb -= 1; m.orbs += 1; return true; }
/** 仲間の物語でもらえるスロットの数。果たした話の数ごとの合計 */
export const PATH_KEYS = [0, 1, 2, 4] as const; export const pathKeys = (ch: number) => PATH_KEYS[ch] ?? 0;
const given = (m: Member) => Math.min(SLOTS - CORE, m.rank + m.orbs + pathKeys(m.path.ch));
/** これ以上は増やせない */
export const slotsFull = (m: Member) => given(m) >= SLOTS - CORE;
/** まだ開けていないスロットの数 */
export const keysOf = (m: Member) => Math.max(0, given(m) - m.open.length);
export const openSlots = (m: Member) => [0, 1, 2, 3, 4, 5, 6, ...m.open];
export function openSlot(m: Member, i: number): boolean { if (!keysOf(m) || i < CORE || i >= SLOTS || m.open.includes(i)) return false; m.open.push(i); return true; }

/* ───── 盤の形 ───── */
const DIR = [[0, -1], [1, -1], [1, 0], [0, 1], [-1, 1], [-1, 0]] as const;
/** 六角の座標。0=中央 1〜6=上から時計回り 7〜12=その外がわ 13〜18=外がわの間 */
export const SPOT: [number, number][] = [[0, 0], ...DIR.map(([q, r]): [number, number] => [q, r]), ...DIR.map(([q, r]): [number, number] => [q * 2, r * 2]), ...DIR.map(([q, r], i): [number, number] => { const [a, b] = DIR[(i + 1) % 6]!; return [q + a, r + b]; })];
/** となりあうスロットか */
export const touch = (a: number, b: number) => { const [q, r] = SPOT[a]!; const [s, t] = SPOT[b]!; return DIR.some(([x, y]) => q + x === s && r + y === t); };
const inner = (s: number[]) => s.every((i) => i < CORE); const all = Array.from({ length: SLOTS }, (_, i) => i);
/** まっすぐ並ぶ3つ。まん中が2番め */
export const LINES: number[][] = [[1, 0, 4], [2, 0, 5], [3, 0, 6], ...all.flatMap((b) => DIR.slice(0, 3).flatMap(([x, y]) => { const [q, r] = SPOT[b]!; const a = SPOT.findIndex(([s, t]) => s === q - x && t === r - y); const c = SPOT.findIndex(([s, t]) => s === q + x && t === r + y); return a >= 0 && c >= 0 ? [[a, b, c]] : []; })).filter((l) => !inner(l))];
/** たがいに触れあう3つ */
export const TRIS: number[][] = [[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 5], [0, 5, 6], [0, 6, 1], ...all.flatMap((a) => all.flatMap((b) => all.flatMap((c) => (a < b && b < c && touch(a, b) && touch(b, c) && touch(a, c) ? [[a, b, c]] : [])))).filter((l) => !inner(l))];
const RIM: (Stat | 'hp')[] = ['hp', 'skl', 'hp', 'mag', 'hp', 'str'];
/** そのスロットが伸ばす能力 */
export const slotStat = (i: number): Stat | 'hp' => (i < CORE ? SLOT[i]! : i < 13 ? SLOT[i - 6]! : RIM[i - 13]!);
/** おすすめの開け方。得意な能力で、開いているスロットと隣りあう所から */
export function bestOpen(m: Member, apt: Record<Stat, number>): number { const on = openSlots(m); const v = (i: number) => TRIS.filter((t) => t.includes(i) && t.every((x) => x === i || on.includes(x))).length * 3 + (slotStat(i) === 'hp' ? 3 : apt[slotStat(i) as Stat]); return all.filter((i) => i >= CORE && !on.includes(i)).sort((a, b) => v(b) - v(a))[0] ?? CORE; }

/** 冒険ごとの追加の目標。物語の1話と冒険地に、いつも同じ3つがつく */
import type { Game, Tale, Trip } from './types';
import { hashPick } from './rng';

/* ───── 追加の目標 ───── */
export interface Medal { id: string; text: string; ok: (g: Game, t: Trip) => boolean; /** 集める冒険など、出せない条件 */ fit?: (t: Tale) => boolean }
const n = (t: Trip, k: string) => t.did?.[k] ?? 0; export const seenRate = (t: Trip) => t.cells.filter((c) => c.seen).length / Math.max(1, t.cells.length);
export const MEDALS: Medal[] = [
  { id: 'map', text: '盤の8割をめくる', ok: (_g, t) => seenRate(t) >= 0.8 }, { id: 'lamps', text: '灯をすべてともす', ok: (_g, t) => t.cells.every((c) => c.kind !== 'lamp' || c.done), fit: (t) => t.goal.kind !== 'gather' }, { id: 'chests', text: '宝箱を4つ開ける', ok: (_g, t) => n(t, 'chest') >= 4 },
  { id: 'cast', text: '盤の魔法を3回決める', ok: (_g, t) => n(t, 'cast') >= 3 }, { id: 'half', text: '期限の半分で果たす', ok: (_g, t) => t.turn <= t.tale.turns * 0.5 }, { id: 'hale', text: 'だれもLPを失わない', ok: (_g, t) => !n(t, 'lp') }, { id: 'hunter', text: '敵の群れを4つたおす', ok: (_g, t) => t.wins >= 4 },
  { id: 'quiet', text: '戦いを2回までにおさえる', ok: (_g, t) => t.wins <= 2 }, { id: 'cross', text: '難所を1つ越える', ok: (_g, t) => n(t, 'cross') >= 1 || n(t, 'freeze') >= 1 }, { id: 'great', text: '大成功を3回出す', ok: (_g, t) => n(t, 'great') >= 3 }, { id: 'feat', text: '自由な行いを2回成功させる', ok: (_g, t) => n(t, 'feat') >= 2 }, { id: 'level', text: 'タレントを3つ得る', ok: (_g, t) => t.lv >= 3 },
];
export const MEDAL: Record<string, Medal> = Object.fromEntries(MEDALS.map((m) => [m.id, m]));
/** 物語の1話と、冒険地には、いつも同じ3つがつく */
export const medalKey = (t: Tale): string | null => (t.site ? `site:${t.site}` : t.main || t.echo ? t.id : null);
export function medalsOf(t: Tale): Medal[] { const k = medalKey(t); if (!k) return []; const pool = MEDALS.filter((m) => !m.fit || m.fit(t)); const out: Medal[] = []; for (let i = 0; out.length < 3 && i < 40; i++) { const m = hashPick(pool, `${k}#${i}`); if (!out.includes(m) && !(m.id === 'quiet' && out.some((x) => x.id === 'hunter')) && !(m.id === 'hunter' && out.some((x) => x.id === 'quiet'))) out.push(m); } return out; }
/** 果たした目標を書きとめ、はじめてのものを返す */
export function awardMedals(g: Game, t: Trip): { all: Medal[]; fresh: Medal[] } { const k = medalKey(t.tale); if (!k) return { all: [], fresh: [] }; const had = g.medals[k] ?? []; const all = medalsOf(t.tale).filter((m) => m.ok(g, t)); const fresh = all.filter((m) => !had.includes(m.id)); if (fresh.length) g.medals[k] = [...had, ...fresh.map((m) => m.id)]; g.gold += fresh.length * (40 + t.tale.rank * 15); return { all, fresh }; }
export const medalCount = (g: Game) => Object.values(g.medals).reduce((s, x) => s + x.length, 0);

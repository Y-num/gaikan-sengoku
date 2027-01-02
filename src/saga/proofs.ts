/** 旅の証。無事に帰ると1つを身に刻み、ずっと残る。タレントとは別の小さな力で、できることを広げる。戦いの傷は増やさない */
import type { Game, Gift, Trip } from './types';
import { sheetOf } from './grow';
import { clamp, shuffle } from './rng';

/** 1人が刻める数 */
export const PROOF_MAX = 3;
/** 旅でしたこと。百層では、潜行のはじめからの数 */
export interface Deeds { n: (k: string) => number; wins: number; lv: number; early: boolean; hale: boolean; wide: boolean }
interface Proof { id: string; name: string; why: string; mods: Gift['mods']; ok?: (d: Deeds) => boolean }
const p = (id: string, name: string, why: string, mod: string, n: number, ok?: Proof['ok']): Proof => ({ id: `pf:${id}`, name: `${name}の証`, why, mods: [{ id: mod, n }], ...(ok ? { ok } : {}) });
/** ok のあるものは、旅でそれをしたときにだけ並ぶ */
export const PROOFS: Proof[] = [
  p('ford', '川越え', '難所を越えた', 'k:swim', 1, (d) => d.n('cross') + d.n('freeze') > 0), p('lamp', '灯守り', '灯を2つともした', 'k:lore', 1, (d) => d.n('lamp') >= 2), p('map', '地図師', '盤の8割をめくった', 'k:eye', 1, (d) => d.wide), p('key', '鍵開け', '宝箱を3つ開けた', 'k:lock', 1, (d) => d.n('chest') >= 3),
  p('voice', '語り手', '敵を説きふせた', 'k:talk', 1, (d) => d.n('sway') > 0), p('hush', '忍び足', '戦いを1回までにおさえた', 'k:sneak', 1, (d) => d.wins <= 1), p('hand', '工夫', '自由な行いを成功させた', 'k:build', 1, (d) => d.n('feat') > 0), p('haste', '早駆け', '期限を半分残した', 'k:trap', 1, (d) => d.early),
  p('whole', '無傷', 'だれもLPを失わなかった', 'clear', 20, (d) => d.hale), p('hunt', '狩人', '敵の群れを4つたおした', 'spark', 4, (d) => d.wins >= 4), p('rite', '術士', '盤の魔法を2回決めた', 'heal', 15, (d) => d.n('cast') >= 2), p('luck', '幸運', '大成功を2回出した', 'luck', 9, (d) => d.n('great') >= 2), p('study', '学び', 'タレントを3つ得た', 'learn', 12, (d) => d.lv >= 3),
  p('peak', '山歩き', '', 'k:climb', 1), p('camp', '野営', '', 'k:aid', 1), p('road', '旅人', '', 'hp', 14), p('coin', '行商', '', 'gold', 12),
];
const PROOF: Record<string, Proof> = Object.fromEntries(PROOFS.map((x) => [x.id, x]));
export const isProof = (x: Gift) => Object.hasOwn(PROOF, x.id); export const proofWhy = (id: string) => PROOF[id]?.why ?? '';
const giftOf = (x: Proof): Gift => ({ id: x.id, name: x.name, rar: 0, mods: x.mods.map((m) => ({ ...m })) });
/** セーブから読んだ候補。中身は、いまの表から引き直す */
export const readProofs = (v: unknown): Gift[] => (Array.isArray(v) ? v : []).flatMap((x) => (typeof x === 'object' && x !== null && typeof x.id === 'string' && Object.hasOwn(PROOF, x.id) ? [giftOf(PROOF[x.id]!)] : []));
export const tripDeeds = (g: Game, t: Trip): Deeds => ({ n: (k) => (k === 'sway' ? t.swayed ?? 0 : t.did?.[k] ?? 0), wins: t.wins, lv: t.lv, early: t.turn <= t.tale.turns * 0.5, hale: g.party.every((id) => g.members[id]!.lp >= sheetOf(g.members[id]!).maxLp), wide: t.cells.filter((c) => c.seen).length >= t.cells.length * 0.8 });
/** 3つの候補。旅でしたことが先に並び、足りない分は、いつでも得られるもので埋める */
export function offerProofs(g: Game, d: Deeds): Gift[] { const open = PROOFS.filter((x) => (!x.ok || x.ok(d)) && g.party.some((id) => canTake(g, id, x.id))); return [...shuffle(open.filter((x) => x.ok)), ...shuffle(open.filter((x) => !x.ok))].slice(0, 3).map(giftOf); }
export const canTake = (g: Game, who: string, id: string) => !!g.members[who] && !g.members[who]!.gifts.some((x) => x.id === id);
/** 1つを刻む。いっぱいなら、off 番目のものと入れかわる。i が null なら、何も刻まない */
export function carve(g: Game, i: number | null, who = '', off = 0): boolean {
  const r = g.reward; if (!r) return false; const c = i === null ? null : r.keep[i]; if (i !== null && (!c || !g.party.includes(who) || !canTake(g, who, c.id))) return false;
  if (c) { const m = g.members[who]!; if (m.gifts.length >= PROOF_MAX) m.gifts.splice(clamp(off, 0, m.gifts.length - 1), 1, c); else m.gifts.push(c); m.hp = sheetOf(m).max; r.keep = r.keep.filter((x) => x !== c && g.party.some((id) => canTake(g, id, x.id))); r.keepN = (r.keepN ?? 1) - 1; }
  if (!c || r.keepN! <= 0) r.keep = []; if (!r.keep.length && !r.queue.length) g.reward = null; return true;
}

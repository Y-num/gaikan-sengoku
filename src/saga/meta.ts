/** 主人公をまたいで残るもの。名声、実績、石碑、レリック、図鑑。物語のセーブとは別にしまう */
import type { Game, Mod } from './types';
import { FOES } from './foes';
import { HEROES } from './tales';
import { KATA } from './kata';
import { PERSON } from './people';
import { clamp } from './rng';

export interface Meta { v: 1; fame: number; total: number; stats: Record<string, number>; got: Record<string, number>; stele: Record<string, number>; foes: Record<string, number>; kata: string[]; relics: Record<string, number>; carry: string[]; trial: number }
export const blank = (): Meta => ({ v: 1, fame: 0, total: 0, stats: {}, got: {}, stele: {}, foes: {}, kata: [], relics: {}, carry: [], trial: 0 });

/* ───── 実績 ───── */
export interface Honor { id: string; name: string; group: '戦い' | '旅' | '百層' | '物語'; stat: string; text: (n: number) => string; steps: number[]; fame: number[] }
const h = (group: Honor['group'], id: string, name: string, text: Honor['text'], steps: number[], fame: number[], stat = id): Honor => ({ id, name, group, stat, text, steps, fame });
export const HONORS: Honor[] = [
  h('戦い', 'wins', '歴戦', (n) => `戦いに${n}回勝つ`, [10, 50, 200, 600], [3, 6, 12, 25]), h('戦い', 'boss', 'ボスハンター', (n) => `名のある敵を${n}体たおす`, [3, 12, 40], [4, 10, 20]), h('戦い', 'elite', 'エリート狩り', (n) => `エリートの敵を${n}体たおす`, [1, 10, 40, 120], [3, 8, 15, 25]),
  h('戦い', 'crack', '大技くずし', (n) => `敵の大技を${n}回くずす`, [1, 15, 60], [3, 8, 16]), h('戦い', 'five', 'ファイブチェイン', (n) => `5つつないだ技を${n}回放つ`, [1, 20, 80], [3, 8, 16]), h('戦い', 'fine', '見事な勝ち', (n) => `星3つで${n}回勝つ`, [3, 25, 100], [4, 10, 20]),
  h('戦い', 'kata', 'コンボ研究家', (n) => `コンボを${n}種類見つける`, [3, 7, KATA.length], [5, 12, 25]), h('戦い', 'arts', 'ひらめき', (n) => `技を${n}回ひらめく`, [3, 15, 40], [4, 8, 16]), h('戦い', 'known', '敵を知る', (n) => `${n}種類の敵をたおす`, [8, 18, 30], [4, 10, 20]),
  h('旅', 'great', '大成功', (n) => `冒険で大成功を${n}回出す`, [5, 40, 150], [3, 7, 14]), h('旅', 'cross', '道なき道', (n) => `難所を${n}回越える`, [3, 20, 80], [3, 7, 14]), h('旅', 'part', '手分け上手', (n) => `隊を${n}回分ける`, [1, 15, 50], [3, 7, 14]), h('旅', 'chest', '宝さがし', (n) => `宝箱を${n}個開ける`, [10, 60, 200], [3, 7, 14]),
  h('旅', 'sway', '人気者', (n) => `敵を${n}回、仲間に引き入れる`, [1, 8, 25], [4, 10, 20]), h('旅', 'rally', '挟みうち', (n) => `別の隊が${n}回、戦いに駆けつける`, [1, 10, 30], [3, 7, 14]), h('旅', 'toss', 'そら耳', (n) => `物音で敵の気を${n}回そらす`, [1, 15, 50], [3, 7, 14]),
  h('旅', 'guard', 'とっさの機転', (n) => `働いた罠を${n}回切り抜ける`, [3, 20, 70], [3, 7, 14]), h('旅', 'feats', '何でもやる', (n) => `自由な行いを${n}種類果たす`, [5, 20, 50], [4, 12, 25]), h('旅', 'skills', '手に職', (n) => `スキルを${n}回身につける`, [3, 20, 60], [3, 8, 16]), h('旅', 'legend', '伝説の鑑定', (n) => `伝説の品を${n}つ手に入れる`, [1, 5, 20], [5, 12, 24]), h('旅', 'crew', '大所帯', (n) => `仲間を${n}人にする`, [5, 8, 12], [4, 8, 14]),
  h('百層', 'deep', '深みへ', (n) => `第${n}層を踏破する`, [5, 10, 25, 50, 75, 100], [4, 8, 14, 22, 30, 60]), h('百層', 'dive', '帰らずの隊', (n) => `一度に${n}層つづけて下りる`, [2, 4, 7, 10], [4, 10, 20, 40]), h('百層', 'floors', '穴に住む', (n) => `層をのべ${n}回踏破する`, [10, 50, 150], [4, 10, 20]), h('百層', 'trial', '試練', (n) => `試練${n}段の主をたおす`, [1, 3, 6, 10], [8, 16, 30, 60]),
  h('物語', 'tales', '旅人', (n) => `冒険を${n}回果たす`, [5, 25, 80], [3, 8, 16]), h('物語', 'relics', 'レリックあつめ', (n) => `レリックを${n}つ集める`, [1, 5, 10, 15], [4, 10, 16, 30]), h('物語', 'stars', '語りつがれる旅', (n) => `物語の星を${n}集める`, [10, 25, 45], [6, 15, 40]), h('物語', 'ends', '三つの結び', (n) => `${n}人の物語を結ぶ`, [1, 2, 3], [10, 20, 40]),
];
const steps = (m: Meta, x: Honor) => x.steps.filter((n) => (m.stats[x.stat] ?? 0) >= n).length;
export const honorsDone = (m: Meta) => HONORS.reduce((s, x) => s + (m.got[x.id] ?? 0), 0); export const HONOR_ALL = HONORS.reduce((s, x) => s + x.steps.length, 0);
export function earn(m: Meta, n: number) { m.fame += n; m.total += n; }
/** 新しく届いた実績を認めて、名声を渡す */
export function settleHonors(m: Meta): { name: string; text: string; fame: number }[] {
  const out: { name: string; text: string; fame: number }[] = []; m.stats.kata = m.kata.length; m.stats.known = Object.keys(m.foes).length; m.stats.relics = Object.keys(m.relics).length; m.stats.stars = Object.values(m.relics).reduce((s, n) => s + n, 0);
  for (const x of HONORS) { const was = m.got[x.id] ?? 0; const now = steps(m, x); for (let i = was; i < now; i++) { const fame = x.fame[i]!; earn(m, fame); out.push({ name: `${x.name}${x.steps.length > 1 ? ` ${['Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ', 'Ⅴ', 'Ⅵ'][i]}` : ''}`, text: x.text(x.steps[i]!), fame }); } if (now > was) m.got[x.id] = now; } return out;
}
export const count = (m: Meta, k: string, n = 1) => { m.stats[k] = (m.stats[k] ?? 0) + n; };
export const peak = (m: Meta, k: string, n: number) => { m.stats[k] = Math.max(m.stats[k] ?? 0, n); };

/* ───── 石碑 ───── */
/** 名声で刻む、ずっと続く力 */
export interface Stele { id: string; name: string; desc: (n: number) => string; mod: string; per: number; cost: number[] }
const FIVE = [5, 10, 18, 28, 40];
export const STELES: Stele[] = [
  { id: 'edge', name: '刃の石碑', desc: (n) => `与える傷+${n}%`, mod: 'dmg', per: 3, cost: FIVE }, { id: 'life', name: '命の石碑', desc: (n) => `最大HP+${n}%`, mod: 'hpp', per: 4, cost: FIVE }, { id: 'wall', name: '守りの石碑', desc: (n) => `受ける傷−${n}%`, mod: 'ward', per: 2, cost: FIVE },
  { id: 'star', name: '星の石碑', desc: (n) => `良い品の出やすさ+${n}%`, mod: 'luck', per: 6, cost: FIVE }, { id: 'coin', name: '富の石碑', desc: (n) => `戦いで得るお金+${n}%`, mod: 'gold', per: 12, cost: [4, 8, 14, 22, 32] }, { id: 'page', name: '学びの石碑', desc: (n) => `旅の経験+${n}%`, mod: 'learn', per: 8, cost: FIVE },
  { id: 'shelf', name: 'レリックの棚', desc: (n) => `旅に持てるレリックが${1 + n}つになる`, mod: 'p:shelf', per: 1, cost: [20, 45] }, { id: 'eye', name: '選びの石碑', desc: (n) => `タレントの引き直しが${1 + n}回になる`, mod: 'p:again', per: 1, cost: [15, 35] }, { id: 'hand', name: '四枚目の石碑', desc: () => '示されるタレントが4枚になる', mod: 'p:card', per: 1, cost: [50] },
  { id: 'breath', name: '息つぎの石碑', desc: (n) => `続けて下りるとき、もどるHP+${n}%`, mod: 'p:breath', per: 10, cost: [8, 16, 28] }, { id: 'rope', name: '命綱の石碑', desc: (n) => `倒れても、分け前の${50 + n}%を持ち帰れる`, mod: 'p:rope', per: 10, cost: [8, 16, 28] },
];
export const steleCost = (m: Meta, s: Stele): number | null => s.cost[m.stele[s.id] ?? 0] ?? null;
export function carveStele(m: Meta, id: string): boolean { const s = STELES.find((x) => x.id === id); const n = s && steleCost(m, s); if (!s || !n || m.fame < n) return false; m.fame -= n; m.stele[id] = (m.stele[id] ?? 0) + 1; return true; }

/* ───── レリック ───── */
/** 物語の1話ごとに1つ。星の数だけ育ち、持って旅に出ると隊の全員に効く */
export interface Relic { id: string; name: string; desc: string; mods: string }
const RELICS: Relic[] = [
  { id: 'n1', name: '灰狼の牙', desc: '大狼の口から落ちた、欠けた牙', mods: 'first=27' }, { id: 'n2', name: '船頭のオール', desc: '沼の底から戻った、古いオール', mods: 'k:swim=1 hp=24' }, { id: 'n3', name: '鋼鉄の騎士の鋲', desc: '盾から外れた、ただ1つの鋲', mods: 'ward=9' }, { id: 'n4', name: '焼け残りの判決文', desc: '名前のところだけが燃えている', mods: 'k:talk=1 s:man=24' }, { id: 'n5', name: '棺の釘', desc: '二度と使われない、長い釘', mods: 'lp=12 s:dead=21' },
  { id: 't1', name: '夜逃げのブーツ', desc: '片方だけ残っていた', mods: 'spd=6 dodge=5' }, { id: 't2', name: '隠れ家のベル', desc: '鳴らない。鳴らないことが合図だった', mods: 'k:sneak=1 regen=3' }, { id: 't3', name: '黒い羽', desc: '持ち主は、まだ飛んでいる', mods: 'crit=12' }, { id: 't4', name: '破れた借用書', desc: '額のところに穴があいている', mods: 'gold=45 luck=12' }, { id: 't5', name: '夜会の羽扇', desc: '開くと、まだ粉がこぼれる', mods: 'dodge=6 clear=36' },
  { id: 'm1', name: '散った頁の束', desc: '順番は、読む者が決めていい', mods: 'learn=30' }, { id: 'm2', name: '石の答え', desc: '問いのほうは、もう誰も覚えていない', mods: 'k:lore=1 vit=6' }, { id: 'm3', name: '骨の歯車', desc: 'かみ合う相手を、今もさがしている', mods: 'link=18' }, { id: 'm4', name: '聖女の蝋燭', desc: '火をつけると、嘘の匂いがする', mods: 'spell=18 heal=24' }, { id: 'm5', name: '止まった砂時計', desc: '落ちかけた1粒が、宙にある', mods: 'grit=1 lpmax=1' },
];
export const RELIC: Record<string, Relic> = Object.fromEntries(RELICS.map((r) => [r.id, r])); export const RELIC_IDS = RELICS.map((r) => r.id);
export const relicMods = (id: string, stars: number): Mod[] => (RELIC[id]?.mods ?? '').split(' ').filter(Boolean).map((s) => { const [k, n] = s.split('='); const v = Number(n); return { id: k!, n: k!.startsWith('k:') || v === 1 ? v : Math.max(1, Math.round((v * (1 + clamp(stars, 1, 3))) / 4)) }; });
export const tellerOf = (id: string) => { const hero = HEROES.find((x) => x.tales.some((t) => t.id === id)); const i = hero?.tales.findIndex((t) => t.id === id) ?? 0; return hero ? { hero: PERSON[hero.id]!.name, n: i + 1, title: hero.tales[i]!.title } : null; };
/** 物語を果たした。星が増えたぶんだけ名声になる */
export function keepRelic(m: Meta, id: string, stars: number): { fresh: boolean; up: number; fame: number } | null { if (!RELIC[id]) return null; const was = m.relics[id] ?? 0; const up = Math.max(0, stars - was); if (up) m.relics[id] = stars; const fame = up * 8; earn(m, fame); if (!was && m.carry.length < shelfOf(m)) m.carry.push(id); return { fresh: !was, up, fame }; }
export const shelfOf = (m: Meta) => 1 + (m.stele.shelf ?? 0);
export function toggleRelic(m: Meta, id: string): boolean { if (m.carry.includes(id)) { m.carry = m.carry.filter((x) => x !== id); return true; } if (!m.relics[id]) return false; if (m.carry.length >= shelfOf(m)) { if (shelfOf(m) > 1) return false; m.carry = []; } m.carry.push(id); return true; }

/* ───── 図鑑 ───── */
/** たおした数で、その敵への傷が増える */
export const LORE_AT = [10, 40, 120]; export const LORE_UP = [6, 12, 20];
export const loreOf = (n: number) => LORE_AT.filter((x) => n >= x).length;
/** 旅に持っていく力のすべて */
export function perksOf(m: Meta): Mod[] { return [...STELES.flatMap((s) => (m.stele[s.id] ? [{ id: s.mod, n: s.per * m.stele[s.id]! }] : [])), ...m.carry.flatMap((id) => relicMods(id, m.relics[id] ?? 1)), ...Object.entries(m.foes).flatMap(([id, n]) => (loreOf(n) ? [{ id: `v:${id}`, n: LORE_UP[loreOf(n) - 1]! }] : []))]; }
/** これまでのセーブの歩みを、実績に写す */
export function backfill(m: Meta, g: Game, won: string[]) { peak(m, 'deep', g.deep); peak(m, 'feats', g.feats.length); peak(m, 'tales', g.record.tales); peak(m, 'wins', g.record.wins); peak(m, 'arts', g.record.arts); peak(m, 'crew', Object.keys(g.members).length); peak(m, 'ends', won.length); const hero = HEROES.find((x) => x.id === g.hero); hero?.tales.slice(0, g.chapter).forEach((t) => { if (!m.relics[t.id]) keepRelic(m, t.id, 1); }); }

/* ───── しまう ───── */
export const META_KEY = 'gaikan.saga.meta';
const nums = (x: unknown, ok: (k: string) => boolean, top = 1e7): Record<string, number> => (typeof x === 'object' && x !== null && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).filter(([k, n]) => ok(k) && Number.isFinite(n) && (n as number) > 0).map(([k, n]) => [k, Math.min(top, Math.floor(n as number))])) : {});
export function readMeta(x: unknown): Meta { const b = blank(); if (typeof x !== 'object' || x === null) return b; const o = x as Partial<Meta>; const n = (v: unknown) => (Number.isFinite(v) ? Math.max(0, Math.floor(v as number)) : 0); const m: Meta = { ...b, fame: n(o.fame), total: n(o.total), stats: nums(o.stats, (k) => k.length < 20), got: nums(o.got, (k) => HONORS.some((q) => q.id === k), 9), stele: nums(o.stele, (k) => STELES.some((q) => q.id === k), 9), foes: nums(o.foes, (k) => Object.hasOwn(FOES, k)), kata: (Array.isArray(o.kata) ? o.kata : []).filter((k, i, a) => KATA.some((q) => q.id === k) && a.indexOf(k) === i), relics: nums(o.relics, (k) => Object.hasOwn(RELIC, k), 3), trial: clamp(n(o.trial), 0, 10) }; for (const s of STELES) if (m.stele[s.id]) m.stele[s.id] = Math.min(m.stele[s.id]!, s.cost.length); m.carry = (Array.isArray(o.carry) ? o.carry : []).filter((id, i, a) => !!m.relics[id] && a.indexOf(id) === i).slice(0, shelfOf(m)); return m; }
export function loadMeta(): Meta { try { return readMeta(JSON.parse(localStorage.getItem(META_KEY) ?? 'null')); } catch { return blank(); } }
export function saveMeta(m: Meta) { try { localStorage.setItem(META_KEY, JSON.stringify(m)); } catch { /* 保存できない環境でも遊べる */ } }

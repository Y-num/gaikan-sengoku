/** キャラメイク。育ち・気質・武器・技能から、仲間ひとりを組み立てる */
import type { Arms, Game, Kind, Look, Made, Stat } from './types';
import { ALL_KINDS, ARMS, KINDS } from './kinds';
import { enroll, type Person } from './people';
import { clamp, pick, shuffle } from './rng';

type Six = readonly [number, number, number, number, number, number];
const six = (a: Six): Record<Stat, number> => ({ str: a[0], skl: a[1], spd: a[2], mnd: a[3], mag: a[4], vit: a[5] });
export interface Origin { id: string; name: string; desc: string; hp: number; lp: number; base: Six; apt: Six; arms: Arms; skills: readonly Kind[] }
export const ORIGINS: Origin[] = [
  { id: 'soldier', name: '兵士', desc: 'くせがなく、何をさせても形になる', hp: 124, lp: 9, base: [13, 10, 10, 10, 8, 12], apt: [4, 3, 3, 3, 2, 4], arms: 'sword', skills: ['sword', 'tough', 'climb'] },
  { id: 'giant', name: '力自慢', desc: '体が大きく、たくさん殴って、たくさん食べる', hp: 152, lp: 10, base: [16, 7, 7, 8, 5, 15], apt: [5, 2, 2, 2, 1, 5], arms: 'heavy', skills: ['heavy', 'tough', 'climb'] },
  { id: 'shadow', name: '忍び', desc: '速くて器用。打たれ弱い', hp: 92, lp: 7, base: [9, 14, 15, 9, 7, 8], apt: [3, 5, 5, 2, 2, 2], arms: 'dagger', skills: ['sneak', 'trap', 'lock'] },
  { id: 'hunter', name: '狩人', desc: '弓と獣のあつかいに慣れている', hp: 104, lp: 8, base: [10, 14, 12, 12, 7, 10], apt: [3, 5, 4, 4, 1, 3], arms: 'bow', skills: ['bow', 'lore', 'eye'] },
  { id: 'mage', name: '術師', desc: '五行の術をあやつる。体は弱い', hp: 82, lp: 6, base: [6, 9, 8, 13, 15, 7], apt: [1, 2, 2, 4, 5, 2], arms: 'dagger', skills: ['fire', 'water', 'lore'] },
  { id: 'healer', name: '薬師', desc: '傷をなおし、話をまとめる', hp: 98, lp: 8, base: [7, 10, 9, 15, 13, 9], apt: [2, 3, 2, 5, 4, 3], arms: 'bow', skills: ['aid', 'water', 'talk'] },
  { id: 'monk', name: '拳士', desc: '武器がいらず、身も軽い', hp: 128, lp: 9, base: [14, 10, 14, 10, 6, 11], apt: [5, 2, 4, 3, 1, 3], arms: 'fist', skills: ['fist', 'swift', 'focus'] },
  { id: 'trader', name: '商人', desc: '目が利き、口がうまい。戦いは人なみ', hp: 100, lp: 8, base: [9, 12, 10, 15, 9, 9], apt: [2, 4, 3, 5, 3, 2], arms: 'spear', skills: ['talk', 'eye', 'lock'] },
  { id: 'carpenter', name: '大工', desc: '橋も舟も、木があれば何とかする', hp: 126, lp: 9, base: [13, 13, 8, 9, 6, 13], apt: [4, 5, 2, 2, 1, 4], arms: 'heavy', skills: ['build', 'heavy', 'climb'] },
];
export interface Nature { id: string; name: string; stat: Stat; say: Person['say'] }
export const NATURES: Nature[] = [
  { id: 'brave', name: '豪胆', stat: 'str', say: { join: 'おう、力なら貸すぜ。', fight: 'まとめてかかってこい！', win: 'ははっ、いい汗かいた！' } },
  { id: 'deft', name: '器用', stat: 'skl', say: { join: '細かい仕事なら、まかせて。', fight: '急所は見えてる。', win: 'ほら、きれいに片づいた。' } },
  { id: 'light', name: '身軽', stat: 'spd', say: { join: '荷物は少ないほうがいいよね。', fight: '追いつけるなら、どうぞ。', win: 'もう終わり？' } },
  { id: 'calm', name: '冷静', stat: 'mnd', say: { join: 'よろしくお願いします。', fight: '落ち着いて。順番に崩しましょう。', win: '全員、無事ですね。' } },
  { id: 'dream', name: '夢見がち', stat: 'mag', say: { join: 'きのう、この出会いを夢で見たんだ。', fight: '星が、いまだって言ってる。', win: 'きっと、いい歌になるよ。' } },
  { id: 'firm', name: 'がまん強い', stat: 'vit', say: { join: '……ついていく。どこまでも。', fight: '下がっていろ。', win: '……まだ立てる。' } },
];
export const WEARS: [string, string][] = [['coat', '旅の外套'], ['plate', '甲冑'], ['shinobi', '忍び装束'], ['robe', '長衣'], ['gown', '裾広がり'], ['fur', '毛皮']];
export const MASKS: [string, string][] = [['wolf', '狼'], ['fox', '狐'], ['cat', '猫'], ['oni', '鬼'], ['bird', '鳥'], ['human', '人'], ['skull', '骸'], ['iron', '鉄']];
export const HAIRS: [string, string][] = [['short', '短い髪'], ['long', '長い髪'], ['tail', '結い髪'], ['wild', '逆立て'], ['hood', '頭巾'], ['kasa', '笠'], ['horned', '角兜'], ['witch', '三角帽']];
/** 衣の色 / 髪とかぶり物の色 / 面と飾りの色 */
export const TINTS = ['#2c4a74', '#8e2d35', '#3d7a5c', '#6a4b94', '#c0762f', '#3a3c4a', '#b8ac94', '#2f8a94'];
export const DYES = ['#26252f', '#e6ebf2', '#8c5a34', '#e8b84a', '#c93b3f', '#4d7fb0', '#7b57a8', '#4f8a5a'];
export const PAINTS = ['#f4f0e6', '#d9a94a', '#33353f', '#c9483a', '#8fb4c8', '#a9c08a'];
const START: Record<Arms, string> = { sword: 'longsword', spear: 'ashspear', heavy: 'mallet', dagger: 'knife', bow: 'shortbow', fist: 'wraps' };
const NAMES = ['アサギ', 'カエデ', 'ロウ', 'ミツバ', 'グレン', 'ユズリハ', 'ハク', 'イスズ', 'ドルカ', 'セツ', 'リンドウ', 'ヴェル', 'トキワ', 'オボロ', 'サザンカ', 'ジン', 'エルダ', 'ナギ', 'ホムラ', 'ツヅリ'];
export const MADE_MAX = 8; export const SKILLS = 3;

const of = <T extends { id: string }>(list: T[], id: string) => list.find((x) => x.id === id) ?? list[0]!;
export const originOf = (id: string) => of(ORIGINS, id); export const natureOf = (id: string) => of(NATURES, id);
/** 自作の仲間を、ほかの人物と同じ形にする */
export function personOf(m: Made): Person {
  const o = originOf(m.origin); const n = natureOf(m.nature); const base = six(o.base); const apt = six(o.apt); base[n.stat] += 2; apt[n.stat] = Math.min(5, apt[n.stat] + 1); const board: Person['board'] = Array(7).fill(null);
  // 武器の札は一番のびる穴へ。残りは、合う穴から順に
  const slots = (['str', 'skl', 'spd', 'mnd', 'mag', 'vit'] as Stat[]); const put = (k: Kind) => { const want = slots.indexOf(KINDS[k].stat) + 1; const free = [want, 4, 1, 6, 2, 3, 5].find((i) => !board[i]); if (free) board[free] = { kind: k, lv: 1 }; };
  board[0] = { kind: m.look.arms, lv: 1 }; m.skills.slice(0, SKILLS).forEach(put);
  return { id: m.id, name: m.name, epithet: m.epithet || o.name, bio: `${n.name}な${o.name}。${o.desc}。`, hp: o.hp, lp: o.lp, base, apt, arms: [START[m.look.arms]], board, aliases: [m.name], say: n.say };
}
export const register = (g: Pick<Game, 'made'>) => enroll(g.made, personOf);
export function randomMade(): Made { const o = pick(ORIGINS); return { id: 'my:0', name: pick(NAMES), epithet: '', origin: o.id, nature: pick(NATURES).id, skills: [...o.skills], look: { wear: pick(WEARS)[0], mask: pick(MASKS)[0], hair: pick(HAIRS)[0], arms: o.arms, c1: Math.floor(Math.random() * TINTS.length), c2: Math.floor(Math.random() * DYES.length), c3: Math.floor(Math.random() * PAINTS.length) } }; }
export const randomName = (not: string) => shuffle(NAMES).find((n) => n !== not)!;
/** 2人目からは支度金がいる */
export const madeCost = (g: Game) => g.made.length * 120;
/** 保存された形を確かめる */
export function readMade(x: unknown): Made | null {
  if (typeof x !== 'object' || x === null) return null; const m = x as Record<string, unknown>; const l = (typeof m.look === 'object' && m.look !== null ? m.look : {}) as Record<string, unknown>; if (typeof m.id !== 'string' || !/^my:\d+$/.test(m.id) || typeof m.name !== 'string' || !m.name.trim()) return null;
  const has = (list: [string, string][], v: unknown) => (list.some(([k]) => k === v) ? (v as string) : list[0]![0]); const n = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) ? clamp(Math.floor(v), 0, max - 1) : 0); const skills = (Array.isArray(m.skills) ? m.skills : []).filter((k, i, a): k is Kind => (ALL_KINDS as unknown[]).includes(k) && a.indexOf(k) === i).slice(0, SKILLS);
  const look: Look = { wear: has(WEARS, l.wear), mask: has(MASKS, l.mask), hair: has(HAIRS, l.hair), arms: (ARMS as unknown[]).includes(l.arms) ? (l.arms as Arms) : 'sword', c1: n(l.c1, TINTS.length), c2: n(l.c2, DYES.length), c3: n(l.c3, PAINTS.length) };
  return { id: m.id, name: m.name.trim().slice(0, 8), epithet: typeof m.epithet === 'string' ? m.epithet.trim().slice(0, 12) : '', look, origin: originOf(String(m.origin)).id, nature: natureOf(String(m.nature)).id, skills };
}

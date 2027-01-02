/** キャラメイク。育ち・気質・武器・スキルから、仲間ひとりを組み立てる */
import type { Arms, Game, Kind, Look, Made, Stat } from './types';
import { ALL_KINDS, ARMS, ELEMS, KINDS } from './kinds';
import { towerOf } from './spire';
import { PERSON, enroll, type Person } from './people';
import { FOES } from './foes';
import { KIN } from './parley';
import { newMember } from './grow';
import { clamp, pick, rnd, shuffle } from './rng';

type Six = readonly [number, number, number, number, number, number];
const six = (a: Six): Record<Stat, number> => ({ str: a[0], skl: a[1], spd: a[2], mnd: a[3], mag: a[4], vit: a[5] });
export interface Origin { id: string; name: string; desc: string; hp: number; lp: number; base: Six; apt: Six; arms: Arms; skills: readonly Kind[] }
export const ORIGINS: Origin[] = [
  { id: 'soldier', name: '兵士', desc: 'くせがなく、何をさせても形になる', hp: 124, lp: 9, base: [13, 10, 10, 10, 8, 12], apt: [4, 3, 3, 3, 2, 4], arms: 'sword', skills: ['sword', 'tough', 'climb'] },
  { id: 'giant', name: '力自慢', desc: '体が大きく、たくさん殴って、たくさん食べる', hp: 152, lp: 10, base: [16, 7, 7, 8, 5, 15], apt: [5, 2, 2, 2, 1, 5], arms: 'heavy', skills: ['heavy', 'tough', 'climb'] },
  { id: 'shadow', name: '盗賊', desc: '速くて器用。打たれ弱い', hp: 92, lp: 7, base: [9, 14, 15, 9, 7, 8], apt: [3, 5, 5, 2, 2, 2], arms: 'dagger', skills: ['sneak', 'trap', 'lock'] },
  { id: 'hunter', name: '狩人', desc: '弓と獣のあつかいに慣れている', hp: 104, lp: 8, base: [10, 14, 12, 12, 7, 10], apt: [3, 5, 4, 4, 1, 3], arms: 'bow', skills: ['bow', 'lore', 'eye'] },
  { id: 'mage', name: '魔術師', desc: '属性の魔法をあやつり、魔術師塔に籍がある。体は弱い', hp: 82, lp: 6, base: [6, 9, 8, 13, 15, 7], apt: [1, 2, 2, 4, 5, 2], arms: 'dagger', skills: ['fire', 'water', 'lore'] },
  { id: 'healer', name: '僧侶', desc: '傷をなおし、話をまとめる', hp: 98, lp: 8, base: [7, 10, 9, 15, 13, 9], apt: [2, 3, 2, 5, 4, 3], arms: 'bow', skills: ['aid', 'water', 'talk'] },
  { id: 'monk', name: '武闘家', desc: '武器がいらず、身も軽い', hp: 128, lp: 9, base: [14, 10, 14, 10, 6, 11], apt: [5, 2, 4, 3, 1, 3], arms: 'fist', skills: ['fist', 'swift', 'focus'] },
  { id: 'trader', name: '商人', desc: '目が利き、口がうまい。戦いは人なみ', hp: 100, lp: 8, base: [9, 12, 10, 15, 9, 9], apt: [2, 4, 3, 5, 3, 2], arms: 'spear', skills: ['talk', 'eye', 'lock'] },
  { id: 'carpenter', name: '職人', desc: '橋も舟も、木があれば何とかする', hp: 126, lp: 9, base: [13, 13, 8, 9, 6, 13], apt: [4, 5, 2, 2, 1, 4], arms: 'heavy', skills: ['build', 'heavy', 'climb'] },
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
export const WEARS: [string, string][] = [['coat', '旅のコート'], ['plate', 'プレートメイル'], ['shinobi', '盗賊の服'], ['robe', 'ローブ'], ['gown', 'ドレス'], ['fur', '毛皮']];
export const MASKS: [string, string][] = [['visor', '冒険者の兜'], ['iron', '騎士の兜'], ['wolf', '狼の兜'], ['fox', 'キツネの兜'], ['cat', '猫の兜'], ['bird', '鳥の兜'], ['oni', '角の兜'], ['skull', '白い兜']];
export const HAIRS: [string, string][] = [['short', '短い髪'], ['long', '長い髪'], ['tail', 'ポニーテール'], ['wild', '逆立て'], ['hood', 'フード'], ['kasa', 'つば広帽子'], ['horned', '角つき兜'], ['witch', 'とんがり帽子']];
/** 衣の色 / 髪とかぶり物の色 / 面と飾りの色 */
export const TINTS = ['#2c4a74', '#8e2d35', '#3d7a5c', '#6a4b94', '#c0762f', '#3a3c4a', '#b8ac94', '#2f8a94'];
export const DYES = ['#26252f', '#e6ebf2', '#8c5a34', '#e8b84a', '#c93b3f', '#4d7fb0', '#7b57a8', '#4f8a5a'];
export const PAINTS = ['#f4f0e6', '#d9a94a', '#33353f', '#c9483a', '#8fb4c8', '#a9c08a'];
const START: Record<Arms, string> = { sword: 'longsword', spear: 'ashspear', heavy: 'mallet', dagger: 'knife', bow: 'shortbow', fist: 'wraps' };
const NAMES = ['アルト', 'カミラ', 'ロウ', 'ミント', 'グレン', 'ユリア', 'ハーク', 'イリス', 'ドルカ', 'セシル', 'リンデン', 'ヴェル', 'トリス', 'オーウェン', 'サーシャ', 'ジン', 'エルダ', 'ナディア', 'ホリー', 'テオ'];
/** いっしょに旅立てる人数 */
export const PARTY = 5; export const MADE_MAX = 12; export const SKILLS = 3;

const of = <T extends { id: string }>(list: T[], id: string) => list.find((x) => x.id === id) ?? list[0]!;
export const originOf = (id: string) => of(ORIGINS, id); export const natureOf = (id: string) => of(NATURES, id);
/** 言葉をもたない仲間のしぐさ */
const MUTE: Person['say'] = { join: '（しっぽの先が、ゆっくり動いた）', fight: '（低いうなり声）', win: '（満足そうに鼻を鳴らした）' }; const HUSH: Person['say'] = { join: '（風もないのに、あたりがあたたかい）', fight: '（空気がふるえた）', win: '（かすかなベルの音）' };
/** 自作の仲間を、ほかの人物と同じ形にする */
export function personOf(m: Made): Person {
  const was = m.foe ? KIN[m.foe] : undefined; const f = was ? FOES[m.foe!]! : null; const claw = !!f && f.sort !== 'man'; const o = was ?? originOf(m.origin); const n = natureOf(m.nature); const base = six(o.base); const apt = six(o.apt); base[n.stat] += 2; apt[n.stat] = Math.min(5, apt[n.stat] + 1); const board: Person['board'] = Array(7).fill(null);
  // 武器のパネルは一番のびる穴へ。残りは、合う穴から順に
  const slots = (['str', 'skl', 'spd', 'mnd', 'mag', 'vit'] as Stat[]); const put = (k: Kind) => { const want = slots.indexOf(KINDS[k].stat) + 1; const free = [want, 4, 1, 6, 2, 3, 5].find((i) => !board[i]); if (free) board[free] = { kind: k, lv: 1 }; };
  board[0] = { kind: m.look.arms, lv: 1 }; m.skills.slice(0, SKILLS).forEach(put);
  if (was) return { id: m.id, name: m.name, epithet: m.epithet || f!.name, bio: `${was.bio}。`, hp: was.hp, lp: was.lp, base, apt, arms: claw ? (f!.sort === 'beast' ? ['claws'] : []) : [START[m.look.arms]], board, aliases: [m.name], say: claw ? (f!.sort === 'beast' ? MUTE : HUSH) : n.say, ...(claw ? { claw } : {}) };
  return { id: m.id, name: m.name, epithet: m.epithet || originOf(m.origin).name, bio: `${n.name}な${originOf(m.origin).name}。${originOf(m.origin).desc}。`, hp: o.hp, lp: o.lp, base, apt, arms: [START[m.look.arms]], board, aliases: [m.name], say: n.say, ...(m.origin === 'mage' ? { seat: { id: towerOf(ELEMS.find((e) => m.skills.includes(e)) ?? 'fire').id, rank: 1 } } : {}) };
}
export const register = (g: Pick<Game, 'made'>) => enroll(g.made, personOf);
export function randomMade(): Made { const o = pick(ORIGINS); return { id: 'my:0', name: pick(NAMES), epithet: '', origin: o.id, nature: pick(NATURES).id, skills: [...o.skills], look: { wear: pick(WEARS)[0], mask: pick(MASKS)[0], hair: pick(HAIRS)[0], arms: o.arms, c1: Math.floor(rnd() * TINTS.length), c2: Math.floor(rnd() * DYES.length), c3: Math.floor(rnd() * PAINTS.length) } }; }
export const randomName = (not: string) => shuffle(NAMES).find((n) => n !== not)!;
/** 名簿に加える。隊に空きがあれば、そのまま同行する */
export function welcome(g: Game, x: Made): Made | null {
  /* 迷宮では、空きがあるときだけ。会っていない名簿の者の席は、ゆずってもらう */ if (g.run) { if (g.party.length >= PARTY) return null; if (g.made.length >= MADE_MAX) g.made = g.made.filter((m) => m !== g.made.find((q) => !g.members[q.id])); }
  if (g.made.length >= MADE_MAX) return null; const id = 1 + Math.max(0, ...g.made.map((q) => Number(q.id.slice(3)))); const m = readMade({ ...x, id: `my:${id}`, uid: x.uid ?? `${g.seed}.${id}.${Math.floor(Math.random() * 46656).toString(36)}` }); if (!m) return null;
  g.made.push(m); register(g); g.members[m.id] = newMember(g, m.id, Math.max(g.chapter, Math.min(6, Math.floor(g.deep / 16)))); if (g.party.length < PARTY) g.party.push(m.id); return m;
}
/** 旅先で出会った人を迎える。育ちの希望があれば、それに合う人が来る */
export function meetMade(g: Game, origin = ''): Made | null { const m = randomMade(); const o = ORIGINS.find((q) => q.id === origin); if (o) { m.origin = o.id; m.skills = [...o.skills]; m.look.arms = o.arms; } const taken = Object.keys(g.members).map((id) => PERSON[id]?.name); m.name = shuffle(NAMES).find((n) => !taken.includes(n)) ?? m.name; return welcome(g, m); }
const PETS = ['クロ', 'ハヤテ', 'シロガネ', 'ゴンタ', 'ユキ', 'ボタン', 'マル', 'カゲ', 'ムサシ', 'アラレ', 'ヨモギ', 'ダイフク', 'トラ', 'ササメ'];
/** 説きふせた敵を迎える。lift は、エリートの者の強さ */
export function meetFoe(g: Game, foe: string, lift = 0): Made | null {
  const k = KIN[foe]; if (!k) return null; const r = randomMade(); const taken = Object.keys(g.members).map((id) => PERSON[id]?.name); const f = FOES[foe]!; const pool = f.sort === 'man' ? NAMES : PETS; const name = shuffle(pool).find((n) => !taken.includes(n)) ?? `${pick(pool)}二世`;
  const m = welcome(g, { ...r, name, epithet: f.sort === 'man' ? `もと${f.name}` : f.name, skills: [...k.skills], look: { ...r.look, arms: k.arms }, foe }); if (m && lift) { const x = g.members[m.id]!; x.grown += 24 * lift; x.hp += 24 * lift; for (const p of x.board) if (p) p.lv = Math.min(5, p.lv + lift); } return m;
}
/** 言葉から、どんな育ちの人をさがしているかを読む */
const CALLS: [string, RegExp][] = [['shadow', /忍び|忍者|くノ一|盗賊|泥棒|密偵/], ['hunter', /狩人|猟師|弓/], ['mage', /術師|術使い|術者|魔法使い|魔術|魔女|魔導|陰陽|呪術/], ['healer', /薬師|医者|医師|僧侶|僧|巫女|癒し手|回復|手当て/], ['monk', /拳士|拳法|格闘|武闘|武道|力士/], ['trader', /商人|行商|口のうまい|目利き/], ['carpenter', /大工|職人|木こり|船頭|鍛冶/], ['giant', /力持ち|力自慢|大男|巨漢|怪力|力の強い|盾/], ['soldier', /剣士|兵士|兵|騎士|侍|武士|浪人|戦士|剣|槍/]];
export const callFor = (text: string) => CALLS.find(([, re]) => re.test(text))?.[0] ?? '';
/** 2人目からは支度金がいる */
export const madeCost = (g: Game) => g.made.filter((m) => !m.foe).length * 120;
/** 保存された形を確かめる */
export function readMade(x: unknown): Made | null {
  if (typeof x !== 'object' || x === null) return null; const m = x as Record<string, unknown>; const l = (typeof m.look === 'object' && m.look !== null ? m.look : {}) as Record<string, unknown>; if (typeof m.id !== 'string' || !/^my:\d+$/.test(m.id) || typeof m.name !== 'string' || !m.name.trim()) return null;
  const has = (list: [string, string][], v: unknown) => (list.some(([k]) => k === v) ? (v as string) : list[0]![0]); const n = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) ? clamp(Math.floor(v), 0, max - 1) : 0); const skills = (Array.isArray(m.skills) ? m.skills : []).filter((k, i, a): k is Kind => (ALL_KINDS as unknown[]).includes(k) && a.indexOf(k) === i).slice(0, SKILLS);
  const look: Look = { wear: has(WEARS, l.wear), mask: has(MASKS, l.mask), hair: has(HAIRS, l.hair), arms: (ARMS as unknown[]).includes(l.arms) ? (l.arms as Arms) : 'sword', c1: n(l.c1, TINTS.length), c2: n(l.c2, DYES.length), c3: n(l.c3, PAINTS.length) };
  return { id: m.id, name: m.name.trim().slice(0, 8), epithet: typeof m.epithet === 'string' ? m.epithet.trim().slice(0, 12) : '', look, origin: originOf(String(m.origin)).id, nature: natureOf(String(m.nature)).id, skills, ...(typeof m.foe === 'string' && Object.hasOwn(KIN, m.foe) ? { foe: m.foe } : {}), ...(typeof m.uid === 'string' && /^[\w.]{1,24}$/.test(m.uid) ? { uid: m.uid } : {}) };
}

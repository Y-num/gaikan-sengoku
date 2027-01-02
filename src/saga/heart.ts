/** 仲間との恋。話す、贈る、口説く、出かける、求婚する。ふたりの仲は、合体技と、隊の中のもめごとになって返ってくる */
import type { Game, Grade, Kind, Line } from './types';
import { ITEMS } from './goods';
import { sheetOf } from './grow';
import { refit } from './gear';
import { HEARTS, NATURAL, WILD_TALK, type Heart } from './hearts';
import { KINDS, STATS } from './kinds';
import { MADE, PERSON, nameOf } from './people';
import { KIN_ID, lifeOf } from './dark';
import { kinOf } from './kin';
import { KNOW_MAX, knows, practise } from './learn';
import { LOVER_AT, WED_AT, doneToday, edit, giftName, giftsFor, loves, ringCost, tieOf, use, warm, type Gift, type Said } from './life';
import { dropWare } from './towns';
import { check, type Check } from './trip';
import { hashPick, hashStr, pick } from './rng';

const won = (x: Grade) => x === 'great' || x === 'good';
/** 言葉をもたない仲間。話すことと、贈ることだけ */
export const wild = (id: string) => !!MADE[id]?.foe && !!PERSON[id]?.claw;
const LIKE: Heart['like'][] = ['food', 'cloth', 'salve', 'whet', 'ware'];
export const heartOf = (id: string): Omit<Heart, 'age'> & { age?: number } => HEARTS[id] ?? { ...(NATURAL[MADE[id]?.nature ?? ''] ?? NATURAL.calm!), like: hashPick(LIKE, `${MADE[id]?.uid ?? id}like`) };
export const ageText = (id: string): string => { const h = HEARTS[id]; return h ? h.old ?? `${h.age}歳` : ''; };
/** 恋の話ができる相手か。主人公自身と、獣や精霊はちがう */
export const courts = (g: Game, id: string) => id !== g.hero && !!g.members[id] && !wild(id);
export const closeText = (g: Game, id: string): string => { const t = tieOf(g, id); return t.st === 'wed' ? '伴侶' : t.st === 'lover' ? '恋人' : t.fear >= 60 ? '目を合わせない' : wild(id) ? (t.love >= 35 ? 'なついている' : '旅の仲間') : t.love >= LOVER_AT ? '夢中' : t.love >= 35 ? '気になる人' : t.love >= 12 ? '気のおけない仲' : '旅の仲間'; };
/** 恋仲の仲間 */
export const sweethearts = (g: Game): string[] => Object.keys(g.members).filter((id) => id !== g.hero && (tieOf(g, id).st === 'lover' || tieOf(g, id).st === 'wed'));

/* ───── できること ───── */
export type Move = 'talk' | 'gift' | 'woo' | 'date' | 'wed' | 'part';
export const MOVES: Record<Move, string> = { talk: '話す', gift: '贈る', woo: '口説く', date: 'ふたりで出かける', wed: '求婚する', part: '別れる' };
export function movesFor(g: Game, id: string): Move[] { if (id === g.hero || !g.members[id]) return []; if (wild(id)) return ['talk', 'gift']; const st = tieOf(g, id).st; return ['talk', 'gift', ...(!st ? (['woo'] as Move[]) : (['date'] as Move[])), ...(st === 'lover' ? (['wed'] as Move[]) : []), ...(st ? (['part'] as Move[]) : [])]; }
const likes = (id: string) => ({ like: heartOf(id).like }); export const giftsTo = (g: Game, id: string): Gift[] => giftsFor(g, likes(id)); export const adores = (id: string, x: Gift) => loves(likes(id), x);
/** いまできないときの理由 */
export function moveBar(g: Game, id: string, a: Move): string | null {
  const t = tieOf(g, id); if (!movesFor(g, id).includes(a)) return 'いまはできない'; if (a !== 'part' && doneToday(g, id, a)) return 'きょうはした'; if ((a === 'date' || a === 'wed') && (g.trip || g.dive)) return '街でできる';
  if (a === 'gift') return giftsTo(g, id).length ? null : '贈る物がない'; if (a === 'woo') return t.fear >= 60 ? 'おびえている' : t.love < 12 ? 'まだ照れくさい' : null; if (a === 'wed') return g.life?.mate ? 'もう伴侶がいる' : t.love < WED_AT ? '心がまだ遠い' : g.gold < ringCost(g) ? 'お金が足りない' : null; return null;
}
/** 口説くのは、主人公自身 */
export const moveCheck = (g: Game, id: string, a: Move): Check | null => (a === 'woo' ? check(g, 'talk', Math.max(0, Math.round(3.4 - tieOf(g, id).love / 24)), `${nameOf(id)}を口説く`, g.hero) : null);

/* ───── したこと ───── */
/** 場面がある結果。画面が会話として流す */
export interface Deed extends Said { scene?: { title: string; lines: Line[] } }
const say = (ok: boolean, ...lines: string[]): Deed => ({ ok, lines });
const play = (id: string, l: string[]): Line[] => l.map((s): Line => (s.startsWith('*') ? [null, s.slice(1)] : [id, s]));
const q = (s: string) => `「${s}」`;
function chat(g: Game, id: string): Deed {
  use(g, id, 'talk'); const t = tieOf(g, id); if (wild(id)) { warm(g, id, 6); return say(true, WILD_TALK.near[t.love >= 60 ? 2 : t.love >= 35 ? 1 : 0]!); } if (t.fear >= 60) { warm(g, id, 2); edit(g, id).fear = Math.max(0, t.fear - 10); return say(true, `${nameOf(id)}は、剣の柄から手を離さずに答えた。`, '「……何の用」'); }
  const near = heartOf(id).near[t.st ? 2 : t.love >= 35 ? 1 : 0]!; warm(g, id, 6); return say(true, q(near[(g.day + hashStr(id)) % near.length]!));
}
function give(g: Game, id: string, x?: Gift): Deed {
  const y = x ?? giftsTo(g, id)[0]; if (!y) return say(false, '贈る物を持っていない。'); use(g, id, 'gift'); if (y.t === 'item') g.bag[y.id] -= 1; else dropWare(g, y.id, 1); const hit = adores(id, y); warm(g, id, (hit ? 15 : 6) + (y.t === 'ware' ? 2 : 0)); const e = edit(g, id); e.fear = Math.max(0, e.fear - 12);
  return say(true, `${giftName(y)}を贈った。`, wild(id) ? (hit ? WILD_TALK.hot : WILD_TALK.gift) : hit ? q(heartOf(id).hot) : hashPick([`${nameOf(id)}は受け取って、荷のいちばん上にしまった。`, `${nameOf(id)}は、しばらくそれを手の中で回していた。`], `${id}${g.day}`));
}
function woo(g: Game, id: string, r: Grade): Deed {
  use(g, id, 'woo'); const h = heartOf(id); const t = edit(g, id); if (!won(r)) { warm(g, id, r === 'bomb' ? -8 : -1); return say(false, q(pick(h.no)), ...(r === 'bomb' ? ['ほかの仲間が、いっせいに荷物の整理をはじめた。'] : [])); }
  t.love = Math.min(100, t.love + (r === 'great' ? 20 : 13)); if (t.love < LOVER_AT) return say(true, q(pick(h.yes)));
  t.st = 'lover'; if (sweethearts(g).length >= 2) lifeOf(g).row ??= g.day + 2; return { ok: true, lines: [q(h.yes[0]!)], up: `${nameOf(id)}と恋人になった`, scene: { title: nameOf(id), lines: play(id, h.vow) } };
}
/** ふたりがいちばん得意なこと。教えあうと、相手の熟練度になる */
const bestOf = (g: Game, id: string, to: string): Kind | null => { const s = sheetOf(g.members[id]!).skills; return (Object.keys(s) as Kind[]).filter((k) => (s[k] ?? 0) > 0 && knows(g.members[to]!, k) < KNOW_MAX).sort((a, b) => s[b]! - s[a]!)[0] ?? null; };
export const TEACH = 10;
function date(g: Game, id: string): Deed {
  use(g, id, 'date'); warm(g, id, 10); const bits: string[] = []; for (const [from, to] of [[id, g.hero], [g.hero, id]] as const) { const k = bestOf(g, from, to); if (k) { practise(g.members[to]!, k, TEACH); bits.push(`${nameOf(to)}　${KINDS[k].name}の熟練度+${TEACH}`); } }
  const h = heartOf(id); return { ok: true, lines: [`${h.out[(g.day + hashStr(id)) % h.out.length]}。`, q(h.near[2][(g.day + 1) % h.near[2].length]!)], got: bits.join('\n') };
}
const renew = (g: Game) => { for (const m of Object.values(g.members)) refit(g, m); };
function wed(g: Game, id: string): Deed {
  const l = lifeOf(g); use(g, id, 'wed'); g.gold -= ringCost(g); const t = edit(g, id); t.st = 'wed'; t.love = 100; const s = sheetOf(g.members[id]!).stats; l.mate = { id, name: nameOf(id), stat: STATS.reduce((a, b) => (s[b] > s[a] ? b : a)) }; renew(g);
  for (const [o, x] of Object.entries(l.ties)) if (x.st === 'lover' && o !== id) x.love = Math.max(0, x.love - 30); if (sweethearts(g).length >= 2) l.row ??= g.day + 1; return { ok: true, lines: ['指輪は、もう外れなかった。'], up: `${nameOf(id)}と結婚した`, scene: { title: nameOf(id), lines: play(id, heartOf(id).ring) } };
}
/** 仲が終わる。伴侶の力も消える */
function end(g: Game, id: string, love: number) { const l = lifeOf(g); const t = edit(g, id); delete t.st; t.love = love; if (l.mate?.id === id) { delete l.mate; renew(g); } if (sweethearts(g).length < 2) delete l.row; }
function part(g: Game, id: string): Deed { use(g, id, 'part'); end(g, id, 10); return say(true, q(heartOf(id).bye)); }
export function doMove(g: Game, id: string, a: Move, r: Grade = 'good', x?: Gift): Deed { const no = moveBar(g, id, a); if (no) return say(false, no); return a === 'talk' ? chat(g, id) : a === 'gift' ? give(g, id, x) : a === 'woo' ? woo(g, id, r) : a === 'date' ? date(g, id) : a === 'wed' ? wed(g, id) : part(g, id); }
/** 隊を離れる、または結晶になる */
export function partWith(g: Game, id: string) { const l = g.life; if (!l) return; const was = l.mate?.id === id; delete l.ties[id]; if (was) delete l.mate; if (sweethearts(g).length < 2) delete l.row; if (was) renew(g); }

/* ───── もめごと ───── */
/** ほかのだれかと結ばれたのを知る。いちばん心の近い者の言葉を返す */
export function envy(g: Game, but: string): string | null {
  const l = sweethearts(g).filter((id) => id !== but).sort((a, b) => tieOf(g, b).love - tieOf(g, a).love); if (!l.length) return null; for (const id of l) warm(g, id, tieOf(g, id).st === 'wed' ? -25 : -12); return `${nameOf(l[0]!)}が聞いていた。「${heartOf(l[0]!).envy}」`;
}
/** 修羅場。恋仲の仲間がふたり以上いて、日がたつと起きる */
export const rowNow = (g: Game): [string, string] | null => { if (g.trip || g.dive || (g.life?.row ?? Infinity) > g.day) return null; const [a, b] = sweethearts(g).sort((x, y) => tieOf(g, y).love - tieOf(g, x).love); return a && b ? [a, b] : null; };
export const rowScene = (g: Game, [a, b]: [string, string]): Line[] => [[null, '宿の戸を開けると、ふたりが向かいあって座っていた。茶は3つあって、どれも冷めている。'], [a, heartOf(a).envy], [b, heartOf(b).envy], [null, `${nameOf(g.hero)}の分の椅子は、ちょうどまんなかに置いてある。`]];
export type Way = 'a' | 'b' | 'both' | 'flee'; export const rowWays = ([a, b]: [string, string]): [Way, string][] => [['a', `${nameOf(a)}をえらぶ`], ['b', `${nameOf(b)}をえらぶ`], ['both', 'どちらも大切だと言う'], ['flee', '窓から逃げる']];
export const rowCheck = (g: Game, w: Way): Check | null => (w === 'both' ? check(g, 'talk', 5, 'どちらも大切だと言う', g.hero) : w === 'flee' ? check(g, 'swift', 3, '窓から逃げる', g.hero) : null);
export const ROW_GAP = 8;
export function settleRow(g: Game, pair: [string, string], w: Way, r: Grade = 'good'): Deed {
  const l = lifeOf(g); const [a, b] = pair; if (w === 'a' || w === 'b') { const [yes, no] = w === 'a' ? [a, b] : [b, a]; end(g, no, 15); warm(g, yes, 15); if (sweethearts(g).length >= 2) l.row = g.day + ROW_GAP; return { ok: true, lines: [`${nameOf(no)}は立ち上がり、自分の茶だけを片づけた。「${heartOf(no).bye}」`, `${nameOf(yes)}は、何も言わずに椅子を1つ寄せた。`] }; }
  l.row = g.day + (w === 'both' ? ROW_GAP * 2 : 3); if (won(r)) { if (w === 'flee') return say(true, '窓の下には、ちょうど干し草があった。話は、数日だけ先に延びた。'); warm(g, a, 6); warm(g, b, 6); return say(true, 'ふたりは顔を見あわせ、同時にため息をついた。', `その日、${nameOf(a)}と${nameOf(b)}は、ふたりだけで飲みに行った。帰ってくると、仲がよくなっていた。`); }
  const hard = r === 'bomb' && w === 'both'; for (const id of pair) { if (hard) end(g, id, 5); else warm(g, id, w === 'flee' ? -18 : -25); } return { ok: false, bad: true, lines: [hard ? 'ふたりは、そろって席を立った。息は、ぴったり合っていた。' : w === 'flee' ? '窓枠に、ベルトが引っかかった。ふたりは、それを最後まで見ていた。' : '沈黙は、茶が冷めるより長く続いた。'] };
}

/* ───── 戦いと旅 ───── */
/** 恋仲のふたりか。主人公と、その相手 */
export const pairUp = (g: Game, a: string, b: string): 'lover' | 'wed' | null => { const o = a === g.hero ? b : b === g.hero ? a : null; const st = o && g.members[o] ? tieOf(g, o).st : undefined; return st === 'lover' || st === 'wed' ? st : null; };
/** 盤の上で想いを伝えた。名前のある仲間だけ、仲が深まる */
export function confide(g: Game, text: string, ok: boolean): string | null { const id = named(g, text); if (!id || !courts(g, id) || doneToday(g, id, 'woo')) return null; use(g, id, 'woo'); const t = edit(g, id); if (!ok) { warm(g, id, -1); return null; } t.love = Math.max(t.love, Math.min(t.st ? 100 : LOVER_AT - 1, t.love + 12)); return `${nameOf(id)}との仲が深まった`; }
const named = (g: Game, text: string) => g.party.find((id) => id !== g.hero && [PERSON[id]!.name, ...PERSON[id]!.aliases].some((a) => text.includes(a))) ?? null;

/* ───── 自由に書く ───── */
const RE: [RegExp, Move][] = [
  [/結婚|求婚|プロポーズ|指輪|夫婦にな|いっしょになろ|一緒になろ/, 'wed'], [/別れ(る|よう|たい|て)|終わりにし/, 'part'], [/デート|出かけ|でかけ|遊びに行|遊ぼ|散歩|買い物|食べに行|飲みに行|ふたりで|二人で|2人で/, 'date'],
  [/贈|おくり?物|プレゼント|あげ(る|よう)|差し入れ|渡す/, 'gift'], [/口説|くど(く|き)|好き(だ|です|よ|$)|愛して|大切|きれい|綺麗|かわいい|かっこいい|惚れ|付き合|恋人|告白|手をつな|抱きしめ|想い/, 'woo'], [/話|調子|元気|こんにちは|やあ|おはよう|おやすみ|ありがとう|きょう|今日|天気|さいきん|最近|聞かせ|どう|昔|なぜ|何/, 'talk'],
];
/** 書いた文から、仲間にしたいことを読む。読めなければ null。しない、と書いたものは読まない */
export function readHeart(g: Game, id: string, s: string): { a: Move; gift?: Gift } | null {
  const t = s.trim(); if (!t || /(ない|ません|やめ(る|よう|て))$/.test(t)) return null; const gift = giftsTo(g, id).find((y) => t.includes(giftName(y))); const a = RE.find(([re]) => re.test(t))?.[1]; if (!a) return gift ? { a: 'gift', gift } : null; if (a === 'gift') return gift ? { a, gift } : { a };
  /* もう恋仲なら、口説く言葉は、ふたりで過ごす合図になる */ const st = tieOf(g, id).st; return { a: a === 'woo' && st ? (moveBar(g, id, 'date') ? 'talk' : 'date') : a === 'date' && !st ? 'woo' : a };
}
/** 伴侶が、いま隊にいる仲間か、町の人か */
export const mateIs = (g: Game): 'pal' | 'kin' | null => { const m = g.life?.mate; return !m ? null : KIN_ID.test(m.id) ? (kinOf(g, m.id) ? 'kin' : null) : g.members[m.id] ? 'pal' : null; };
export const likeName = (id: string) => { const l = heartOf(id).like; return l === 'ware' ? '特産品' : ITEMS[l].name; };

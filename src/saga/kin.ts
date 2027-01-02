/** 町の人々。話せる3人、店と鍛冶場と酒場の主人を中心に、家ごとの顔ぶれを決める。世界の種ごとに、家族はちがう */
import type { Game, ItemId, Stat } from './types';
import { FOLKS, folkOf } from './folk';
import { KEEPERS } from './fair';
import { INNS } from './tavern';
import { STATS } from './kinds';
import { KIN_ID } from './dark';
import { TOWN } from './wares';
import { hashPick, hashStr } from './rng';

export type Trait = 'warm' | 'greedy' | 'wary' | 'bored' | 'prim' | 'chatty';
export const TRAIT: Record<Trait, { name: string }> = { warm: { name: '情が深い' }, greedy: { name: '計算高い' }, wary: { name: '用心深い' }, bored: { name: '退屈している' }, prim: { name: 'きまじめ' }, chatty: { name: 'おしゃべり' } };
/** 家の中での立場 */
export type Rel = 'head' | 'mate' | 'parent' | 'kid' | 'sib';
export const REL: Record<Rel, string> = { head: '家主', mate: '伴侶', parent: '親', kid: '子', sib: 'きょうだい' };
export type Post = 'shop' | 'forge' | 'inn';
export interface Kin { id: string; at: string; hh: number; name: string; role: string; age: number; rel: Rel; head?: true; trait: Trait; /** 喜ぶ物 */ like: ItemId | 'ware'; stat: Stat; hi: string; /** 夫婦の相手 */ mate?: string; /** 道や場所の話を聞ける人 */ folk?: string; /** 店や鍛冶場や酒場の主人 */ post?: Post }
export interface Home { hh: number; at: string; name: string; kin: Kin[] }

/** 20歳から大人。恋や結晶の話は、大人だけ */
export const ADULT = 20; export const adult = (k: Pick<Kin, 'age'>) => k.age >= ADULT;
/** 話せる3人のうち、まだ若い者 */
const YOUNG: Record<string, number> = { 'ferry:2': 9, 'mine:2': 11, 'reef:2': 10, 'cloud:2': 9, 'gate:2': 14, 'cathedral:2': 15, 'whale:2': 15, 'dusk:2': 13 };
const OLD = /老|年とった|隠居/; const ALONE = /僧|修道女|説教師|巡礼|司祭/;
const NAMES = 'アーロ アデル アモス アルマ イーサ イーダ イルゼ ヴァル ウィラ エイダ エッダ エミル エルナ エンゾ オーエン オスカ オデット カイ カスパ カミラ ギード クララ グレン ケイト コリン サイモン サラ ジェム ジル シモン スーザ ゼノ セシル ソフィ ダリア ダン ティモ テオ テレザ デリク トーマ ドリス ナタリ ニコ ニルダ ノーラ ハイン ハロルド ハンネ ビアンカ ヒューゴ ピエタ フィン フランカ ブルナ ベルタ ヘレナ ペトロニ ホルガ マーロ マティ マルタ ミルカ メイ モーリス ヤコブ ユリス ヨハン ラウラ ラルス リーゼ リヌス ルーファス ルネ レオナ レギン ロイド ローザ ロッテ ワルタ'.split(' ');
const ROLES = ['パン職人', '織り手', '石工', '桶屋', '写字生', '羊飼い', '楽師', '仕立て屋', '薬師', '荷運び', '染め物師', 'ろうそく売り', '屋根ふき', '粉ひき', '機織り', '時計直し', '煙突そうじ', '夜回り'];
const HI: Record<Trait, string[]> = { warm: ['おや、よく来たね。腹は減ってないかい', '足、疲れてるだろう。座っていきなよ'], greedy: ['で、いくらの話だい', '時間は売り物でね。まあ、あんたには少しまける'], wary: ['……何の用？　先に手を見せて', '知らない人とは、戸を半分だけ開けて話すことにしてる'], bored: ['ちょうどよかった。何か起こしに来たんでしょう', 'この街、きのうもきょうも同じなの'], prim: ['ご用件を、順にどうぞ', 'あいさつが先です。はい、こんにちは'], chatty: ['ねえ聞いた？　まだ何も言ってないけど', '立ち話でいい？　座ると日が暮れるから'] };
const KID_HI = ['その剣、本物？　さわっていい？', 'いま、かくれんぼの鬼。数えおわったけど、だれも見つからない', '大きくなったら竜になるんだ'];
const LIKES: Kin['like'][] = ['food', 'cloth', 'salve', 'whet', 'ware', 'ware'];

type Src = { name: string; role: string; hi: string; folk?: string; post?: Post; age?: number };
const bare = (s: string) => s.replace(/^(店主|支配人|修道女|茶僧|隊商頭|親方|大親方|鍛冶師|鍛冶僧|細工師|船大工|銛鍛冶)/, ''); const job = (s: string, d: string) => { const n = bare(s); const t = s.slice(0, s.length - n.length); return /僧|修道女/.test(t) ? t : t || d; };
/** 酒場の主人の呼び名から、名前だけを取り出す。名のない主人は「主人」 */
const host = (s: string): { name: string; role: string; age?: number } | null => { if (/双子|影のうすい/.test(s)) return null; const m = /^(.*?[のったい人僧衛兵主])?([ァ-ヴー]+)$/.exec(s); return m ? { name: m[2]!, role: '酒場の主人', ...(OLD.test(s) ? { age: 66 } : {}) } : null; };
const kept = new Map<string, Home[]>();
/** その街の家々 */
export function homesOf(g: Pick<Game, 'seed'>, at: string): Home[] { const key = `${g.seed}:${at}`; let l = kept.get(key); if (!l) { l = raise(g.seed, at); if (kept.size > 60) kept.clear(); kept.set(key, l); } return l; }
function raise(seed: string, at: string): Home[] {
  const [shop, forge] = KEEPERS[at]!; const folk = folkOf(at); const inn = host(INNS[at]!.host); const src: Src[] = [...folk.map((f): Src => ({ name: f.name, role: f.role, hi: f.hi, folk: f.id, ...(YOUNG[f.id] ? { age: YOUNG[f.id]! } : {}), ...(inn?.name === f.name ? { post: 'inn' as const } : {}) })), { name: bare(shop.name), role: job(shop.name, '店主'), hi: shop.hi, post: 'shop' }, { name: bare(forge.name), role: job(forge.name, '鍛冶師'), hi: forge.hi, post: 'forge' }, ...(inn && !folk.some((f) => f.name === inn.name) ? [{ ...inn, hi: INNS[at]!.hi, post: 'inn' as const }] : [])];
  const used = new Set(src.map((x) => x.name)); const n = (s: string) => hashStr(`${seed}/${at}/${s}/${hashStr(s + seed)}`) >>> 3; const p = (s: string) => (n(s) % 1000) / 1000; const call = (s: string) => { let i = n(`${s}name`) % NAMES.length; while (used.has(NAMES[i]!)) i = (i + 1) % NAMES.length; used.add(NAMES[i]!); return NAMES[i]!; };
  return src.map((x, hh): Home => {
    const kin: Kin[] = []; const add = (rel: Rel, age: number, o: Partial<Src> = {}): Kin => { const i = kin.length; const id = `${at}.${hh}.${i}`; const trait = hashPick(Object.keys(TRAIT) as Trait[], `${seed}${id}t`); const k: Kin = { id, at, hh, name: o.name ?? call(id), role: o.role ?? (age < ADULT ? '子ども' : age >= 62 ? '隠居' : hashPick(ROLES, `${seed}${id}r`)), age, rel, trait, like: hashPick(LIKES, `${seed}${id}l`), stat: hashPick(STATS, `${seed}${id}s`), hi: o.hi ?? hashPick(age < ADULT ? KID_HI : HI[trait], `${seed}${id}h`), ...(o.folk ? { folk: o.folk } : {}), ...(o.post ? { post: o.post } : {}) }; kin.push(k); return k; }; const wed = (a: Kin, b: Kin) => { a.mate = b.id; b.mate = a.id; };
    const r = (s: string) => p(`${hh}${s}`); const age = x.age ?? (OLD.test(x.role) ? 62 + (n(`${hh}a`) % 14) : 25 + (n(`${hh}a`) % 24)); const head = add('head', age, x); if (age >= ADULT) head.head = true;
    if (age < ADULT) { const a = add('parent', age + 23 + (n(`${hh}p`) % 9)); a.head = true; if (r('two') < 0.7) wed(a, add('parent', a.age + (n(`${hh}q`) % 7) - 3)); if (r('sib') < 0.4) add('sib', Math.max(4, age - 2 - (n(`${hh}s`) % 3))); }
    else if (ALONE.test(x.role)) { if (r('sib') < 0.3) add('sib', age + 3); }
    else if (age >= 60) { if (r('mate') < 0.5) wed(head, add('mate', age - (n(`${hh}m`) % 6))); const kid = add('kid', Math.max(ADULT + 2, age - 27 - (n(`${hh}k`) % 8))); if (r('in') < 0.55) wed(kid, add('kid', kid.age + (n(`${hh}n`) % 5) - 1, {})); }
    else { if (r('mate') < 0.68) { wed(head, add('mate', Math.max(ADULT + 2, age + (n(`${hh}m`) % 9) - 4))); } if (r('kid') < 0.5) add('kid', 5 + (n(`${hh}k`) % Math.max(1, Math.min(10, age - 24)))); if (r('sib') < 0.25) add('sib', Math.max(ADULT + 1, age - 3)); else if (r('par') < 0.25) add('parent', age + 26); }
    return { hh, at, name: `${head.name}の家`, kin };
  });
}
/** 空き家。どの街にも1軒ある */
export const EMPTY_HH = 9;
export const KIN = (id: string) => { const m = KIN_ID.exec(id); return m && TOWN[m[1]!] ? { at: m[1]!, hh: Number(m[2]), i: Number(m[3]) } : null; };
export const townOfKin = (id: string) => KIN(id)?.at ?? 'fort';
export const kinOf = (g: Pick<Game, 'seed'>, id: string): Kin | null => { const k = KIN(id); return k ? homesOf(g, k.at)[k.hh]?.kin[k.i] ?? null : null; };
export const folkKin = (g: Pick<Game, 'seed'>, folk: string): Kin | null => { const f = FOLKS[folk]; return f ? homesOf(g, f.at).flatMap((h) => h.kin).find((k) => k.folk === folk) ?? null : null; };
export const homeOfKin = (g: Pick<Game, 'seed'>, k: Kin): Home => homesOf(g, k.at)[k.hh]!;
/** 家主から見た立場。若い者の家では、親から見た呼び方にしない */
export const relText = (h: Home, k: Kin): string => (k.rel === 'head' ? (k.head ? '家主' : k.role) : k.rel === 'kid' && k.mate && h.kin.findIndex((x) => x === k) > h.kin.findIndex((x) => x.rel === 'kid') ? '子の伴侶' : REL[k.rel]);

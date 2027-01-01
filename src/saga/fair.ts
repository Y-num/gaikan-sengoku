/** 街の一日。日ごとに変わる時刻と催し、店と鍛冶場の主人 */
import { hashStr } from './rng';
import type { Game } from './types';

type Day = Pick<Game, 'seed' | 'day' | 'at'>;
export type Hour = 'morn' | 'noon' | 'dusk' | 'night';
export const HOUR: Record<Hour, string> = { morn: '朝', noon: '昼', dusk: '夕方', night: '夜' };
const HOURS: Hour[] = ['morn', 'noon', 'dusk', 'night', 'noon', 'dusk']; /** 眠らない港と、日の沈みきらない街 */ const ONLY: Record<string, Hour[]> = { port: ['dusk', 'night', 'night'], castle: ['dusk', 'night'], dusk: ['dusk'] };
const roll = (g: Day, s: string) => hashStr(`${g.seed}:${g.day}:${g.at}:${s}`);
export const hourOf = (g: Day): Hour => { const l = ONLY[g.at] ?? HOURS; return l[roll(g, 'hour') % l.length]!; };

export type FairId = 'market' | 'forge' | 'feast' | 'rain';
/** 街の催し。off は値段にかかる割合、sell はよその特産品の売り値にかかる割合 */
export interface Fair { id: FairId; name: string; what: string; shop?: number; smith?: number; drink?: number; sell?: number }
export const FAIRS: Fair[] = [
  { id: 'market', name: '市の日', what: '店の品が1割引き', shop: 0.1 }, { id: 'forge', name: '大炉の日', what: '鍛冶が2割引き', smith: 0.2 },
  { id: 'feast', name: '祭りの日', what: 'よその特産品が1割高い', sell: 0.1 }, { id: 'rain', name: '雨の日', what: '酒が半額', drink: 0.5 },
];
/** きょうの催し。何もない日もある。砂漠と雲の上には、雨が降らない */
export function fairOf(g: Day): Fair | null { const n = roll(g, 'fair') % 9; const f = FAIRS[n]; return !f || (f.id === 'rain' && ['oasis', 'tomb', 'ember', 'cloud', 'frost'].includes(g.at)) ? null : f; }

export interface Keeper { /** 看板 */ sign: string; name: string; hi: string }
const K = (sign: string, name: string, hi: string): Keeper => ({ sign, name, hi });
/** 街ごとの [店, 鍛冶場] */
export const KEEPERS: Record<string, [Keeper, Keeper]> = {
  fort: [K('ポルカ商店', '店主ポルカ', '傭兵さんはツケが好きだね。うちは嫌いだよ'), K('折れ刃の鍛冶場', '親方ガント', '刃こぼれは恥じゃない。見せに来ないのが恥だ')],
  ferry: [K('流れ着き屋', '店主ニルス', '川が運んできた物さ。持ち主？　川だろう'), K('船釘の鍛冶場', '船大工オット', '船も剣も、水が入ったら終わりだ')],
  forest: [K('木の実の店', '店主ラナ', '値札はリスがかじったの。だから口で言うね'), K('根っこの鍛冶場', '細工師ブラム', '重い物は森に嫌われる。けずるぞ')],
  port: [K('ヴェスパ百貨', '支配人ヴェスパ', '無い物はございません。高い物ならございます'), K('夜鳴きの鍛冶場', '鍛冶師ロッソ', '昼は寝てる。だから、昼に折るなよ')],
  mine: [K('かごと灯りの店', '店主ペトラ', '帰りの灯りも買っていきな。みんな、行きの分しか買わない'), K('黒鋼の鍛冶場', '親方ダグ', '山がくれた鉄だ。まけると、山が怒る')],
  gate: [K('関所の売店', '店主ハンナ', '通行料は取らないよ。品物の値に入ってるからね'), K('赤窯の鍛冶場', '鍛冶師セド', '赤土の火は機嫌がいい。今のうちに出しな')],
  cathedral: [K('巡礼の店', '修道女アグネ', 'お布施ではありません。代金です'), K('聖火の鍛冶場', '鍛冶僧ルード', '祈りながら打つ。たまに、祈りのほうが長い')],
  castle: [K('黒布の店', '店主モルテ', 'お代は金貨で。血は、もう間に合っているの'), K('棺釘の鍛冶場', '鍛冶師グリム', '長く使える品しか打たん。棺も、剣もだ')],
  frost: [K('毛皮と油の店', '店主シーグ', '早く入んな。戸を開けてる分も、値段に足すよ'), K('湯気の鍛冶場', '鍛冶師ヒルダ', 'ここがいちばん暖かい。だから、みんな用もないのに来る')],
  whale: [K('ひげと骨の店', '店主トルベ', '骨はくじら、値段は正直。さかさまじゃないよ'), K('肋骨の鍛冶場', '銛鍛冶ウルフ', '鯨に効く刃なら、たいていの物に効く')],
  oasis: [K('隊商の天幕', '隊商頭ザイド', '砂まみれなのは勘弁してくれ。本物の証だ'), K('水際の鍛冶場', '鍛冶師ナディ', '焼き入れの水が高くてね。長くは浸けないよ')],
  tomb: [K('墓守りの売店', '店主ケトラ', '副葬品じゃないわ。ええ、だいたいは'), K('王家の鍛冶場', '鍛冶師メネス', '三千年もつ品を打つ。客は、もう少し早く来る')],
  reef: [K('潮だまりの店', '店主コラリ', 'ぬれてる品は新しい品。乾いてる品は、もっと高い品'), K('錨の鍛冶場', '鍛冶師バルガ', '海の底で折れたら、誰も直しに行けんぞ')],
  ember: [K('灰よけの店', '店主シンダ', '焦げ目は模様です。そう言えって、言われてるの'), K('火口の鍛冶場', '大親方イグナ', 'ふいごは要らん。山が吹いてくれる')],
  cloud: [K('雲間の売店', '茶僧リーフ', '下まで買いに行くと、3日かかります。ですから、この値です'), K('鐘つき鍛冶場', '鍛冶僧ソウン', '鐘と同じだ。よい刃は、よい音がする')],
  dusk: [K('影売りの店', '店主ノクス', 'お客さんの影、もうすこし長いと高く買えたのに'), K('夕火の鍛冶場', '鍛冶師エレボス', '日が沈まないと、仕事が終わらなくてな')],
};

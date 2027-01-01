/** マスの種類と、その難度。続く効き目と、野の獣もここに置く */
import type { BlockType, BoonId, CellKind, Tale, Twist } from './types';
import type { Terrain } from './places';
import { clamp, rnd } from './rng';

export interface CellDef { name: string; tone: 'good' | 'bad' | 'none'; desc: string; from: number; w: number }
/** from=この手ごわさから現れる、w=出やすさ */
export const CELL: Record<CellKind, CellDef> = {
  start: { name: '入口', tone: 'none', desc: 'ここから始まった', from: 0, w: 0 }, goal: { name: '奥', tone: 'none', desc: '目ざす場所', from: 0, w: 0 }, plain: { name: '道', tone: 'none', desc: '何もないように見える', from: 0, w: 0 },
  chest: { name: '宝箱', tone: 'good', desc: '錠や罠があるかもしれない', from: 0, w: 0 }, event: { name: '出来事', tone: 'none', desc: '誰かがいる。何かが起きる', from: 0, w: 0 }, spring: { name: 'わき水', tone: 'good', desc: '一度だけ、HPが大きくもどりLPも1もどる', from: 0, w: 0 }, cover: { name: '茂み', tone: 'good', desc: 'ここにいる間、敵に追われない', from: 0, w: 0 }, block: { name: '行き止まり', tone: 'bad', desc: '越えれば近道になる', from: 0, w: 0 },
  herb: { name: '薬草のしげみ', tone: 'good', desc: '摘むと薬になる', from: 1, w: 10 }, beast: { name: '野の獣', tone: 'good', desc: '乗ったり、手なずけたりできる', from: 1, w: 11 }, camp: { name: '野営の跡', tone: 'good', desc: '休むと、いつもより多くもどる', from: 1, w: 7 }, pool: { name: '水辺', tone: 'good', desc: '魚がいる。もぐることもできる', from: 1, w: 7 }, ore: { name: '鉱脈', tone: 'good', desc: '掘ると砥石や銀が出る', from: 2, w: 6 }, shrine: { name: '聖堂', tone: 'good', desc: '祈ると加護があるかもしれない', from: 2, w: 7 }, shop: { name: '行商人', tone: 'good', desc: '道具と武器を売っている', from: 2, w: 6 },
  lamp: { name: '消えた灯', tone: 'good', desc: 'ともすと、まわりが見える。奥の扉をひらく鍵になる', from: 0, w: 0 }, engine: { name: '止まった装置', tone: 'good', desc: '雷の魔法か、機械いじりで動く。遠くまで明かりがともる', from: 0, w: 0 }, ash: { name: '焼け跡', tone: 'none', desc: '見晴らしがよくなった', from: 0, w: 0 },
  wood: { name: '深い森', tone: 'bad', desc: '先が見えず、1ターンよけいにすぎる。火で焼ける', from: 1, w: 13 }, mire: { name: 'ぬかるみ', tone: 'bad', desc: '入ると1ターンよけいにすぎる', from: 1, w: 9 }, fog: { name: '霧だまり', tone: 'bad', desc: 'となりのマスがめくれない', from: 2, w: 8 }, nest: { name: '巣', tone: 'bad', desc: '入ると敵がとび出す', from: 3, w: 7 }, burn: { name: '燃える床', tone: 'bad', desc: '入るたびに全員のHPが減る', from: 3, w: 9 }, ice: { name: '氷の床', tone: 'bad', desc: 'すべって、もう1つ先まで進む', from: 4, w: 8 }, miasma: { name: '瘴気', tone: 'bad', desc: '入ると全員が傷つき、LPまで届くこともある', from: 5, w: 9 }, warp: { name: 'ゆがみ', tone: 'bad', desc: '一度だけ、別のマスへ飛ばされる', from: 5, w: 6 },
};
export const HARSH: CellKind[] = ['wood', 'mire', 'fog', 'nest', 'burn', 'ice', 'miasma', 'warp']; export const KIND: CellKind[] = ['herb', 'beast', 'camp', 'pool', 'ore', 'shrine', 'shop'];
/** 難度の色。マスのふちに出る */
export const LV_COLOR = ['#7f8796', '#7fae78', '#c9b458', '#dd8a45', '#d1492f', '#a05ad0']; export const LV_MAX = 5;
/** 冒険の手ごわさ1〜10。物語は1〜6、百層の迷宮は深さで上がる */
export const hardOf = (t: Pick<Tale, 'rank' | 'floor'>) => (t.floor ? 1 + (t.floor - 1) / 11 : t.rank);
/** マスの難度。奥へ行くほど上がる */
export const levelAt = (hard: number, frac: number) => clamp(Math.round(0.55 + hard * 0.42 * (0.72 + frac * 0.56) + (rnd() - 0.5) * 0.9), 1, LV_MAX);

export interface TwistDef { name: string; desc: string; more: Partial<Record<CellKind, number>>; foes?: number; chests?: number; traps?: number; turns?: number }
/** 層ごとのしきたり */
export const TWIST: Record<Twist, TwistDef> = {
  calm: { name: '静かな層', desc: '敵が少ない', more: { camp: 2, shrine: 2 }, foes: -1 }, fog: { name: '霧の層', desc: '先のマスが見えにくい', more: { fog: 5 } }, swarm: { name: '群れの層', desc: '敵のコマが多い', more: { nest: 3 }, foes: 2 }, hoard: { name: '宝の層', desc: '宝箱が多く、罠も多い', more: { ore: 2 }, chests: 3, traps: 0.1 }, beasts: { name: '獣の層', desc: '乗れる獣が多い', more: { beast: 5, herb: 2 } },
  wood: { name: '樹海の層', desc: '深い森が視界をふさぐ。火の魔法で焼ける', more: { wood: 6, beast: 2 } }, storm: { name: '雷雲の層', desc: '止まった装置が多い。雷の魔法で動く', more: { ore: 3 } }, flood: { name: '水びたしの層', desc: '川が道を分けている。氷の魔法で渡れる', more: { mire: 5, pool: 3 } }, dark: { name: '灯の消えた層', desc: '奥の扉をひらく灯が、1つ多くいる', more: { fog: 3, wood: 2 } },
  market: { name: '市場の層', desc: '行商人が店を出している', more: { shop: 6, camp: 2 } }, fire: { name: '火の層', desc: '床が燃えている', more: { burn: 5 } }, ice: { name: '氷の層', desc: '床がすべる', more: { ice: 5 } }, trap: { name: '仕掛けの層', desc: '罠だらけ', more: { ore: 2 }, traps: 0.22 }, warp: { name: 'ゆがみの層', desc: '道がつながっていない', more: { warp: 4, fog: 2 } },
};

/* ───── 続く効き目 ───── */
export interface BoonDef { name: string; unit: 'ターン' | '回'; desc: string; color: string }
export const BOON: Record<BoonId, BoonDef> = {
  wing: { name: '飛行', unit: 'ターン', desc: '川・崖・いばらの上も進める。床の危険と罠が平気になり、敵には空から襲いかかる', color: '#bfe3f5' },
  ride: { name: '騎乗', unit: 'ターン', desc: '2歩で1ターン。ぬかるみと氷が平気になり、罠もよけやすい', color: '#c98a4a' }, beast: { name: '相棒', unit: '回', desc: '戦いのはじめに、獣が先に敵を襲う', color: '#b5764a' }, guide: { name: '道案内', unit: 'ターン', desc: '近くの罠と、2つ先のマスが見える', color: '#6fa9c6' }, torch: { name: '明かり', unit: 'ターン', desc: '霧が効かず、2つ先のマスまで見える', color: '#e8b84a' }, hide: { name: '隠れ身', unit: 'ターン', desc: '敵が追ってこない。やりすごしやすい', color: '#7d879c' }, feast: { name: '満腹', unit: '回', desc: '戦いのはじめに、全員の攻めが上がる', color: '#e0623f' }, guard: { name: 'お守り', unit: '回', desc: '罠か、傷つくマスを1度だけ打ち消す', color: '#8b6cc0' }, snare: { name: '仕掛け', unit: '回', desc: '次に出会う敵が罠にかかり、弱る', color: '#5c9a68' }, boat: { name: '舟', unit: '回', desc: '川を、判定なしで渡れる', color: '#5b98d8' }, luck: { name: '幸運', unit: 'ターン', desc: '冒険のリールがすべらない', color: '#d9a94a' },
};

/* ───── 野の獣 ───── */
export interface Beast { id: string; name: string; fig: string; land: Terrain[]; diff: number; turns: number; words: RegExp; perk: string; over: BlockType[]; cry: string }
export const BEASTS: Beast[] = [
  { id: 'horse', name: '野馬', fig: 'mon:horse', land: ['plain', 'gorge', 'port', 'desert'], diff: 1, turns: 16, words: /馬|うま|ウマ|駒/, perk: '長く走れる', over: [], cry: 'たてがみをゆらし、前足で地面をかいた' },
  { id: 'deer', name: '大鹿', fig: 'mon:deer', land: ['forest', 'plain', 'snow'], diff: 1, turns: 12, words: /鹿|しか|シカ|トナカイ/, perk: '崖をかけ登れる', over: ['cliff'], cry: '枝のような角を、ゆっくりとこちらへ向けた' },
  { id: 'boar', name: '牙猪', fig: 'mon:boar', land: ['forest', 'gorge', 'mine', 'plain'], diff: 2, turns: 10, words: /猪|いのしし|イノシシ|豚|ぶた|ブタ/, perk: 'いばらを突き破れる', over: ['thorn'], cry: '鼻息があらい。止まり方は知らないらしい' },
  { id: 'wolf', name: '灰狼', fig: 'mon:wolf', land: ['snow', 'forest', 'plain'], diff: 2, turns: 12, words: /狼|おおかみ|オオカミ|犬|いぬ|イヌ/, perk: 'いばらをすり抜ける', over: ['thorn'], cry: '低くうなり、においをかいでいる' },
  { id: 'bear', name: '大熊', fig: 'mon:bear', land: ['forest', 'snow', 'cathedral'], diff: 3, turns: 10, words: /熊|くま|クマ/, perk: '崖もいばらも力ずく', over: ['cliff', 'thorn'], cry: 'のそりと立ち上がり、空がかげった' },
  { id: 'turtle', name: '島亀', fig: 'mon:turtle', land: ['swamp', 'port'], diff: 1, turns: 16, words: /亀|かめ|カメ/, perk: '川を渡れる', over: ['water'], cry: '首をのばし、まばたきを1つした' },
  { id: 'crab', name: '沼蟹', fig: 'mon:crab', land: ['swamp', 'port'], diff: 2, turns: 10, words: /蟹|かに|カニ/, perk: '川を渡れる。横向きに', over: ['water'], cry: 'あわを吹きながら、横に一歩ずれた' },
  { id: 'lizard', name: '岩とかげ', fig: 'mon:lizard', land: ['mine', 'gorge', 'abyss', 'castle', 'cathedral', 'desert'], diff: 2, turns: 14, words: /とかげ|トカゲ|蜥蜴|ワニ|わに/, perk: '壁をはい登れる', over: ['cliff'], cry: '長い舌で、自分の目玉をなめた' },
  { id: 'eagle', name: '大鷲', fig: 'mon:eagle', land: ['gorge', 'snow', 'cathedral', 'desert'], diff: 3, turns: 8, words: /鷲|わし|ワシ|鷹|鳥|とり|トリ|カラス|鴉/, perk: '障害も床の危険も飛び越える', over: ['cliff', 'thorn', 'water'], cry: '翼を広げると、風がまき起こった' },
  { id: 'bones', name: '骨の馬', fig: 'mon:bonehorse', land: ['castle', 'abyss', 'mine', 'desert'], diff: 2, turns: 14, words: /骨の馬|骸骨馬/, perk: '眠らず、疲れない', over: [], cry: 'からからと、骨の鳴る音でいなないた' },
  { id: 'moth', name: '大蛾', fig: 'mon:moth', land: ['abyss', 'port', 'swamp'], diff: 3, turns: 8, words: /蛾|蝶|ちょう|虫|むし/, perk: '障害も床の危険も飛び越える', over: ['cliff', 'thorn', 'water'], cry: '粉をまきながら、灯のまわりを回っている' },
  { id: 'drake', name: '子竜', fig: 'mon:drake', land: ['abyss', 'snow'], diff: 4, turns: 10, words: /竜|龍|ドラゴン|りゅう/, perk: '障害も床の危険も飛び越える', over: ['cliff', 'thorn', 'water'], cry: 'あくびのついでに、小さな火をはいた' },
];
export const BEAST: Record<string, Beast> = Object.fromEntries(BEASTS.map((b) => [b.id, b]));
export const localBeasts = (t: Terrain) => BEASTS.filter((b) => b.land.includes(t));
/** 敵の種類から、獣としての扱いを引く */
export const FOE_BEAST: Record<string, string> = { wolf: 'wolf', crab: 'crab', moth: 'moth', boar: 'boar', bear: 'bear', lizard: 'lizard', drake: 'drake', snowwolf: 'wolf' };
export const flies = (fig?: string) => fig === 'mon:eagle' || fig === 'mon:moth' || fig === 'mon:drake';

/** 切り札・合体技・地形・とっさの一手。どれも技の1つとして放つ。1行足せば、手が1つ増える */
import type { Ail, Arms, Elem } from './types';
import type { Art } from './arts';
import type { Terrain } from './places';

type Ill = { a: Ail; turns: number; p: number };
const ill = (a: Ail, turns: number, p = 1): { ail: Ill } => ({ ail: { a, turns, p } });
const base = { cost: 0, wear: 0, hits: 1, lp: 1, tier: 9 };
/** 切り札に使う闘志と、合体技に使う闘志 */
export const ULT_COST = 60; export const DUO_COST = 40;
const u = (kind: Arms | Elem, name: string, desc: string, fx: string, power: number, more: Partial<Art> = {}): Art => ({ ...base, id: `u:${kind}`, name, desc, kind, fx, power, heat: ULT_COST, ult: true, lp: 3, poise: 1.5, ...more });
export const ULTS: Art[] = [
  u('sword', 'グランドクロス', '十字に斬りさく', 'slash', 2, { hits: 2 }),
  u('spear', 'スカイフォール', '空から突き、体勢を大きくくずす', 'pierce', 3.6, { poise: 2.4 }),
  u('heavy', 'メテオブレイク', '敵すべてを打ちくだき、守りを下げる', 'smash', 2, { all: true, poise: 2, ...ill('soft', 3) }),
  u('dagger', 'サイレントエンド', '命だけをねらう', 'stab', 2.6, { lp: 7 }),
  u('bow', 'サウザンドレイン', '敵すべてに3回ずつ降る矢', 'arrow', 0.8, { all: true, hits: 3, lp: 2 }),
  u('fist', 'ブレイブラッシュ', '8回殴る', 'claw', 0.52, { hits: 8, lp: 2 }),
  u('fire', 'インフェルノ', '敵すべてを焼き、燃やす', 'fire', 2.3, { all: true, lp: 2, ...ill('burn', 3) }),
  u('earth', 'グランドウォール', '味方すべての守りを上げ、傷をなおす', 'earth', 1.1, { all: true, aid: 'guard', also: 'heal', more: 1 }),
  u('metal', 'サンダーストーム', '敵すべてに2回落ちる雷', 'metal', 1.1, { all: true, hits: 2, lp: 4 }),
  u('water', 'ライフスプリング', '味方すべてのHPを大きくなおし、不調を消す', 'heal', 3.2, { all: true, aid: 'heal', clean: true }),
  u('wood', 'テンペスト', '敵すべてを巻き上げ、動きを止める', 'wood', 1.6, { all: true, lp: 2, ...ill('stun', 1, 0.75) }),
];
const d = (kind: Arms | Elem, mate: Arms | Elem, name: string, desc: string, fx: string, power: number, more: Partial<Art> = {}): Art => ({ ...base, id: `d:${kind}-${mate}`, name, desc, kind, mate, fx, power, heat: DUO_COST, lp: 2, poise: 1.3, ...more });
/** ふたりの得意が合わさったときだけ出せる */
export const DUOS: Art[] = [
  d('sword', 'fire', 'フレイムブレード', '燃える剣で斬る', 'fire', 2.1, ill('burn', 3)), d('sword', 'spear', 'クロスチャージ', '左右から同時に突っこむ', 'slash', 1.15, { hits: 2, poise: 1.8 }), d('sword', 'dagger', 'ブラッドワルツ', '4回斬り、血を流させる', 'slash', 0.56, { hits: 4, ...ill('bleed', 3) }), d('sword', 'wood', 'ストームエッジ', '風に乗せた刃が、敵すべてを斬る', 'wood', 1.35, { all: true }),
  d('spear', 'metal', 'ライトニングランス', '雷をまとう一突き。命に届く', 'metal', 1.9, { lp: 5 }), d('spear', 'heavy', 'ガードクラッシュ', '守りと体勢をまとめてくずす', 'smash', 1.7, { poise: 3, ...ill('soft', 3) }),
  d('heavy', 'earth', 'ガイアハンマー', '地面ごと敵すべてを打つ', 'earth', 1.45, { all: true, poise: 1.8 }), d('heavy', 'fist', 'デュアルインパクト', '前と後ろから打ち、動きを止める', 'smash', 1.9, ill('stun', 1, 0.8)),
  d('dagger', 'bow', 'デッドアイ', '急所を突き、そこを射ぬく', 'arrow', 1.8, { lp: 5, ...ill('mark', 3) }), d('dagger', 'wood', 'シャドウゲイル', '風にまぎれて、敵すべてを刺す', 'stab', 1.2, { all: true, ...ill('bleed', 3, 0.8) }),
  d('bow', 'fire', 'フレアアロー', '火の矢が、敵すべてに降る', 'fire', 1.3, { all: true, ...ill('burn', 3, 0.8) }), d('bow', 'metal', 'ボルトショット', '雷の矢を3回放つ', 'metal', 0.72, { hits: 3, lp: 3 }),
  d('fist', 'water', 'アクアブレイク', '水をまとう拳。敵を濡らす', 'water', 1.9, ill('wet', 3)), d('fist', 'fire', 'バーンナックル', '燃える拳で2回殴る', 'fire', 1.05, { hits: 2, ...ill('burn', 3) }),
  d('fire', 'wood', 'ファイアストーム', '火の竜巻が、敵すべてを焼く', 'fire', 1.6, { all: true, ...ill('burn', 3) }), d('water', 'metal', 'ボルトスコール', '雷まじりの雨が、敵すべてを打つ', 'metal', 1.3, { all: true, lp: 3, ...ill('stun', 1, 0.4) }), d('water', 'earth', 'マッドスライド', '泥が敵すべてをのみ、攻めを弱める', 'earth', 1.3, { all: true, poise: 2, ...ill('weak', 3) }), d('water', 'wood', 'ヒーリングウィンド', '味方すべてのHPをなおし、攻めを上げる', 'heal', 1.7, { all: true, aid: 'heal', also: 'might' }),
];
/** 恋仲のふたりが、並んで戦うときだけ出せる。得意な技能は問わない */
export const HEART_ARTS: Record<'lover' | 'wed', Art> = {
  lover: { ...base, id: 'h:lover', name: '背中合わせ', desc: '味方すべての攻めを上げ、傷をなおす', kind: 'water', mate: 'fire', fx: 'heal', power: 1.5, heat: 35, all: true, aid: 'might', also: 'heal', more: 1 },
  wed: { ...base, id: 'h:wed', name: '誓いの一撃', desc: 'ふたりの全部をのせて、敵ひとりに2回打ちこむ', kind: 'sword', mate: 'fire', fx: 'slash', power: 2.2, heat: 50, hits: 2, lp: 4, poise: 2.2 },
};
const p = (id: string, at: Terrain[], name: string, desc: string, kind: Arms | Elem, fx: string, power: number, re: RegExp, more: Partial<Art> = {}): Art & { at: Terrain[]; re: RegExp } => ({ ...base, id: `p:${id}`, at, re, name, desc, kind, fx, power, prop: true, ...more });
/** その場にある物。1つの戦いで1度だけ使える */
export const PROPS = [
  p('rock', ['gorge', 'mine', 'snow'], 'ぐらつく大岩', '敵すべてに落とし、体勢をくずす', 'heavy', 'smash', 1.1, /岩|石を落/, { all: true, poise: 2 }), p('tree', ['forest', 'plain', 'swamp'], '枯れた大木', '敵ひとりの上にたおす', 'heavy', 'smash', 1.9, /木を|大木|倒木/, ill('stun', 1, 0.6)),
  p('pond', ['swamp', 'forest', 'port', 'snow'], '水たまり', '敵すべてを濡らす', 'water', 'water', 0.5, /水たまり|水をか|濡ら|ぬら/, { all: true, ...ill('wet', 3) }), p('oil', ['port', 'castle', 'mine', 'cathedral'], '油だる', '敵すべてを燃やす', 'fire', 'fire', 0.9, /油|たる|樽/, { all: true, ...ill('burn', 3) }),
  p('lamp', ['cathedral', 'castle', 'port'], '吊りしょく台', '敵ひとりの頭に落とす', 'heavy', 'fire', 1.8, /しょく台|燭台|シャンデリア|吊り/, ill('burn', 3)), p('bell', ['cathedral', 'port', 'castle'], '大きな鐘', '音で、敵すべての動きを止める', 'metal', 'metal', 0.6, /鐘/, { all: true, ...ill('stun', 1, 0.5) }),
  p('spore', ['forest', 'swamp', 'abyss'], '毒きのこの群れ', '胞子で、敵すべてに毒を与える', 'wood', 'poison', 0.4, /きのこ|キノコ|胞子/, { all: true, ...ill('poison', 3) }), p('ice', ['snow'], '太いつらら', '敵ひとりに落とし、濡らす', 'water', 'water', 1.9, /つらら|氷/, { lp: 2, ...ill('wet', 3) }),
  p('dust', ['desert', 'gorge'], '積もった砂', '巻き上げて、敵すべての攻めを弱める', 'wood', 'earth', 0.5, /砂/, { all: true, ...ill('weak', 3) }), p('vent', ['gorge', 'abyss', 'mine'], '噴き出す蒸気', '敵すべてに浴びせる', 'fire', 'fire', 1.25, /蒸気|噴/, { all: true }),
  p('hive', ['plain', 'forest'], 'ハチの巣', '敵すべてを刺し、血を流させる', 'dagger', 'stab', 0.5, /ハチ|蜂|巣/, { all: true, ...ill('bleed', 3) }), p('ore', ['mine', 'abyss'], '光る鉱石', '割って、命に届く雷をひとりに放つ', 'metal', 'metal', 1.6, /鉱石|結晶/, { lp: 4 }),
  p('pillar', ['desert', 'abyss', 'cathedral', 'plain'], 'くずれかけの柱', '敵ひとりにたおし、体勢を大きくくずす', 'heavy', 'smash', 1.7, /柱/, { poise: 3 }), p('cart', ['plain', 'port', 'castle'], '荷車', '敵すべてに突っこませる', 'heavy', 'smash', 1, /荷車|車/, { all: true, poise: 1.6 }),
  p('net', ['port', 'swamp'], '漁の網', '敵ひとりをからめて、守りを下げる', 'bow', 'pierce', 0.5, /網/, { ...ill('stun', 1, 0.9), ail2: { a: 'soft', turns: 3, p: 1 } }),
];
const x = (id: string, name: string, desc: string, kind: Arms | Elem, fx: string, power: number, re: RegExp, more: Partial<Art> = {}): Art & { re: RegExp } => ({ ...base, id: `x:${id}`, re, name, desc, kind, fx, power, prop: true, ...more });
/** 自由に書いたときだけ出る、とっさの一手。1つの戦いで1度ずつ */
export const WHIMS = [
  x('sand', '目つぶし', '砂を目にかけ、攻めを弱める', 'dagger', 'earth', 0.5, /砂|目つぶし|目潰|土をか|泥を/, ill('weak', 3)), x('trip', '足ばらい', '足をかけて、体勢を大きくくずす', 'fist', 'claw', 0.7, /足を|足払|足ばら|転ば|ころば|つまず|すく/, { poise: 3.4 }),
  x('shove', '突きとばし', '押して、体勢をくずす', 'fist', 'smash', 0.9, /押|突き飛|突きとば|体当|タックル|ぶつか/, { poise: 2.4 }), x('throw', '投げつけ', '手近な物を投げる', 'bow', 'arrow', 1.3, /投げ|なげ|ぶつけ/, { lp: 2 }),
  x('splash', '水かけ', '水をあびせて濡らす', 'water', 'water', 0.6, /水を|水筒|濡ら|ぬら/, ill('wet', 3)), x('torch', 'たいまつ', '火を押しつけて燃やす', 'fire', 'fire', 0.7, /たいまつ|松明|火を|火の粉|燃や|焼/, ill('burn', 3)),
  x('shout', '大声', '敵すべてをひるませ、攻めを弱める', 'fist', 'charm', 0.3, /大声|叫|どな|吠え|ほえ|おどか|脅|威嚇/, { all: true, lp: 0, ...ill('weak', 2) }), x('fool', 'おふざけ', '敵すべての気がぬけ、守りが下がる', 'fist', 'charm', 0.3, /歌|踊|おど|笑|変な|冗談|ふざけ|顔を|だま/, { all: true, lp: 0, ...ill('soft', 2, 0.9) }),
  x('tie', 'しばりあげ', 'しばって動きを止める', 'dagger', 'pierce', 0.4, /しば|縛|縄|ロープ|ひも|からめ/, ill('stun', 1, 0.8)), x('weakspot', '弱い所ねらい', '急所をあらわにする', 'dagger', 'stab', 0.9, /弱い所|弱そう|急所|目を狙|目をねら|隙|すき/, { lp: 2, ...ill('mark', 3) }),
  x('behind', '背後とり', '後ろに回りこんで打つ', 'dagger', 'stab', 1.4, /後ろ|背後|裏|回りこ|回り込/, { lp: 3, poise: 1.6 }),
];
export const SECRETS: Art[] = [...ULTS, ...DUOS, ...Object.values(HEART_ARTS), ...PROPS, ...WHIMS];

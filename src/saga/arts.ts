/** 技と魔法。武器の種類ごとに基本の1手と、戦いの中でひらめく4手がある */
import type { Ail, Arms, Elem } from './types';
import { WOVEN } from './weave';
import { OWNS, SOLOS } from './solo';
import { SECRETS } from './secret';

export interface Art {
  id: string; name: string; kind: Arms | Elem; desc: string;
  /** 使うHPと、武器の減り */
  cost: number; wear: number;
  power: number; hits: number; all?: boolean;
  /** LPを削る力 */
  lp: number;
  ail?: { a: Ail; turns: number; p: number };
  /** 味方に使う */
  aid?: 'heal' | 'guard' | 'might'; tier: number; fx: string;
  /** 研究でつくった魔法の、混ぜた力。もう1つの不調 / 味方へのもう1つの効き目 / 不調を消す / 長く続くターン */
  ail2?: { a: Ail; turns: number; p: number }; also?: 'heal' | 'guard' | 'might'; clean?: boolean; more?: number;
  /** 体勢をくずす力(倍) / 使う闘志 / 切り札 / 合体技の相手に要る技能 / その場の物や、とっさの一手 */
  poise?: number; heat?: number; ult?: boolean; mate?: Arms | Elem; prop?: boolean;
  /** 本人だけの固有技。1つの戦いで1度きり / 味方すべてに付く良い効き目 / わき上がる闘志 / 与えた傷を吸う割合(%) / 倒れた味方を起こすときのHPの割合 */
  solo?: boolean; boon?: { a: Ail; turns: number }[]; zeal?: number; drink?: number; rise?: number;
}
const T = (kind: Arms, fx: string, rows: [string, string, string, number, number, number, number, number, Partial<Art>?][]): Art[] =>
  rows.map(([id, name, desc, cost, wear, power, hits, lp, more], i) => ({ id, name, kind, desc, cost, wear, power, hits, lp, tier: i, fx, ...more }));
const M = (kind: Elem, fx: string, rows: [string, string, string, number, number, number, Partial<Art>?][]): Art[] =>
  rows.map(([id, name, desc, cost, power, lp, more], i) => ({ id, name, kind, desc, cost, wear: 0, power, hits: 1, lp, tier: i * 2, fx, ...more }));

const list: Art[] = [
  ...T('sword', 'slash', [
    ['cut', '斬りつけ', '基本の一撃', 3, 1, 1, 1, 1],
    ['sweep', 'なぎ払い', '敵すべてに当たる', 7, 2, 0.72, 1, 1, { all: true }],
    ['twin', 'ダブルスラッシュ', '2回斬る', 7, 2, 0.8, 2, 1],
    ['ash', 'アッシュエッジ', 'LPを削りやすい', 9, 2, 1.55, 1, 2],
    ['moon', 'ムーンフォール', '重い一撃', 14, 3, 2.15, 1, 3],
    ['blood', 'ブラッドエッジ', '血を流させる', 7, 2, 1.15, 1, 1, { ail: { a: 'bleed', turns: 3, p: 0.9 } }],
    ['guard', 'ガードブレイク', '体勢を大きくくずす', 9, 2, 1.25, 1, 1, { poise: 2.8 }],
  ]),
  ...T('spear', 'pierce', [
    ['thrust', '突く', '基本の一突き', 3, 1, 1, 1, 1],
    ['butt', 'シャフトブロウ', '動きを止めることがある', 5, 1, 0.8, 1, 1, { ail: { a: 'stun', turns: 1, p: 0.45 } }],
    ['circle', 'スピンランス', '敵すべてに当たる', 8, 2, 0.75, 1, 1, { all: true }],
    ['rainy', 'レインスラスト', '4回突く', 11, 3, 0.52, 4, 1],
    ['heaven', 'ヘヴンピアス', '重い一撃', 14, 3, 2.1, 1, 3],
    ['hook', 'フックランス', '引きたおし、守りを下げる', 7, 2, 1.1, 1, 1, { poise: 2, ail: { a: 'soft', turns: 3, p: 0.7 } }],
    ['tail', 'テールスイング', '敵すべての体勢をくずす', 10, 2, 0.8, 1, 1, { all: true, poise: 2.2 }],
  ]),
  ...T('heavy', 'smash', [
    ['bash', '叩く', '基本の一打ち', 4, 1, 1.1, 1, 1],
    ['shell', 'シェルブレイク', '守りを下げる', 6, 2, 1.1, 1, 1, { ail: { a: 'soft', turns: 2, p: 0.8 } }],
    ['quake', 'アースクエイク', '敵すべてに当たる', 9, 2, 0.8, 1, 1, { all: true }],
    ['bell', 'ベルインパクト', '動きを止めることがある', 9, 2, 1.3, 1, 1, { ail: { a: 'stun', turns: 1, p: 0.6 } }],
    ['mount', 'マウントクラッシュ', 'とても重い一撃', 16, 4, 2.4, 1, 3],
    ['anvil', 'アイアンフォール', '体勢をとても大きくくずす', 10, 3, 1.4, 1, 1, { poise: 3.2 }],
    ['drum', 'グランドドラム', '敵すべての動きを止めることがある', 12, 3, 0.85, 1, 1, { all: true, ail: { a: 'stun', turns: 1, p: 0.3 } }],
  ]),
  ...T('dagger', 'stab', [
    ['stab', '刺す', 'LPを削りやすい', 2, 1, 0.92, 1, 2],
    ['venom', 'ポイズンファング', '毒を与える', 5, 1, 0.95, 1, 1, { ail: { a: 'poison', turns: 3, p: 0.9 } }],
    ['pin', 'シャドウピン', '動きを止めることがある', 6, 1, 0.88, 1, 1, { ail: { a: 'stun', turns: 1, p: 0.6 } }],
    ['flurry', 'フラリーエッジ', '3回刺す', 9, 2, 0.72, 3, 1],
    ['swallow', 'ナイトスワロー', '命をねらう一刺し', 13, 2, 1.7, 1, 4],
    ['mark', 'デスマーク', '急所をあらわにする', 6, 1, 1.05, 1, 1, { ail: { a: 'mark', turns: 3, p: 1 } }],
    ['dance', 'ブラッドダンス', '敵すべてに血を流させる', 10, 2, 0.86, 1, 1, { all: true, ail: { a: 'bleed', turns: 3, p: 0.7 } }],
  ]),
  ...T('bow', 'arrow', [
    ['shoot', '射る', '基本の一矢', 2, 1, 0.95, 1, 1],
    ['leg', 'レッグショット', '動きを止めることがある', 5, 1, 0.75, 1, 1, { ail: { a: 'stun', turns: 1, p: 0.5 } }],
    ['volley', 'トリプルショット', '3回射る', 9, 2, 0.6, 3, 1],
    ['drizzle', 'アローシャワー', '敵すべてに当たる', 9, 2, 0.8, 1, 1, { all: true }],
    ['star', 'スターシュート', 'LPを大きく削る', 14, 3, 1.8, 1, 3],
    ['flare', 'フレイムアロー', '敵を燃やす', 7, 2, 1.1, 1, 1, { ail: { a: 'burn', turns: 3, p: 0.9 } }],
    ['pierce', 'ペネトレイト', '守りを射ぬき、下げる', 10, 2, 1.5, 1, 2, { ail: { a: 'soft', turns: 3, p: 0.8 } }],
  ]),
  ...T('fist', 'claw', [
    ['punch', '殴る', '武器がなくても使える', 2, 0, 0.8, 1, 1],
    ['toss', 'スロウダウン', '動きを止めることがある', 6, 0, 1, 1, 1, { ail: { a: 'stun', turns: 1, p: 0.5 } }],
    ['storm', 'ラッシュ', '4回殴る', 9, 0, 0.5, 4, 1],
    ['roar', 'ビーストロア', '敵すべての攻めを弱める', 8, 0, 0.45, 1, 0, { all: true, ail: { a: 'weak', turns: 2, p: 0.8 } }],
    ['king', 'キングフィスト', 'とても重い一撃', 14, 0, 2.3, 1, 3],
    ['kick', 'スピンキック', '2回けり、体勢をくずす', 8, 0, 0.7, 2, 1, { poise: 2.2 }],
    ['inner', 'インナーブレイク', '内がわに響き、血を流させる', 10, 0, 1.4, 1, 2, { ail: { a: 'bleed', turns: 3, p: 0.9 } }],
  ]),
  ...M('fire', 'fire', [
    ['ember', 'ファイアボルト', '敵ひとりを焼く', 6, 1.25, 1],
    ['blaze', 'フレイムウェーブ', '敵すべてを焼く', 11, 0.95, 1, { all: true }],
    ['brand', 'ヒートブランド', '必ず燃やし、体勢をくずす', 12, 1.8, 2, { poise: 1.8, ail: { a: 'burn', turns: 3, p: 1 } }],
  ]),
  ...M('earth', 'earth', [
    ['wall', 'ストーンガード', '味方ひとりの守りを上げる', 5, 0, 0, { aid: 'guard' }],
    ['spire', 'ロックスパイク', '敵ひとりを突き上げる', 11, 1.9, 1, { ail: { a: 'soft', turns: 2, p: 0.5 } }],
    ['crag', 'グラビティ', '敵すべての体勢をくずす', 13, 1, 1, { all: true, poise: 2.4 }],
  ]),
  ...M('metal', 'metal', [
    ['needle', 'サンダーニードル', 'LPを削りやすい', 6, 0.95, 2],
    ['edge', 'ライトニングリング', 'LPを大きく削る', 12, 1.35, 4],
    ['web', 'スパークウェブ', '敵すべてに走る雷', 13, 1, 2, { all: true, ail: { a: 'stun', turns: 1, p: 0.2 } }],
  ]),
  ...M('water', 'water', [
    ['dew', 'ヒールドロップ', '味方ひとりのHPをなおす', 5, 1.5, 0, { aid: 'heal' }],
    ['tide', 'タイダルウェーブ', '敵すべてを押し流す', 11, 0.85, 1, { all: true, ail: { a: 'weak', turns: 2, p: 0.5 } }],
    ['rain', 'レインコール', '敵すべてを必ず濡らす', 6, 0.45, 0, { all: true, tier: 2, ail: { a: 'wet', turns: 3, p: 1 } }],
  ]),
  ...M('wood', 'wood', [
    ['vine', 'ウィンドバインド', '動きを止めることがある', 6, 0.8, 1, { ail: { a: 'stun', turns: 1, p: 0.55 } }],
    ['sap', 'テイルウィンド', '味方ひとりの攻めを上げる', 8, 0, 0, { aid: 'might' }],
    ['gale', 'ゲイルカッター', '敵すべてを斬り、血を流させる', 12, 1, 1, { all: true, ail: { a: 'bleed', turns: 3, p: 0.6 } }],
  ]),
];
export const ARTS: Record<string, Art> = Object.fromEntries([...list, ...WOVEN, ...SECRETS, ...SOLOS, ...OWNS].map((a) => [a.id, a]));
export const artsOf = (k: Arms | Elem) => list.filter((a) => a.kind === k);
export const baseArt = (k: Arms) => artsOf(k)[0]!;

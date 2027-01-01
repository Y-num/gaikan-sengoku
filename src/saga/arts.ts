/** 技と魔法。武器の種類ごとに基本の1手と、戦いの中でひらめく4手がある */
import type { Ail, Arms, Elem } from './types';
import { WOVEN } from './weave';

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
}
const T = (kind: Arms, fx: string, rows: [string, string, string, number, number, number, number, number, Partial<Art>?][]): Art[] =>
  rows.map(([id, name, desc, cost, wear, power, hits, lp, more], i) => ({ id, name, kind, desc, cost, wear, power, hits, lp, tier: i, fx, ...more }));
const M = (kind: Elem, fx: string, rows: [string, string, string, number, number, number, Partial<Art>?][]): Art[] =>
  rows.map(([id, name, desc, cost, power, lp, more], i) => ({ id, name, kind, desc, cost, wear: 0, power, hits: 1, lp, tier: i * 2, fx, ...more }));

const list: Art[] = [
  ...T('sword', 'slash', [
    ['cut', '斬りつけ', '基本の一撃', 3, 1, 1, 1, 1],
    ['sweep', 'なぎ払い', '敵すべてに当たる', 7, 2, 0.72, 1, 1, { all: true }],
    ['twin', 'ダブルスラッシュ', '2回斬る', 7, 2, 0.72, 2, 1],
    ['ash', 'アッシュエッジ', 'LPを削りやすい', 9, 2, 1.45, 1, 2],
    ['moon', 'ムーンフォール', '重い一撃', 14, 3, 2.15, 1, 3],
  ]),
  ...T('spear', 'pierce', [
    ['thrust', '突く', '基本の一突き', 3, 1, 1, 1, 1],
    ['butt', 'シャフトブロウ', '動きを止めることがある', 5, 1, 0.8, 1, 1, { ail: { a: 'stun', turns: 1, p: 0.45 } }],
    ['circle', 'スピンランス', '敵すべてに当たる', 8, 2, 0.75, 1, 1, { all: true }],
    ['rainy', 'レインスラスト', '4回突く', 11, 3, 0.52, 4, 1],
    ['heaven', 'ヘヴンピアス', '重い一撃', 14, 3, 2.1, 1, 3],
  ]),
  ...T('heavy', 'smash', [
    ['bash', '叩く', '基本の一打ち', 4, 1, 1.1, 1, 1],
    ['shell', 'シェルブレイク', '守りを下げる', 6, 2, 1.1, 1, 1, { ail: { a: 'soft', turns: 2, p: 0.8 } }],
    ['quake', 'アースクエイク', '敵すべてに当たる', 9, 2, 0.8, 1, 1, { all: true }],
    ['bell', 'ベルインパクト', '動きを止めることがある', 9, 2, 1.3, 1, 1, { ail: { a: 'stun', turns: 1, p: 0.6 } }],
    ['mount', 'マウントクラッシュ', 'とても重い一撃', 16, 4, 2.4, 1, 3],
  ]),
  ...T('dagger', 'stab', [
    ['stab', '刺す', 'LPを削りやすい', 2, 1, 0.8, 1, 2],
    ['venom', 'ポイズンファング', '毒を与える', 5, 1, 0.8, 1, 1, { ail: { a: 'poison', turns: 3, p: 0.9 } }],
    ['pin', 'シャドウピン', '動きを止めることがある', 6, 1, 0.75, 1, 1, { ail: { a: 'stun', turns: 1, p: 0.6 } }],
    ['flurry', 'フラリーエッジ', '3回刺す', 9, 2, 0.58, 3, 1],
    ['swallow', 'ナイトスワロー', '命をねらう一刺し', 13, 2, 1.45, 1, 4],
  ]),
  ...T('bow', 'arrow', [
    ['shoot', '射る', '基本の一矢', 2, 1, 0.95, 1, 1],
    ['leg', 'レッグショット', '動きを止めることがある', 5, 1, 0.75, 1, 1, { ail: { a: 'stun', turns: 1, p: 0.5 } }],
    ['volley', 'トリプルショット', '3回射る', 9, 2, 0.6, 3, 1],
    ['drizzle', 'アローシャワー', '敵すべてに当たる', 9, 2, 0.8, 1, 1, { all: true }],
    ['star', 'スターシュート', 'LPを大きく削る', 14, 3, 1.8, 1, 3],
  ]),
  ...T('fist', 'claw', [
    ['punch', '殴る', '武器がなくても使える', 2, 0, 0.8, 1, 1],
    ['toss', 'スロウダウン', '動きを止めることがある', 6, 0, 1, 1, 1, { ail: { a: 'stun', turns: 1, p: 0.5 } }],
    ['storm', 'ラッシュ', '4回殴る', 9, 0, 0.5, 4, 1],
    ['roar', 'ビーストロア', '敵すべての攻めを弱める', 8, 0, 0.45, 1, 0, { all: true, ail: { a: 'weak', turns: 2, p: 0.8 } }],
    ['king', 'キングフィスト', 'とても重い一撃', 14, 0, 2.3, 1, 3],
  ]),
  ...M('fire', 'fire', [
    ['ember', 'ファイアボルト', '敵ひとりを焼く', 6, 1.25, 1],
    ['blaze', 'フレイムウェーブ', '敵すべてを焼く', 11, 0.95, 1, { all: true }],
  ]),
  ...M('earth', 'earth', [
    ['wall', 'ストーンガード', '味方ひとりの守りを上げる', 5, 0, 0, { aid: 'guard' }],
    ['spire', 'ロックスパイク', '敵ひとりを突き上げる', 11, 1.9, 1, { ail: { a: 'soft', turns: 2, p: 0.5 } }],
  ]),
  ...M('metal', 'metal', [
    ['needle', 'サンダーニードル', 'LPを削りやすい', 6, 0.95, 2],
    ['edge', 'ライトニングリング', 'LPを大きく削る', 12, 1.35, 4],
  ]),
  ...M('water', 'water', [
    ['dew', 'ヒールドロップ', '味方ひとりのHPをなおす', 5, 1.5, 0, { aid: 'heal' }],
    ['tide', 'タイダルウェーブ', '敵すべてを押し流す', 11, 0.85, 1, { all: true, ail: { a: 'weak', turns: 2, p: 0.5 } }],
  ]),
  ...M('wood', 'wood', [
    ['vine', 'ウィンドバインド', '動きを止めることがある', 6, 0.8, 1, { ail: { a: 'stun', turns: 1, p: 0.55 } }],
    ['sap', 'テイルウィンド', '味方ひとりの攻めを上げる', 8, 0, 0, { aid: 'might' }],
  ]),
];
export const ARTS: Record<string, Art> = Object.fromEntries([...list, ...WOVEN].map((a) => [a.id, a]));
export const artsOf = (k: Arms | Elem) => list.filter((a) => a.kind === k);
export const baseArt = (k: Arms) => artsOf(k)[0]!;

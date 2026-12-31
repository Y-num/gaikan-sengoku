/** 技と術。武器の種類ごとに基本の1手と、戦いの中でひらめく4手がある */
import type { Ail, Arms, Elem } from './types';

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
}
const T = (kind: Arms, fx: string, rows: [string, string, string, number, number, number, number, number, Partial<Art>?][]): Art[] =>
  rows.map(([id, name, desc, cost, wear, power, hits, lp, more], i) => ({ id, name, kind, desc, cost, wear, power, hits, lp, tier: i, fx, ...more }));
const M = (kind: Elem, fx: string, rows: [string, string, string, number, number, number, Partial<Art>?][]): Art[] =>
  rows.map(([id, name, desc, cost, power, lp, more], i) => ({ id, name, kind, desc, cost, wear: 0, power, hits: 1, lp, tier: i * 2, fx, ...more }));

const list: Art[] = [
  ...T('sword', 'slash', [
    ['cut', '斬る', '基本の一太刀', 3, 1, 1, 1, 1],
    ['sweep', '薙ぎの一閃', '敵すべてに当たる', 7, 2, 0.72, 1, 1, { all: true }],
    ['twin', '二の太刀', '2回斬る', 7, 2, 0.72, 2, 1],
    ['ash', '灰走り', 'LPを削りやすい', 9, 2, 1.45, 1, 2],
    ['moon', '月落とし', '重い一撃', 14, 3, 2.15, 1, 3],
  ]),
  ...T('spear', 'pierce', [
    ['thrust', '突く', '基本の一突き', 3, 1, 1, 1, 1],
    ['butt', '石突き打ち', '動きを止めることがある', 5, 1, 0.8, 1, 1, { ail: { a: 'stun', turns: 1, p: 0.45 } }],
    ['circle', '大車輪', '敵すべてに当たる', 8, 2, 0.75, 1, 1, { all: true }],
    ['rainy', '驟雨', '4回突く', 11, 3, 0.52, 4, 1],
    ['heaven', '天穿ち', '重い一撃', 14, 3, 2.1, 1, 3],
  ]),
  ...T('heavy', 'smash', [
    ['bash', '叩く', '基本の一打ち', 4, 1, 1.1, 1, 1],
    ['shell', '殻割り', '守りを下げる', 6, 2, 1.1, 1, 1, { ail: { a: 'soft', turns: 2, p: 0.8 } }],
    ['quake', '地鳴らし', '敵すべてに当たる', 9, 2, 0.8, 1, 1, { all: true }],
    ['bell', '鐘つき', '動きを止めることがある', 9, 2, 1.3, 1, 1, { ail: { a: 'stun', turns: 1, p: 0.6 } }],
    ['mount', '山くずし', 'とても重い一撃', 16, 4, 2.4, 1, 3],
  ]),
  ...T('dagger', 'stab', [
    ['stab', '刺す', 'LPを削りやすい', 2, 1, 0.8, 1, 2],
    ['venom', '毒牙', '毒を与える', 5, 1, 0.8, 1, 1, { ail: { a: 'poison', turns: 3, p: 0.9 } }],
    ['pin', '影留め', '動きを止めることがある', 6, 1, 0.75, 1, 1, { ail: { a: 'stun', turns: 1, p: 0.6 } }],
    ['flurry', '乱れ刃', '3回刺す', 9, 2, 0.58, 3, 1],
    ['swallow', '夜燕', '命をねらう一刺し', 13, 2, 1.45, 1, 4],
  ]),
  ...T('bow', 'arrow', [
    ['shoot', '射る', '基本の一矢', 2, 1, 0.95, 1, 1],
    ['leg', '足止めの矢', '動きを止めることがある', 5, 1, 0.75, 1, 1, { ail: { a: 'stun', turns: 1, p: 0.5 } }],
    ['volley', '三連射', '3回射る', 9, 2, 0.6, 3, 1],
    ['drizzle', '時雨矢', '敵すべてに当たる', 9, 2, 0.8, 1, 1, { all: true }],
    ['star', '星射ち', 'LPを大きく削る', 14, 3, 1.8, 1, 3],
  ]),
  ...T('fist', 'claw', [
    ['punch', '殴る', '武器がなくても使える', 2, 0, 0.8, 1, 1],
    ['toss', '投げ', '動きを止めることがある', 6, 0, 1, 1, 1, { ail: { a: 'stun', turns: 1, p: 0.5 } }],
    ['storm', '連打', '4回殴る', 9, 0, 0.5, 4, 1],
    ['roar', '咆哮', '敵すべての攻めを弱める', 8, 0, 0.45, 1, 0, { all: true, ail: { a: 'weak', turns: 2, p: 0.8 } }],
    ['king', '獣王の拳', 'とても重い一撃', 14, 0, 2.3, 1, 3],
  ]),
  ...M('fire', 'fire', [
    ['ember', '火の粉', '敵ひとりを焼く', 6, 1.25, 1],
    ['blaze', '野火', '敵すべてを焼く', 11, 0.95, 1, { all: true }],
  ]),
  ...M('earth', 'earth', [
    ['wall', '土の守り', '味方ひとりの守りを上げる', 5, 0, 0, { aid: 'guard' }],
    ['spire', '岩の槍', '敵ひとりを突き上げる', 11, 1.9, 1, { ail: { a: 'soft', turns: 2, p: 0.5 } }],
  ]),
  ...M('metal', 'metal', [
    ['needle', '鉄の針', 'LPを削りやすい', 6, 0.95, 2],
    ['edge', '刃の輪', 'LPを大きく削る', 12, 1.35, 4],
  ]),
  ...M('water', 'water', [
    ['dew', '癒しの露', '味方ひとりのHPをなおす', 5, 1.5, 0, { aid: 'heal' }],
    ['tide', '満ち潮', '敵すべてを押し流す', 11, 0.85, 1, { all: true, ail: { a: 'weak', turns: 2, p: 0.5 } }],
  ]),
  ...M('wood', 'wood', [
    ['vine', 'つるの縄', '動きを止めることがある', 6, 0.8, 1, { ail: { a: 'stun', turns: 1, p: 0.55 } }],
    ['sap', '芽ぶき', '味方ひとりの攻めを上げる', 8, 0, 0, { aid: 'might' }],
  ]),
];
export const ARTS: Record<string, Art> = Object.fromEntries(list.map((a) => [a.id, a]));
export const artsOf = (k: Arms | Elem) => list.filter((a) => a.kind === k);
export const baseArt = (k: Arms) => artsOf(k)[0]!;

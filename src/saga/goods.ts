/** 武器と道具 */
import type { Arms, ItemId, Mat } from './types';
export interface WeaponDef { id: string; name: string; kind: Arms; power: number; dur: number; price: number; rank: number; desc: string }
const w = (id: string, name: string, kind: Arms, power: number, dur: number, price: number, rank: number, desc: string): WeaponDef => ({ id, name, kind, power, dur, price, rank, desc });
export const WEAPONS: WeaponDef[] = [
  w('wolfblade', '灰狼の剣', 'sword', 13, 48, 160, 1, '家に伝わる古い剣'), w('longsword', '長剣', 'sword', 17, 40, 260, 2, 'まっすぐで癖がない'), w('riverblade', '川霧の太刀', 'sword', 24, 38, 520, 3, '濡れたように光る'), w('crownblade', '冠割り', 'sword', 34, 34, 1100, 5, '骸冠の欠片を打ち込んだ剣'),
  w('ashspear', 'とねりこの槍', 'spear', 13, 44, 150, 1, '軽くてよくしなる'), w('firespear', '火槍', 'spear', 20, 38, 380, 2, '穂先がほのかに熱い'), w('gatespear', '関守の大槍', 'spear', 29, 36, 820, 4, '門を背負って戦う者の槍'),
  w('mallet', '木槌', 'heavy', 14, 46, 150, 1, '杭も骨も打てる'), w('ironwall', '鉄の大盾', 'heavy', 19, 60, 360, 2, '殴るための盾'), w('coffinhammer', '棺打ち', 'heavy', 31, 40, 880, 4, '棺の釘を打つための槌'),
  w('knife', '小刀', 'dagger', 9, 50, 90, 1, '手になじむ'), w('fang', '牙の短刀', 'dagger', 15, 42, 300, 2, '獣の牙をけずった刃'), w('needle', '夜の針', 'dagger', 23, 36, 700, 4, '光を返さない'),
  w('shortbow', '短弓', 'bow', 11, 44, 130, 1, '引きの軽い弓'), w('rainbow', '雨読みの弓', 'bow', 18, 40, 400, 2, '湿った日ほどよく飛ぶ'), w('starbow', '星の強弓', 'bow', 28, 34, 900, 4, '引ける者を選ぶ'),
  w('wraps', '巻き布', 'fist', 8, 60, 80, 1, '拳を守る布'), w('claws', '鉄爪', 'fist', 17, 46, 380, 2, '獣の手つきで振るう'),
  // ───── 百層の迷宮の、深い所で見つかる ─────
  w('icefang', '氷牙の剣', 'sword', 41, 40, 1500, 6, '抜くと息が白くなる'), w('stormspear', '嵐の槍', 'spear', 40, 42, 1450, 6, '穂先のまわりに風がまう'), w('bellhammer', '釣鐘', 'heavy', 43, 46, 1500, 6, '殴ると、いい音がする'), w('mothneedle', '蛾の口針', 'dagger', 34, 42, 1400, 6, '細すぎて、刺されても気づかない'), w('ribbow', '肋骨の弓', 'bow', 39, 40, 1450, 6, '魔王の骨を曲げた弓'), w('dragonfist', '竜の手甲', 'fist', 36, 56, 1400, 6, '指の数が1本多い'),
  w('voidblade', '奈落の太刀', 'sword', 56, 44, 2600, 8, '刃の向こうが見えない'), w('voidspear', '底突き', 'spear', 55, 46, 2550, 8, 'どこまでも届く気がする'), w('voidhammer', '夜の錨', 'heavy', 59, 50, 2600, 8, '振り下ろすと、床のほうが先に折れる'), w('voidfang', '闇の糸切り', 'dagger', 47, 46, 2450, 8, '影だけを切る'), w('voidbow', '星のない弓', 'bow', 54, 44, 2550, 8, '矢は、放つ前に当たっている'), w('voidfist', '無手の環', 'fist', 50, 60, 2450, 8, 'はめると、手が見えなくなる'),
];
export const WEAPON: Record<string, WeaponDef> = Object.fromEntries(WEAPONS.map((x) => [x.id, x]));
export const ITEMS: Record<ItemId, { name: string; desc: string; price: number }> = {
  salve: { name: '傷薬', desc: 'ひとりのHPを60なおす', price: 40 }, elixir: { name: '命の水', desc: 'ひとりのLPを2なおす', price: 160 },
  whet: { name: '砥石', desc: '武器の残り回数を15もどす', price: 60 }, smoke: { name: '煙玉', desc: '出会った敵から必ず離れる', price: 70 },
  log: { name: '木材', desc: '建物、橋、舟の素材', price: 25 }, rope: { name: '縄', desc: '川渡りと、罠の素材', price: 45 }, iron: { name: '鉄', desc: '工場、武器、機械の素材', price: 35 },
  food: { name: '食材', desc: '料理の素材', price: 20 }, cloth: { name: '布', desc: '服の素材', price: 30 },
};
/** 物を作り、川を渡るための素材 */
export const MATS: Mat[] = ['log', 'rope', 'iron', 'food', 'cloth'];
/** 素材の手に入れ方 */
export const MAT_FROM: Record<Mat, string> = { log: '木材は、木を切ると手に入ります。', rope: '縄は、草を編んで作れます。', iron: '鉄は、鉱脈を掘るか、鉄くずを集めると手に入ります。', food: '食材は、釣り、狩り、木の実やきのこ採りで手に入ります。', cloth: '布は、草の糸で織るか、狩りの毛皮で手に入ります。' };
export const ITEM_IDS = Object.keys(ITEMS) as ItemId[];

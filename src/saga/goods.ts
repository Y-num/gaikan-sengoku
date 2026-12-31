/** 武器と道具 */
import type { Arms, ItemId } from './types';
export interface WeaponDef { id: string; name: string; kind: Arms; power: number; dur: number; price: number; rank: number; desc: string }
const w = (id: string, name: string, kind: Arms, power: number, dur: number, price: number, rank: number, desc: string): WeaponDef => ({ id, name, kind, power, dur, price, rank, desc });
export const WEAPONS: WeaponDef[] = [
  w('wolfblade', '灰狼の剣', 'sword', 13, 48, 160, 1, '家に伝わる古い剣'), w('longsword', '長剣', 'sword', 17, 40, 260, 2, 'まっすぐで癖がない'), w('riverblade', '川霧の太刀', 'sword', 24, 38, 520, 3, '濡れたように光る'), w('crownblade', '冠割り', 'sword', 34, 34, 1100, 5, '骸冠の欠片を打ち込んだ剣'),
  w('ashspear', 'とねりこの槍', 'spear', 13, 44, 150, 1, '軽くてよくしなる'), w('firespear', '火槍', 'spear', 20, 38, 380, 2, '穂先がほのかに熱い'), w('gatespear', '関守の大槍', 'spear', 29, 36, 820, 4, '門を背負って戦う者の槍'),
  w('mallet', '木槌', 'heavy', 14, 46, 150, 1, '杭も骨も打てる'), w('ironwall', '鉄の大盾', 'heavy', 19, 60, 360, 2, '殴るための盾'), w('coffinhammer', '棺打ち', 'heavy', 31, 40, 880, 4, '棺の釘を打つための槌'),
  w('knife', '小刀', 'dagger', 9, 50, 90, 1, '手になじむ'), w('fang', '牙の短刀', 'dagger', 15, 42, 300, 2, '獣の牙をけずった刃'), w('needle', '夜の針', 'dagger', 23, 36, 700, 4, '光を返さない'),
  w('shortbow', '短弓', 'bow', 11, 44, 130, 1, '引きの軽い弓'), w('rainbow', '雨読みの弓', 'bow', 18, 40, 400, 2, '湿った日ほどよく飛ぶ'), w('starbow', '星の強弓', 'bow', 28, 34, 900, 4, '引ける者を選ぶ'),
  w('wraps', '巻き布', 'fist', 8, 60, 80, 1, '拳を守る布'), w('claws', '鉄爪', 'fist', 17, 46, 380, 2, '獣の手つきで振るう'),
];
export const WEAPON: Record<string, WeaponDef> = Object.fromEntries(WEAPONS.map((x) => [x.id, x]));
export const ITEMS: Record<ItemId, { name: string; desc: string; price: number }> = {
  salve: { name: '傷薬', desc: 'ひとりのHPを60なおす', price: 40 }, elixir: { name: '命の水', desc: 'ひとりのLPを2なおす', price: 160 },
  whet: { name: '砥石', desc: '武器の残り回数を15もどす', price: 60 }, smoke: { name: '煙玉', desc: '出会った敵から必ず離れる', price: 70 },
};
export const ITEM_IDS = Object.keys(ITEMS) as ItemId[];

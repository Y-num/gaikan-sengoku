/** 武器と道具 */
import type { Arms, ItemId, Mat } from './types';
export interface WeaponDef { id: string; name: string; kind: Arms; power: number; dur: number; price: number; rank: number; desc: string }
const w = (id: string, name: string, kind: Arms, power: number, dur: number, price: number, rank: number, desc: string): WeaponDef => ({ id, name, kind, power, dur, price, rank, desc });
export const WEAPONS: WeaponDef[] = [
  w('wolfblade', '灰狼の剣', 'sword', 13, 48, 160, 1, '家に伝わる古い剣'), w('shortsword', 'ショートソード', 'sword', 12, 46, 130, 1, '短くて、取り回しがいい'), w('longsword', 'ロングソード', 'sword', 17, 40, 260, 2, 'まっすぐで癖がない'), w('riverblade', '霧のサーベル', 'sword', 24, 38, 520, 3, '濡れたように光る'), w('crownblade', 'クラウンブレイカー', 'sword', 34, 34, 1100, 5, '骸の王冠の欠片を打ち込んだ剣'),
  w('ashspear', 'とねりこの槍', 'spear', 13, 44, 150, 1, '軽くてよくしなる'), w('firespear', 'フレイムランス', 'spear', 20, 38, 380, 2, '穂先がほのかに熱い'), w('gatespear', '門番のハルバード', 'spear', 29, 36, 820, 4, '門を背負って戦う者の槍'),
  w('mallet', '木のハンマー', 'heavy', 14, 46, 150, 1, '杭も骨も打てる'), w('ironwall', '鉄の大盾', 'heavy', 19, 60, 360, 2, '殴るためのタワーシールド'), w('coffinhammer', 'コフィンハンマー', 'heavy', 31, 40, 880, 4, '棺の釘を打つためのハンマー'),
  w('knife', 'ナイフ', 'dagger', 9, 50, 90, 1, '手になじむ'), w('fang', '牙のダガー', 'dagger', 15, 42, 300, 2, '獣の牙をけずった刃'), w('needle', 'ナイトスティレット', 'dagger', 23, 36, 700, 4, '光を返さない'),
  w('shortbow', 'ショートボウ', 'bow', 11, 44, 130, 1, '引きの軽い弓'), w('rainbow', 'レインボウ', 'bow', 18, 40, 400, 2, '湿った日ほどよく飛ぶ'), w('starbow', 'スターボウ', 'bow', 28, 34, 900, 4, '引ける者を選ぶ'),
  w('wraps', '革のグローブ', 'fist', 8, 60, 80, 1, '拳を守る革'), w('steelfist', '鋼のナックル', 'fist', 27, 50, 800, 4, '殴った音が、あとから聞こえる'), w('claws', '鉄のクロー', 'fist', 17, 46, 380, 2, '獣の手つきで振るう'),
  // ───── 百層の迷宮の、深い所で見つかる ─────
  w('icefang', '氷牙の剣', 'sword', 41, 40, 1500, 6, '抜くと息が白くなる'), w('stormspear', '嵐の槍', 'spear', 40, 42, 1450, 6, '穂先のまわりに風がまう'), w('bellhammer', 'ベルハンマー', 'heavy', 43, 46, 1500, 6, '殴ると、いい音がする'), w('mothneedle', 'モススティンガー', 'dagger', 34, 42, 1400, 6, '細すぎて、刺されても気づかない'), w('ribbow', '肋骨のボウ', 'bow', 39, 40, 1450, 6, '魔王の骨を曲げた弓'), w('dragonfist', '竜のガントレット', 'fist', 36, 56, 1400, 6, '指の数が1本多い'),
  w('voidblade', 'アビスブレード', 'sword', 56, 44, 2600, 8, '刃の向こうが見えない'), w('voidspear', 'アビスランス', 'spear', 55, 46, 2550, 8, 'どこまでも届く気がする'), w('voidhammer', 'ナイトアンカー', 'heavy', 59, 50, 2600, 8, '振り下ろすと、床のほうが先に折れる'), w('voidfang', 'シャドウダガー', 'dagger', 47, 46, 2450, 8, '影だけを切る'), w('voidbow', 'ヴォイドボウ', 'bow', 54, 44, 2550, 8, '矢は、放つ前に当たっている'), w('voidfist', 'ヴォイドナックル', 'fist', 50, 60, 2450, 8, 'はめると、手が見えなくなる'),
];
export const WEAPON: Record<string, WeaponDef> = Object.fromEntries(WEAPONS.map((x) => [x.id, x]));
export const ITEMS: Record<ItemId, { name: string; desc: string; price: number }> = {
  salve: { name: 'ポーション', desc: 'ひとりのHPを60なおす', price: 40 }, elixir: { name: 'エリクサー', desc: 'ひとりのLPを2なおす', price: 160 },
  whet: { name: '砥石', desc: '武器の強度を15もどす', price: 60 }, smoke: { name: 'けむり玉', desc: '出会った敵から必ず離れる', price: 70 },
  log: { name: '木材', desc: '建物、橋、舟の素材', price: 25 }, rope: { name: 'ロープ', desc: '川渡りと、罠の素材', price: 45 }, iron: { name: '鉄', desc: '工場、武器、機械の素材', price: 35 },
  food: { name: '食材', desc: '料理の素材', price: 20 }, cloth: { name: '布', desc: '服の素材', price: 30 },
  orb: { name: '拡張の宝珠', desc: '仲間ひとりのスキルスロットを1つ増やす', price: 480 },
};
/** 物を作り、川を渡るための素材 */
export const MATS: Mat[] = ['log', 'rope', 'iron', 'food', 'cloth'];
/** 素材の手に入れ方 */
export const MAT_FROM: Record<Mat, string> = { log: '木材は、木を切ると手に入ります。', rope: 'ロープは、草を編んで作れます。', iron: '鉄は、鉱脈を掘るか、鉄くずを集めると手に入ります。', food: '食材は、釣り、狩り、木の実やきのこ採りで手に入ります。', cloth: '布は、草の糸で織るか、狩りの毛皮で手に入ります。' };
export const ITEM_IDS = Object.keys(ITEMS) as ItemId[];

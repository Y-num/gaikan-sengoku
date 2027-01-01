/** スキルの種類。パネルの色は4組（武器・技術・魔法・身体）で、同じ組をそろえると盤にボーナスがつく */
import type { Arms, BlockType, Craft, Elem, Kind, Stat, Trait } from './types';

export type Group = 'arms' | 'craft' | 'spell' | 'trait';
export const GROUP: Record<Group, { name: string; color: string }> = {
  arms: { name: '武器', color: '#c8573d' }, craft: { name: '技術', color: '#4a86b8' }, spell: { name: '魔法', color: '#8b6cc0' }, trait: { name: '身体', color: '#5c9a68' },
};
export interface KindDef { name: string; group: Group; stat: Stat; desc: string }
export const KINDS: Record<Kind, KindDef> = {
  sword: { name: '剣', group: 'arms', stat: 'str', desc: '剣の技が高いレベルで出やすい' },
  spear: { name: '槍', group: 'arms', stat: 'str', desc: '槍の技が高いレベルで出やすい' },
  heavy: { name: '重撃', group: 'arms', stat: 'vit', desc: 'ハンマーと大盾の技が高いレベルで出やすい' },
  dagger: { name: '短剣', group: 'arms', stat: 'skl', desc: '短剣の技が高いレベルで出やすい' },
  bow: { name: '弓', group: 'arms', stat: 'skl', desc: '弓の技が高いレベルで出やすい' },
  fist: { name: '格闘', group: 'arms', stat: 'str', desc: '素手の技が高いレベルで出やすい' },
  lock: { name: '鍵開け', group: 'craft', stat: 'skl', desc: '宝箱と門の錠を開ける' },
  trap: { name: '罠外し', group: 'craft', stat: 'skl', desc: '床と宝箱の罠を外す' },
  eye: { name: '鑑定', group: 'craft', stat: 'mnd', desc: '宝箱の中身と罠を見抜く' },
  climb: { name: '崖登り', group: 'craft', stat: 'vit', desc: '崖を越える。川にロープを渡せる' },
  swim: { name: '水泳', group: 'craft', stat: 'vit', desc: '川を泳ぎ、舟をあやつる' },
  sneak: { name: '忍び足', group: 'craft', stat: 'spd', desc: '敵をやりすごす' },
  talk: { name: '話術', group: 'craft', stat: 'mnd', desc: '敵や人と話をつける。店の値段も下がる' },
  lore: { name: '探索', group: 'craft', stat: 'mnd', desc: 'まわりのマスと隠れた物を見つける' },
  aid: { name: '手当て', group: 'craft', stat: 'mnd', desc: '冒険の途中で傷をなおす' },
  build: { name: '工作', group: 'craft', stat: 'skl', desc: '建物、武器、道具を作り、川に橋をかける' },
  fire: { name: '火魔法', group: 'spell', stat: 'mag', desc: '敵すべてを焼く魔法を使える' },
  earth: { name: '土魔法', group: 'spell', stat: 'mag', desc: '守りの魔法を使える' },
  metal: { name: '雷魔法', group: 'spell', stat: 'mag', desc: 'LPを削る雷の魔法を使える' },
  water: { name: '水魔法', group: 'spell', stat: 'mag', desc: '傷をなおす魔法を使える' },
  wood: { name: '風魔法', group: 'spell', stat: 'mag', desc: '風で敵をしばる魔法を使える' },
  tough: { name: '頑健', group: 'trait', stat: 'vit', desc: '最大HPが大きくのびる' },
  swift: { name: '俊足', group: 'trait', stat: 'spd', desc: '罠をよけやすく、敵に割り込まれにくい' },
  focus: { name: '集中', group: 'trait', stat: 'mnd', desc: '新しい技をひらめきやすい' },
};
export const ALL_KINDS = Object.keys(KINDS) as Kind[];
export const ARMS: Arms[] = ['sword', 'spear', 'heavy', 'dagger', 'bow', 'fist'];
export const CRAFTS: Craft[] = ['lock', 'trap', 'eye', 'climb', 'swim', 'sneak', 'talk', 'lore', 'aid', 'build'];
export const TRAITS: Trait[] = ['tough', 'swift', 'focus'];
export const ELEMS: Elem[] = ['fire', 'earth', 'metal', 'water', 'wood'];
export const ELEM: Record<Elem, { name: string; color: string }> = {
  fire: { name: '火', color: '#e0623f' }, earth: { name: '土', color: '#cf9f4c' }, metal: { name: '雷', color: '#e6cf52' }, water: { name: '水', color: '#5b98d8' }, wood: { name: '風', color: '#7fc49a' },
};
export const isElem = (k: Kind): k is Elem => (ELEMS as Kind[]).includes(k);
export const isArms = (k: Kind): k is Arms => (ARMS as Kind[]).includes(k);

export const STATS: Stat[] = ['str', 'skl', 'spd', 'mnd', 'mag', 'vit'];
export const STAT: Record<Stat, { name: string; desc: string }> = {
  str: { name: '力', desc: '武器の威力' }, skl: { name: '技', desc: '短剣と弓の威力、器用さ' }, spd: { name: '速', desc: '割り込まれにくさ、罠よけ' },
  mnd: { name: '心', desc: '見抜く力、話す力' }, mag: { name: '魔', desc: '魔法の威力' }, vit: { name: '体', desc: '受ける傷の軽さ' },
};
/** 盤のスロットと能力。0は中央で最大HP */
export const SLOT: (Stat | 'hp')[] = ['hp', 'str', 'skl', 'spd', 'mnd', 'mag', 'vit'];
export const APT = ['', 'E', 'D', 'C', 'B', 'A'];

export const BLOCK: Record<BlockType, { name: string; verb: string; kind: Kind; hurt: string }> = {
  water: { name: '川', verb: '渡る', kind: 'swim', hurt: '流れに足を取られた' },
  cliff: { name: '切り立つ崖', verb: '登る', kind: 'climb', hurt: '足場がくずれた' },
  thorn: { name: 'いばらの壁', verb: '切り払う', kind: 'sword', hurt: 'とげが深く刺さった' },
  ward: { name: '光る封印', verb: '読み解く', kind: 'lore', hurt: '封印がはじけた' },
  gate: { name: '錠のかかった門', verb: '開ける', kind: 'lock', hurt: '仕掛け針が飛び出した' },
};
export const TRAP_NAME = { spike: '飛び針', gas: '毒の霧', alarm: '鳴り板', pit: '落とし穴' } as const;

/** 技能の種類。札の色は4組（武・技・術・体）で、同じ組をそろえると盤にボーナスがつく */
import type { Arms, BlockType, Craft, Elem, Kind, Stat, Trait } from './types';

export type Group = 'arms' | 'craft' | 'spell' | 'trait';
export const GROUP: Record<Group, { name: string; color: string }> = {
  arms: { name: '武', color: '#c8573d' }, craft: { name: '技', color: '#4a86b8' }, spell: { name: '術', color: '#8b6cc0' }, trait: { name: '体', color: '#5c9a68' },
};
export interface KindDef { name: string; mark: string; group: Group; stat: Stat; desc: string }
export const KINDS: Record<Kind, KindDef> = {
  sword: { name: '剣', mark: '剣', group: 'arms', stat: 'str', desc: '剣の技が高いレベルで出やすい' },
  spear: { name: '槍', mark: '槍', group: 'arms', stat: 'str', desc: '槍の技が高いレベルで出やすい' },
  heavy: { name: '重撃', mark: '重', group: 'arms', stat: 'vit', desc: '槌と大盾の技が高いレベルで出やすい' },
  dagger: { name: '短剣', mark: '短', group: 'arms', stat: 'skl', desc: '短剣の技が高いレベルで出やすい' },
  bow: { name: '弓', mark: '弓', group: 'arms', stat: 'skl', desc: '弓の技が高いレベルで出やすい' },
  fist: { name: '体術', mark: '拳', group: 'arms', stat: 'str', desc: '素手の技が高いレベルで出やすい' },
  lock: { name: '鍵開け', mark: '鍵', group: 'craft', stat: 'skl', desc: '宝箱と門の錠を開ける' },
  trap: { name: '罠外し', mark: '罠', group: 'craft', stat: 'skl', desc: '床と宝箱の罠を外す' },
  eye: { name: '目利き', mark: '目', group: 'craft', stat: 'mnd', desc: '宝箱の中身と罠を見抜く' },
  climb: { name: '登攀', mark: '登', group: 'craft', stat: 'vit', desc: '崖を越える。川に縄を渡せる' },
  swim: { name: '水渡り', mark: '渉', group: 'craft', stat: 'vit', desc: '川を泳ぎ、舟をあやつる' },
  sneak: { name: '忍び足', mark: '忍', group: 'craft', stat: 'spd', desc: '敵をやりすごす' },
  talk: { name: '話術', mark: '話', group: 'craft', stat: 'mnd', desc: '敵や人と話をつける。店の値段も下がる' },
  lore: { name: '地読み', mark: '地', group: 'craft', stat: 'mnd', desc: 'まわりの札と隠れた物を見つける' },
  aid: { name: '手当て', mark: '癒', group: 'craft', stat: 'mnd', desc: '冒険の途中で傷をなおす' },
  build: { name: '工作', mark: '工', group: 'craft', stat: 'skl', desc: '建物、武器、道具を作り、川に橋をかける' },
  fire: { name: '火の術', mark: '火', group: 'spell', stat: 'mag', desc: '敵すべてを焼く術を使える' },
  earth: { name: '土の術', mark: '土', group: 'spell', stat: 'mag', desc: '守りの術を使える' },
  metal: { name: '金の術', mark: '金', group: 'spell', stat: 'mag', desc: 'LPを削る鋭い術を使える' },
  water: { name: '水の術', mark: '水', group: 'spell', stat: 'mag', desc: '傷をなおす術を使える' },
  wood: { name: '木の術', mark: '木', group: 'spell', stat: 'mag', desc: '敵をしばる術を使える' },
  tough: { name: '頑健', mark: '健', group: 'trait', stat: 'vit', desc: '最大HPが大きくのびる' },
  swift: { name: '俊足', mark: '駿', group: 'trait', stat: 'spd', desc: '罠をよけやすく、敵に割り込まれにくい' },
  focus: { name: '集中', mark: '念', group: 'trait', stat: 'mnd', desc: '新しい技をひらめきやすい' },
};
export const ALL_KINDS = Object.keys(KINDS) as Kind[];
export const ARMS: Arms[] = ['sword', 'spear', 'heavy', 'dagger', 'bow', 'fist'];
export const CRAFTS: Craft[] = ['lock', 'trap', 'eye', 'climb', 'swim', 'sneak', 'talk', 'lore', 'aid', 'build'];
export const TRAITS: Trait[] = ['tough', 'swift', 'focus'];
export const ELEMS: Elem[] = ['fire', 'earth', 'metal', 'water', 'wood'];
export const ELEM: Record<Elem, { name: string; color: string }> = {
  fire: { name: '火', color: '#e0623f' }, earth: { name: '土', color: '#cf9f4c' }, metal: { name: '金', color: '#c9d2dc' }, water: { name: '水', color: '#5b98d8' }, wood: { name: '木', color: '#6bb06f' },
};
export const isElem = (k: Kind): k is Elem => (ELEMS as Kind[]).includes(k);
export const isArms = (k: Kind): k is Arms => (ARMS as Kind[]).includes(k);

export const STATS: Stat[] = ['str', 'skl', 'spd', 'mnd', 'mag', 'vit'];
export const STAT: Record<Stat, { name: string; desc: string }> = {
  str: { name: '力', desc: '武器の威力' }, skl: { name: '技', desc: '短剣と弓の威力、器用さ' }, spd: { name: '速', desc: '割り込まれにくさ、罠よけ' },
  mnd: { name: '心', desc: '見抜く力、話す力' }, mag: { name: '魔', desc: '術の威力' }, vit: { name: '体', desc: '受ける傷の軽さ' },
};
/** 盤の穴と能力。0は中央で最大HP */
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

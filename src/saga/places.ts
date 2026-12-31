/** 冒険の舞台。五行の強い弱いは術の威力を変える */
import type { BlockType, Elem } from './types';
export type Terrain = 'plain' | 'swamp' | 'port' | 'cathedral' | 'forest' | 'mine' | 'castle' | 'gorge';
export interface Place { id: string; name: string; terrain: Terrain; desc: string; elems: Record<Elem, number>; foes: string[]; blocks: BlockType[] }
const e = (fire: number, earth: number, metal: number, water: number, wood: number): Record<Elem, number> => ({ fire, earth, metal, water, wood });
export const PLACES: Record<string, Place> = {
  fort: { id: 'fort', name: '灰狼砦', terrain: 'plain', desc: '崩れかけた石垣と、風のぬける野。', elems: e(3, 4, 2, 2, 4), foes: ['slime', 'wolf', 'thug', 'wisp'], blocks: ['thorn', 'cliff'] },
  ferry: { id: 'ferry', name: '霧の渡し', terrain: 'swamp', desc: '年じゅう霧の晴れない渡し場。', elems: e(1, 3, 2, 6, 4), foes: ['slime', 'crab', 'moth', 'wisp', 'thug'], blocks: ['water', 'thorn'] },
  port: { id: 'port', name: '夜宴港', terrain: 'port', desc: '眠らない歓楽の港。買えないのは誠意だけ。', elems: e(4, 1, 5, 5, 1), foes: ['thug', 'gunman', 'moth', 'crab'], blocks: ['gate', 'water'] },
  forest: { id: 'forest', name: '蒼牙の森', terrain: 'forest', desc: '獣の民が暮らす大樹海。', elems: e(1, 4, 1, 4, 6), foes: ['wolf', 'moth', 'treant', 'fangman'], blocks: ['thorn', 'water', 'cliff'] },
  mine: { id: 'mine', name: '骨鉱山', terrain: 'mine', desc: '魔王の肋骨を掘り出す坑道。', elems: e(2, 5, 6, 1, 1), foes: ['bones', 'bonebow', 'wisp', 'golem'], blocks: ['cliff', 'gate'] },
  gate: { id: 'gate', name: '赤土の関', terrain: 'gorge', desc: '峡谷をふさぐ、審問の関所。', elems: e(5, 6, 2, 1, 1), foes: ['zealot', 'acolyte', 'wolf', 'golem'], blocks: ['cliff', 'gate'] },
  cathedral: { id: 'cathedral', name: '聖火大聖堂', terrain: 'cathedral', desc: '消えない炎をまつる教国の聖地。', elems: e(7, 2, 4, 1, 1), foes: ['zealot', 'acolyte', 'golem'], blocks: ['ward', 'gate'] },
  castle: { id: 'castle', name: '鉄棺城', terrain: 'castle', desc: '無数の棺を積み上げた、黒鉄の城。', elems: e(2, 3, 6, 2, 0), foes: ['bones', 'bonebow', 'reaper', 'coffinguard', 'golem'], blocks: ['ward', 'gate', 'cliff'] },
};
/** 五行の強さから術の倍率 */
export const elemRate = (v: number) => 0.7 + v * 0.13;

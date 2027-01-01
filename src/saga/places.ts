/** 冒険の舞台。属性の強い弱いは術の威力を変える */
import type { BlockType, Elem } from './types';
export type Terrain = 'plain' | 'swamp' | 'port' | 'cathedral' | 'forest' | 'mine' | 'castle' | 'gorge' | 'snow' | 'abyss';
export interface Place { id: string; name: string; terrain: Terrain; desc: string; elems: Record<Elem, number>; foes: string[]; blocks: BlockType[] }
const e = (fire: number, earth: number, metal: number, water: number, wood: number): Record<Elem, number> => ({ fire, earth, metal, water, wood });
export const PLACES: Record<string, Place> = {
  fort: { id: 'fort', name: '灰狼砦', terrain: 'plain', desc: '崩れかけた石垣と、風のぬける野。', elems: e(3, 4, 2, 2, 4), foes: ['slime', 'wolf', 'thug', 'wisp'], blocks: ['thorn', 'cliff'] },
  ferry: { id: 'ferry', name: '霧の船着き場', terrain: 'swamp', desc: '年じゅう霧の晴れない船着き場。', elems: e(1, 3, 2, 6, 4), foes: ['slime', 'crab', 'moth', 'wisp', 'thug'], blocks: ['water', 'thorn'] },
  port: { id: 'port', name: '夜宴の港', terrain: 'port', desc: '眠らない歓楽の港。買えないのは誠意だけ。', elems: e(4, 1, 5, 5, 1), foes: ['thug', 'gunman', 'moth', 'crab'], blocks: ['gate', 'water'] },
  forest: { id: 'forest', name: '蒼牙の森', terrain: 'forest', desc: '獣の民が暮らす大樹海。', elems: e(1, 4, 1, 4, 6), foes: ['wolf', 'moth', 'treant', 'fangman'], blocks: ['thorn', 'water', 'cliff'] },
  mine: { id: 'mine', name: '骨鉱山', terrain: 'mine', desc: '魔王の肋骨を掘り出す坑道。', elems: e(2, 5, 6, 1, 1), foes: ['bones', 'bonebow', 'wisp', 'golem'], blocks: ['cliff', 'gate'] },
  gate: { id: 'gate', name: '赤土の関所', terrain: 'gorge', desc: '峡谷をふさぐ、審問の関所。', elems: e(5, 6, 2, 1, 1), foes: ['zealot', 'acolyte', 'wolf', 'golem'], blocks: ['cliff', 'gate'] },
  cathedral: { id: 'cathedral', name: '聖火大聖堂', terrain: 'cathedral', desc: '消えない炎をまもる教国の聖地。', elems: e(7, 2, 4, 1, 1), foes: ['zealot', 'acolyte', 'golem'], blocks: ['ward', 'gate'] },
  castle: { id: 'castle', name: '鉄棺城', terrain: 'castle', desc: '無数の棺を積み上げた、黒鉄の城。', elems: e(2, 3, 6, 2, 0), foes: ['bones', 'bonebow', 'reaper', 'coffinguard', 'golem'], blocks: ['ward', 'gate', 'cliff'] },
  // ───── 百層の迷宮。10層ごとに地帯が変わる ─────
  z0: { id: 'z0', name: '草むす縦穴', terrain: 'plain', desc: '穴のふちから、まだ空が見える。', elems: e(3, 4, 2, 2, 5), foes: ['slime', 'wolf', 'thug', 'wisp', 'boar'], blocks: ['thorn', 'cliff'] },
  z1: { id: 'z1', name: '地の底の沼', terrain: 'swamp', desc: '雨水の行きつく所。月のない湿地。', elems: e(1, 3, 2, 7, 4), foes: ['slime', 'crab', 'moth', 'wisp', 'lizard'], blocks: ['water', 'thorn'] },
  z2: { id: 'z2', name: '沈んだ港町', terrain: 'port', desc: '町ごと落ちた港に、まだ灯がともっている。', elems: e(4, 1, 5, 5, 1), foes: ['thug', 'gunman', 'moth', 'crab'], blocks: ['gate', 'water'] },
  z3: { id: 'z3', name: '光らずの森', terrain: 'forest', desc: '日を知らない木々が、天井まで伸びている。', elems: e(1, 4, 1, 4, 7), foes: ['boar', 'treant', 'fangman', 'moth', 'bear'], blocks: ['thorn', 'water', 'cliff'] },
  z4: { id: 'z4', name: '骨の大坑道', terrain: 'mine', desc: '誰が掘ったのか、骨の柱がつづく。', elems: e(2, 5, 7, 1, 1), foes: ['bones', 'bonebow', 'lizard', 'golem', 'wisp'], blocks: ['cliff', 'gate'] },
  z5: { id: 'z5', name: '赤い裂け目', terrain: 'gorge', desc: '下から熱い風が吹き上げてくる。', elems: e(7, 5, 2, 0, 1), foes: ['zealot', 'acolyte', 'lizard', 'golem', 'boar'], blocks: ['cliff', 'gate'] },
  z6: { id: 'z6', name: '凍てる回廊', terrain: 'snow', desc: '息が白い。壁の中で、昔の人が眠っている。', elems: e(0, 3, 4, 8, 1), foes: ['snowwolf', 'bear', 'wisp', 'coffinguard', 'golem'], blocks: ['cliff', 'water', 'ward'] },
  z7: { id: 'z7', name: 'さかさ聖堂', terrain: 'cathedral', desc: '天井に祭壇があり、床に鐘がある。', elems: e(8, 2, 4, 1, 1), foes: ['zealot', 'acolyte', 'golem', 'reaper'], blocks: ['ward', 'gate'] },
  z8: { id: 'z8', name: '棺の城下', terrain: 'castle', desc: '棺が家のように並び、窓に灯がある。', elems: e(2, 3, 7, 2, 0), foes: ['bones', 'bonebow', 'reaper', 'coffinguard', 'golem'], blocks: ['ward', 'gate', 'cliff'] },
  z9: { id: 'z9', name: '奈落の底', terrain: 'abyss', desc: '底のはずなのに、下から見られている。', elems: e(4, 4, 4, 4, 4), foes: ['reaper', 'coffinguard', 'drake', 'lizard', 'shade'], blocks: ['ward', 'cliff', 'thorn'] },
};
/** 物語・依頼・冒険地で使う土地 */
export const LANDS = Object.keys(PLACES).filter((k) => !k.startsWith('z'));
/** 属性の強さから術の倍率 */
export const elemRate = (v: number) => 0.7 + v * 0.13;

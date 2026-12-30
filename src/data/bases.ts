export type Terrain = 'plain' | 'swamp' | 'port' | 'cathedral' | 'forest' | 'mine' | 'castle' | 'gorge';

export interface BaseDef {
  id: string; name: string; owner: string; terrain: Terrain; icon: string;
  /** 180x120 の論理マップ座標 */
  x: number; y: number; links: string[];
  gold: number; food: number; garrison: number; defense: number;
  /** 開始時の国の育ち 0〜100 */
  growth: number;
  desc: string; trick: string; aliases: string[];
}

export const BASES: BaseDef[] = [
  { id: 'fort', name: '灰狼砦', owner: 'wolf', terrain: 'plain', icon: 'fort', x: 27, y: 94, links: ['ferry', 'gate'],
    gold: 45, food: 50, garrison: 80, defense: 20, growth: 24, desc: '灰狼家最後の砦。壁より先に屋根を直したい。', trick: '崩れた石壁を敵の頭上に落とす', aliases: ['灰狼砦', '自拠点', '本拠'] },
  { id: 'ferry', name: '霧の渡し', owner: 'banquet', terrain: 'swamp', icon: 'ferry', x: 58, y: 66, links: ['fort', 'port', 'mine', 'gate'],
    gold: 40, food: 35, garrison: 130, defense: 15, growth: 34, desc: '年中霧の晴れない渡し場。密輸品と水死体がよく流れ着く。', trick: '霧と泥に敵を誘い込む', aliases: ['霧の渡し', '渡し'] },
  { id: 'port', name: '夜宴港', owner: 'banquet', terrain: 'port', icon: 'port', x: 26, y: 32, links: ['ferry', 'forest'],
    gold: 80, food: 30, garrison: 210, defense: 30, growth: 52, desc: '眠らない歓楽の港。ここで買えないのは誠意だけ。', trick: '荷揚げ用の大樽を転がす', aliases: ['夜宴港', '港'] },
  { id: 'forest', name: '蒼牙の森', owner: 'fang', terrain: 'forest', icon: 'forest', x: 76, y: 20, links: ['port', 'mine'],
    gold: 25, food: 75, garrison: 230, defense: 25, growth: 68, desc: '獣の民が暮らす大樹海。迷った者は餌か友人になる。', trick: '獣道から樹上に回り込む', aliases: ['蒼牙の森', '森', '樹海'] },
  { id: 'mine', name: '骨鉱山', owner: 'coffin', terrain: 'mine', icon: 'mine', x: 104, y: 50, links: ['ferry', 'forest', 'castle', 'gate'],
    gold: 65, food: 15, garrison: 180, defense: 30, growth: 22, desc: '魔王の肋骨を掘り出す鉱山。坑夫の半分はもう死んでいる。', trick: '坑道を崩して落盤を起こす', aliases: ['骨鉱山', '鉱山', '坑道'] },
  { id: 'gate', name: '赤土の関', owner: 'crimson', terrain: 'gorge', icon: 'gate', x: 92, y: 96, links: ['fort', 'ferry', 'mine', 'cathedral'],
    gold: 40, food: 40, garrison: 150, defense: 35, growth: 28, desc: '峡谷を塞ぐ異端審問の関所。通行料は懺悔ひとつ。', trick: '崖上から岩を落とす', aliases: ['赤土の関', '関所', '関'] },
  { id: 'cathedral', name: '聖火大聖堂', owner: 'crimson', terrain: 'cathedral', icon: 'cathedral', x: 150, y: 92, links: ['gate', 'castle'],
    gold: 60, food: 45, garrison: 260, defense: 40, growth: 56, desc: '消えない炎を祀る紅蓮教国の聖地。夏は地獄のように暑い。', trick: '聖火の燭台を引き倒す', aliases: ['聖火大聖堂', '大聖堂', '聖堂', '教会'] },
  { id: 'castle', name: '鉄棺城', owner: 'coffin', terrain: 'castle', icon: 'castle', x: 150, y: 30, links: ['mine', 'cathedral'],
    gold: 75, food: 40, garrison: 320, defense: 55, growth: 44, desc: '無数の棺を積み上げた黒鉄の巨城。骸冠の最大の欠片が眠る。', trick: '積まれた棺の山を崩す', aliases: ['鉄棺城', '帝都'] },
];

export const BASE: Record<string, BaseDef> = Object.fromEntries(BASES.map((b) => [b.id, b]));

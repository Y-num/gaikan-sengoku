/** 8つの街と、その特産品。街どうしの道、店の育ち方、鍛冶の癖 */
import type { Mod } from './types';

export interface Ware { id: string; name: string; town: string; price: number; desc: string; /** 1・3・6つ持つと、隊の全員に効く */ mod: string; tiers: [number, number, number] }
const w = (id: string, name: string, town: string, price: number, mod: string, tiers: Ware['tiers'], desc: string): Ware => ({ id, name, town, price, mod, tiers, desc });
export const WARES: Ware[] = [
  w('wool', '灰狼の羊毛', 'fort', 42, 'hpp', [2, 4, 7], '狼のうろつく丘で育った羊は、毛がかたく、あたたかい'),
  w('fish', '霧干しの魚', 'ferry', 38, 'heal', [6, 12, 20], '霧で干すと、半年たっても海の味がする'),
  w('honey', '月の蜜', 'forest', 58, 'dodge', [1, 2, 4], '夜だけ咲く花から、獣の民が集める'),
  w('spice', '夜市の香辛料', 'port', 66, 'gold', [8, 16, 30], 'ひとつまみで、安い肉が祝いの皿になる'),
  w('steel', '黒鋼', 'mine', 78, 'ward', [1, 2, 4], '骨の粉を混ぜて打つ。光を吸うほど黒い'),
  w('clay', '赤土の器', 'gate', 52, 'link', [3, 6, 10], '割れても、かけらどうしが合う'),
  w('oil', '聖油', 'cathedral', 84, 'spell', [3, 6, 11], '消えない炎の、いちばん下にたまる油'),
  w('glass', '夜の硝子', 'castle', 110, 'dmg', [2, 4, 7], 'のぞくと、向こうがわが夜になる'),
];
export const WARE: Record<string, Ware> = Object.fromEntries(WARES.map((x) => [x.id, x]));
export const wareTier = (n: number) => (n >= 6 ? 3 : n >= 3 ? 2 : n >= 1 ? 1 : 0);
/** 持っている特産品の効果 */
export const wareMods = (x: Record<string, number> | undefined): Mod[] => WARES.flatMap((a) => { const k = wareTier(x?.[a.id] ?? 0); return k ? [{ id: a.mod, n: a.tiers[k - 1]! }] : []; });

export interface Town { id: string; /** 街のひとことの特色 */ trait: string; ware: string; /** 地図での場所 */ x: number; y: number; roads: string[]; level: number; /** よそより高く買ってくれる品 */ wants: string[]; /** 刻印で付く効果 */ brand: { id: string; n: number }[]; /** 刻印の名 */ seal: string; /** 鍛冶の得意 */ smith: 'forge' | 'retune' | 'carve' | 'repair'; /** 店が5段になったときの、街からの贈り物 */ pride: Mod; prideName: string }
const t = (id: string, x: number, y: number, level: number, ware: string, trait: string, wants: string[], seal: string, brand: string, smith: Town['smith'], prideName: string, pride: Mod, roads: string[]): Town => ({ id, x, y, level, ware, trait, wants, seal, brand: brand.split(' ').map((s) => { const [k, n] = s.split('='); return { id: k!, n: Number(n) }; }), smith, prideName, pride, roads });
export const TOWNS: Town[] = [
  t('fort', 92, 176, 1, 'wool', '傭兵の街。刃を鍛えるのが安い', ['fish', 'steel'], '灰狼の刻印', 'dmg=8 str=4 s:beast=22', 'forge', '砦の鍵', { id: 'str', n: 5 }, ['ferry', 'forest', 'gate']),
  t('ferry', 46, 106, 1, 'fish', '船大工の街。武器の直しが安い', ['wool', 'clay'], '船頭の刻印', 'hp=26 regen=2 save=30', 'repair', '船頭の笛', { id: 'hpp', n: 6 }, ['fort', 'port']),
  t('forest', 168, 126, 2, 'honey', '獣の民の街。身軽になる細工が得意', ['glass', 'wool'], '蒼牙の刻印', 'crit=8 dodge=5 spd=4', 'carve', '森の名前', { id: 'dodge', n: 4 }, ['fort', 'mine', 'port']),
  t('port', 104, 50, 3, 'spice', '眠らない商いの街。品ぞろえがよい', ['oil', 'honey'], '夜宴の刻印', 'luck=14 first=20 link=10', 'retune', '夜会の席', { id: 'luck', n: 15 }, ['ferry', 'forest', 'cathedral']),
  t('mine', 246, 158, 3, 'steel', '鉱夫の街。高い段まで鍛えられる', ['spice', 'fish'], '黒鋼の刻印', 'ward=6 vit=4 lp=10', 'forge', '坑夫のランタン', { id: 'ward', n: 5 }, ['forest', 'gate', 'castle']),
  t('gate', 196, 206, 3, 'clay', '関所の街。連携を助ける細工が得意', ['steel', 'honey'], '赤土の刻印', 'link=12 s:man=24 skl=4', 'carve', '通行の証', { id: 'link', n: 10 }, ['fort', 'mine']),
  t('cathedral', 204, 40, 4, 'oil', '祈りの街。魔法をのせる細工が得意', ['glass', 'clay'], '聖火の刻印', 'spell=14 heal=24 s:dead=26', 'retune', '灯守りの印', { id: 'spell', n: 12 }, ['port', 'castle']),
  t('castle', 302, 82, 5, 'glass', '夜の貴族の街。呪いと引きかえの力を彫る', ['oil', 'spice'], '鉄棺の刻印', 'drain=6 crit=11 rage=32', 'carve', '棺の合鍵', { id: 'dmg', n: 8 }, ['cathedral', 'mine']),
];
export const TOWN: Record<string, Town> = Object.fromEntries(TOWNS.map((x) => [x.id, x]));
export const TOWN_IDS = TOWNS.map((x) => x.id);
/** 店の段が上がる信用の量 */
export const TRUST_AT = [0, 25, 70, 150, 280] as const; export const SHOP_TOP = TRUST_AT.length;
export const shopLv = (trust: number) => TRUST_AT.filter((n) => trust >= n).length;
/** 5段にした街からの贈り物。ずっと隊に効く */
export const prideMods = (x: Record<string, number> | undefined): Mod[] => TOWNS.flatMap((q) => (shopLv(x?.[q.id] ?? 0) >= SHOP_TOP ? [q.pride] : []));
/** 道をいくつ通れば着くか */
export function roadOf(a: string, b: string): number { const d = new Map([[a, 0]]); const q = [a]; while (q.length) { const x = q.shift()!; for (const n of TOWN[x]?.roads ?? []) if (!d.has(n)) { d.set(n, d.get(x)! + 1); q.push(n); } } return d.get(b) ?? 9; }

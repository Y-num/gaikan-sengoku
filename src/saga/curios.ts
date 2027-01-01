/** 遺物。百層の迷宮の中だけで手に入り、その潜行が終わると消える。重ねるほど、隊の戦い方そのものが変わる */
import type { Game, Mod, Run } from './types';
import { clamp, rnd } from './rng';

/** 遺物が読む、隊のいまの様子 */
export type Holder = Pick<Game, 'run' | 'gold' | 'party'> & { dive?: Game['dive'] };
export interface Curio { id: string; name: string; /** 0=ありふれた 1=珍しい 2=秘宝 3=呪い */ rar: 0 | 1 | 2 | 3; /** この深さに着いたことがあると、出るようになる */ at: number; desc: string; pic: string; mods?: string | ((g: Holder) => string) }
const c = (id: string, name: string, rar: Curio['rar'], at: number, pic: string, desc: string, mods?: Curio['mods']): Curio => ({ id, name, rar, at, pic, desc, ...(mods ? { mods } : {}) });
const seats = (g: Holder) => g.party.length; const cleared = (g: Holder) => g.dive?.n ?? 0; const count = (g: Holder) => g.run?.curios.length ?? 0;
export const CURIOS: Curio[] = [
  c('whet', '研がれた月', 0, 0, 'moon', '与える傷+12%', 'dmg=12'), c('bark', '世界樹の皮', 0, 0, 'wood', '最大HP+15%', 'hpp=15'), c('shell', '亀王の甲', 0, 0, 'tough', '受ける傷−9%', 'ward=9'), c('quill', '先を読む羽ペン', 0, 0, 'lore', '旅の経験+35%。タレントが早くたまる', 'learn=35'), c('dice', '重いさいころ', 0, 0, 'orb', '良い品の出やすさ+35%', 'luck=35'),
  c('spur', '先駆けの拍車', 0, 0, 'swift', '1ターン目の傷+35%、素早さ+4', 'first=35 spd=4'), c('sickle', '終わりの鎌', 0, 0, 'moon', 'HP4割以下の敵への傷+40%', 'end=40'), c('reed', '息をする葦', 0, 0, 'water', '戦いの毎ターン、HPが3%もどる', 'regen=3'), c('lantern', '消えない灯', 0, 0, 'fire', 'どの層でも、灯・装置・宝箱がはじめから見えている'), c('glass', '重い砂時計', 0, 0, 'focus', 'どの層でも、期限が25%のびる'),
  c('loaf', '減らないパン', 0, 0, 'rest', '層を抜けるたび、HPがさらに25%もどる', 'p:breath=25'), c('scales', '商人の天秤', 0, 0, 'talk', '踊り場の店が3割引きになる', 'p:shop=30'),
  c('heart', '二つめの心臓', 1, 0, 'aid', '層を抜けるたび、全員のLPが1もどる'), c('cinder', '魔女の火種', 1, 0, 'fire', '魔法の傷+28%、魔力+4', 'spell=28 mag=4'), c('needle', '影縫いの針', 1, 0, 'focus', '層に入ったとき、敵ぜんぶのHPが15%減っている'), c('anvil', '歩く金床', 1, 0, 'build', '2層抜けるたび、持っている武器がすべて1段鍛えられる'),
  c('ledger', '利子の帳面', 1, 0, 'lore', '層を抜けるたび、手持ちのお金が2割増える（1度に200まで）'), c('mirror', '割れない鏡', 1, 0, 'orb', '示されるパネルの段が1つ上がる'), c('needle4', '四つ目の羅針', 1, 10, 'road', '踊り場の扉が1つ増える'), c('brush', '写しの筆', 1, 10, 'lore', '1人が得たタレントを、もう1人も得る'), c('chalice', '宴の杯', 1, 0, 'water', 'タレントを得るたび、全員のHPが2割もどる'),
  c('fang', '数える牙', 1, 0, 'skull', '抜けた層1つにつき、与える傷+2%（60%まで）', (g) => `dmg=${Math.min(60, cleared(g) * 2)}`), c('banner', '寄せ集めの旗', 1, 0, 'party', '隊の1人につき、与える傷+4%、受ける傷−2%', (g) => `dmg=${seats(g) * 4} ward=${seats(g) * 2}`), c('bell', '二つで一つのベル', 1, 0, 'ring', '連携2手目からの傷+24%', 'link=24'), c('lens', '見えすぎる眼鏡', 1, 20, 'focus', 'クリティカル+16%、ひらめき+8%', 'crit=16 spark=8'),
  c('feather', '不死鳥の羽', 2, 0, 'fire', '1度だけ、主人公が倒れても全員が立ち上がる'), c('sheath', '空の鞘', 2, 10, 'metal', '隊の空き1人につき、与える傷+16%、受ける傷−6%、最大HP+10%', (g) => { const n = Math.max(0, 5 - seats(g)); return `dmg=${n * 16} ward=${n * 6} hpp=${n * 10}`; }), c('fist', '黄金のこぶし', 2, 10, 'metal', '手持ちのお金25につき、与える傷+1%（50%まで）', (g) => `dmg=${clamp(Math.floor(g.gold / 25), 0, 50)}`), c('sceptre', '収集家の王笏', 2, 20, 'ring', '持っている遺物1つにつき、与える傷+4%、最大HP+3%', (g) => `dmg=${count(g) * 4} hpp=${count(g) * 3}`),
  c('wing', '灰の翼', 2, 20, 'swift', 'どの層でも、はじめの8ターンは空を飛べる'), c('echo', 'こだまの刃', 2, 30, 'metal', '20%でもう一度当たる', 'twin=20'), c('leech', '赤い根', 2, 30, 'wood', '与えた傷の10%を吸う', 'drain=10'), c('shade', '王の影法師', 2, 40, 'skull', '最大LP+2。1度の戦いに1回、LP1で踏みとどまる', 'lpmax=2 grit=1'), c('loom', '運命の織機', 2, 50, 'orb', '示されるタレントが4枚になり、引き直しが2回増える', 'p:card=1 p:again=2'),
  c('thorn', '茨の冠', 3, 0, 'ring', '与える傷+45%、クリティカル+12%。層を抜けるたび、だれか1人のLPが1減る', 'dmg=45 crit=12'), c('eye', '硝子の目', 3, 0, 'focus', 'クリティカル+35%。受ける傷+18%', 'crit=35 ward=-18'), c('lead', '鉛の靴', 3, 10, 'tough', '受ける傷−20%、最大HP+20%。どの層でも、期限が20%短い', 'ward=20 hpp=20'), c('candle', '黒い蝋燭', 3, 10, 'fire', '魔法の傷+45%、与える傷+18%。層を抜けても、HPがもどらない', 'spell=45 dmg=18'), c('grin', '笑う仮面', 3, 20, 'skull', '良い品の出やすさ+80%、得るお金+60%。どの層にも、エリートが多く出る', 'luck=80 gold=60'),
];
export const CURIO: Record<string, Curio> = Object.fromEntries(CURIOS.map((x) => [x.id, x])); export const CURIO_RANK = ['遺物', '珍しい遺物', '秘宝', '呪われた遺物'];
export const hasCurio = (g: { run?: Run }, id: string) => !!g.run && g.run.curios.includes(id) && !g.run.spent.includes(id);
const parse = (s: string): Mod[] => s.split(' ').filter(Boolean).map((x) => { const i = x.lastIndexOf('='); return { id: x.slice(0, i), n: Number(x.slice(i + 1)) }; }).filter((m) => m.n !== 0);
/** 持っている遺物の効き目を足し合わせる */
export const curioMods = (g: Holder): Mod[] => (g.run ? g.run.curios.filter((id) => !g.run!.spent.includes(id)).flatMap((id) => { const m = CURIO[id]!.mods; return m ? parse(typeof m === 'string' ? m : m(g)) : []; }) : []);
/** 遺物を n つ示す。fine なら、ありふれた物は出ない */
export function dealCurios(run: Run, n: number, fine = false, not: string[] = []): string[] {
  const out: string[] = []; const pool = CURIOS.filter((x) => x.at <= run.know && !run.curios.includes(x.id) && !not.includes(x.id) && !(fine && x.rar === 0));
  while (out.length < n && out.length < pool.length) { const o = pool.filter((x) => !out.includes(x.id)); const w = o.map((x) => [10, 6, fine ? 5 : 2.4, 1.6][x.rar]!); let r = rnd() * w.reduce((a, b) => a + b, 0); out.push(o[Math.max(0, w.findIndex((v) => (r -= v) <= 0))]!.id); } return out;
}

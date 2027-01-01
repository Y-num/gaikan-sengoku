/** 百層の迷宮「骸の大穴」。層の番号から、土地・主・しきたり・強さが決まる。同じ層はいつも同じ依頼になる */
import type { Tale, Twist } from './types';
import { PLACES } from './places';
import { FOES } from './foes';
import { TWIST } from './cells';
import { HAPPENINGS } from './happenings';
import { mulberry32 } from './rng';

export const FLOORS = 100; export const ZONE = 10;
export const zoneOf = (n: number) => Math.min(9, Math.floor((n - 1) / ZONE));
export const zonePlace = (z: number) => PLACES[`z${z}`]!;
const LORDS: { foes: string[]; name: string; line: string; end: string }[] = [
  { foes: ['B:alpha'], name: 'ダイアウルフ', line: '縦穴の底で、群れの長が待っていた。', end: '狼が去ったあと、下へつづく階段から、しめった風が上がってきた。' },
  { foes: ['B:king'], name: 'キングクラブ', line: '沼のまん中が、ゆっくりともり上がる。', end: '水が引き、沼の底に、石の扉があらわれた。' },
  { foes: ['B:bruno'], name: '沈んだ元締め', line: '「死んでからのほうが、もうかるんでな」　金の面が、灯の下で笑った。', end: '面がころがり、その下には誰もいなかった。カジノの灯が、1つずつ消えていく。' },
  { foes: ['B:bear'], name: '森の王グリズリー', line: '森じゅうの音が、いっせいに止まった。', end: '森の王は背を向け、木々が左右に道をあけた。' },
  { foes: ['B:golem', 'golem'], name: '坑道のコロッサス', line: '柱だと思っていたものが、頭を下げてこちらをのぞきこむ。', end: '岩はただの岩にもどった。その背中に、下へのはしごが彫ってあった。' },
  { foes: ['B:balthazar', 'acolyte'], name: '焼け残りの審問官', line: '「弁明は聞いた。百年前にな」', end: '法衣だけが、熱い風にのって上へ飛んでいった。' },
  { foes: ['B:drake'], name: 'フロストドラゴン', line: '氷の壁の奥で、片目が開く。', end: '竜はひとつ息をはき、もう一度、長い眠りについた。' },
  { foes: ['B:ignacia', 'zealot'], name: 'さかさの聖女', line: '天井から、祈りの声が降ってくる。', end: '鐘が床に落ちて、はじめて正しい音を立てた。' },
  { foes: ['B:gardrik'], name: '棺帝の影', line: '「二度死んだ者に、三度目を教えよ」', end: '影は玉座にしみこみ、ただのしみになった。ここより下は、地図がない。' },
  { foes: ['B:maw'], name: '奈落の顎アビス', line: '底だと思っていた床が、まばたきをした。', end: '大穴は、ゆっくりと口を閉じた。見上げると、百層ぶんの闇のむこうに、針の先ほどの空があった。' },
];
const TWISTS: Twist[] = ['calm', 'beasts', 'hoard', 'wood', 'fog', 'swarm', 'market', 'flood', 'trap', 'storm', 'dark', 'fire', 'ice', 'warp']; const FROM: Partial<Record<Twist, number>> = { wood: 3, fog: 5, flood: 7, storm: 9, dark: 12, swarm: 8, trap: 6, fire: 21, ice: 31, warp: 41 };
const OPEN = ['階段を下りると、前の層の音が聞こえなくなった。', '壁に、先に来た誰かの字で「引き返せ」とある。字はそこで終わっている。', '石段が、とちゅうから生きもののようにあたたかい。', '灯をかざすと、闇のほうが一歩さがった。', '下から風が吹いてくる。底のある穴の風ではない。', '床に、まだ新しい足あとがある。戻ってきた跡はない。'];
const CLOSE = ['下へつづく階段が見つかった。', '壁に印をきざみ、いったん地上へもどった。', '帰り道は、来たときより短く感じた。', '拾ったものを数えながら、ロープのはしごを登った。'];
/** その層の敵の強さ。物語の同じ手ごわさの敵を1とした倍率 */
export const powerAt = (n: number, trial = 0) => (0.95 + 0.11 * (n - 1)) * (1 + trial * 0.16);
export const isLord = (n: number) => n % ZONE === 0;
export function floorTale(n: number, trial = 0): Tale {
  const r = mulberry32(n * 7919 + 13); const one = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)]!; const z = zoneOf(n); const p = zonePlace(z); const lord = n % ZONE === 0 ? LORDS[z]! : null;
  const rank = Math.min(6, 1 + Math.floor(n / 14)); const twist = lord ? undefined : n === 1 ? ('calm' as Twist) : one(TWISTS.filter((t) => (FROM[t] ?? 1) <= n)); const tw = twist ? TWIST[twist] : null; const size = lord ? 6 + Math.floor(z / 4) : 4 + Math.floor(r() * 3) + Math.floor(n / 34);
  const kind = lord ? 'boss' : one(['reach', 'reach', 'gather', 'boss'] as const); const pack = [...p.foes].filter((f) => FOES[f]!.rank <= rank + 1); const lead = one(pack.length ? pack : p.foes); const need = 2;
  const goal: Tale['goal'] = lord ? { kind, text: `${lord.name}をたおす`, foes: lord.foes, lines: [[null, lord.line]] } : kind === 'boss' ? { kind, text: `奥にいる${FOES[lead]!.name}の群れをたおす`, foes: [lead, one(pack.length ? pack : p.foes), lead].slice(0, n < 12 ? 2 : 3) } : kind === 'gather' ? { kind, text: `宝箱から階段の鍵を${need}つ集め、奥へ向かう`, need } : { kind, text: '下への階段までたどり着く' };
  return { id: `floor-${n}`, title: lord ? `第${n}層　${lord.name}` : `第${n}層　${tw!.name}`, place: p.id, rank, size, turns: Math.round((size * 6.8 + 13) * (kind === 'gather' ? 1.6 : kind === 'reach' ? 0.95 : 1.05)), brief: lord ? `${p.name}の主が待つ。` : `${tw!.desc}。`, open: [[null, one(OPEN)]], events: r() < 0.75 || lord ? [HAPPENINGS[Math.floor(r() * HAPPENINGS.length)]!] : [], goal, close: [[null, lord ? lord.end : one(CLOSE)]], main: false, gold: Math.round((50 + n * 6) * (lord ? 3 : 1) * (1 + trial * 0.2)), floor: n, power: powerAt(n, trial), ...(trial ? { trial } : {}), ...(twist ? { twist } : {}) };
}
/** マスのレベルを決める手ごわさ。深い層ほど、5を超えるマスも出る */
export const rewardRank = (n: number) => 1 + n * 0.085;
export const bestDepth = (deep: number) => Math.min(FLOORS, deep + 1);

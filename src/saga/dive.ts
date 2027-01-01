/** 連続踏破。層を果たすたびに、地上へ帰るか、タレントを残したまま下りるかを選ぶ。続けるほど分け前は増えるが、倒れると半分になる */
import type { DoorId, Game, Tale } from './types';
import { FLOORS, floorTale, isLord } from './depths';
import { MATS } from './goods';
import { TWIST } from './cells';
import { makeTrip } from './board';
import { bestMod, needXp } from './gifts';
import { sheetOf } from './grow';
import { chance, clamp, pick, shuffle } from './rng';
import { ALL_KINDS, KINDS } from './kinds';
import { addBook } from './learn';
import { find, own, weaponName } from './gear';

/** 何層目かで決まる、分け前の倍率。戦いをやり直すと1倍にもどる */
export const PACE = 0.25; export const paceOf = (n: number, cut = false) => (cut ? 1 : 1 + PACE * Math.min(12, Math.max(0, n - 1)));
/** 続けた層ごとに、敵が強くなる割合 */
export const chaseOf = (n: number) => 0.06 * n + 0.008 * n * n;
export const TRIAL_MAX = 10;
/** 層の名声。はじめての層と主は多く、試練の段で増える */
export const fameOf = (floor: number, fresh: boolean, trial = 0) => Math.max(1, Math.round(((isLord(floor) ? 8 : 2) + floor / 12) * (fresh ? 1 : 0.5) * (1 + trial * 0.4)));

export interface Door { id: DoorId; name: string; desc: string; mark: string; /** 次の層の盤を変える */ bend?: (t: Tale) => void; /** 下りる前に働く */ act?: (g: Game) => string | void }
const team = (g: Game) => g.party.map((id) => g.members[id]!);
const twist = (t: Tale, id: 'hoard' | 'market' | 'fog' | 'calm') => { if (t.floor && !isLord(t.floor)) t.title = `第${t.floor}層　${TWIST[id].name}`; t.twist = id; };
export const DOORS: Record<DoorId, Door> = {
  rest: { id: 'rest', name: '泉の扉', mark: 'water', desc: '全員のHPが満ち、LPが2もどる', act: (g) => { for (const m of team(g)) { const s = sheetOf(m); m.hp = s.max; m.lp = Math.min(s.maxLp, m.lp + 2); } } },
  gift: { id: 'gift', name: 'タレントの扉', mark: 'focus', desc: '下りてすぐ、タレントを1つ選べる', act: (g) => { const c = g.dive!; c.xp = Math.max(c.xp, needXp({ lv: c.lv })); } },
  hoard: { id: 'hoard', name: '宝の扉', mark: 'chest', desc: '次の層に宝箱が増える。罠も増える', bend: (t) => twist(t, 'hoard') },
  fierce: { id: 'fierce', name: 'エリートの扉', mark: 'skull', desc: 'エリートの敵が多く出る。その層の名声が2倍', bend: (t) => { t.fierce = true; } },
  smith: { id: 'smith', name: '鍛冶の扉', mark: 'build', desc: '武器がすべて直る', act: (g) => { for (const w of g.weapons) w.dur = w.top; } },
  short: { id: 'short', name: '近道の扉', mark: 'road', desc: '次の層が短くなる', bend: (t) => { t.size = Math.max(4, t.size - 2); } },
  supply: { id: 'supply', name: '倉庫の扉', mark: 'tool', desc: 'ポーション2つと、素材をひととおりもらう', act: (g) => { g.bag.salve += 2; for (const m of MATS) g.bag[m] += 1; } },
  dark: { id: 'dark', name: '暗がりの扉', mark: 'moon', desc: '先が見えにくい。その層のお金が3倍', bend: (t) => { twist(t, 'fog'); t.gold *= 3; } },
  lamp: { id: 'lamp', name: '灯の扉', mark: 'fire', desc: '次の層の灯・装置・宝箱が、はじめから見えている', bend: (t) => { t.bright = true; } },
  wager: { id: 'wager', name: '賭けの扉', mark: 'orb', desc: '五分五分で、預けた分け前のお金と名声が1.6倍か、6割になる', act: (g) => { const c = g.dive!; const win = chance(0.5); const k = win ? 1.6 : 0.6; c.gold = Math.round(c.gold * k); c.fame = Math.round(c.fame * k); return win ? '賭けに勝った。分け前が1.6倍になった' : '賭けに負けた。分け前が6割に減った'; } },
  peddler: { id: 'peddler', name: '行商の扉', mark: 'charm', desc: '預けたお金の3割とひきかえに、良い品を1つもらう', act: (g) => { const c = g.dive!; const n = Math.round(c.gold * 0.3); c.gold -= n; const w = own(g, find(Math.min(8, 2 + Math.floor(c.floor / 14)), 2 + c.floor / 10, { min: 2, luck: bestMod(g, 'luck') })); return `お金${n}を払い、${weaponName(w)}を手に入れた`; } },
  pact: { id: 'pact', name: '契約の扉', mark: 'skull', desc: '次の層の敵が2割強い。その層のお金が2.5倍、エリートも出る', bend: (t) => { t.power = (t.power ?? 1) * 1.2; t.gold = Math.round(t.gold * 2.5); t.fierce = true; } },
  shelf: { id: 'shelf', name: '書庫の扉', mark: 'lore', desc: 'スキルブックを1冊もらい、全員のHPが2割もどる', act: (g) => { const k = pick(ALL_KINDS); addBook(g, k); for (const m of team(g)) { const s = sheetOf(m); m.hp = Math.min(s.max, Math.round(m.hp + s.max * 0.2)); } return `「${KINDS[k].name}」のスキルブックを手に入れた`; } },
  calm: { id: 'calm', name: '静かな扉', mark: 'rest', desc: '次の層の敵が減る', bend: (t) => twist(t, 'calm') },
};
export const DOOR_IDS = Object.keys(DOORS) as DoorId[];
/** 次の層の扉を3つ選ぶ。傷ついているときは、泉がかならず混じる */
export function dealDoors(g: Game): DoorId[] { const worn = team(g).some((m) => m.lp < sheetOf(m).maxLp * 0.5); const o = shuffle(DOOR_IDS.filter((d) => d !== 'rest' || !worn)); return worn ? shuffle(['rest' as DoorId, ...o.slice(0, 2)]) : o.slice(0, 3); }
/** 扉をくぐって、次の層へ。タレントと経験はそのまま。HPは少しだけもどる */
export function descend(g: Game, door: DoorId): boolean {
  const c = g.dive; if (!c?.doors?.includes(door) || c.floor >= FLOORS) return false; const d = DOORS[door]; const heal = 0.25 + bestMod(g, 'p:breath') / 100;
  for (const m of team(g)) { const s = sheetOf(m); m.lp = Math.max(1, m.lp); m.hp = clamp(Math.round(m.hp + s.max * heal), 1, s.max); m.used = {}; } delete c.word; const word = d.act?.(g); if (word) c.word = word; const tale = floorTale(c.floor + 1, c.trial); tale.power! *= 1 + chaseOf(c.n); d.bend?.(tale); g.trip = makeTrip(tale, bestMod(g, 'luck')); g.trip.xp = c.xp; g.trip.lv = c.lv; delete c.doors; return true;
}
/** 途中で倒れたり、日が暮れたりしたときに持ち帰れる割合 */
export const salvageRate = (g: Game) => 0.5 + bestMod(g, 'p:rope') / 100;

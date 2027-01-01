/** 迷宮の扉。層を抜けるたびに、次の層への道が示される。扉は、次の層の中身を変えるか、くぐる前か抜けた後に何かを渡す */
import type { DoorId, Game, Run, Tale } from './types';
import { isLord } from './depths';
import { MATS } from './goods';
import { TWIST } from './cells';
import { bestMod, needXp } from './gifts';
import { sheetOf } from './grow';
import { chance, pick } from './rng';
import { ALL_KINDS, KINDS } from './kinds';
import { addBook } from './learn';
import { find, own, refit, temper, weaponName } from './gear';
import { nameOf } from './people';

/** 何層目かで決まる、持ち帰る分け前の倍率 */
export const PACE = 0.25; export const paceOf = (n: number) => 1 + PACE * Math.min(12, Math.max(0, n - 1));
export const TRIAL_MAX = 10;
/** 層の名声。はじめての層と主は多く、試練の段で増える */
export const fameOf = (floor: number, fresh: boolean, trial = 0) => Math.max(1, Math.round(((isLord(floor) ? 8 : 2) + floor / 12) * (fresh ? 1 : 0.5) * (1 + trial * 0.4)));

export interface Door { id: DoorId; name: string; desc: string; mark: string; /** 次の層の盤を変える */ bend?: (t: Tale) => void; /** 下りる前に働く。知らせがあれば返す */ act?: (g: Game) => string | void; /** 次の踊り場で渡すもの */ owed?: Run['owed']; /** 出てよいときだけ */ when?: (g: Game) => boolean }
const team = (g: Game) => g.party.map((id) => g.members[id]!); const all = (g: Game) => { for (const m of Object.values(g.members)) refit(g, m); };
const twist = (t: Tale, id: 'hoard' | 'market' | 'fog' | 'calm') => { if (t.floor && !isLord(t.floor)) t.title = `第${t.floor}層　${TWIST[id].name}`; t.twist = id; };
const heal = (g: Game, r: number, lp = 0) => { for (const m of team(g)) { const s = sheetOf(m); m.hp = Math.min(s.max, Math.round(m.hp + s.max * r)); m.lp = Math.min(s.maxLp, m.lp + lp); } };
const good = (g: Game, min = 2) => { const c = g.dive!; return own(g, find(Math.min(8, 2 + Math.floor(c.floor / 14)), 2 + c.floor / 10, { min, luck: bestMod(g, 'luck') })); };
/** 名のない扉の中身。良いことも、悪いこともある */
const VEIL: ((g: Game) => string)[] = [
  (g) => { heal(g, 1, 2); return '扉の先は、あたたかい湯がわく部屋だった。全員のHPが満ち、LPが2もどった'; }, (g) => { const n = 120 + g.dive!.floor * 12; g.gold += n; return `だれかの隠し金だった。お金${n}を手に入れた`; }, (g) => { const w = good(g, 3); return `台座に、品が1つ置かれていた。${weaponName(w)}を手に入れた`; },
  (g) => { for (const m of team(g)) m.hp = Math.max(1, Math.round(m.hp * 0.5)); g.run!.owed = 'curio'; return '床が抜けた。全員のHPが半分になったが、落ちた先で何かが光っている'; }, (g) => { const n = Math.round(g.gold * 0.5); g.gold -= n; return n ? `暗がりで、財布を切られた。お金${n}を失った` : '暗がりで、だれかが舌打ちした'; }, (g) => { g.dive!.xp += needXp({ lv: g.dive!.lv }) * 2; return '壁いっぱいの字が、頭に流れこんできた。タレントが2つ選べる'; },
  (g) => { const c = g.dive!; c.gold = Math.round(c.gold * 1.4); return '持ち帰る袋が、いつのまにか重くなっていた。預けたお金が1.4倍になった'; }, (g) => { const m = pick(team(g)); m.lp = Math.max(1, m.lp - 1); return `冷たい手が、${nameOf(m.id)}の肩にふれた。LPが1減った`; },
];
export const DOORS: Record<DoorId, Door> = {
  curio: { id: 'curio', name: '遺物の扉', mark: 'orb', desc: '抜けると、遺物を3つから1つ選べる。次の層の敵が1割強く、エリートも出る', owed: 'curio', bend: (t) => { t.power = (t.power ?? 1) * 1.1; t.fierce = true; } },
  ally: { id: 'ally', name: '仲間の扉', mark: 'party', desc: '抜けた先で、隊に入りたい者と会える', owed: 'ally', when: (g) => g.party.length < 5 },
  revive: { id: 'revive', name: 'よみがえりの扉', mark: 'aid', desc: '倒れた仲間が1人、HPとLPを半分にしてもどってくる', when: (g) => g.run!.lost.length > 0 && g.party.length < 5, act: (g) => { const id = pick(g.run!.lost); const m = g.members[id]!; g.run!.lost = g.run!.lost.filter((x) => x !== id); g.party.push(id); all(g); const s = sheetOf(m); m.hp = Math.round(s.max / 2); m.lp = Math.max(1, Math.ceil(s.maxLp / 2)); return `${nameOf(id)}が、闇の中から歩いてもどってきた`; } },
  altar: { id: 'altar', name: 'いけにえの扉', mark: 'skull', desc: '全員のLPが1減る。抜けると、遺物を3つから1つ選べる', owed: 'curio', when: (g) => team(g).every((m) => m.lp >= 3), act: (g) => { for (const m of team(g)) m.lp -= 1; } },
  veil: { id: 'veil', name: '名のない扉', mark: 'focus', desc: '何が起きるかは、くぐるまでわからない', act: (g) => pick(VEIL)(g) },
  rest: { id: 'rest', name: '泉の扉', mark: 'water', desc: '全員のHPが満ち、LPが2もどる', act: (g) => heal(g, 1, 2) },
  gift: { id: 'gift', name: 'タレントの扉', mark: 'focus', desc: '下りてすぐ、タレントを1つ選べる', act: (g) => { const c = g.dive!; c.xp += needXp({ lv: c.lv }); } },
  hoard: { id: 'hoard', name: '宝の扉', mark: 'chest', desc: '次の層に宝箱が増える。罠も増える', bend: (t) => twist(t, 'hoard') },
  fierce: { id: 'fierce', name: 'エリートの扉', mark: 'skull', desc: 'エリートの敵が多く出る。その層の名声が2倍', bend: (t) => { t.fierce = true; } },
  smith: { id: 'smith', name: '鍛冶の扉', mark: 'build', desc: '武器がすべて直り、身につけた武具が1段鍛えられる', act: (g) => { for (const w of g.weapons) w.dur = w.top; const on = team(g).flatMap((m) => [...m.arms, ...m.wear]); for (const w of [...g.weapons, ...g.wears]) if (on.includes(w.id)) temper(w); all(g); } },
  short: { id: 'short', name: '近道の扉', mark: 'road', desc: '次の層が短くなる', bend: (t) => { t.size = Math.max(4, t.size - 2); } },
  supply: { id: 'supply', name: '倉庫の扉', mark: 'tool', desc: 'ポーション2つと、素材をひととおりもらう', act: (g) => { g.bag.salve += 2; for (const m of MATS) g.bag[m] += 1; } },
  dark: { id: 'dark', name: '暗がりの扉', mark: 'moon', desc: '先が見えにくい。その層の持ち帰るお金が3倍', bend: (t) => { twist(t, 'fog'); t.gold *= 3; } },
  lamp: { id: 'lamp', name: '灯の扉', mark: 'fire', desc: '次の層の灯・装置・宝箱が、はじめから見えている', bend: (t) => { t.bright = true; } },
  wager: { id: 'wager', name: '賭けの扉', mark: 'orb', desc: '五分五分で、預けた分け前のお金と名声が1.6倍か、6割になる', act: (g) => { const c = g.dive!; const win = chance(0.5); const k = win ? 1.6 : 0.6; c.gold = Math.round(c.gold * k); c.fame = Math.round(c.fame * k); return win ? '賭けに勝った。分け前が1.6倍になった' : '賭けに負けた。分け前が6割に減った'; } },
  peddler: { id: 'peddler', name: '行商の扉', mark: 'charm', desc: '預けたお金の3割とひきかえに、良い品を1つもらう', act: (g) => { const c = g.dive!; const n = Math.round(c.gold * 0.3); c.gold -= n; const w = good(g); return `お金${n}を払い、${weaponName(w)}を手に入れた`; } },
  pact: { id: 'pact', name: '契約の扉', mark: 'skull', desc: '次の層の敵が2割強く、エリートも出る。その層の持ち帰るお金が2.5倍', bend: (t) => { t.power = (t.power ?? 1) * 1.2; t.gold = Math.round(t.gold * 2.5); t.fierce = true; } },
  shelf: { id: 'shelf', name: '書庫の扉', mark: 'lore', desc: 'スキルブックを1冊もらい、全員のHPが2割もどる', act: (g) => { const k = pick(ALL_KINDS); addBook(g, k); heal(g, 0.2); return `「${KINDS[k].name}」のスキルブックを手に入れた`; } },
  calm: { id: 'calm', name: '静かな扉', mark: 'rest', desc: '次の層の敵が減る', bend: (t) => twist(t, 'calm') },
};
export const DOOR_IDS = Object.keys(DOORS) as DoorId[];
/** 途中で倒れたときに持ち帰れる割合 */
export const salvageRate = (g: Game) => 0.5 + bestMod(g, 'p:rope') / 100;

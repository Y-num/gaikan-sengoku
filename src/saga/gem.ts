/** 結晶の術。魔物を結晶にすることから始まり、使いこみ、研究を重ねた者だけが、人へ、街へと手をのばせる */
import type { Dark, Elem, Fighter, Game, GemSize, Grade, ItemId, Kind, Member, PlantId, Rite, Soul, Stat } from './types';
import { ELEMS, KINDS, STAT, STATS } from './kinds';
import { FOES } from './foes';
import { ITEMS } from './goods';
import { GEM, LORE_TOP, PLANT_TOP, SIZES, addHeat, blankDark, darkOf, gemPts, heatOf, isGlass, lifeOf, loreOf, payGems, plantOf } from './dark';
import { addMote } from './lab';
import { sheetOf, skillOf } from './grow';
import { KNOW_MAX, knows as skilled, learn } from './learn';
import { nameOf, PERSON } from './people';
import { KIN, adult, kinOf, townOfKin } from './kin';
import { partWith } from './heart';
import { SEAT, topSeat } from './tower';
import { townName } from './towns';
import { check, type Check } from './trip';
import { clamp, hashPick, pick } from './rng';
import { refit } from './gear';

const won = (x: Grade) => x === 'great' || x === 'good';
/** 結果。up は、ついでに知らせること */
export interface Deed { ok: boolean; boom?: boolean; text: string; up?: string | null }
const deny = (text: string): Deed => ({ ok: false, text });

/* ───── 研究 ───── */
export interface Lore { name: string; gives: string; /** 要る位 */ seat: number; diff: number; pts: number; motes: number; gold: number; need: Partial<Dark['n']>; plant?: Partial<Record<PlantId, number>>; /** 研究に使いきる人の結晶 */ souls?: number }
export const LORES: Lore[] = [
  { name: '結晶の書', gives: '弱らせた魔物を、戦いの中で結晶にできる', seat: 2, diff: 2, pts: 0, motes: 3, gold: 400, need: { brew: 4 } },
  { name: '大きな器', gives: '主も結晶にできる。魔物が結晶になりやすくなる', seat: 2, diff: 3, pts: 12, motes: 5, gold: 900, need: { gem: 10 }, plant: { furnace: 1 } },
  { name: '人の器', gives: '仲間も、町の人も、結晶にできる', seat: 3, diff: 5, pts: 45, motes: 10, gold: 3500, need: { gem: 40, king: 2 }, plant: { furnace: 3, cellar: 1 } },
  { name: '魂のたたみ方', gives: '人を結晶にする支度が、1日に2つ進む', seat: 3, diff: 5, pts: 70, motes: 14, gold: 6000, need: { soul: 2 }, plant: { furnace: 4, cellar: 2 } },
  { name: '街を閉じる式', gives: '街をまるごと結晶にできる', seat: 3, diff: 6, pts: 120, motes: 20, gold: 12000, need: { soul: 6 }, plant: { furnace: 5, vat: 3, cellar: 3 }, souls: 2 },
];
const DID: Record<keyof Dark['n'], string> = { gem: '結晶にした魔物', king: '結晶にした主', soul: '結晶にした人', brew: '錬金と魔法の研究', glass: '結晶にした街' };
/** 研究に要る数。錬金には、つくった魔法も数える */
export const didOf = (g: Game, k: keyof Dark['n']) => (g.dark?.n[k] ?? 0) + (k === 'brew' ? Object.keys(g.lab.made).length : 0);
export const nextLore = (g: Game): Lore | null => LORES[loreOf(g)] ?? null;
/** 蒸留器があると、研究も支度も安くすむ */
const thrift = (g: Game) => 1 - plantOf(g, 'still') * 0.1;
/** 要るもの。[名前, いま, 要る数] */
export type Need = [name: string, have: number, need: number];
const motesNeed = (g: Game, n: number): Need => ['5つの魔素 それぞれ', Math.min(...ELEMS.map((e) => g.lab.motes[e])), n];
const plantsNeed = (g: Game, p: Partial<Record<PlantId, number>> = {}): Need[] => (Object.keys(p) as PlantId[]).map((k) => [PLANTS[k].name, plantOf(g, k), p[k]!]);
export function loreNeeds(g: Game, x: Lore): Need[] {
  return [...(Object.keys(x.need) as (keyof Dark['n'])[]).map((k): Need => [DID[k], didOf(g, k), x.need[k]!]), ...plantsNeed(g, x.plant), ...(x.souls ? [['使いきる人の結晶', spareSouls(g).length, x.souls] as Need] : []), ...(x.pts ? [['結晶の重さ', gemPts(g), x.pts] as Need] : []), motesNeed(g, Math.ceil(x.motes * thrift(g))), ['お金', g.gold, Math.round(x.gold * thrift(g))]];
}
export const short = (l: Need[]): string | null => { const x = l.find(([, a, b]) => a < b); return x ? `${x[0]}が足りない` : null; };
export const loreLack = (g: Game): string | null => { const x = nextLore(g); return !x ? 'もう究めた' : topSeat(g) < x.seat ? `塔の${SEAT[x.seat]}がいる` : short(loreNeeds(g, x)); };
/** 受けもつのは、塔の位のある仲間のうち、いちばん伝承にくわしい者 */
const sage = (g: Game): Member => { const all = Object.values(g.members); const t = all.filter((m) => m.tower); return (t.length ? t : all).reduce((a, b) => (skillOf(b, 'lore') > skillOf(a, 'lore') ? b : a)); };
const best = (g: Game, k: Kind, not?: string): string => Object.values(g.members).filter((m) => m.id !== not).reduce((a, b) => (skillOf(b, k) * 9 + sheetOf(b).stats[KINDS[k].stat] > skillOf(a, k) * 9 + sheetOf(a).stats[KINDS[k].stat] ? b : a)).id;
export const loreCheck = (g: Game): Check => check(g, 'lore', Math.max(0, (nextLore(g)?.diff ?? 1) - darkOf(g).tries), `「${nextLore(g)?.name ?? ''}」の研究`, sage(g).id);
const payMotes = (g: Game, n: number) => { for (const e of ELEMS) addMote(g, e, -n); };
/** しくじると、半分だけ失う。手がかりは残る */
export function research(g: Game, grade: Grade): Deed {
  const x = nextLore(g); const no = loreLack(g); if (!x || no) return deny(no ?? ''); const d = darkOf(g); const ok = won(grade); const k = ok ? 1 : 0.5;
  payGems(g, Math.floor(x.pts * k)); payMotes(g, Math.ceil(x.motes * thrift(g) * k)); g.gold -= Math.round(x.gold * thrift(g) * k);
  if (!ok) { d.tries = Math.min(4, d.tries + (grade === 'bomb' ? 2 : 1)); return { ok: false, boom: grade === 'bomb', text: grade === 'bomb' ? '紙の上の図が、ひとりでに閉じた。机ごと。' : '式は最後の1行で、ほどけた。どこでほどけたかは、わかった。' }; }
  for (const s of spareSouls(g).slice(0, x.souls ?? 0)) spend(g, s); d.tries = 0; d.lore = Math.min(LORE_TOP, d.lore + 1); return { ok: true, text: `「${x.name}」を読み解いた。${x.gives}。` };
}

/* ───── 魔物を結晶にする ───── */
/** 大きさ。強い相手ほど大きい */
export const sizeOf = (f: Pick<Fighter, 'boss' | 'rank' | 'elite'>): GemSize => (f.boss ? 'k' : f.rank + (f.elite ? 2 : 0) >= 5 ? 'l' : f.rank + (f.elite ? 2 : 0) >= 3 ? 'm' : 's');
/** この相手を結晶にできないときの理由 */
export function gemBar(g: Game, f: Fighter): string | null {
  const man = FOES[f.ref]?.sort === 'man'; if (loreOf(g) < 1) return '結晶の書がいる'; if (f.boss && man) return '人の主は結晶にできない'; if (man && loreOf(g) < 3) return '人の器がいる'; if (f.boss && loreOf(g) < 2) return '大きな器がいる'; return f.boss && f.hp / f.max > 0.4 ? 'もっと弱らせる' : null;
}
/** 結晶になる見込み。弱っているほど、炉が良いほど、使いこむほど上がる */
export function gemRate(g: Game, by: Member, f: Fighter): number {
  if (gemBar(g, f)) return 0; const gone = 1 - f.hp / f.max; const n = 0.04 + 0.72 * gone ** 1.5 + (f.ail.down || f.ail.stun ? 0.12 : 0) + plantOf(g, 'furnace') * 0.03 + (loreOf(g) - 1) * 0.05 + Math.max(skillOf(by, 'lore'), by.tower ? by.tower.rank + 1 : 0) * 0.02 + Math.min(0.12, (g.dark?.n.gem ?? 0) * 0.002) - f.rank * 0.025; return clamp(n * (f.boss ? 0.5 : 1), 0.02, 0.95);
}
export function addGem(g: Game, k: GemSize, n = 1) { darkOf(g).gems[k] += n; }
/** 結晶にした。大きさを返す */
export function catchGem(g: Game, f: Fighter): GemSize { const k = sizeOf(f); addGem(g, k); const d = darkOf(g); d.n.gem += 1; if (f.boss) d.n.king += 1; return k; }

/* ───── 結晶の使い道 ───── */
export const FEED_HP = 14; export const FEED_UP = 2;
/** 1人が取りこめる回数。研究が進むほど増える */
export const feedCap = (g: Game) => 4 + loreOf(g) * 3; export const fedOf = (m: Member) => m.gem?.n ?? 0; export const feedCost = (m: Member) => 4 + fedOf(m) * 2;
export type Gain = Stat | 'hp' | 'lp';
const grow = (g: Game, m: Member, k: Gain, n: number) => { const x = (m.gem ??= { n: 0, add: {} }); const was = sheetOf(m); x.add[k] = (x.add[k] ?? 0) + n; refit(g, m); const s = sheetOf(m); m.hp = clamp(m.hp + s.max - was.max, 1, s.max); m.lp = clamp(m.lp + s.maxLp - was.maxLp, 0, s.maxLp); };
export function feed(g: Game, id: string, k: Stat | 'hp'): Deed {
  const m = g.members[id]; if (!m) return deny('その仲間はいない'); if (fedOf(m) >= feedCap(g)) return deny('これ以上は取りこめない'); if (!payGems(g, feedCost(m))) return deny('結晶が足りない'); grow(g, m, k, k === 'hp' ? FEED_HP : FEED_UP); m.gem!.n += 1; return { ok: true, text: `${nameOf(id)}の${k === 'hp' ? '最大HP' : STAT[k].name}+${k === 'hp' ? FEED_HP : FEED_UP}` };
}
/** 売る。結晶の値は、どの街でもほとんど変わらない */
export const gemPrice = (k: GemSize) => GEM[k].gold;
export function sellGem(g: Game, k: GemSize, n = 1): Deed { const d = darkOf(g); const x = Math.min(n, d.gems[k]); if (x < 1) return deny('結晶がない'); d.gems[k] -= x; g.gold += GEM[k].gold * x; return { ok: true, text: `${GEM[k].name}を${x}つ売った。お金+${GEM[k].gold * x}` }; }
/** 魔素にもどす。蒸留器があるほど、たくさん取れる */
export const meltGain = (g: Game) => 2 + plantOf(g, 'still'); export const MELT = 2;
export function meltGem(g: Game, el: Elem): Deed { if (!payGems(g, MELT)) return deny('結晶が足りない'); addMote(g, el, meltGain(g)); return { ok: true, text: `${KINDS[el].name}の魔素+${meltGain(g)}` }; }

/* ───── 施設 ───── */
export interface Plant { name: string; what: (lv: number) => string; gold: number; pts: number; items: Partial<Record<ItemId, number>> }
export const PLANTS: Record<PlantId, Plant> = {
  furnace: { name: '結晶炉', what: (n) => `魔物が結晶になる見込み+${n * 3}%`, gold: 350, pts: 2, items: { iron: 2 } },
  vat: { name: '培養槽', what: (n) => `日ごとに${GEM.s.name}${n}つ${n >= 3 ? `、2日ごとに${GEM.m.name}1つ` : ''}`, gold: 500, pts: 6, items: { iron: 1, food: 2 } },
  still: { name: '蒸留器', what: (n) => `研究と支度の費用−${n * 10}%、結晶1度で魔素${2 + n}つ`, gold: 450, pts: 5, items: { iron: 1, log: 1 } },
  cellar: { name: '地下室', what: (n) => `人の結晶を${n * SOUL_PER}つまで置ける。支度のうわさ−${n * 20}%`, gold: 600, pts: 5, items: { log: 3 } },
  case: { name: '飾り棚', what: (n) => `人の結晶を${n * 2}つ飾れる。飾ると、隊の全員が力を受ける`, gold: 400, pts: 4, items: { log: 1, cloth: 1 } },
};
export const SOUL_PER = 4;
export const plantNeeds = (g: Game, id: PlantId): Need[] => { const p = PLANTS[id]; const n = plantOf(g, id) + 1; return [...(Object.keys(p.items) as ItemId[]).map((k): Need => [ITEMS[k].name, g.bag[k], p.items[k]! * n]), ['結晶の重さ', gemPts(g), p.pts * n * n], ['お金', g.gold, p.gold * n * n]]; };
const myHome = (g: Game, at = g.at) => !!g.life?.homes[at];
export const plantLack = (g: Game, id: PlantId): string | null => (plantOf(g, id) >= PLANT_TOP[id] ? 'いちばん上の段' : loreOf(g) < 1 ? '結晶の書がいる' : darkOf(g).base !== g.at ? '工房のある街で建てる' : short(plantNeeds(g, id)));
export function build(g: Game, id: PlantId): Deed { const no = plantLack(g, id); if (no) return deny(no); const p = PLANTS[id]; const n = plantOf(g, id) + 1; for (const k of Object.keys(p.items) as ItemId[]) g.bag[k] -= p.items[k]! * n; payGems(g, p.pts * n * n); g.gold -= p.gold * n * n; darkOf(g).plant[id] = n; return { ok: true, text: n === 1 ? `${p.name}を建てた。` : `${p.name}が${n}段になった。` }; }
/** 工房。自分の家の1つに構える。移すときは運び賃がかかる */
export const MOVE_COST = 500; export const baseCost = (g: Game) => (darkOf(g).base ? MOVE_COST : 0);
export function setBase(g: Game): Deed { const d = darkOf(g); if (!myHome(g)) return deny('この街に自分の家がない'); if (d.base === g.at) return deny('もうここにある'); if (d.rite) return deny('支度の途中では動かせない'); const c = baseCost(g); if (g.gold < c) return deny('お金が足りない'); g.gold -= c; const was = d.base; d.base = g.at; return { ok: true, text: was ? `工房を${townName(g.at)}へ移した。` : `${townName(g.at)}の家に、工房を構えた。` }; }

/* ───── 人を結晶にする ───── */
/** 人の結晶のうち、飾っていないもの */
export const spareSouls = (g: Game) => (g.dark?.souls ?? []).filter((x) => !x.show);
export const soulRoom = (g: Game) => plantOf(g, 'cellar') * SOUL_PER;
export const STEPS = ['連れ出す', '型をとる', '心をほどく', '結晶にする'] as const;
const MATE_STEP = '眠り薬を飲ませる';
export const stepName = (id: string, i: number) => (i === 0 && !KIN(id) ? MATE_STEP : STEPS[i]!);
export const isPerson = (g: Game, id: string) => !!g.members[id] || !!KIN(id);
const nameIn = (g: Game, id: string) => (g.members[id] ? nameOf(id) : kinOf(g, id)?.name ?? '');
/** 支度をはじめるのに要るもの。つくるほど重くなる */
export const riteNeeds = (g: Game): Need[] => { const n = didOf(g, 'soul'); return [...plantsNeed(g, { furnace: 3, cellar: 1 }), ['結晶の重さ', gemPts(g), Math.min(110, 32 + n * 9)], motesNeed(g, Math.ceil(6 * thrift(g))), ['お金', g.gold, Math.round((1200 + n * 200) * thrift(g))]]; };
/** だれを結晶にできるか。できないときの理由 */
export function riteLack(g: Game, id: string): string | null {
  const d = g.dark; if (loreOf(g) < 3) return '人の器がいる'; if (!d?.base) return '工房がいる'; if (d.rite) return 'ほかの支度の途中'; if (id === g.hero) return '自分は結晶にできない'; if (g.trip || g.run) return '街でしかできない';
  const k = KIN(id); if (!g.members[id] && !k) return 'もういない'; if (k) { const x = kinOf(g, id); if (!x || !adult(x)) return 'この人は結晶にできない'; if (k.at !== g.at) return 'この街にいない'; if (g.life?.ties[id]?.st === 'soul') return 'もう結晶になっている'; if (isGlass(g, townOfKin(id))) return '街ごと結晶のなか'; }
  return d.souls.length >= soulRoom(g) ? '地下室がいっぱい' : short(riteNeeds(g));
}
export function riteCheck(g: Game, id: string, step: number): Check {
  const love = g.life?.ties[id]?.love ?? 0; const mate = !!g.members[id]; const calm = Math.min(2, Math.floor(didOf(g, 'soul') / 3)) + (loreOf(g) >= 4 ? 1 : 0); const title = `${nameIn(g, id)}　${stepName(id, step)}`; const by = (k: Kind, n: number) => check(g, k, Math.max(1, n), title, best(g, k, id));
  return step === 0 ? (love >= 60 ? by('talk', 2) : by('sneak', mate ? 4 : 4 + Math.floor(heatOf(g, townOfKin(id)) / 40))) : step === 1 ? by('build', 5 - calm) : step === 2 ? by('talk', 5 - calm - (love >= 60 ? 1 : 0)) : by('lore', 7 - calm - Math.floor(plantOf(g, 'furnace') / 3));
}
/** いま支度を進められないときの理由。連れ出したあとは、工房でしか進められない */
export const stepLack = (g: Game): string | null => { const r = g.dark?.rite; return !r ? '支度をしていない' : riteDone(g) ? 'きょうはここまで' : r.step > 0 && g.at !== g.dark!.base ? `${townName(g.dark!.base!)}の工房で` : r.step === 0 && KIN(r.id) && townOfKin(r.id) !== g.at ? `${townName(townOfKin(r.id))}にいる` : null; };
/** きょう、もう支度を進めたか */
export const ritePace = (g: Game) => (loreOf(g) >= 4 ? 2 : 1); export const riteDone = (g: Game) => { const r = g.dark?.rite; return !!r && r.day === g.day && r.did >= ritePace(g); };
const whisper = (g: Game, id: string, n: number) => addHeat(g, KIN(id) ? townOfKin(id) : darkOf(g).base ?? g.at, n * (1 - plantOf(g, 'cellar') * 0.2));
/** 支度をはじめる。払うのはここ。最初の段は、その場で */
export function beginRite(g: Game, id: string, grade: Grade): Deed { const no = riteLack(g, id); if (no) return deny(no); const [, , pts, motes, gold] = riteNeeds(g); payGems(g, pts![2]); payMotes(g, motes![2]); g.gold -= gold![2]; darkOf(g).rite = { id, step: 0, day: 0, did: 0 }; return stepRite(g, grade); }
const mark = (g: Game, r: Rite) => { r.did = r.day === g.day ? r.did + 1 : 1; r.day = g.day; };
/** 支度を1つ進める。しくじると段がもどり、大しくじりなら逃げられる */
export function stepRite(g: Game, grade: Grade): Deed {
  const d = darkOf(g); const r = d.rite; const no = stepLack(g); if (!r || no) return deny(no ?? ''); const nm = nameIn(g, r.id); const last = r.step === STEPS.length - 1; if (!isPerson(g, r.id)) { d.rite = null; return deny('もういない'); } mark(g, r);
  if (!won(grade)) { const boom = grade === 'bomb'; whisper(g, r.id, boom ? 24 : 8); if (boom && (r.step === 0 || last)) { d.rite = null; if (g.members[r.id]) { partWith(g, r.id); lifeOf(g).ties[r.id] = { love: 0, fear: 100 }; } const t = lifeOf(g).ties[r.id]; if (t) { t.love = 0; t.fear = 100; } return { ok: false, boom, text: `${nm}は目をさまし、${g.members[r.id] ? '何も言わずに部屋を出ていった。翌朝の食卓で、目が合わなかった。' : '裸足のまま逃げた。'}支度は水の泡になった。` }; } if (boom) r.step -= 1; return { ok: false, boom, text: boom ? '型にひびが入った。1つ前からやり直しだ。' : ['物音に、人が出てきた。きょうは引きあげた。', '型は、輪郭だけを残してくずれた。', `${nm}は、最後のひとことを飲みこんだ。`, '光は集まりかけて、散った。'][r.step]! }; }
  if (!last) { const text = [`${nm}は、もう工房にいる。`, '型は寸分たがわず取れた。まつげの1本まで。', `${nm}は、だれにも話したことのない話をした。それで、ほどけた。`][r.step]!; r.step += 1; whisper(g, r.id, 2); return { ok: true, text }; }
  d.rite = null; const s = take(g, r.id, grade === 'great'); return { ok: true, text: `光がおさまると、${s.name}のいた所に、両手で包めるほどの結晶があった。` };
}
/** 支度をやめる。払った物は返らない */
export const dropRite = (g: Game) => { const r = g.dark?.rite; if (!r) return; const t = g.life?.ties[r.id]; if (t) { t.fear = Math.min(100, t.fear + 30); t.love = Math.max(0, t.love - 20); } g.dark!.rite = null; };
function take(g: Game, id: string, great: boolean): Soul {
  const d = darkOf(g); d.n.soul += 1; const m = g.members[id]; let s: Soul;
  if (m) { const x = sheetOf(m).stats; const stat = STATS.reduce((a, b) => (x[b] > x[a] ? b : a)); m.arms = [null, null]; m.wear = [null, null]; delete g.members[id]; g.party = g.party.filter((p) => p !== id); partWith(g, id); if (!d.gone.includes(id)) d.gone.push(id); s = { id, name: nameOf(id), role: PERSON[id]!.epithet, at: g.at, day: g.day, stat, pow: 3 + Number(great), member: m }; }
  else { const k = kinOf(g, id)!; const l = lifeOf(g); const t = (l.ties[id] ??= { love: 0, fear: 0 }); if (l.mate?.id === id) delete l.mate; t.st = 'soul'; t.lost = g.day; s = { id, name: k.name, role: k.role, at: k.at, day: g.day, stat: k.stat, pow: (k.head ? 2 : 1) + Number(great) }; addHeat(g, k.at, 14 * (1 - plantOf(g, 'cellar') * 0.2)); }
  d.souls.push(s); for (const o of Object.values(g.members)) refit(g, o); return s;
}
/** 使いきる。もう、もとには戻らない */
function spend(g: Game, s: Soul) { const d = darkOf(g); d.souls = d.souls.filter((x) => x !== s); if (s.member) g.made = g.made.filter((x) => x.id !== s.id); }
const held = (g: Game, id: string) => g.dark?.souls.find((x) => x.id === id);
export const soulPrice = (s: Soul) => 2400 * s.pow + (s.member ? 2000 : 0);
/** 売る。買い手の顔は見ないことになっている */
export function sellSoul(g: Game, id: string): Deed { const s = held(g, id); if (!s) return deny('もうない'); spend(g, s); const n = soulPrice(s); g.gold += n; addHeat(g, g.at, 12); for (const o of Object.values(g.members)) refit(g, o); return { ok: true, text: `${s.name}の結晶は、布に包まれて運ばれていった。お金+${n}` }; }
export const SOUL_LP = 3;
/** 取りこむ。大きな力と、仲間だった者なら、いちばん得意だったスキルを受けつぐ */
export function absorb(g: Game, id: string, who: string): Deed {
  const s = held(g, id); const m = g.members[who]; if (!s || !m) return deny('もうない'); spend(g, s); grow(g, m, s.stat, 3 * s.pow); grow(g, m, 'hp', 15 * s.pow); const lp = (m.gem?.add.lp ?? 0) < SOUL_LP; if (lp) grow(g, m, 'lp', 1); const bits = [`${STAT[s.stat].name}+${3 * s.pow}`, `最大HP+${15 * s.pow}`, ...(lp ? ['最大LP+1'] : [])];
  if (s.member) { const sk = sheetOf(s.member).skills; const k = (Object.keys(sk) as Kind[]).filter((x) => skilled(m, x) < KNOW_MAX).sort((a, b) => sk[b]! - sk[a]!)[0]; if (k && learn(m, k)) bits.push(`${KINDS[k].name}が${skilled(m, k)}段`); } for (const o of Object.values(g.members)) refit(g, o); return { ok: true, text: `${nameOf(who)}の中に、${s.name}が溶けた。${bits.join('　')}` };
}
export const showRoom = (g: Game) => plantOf(g, 'case') * 2; export const shown = (g: Game) => (g.dark?.souls ?? []).filter((x) => x.show).length;
export function display(g: Game, id: string): Deed { const s = held(g, id); if (!s) return deny('もうない'); if (!s.show && shown(g) >= showRoom(g)) return deny(showRoom(g) ? '飾り棚がいっぱい' : '飾り棚がいる'); if (s.show) delete s.show; else s.show = true; for (const o of Object.values(g.members)) refit(g, o); return { ok: true, text: s.show ? `${s.name}を棚に飾った。` : `${s.name}を棚から下ろした。` }; }
/** もとの人に戻す。使っていないものだけ */
export const wakeCost = (s: Soul) => 15 * s.pow;
export function wake(g: Game, id: string, cap = 99): Deed {
  const s = held(g, id); if (!s) return deny('もうない'); if (!payGems(g, wakeCost(s))) return deny('結晶が足りない'); const d = darkOf(g); d.souls = d.souls.filter((x) => x !== s);
  if (s.member) { g.members[id] = s.member; d.gone = d.gone.filter((x) => x !== id); refit(g, s.member); const q = sheetOf(s.member); s.member.hp = q.max; s.member.lp = q.maxLp; if (g.party.length < cap) g.party.push(id); } else { const t = lifeOf(g).ties[id]; if (t) { delete t.st; delete t.lost; t.love = 0; t.fear = 70; } } for (const o of Object.values(g.members)) refit(g, o); return { ok: true, text: `結晶がほどけ、${s.name}が息を吸った。長い夢を見ていた、と言った。` };
}

/* ───── 街を結晶にする ───── */
export const PINS = ['門', '酒場', '店', '鍛冶場'] as const;
export const pinsOf = (g: Game, at = g.at) => g.dark?.pins[at] ?? 0;
export const pinNeeds = (g: Game): Need[] => (pinsOf(g) < PINS.length ? [['結晶の重さ', gemPts(g), 20], motesNeed(g, Math.ceil(6 * thrift(g))), ['お金', g.gold, Math.round(1500 * thrift(g))]] : [['結晶の重さ', gemPts(g), 60], motesNeed(g, Math.ceil(12 * thrift(g))), ['お金', g.gold, Math.round(4000 * thrift(g))]]);
export const pinLack = (g: Game): string | null => (loreOf(g) < 5 ? '街を閉じる式がいる' : isGlass(g, g.at) ? 'もう結晶のなか' : g.trip || g.run ? '街でしかできない' : !myHome(g) ? 'この街に自分の家がいる' : darkOf(g).pinned === g.day ? 'きょうはここまで' : short(pinNeeds(g)));
/** 楔は1日に1本。4本そろったら、閉じる儀。儀では3つのリールを続けて止める */
export const pinChecks = (g: Game): Check[] => (pinsOf(g) < PINS.length ? [check(g, 'build', 5, `${PINS[pinsOf(g)]!}に楔を打つ`, best(g, 'build'))] : [check(g, 'lore', 5, `${townName(g.at)}の名を呼ぶ`, best(g, 'lore')), check(g, 'focus', 5, '空を閉じる', best(g, 'focus')), check(g, 'build', 5, '手のひらに受ける', best(g, 'build'))]);
export function pinTown(g: Game, grades: Grade[]): Deed {
  const no = pinLack(g); if (no) return deny(no); const d = darkOf(g); const at = g.at; const n = pinsOf(g); const [pts, motes, gold] = pinNeeds(g); payGems(g, pts![2]); payMotes(g, motes![2]); g.gold -= gold![2]; d.pinned = g.day; const ok = grades.length > 0 && grades.every(won); const boom = grades.includes('bomb');
  if (n < PINS.length) { if (!ok) { addHeat(g, at, boom ? 25 : 8); return { ok, boom, text: boom ? '楔は根元から折れ、その音は街じゅうに聞こえた。' : '楔は石にはじかれた。' }; } d.pins[at] = n + 1; addHeat(g, at, 4); return { ok, text: n + 1 < PINS.length ? `${PINS[n]}に楔を打った。あと${PINS.length - n - 1}本。` : '4本目の楔が、低い音で鳴りはじめた。' }; }
  if (!ok) { d.pins[at] = PINS.length - (boom ? 2 : 1); addHeat(g, at, 20); return { ok, boom, text: '空は閉じかけて、ひらいた。楔がぬけ落ちた。' }; }
  delete d.pins[at]; d.glass[at] = g.day; d.n.glass += 1; delete lifeOf(g).heat[at]; g.quests = g.quests.filter((q) => q.at !== at); if (d.rite && KIN(d.rite.id) && townOfKin(d.rite.id) === at) d.rite = null; for (const o of Object.values(g.members)) refit(g, o); return { ok, text: `鐘の音が、途中で止まった。${townName(at)}は、ガラスのなかの小さな街になった。` };
}
/** 街をもとに戻す */
export const OPEN_COST = 60;
export function openTown(g: Game): Deed { const d = darkOf(g); if (!isGlass(g, g.at)) return deny('結晶のなかではない'); if (!payGems(g, OPEN_COST)) return deny('結晶が足りない'); delete d.glass[g.at]; addHeat(g, g.at, 70); for (const o of Object.values(g.members)) refit(g, o); return { ok: true, text: `鐘の音が、つづきから鳴った。${townName(g.at)}の人々は、空を見あげている。` }; }

/* ───── 日ごと ───── */
/** 培養槽と、手のひらの街からのしずく */
export function dayDark(g: Game) { const d = g.dark; if (!d) return; const v = d.plant.vat; if (d.base && v) { d.gems.s += v; if (v >= 3 && g.day % 2 === 0) d.gems.m += 1; } const n = Object.keys(d.glass).length; d.gems.m += n; if (n && g.day % 5 === 0) d.gems.l += n; }
/** 迷宮へ持っていく術と、迷宮から持ち帰る結晶 */
export const lendDark = (home: Game): Dark | undefined => (loreOf(home) < 1 ? undefined : { ...blankDark(), lore: Math.min(3, loreOf(home)), plant: { ...blankDark().plant, furnace: plantOf(home, 'furnace') } });
export function bringDark(home: Game, run: Game) { if (!run.dark) return; const d = darkOf(home); for (const k of SIZES) d.gems[k] += run.dark.gems[k]; d.n.gem += run.dark.n.gem; d.n.king += run.dark.n.king; }
/** 仲間が結晶になった夜の、だれかのひとこと */
export const hush = (g: Game, s: string): string | null => { const l = g.party.filter((id) => id !== g.hero); if (!l.length) return null; return `${nameOf(pick(l))}「${hashPick(['……椅子が、1つ余りますね', '聞かないでおきます。聞いたら、答えるでしょう', 'きょうは、だれも歌わないのか', '棚のあれ、あったかいんだな'], s)}」`; };

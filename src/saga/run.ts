/** 百層の迷宮の潜行。物語の隊はしまっておき、素の状態から、その場で手に入れたものだけで隊を組み上げていく。
 *  層・道・主・遺物・出会う者は、潜るたびに変わる。主人公が倒れるか、地上へ帰れば終わり、迷宮の中の力はすべて消える */
import type { DoorId, Game, Kit, Made, Mate, Member, Tale, Way2, Weapon } from './types';
import { packBento } from './bento';
import { marks } from './unveil';
import { FLOORS, ZONE, floorTale, isLord, rewardRank, rivalsAt, zoneOf } from './depths';
import { dealCurios, hasCurio } from './curios';
import { bringDark, lendDark } from './gem';
import { DOORS, DOOR_IDS, fameOf, paceOf, salvageRate } from './dive';
import { newGame, readBack, reap, restore, thanksFor } from './game';
import { PARTY, MADE_MAX, randomMade, readMade, register } from './make';
import { bestFit, dressUp, newMember, offersFor, sheetOf } from './grow';
import { MERIT_AT, bestOpen, earn, keysOf, openSlot, RANK_TOP } from './rank';
import { bestMod, giftWorth, needXp, openDraft, takeCard } from './gifts';
import { addBook, harvest, learn } from './learn';
import { WEAPONS } from './goods';
import { craft, find, own, refit, temper, valueOf, weaponName } from './gear';
import { makeTrip } from './board';
import { addBoon } from './trip';
import { wound } from './edge';
import { profit } from './towns';
import { ALL_KINDS } from './kinds';
import { PERSON } from './people';
import { chance, clamp, irand, pick, rnd, shuffle } from './rng';

/** はじめに連れていける人数（主人公をふくむ） */
export const CREW = 3;
/** 難しさのつまみ。自動プレイの結果を見て決めた */
export const DEPTH = { power: 1.5, slope: 0.07, heal: 0.2, ease: 0.002, cap: 60, /** はじめの10層だけの上乗せ */ dawn: 0.3 };
const team = (g: Game) => g.party.map((id) => g.members[id]!);
export const refitAll = (g: Game) => { for (const m of Object.values(g.members)) { refit(g, m); const s = sheetOf(m); m.hp = Math.min(m.hp, s.max); m.lp = Math.min(m.lp, s.maxLp); } };
/** 潜りはじめられる層。主を倒した地帯の、次の地帯の入口から */
export const gates = (deep: number): number[] => Array.from({ length: 10 }, (_, z) => z * ZONE + 1).filter((n) => n === 1 || deep >= n - 1);
/** しまってある物語の隊。読むだけで、いまの隊の顔ぶれには触れない */
const stored = (g: Game) => JSON.parse(g.run!.home) as Game;

/* ───── 隊 ───── */
/** 物語の側から持ちこめるのは、身の上話の進みと固有技、覚えた研究の魔法、塔の位だけ */
function recruit(g: Game, id: string, from?: Member): Member { const m = newMember(g, id, 0); if (from) { m.path = { ...from.path, pick: [...from.path.pick] }; m.spells = [...from.spells]; if (from.tower) m.tower = { ...from.tower }; } refit(g, m); g.members[id] = m; const s = sheetOf(m); m.hp = s.max; m.lp = s.maxLp; return m; }
/** 途中から加わる者の育ち。その深さまで下りてきたぶんを、本人に合う形で積む */
export function raise(g: Game, m: Member, floors: number) {
  const p = PERSON[m.id]!; for (let f = 1; f <= floors; f++) { m.grown += 9; m.merit += 1 + Math.floor(f / 12) + (isLord(f) ? 2 : 0); const o = offersFor(m, rewardRank(f) + 0.5); const b = bestFit(m, o); m.board[b.slot] = { ...o[b.panel]! }; if (f % 6 === 0) learn(m, pick(ALL_KINDS)); if (isLord(f)) m.orbs += 1; while (m.rank < RANK_TOP && m.merit >= MERIT_AT[m.rank]!) { m.merit -= MERIT_AT[m.rank]!; m.rank += 1; } while (keysOf(m)) if (!openSlot(m, bestOpen(m, p.apt))) break; }
  if (floors) { const r = rewardRank(floors); for (let i = 0; i < 5; i++) own(g, find(r, r + 1, { only: 'w', min: 1 })); for (let i = 0; i < 3; i++) own(g, find(r, r + 1, { only: 'x', min: 1 })); dressUp(g, m); for (const w of [...g.weapons, ...g.wears]) if (m.arms.includes(w.id) || m.wear.includes(w.id)) for (let i = w.plus; i < Math.min(8, Math.floor(floors / 7)); i++) temper(w); const held = new Set(Object.values(g.members).flatMap((x) => [...x.arms, ...x.wear])); g.weapons = g.weapons.filter((w) => held.has(w.id)); g.wears = g.wears.filter((w) => held.has(w.id)); }
  refit(g, m); const s = sheetOf(m); m.hp = s.max; m.lp = s.maxLp;
}

/* ───── 潜りはじめる ───── */
function dealKits(g: Game): Kit[] {
  const from = g.run!.from; const ids = dealCurios(g.run!, 3); const bag: (() => Kit['with'])[] = [() => ({ t: 'gold', n: 160 + from * 8 }), () => ({ t: 'gear', w: find(1 + rewardRank(from), 1 + from / 10, { min: 2 }) }), () => ({ t: 'orb', n: 2 }), () => ({ t: 'book', k: pick(ALL_KINDS) }), () => ({ t: 'salve', n: 4 }), () => ({ t: 'lore', n: 2 })]; const o = shuffle(bag); return ids.map((curio, i) => ({ curio, with: o[i]!() }));
}
/** 物語の隊をしまって、迷宮の隊をつくる */
export function plunge(home: Game, who: string[], from: number, trial = 0, seed = irand(1, 2 ** 30)): Game {
  const crew = [home.hero, ...who.filter((id) => id !== home.hero && home.members[id])].slice(0, CREW); const keep = JSON.stringify({ ...home, perks: undefined }); const g = newGame(home.hero);
  Object.assign(g, { party: [], members: {}, weapons: [], wears: [], seq: 0, gold: 120 + from * 4, made: home.made.map((m) => ({ ...m, look: { ...m.look } })), feats: [...home.feats], told: { ...home.told, ...marks(home) }, lab: JSON.parse(JSON.stringify(home.lab)) as Game['lab'], quests: [], posts: {}, subs: [], stock: [], shelf: [], deep: from - 1, ended: false, after: false, ...(home.perks ? { perks: home.perks } : {}) } satisfies Partial<Game>);
  for (const k of Object.keys(g.lab.motes) as (keyof Game['lab']['motes'])[]) g.lab.motes[k] = 2; register(g); g.run = { seed, from, know: home.deep, curios: [], spent: [], lost: [], log: {}, trove: { orb: 0, gear: [] }, home: keep }; const dark = lendDark(home); if (dark) g.dark = dark; const meal = packBento(home); if (meal) g.bento = meal; g.dive = { n: 0, floor: from - 1, trial, gold: 0, fame: 0, xp: 0, lv: 0, prizes: [] };
  for (const id of crew) { raise(g, recruit(g, id, home.members[id]), from - 1); g.party.push(id); } for (let i = 0; i < Math.floor((from - 1) / ZONE); i++) g.run.curios.push(...dealCurios(g.run, 1)); refitAll(g); g.run.kits = dealKits(g); return g;
}
/** 支度を1つ選んで、最初の層へ */
export function takeKit(g: Game, i: number): boolean {
  const r = g.run; const k = r?.kits?.[i]; if (!r || !k) return false; delete r.kits; r.curios.push(k.curio); const w = k.with; if (w.t === 'gold') g.gold += w.n; else if (w.t === 'gear') own(g, w.w); else if (w.t === 'orb') g.bag.orb += w.n; else if (w.t === 'book') addBook(g, w.k); else if (w.t === 'salve') g.bag.salve += w.n; refitAll(g); for (const m of team(g)) m.hp = sheetOf(m).max;
  enter(g, floorTale(r.from, g.dive!.trial, r.seed, 0)); const c = g.dive!; const own0 = r.from - 1; const many = own0 ? Math.round(3 + own0 * 0.55) : 0; for (let n = 0; n < many; n++) { g.trip!.xp = needXp(g.trip!); openDraft(g); const o = g.trip!.draft!.cards; takeCard(g, o.map((x, j) => ({ j, v: giftWorth(g, x) * (0.7 + rnd() * 0.6) })).sort((a, b) => b.v - a.v)[0]!.j); }
  const t = g.trip!; t.lv = Math.min(t.lv, 6 + Math.floor(own0 / 10)); c.lv = t.lv; t.xp = 0; if (w.t === 'lore') for (let n = 0; n < w.n; n++) t.xp += needXp({ lv: t.lv + n }); for (const m of team(g)) { m.hp = sheetOf(m).max; m.used = {}; } return true;
}
/** 層の中へ。遺物は、入った瞬間の盤にも効く */
function enter(g: Game, tale: Tale) {
  const c = g.dive!; tale.power = (tale.power ?? 1) * DEPTH.power * (1 - DEPTH.ease * c.floor) * (c.floor < ZONE ? 1 + DEPTH.dawn : 1) * (1 + DEPTH.slope * Math.min(DEPTH.cap, c.n)); if (hasCurio(g, 'lantern')) tale.bright = true; if (hasCurio(g, 'grin')) tale.fierce = true; tale.turns = Math.round(tale.turns * (1 + (hasCurio(g, 'glass') ? 0.25 : 0) - (hasCurio(g, 'lead') ? 0.2 : 0)));
  const t = makeTrip(tale, bestMod(g, 'luck')); g.trip = t; t.xp = c.xp; t.lv = c.lv; if (hasCurio(g, 'needle')) for (const k of t.tokens) wound(k, k.boss ? 0.25 : 0.15); if (hasCurio(g, 'wing')) addBoon(t, { id: 'wing', name: '灰の翼', left: 8 });
}

/* ───── 踊り場 ───── */
/** 次の道の中身。扉が変えたあとの姿を、選ぶ前に見せる */
export function aheadOf(g: Game, w: Way2): Tale { const c = g.dive!; const t = floorTale(c.floor + 1, c.trial, g.run!.seed, w.k); DOORS[w.door].bend?.(t); return t; }
function dealWays(g: Game): Way2[] {
  const c = g.dive!; const n = c.floor + 1; if (n > FLOORS) return []; const lord = isLord(n); const many = (lord ? 2 : 3) + Number(hasCurio(g, 'needle4')); const ok = DOOR_IDS.filter((d) => DOORS[d].when?.(g) !== false); const worn = team(g).some((m) => m.lp < sheetOf(m).maxLp * 0.5); const ids: DoorId[] = worn ? ['rest'] : [];
  if (ok.includes('revive') && chance(0.6)) ids.push('revive'); else if (ok.includes('ally') && g.party.length < 4 && chance(0.5)) ids.push('ally'); if (c.n % 3 === 1 && chance(0.6)) ids.push('curio'); for (const d of shuffle(ok)) if (!ids.includes(d) && !(lord && ['hoard', 'dark', 'calm', 'short', 'fierce'].includes(d))) ids.push(d);
  return shuffle(ids.slice(0, many)).map((door, k) => ({ door, k: lord ? k % rivalsAt(zoneOf(n)) : k + 1 }));
}
const mates = (g: Game): Mate[] => { const home = stored(g); const out: Mate[] = shuffle(Object.keys(home.members).filter((id) => PERSON[id] && !g.members[id])).slice(0, 2).map((id) => ({ id })); for (let n = 0; out.length < 3 && n < 60; n++) { const m = readMade({ ...randomMade(), id: 'my:0' }); /* 名前も生まれも、かさならないように */ if (m && !out.some((x) => x.made?.name === m.name || x.made?.origin === m.origin) && !Object.keys(g.members).some((id) => PERSON[id]?.name === m.name)) out.push({ made: m }); } return out; };
/** 踊り場の店。3層ごとに出る */
function setShop(g: Game) { const f = g.dive!.floor; const r = rewardRank(f); if (![3, 6, 9].includes(f % ZONE)) { delete g.run!.shop; g.stock = []; g.shelf = []; return; } g.run!.shop = true; g.stock = Array.from({ length: 4 }, () => ({ ...find(r + 0.5, r + 1, { luck: bestMod(g, 'luck'), min: 1 }), id: ++g.seq })); g.shelf = shuffle(ALL_KINDS).slice(0, 2); }
/** 主の宝。はじめて倒した主だけが持つ。倒れても、物語の側へ持ち帰れる */
function trove(g: Game, n: number): string | null {
  const r = g.run!; if (!isLord(n) || n <= r.know) return null; r.trove.orb += 1; const top = Math.min(8, 3 + Math.floor(n / 18)); const o = WEAPONS.filter((w) => w.rank <= top && w.id !== 'crownblade' && w.id !== 'wolfblade').sort((a, b) => b.rank - a.rank); const w: Weapon = { ...craft(pick(o.filter((x) => x.rank === o[0]!.rank)).id, 1 + n / 11, { luck: bestMod(g, 'luck'), min: 2 }), q: 1.16 }; r.trove.gear.push(w); g.dive!.prizes.push(weaponName(w)); return weaponName(w);
}
/** 層を抜けた。全員が育ち、倒れた仲間は隊を離れ、遺物が効き、次の道が示される */
export function clearFloor(g: Game): { prize: string | null; fell: string[]; grew: boolean } {
  const t = g.trip!; const r = g.run!; const c = g.dive!; const tale = t.tale; const n = tale.floor!; c.n += 1; c.floor = n; const pace = paceOf(c.n); c.gold += Math.round(tale.gold * pace); c.fame += Math.round(fameOf(n, n > r.know, c.trial) * pace * (tale.fierce && !hasCurio(g, 'grin') ? 2 : 1)); c.xp = t.xp; c.lv = t.lv; g.trip = null; g.record.tales += 1; g.deep = n; const prize = trove(g, n);
  const fell = g.party.filter((id) => id !== g.hero && g.members[id]!.lp <= 0); for (const id of fell) { const m = g.members[id]!; m.arms = [null, null]; m.wear = [null, null]; r.lost.push(id); } g.party = g.party.filter((id) => !fell.includes(id)); for (const m of team(g)) m.grown += 6; earn(g, 1 + Math.floor(n / 12) + (isLord(n) ? 2 : 0)); if (isLord(n)) g.bag.orb += 1;
  refitAll(g); const back = hasCurio(g, 'candle') ? 0 : DEPTH.heal + bestMod(g, 'p:breath') / 100; for (const m of team(g)) { const s = sheetOf(m); m.hp = clamp(Math.round(m.hp + s.max * back), 1, s.max); m.lp = Math.min(s.maxLp, m.lp + Number(hasCurio(g, 'heart')) + (isLord(n) ? 2 : 0)); }
  if (hasCurio(g, 'thorn')) { const o = team(g).filter((m) => m.lp > 1); if (o.length) pick(o).lp -= 1; } if (hasCurio(g, 'ledger')) g.gold += Math.min(200, Math.round(g.gold * 0.2)); if (hasCurio(g, 'anvil') && c.n % 2 === 0) { const on = team(g).flatMap((m) => m.arms); for (const w of g.weapons) if (on.includes(w.id)) temper(w); }
  const mastery = harvest(g); const rank = rewardRank(n) + 0.5 + Math.min(2, c.n * 0.06); g.camp = null; g.reward = { queue: [...g.party], offers: Object.fromEntries(g.party.map((id) => [id, offersFor(g.members[id]!, rank).map((p) => (hasCurio(g, 'mirror') ? { ...p, lv: Math.min(5, p.lv + 1) } : p))])), re: 0, keep: [], rank, ...(mastery.got.length || mastery.near.length ? { mastery } : {}) }; for (const m of Object.values(g.members)) m.used = {};
  const owed = r.owed; delete r.owed; delete r.picks; delete r.mates; if (owed === 'curio' || isLord(n) || n % ZONE === 5) { const o = dealCurios(r, 3, isLord(n)); if (o.length) r.picks = o; } if (owed === 'ally' && g.party.length < PARTY) r.mates = mates(g); setShop(g); r.ways = dealWays(g); refitAll(g); return { prize, fell, grew: true };
}
export function takeCurio(g: Game, i: number): string | null { const r = g.run; const id = r?.picks?.[i]; if (!r || !id) return null; r.curios.push(id); delete r.picks; const was = team(g).map((m) => sheetOf(m).max); refitAll(g); team(g).forEach((m, k) => { m.hp += Math.max(0, sheetOf(m).max - was[k]!); }); return id; }
/** 1人を迎える。だれも迎えないこともできる */
export function takeMate(g: Game, i: number | null): string | null {
  const r = g.run; const x = i === null ? undefined : r?.mates?.[i]; if (!r?.mates) return null; delete r.mates; if (!x || g.party.length >= PARTY) return null; if (x.id) { raise(g, recruit(g, x.id, stored(g).members[x.id]), g.dive!.floor); g.party.push(x.id); } else { const m = enlistMade(g, x.made!); if (!m) return null; raise(g, g.members[m.id]!, g.dive!.floor); } refitAll(g); return g.party[g.party.length - 1]!;
}
const enlistMade = (g: Game, x: Made): Made | null => { if (g.made.length >= MADE_MAX) { const gone = g.made.find((m) => !g.members[m.id]); if (!gone) return null; g.made = g.made.filter((m) => m !== gone); } const id = `my:${1 + Math.max(0, ...g.made.map((q) => Number(q.id.slice(3))))}`; const m = readMade({ ...x, id, uid: `${g.seed}.${id.slice(3)}.r${g.run!.seed % 9973}` }); if (!m) return null; g.made.push(m); register(g); recruit(g, id); g.party.push(id); return m; };
/** 扉をくぐって、次の層へ。HPもLPも、持っているものも、そのまま */
export function descend(g: Game, i: number): boolean {
  const c = g.dive; const r = g.run; const w = r?.ways?.[i]; if (!c || !r || !w || r.picks || r.mates || g.reward || c.floor >= FLOORS) return false; const d = DOORS[w.door]; const tale = aheadOf(g, w); delete c.word; if (d.owed) r.owed = d.owed; const word = d.act?.(g); if (word) c.word = word; refitAll(g); delete r.ways; delete r.shop; g.stock = []; enter(g, tale); return true;
}
/** 主人公が倒れた。不死鳥の羽があれば、1度だけ立ち上がる */
export function rise(g: Game): boolean { const r = g.run; const t = g.trip; if (!r || !t || !hasCurio(g, 'feather')) return false; r.spent.push('feather'); for (const m of team(g)) { const s = sheetOf(m); m.lp = Math.max(m.lp, Math.ceil(s.maxLp / 2)); m.hp = Math.max(m.hp, Math.round(s.max * 0.6)); } const k = t.tokens.find((x) => x.id === t.meet); if (k && !k.boss) t.tokens = t.tokens.filter((x) => x !== k); t.meet = null; t.split = null; t.edge = null; t.at = 0; delete t.rally; delete t.band; delete t.away; return true; }

/* ───── 終わり ───── */
export interface End { g: Game; up: boolean; fame: number; gold: number; n: number; floor: number; curios: string[]; log: Record<string, number>; /** いっしょに地上へ出た、行きずりの者 */ joined: string[]; prizes: string[] }
/** 潜行を終えて、物語の隊にもどる。地上へ帰れば、品を1つと、身に刻む証も持ち帰れる */
export function emerge(g: Game, up: boolean): End {
  const r = g.run!; const c = g.dive!; /* 顔ぶれを入れかえる前に、迷宮の隊で数える */ const k = up ? 1 : salvageRate(g); const home = readBack(r.home) ?? newGame(g.hero); register(home); if (g.perks) home.perks = g.perks; const gold = Math.round(c.gold * k); const fame = Math.floor(c.fame * k); home.gold += gold; Object.assign(home.told, marks(g)); bringDark(home, g); profit(home, gold / 25); home.deep = Math.max(home.deep, c.n ? c.floor : 0); home.feats = [...new Set([...home.feats, ...g.feats])]; home.told = { ...home.told, ...g.told };
  home.record = { tales: home.record.tales + c.n, wins: home.record.wins + g.record.wins, chain: Math.max(home.record.chain, g.record.chain), arts: home.record.arts + g.record.arts }; home.bag.orb += r.trove.orb; for (const w of r.trove.gear) own(home, w); const joined: string[] = [];
  const met = up ? g.made.filter((m) => g.party.includes(m.id) && !home.made.some((h) => h.uid === m.uid)) : [];
  if (up && c.n) {
    reap(home, rewardRank(c.floor) + (c.n - 1) * 0.15, { n: (x) => r.log[x] ?? 0, wins: g.record.wins, lv: c.lv, early: false, hale: false, wide: false }, c.n >= 5 ? 2 : 1);
    const best = [...g.weapons, ...g.wears].filter((w) => w.rar >= 1 && !w.shop).sort((a, b) => valueOf(b) - valueOf(a)).slice(0, 3); home.reward!.thanks = [...best.map((w) => ({ t: 'gear' as const, w })), thanksFor(home, rewardRank(c.floor), 1 + c.floor / 11, Math.min(3, Math.floor(c.n / 3)))[2]!];
    for (const m of met) { if (home.made.length >= MADE_MAX) break; const id = `my:${1 + Math.max(0, ...home.made.map((q) => Number(q.id.slice(3))))}`; home.made.push({ ...m, id }); register(home); home.members[id] = newMember(home, id, Math.max(home.chapter, Math.min(6, Math.floor(c.floor / 16)))); joined.push(id); }
  } else restore(home);
  return { g: home, up, fame, gold, n: c.n, floor: c.floor, curios: r.curios, log: r.log, joined, prizes: c.prizes };
}

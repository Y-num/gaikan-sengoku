/** 街と物語の進み。冒険への出発、成功と失敗、買い物、保存 */
import { LORE } from './lore';
import { isLaw, lawEnd } from './laws';
import { giveGift, openFar, openRoads, type Got } from './gift';
import { isFindKey } from './finds';
import { fairOf } from './fair';
import type { Elem, DoorId, Thanks, Quest, Game, ItemId, Kind, Kit, Look, Made, Mate, Member, Mod, Panel, Run, Rune, Tale, Trip, Weapon } from './types';
import { HERO, SUBS } from './tales';
import { HAPPENINGS } from './happenings';
import { PLACES } from './places';
import { ALL_KINDS, ELEMS, KINDS, STATS } from './kinds';
import { isGone, readDark, readLife } from './dark';
import { dayDark } from './gem';
import { dayLife, heatUp, shopKin } from './life';
import { packBento, readBento } from './bento';
import { catchUp } from './unveil';
import { partWith } from './heart';
import { ARTS } from './arts';
import { MADE, PERSON } from './people';
import { MADE_MAX, PARTY, madeCost, readMade, register, welcome } from './make';
import { WORKS, WORK_LV, WORK_MAX } from './works';
import { BOON, CELL } from './cells';
import { FLOORS } from './depths';
import { DOORS } from './dive';
import { CURIO } from './curios';
import { ITEMS, ITEM_IDS, WEAPON } from './goods';
import { RAR_MAX, RUNE_MAX, WEAR, slotsOf, craft, defOf, find, fitTop, isWear, needOf, own, readMods, refit, ripe, stepFor, topOf, valueOf } from './gear';
import { OWN_PARTS, PART, addPart, partHave } from './parts';
import { stockUp } from './shop';
import { bestMod, readGifts } from './gifts';
import { PROOF_MAX, offerProofs, readProofs, tripDeeds, type Deeds } from './proofs';
import { newMember, offersFor, sheetOf, skillOf } from './grow';
import { KNOW_MAX, addBook, harvest, readBooks, readKinds } from './learn';
import { CORE, ORB_MAX, RANK_TOP, SLOTS, earn, pathKeys } from './rank';
import { JOBS } from './squad';
import { makeTrip } from './board';
import { clamp, irand, pick, shuffle } from './rng';
import { SITE, SITE_TOP, sitesOf, brand, brandCost, clearSite, forgeLift, lvOf, openTowns, passDay, siteOf, smithOff, townOff, dropWare, profit, trust } from './towns';
import { hear, knows, recall, regionOpen, REGION } from './sites';
import { addBoon } from './trip';
import { FOLKS, stumble } from './folk';
import { CLUES, spoil, tipKey, tipOf } from './tavern';
import { BREW } from './alchemy';
import { SEAT_AT, SEAT_TOP, bestTower, oldSeat } from './tower';
import { isMageKey, isTower } from './spire';
import { FINE_MAX } from './rite';
import { MOTE_MAX, SCHOOL_MAX, SPELL_MAX, gather, noMotes } from './lab';
import { LEVELS, RECIPE } from './weave';
import { TOWN, WARE } from './wares';
import { QUEST_MAX, SAGAS, pinUp } from './quests';
import { BONDS } from './bonds';
import { advance, readPath } from './paths';
import { MEDAL, awardMedals, type Medal } from './medals';

export const VERSION = 1; export { PARTY };
export function newGame(heroId: string): Game { const g = fresh(heroId); register(g); return g; }
const newSeed = () => irand(1296, 46655).toString(36);
function fresh(heroId: string): Game {
  const h = HERO[heroId]!; const g: Game = { v: VERSION, hero: heroId, party: [], members: {}, gold: 200, weapons: [], seq: 0, bag: { salve: 2, elixir: 1, whet: 1, smoke: 1, log: 2, rope: 1, iron: 1, food: 2, cloth: 1, orb: 0 }, chapter: 0, done: [], subs: [], trip: null, reward: null, camp: null, ended: false, told: {}, greet: '', stock: [], record: { tales: 0, wins: 0, chain: 0, arts: 0 }, made: [], deep: 0, feats: [], after: false, wears: [], books: [], shelf: [], at: h.start, day: 1, towns: {}, goods: {}, costs: {}, market: {}, parts: {}, guild: 0, seed: newSeed(), heard: [h.start], folk: {}, spoke: {}, inn: {}, tips: {}, clues: 0, den: null, letters: {}, lab: { motes: noMotes(4), made: {}, tries: {}, school: {}, exam: 0, fine: {} }, sites: {}, quests: [], posts: {}, sagas: {}, served: 0, medals: {}, bonds: [] };
  for (const id of h.party) join(g, id); restock(g); pinUp(g, rankNow(g), townsOpen(g)); return g;
}
export function join(g: Game, id: string): boolean { if (g.members[id] || !PERSON[id] || isGone(g, id)) return false; g.members[id] = newMember(g, id, g.chapter); if (g.party.length < PARTY) g.party.push(id); return true; }
export const heroOf = (g: Game) => HERO[g.hero]!;
export const mainTale = (g: Game): Tale | undefined => heroOf(g).tales[g.chapter];
/* ───── 自分でつくる仲間 ───── */
/** 仲間をつくって迎える。つくれないときは理由を返す */
export function enlist(g: Game, x: Made): string | null {
  if (g.made.length >= MADE_MAX) return `つくれる仲間は${MADE_MAX}人までです`; const cost = madeCost(g); if (g.gold < cost) return '支度金が足りません'; const m = readMade({ ...x, id: 'my:0' }); if (!m) return '名前を入れてください'; if (Object.values(g.members).some((q) => PERSON[q.id]!.name === m.name)) return '同じ名前の仲間がいます';
  g.gold -= cost; welcome(g, m); return null;
}
/** 見た目を変える。武器の得意は変わらない */
export function restyle(g: Game, id: string, look: Look) { const m = g.made.find((x) => x.id === id); if (!m) return; m.look = { ...look, arms: m.look.arms }; register(g); }
/** 別れる。武器は残る */
export function dismiss(g: Game, id: string) { if (id === g.hero || !g.made.some((m) => m.id === id)) return; g.made = g.made.filter((m) => m.id !== id); delete g.members[id]; g.party = g.party.filter((x) => x !== id); partWith(g, id); register(g); }

/** いまの力に見合った危険度 */
export const rankNow = (g: Game) => clamp(mainTale(g)?.rank ?? 6, 1, 6);
/** いま行ける街 */
export const townsOpen = (g: Game) => openTowns(g, mainTale(g)?.place);
export const townPlace = (g: Game) => PLACES[g.at]!;
/** 街をうつる。店の品と仕入れは、街の段に合わせて並ぶ */
export function moveTo(g: Game, id: string): boolean { if (!TOWN[id] || id === g.at || !townsOpen(g).includes(id)) return false; g.at = id; hear(g, id); stockUp(g); return true; }

export function restock(g: Game) {
  const r = rankNow(g); const ok = townsOpen(g).filter((p) => TOWN[p]!.level <= r && TOWN[p]!.level >= r - 2); const places = shuffle(ok.length ? ok : ['fort']);
  g.subs = shuffle(SUBS).slice(0, 2).map((s, i) => { const place = places[i % places.length]!; const name = PLACES[place]!.name; const rank = clamp(r - (i === 0 ? 1 : 0), 1, 5); const size = 5 + Math.floor(rank / 2); const pool = PLACES[place]!.foes; const lead = pick(pool);
    return { id: `s${g.record.tales}-${i}`, title: pick(s.titles), place, rank, size, turns: Math.round((size * 6.4 + 10) * s.turns), brief: s.brief(name), open: [[null, s.open]], events: shuffle(HAPPENINGS).slice(0, 1), goal: { kind: s.goal, text: s.text, need: 2, ...(s.goal === 'boss' ? { foes: [lead, pick(pool), lead].slice(0, rank < 2 ? 2 : 3) } : {}) }, close: [[null, s.close]], main: false, gold: 70 + rank * 40 }; });
  const lv = lvOf(g); g.shelf = shuffle(ALL_KINDS).slice(0, lv >= 4 ? 4 : 3);
  stockUp(g);
}
/** 本の値と、錬成の腕。物語の進みか、迷宮の深さで上がる */
export const goodsRank = (g: Game) => Math.max(rankNow(g), Math.min(8, 1 + Math.floor(g.deep / 12)));
export const goodsHard = (g: Game) => Math.max(rankNow(g), 1 + g.deep / 11);

export function restore(g: Game) { for (const m of Object.values(g.members)) { m.boost = []; refit(g, m); const s = sheetOf(m); m.hp = s.max; m.lp = s.maxLp; } }
/** 仲間の物語では、本人が必ず隊に入る。満員なら、いちばんうしろの者と代わる */
export const PATH_TRUST = 30; export const swapFor = (g: Game, who: string): string | null => (g.party.includes(who) || g.party.length < PARTY ? null : [...g.party].reverse().find((id) => id !== g.hero) ?? null);
export function depart(g: Game, tale: Tale) { const lead = tale.path?.who; if (lead && g.members[lead] && !g.party.includes(lead)) { const off = swapFor(g, lead); g.party = [...g.party.filter((x) => x !== off), lead]; } restore(g); g.party.unshift(...g.party.splice(g.party.indexOf(g.hero), 1)); for (const m of Object.values(g.members)) m.used = {}; delete g.dive; delete g.run; delete g.bento; g.camp = JSON.stringify({ ...g, camp: null }); const meal = packBento(g); if (meal) g.bento = meal; const to = tale.path ? undefined : tale.site ? siteOf(tale.site)?.at : tale.place; if (to && TOWN[to]) { g.at = to; hear(g, to); } const tip = tipOf(g, tale); g.trip = makeTrip(tip ? { ...tale, tip } : tale, bestMod(g, 'luck')); for (const b of g.flask ?? []) addBoon(g.trip, b); delete g.flask; }
export interface Fin { tale: Tale; joined: string[]; last: boolean; /** 物語の星 */ stars: number; /** 冒険地のお礼 */ site?: { ware: string; n: number; fresh: boolean; up: number | null }; /** 酒場で聞いた場所の、はじめてのほうび */ spoil?: { gold: number; gear?: Weapon; orb?: boolean }; /** 仲間の物語が1つ進んだ。up は、舞台の街の店が上がった段 */ path?: { who: string; ch: number; up?: number }; /** 手に入った魔素 */ mote?: { el: Elem; n: number }; /** 盤をよく歩いて、道で見つけたもの */ found?: { t: 'site' | 'town'; id: string; name: string; /** はじめての土地なら、その名と様子 */ land?: { name: string; say: string } }; /** この場所を果たして、手に入ったもの */ gots: Got[]; /** 果たした追加の目標 */ medals: { all: Medal[]; fresh: Medal[] } }
/** 物語の星。果たす、期限を3割残す、だれも倒れない */
export const taleStars = (g: Game) => { const t = g.trip!; return { done: true, early: t.turn <= t.tale.turns * 0.7, whole: g.party.every((id) => g.members[id]!.lp > 0) }; };
export const starCount = (s: { early: boolean; whole: boolean }) => 1 + Number(s.early) + Number(s.whole);
const grow = (g: Game) => { for (const [id, m] of Object.entries(g.members)) m.grown += g.party.includes(id) ? 6 : 9; };
/** お礼の候補。品・スキルブック・荷から1つを選ぶ。星が多いほど、品が良くなる */
export const thanksFor = (g: Game, rank: number, hard: number, stars: number): Thanks[] => { const poor = ALL_KINDS.filter((k) => g.party.some((id) => (sheetOf(g.members[id]!).skills[k] ?? 0) < 3)); return [{ t: 'gear', w: find(rank + 1, hard + stars * 0.6, { luck: bestMod(g, 'luck') + stars * 8, min: stars >= 3 ? 2 : 1 }) }, { t: 'book', k: pick(poor.length ? poor : ALL_KINDS) }, { t: 'goods', gold: Math.round((70 + hard * 45) * (1 + stars * 0.2)), salve: 1 + stars, whet: 1, ...(stars >= 3 ? { orb: 1 } : {}) }]; };
export function takeThanks(g: Game, i: number): Weapon | null { const r = g.reward; const x = r?.thanks?.[i]; if (!r || !x) return null; delete r.thanks; if (x.t === 'gear') return own(g, x.w); if (x.t === 'book') addBook(g, x.k); else { g.gold += x.gold; g.bag.salve += x.salve; g.bag.whet += x.whet; g.bag.orb += x.orb ?? 0; } return null; }
/** 成長のパネルと、身に刻む証の候補を配って、街へ帰る */
export function reap(g: Game, rank: number, deeds: Deeds, keepN = 1) { const mastery = harvest(g); const keep = offerProofs(g, deeds); g.camp = null; delete g.bento; g.reward = { queue: [...g.party], offers: Object.fromEntries(g.party.map((id) => [id, offersFor(g.members[id]!, rank)])), re: 0, keep, ...(keepN > 1 ? { keepN } : {}), rank, ...(mastery.got.length || mastery.near.length ? { mastery } : {}) }; restore(g); passDay(g); dayDark(g); dayLife(g); restock(g); pinUp(g, rankNow(g), townsOpen(g)); }
/** 冒険を終えて街へ帰る。仲間ごとに4枚のパネルが示され、たまった熟練度がスキルになる */
export function finish(g: Game): Fin {
  const t = g.trip!; const tale = t.tale; const stars = starCount(taleStars(g)); lawEnd(t);
  if (g.party.some((id) => g.members[id]!.lp < sheetOf(g.members[id]!).maxLp)) (t.did ??= {}).lp = 1; const medals = awardMedals(g, t); const site = tale.site ? clearSite(g, tale, stars, t.cells.filter((c) => c.seen).length / t.cells.length) : undefined;
  const mote = gather(g, t.elems, 2 + Math.ceil(tale.rank / 2)); delete g.tips[tipKey(tale)]; const prize = site?.fresh && tale.lv === 1 ? spoil(g, siteOf(tale.site!)!) : null;
  const wide = tale.site && site?.fresh && t.cells.filter((c) => c.seen).length >= t.cells.length * 0.8; const lands = wide ? Object.keys(REGION).filter((k) => regionOpen(g, k)) : []; const found = wide ? stumble(g, siteOf(tale.site!)!, rankNow(g)) : null; const land = found?.t === 'town' ? REGION[TOWN[found.id]!.land]! : null;
  const gots = tale.site ? reapSite(g, tale.site, !!site?.fresh && tale.lv === 1) : [];
  /* 冒険を果たすほど、商会の名が通る。物語の舞台では、街の荷も動く */ if (tale.main) { profit(g, 18 + tale.rank * 9); trust(g, g.at, 14); } else profit(g, 6 + tale.rank * 2);
  const deeds = tripDeeds(g, t); g.trip = null; g.gold += tale.gold; g.record.tales += 1; if (!tale.echo && !tale.site) g.done.push(tale.title); const last = tale.main && g.chapter === heroOf(g).tales.length - 1; grow(g); earn(g, (tale.main ? 2 : 1) + Math.round(tale.rank)); if (tale.main && g.chapter % 2 === 1) g.bag.orb += 1; if (tale.main) g.chapter += 1; if (last) g.ended = true; reap(g, tale.main ? tale.rank : Math.max(1, tale.rank - 0.4) + (tale.echo ? Math.max(0, (tale.power ?? 1) - 1) : 0), deeds);
  if (tale.main || tale.echo || tale.path || site?.fresh) g.reward!.thanks = thanksFor(g, tale.rank, tale.rank, stars);
  const grewUp = tale.path && advance(g, tale); const up = grewUp ? trust(g, tale.place, PATH_TRUST) : null; const path = grewUp ? { path: { ...tale.path!, ...(up ? { up } : {}) } } : {}; if (tale.path) for (const m of Object.values(g.members)) refit(g, m);
  const joined = (tale.join ?? []).filter((id) => join(g, id)); restore(g); restock(g); return { tale, joined, last, stars, medals, mote, gots, ...path, ...(site ? { site } : {}), ...(prize ? { spoil: prize } : {}), ...(found ? { found: { ...found, ...(land && !lands.includes(land.id) ? { land: { name: land.name, say: land.say } } : {}) } } : {}) };
}
/** 場所を果たすと、まわりが動く。はじめてなら、そこだけのほうび。街の鍵となる場所なら、よその街への道がひらく */
function reapSite(g: Game, id: string, first: boolean): Got[] {
  const x = siteOf(id)!; if (x.far) return [openFar(g)].flatMap((o) => (o ? [o] : [])); if (!SITE[id]) return []; const out: Got[] = []; const rank = rankNow(g); const mates = sitesOf(x.at); for (const s of mates) if (!knows(g, s.id) && !g.sites[s.id]) { hear(g, s.id); out.push({ tag: '新しい場所', name: s.name, text: s.desc, show: s.id }); }
  if (first) out.push(...giveGift(g, x.at, LORE[id]!.gift, rank)); if (mates.some((s) => s.kind === 'reach' && (g.sites[s.id]?.lv ?? 0) > 0)) out.push(...openRoads(g, x.at, rank)); return out;
}
/** 生き方を選ぶ。街にいれば、いつでも選びなおせる */
export function choosePath(g: Game, id: string, i: number, k: number): boolean { const m = g.members[id]; if (!m || m.path.ch <= i || i < 0 || i > 1 || (k !== 0 && k !== 1)) return false; m.path.pick[i] = k; refit(g, m); const s = sheetOf(m); if (!g.trip && !g.dive) { m.hp = s.max; m.lp = s.maxLp; } else { m.hp = Math.min(m.hp, s.max); m.lp = Math.min(m.lp, s.maxLp); } return true; }
/** 終えた物語を語り直す。いまの話数との差だけ、敵が強くなる */
export const echoOf = (g: Game, i: number): Tale => { const { join: _, ...t } = heroOf(g).tales[i]!; return { ...t, main: false, echo: true, gold: Math.round(t.gold * 0.6), power: (t.power ?? 1) + 0.3 * (g.chapter - i) }; };
/** 失敗。拾った物と覚えた技は残り、街へ帰る */
export function retreat(g: Game) { g.trip = null; g.camp = null; restore(g); }
/** 前の版で、物語の隊のまま迷宮にいたセーブ。預けた分け前をすべて渡して、街へ帰す */
export function settleOld(g: Game): number { if (g.run || (!g.dive && !g.trip?.tale.floor)) return 0; const c = g.dive; delete g.dive; g.gold += c?.gold ?? 0; if (g.trip?.tale.floor) g.trip = null; g.camp = null; if (!g.trip) restore(g); return c?.fame ?? 0; }
/** 石碑やレリックの力を、隊に写す */
export function bless(g: Game, perks: Mod[]) { g.perks = perks; for (const m of Object.values(g.members)) { refit(g, m); const s = sheetOf(m); if (!g.trip && !g.dive) { m.hp = s.max; m.lp = s.maxLp; } else { m.hp = Math.min(m.hp, s.max); m.lp = Math.min(m.lp, s.maxLp); } } }
/** 旅立つ前へ戻す */
export function rewind(g: Game): Game { return g.camp ? revive(JSON.parse(g.camp)) ?? g : g; }
export function setPanel(g: Game, id: string, p: Panel, slot: number) { const m = g.members[id]!; const was = sheetOf(m).max; m.board[slot] = { ...p }; const s = sheetOf(m); m.hp = g.run ? clamp(m.hp + Math.max(0, s.max - was), 1, s.max) : s.max; if (g.reward) { g.reward.queue = g.reward.queue.filter((x) => x !== id); delete g.reward.offers[id]; if (!g.reward.queue.length && !g.reward.keep.length) g.reward = null; } }
/** パネルの引き直し。1回目は無料、そのあとは倍々に高くなる */
export const rerollCost = (g: Game) => (g.reward?.re ? 40 * 2 ** (g.reward.re - 1) : 0);
export function reroll(g: Game, id: string): boolean { const r = g.reward; const n = rerollCost(g); if (!r || !r.offers[id] || g.gold < n) return false; g.gold -= n; r.re += 1; r.offers[id] = offersFor(g.members[id]!, r.rank); return true; }

/* ───── 店と鍛冶 ───── */
export const discount = (g: Game) => 1 - Math.min(0.3, Math.max(0, ...g.party.map((id) => sheetOf(g.members[id]!).skills.talk ?? 0)) * 0.05) - (g.run ? bestMod(g, 'p:shop') / 100 : townOff(g) + (fairOf(g)?.shop ?? 0) + shopKin(g) - heatUp(g));
/** 宝珠は、使うほど値が上がる */
export const price = (g: Game, id: ItemId) => Math.round(ITEMS[id].price * (id === 'orb' ? 1 + 0.35 * Object.values(g.members).reduce((n, m) => n + m.orbs, g.bag.orb) : 1) * discount(g));
export function buy(g: Game, id: ItemId): boolean { const n = price(g, id); if (g.gold < n) return false; g.gold -= n; g.bag[id] += 1; return true; }
/** スキルブックの値段。深くもぐるほど、街の相場も上がる */
export const bookPrice = (g: Game) => Math.round((150 + goodsRank(g) * 45) * discount(g));
export function buyBook(g: Game, k: Kind): boolean { const n = bookPrice(g); if (g.gold < n || !g.shelf.includes(k)) return false; g.gold -= n; g.shelf = g.shelf.filter((x) => x !== k); addBook(g, k); return true; }
export const gearPrice = (g: Game, w: Weapon) => Math.round(valueOf(w) * discount(g));
export function buyGear(g: Game, w: Weapon): Weapon | null { const n = gearPrice(g, w); if (g.gold < n || !g.stock.includes(w)) return null; g.gold -= n; g.stock = g.stock.filter((x) => x !== w); profit(g, n / 25); trust(g, g.at, Math.max(1, Math.round(n / 90))); return own(g, w); }
/** 街が扱う素材を1つ買う */
export const partPrice = (g: Game, id: string) => Math.round(PART[id]!.price * discount(g));
export function buyPart(g: Game, id: string): boolean { const n = partPrice(g, id); if (g.gold < n) return false; g.gold -= n; addPart(g, id, 1); profit(g, n / 40); return true; }
/** 持っている品。武器も防具も飾りも */
export const gearOf = (g: Game, wid: number) => g.weapons.find((x) => x.id === wid) ?? g.wears.find((x) => x.id === wid)!;
export const worthOf = (g: Game, wid: number) => { const w = gearOf(g, wid); return Math.round(valueOf(w) * 0.32 * (0.3 + 0.7 * (w.dur / topOf(w))) * (1 + w.plus * 0.2)); };
export function sell(g: Game, wid: number) { g.gold += worthOf(g, wid); g.weapons = g.weapons.filter((w) => w.id !== wid); g.wears = g.wears.filter((w) => w.id !== wid); }
export const repairCost = (g: Game, wid: number) => { const w = gearOf(g, wid); return Math.ceil(((topOf(w) - w.dur) / topOf(w)) * defOf(w).price * 0.22 * smithOff(g, 'repair')); };
export function repair(g: Game, wid: number): boolean { const n = repairCost(g, wid); if (g.gold < n) return false; const w = g.weapons.find((x) => x.id === wid)!; g.gold -= n; w.dur = topOf(w); return true; }
/** 鍛えられる上限。商会と街が育つほど、迷宮を20層下りるごとにも上がる */
export const forgeTop = (g: Game) => 4 + Math.floor(g.deep / 20) + forgeLift(g);
export const forgeCost = (g: Game, wid: number) => { const w = gearOf(g, wid); return Math.round((40 + defOf(w).price * 0.22 * (w.plus + 1)) * smithOff(g, 'forge')); };
/** 1段に要る素材の数 */
export const forgeNeed = (w: Weapon) => 1 + Math.floor(w.plus / 3);
const fitAll = (g: Game) => { for (const m of Object.values(g.members)) { refit(g, m); m.hp = sheetOf(m).max; m.lp = sheetOf(m).maxLp; } };
/** いま鍛えられない理由。part を渡すと、素材とお金も見る */
export function forgeLack(g: Game, w: Weapon, part?: string): string | null {
  if (!w.shop) return '拾い物は鍛えられない'; if (w.plus >= forgeTop(g)) return 'ここの炉では、これが限界'; if (!ripe(w)) return '使い込みが足りない';
  if (part === undefined) return null; if (!PART[part] || !stepFor(w, PART[part]!)) return 'この品には使えない'; if (partHave(g, part) < forgeNeed(w)) return `${PART[part]!.name}が足りない`; return g.gold < forgeCost(g, w.id) ? 'お金が足りない' : null;
}
const usePart = (g: Game, id: string, n: number) => { if (PART[id]!.store === 'goods') dropWare(g, id, n); else addPart(g, id, -n); };
/** 素材を1つ打ち込んで、1段鍛える。刃も研ぎ上がる */
export function forge(g: Game, wid: number, part: string): boolean { const w = gearOf(g, wid); if (forgeLack(g, w, part)) return false; g.gold -= forgeCost(g, wid); usePart(g, part, forgeNeed(w)); w.steps = [...(w.steps ?? []), part]; w.plus = w.steps.length; w.used = 0; fitTop(w); w.dur = topOf(w); fitAll(g); return true; }
/** その素材で鍛えたあとの姿。くらべるために見せる */
export const forged = (w: Weapon, part: string): Weapon => { const x = { ...w, steps: [...(w.steps ?? []), part], plus: w.plus + 1 }; fitTop(x); x.dur = x.top; return x; };
/** 打ち直し。最後の1段をほどき、すぐに別の素材で鍛えられるようにする。素材は戻らない */
export const retuneCost = (g: Game, wid: number) => { const w = gearOf(g, wid); return Math.round((30 + defOf(w).price * 0.15 * (1 + w.plus)) * smithOff(g, 'retune')); };
/** 打ち直せない理由 */
export function retuneLack(g: Game, w: Weapon): string | null { if (!w.shop || !w.steps?.length) return 'まだ鍛えていない'; if ((w.runes?.length ?? 0) > slotsOf({ rar: w.rar, plus: w.plus - 1 })) return '宿した魔法を、先に移すか、はがす'; return g.gold < retuneCost(g, w.id) ? 'お金が足りない' : null; }
export function reforge(g: Game, wid: number): boolean { const w = gearOf(g, wid); if (retuneLack(g, w)) return false; g.gold -= retuneCost(g, wid); const left = w.steps!.slice(0, -1); w.plus = left.length; if (left.length) w.steps = left; else delete w.steps; fitTop(w); w.used = needOf(w); fitAll(g); return true; }
/** 街の刻印を押す。特産品2つとお金が要る */
export const brandPrice = (g: Game, wid: number) => brandCost(g, defOf(gearOf(g, wid)).price);
export function stamp(g: Game, wid: number, i: number): 'ok' | 'gold' | 'ware' { const w = gearOf(g, wid); if (!w.shop) return 'ware'; const r = brand(g, w, i, defOf(w).price); if (r === 'ok') fitAll(g); return r; }
/** 特産品や会話で隊の力が変わったあとに、写し直す */
export const refresh = (g: Game) => fitAll(g);
/** 防具と飾りの付けかえ。1つの品は1人だけ */
export function putOn(g: Game, m: Member, slot: 0 | 1, wid: number | null) { for (const x of Object.values(g.members)) if (wid !== null && x !== m && x.wear.includes(wid)) { x.wear[slot] = null; refit(g, x); } m.wear[slot] = wid; settle(g, m); }
export function arm(g: Game, m: Member, slot: 0 | 1, wid: number | null) { equip(m, slot, wid); settle(g, m); }
/** 効果が変わったあとの、HPとLPの頭打ち。街にいるなら全快のまま */
function settle(g: Game, m: Member) { refit(g, m); const s = sheetOf(m); const out = g.trip || g.run; m.hp = out ? Math.min(m.hp, s.max) : s.max; m.lp = out ? Math.min(m.lp, s.maxLp) : s.maxLp; }
export function equip(m: Member, slot: 0 | 1, wid: number | null) { if (wid !== null && m.arms[slot ? 0 : 1] === wid) m.arms[slot ? 0 : 1] = m.arms[slot]; m.arms[slot] = wid; }
export function toggleParty(g: Game, id: string): boolean { if (id === g.hero) return false; if (g.party.includes(id)) { g.party = g.party.filter((x) => x !== id); return true; } if (g.party.length >= PARTY) return false; g.party.push(id); return true; }

/* ───── 保存 ───── */
const KEY = 'gaikan.saga'; const WON = 'gaikan.saga.won';
type Any = Record<string, unknown>; const obj = (x: unknown): x is Any => typeof x === 'object' && x !== null && !Array.isArray(x);
const num = (x: unknown, d: number) => (typeof x === 'number' && Number.isFinite(x) ? x : d);
/** 前の版のセーブで旅の途中だったときに、足りない項目をおぎなう */
function mendTrip(t: Trip) { const law = t.tale.law; const st = t.law; if (law && !(obj(law) && isLaw(law.id) && typeof law.name === 'string')) delete t.tale.law; if (st && !(t.tale.law && obj(st) && Number.isFinite(st.n) && Number.isFinite(st.c) && Array.isArray(st.at) && st.at.every((n) => Number.isInteger(n)))) delete t.law; t.boons = (Array.isArray(t.boons) ? t.boons : []).filter((b) => obj(b) && Object.hasOwn(BOON, b.id) && num(b.left, 0) > 0); t.stride = num(t.stride, 0); t.works = (Array.isArray(t.works) ? t.works : []).filter((w) => obj(w) && Object.hasOwn(WORKS, w.id) && typeof w.name === 'string' && !!t.cells[w.at]).slice(-WORK_MAX).map((w) => ({ id: w.id, name: w.name.slice(0, 14), at: w.at, lv: clamp(Math.floor(num(w.lv, 1)), 0, WORK_LV), wait: clamp(Math.floor(num(w.wait, 1)), 1, 9), n: Math.max(0, Math.floor(num(w.n, 0))) })); if (t.away && !(obj(t.away) && Object.hasOwn(JOBS, t.away.job) && Array.isArray(t.away.who) && t.away.who.every((x) => typeof x === 'string') && num(t.away.left, 0) >= 1)) delete t.away; if (t.noise && !(obj(t.noise) && t.cells[t.noise.at] && num(t.noise.left, 0) >= 1 && num(t.noise.ear, 0) >= 1)) delete t.noise; if (t.swayed !== undefined) t.swayed = Math.max(0, Math.floor(num(t.swayed, 0))); if (t.rally && !Array.isArray(t.rally)) delete t.rally; t.owe = Math.max(0, num(t.owe, 0)); t.xp = Math.max(0, num(t.xp, 0)); t.lv = Math.max(0, Math.floor(num(t.lv, 0))); t.split = Array.isArray(t.split) && t.meet !== null ? t.split : null; t.draft = obj(t.draft) && Array.isArray(t.draft.cards) && t.draft.cards.length > 0 && t.draft.cards.every((c) => obj(c) && obj(c.gift)) ? t.draft : null; for (const c of t.cells) { c.lv = clamp(Math.round(num(c.lv, 1)), 1, 5); if (!Object.hasOwn(CELL, c.kind)) c.kind = 'plain'; const l = c.chest?.loot as { t: string; def?: string; it?: unknown } | undefined; if (l?.t === 'weapon' && !readGear(l.it)) c.chest!.loot = { t: 'weapon', it: craft(l.def && WEAPON[l.def] ? l.def : 'longsword', c.lv) }; } }
/** 前の版の武器には、ふつうの出来をあてる */
/** 付与した魔法。知らない鍵や、枠をこえた分は落とす */
function readRunes(w: Record<string, unknown>): { runes?: Rune[] } { const seen = new Set<string>(); const list = (Array.isArray(w.runes) ? w.runes : []).filter((r) => obj(r) && typeof r.k === 'string' && Object.hasOwn(RECIPE, r.k) && !seen.has(r.k) && !!seen.add(r.k)).slice(0, slotsOf({ rar: clamp(Math.floor(num(w.rar, 0)), 0, RAR_MAX), plus: clamp(Math.floor(num(w.plus, 0)), 0, 30) })).map((r) => ({ k: r.k as string, lv: clamp(Math.floor(num(r.lv, 1)), 1, RUNE_MAX) })); return list.length ? { runes: list } : {}; }
function readGear(w: unknown): Weapon | null {
  if (!obj(w) || typeof w.def !== 'string' || !(Object.hasOwn(WEAPON, w.def) || Object.hasOwn(WEAR, w.def))) return null; const top = clamp(Math.round(num(w.top, WEAPON[w.def]?.dur ?? 1)), 1, 400); const rar = clamp(Math.floor(num(w.rar, 0)), 0, RAR_MAX); const plus = clamp(Math.floor(num(w.plus, 0)), 0, 30);
  /* 前の版には出どころが無い。並の品と、鍛えてあった品を、店の品とみなす。鍛えたぶんは鉄にあてる */ const old = w.shop === undefined && w.steps === undefined && w.used === undefined; const shop = w.shop === true || (old && (plus > 0 || rar === 0)); const ok = (id: unknown): id is string => typeof id === 'string' && Object.hasOwn(PART, id) && !!stepFor({ def: w.def as string }, PART[id]!);
  const base = isWear({ def: w.def }) ? 'hide' : 'iron'; const steps = !shop ? [] : Array.isArray(w.steps) ? w.steps.filter(ok).slice(0, 30) : Array.from({ length: plus }, () => base);
  const x: Weapon = { id: num(w.id, 0), def: w.def, dur: clamp(num(w.dur, 1), 0, top), plus: steps.length, rar, q: clamp(num(w.q, 1), 0.5, 1.5), top, mods: readMods(w.mods), ...(typeof w.nick === 'string' ? { nick: w.nick.slice(0, 8) } : {}), ...(w.hex === true ? { hex: true } : {}), ...readRunes(w), ...(obj(w.brand) && typeof w.brand.at === 'string' && TOWN[w.brand.at] && readMods([w.brand.mod])[0] ? { brand: { at: w.brand.at, mod: readMods([w.brand.mod])[0]! } } : {}), ...(shop ? { shop } : {}), ...(ok(w.make) ? { make: w.make } : {}), ...(steps.length ? { steps } : {}), used: Math.max(0, num(w.used, 0)) };
  return x;
}
/** ランクの無い前の版のセーブには、果たした冒険の数だけ功績をあてる */
const readRank = (m: Any, tales: number) => { const rank = clamp(Math.floor(num(m.rank, 0)), 0, RANK_TOP); const orbs = clamp(Math.floor(num(m.orbs, 0)), 0, ORB_MAX); const open = (Array.isArray(m.open) ? m.open : []).filter((i, k, a): i is number => Number.isInteger(i) && i >= CORE && i < SLOTS && a.indexOf(i) === k).slice(0, rank + orbs + pathKeys(readPath(m.path).ch)); return { rank, orbs, open, merit: Math.max(0, num(m.merit, Math.min(60, tales * 3))) }; };
const few = (x: unknown, ok: (k: string) => boolean, top: number, lo = 0): Record<string, number> => (obj(x) ? Object.fromEntries(Object.entries(x).filter(([k, n]) => ok(k) && Number.isFinite(n)).map(([k, n]) => [k, clamp(n as number, lo, top)])) : {});
const readQuest = (q: unknown): Quest | null => (obj(q) && [q.id, q.form, q.at, q.stat, q.title, q.text, q.who].every((s) => typeof s === 'string') && !!TOWN[q.at as string] && num(q.need, 0) >= 1 && (q.ware === undefined || !!WARE[String(q.ware)]) ? { id: q.id as string, form: q.form as string, at: q.at as string, stat: q.stat as string, title: q.title as string, text: q.text as string, who: q.who as string, need: Math.floor(num(q.need, 1)), have: clamp(Math.floor(num(q.have, 0)), 0, num(q.need, 1)), gold: clamp(num(q.gold, 0), 0, 9999), trust: clamp(num(q.trust, 0), 0, 99), fame: clamp(num(q.fame, 0), 0, 99), ...(q.ware ? { ware: String(q.ware) } : {}), ...(Array.isArray(q.gift) && typeof q.gift[0] === 'string' && num(q.gift[1], 0) >= 1 ? { gift: [q.gift[0], Math.min(9, num(q.gift[1], 1))] as [string, number] } : {}), ...(Number.isInteger(q.saga) && SAGAS[q.at as string]?.[q.saga as number] ? { saga: q.saga as number } : {}), ...(typeof q.road === 'string' && TOWN[q.road] ? { road: q.road } : {}) } : null);
/** 街・特産品・冒険地・クエストの記録。前の版のセーブには無いので、はじめの形をあてる */
function readWorld(g: Game, x: Any) {
  g.at = typeof x.at === 'string' && TOWN[x.at] ? x.at : mainTale(g)?.place ?? heroOf(g).start; if (!TOWN[g.at]) g.at = heroOf(g).start; g.day = Math.max(1, Math.floor(num(x.day, 1))); g.towns = few(x.towns, (k) => !!TOWN[k], 9999); g.goods = Object.fromEntries(Object.entries(few(x.goods, (k) => !!WARE[k], 99)).map(([k, n]) => [k, Math.floor(n)]).filter(([, n]) => (n as number) > 0)) as Record<string, number>; g.market = few(x.market, (k) => { const [a, b] = k.split(':'); return !!TOWN[a!] && !!WARE[b!]; }, 1, -0.6);
  g.costs = Object.fromEntries(Object.keys(g.goods).map((k) => { const c = obj(x.costs) ? x.costs[k] : null; return [k, { n: Math.max(1, obj(c) ? num(c.n, 1) : g.goods[k]!), sum: Math.max(0, obj(c) ? num(c.sum, 0) : 0) }]; }));
  g.parts = Object.fromEntries(Object.entries(few(x.parts, (k) => OWN_PARTS.includes(k), 9999)).map(([k, n]) => [k, Math.floor(n)])); if (x.stockLv !== undefined) g.stockLv = clamp(Math.floor(num(x.stockLv, 1)), 1, 8); /* 商会の記録が無い前の版では、これまでの信用から決める */ g.guild = x.guild === undefined ? Object.values(g.towns).reduce((s, n) => s + n, 0) + g.record.tales * 6 : clamp(num(x.guild, 0), 0, 99999);
  g.seed = typeof x.seed === 'string' && /^[a-z0-9]{1,6}$/.test(x.seed) ? x.seed : g.seed; g.sites = obj(x.sites) ? Object.fromEntries(Object.entries(x.sites).flatMap(([k, s]) => (siteOf(k) && obj(s) ? [[k, { lv: clamp(Math.floor(num(s.lv, 0)), 0, SITE_TOP), n: Math.max(0, Math.floor(num(s.n, 0))), stars: clamp(Math.floor(num(s.stars, 0)), 0, 3), seen: clamp(num(s.seen, 0), 0, 1) }]] : []))) : {};
  g.folk = few(x.folk, (k) => !!FOLKS[k] || isMageKey(k), 99); g.spoke = few(x.spoke, (k) => !!FOLKS[k] || isMageKey(k) || isFindKey(k), 1e9); g.letters = few(x.letters, isTower, 9, 1); if (Array.isArray(x.heard)) { g.heard = []; for (const id of x.heard) if (typeof id === 'string' && (TOWN[id] || siteOf(id) || /^far:\d{1,3}$/.test(id) || (id.startsWith('deep:') && FOLKS[id.slice(5)]))) hear(g, id); } else { g.heard = []; recall(g, rankNow(g)); } hear(g, g.at);
  const lab = obj(x.lab) ? x.lab : {}; const el = (k: string) => (ELEMS as string[]).includes(k); g.lab = { motes: { ...noMotes(obj(x.lab) ? 0 : 4), ...few(lab.motes, el, MOTE_MAX) }, made: few(lab.made, (k) => Object.hasOwn(RECIPE, k), LEVELS, 1), tries: few(lab.tries, (k) => Object.hasOwn(RECIPE, k) || (k.startsWith('s:') && el(k.slice(2))) || (k.startsWith('r:') && Object.hasOwn(RECIPE, k.slice(2))) || k === 'a:fuse' || (k.startsWith('a:') && Object.hasOwn(BREW, k.slice(2))), 4), school: few(lab.school, el, SCHOOL_MAX), exam: Math.max(0, Math.floor(num(lab.exam, 0))), fine: few(lab.fine, (k) => Object.hasOwn(RECIPE, k), FINE_MAX, 1) };
  const flask = (Array.isArray(x.flask) ? x.flask : []).filter((b) => obj(b) && typeof b.id === 'string' && Object.hasOwn(BOON, b.id) && typeof b.name === 'string' && num(b.left, 0) > 0).slice(0, 11); if (flask.length) g.flask = flask as NonNullable<Game['flask']>; else delete g.flask;
  g.tips = few(x.tips, (k) => !!siteOf(k) || heroOf(g).tales.some((t) => k === `tale:${t.id}`), 5, 1); g.clues = clamp(Math.floor(num(x.clues, 0)), 0, CLUES - 1); g.inn = obj(x.inn) ? Object.fromEntries(Object.entries(x.inn).flatMap(([k, n]) => (TOWN[k] && obj(n) && num(n.day, 0) === g.day ? [[k, { day: g.day, done: (Array.isArray(n.done) ? n.done : []).filter((i): i is number => Number.isInteger(i)).slice(0, 9), mood: clamp(Math.floor(num(n.mood, 0)), 0, 3), acts: (Array.isArray(n.acts) ? n.acts : []).filter((a): a is string => typeof a === 'string').slice(0, 9) }]] : []))) : {}; g.den = obj(x.den) && typeof x.den.at === 'string' && TOWN[x.den.at] && num(x.den.till, 0) > g.day ? { at: x.den.at, till: Math.min(g.day + 9, num(x.den.till, 0)), v: clamp(Math.floor(num(x.den.v, 1)), 1, 5), stock: gears(x.den.stock).slice(0, 6) } : null; for (const k of Object.keys(g.sites)) if (k.startsWith('wild:')) hear(g, k);
  const list = (v: unknown) => (Array.isArray(v) ? v : []).map(readQuest).filter((q): q is Quest => !!q); g.quests = list(x.quests).slice(0, QUEST_MAX + 4); g.sagas = few(x.sagas, (k) => !!TOWN[k], 3); g.served = Math.max(0, Math.floor(num(x.served, 0))); g.bonds = (Array.isArray(x.bonds) ? x.bonds : []).filter((b, i, a): b is string => BONDS.some((y) => y.id === b) && a.indexOf(b) === i); g.medals = obj(x.medals) ? Object.fromEntries(Object.entries(x.medals).flatMap(([k, l]) => (Array.isArray(l) ? [[k, l.filter((m): m is string => typeof m === 'string' && !!MEDAL[m]).slice(0, 3)]] : []))) : {};
  if (obj(x.posts)) g.posts = Object.fromEntries(Object.entries(x.posts).flatMap(([k, l]) => (TOWN[k] ? [[k, list(l)]] : []))); else pinUp(g, rankNow(g), townsOpen(g));
}
const gears = (x: unknown): Weapon[] => (Array.isArray(x) ? x : []).map(readGear).filter((w): w is Weapon => !!w);
/** しまってある物語の隊を読む */
export function readBack(t: string): Game | null { try { const g = revive(JSON.parse(t)); return g && !g.run ? g : null; } catch { return null; } }
function readRun(x: Record<string, unknown>): Run | null {
  const words = (v: unknown, ok: (s: string) => boolean) => (Array.isArray(v) ? v : []).filter((s, i, a): s is string => typeof s === 'string' && ok(s) && a.indexOf(s) === i); const isC = (s: string) => Object.hasOwn(CURIO, s); if (typeof x.home !== 'string' || !readBack(x.home) || !num(x.seed, 0)) return null; const tr = obj(x.trove) ? x.trove : {};
  const r: Run = { seed: num(x.seed, 1), from: clamp(Math.floor(num(x.from, 1)), 1, FLOORS), know: clamp(Math.floor(num(x.know, 0)), 0, FLOORS), curios: words(x.curios, isC), spent: words(x.spent, isC), lost: words(x.lost, (s) => s.length < 20), log: obj(x.log) ? Object.fromEntries(Object.entries(x.log).filter(([k, n]) => k.length < 40 && num(n, 0) > 0)) as Run['log'] : {}, trove: { orb: clamp(Math.floor(num(tr.orb, 0)), 0, 10), gear: gears(tr.gear) }, home: x.home };
  if (Array.isArray(x.kits)) { const l = x.kits.filter((k) => obj(k) && isC(String(k.curio)) && obj(k.with)).map((k) => k as unknown as Kit).filter((k) => k.with.t !== 'gear' || !!readGear(k.with.w)); if (l.length) r.kits = l; } const p = words(x.picks, isC); if (p.length) r.picks = p; if (Array.isArray(x.mates)) r.mates = x.mates.flatMap((m): Mate[] => { if (!obj(m)) return []; if (typeof m.id === 'string') return [{ id: m.id }]; const made = readMade(m.made); return made ? [{ made }] : []; });
  if (Array.isArray(x.ways)) r.ways = x.ways.filter((w) => obj(w) && typeof w.door === 'string' && Object.hasOwn(DOORS, w.door) && num(w.k, -1) >= 0).map((w) => ({ door: w.door as DoorId, k: num(w.k, 0) })); if (x.shop === true) r.shop = true; if (x.owed === 'curio' || x.owed === 'ally') r.owed = x.owed; if (x.dead === true) r.dead = true; return r;
}
/** 取りこんだ結晶 */
const readGemmed = (x: unknown): Pick<Member, 'gem'> => { if (!obj(x)) return {}; const add = few(x.add, (k) => k === 'hp' || k === 'lp' || STATS.includes(k as never), 2000); const n = clamp(Math.floor(num(x.n, 0)), 0, 99); return n || Object.keys(add).length ? { gem: { n, add } } : {}; };
/** 壊れたセーブで画面が止まらないように、形を確かめてから使う */
export function revive(x: unknown): Game | null {
  if (!obj(x) || x.v !== VERSION || typeof x.hero !== 'string' || !HERO[x.hero] || !obj(x.members) || !Array.isArray(x.party) || !Array.isArray(x.weapons)) return null; const before = Object.values(MADE); const base = fresh(x.hero); const g = { ...base, ...x } as Game;
  g.weapons = gears(x.weapons).filter((w) => !isWear(w)); g.wears = gears(x.wears).filter(isWear); g.seq = Math.max(num(x.seq, 0), ...[...g.weapons, ...g.wears].map((w) => w.id)); g.stock = gears(x.stock); g.books = readBooks(x.books); g.shelf = Array.isArray(x.shelf) ? readBooks(x.shelf) : base.shelf; g.gold = Math.max(0, num(x.gold, 0)); g.chapter = clamp(Math.floor(num(x.chapter, 0)), 0, 5); readWorld(g, x);
  g.made = (Array.isArray(x.made) ? x.made : []).map(readMade).filter((m, i, a): m is Made => !!m && a.findIndex((q) => q?.id === m.id) === i).slice(0, MADE_MAX); /* 印の無い前の版の仲間には、いつ読んでも同じ印をつける */ for (const m of g.made) m.uid ??= `${g.seed}.${m.id.slice(3)}`; register(g);
  g.deep = clamp(Math.floor(num(x.deep, 0)), 0, FLOORS); g.feats = (Array.isArray(x.feats) ? x.feats : []).filter((f, i, a): f is string => typeof f === 'string' && a.indexOf(f) === i); g.after = x.after === true; delete g.perks; const dv = x.dive; if (!(obj(dv) && num(dv.n, -1) >= 0 && num(dv.floor, -1) >= 0)) delete g.dive; else g.dive = { n: Math.floor(num(dv.n, 1)), floor: clamp(Math.floor(num(dv.floor, 1)), 0, FLOORS), trial: clamp(Math.floor(num(dv.trial, 0)), 0, 10), gold: Math.max(0, num(dv.gold, 0)), fame: Math.max(0, num(dv.fame, 0)), xp: Math.max(0, num(dv.xp, 0)), lv: Math.max(0, Math.floor(num(dv.lv, 0))), prizes: (Array.isArray(dv.prizes) ? dv.prizes : []).filter((p): p is string => typeof p === 'string') }; delete g.run; if (obj(x.run)) { const r = g.dive && readRun(x.run); /* 潜行が読めなければ、しまってある物語の隊へもどる */ if (!r) return typeof x.run.home === 'string' ? readBack(x.run.home) : null; g.run = r; register(g); }
  const ms: Record<string, Member> = {}; const inSouls = obj(x.dark) && Array.isArray(x.dark.souls) ? Object.fromEntries(x.dark.souls.flatMap((s) => (obj(s) && typeof s.id === 'string' && obj(s.member) && !(s.id in (x.members as Any)) ? [[s.id, s.member]] : []))) : {}; /* 飾った結晶や伴侶の力は、仲間の最大HPに効くので、先に読む */ g.dark = readDark(x.dark, inSouls as unknown as Record<string, Member>); if (!g.dark) delete g.dark; g.life = readLife(x.life, Object.keys(x.members).filter((id) => PERSON[id] && id !== x.hero)); if (!g.life) delete g.life; g.bento = readBento(x.bento); if (!g.bento) delete g.bento; for (const [id, m] of Object.entries({ ...x.members, ...inSouls })) { if (!PERSON[id] || !obj(m) || !Array.isArray(m.board) || !Array.isArray(m.arts) || !Array.isArray(m.arms)) continue; ms[id] = { id, hp: num(m.hp, 1), lp: num(m.lp, 1), ...readRank(m, num(obj(x.record) ? x.record.tales : 0, 0)), board: Array.from({ length: SLOTS }, (_, i) => { const p = (m.board as unknown[])[i]; return obj(p) && typeof p.kind === 'string' && Object.hasOwn(KINDS, p.kind) ? { kind: p.kind as Panel['kind'], lv: clamp(num(p.lv, 1), 1, 5), ...(readMods([p.mod])[0] ? { mod: readMods([p.mod])[0]! } : {}) } : null; }), arts: (m.arts as unknown[]).filter((a): a is string => typeof a === 'string' && Object.hasOwn(ARTS, a) && !a.startsWith('w:')), spells: (Array.isArray(m.spells) ? m.spells : []).filter((a, i, o): a is string => typeof a === 'string' && !!g.lab.made[a] && o.indexOf(a) === i).slice(0, SPELL_MAX), arms: [0, 1].map((i) => { const w = (m.arms as unknown[])[i]; return typeof w === 'number' && g.weapons.some((q) => q.id === w) ? w : null; }) as Member['arms'], grown: num(m.grown, 0), used: obj(m.used) ? (m.used as Member['used']) : {}, know: readKinds(m.know, KNOW_MAX), prac: readKinds(m.prac, 9999), wear: [0, 1].map((i) => { const w = Array.isArray(m.wear) ? m.wear[i] : null; return typeof w === 'number' && g.wears.some((q) => q.id === w && WEAR[q.def]!.slot === i) ? w : null; }) as Member['wear'], path: readPath(m.path), ...readGemmed(m.gem), gear: [], gifts: readGifts(m.gifts, readMods).slice(0, PROOF_MAX), boost: readGifts(m.boost, readMods) }; refit(g, ms[id]!); }
  // 所属する塔と位。塔が1つだった前の版のセーブでは、その人の塔か、いちばん詳しい属性の塔にする
  const xl = obj(x.lab) ? x.lab : {}; for (const m of Object.values(ms)) { const t = (((x.members as Any)[m.id] ?? inSouls[m.id]) as Any).tower; const own = PERSON[m.id]!.seat; const has = obj(t) ? clamp(Math.floor(num(t.rank, 0)), 0, SEAT_TOP) : typeof xl.exam === 'number' ? 0 : own?.rank ?? 0; const old = !(obj(t) && isTower(t.id)); const r = has && old ? Math.max(has, own?.rank ?? 0) : has; if (r) m.tower = { id: obj(t) && isTower(t.id) ? t.id : own?.id ?? bestTower(m), rank: r, pts: clamp(Math.floor(num(obj(t) ? t.pts : 0, 0)), SEAT_AT[r]!, 999) }; else delete m.tower; }
  const was = typeof xl.exam === 'number' ? 0 : oldSeat(obj(xl.made) ? (xl.made as Record<string, number>) : {}, obj(xl.school) ? (xl.school as Record<string, number>) : {}); if (was) { const m = Object.values(ms).reduce((a, b) => (Math.max(...ELEMS.map((e) => skillOf(b, e))) > Math.max(...ELEMS.map((e) => skillOf(a, e))) ? b : a)); m.tower = { id: m.tower?.id ?? bestTower(m), rank: Math.max(was, m.tower?.rank ?? 0), pts: SEAT_AT[Math.max(was, m.tower?.rank ?? 0)]! }; }
  for (const m of Object.values(ms)) m.board = m.board.map((p, i) => (i < CORE || m.open.includes(i) ? p : null));
  const kept: typeof ms = {}; for (const id of Object.keys(inSouls)) if (ms[id]) { kept[id] = ms[id]; delete ms[id]; } if (g.dark) g.dark = readDark(x.dark, kept)!;
  if (!ms[g.hero]) { register({ made: before }); return null; } g.made = g.made.filter((m) => ms[m.id] || kept[m.id]); g.members = ms; g.party = (x.party as unknown[]).filter((id, i, a): id is string => typeof id === 'string' && !!ms[id] && a.indexOf(id) === i).slice(0, PARTY); if (!g.party.includes(g.hero)) g.party.unshift(g.hero); g.bag = Object.fromEntries(ITEM_IDS.map((i) => [i, Math.max(0, num(obj(x.bag) ? x.bag[i] : 0, 0))])) as Game['bag']; g.record = { ...base.record, ...(obj(x.record) ? x.record : {}) } as Game['record'];
  if (!obj(x.trip) || !Array.isArray(x.trip.cells) || !Array.isArray(x.trip.tokens) || !obj(x.trip.tale)) g.trip = null; else { mendTrip(g.trip!); const b = g.trip!.band; if (b) { const who = obj(b) && Array.isArray(b.who) ? g.party.filter((id) => b.who.includes(id)) : []; if (!who.length || who.length >= g.party.length || !g.trip!.cells[b.at] || g.trip!.away) delete g.trip!.band; else g.trip!.band = { who, at: b.at, owe: Math.max(0, num(b.owe, 0)), ...(b.hold === true ? { hold: true } : {}) }; } if (!g.trip!.band) delete g.trip!.owe; } if (g.dive && !g.trip && !g.dive.n && !g.run) delete g.dive; if (!obj(x.reward) || !Array.isArray(x.reward.queue) || !obj(x.reward.offers)) g.reward = null; else { const r = g.reward!; r.re = num(r.re, 0); r.rank = num(r.rank, 1); if (r.mastery) { const ok = (v: unknown) => (Array.isArray(v) ? v : []).filter((q) => obj(q) && typeof q.who === 'string' && !!ms[q.who] && Object.hasOwn(KINDS, String(q.k))); r.mastery = { got: ok(r.mastery.got), near: ok(r.mastery.near) }; } if (r.thanks) { const l = (Array.isArray(r.thanks) ? (r.thanks as unknown[]) : []).flatMap((q): Thanks[] => { if (!obj(q)) return []; if (q.t === 'gear') { const w = readGear(q.w); return w ? [{ t: 'gear', w }] : []; } if (q.t === 'book') return typeof q.k === 'string' && Object.hasOwn(KINDS, q.k) ? [{ t: 'book', k: q.k as Kind }] : []; return q.t === 'goods' ? [{ t: 'goods', gold: Math.max(0, num(q.gold, 0)), salve: Math.max(0, num(q.salve, 0)), whet: Math.max(0, num(q.whet, 0)), ...(num(q.orb, 0) > 0 ? { orb: 1 } : {}) }] : []; }); if (l.length) r.thanks = l; else delete r.thanks; } if (r.keepN !== undefined) r.keepN = clamp(Math.floor(num(r.keepN, 1)), 1, 9); r.keep = readProofs(r.keep); if (!r.queue.length && !r.keep.length && !r.thanks && !r.mastery) g.reward = null; } if (!Array.isArray(x.subs)) g.subs = base.subs; if (!Array.isArray(x.stock) || g.stock.length !== x.stock.length) g.stock = base.stock; if (!Array.isArray(x.done)) g.done = []; if (!obj(x.told)) g.told = {}; if (typeof x.greet !== 'string') catchUp(g); return g;
}
export const save = (g: Game) => { try { localStorage.setItem(KEY, JSON.stringify(g)); return true; } catch { return false; } };
export function load(): Game | null { try { const t = localStorage.getItem(KEY); return t ? revive(JSON.parse(t)) : null; } catch { return null; } }
export function wipe() { try { localStorage.removeItem(KEY); } catch { /* 保存できない環境では何もしない */ } }
export function winners(): string[] { try { const x: unknown = JSON.parse(localStorage.getItem(WON) ?? '[]'); return Array.isArray(x) ? x.filter((i): i is string => typeof i === 'string') : []; } catch { return []; } }
export function crown(id: string) { try { localStorage.setItem(WON, JSON.stringify([...new Set([...winners(), id])])); } catch { /* 同上 */ } }

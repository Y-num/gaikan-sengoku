/** 町と物語の進み。冒険への出発、成功と失敗、買い物、保存 */
import type { Game, Gift, ItemId, Kind, Look, Made, Member, Mod, Panel, Tale, Trip, Weapon } from './types';
import { HERO, SUBS } from './tales';
import { HAPPENINGS } from './happenings';
import { PLACES } from './places';
import { ALL_KINDS, KINDS } from './kinds';
import { ARTS } from './arts';
import { MADE, PERSON } from './people';
import { MADE_MAX, PARTY, madeCost, readMade, register, welcome } from './make';
import { WORKS, WORK_LV, WORK_MAX } from './works';
import { BOON, CELL } from './cells';
import { FLOORS, bestDepth, rewardRank } from './depths';
import { ITEMS, ITEM_IDS, WEAPON, WEAPONS } from './goods';
import { RAR_MAX, WEAR, craft, defOf, engrave, find, isWear, own, readMods, refit, retune, topOf, valueOf, weaponName } from './gear';
import { GIFT_MAX, bestMod, readGifts } from './gifts';
import { newMember, offersFor, sheetOf } from './grow';
import { KNOW_MAX, addBook, harvest, readBooks, readKinds } from './learn';
import { JOBS } from './squad';
import { makeTrip } from './board';
import { clamp, pick, shuffle } from './rng';

export const VERSION = 1; export { PARTY };
export function newGame(heroId: string): Game { const g = fresh(heroId); register(g); return g; }
function fresh(heroId: string): Game {
  const h = HERO[heroId]!; const g: Game = { v: VERSION, hero: heroId, party: [], members: {}, gold: 200, weapons: [], seq: 0, bag: { salve: 2, elixir: 1, whet: 1, smoke: 1, log: 2, rope: 1, iron: 1, food: 2, cloth: 1 }, chapter: 0, done: [], subs: [], trip: null, reward: null, camp: null, ended: false, told: {}, stock: [], record: { tales: 0, wins: 0, chain: 0, arts: 0 }, made: [], deep: 0, feats: [], after: false, wears: [], books: [], shelf: [] };
  for (const id of h.party) join(g, id); restock(g); return g;
}
export function join(g: Game, id: string): boolean { if (g.members[id] || !PERSON[id]) return false; g.members[id] = newMember(g, id, g.chapter); if (g.party.length < PARTY) g.party.push(id); return true; }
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
export function dismiss(g: Game, id: string) { if (id === g.hero || !g.made.some((m) => m.id === id)) return; g.made = g.made.filter((m) => m.id !== id); delete g.members[id]; g.party = g.party.filter((x) => x !== id); register(g); }

/* ───── 百層の迷宮 ───── */
/** 入れるのは、着いたことのある層の1つ先まで */
export const canEnter = (g: Game, n: number) => n >= 1 && n <= bestDepth(g.deep);

/** いまの力に見合った危険度 */
export const rankNow = (g: Game) => clamp(mainTale(g)?.rank ?? 6, 1, 6);
/** 町は、いま向かっている物語の土地に立つ */
export const townPlace = (g: Game) => PLACES[mainTale(g)?.place ?? heroOf(g).start]!;

const LEVEL: Record<string, number> = { fort: 1, ferry: 1, forest: 2, port: 3, mine: 3, gate: 3, cathedral: 4, castle: 5 };
export function restock(g: Game) {
  const r = rankNow(g); const goods = goodsRank(g); const ok = Object.keys(LEVEL).filter((p) => LEVEL[p]! <= r && LEVEL[p]! >= r - 2); const places = shuffle(ok.length ? ok : ['fort']);
  g.subs = shuffle(SUBS).slice(0, 2).map((s, i) => { const place = places[i % places.length]!; const name = PLACES[place]!.name; const rank = clamp(r - (i === 0 ? 1 : 0), 1, 5); const size = 5 + Math.floor(rank / 2); const pool = PLACES[place]!.foes; const lead = pick(pool);
    return { id: `s${g.record.tales}-${i}`, title: pick(s.titles), place, rank, size, turns: Math.round((size * 4 + 6) * s.turns), brief: s.brief(name), open: [[null, s.open]], events: shuffle(HAPPENINGS).slice(0, 1), goal: { kind: s.goal, text: s.text, need: 2, ...(s.goal === 'boss' ? { foes: [lead, pick(pool), lead].slice(0, rank < 2 ? 2 : 3) } : {}) }, close: [[null, s.close]], main: false, gold: 70 + rank * 40 }; });
  g.shelf = shuffle(ALL_KINDS).slice(0, 3);
  // 武器4つと、防具・飾り4つ。同じ名の品でも、出来と効果は毎回ちがう
  const luck = bestMod(g, 'luck'); const rank = Math.max(1, goods - 1); g.stock = Array.from({ length: 8 }, (_, i) => ({ ...find(rank, goodsHard(g), { luck, only: i < 4 ? 'w' : 'x', min: i % 4 === 3 ? 1 : 0 }), id: -1 - i })).sort((a, b) => Number(isWear(a)) - Number(isWear(b)) || valueOf(a) - valueOf(b));
}
/** 町に並ぶ品と、鍛冶の腕。物語の進みか、迷宮の深さで上がる */
export const goodsRank = (g: Game) => Math.max(rankNow(g), Math.min(8, 1 + Math.floor(g.deep / 12)));
export const goodsHard = (g: Game) => Math.max(rankNow(g), 1 + g.deep / 11);

export function restore(g: Game) { for (const m of Object.values(g.members)) { m.boost = []; refit(g, m); const s = sheetOf(m); m.hp = s.max; m.lp = s.maxLp; } }
export function depart(g: Game, tale: Tale) { restore(g); g.party.unshift(...g.party.splice(g.party.indexOf(g.hero), 1)); for (const m of Object.values(g.members)) m.used = {}; g.camp = JSON.stringify({ ...g, camp: null }); g.trip = makeTrip(tale, bestMod(g, 'luck')); }
/** 冒険を終えて町へ帰る。仲間ごとに4枚の札が示される */
/** 冒険を終えたとき、たまった熟練が技能になる */
export function finish(g: Game): { tale: Tale; joined: string[]; last: boolean; prize: string | null } {
  const mastery = harvest(g); const tale = g.trip!.tale; const luck = bestMod(g, 'luck'); const keep: { who: string; gift: Gift }[] = []; for (const id of g.party) for (const x of g.members[id]!.boost) if (!keep.some((k) => k.gift.id === x.id && k.gift.name === x.name)) keep.push({ who: id, gift: x }); g.trip = null; g.camp = null; g.gold += tale.gold; g.record.tales += 1; if (!tale.floor) g.done.push(tale.title); let prize: string | null = null;
  // 10層ごとの主をはじめて倒すと、名のある武器が手に入る
  if (tale.floor && tale.floor > g.deep) { g.deep = tale.floor; if (tale.floor % 10 === 0) { const top = Math.min(8, 3 + Math.floor(tale.floor / 18)); const o = WEAPONS.filter((w) => w.rank <= top && w.id !== 'crownblade' && w.id !== 'wolfblade').sort((a, b) => b.rank - a.rank); const d = pick(o.filter((w) => w.rank === o[0]!.rank)); const w = own(g, { ...craft(d.id, 1 + tale.floor / 11, { luck, min: 2 }), plus: 1 }); prize = weaponName(w); } } const last = tale.main && g.chapter === heroOf(g).tales.length - 1;
  for (const [id, m] of Object.entries(g.members)) m.grown += g.party.includes(id) ? 6 : 9; if (tale.main) g.chapter += 1; if (last) g.ended = true;
  const rank = tale.floor ? rewardRank(tale.floor) : tale.main ? tale.rank : Math.max(1, tale.rank - 0.4); g.reward = { queue: [...g.party], offers: Object.fromEntries(g.party.map((id) => [id, offersFor(g.members[id]!, rank)])), re: 0, keep, rank, ...(mastery.got.length || mastery.near.length ? { mastery } : {}) };
  const joined = (tale.join ?? []).filter((id) => join(g, id)); restore(g); restock(g); return { tale, joined, last, prize };
}
/** 失敗。拾った物と覚えた技は残り、町へ帰る */
export function retreat(g: Game) { g.trip = null; g.camp = null; restore(g); }
/** 旅立つ前へ戻す */
export function rewind(g: Game): Game { return g.camp ? revive(JSON.parse(g.camp)) ?? g : g; }
export function setPanel(g: Game, id: string, p: Panel, slot: number) { const m = g.members[id]!; m.board[slot] = { ...p }; const s = sheetOf(m); m.hp = s.max; if (g.reward) { g.reward.queue = g.reward.queue.filter((x) => x !== id); delete g.reward.offers[id]; if (!g.reward.queue.length && !g.reward.keep.length) g.reward = null; } }
/** 札の引き直し。1回目は無料、そのあとは倍々に高くなる */
export const rerollCost = (g: Game) => (g.reward?.re ? 40 * 2 ** (g.reward.re - 1) : 0);
export function reroll(g: Game, id: string): boolean { const r = g.reward; const n = rerollCost(g); if (!r || !r.offers[id] || g.gold < n) return false; g.gold -= n; r.re += 1; r.offers[id] = offersFor(g.members[id]!, r.rank); return true; }

/* ───── 店と鍛冶 ───── */
export const discount = (g: Game) => 1 - Math.min(0.3, Math.max(0, ...g.party.map((id) => sheetOf(g.members[id]!).skills.talk ?? 0)) * 0.05);
export const price = (g: Game, id: ItemId) => Math.round(ITEMS[id].price * discount(g));
export function buy(g: Game, id: ItemId): boolean { const n = price(g, id); if (g.gold < n) return false; g.gold -= n; g.bag[id] += 1; return true; }
/** 秘伝の値段。深くもぐるほど、町の相場も上がる */
export const bookPrice = (g: Game) => Math.round((150 + goodsRank(g) * 45) * discount(g));
export function buyBook(g: Game, k: Kind): boolean { const n = bookPrice(g); if (g.gold < n || !g.shelf.includes(k)) return false; g.gold -= n; g.shelf = g.shelf.filter((x) => x !== k); addBook(g, k); return true; }
export const gearPrice = (g: Game, w: Weapon) => Math.round(valueOf(w) * discount(g));
export function buyGear(g: Game, w: Weapon): Weapon | null { const n = gearPrice(g, w); if (g.gold < n || !g.stock.includes(w)) return null; g.gold -= n; g.stock = g.stock.filter((x) => x !== w); return own(g, w); }
/** 持っている品。武器も防具も飾りも */
export const gearOf = (g: Game, wid: number) => g.weapons.find((x) => x.id === wid) ?? g.wears.find((x) => x.id === wid)!;
export const worthOf = (g: Game, wid: number) => { const w = gearOf(g, wid); return Math.round(valueOf(w) * 0.32 * (0.3 + 0.7 * (w.dur / topOf(w))) * (1 + w.plus * 0.2)); };
export function sell(g: Game, wid: number) { g.gold += worthOf(g, wid); g.weapons = g.weapons.filter((w) => w.id !== wid); g.wears = g.wears.filter((w) => w.id !== wid); }
export const repairCost = (g: Game, wid: number) => { const w = gearOf(g, wid); return Math.ceil(((topOf(w) - w.dur) / topOf(w)) * defOf(w).price * 0.22); };
export function repair(g: Game, wid: number): boolean { const n = repairCost(g, wid); if (g.gold < n) return false; const w = g.weapons.find((x) => x.id === wid)!; g.gold -= n; w.dur = topOf(w); return true; }
/** 鍛えられる上限。迷宮を20層下りるごとに1つ上がる */
export const forgeTop = (g: Game) => 5 + Math.floor(g.deep / 20);
export const forgeCost = (g: Game, wid: number) => { const w = gearOf(g, wid); return Math.round(60 + defOf(w).price * 0.3 * (w.plus + 1)); };
const fitAll = (g: Game) => { for (const m of Object.values(g.members)) { refit(g, m); m.hp = sheetOf(m).max; m.lp = sheetOf(m).maxLp; } };
export function forge(g: Game, wid: number): boolean { const w = gearOf(g, wid); const n = forgeCost(g, wid); if (w.plus >= forgeTop(g) || g.gold < n) return false; g.gold -= n; w.plus += 1; fitAll(g); return true; }
/** 効果の打ち直し。希少度はそのままで、効果がすべて入れかわる */
export const retuneCost = (g: Game, wid: number) => { const w = gearOf(g, wid); return Math.round(40 + defOf(w).price * 0.18 * (1 + w.rar)); };
export function reforge(g: Game, wid: number): boolean { const n = retuneCost(g, wid); if (g.gold < n) return false; g.gold -= n; retune(gearOf(g, wid), goodsHard(g)); fitAll(g); return true; }
/** 効果をもう1つ刻み、希少度を上げる */
export const engraveCost = (g: Game, wid: number) => { const w = gearOf(g, wid); return Math.round((90 + defOf(w).price * 0.55) * (1 + w.rar * 1.1)); };
export function carve(g: Game, wid: number): Mod | null { const w = gearOf(g, wid); const n = engraveCost(g, wid); if (w.rar >= RAR_MAX || g.gold < n) return null; const m = engrave(w, goodsHard(g)); if (m) { g.gold -= n; fitAll(g); } return m; }
/** 防具と飾りの付けかえ。1つの品は1人だけ */
export function putOn(g: Game, m: Member, slot: 0 | 1, wid: number | null) { for (const x of Object.values(g.members)) if (wid !== null && x !== m && x.wear.includes(wid)) { x.wear[slot] = null; refit(g, x); } m.wear[slot] = wid; settle(g, m); }
export function arm(g: Game, m: Member, slot: 0 | 1, wid: number | null) { equip(m, slot, wid); settle(g, m); }
/** 効果が変わったあとの、HPとLPの頭打ち。町にいるなら全快のまま */
function settle(g: Game, m: Member) { refit(g, m); const s = sheetOf(m); m.hp = g.trip ? Math.min(m.hp, s.max) : s.max; m.lp = g.trip ? Math.min(m.lp, s.maxLp) : s.maxLp; }
export function equip(m: Member, slot: 0 | 1, wid: number | null) { if (wid !== null && m.arms[slot ? 0 : 1] === wid) m.arms[slot ? 0 : 1] = m.arms[slot]; m.arms[slot] = wid; }
export function toggleParty(g: Game, id: string): boolean { if (id === g.hero) return false; if (g.party.includes(id)) { g.party = g.party.filter((x) => x !== id); return true; } if (g.party.length >= PARTY) return false; g.party.push(id); return true; }

/* ───── 保存 ───── */
const KEY = 'gaikan.saga'; const WON = 'gaikan.saga.won';
type Any = Record<string, unknown>; const obj = (x: unknown): x is Any => typeof x === 'object' && x !== null && !Array.isArray(x);
const num = (x: unknown, d: number) => (typeof x === 'number' && Number.isFinite(x) ? x : d);
/** 前の版のセーブで旅の途中だったときに、足りない項目をおぎなう */
function mendTrip(t: Trip) { t.boons = (Array.isArray(t.boons) ? t.boons : []).filter((b) => obj(b) && Object.hasOwn(BOON, b.id) && num(b.left, 0) > 0); t.stride = num(t.stride, 0); t.works = (Array.isArray(t.works) ? t.works : []).filter((w) => obj(w) && Object.hasOwn(WORKS, w.id) && typeof w.name === 'string' && !!t.cells[w.at]).slice(-WORK_MAX).map((w) => ({ id: w.id, name: w.name.slice(0, 14), at: w.at, lv: clamp(Math.floor(num(w.lv, 1)), 0, WORK_LV), wait: clamp(Math.floor(num(w.wait, 1)), 1, 9), n: Math.max(0, Math.floor(num(w.n, 0))) })); if (t.away && !(obj(t.away) && Object.hasOwn(JOBS, t.away.job) && Array.isArray(t.away.who) && t.away.who.every((x) => typeof x === 'string') && num(t.away.left, 0) >= 1)) delete t.away; t.xp = Math.max(0, num(t.xp, 0)); t.lv = Math.max(0, Math.floor(num(t.lv, 0))); t.split = Array.isArray(t.split) && t.meet !== null ? t.split : null; t.draft = obj(t.draft) && Array.isArray(t.draft.cards) && t.draft.cards.length > 0 && t.draft.cards.every((c) => obj(c) && obj(c.gift)) ? t.draft : null; for (const c of t.cells) { c.lv = clamp(Math.round(num(c.lv, 1)), 1, 5); if (!Object.hasOwn(CELL, c.kind)) c.kind = 'plain'; const l = c.chest?.loot as { t: string; def?: string; it?: unknown } | undefined; if (l?.t === 'weapon' && !readGear(l.it)) c.chest!.loot = { t: 'weapon', it: craft(l.def && WEAPON[l.def] ? l.def : 'longsword', c.lv) }; } }
/** 前の版の武器には、ふつうの出来をあてる */
function readGear(w: unknown): Weapon | null { if (!obj(w) || typeof w.def !== 'string' || !(Object.hasOwn(WEAPON, w.def) || Object.hasOwn(WEAR, w.def))) return null; const top = clamp(Math.round(num(w.top, WEAPON[w.def]?.dur ?? 1)), 1, 200); return { id: num(w.id, 0), def: w.def, dur: clamp(num(w.dur, 1), 0, top), plus: clamp(Math.floor(num(w.plus, 0)), 0, 20), rar: clamp(Math.floor(num(w.rar, 0)), 0, RAR_MAX), q: clamp(num(w.q, 1), 0.5, 1.5), top, mods: readMods(w.mods), ...(typeof w.nick === 'string' ? { nick: w.nick.slice(0, 8) } : {}), ...(w.hex === true ? { hex: true } : {}) }; }
const gears = (x: unknown): Weapon[] => (Array.isArray(x) ? x : []).map(readGear).filter((w): w is Weapon => !!w);
/** 壊れたセーブで画面が止まらないように、形を確かめてから使う */
export function revive(x: unknown): Game | null {
  if (!obj(x) || x.v !== VERSION || typeof x.hero !== 'string' || !HERO[x.hero] || !obj(x.members) || !Array.isArray(x.party) || !Array.isArray(x.weapons)) return null; const before = Object.values(MADE); const base = fresh(x.hero); const g = { ...base, ...x } as Game;
  g.weapons = gears(x.weapons).filter((w) => !isWear(w)); g.wears = gears(x.wears).filter(isWear); g.seq = Math.max(num(x.seq, 0), ...[...g.weapons, ...g.wears].map((w) => w.id)); g.stock = gears(x.stock); g.books = readBooks(x.books); g.shelf = Array.isArray(x.shelf) ? readBooks(x.shelf) : base.shelf; g.gold = Math.max(0, num(x.gold, 0)); g.chapter = clamp(Math.floor(num(x.chapter, 0)), 0, 5);
  g.made = (Array.isArray(x.made) ? x.made : []).map(readMade).filter((m, i, a): m is Made => !!m && a.findIndex((q) => q?.id === m.id) === i).slice(0, MADE_MAX); register(g);
  g.deep = clamp(Math.floor(num(x.deep, 0)), 0, FLOORS); g.feats = (Array.isArray(x.feats) ? x.feats : []).filter((f, i, a): f is string => typeof f === 'string' && a.indexOf(f) === i); g.after = x.after === true;
  const ms: Record<string, Member> = {}; for (const [id, m] of Object.entries(x.members)) { if (!PERSON[id] || !obj(m) || !Array.isArray(m.board) || !Array.isArray(m.arts) || !Array.isArray(m.arms)) continue; ms[id] = { id, hp: num(m.hp, 1), lp: num(m.lp, 1), board: Array.from({ length: 7 }, (_, i) => { const p = (m.board as unknown[])[i]; return obj(p) && typeof p.kind === 'string' && Object.hasOwn(KINDS, p.kind) ? { kind: p.kind as Panel['kind'], lv: clamp(num(p.lv, 1), 1, 5), ...(readMods([p.mod])[0] ? { mod: readMods([p.mod])[0]! } : {}) } : null; }), arts: (m.arts as unknown[]).filter((a): a is string => typeof a === 'string' && Object.hasOwn(ARTS, a)), arms: [0, 1].map((i) => { const w = (m.arms as unknown[])[i]; return typeof w === 'number' && g.weapons.some((q) => q.id === w) ? w : null; }) as Member['arms'], grown: num(m.grown, 0), used: obj(m.used) ? (m.used as Member['used']) : {}, know: readKinds(m.know, KNOW_MAX), prac: readKinds(m.prac, 9999), wear: [0, 1].map((i) => { const w = Array.isArray(m.wear) ? m.wear[i] : null; return typeof w === 'number' && g.wears.some((q) => q.id === w && WEAR[q.def]!.slot === i) ? w : null; }) as Member['wear'], gear: [], gifts: readGifts(m.gifts, readMods).slice(0, GIFT_MAX), boost: readGifts(m.boost, readMods) }; refit(g, ms[id]!); }
  if (!ms[g.hero]) { register({ made: before }); return null; } g.made = g.made.filter((m) => ms[m.id]); g.members = ms; g.party = (x.party as unknown[]).filter((id, i, a): id is string => typeof id === 'string' && !!ms[id] && a.indexOf(id) === i).slice(0, PARTY); if (!g.party.includes(g.hero)) g.party.unshift(g.hero); g.bag = Object.fromEntries(ITEM_IDS.map((i) => [i, Math.max(0, num(obj(x.bag) ? x.bag[i] : 0, 0))])) as Game['bag']; g.record = { ...base.record, ...(obj(x.record) ? x.record : {}) } as Game['record'];
  if (!obj(x.trip) || !Array.isArray(x.trip.cells) || !Array.isArray(x.trip.tokens) || !obj(x.trip.tale)) g.trip = null; else mendTrip(g.trip!); if (!obj(x.reward) || !Array.isArray(x.reward.queue) || !obj(x.reward.offers)) g.reward = null; else { const r = g.reward!; r.re = num(r.re, 0); r.rank = num(r.rank, 1); if (r.mastery) { const ok = (v: unknown) => (Array.isArray(v) ? v : []).filter((q) => obj(q) && typeof q.who === 'string' && !!ms[q.who] && Object.hasOwn(KINDS, String(q.k))); r.mastery = { got: ok(r.mastery.got), near: ok(r.mastery.near) }; } r.keep = (Array.isArray(r.keep) ? r.keep : []).filter((k) => obj(k) && !!ms[k.who] && obj(k.gift)); } if (!Array.isArray(x.subs)) g.subs = base.subs; if (!Array.isArray(x.stock) || g.stock.length !== x.stock.length) g.stock = base.stock; if (!Array.isArray(x.done)) g.done = []; return g;
}
export const save = (g: Game) => { try { localStorage.setItem(KEY, JSON.stringify(g)); return true; } catch { return false; } };
export function load(): Game | null { try { const t = localStorage.getItem(KEY); return t ? revive(JSON.parse(t)) : null; } catch { return null; } }
export function wipe() { try { localStorage.removeItem(KEY); } catch { /* 保存できない環境では何もしない */ } }
export function winners(): string[] { try { const x: unknown = JSON.parse(localStorage.getItem(WON) ?? '[]'); return Array.isArray(x) ? x.filter((i): i is string => typeof i === 'string') : []; } catch { return []; } }
export function crown(id: string) { try { localStorage.setItem(WON, JSON.stringify([...new Set([...winners(), id])])); } catch { /* 同上 */ } }

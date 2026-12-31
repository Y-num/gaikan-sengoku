/** 町と物語の進み。冒険への出発、成功と失敗、買い物、保存 */
import type { Game, Look, Made, Member, Panel, Tale, Trip } from './types';
import { HERO, SUBS } from './tales';
import { HAPPENINGS } from './happenings';
import { PLACES } from './places';
import { KINDS } from './kinds';
import { ARTS } from './arts';
import { MADE, PERSON } from './people';
import { MADE_MAX, madeCost, readMade, register } from './make';
import { BOON, CELL } from './cells';
import { FLOORS, bestDepth, rewardRank } from './depths';
import { ITEMS, ITEM_IDS, WEAPON, WEAPONS } from './goods';
import { newMember, offersFor, sheetOf } from './grow';
import { makeTrip } from './board';
import { clamp, pick, shuffle } from './rng';

export const VERSION = 1; export const PARTY = 5;
export function newGame(heroId: string): Game { const g = fresh(heroId); register(g); return g; }
function fresh(heroId: string): Game {
  const h = HERO[heroId]!; const g: Game = { v: VERSION, hero: heroId, party: [], members: {}, gold: 200, weapons: [], seq: 0, bag: { salve: 2, elixir: 1, whet: 1, smoke: 1 }, chapter: 0, done: [], subs: [], trip: null, reward: null, camp: null, ended: false, told: {}, stock: [], record: { tales: 0, wins: 0, chain: 0, arts: 0 }, made: [], deep: 0, feats: [], after: false };
  for (const id of h.party) join(g, id); restock(g); return g;
}
export function join(g: Game, id: string): boolean { if (g.members[id] || !PERSON[id]) return false; g.members[id] = newMember(g, id, g.chapter); if (g.party.length < PARTY) g.party.push(id); return true; }
export const heroOf = (g: Game) => HERO[g.hero]!;
export const mainTale = (g: Game): Tale | undefined => heroOf(g).tales[g.chapter];
/* ───── 自分でつくる仲間 ───── */
/** 仲間をつくって迎える。つくれないときは理由を返す */
export function enlist(g: Game, x: Made): string | null {
  if (g.made.length >= MADE_MAX) return `つくれる仲間は${MADE_MAX}人までです`; const cost = madeCost(g); if (g.gold < cost) return '支度金が足りません'; const id = `my:${1 + Math.max(0, ...g.made.map((m) => Number(m.id.slice(3))))}`; const m = readMade({ ...x, id }); if (!m) return '名前を入れてください'; if (Object.values(g.members).some((q) => PERSON[q.id]!.name === m.name)) return '同じ名前の仲間がいます';
  g.gold -= cost; g.made.push(m); register(g); const deep = Math.min(6, Math.floor(g.deep / 16)); g.members[id] = newMember(g, id, Math.max(g.chapter, deep)); if (g.party.length < PARTY) g.party.push(id); return null;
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
  const r = rankNow(g); const goods = Math.max(r, Math.min(8, 1 + Math.floor(g.deep / 12))); const ok = Object.keys(LEVEL).filter((p) => LEVEL[p]! <= r && LEVEL[p]! >= r - 2); const places = shuffle(ok.length ? ok : ['fort']);
  g.subs = shuffle(SUBS).slice(0, 2).map((s, i) => { const place = places[i % places.length]!; const name = PLACES[place]!.name; const rank = clamp(r - (i === 0 ? 1 : 0), 1, 5); const size = 5 + Math.floor(rank / 2); const pool = PLACES[place]!.foes; const lead = pick(pool);
    return { id: `s${g.record.tales}-${i}`, title: pick(s.titles), place, rank, size, turns: Math.round((size * 4 + 6) * s.turns), brief: s.brief(name), open: [[null, s.open]], events: shuffle(HAPPENINGS).slice(0, 1), goal: { kind: s.goal, text: s.text, need: 2, ...(s.goal === 'boss' ? { foes: [lead, pick(pool), lead].slice(0, rank < 2 ? 2 : 3) } : {}) }, close: [[null, s.close]], main: false, gold: 70 + rank * 40 }; });
  g.stock = shuffle(WEAPONS.filter((w) => w.rank <= Math.max(1, goods - 1) + 1 && w.rank >= goods - 5 && w.id !== 'crownblade' && w.id !== 'wolfblade')).sort((a, b) => a.price - b.price).slice(0, 6).map((w) => w.id);
}

export function restore(g: Game) { for (const m of Object.values(g.members)) { const s = sheetOf(m); m.hp = s.max; m.lp = s.maxLp; } }
export function depart(g: Game, tale: Tale) { restore(g); g.party.unshift(...g.party.splice(g.party.indexOf(g.hero), 1)); for (const m of Object.values(g.members)) m.used = {}; g.camp = JSON.stringify({ ...g, camp: null }); g.trip = makeTrip(tale); }
/** 冒険を終えて町へ帰る。仲間ごとに4枚の札が示される */
export function finish(g: Game): { tale: Tale; joined: string[]; last: boolean; prize: string | null } {
  const tale = g.trip!.tale; g.trip = null; g.camp = null; g.gold += tale.gold; g.record.tales += 1; if (!tale.floor) g.done.push(tale.title); let prize: string | null = null;
  // 10層ごとの主をはじめて倒すと、名のある武器が手に入る
  if (tale.floor && tale.floor > g.deep) { g.deep = tale.floor; if (tale.floor % 10 === 0) { const top = Math.min(8, 3 + Math.floor(tale.floor / 18)); const o = WEAPONS.filter((w) => w.rank <= top && w.id !== 'crownblade' && w.id !== 'wolfblade').sort((a, b) => b.rank - a.rank); const d = pick(o.filter((w) => w.rank === o[0]!.rank)); g.seq += 1; g.weapons.push({ id: g.seq, def: d.id, dur: d.dur, plus: 1 }); prize = `${d.name}+1`; } } const last = tale.main && g.chapter === heroOf(g).tales.length - 1;
  for (const [id, m] of Object.entries(g.members)) m.grown += g.party.includes(id) ? 6 : 9; if (tale.main) g.chapter += 1; if (last) g.ended = true;
  const rank = tale.floor ? rewardRank(tale.floor) : tale.main ? tale.rank : Math.max(1, tale.rank - 0.4); g.reward = { queue: [...g.party], offers: Object.fromEntries(g.party.map((id) => [id, offersFor(g.members[id]!, rank)])) };
  const joined = (tale.join ?? []).filter((id) => join(g, id)); restore(g); restock(g); return { tale, joined, last, prize };
}
/** 失敗。拾った物と覚えた技は残り、町へ帰る */
export function retreat(g: Game) { g.trip = null; g.camp = null; restore(g); }
/** 旅立つ前へ戻す */
export function rewind(g: Game): Game { return g.camp ? revive(JSON.parse(g.camp)) ?? g : g; }
export function setPanel(g: Game, id: string, p: Panel, slot: number) { const m = g.members[id]!; m.board[slot] = { ...p }; const s = sheetOf(m); m.hp = s.max; if (g.reward) { g.reward.queue = g.reward.queue.filter((x) => x !== id); delete g.reward.offers[id]; if (!g.reward.queue.length) g.reward = null; } }

/* ───── 店と鍛冶 ───── */
export const discount = (g: Game) => 1 - Math.min(0.3, Math.max(0, ...g.party.map((id) => sheetOf(g.members[id]!).skills.talk ?? 0)) * 0.05);
export const price = (g: Game, id: string) => Math.round((WEAPON[id]?.price ?? ITEMS[id as keyof typeof ITEMS].price) * discount(g));
export function buy(g: Game, id: string): boolean { const n = price(g, id); if (g.gold < n) return false; g.gold -= n; if (WEAPON[id]) { g.seq += 1; g.weapons.push({ id: g.seq, def: id, dur: WEAPON[id]!.dur, plus: 0 }); g.stock = g.stock.filter((x) => x !== id); } else g.bag[id as keyof typeof ITEMS] += 1; return true; }
export const worthOf = (g: Game, wid: number) => { const w = g.weapons.find((x) => x.id === wid)!; const d = WEAPON[w.def]!; return Math.round(d.price * 0.4 * (0.3 + 0.7 * (w.dur / d.dur)) * (1 + w.plus * 0.2)); };
export function sell(g: Game, wid: number) { g.gold += worthOf(g, wid); g.weapons = g.weapons.filter((w) => w.id !== wid); }
export const repairCost = (g: Game, wid: number) => { const w = g.weapons.find((x) => x.id === wid)!; const d = WEAPON[w.def]!; return Math.ceil(((d.dur - w.dur) / d.dur) * d.price * 0.22); };
export function repair(g: Game, wid: number): boolean { const n = repairCost(g, wid); if (g.gold < n) return false; const w = g.weapons.find((x) => x.id === wid)!; g.gold -= n; w.dur = WEAPON[w.def]!.dur; return true; }
/** 鍛えられる上限。迷宮を20層下りるごとに1つ上がる */
export const forgeTop = (g: Game) => 5 + Math.floor(g.deep / 20);
export const forgeCost = (g: Game, wid: number) => { const w = g.weapons.find((x) => x.id === wid)!; return Math.round(60 + WEAPON[w.def]!.price * 0.3 * (w.plus + 1)); };
export function forge(g: Game, wid: number): boolean { const w = g.weapons.find((x) => x.id === wid)!; const n = forgeCost(g, wid); if (w.plus >= forgeTop(g) || g.gold < n) return false; g.gold -= n; w.plus += 1; return true; }
export function equip(m: Member, slot: 0 | 1, wid: number | null) { if (wid !== null && m.arms[slot ? 0 : 1] === wid) m.arms[slot ? 0 : 1] = m.arms[slot]; m.arms[slot] = wid; }
export function toggleParty(g: Game, id: string): boolean { if (id === g.hero) return false; if (g.party.includes(id)) { g.party = g.party.filter((x) => x !== id); return true; } if (g.party.length >= PARTY) return false; g.party.push(id); return true; }

/* ───── 保存 ───── */
const KEY = 'gaikan.saga'; const WON = 'gaikan.saga.won';
type Any = Record<string, unknown>; const obj = (x: unknown): x is Any => typeof x === 'object' && x !== null && !Array.isArray(x);
const num = (x: unknown, d: number) => (typeof x === 'number' && Number.isFinite(x) ? x : d);
/** 前の版のセーブで旅の途中だったときに、足りない項目をおぎなう */
function mendTrip(t: Trip) { t.boons = (Array.isArray(t.boons) ? t.boons : []).filter((b) => obj(b) && Object.hasOwn(BOON, b.id) && num(b.left, 0) > 0); t.stride = num(t.stride, 0); for (const c of t.cells) { c.lv = clamp(Math.round(num(c.lv, 1)), 1, 5); if (!Object.hasOwn(CELL, c.kind)) c.kind = 'plain'; } }
/** 壊れたセーブで画面が止まらないように、形を確かめてから使う */
export function revive(x: unknown): Game | null {
  if (!obj(x) || x.v !== VERSION || typeof x.hero !== 'string' || !HERO[x.hero] || !obj(x.members) || !Array.isArray(x.party) || !Array.isArray(x.weapons)) return null; const before = Object.values(MADE); const base = fresh(x.hero); const g = { ...base, ...x } as Game;
  g.weapons = (x.weapons as Any[]).filter((w) => obj(w) && typeof w.def === 'string' && !!WEAPON[w.def]).map((w) => ({ id: num(w.id, 0), def: w.def as string, dur: num(w.dur, 1), plus: num(w.plus, 0) })); g.seq = Math.max(num(x.seq, 0), ...g.weapons.map((w) => w.id)); g.gold = Math.max(0, num(x.gold, 0)); g.chapter = clamp(Math.floor(num(x.chapter, 0)), 0, 5);
  g.made = (Array.isArray(x.made) ? x.made : []).map(readMade).filter((m, i, a): m is Made => !!m && a.findIndex((q) => q?.id === m.id) === i).slice(0, MADE_MAX); register(g);
  g.deep = clamp(Math.floor(num(x.deep, 0)), 0, FLOORS); g.feats = (Array.isArray(x.feats) ? x.feats : []).filter((f, i, a): f is string => typeof f === 'string' && a.indexOf(f) === i); g.after = x.after === true;
  const ms: Record<string, Member> = {}; for (const [id, m] of Object.entries(x.members)) { if (!PERSON[id] || !obj(m) || !Array.isArray(m.board) || !Array.isArray(m.arts) || !Array.isArray(m.arms)) continue; ms[id] = { id, hp: num(m.hp, 1), lp: num(m.lp, 1), board: Array.from({ length: 7 }, (_, i) => { const p = (m.board as unknown[])[i]; return obj(p) && typeof p.kind === 'string' && Object.hasOwn(KINDS, p.kind) ? { kind: p.kind as Panel['kind'], lv: clamp(num(p.lv, 1), 1, 5) } : null; }), arts: (m.arts as unknown[]).filter((a): a is string => typeof a === 'string' && Object.hasOwn(ARTS, a)), arms: [0, 1].map((i) => { const w = (m.arms as unknown[])[i]; return typeof w === 'number' && g.weapons.some((q) => q.id === w) ? w : null; }) as Member['arms'], grown: num(m.grown, 0), used: obj(m.used) ? (m.used as Member['used']) : {} }; }
  if (!ms[g.hero]) { register({ made: before }); return null; } g.made = g.made.filter((m) => ms[m.id]); g.members = ms; g.party = (x.party as unknown[]).filter((id, i, a): id is string => typeof id === 'string' && !!ms[id] && a.indexOf(id) === i).slice(0, PARTY); if (!g.party.includes(g.hero)) g.party.unshift(g.hero); g.bag = Object.fromEntries(ITEM_IDS.map((i) => [i, Math.max(0, num(obj(x.bag) ? x.bag[i] : 0, 0))])) as Game['bag']; g.record = { ...base.record, ...(obj(x.record) ? x.record : {}) } as Game['record'];
  if (!obj(x.trip) || !Array.isArray(x.trip.cells) || !Array.isArray(x.trip.tokens) || !obj(x.trip.tale)) g.trip = null; else mendTrip(g.trip!); if (!obj(x.reward) || !Array.isArray(x.reward.queue) || !obj(x.reward.offers)) g.reward = null; if (!Array.isArray(x.subs)) g.subs = base.subs; if (!Array.isArray(x.stock)) g.stock = base.stock; if (!Array.isArray(x.done)) g.done = []; return g;
}
export const save = (g: Game) => { try { localStorage.setItem(KEY, JSON.stringify(g)); return true; } catch { return false; } };
export function load(): Game | null { try { const t = localStorage.getItem(KEY); return t ? revive(JSON.parse(t)) : null; } catch { return null; } }
export function wipe() { try { localStorage.removeItem(KEY); } catch { /* 保存できない環境では何もしない */ } }
export function winners(): string[] { try { const x: unknown = JSON.parse(localStorage.getItem(WON) ?? '[]'); return Array.isArray(x) ? x.filter((i): i is string => typeof i === 'string') : []; } catch { return []; } }
export function crown(id: string) { try { localStorage.setItem(WON, JSON.stringify([...new Set([...winners(), id])])); } catch { /* 同上 */ } }

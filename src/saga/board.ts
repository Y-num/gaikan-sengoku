/** 冒険の盤をつくる。六角のマスが、入口から奥へつながる */
import { layLaw } from './laws';
import { mightBe } from './elites';
import type { BlockType, BoonId, Cell, CellKind, Chest, ItemId, Loot, Tale, Token, Trap, Trip } from './types';
import { PLACES } from './places';
import { FOES } from './foes';
import { find } from './gear';
import { CELL, HARSH, KIND, TWIST, hardOf, levelAt, localBeasts } from './cells';
import { ALL_KINDS } from './kinds';
import { chance, irand, pick, rnd, shuffle } from './rng';

const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]] as const;
const key = (q: number, r: number) => `${q},${r}`;
/** 盤ごとの、場所からマスを引く表。マスは足されるだけで動かないので、数が変わったときだけ作りなおす */
const maps = new WeakMap<Cell[], { n: number; at: Map<number, Cell> }>(); const spotKey = (q: number, r: number) => q * 4096 + r;
const mapOf = (cells: Cell[]) => { let m = maps.get(cells); if (!m || m.n !== cells.length) { m = { n: cells.length, at: new Map(cells.map((c) => [spotKey(c.q, c.r), c])) }; maps.set(cells, m); } return m.at; };
export const neighbors = (cells: Cell[], c: Cell): Cell[] => { const at = mapOf(cells); const out: Cell[] = []; for (const [q, r] of DIRS) { const x = at.get(spotKey(c.q + q, c.r + r)); if (x) out.push(x); } return out; };
export const near = (a: Cell, b: Cell) => DIRS.some(([q, r]) => a.q + q === b.q && a.r + r === b.r);
/** 六角の盤での、まっすぐの距離 */
export const gap = (a: { q: number; r: number }, b: { q: number; r: number }) => { const q = a.q - b.q; const r = a.r - b.r; return (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2; };
/** 通れるマスだけを通った歩数。ふさがったマスは数えない */
export function steps(cells: Cell[], from: number, open = false): Map<number, number> {
  const d = new Map([[from, 0]]); const q = [from]; while (q.length) { const id = q.shift()!; for (const n of neighbors(cells, cells[id]!)) if (!d.has(n.id) && (open || !n.block || n.block.open)) { d.set(n.id, d.get(id)! + 1); q.push(n.id); } } return d;
}
/** マスの種類を、その冒険の手ごわさに合わせて選ぶ */
function kindFor(pool: CellKind[], hard: number, more: Partial<Record<CellKind, number>>): CellKind | null { const o = pool.filter((k) => CELL[k].from <= hard + (more[k] ? 2 : 0)); let r = rnd() * o.reduce((s, k) => s + CELL[k].w * (1 + (more[k] ?? 0)), 0); for (const k of o) { r -= CELL[k].w * (1 + (more[k] ?? 0)); if (r <= 0) return k; } return o[0] ?? null; }
const loot = (rank: number, quest: boolean, hard: number, luck = 0, fine = false): Loot => {
  if (quest) return { t: 'quest' }; const r = fine ? 1 : rnd(); if (r < 0.33) return { t: 'gold', n: irand(30, 55) * (1 + Math.floor(rank / 2)) }; if (r < 0.345 + rank * 0.003) return { t: 'item', id: 'orb' }; if (r < 0.4) return { t: 'book', k: pick(ALL_KINDS) }; if (r < 0.65) return { t: 'item', id: pick<ItemId>(['salve', 'salve', 'elixir', 'whet', 'smoke', 'log', 'log', 'rope', 'iron', 'iron', 'food', 'cloth']) };
  return { t: 'weapon', it: find(rank, hard + (fine ? 1 : 0), { luck, min: fine ? 2 : 0 }) };
};
const trapOf = (rank: number): Trap => ({ type: pick<Trap['type']>(['spike', 'gas', 'alarm', 'pit']), diff: Math.min(5, 1 + Math.floor(rank * 0.7) + irand(0, 1)), known: false, live: true });

export function makeTrip(tale: Tale, luck = 0): Trip {
  const place = PLACES[tale.place]!; const hard = hardOf(tale); const tw = tale.twist ? TWIST[tale.twist] : null; const more = tw?.more ?? {}; const worth = tale.floor ? hard * 0.85 : tale.rank; let cells: Cell[] = [];
  for (let tries = 0; tries < 60; tries++) { cells = lay(tale); if (cells.length >= tale.size * 3.4) break; }
  const last = cells.find((c) => c.kind === 'goal')!; const from = steps(cells, 0); const path = trace(cells, last.id, from); const deep = Math.max(1, from.get(last.id)!); for (const c of cells) c.lv = c.id === 0 ? 1 : levelAt(hard, Math.min(1, (from.get(c.id) ?? deep) / deep));
  // 物語の出来事は、必ず通る道の上に置く
  tale.events.forEach((_, i) => { const c = path[Math.round(((i + 1) / (tale.events.length + 1)) * (path.length - 1))]!; if (c.kind === 'plain') { c.kind = 'event'; c.event = i; } });
  // 灯と装置。奥の扉は、灯をいくつかともさないとひらかない。たがいに離して置くので、歩いて探すことになる
  const need0 = lampNeed(tale); const lamps = need0 ? need0 + 1 + Number(tale.size >= 9) : 1; const onPath = new Set(path.map((c) => c.id)); const set: Cell[] = []; for (let i = 0; i < lamps; i++) { const o = shuffle(cells.filter((c) => c.kind === 'plain' && !c.isle && (from.get(c.id) ?? 0) >= 3)).map((c) => ({ c, v: Math.min(7, ...[...set, cells[0]!].map((x) => gap(x, c))) + (onPath.has(c.id) ? 0 : 1.6) + (neighbors(cells, c).filter((n) => !n.block).length === 1 ? 0.8 : 0) })).sort((a, b) => b.v - a.v)[0]; if (!o) break; o.c.kind = 'lamp'; set.push(o.c); }
  const free = () => shuffle(cells.filter((c) => c.kind === 'plain' && !c.isle && from.has(c.id) && from.get(c.id)! >= 2)); const ends = shuffle(cells.filter((c) => c.kind === 'plain' && !c.isle && c.id !== 0 && neighbors(cells, c).filter((n) => !n.block).length === 1));
  const need = tale.goal.kind === 'gather' ? tale.goal.need ?? 2 : 0; const chests = Math.max(need + 1, 3 + Math.floor(tale.size / 3)) + (tw?.chests ?? 0); const spots = [...ends, ...free()].filter((c, i, a) => a.indexOf(c) === i);
  for (let i = 0; i < chests; i++) { const c = spots[i]; if (!c) break; const quest = i < need; const trap = !quest ? chance(0.55) : chance(0.4); const box: Chest = { diff: Math.min(6, 1 + Math.floor(tale.rank * 0.65) + irand(0, 1)), locked: chance(quest ? 0.45 : 0.65), trap: trap ? pick<Trap['type']>(['spike', 'gas', 'alarm']) : null, read: false, open: false, loot: loot(worth + (c.lv >= 4 ? 1 : 0), quest, hard, luck) }; c.kind = 'chest'; c.chest = box; }
  // 中州の宝。川を渡る技がある隊だけの取り分
  for (const c of cells) if (c.isle) { c.kind = 'chest'; c.chest = { diff: 1, locked: false, trap: null, read: false, open: false, loot: loot(worth + 1, false, hard, luck, true) }; }
  free().slice(0, tale.twist === 'storm' ? 3 : tale.size >= 6 || chance(0.4) ? 1 : 0).forEach((c) => { c.kind = 'engine'; });
  const rest = free(); rest.splice(0, tale.size > 8 ? 2 : 1).forEach((c) => { c.kind = 'spring'; }); rest.splice(0, tale.size > 7 ? 2 : 1).forEach((c) => { c.kind = 'cover'; });
  // 残りの道を、恵みのマスと危ないマスに変える。手ごわいほど危ないマスが増える
  const kind = Math.round(rest.length * (0.38 - hard * 0.014)); const harsh = Math.round(rest.length * Math.min(0.48, 0.05 + hard * 0.042)); const beasts = localBeasts(place.terrain);
  const count = new Map<CellKind, number>(); const cap = (k: CellKind) => (count.get(k) ?? 0) < (k === 'nest' || k === 'warp' || k === 'shop' ? 1 + (more[k] ? 1 : 0) : k === 'wood' ? 6 : HARSH.includes(k) ? 4 : 3 + (more[k] ? 2 : 0)); const put2 = (c: Cell, k: CellKind | null) => { if (!k || !cap(k)) return; count.set(k, (count.get(k) ?? 0) + 1); c.kind = k; if (k === 'beast') { const o = beasts.filter((b) => b.diff <= 1 + hard * 0.6); c.beast = pick(o.length ? o : beasts).id; } };
  if (hard >= 1 && rest.length && beasts.length) put2(rest.shift()!, tale.floor === 1 || chance(0.55) ? 'beast' : kindFor(KIND, hard, more)); rest.splice(0, kind).forEach((c) => put2(c, kindFor(KIND, hard, more))); rest.splice(0, harsh).forEach((c) => put2(c, kindFor(HARSH, Math.max(hard, c.lv), more)));
  for (const c of cells) if (c.id !== 0 && (c.kind === 'plain' || c.kind === 'chest') && chance(c.kind === 'chest' ? 0 : 0.2 + tale.rank * 0.02 + (tw?.traps ?? 0))) c.trap = trapOf(tale.rank);
  const seq = { n: 0 }; const tokens: Token[] = []; const put = (at: number, foes: string[], mode: Token['mode'], boss = false) => tokens.push({ id: ++seq.n, at, foes, mode, boss, weak: false, ...(boss ? {} : mightBe(tale)) });
  if (tale.goal.foes) put(last.id, tale.goal.foes, 'guard', true);
  const party = poolOf(tale); const n = Math.max(1, 2 + Math.floor(tale.size / 3) + (tw?.foes ?? 0));
  shuffle(cells.filter((c) => !c.block && c.kind !== 'goal' && c.kind !== 'event' && c.kind !== 'nest' && c.kind !== 'shop' && (from.get(c.id) ?? 0) >= 3)).slice(0, n).forEach((c, i) => put(c.id, group(party, tale.rank), i === 0 ? 'hunt' : chance(0.3) ? 'guard' : 'roam'));
  const trip: Trip = { tale: { ...tale }, turn: 0, cells, at: 0, tokens, elems: { ...place.elems }, got: 0, seq: seq.n, wins: 0, meet: null, edge: null, log: [], boons: [], stride: 0, xp: 0, lv: 0, draft: null, split: null, works: [], did: {}, ...(need0 ? { door: { need: Math.min(need0, set.length), lit: 0 } } : {}) }; if (tale.bright) for (const c of cells) if (c.kind === 'lamp' || c.kind === 'engine' || c.kind === 'chest') c.seen = true; if (tale.tip) forewarn(trip, tale.tip, worth, hard, luck); layLaw(trip); arrive(trip, 0); return trip;
}
/** 下調べのぶんだけ、はじめから盤がわかっている。1宝箱 2灯と目的地 3罠 4主の弱み 5隠し宝 */
function forewarn(t: Trip, n: number, worth: number, hard: number, luck: number) {
  if (n >= 5) { const c = shuffle(t.cells.filter((x) => x.kind === 'plain' && !x.trap && !x.isle && !x.block && x.id !== 0 && gap(x, t.cells[0]!) >= 2 && !t.tokens.some((k) => k.at === x.id)))[0]; if (c) { c.kind = 'chest'; c.chest = { diff: 1, locked: false, trap: null, read: false, open: false, loot: loot(worth + 1, false, hard, luck, true) }; } }
  for (const c of t.cells) { if (c.kind === 'chest' || (n >= 2 && (c.kind === 'lamp' || c.kind === 'engine' || c.kind === 'goal'))) c.seen = true; if (n >= 3 && c.trap) c.trap.known = true; } if (n >= 4) for (const k of t.tokens) if (k.boss) k.weak = true;
}
const poolOf = (tale: Tale) => { const f = PLACES[tale.place]!.foes; const o = f.filter((x) => FOES[x]!.rank <= tale.rank + 1 && FOES[x]!.rank >= tale.rank - 2); return o.length ? o : f; };
/** 奥の扉をひらくのに要る灯の数。集める冒険では、宝箱さがしが代わりになる */
export const lampNeed = (t: Tale) => (t.goal.kind === 'gather' ? 0 : t.floor ? (t.floor < 15 ? 1 : 2) + (t.twist === 'dark' ? 1 : 0) : t.size < 8 ? 2 : 3);
/** とつぜん現れる敵の一群 */
export const pack = (tale: Tale) => group(poolOf(tale), tale.rank);
export const lootFor = (tale: Tale): Loot => loot(tale.floor ? hardOf(tale) * 0.85 : tale.rank, false, hardOf(tale));
const group = (pool: string[], rank: number) => { const lead = pick(pool); const n = rank <= 1 ? irand(1, 2) : rank <= 3 ? irand(1, 3) : irand(2, 3); return Array.from({ length: n }, (_, i) => (i === 0 || chance(0.6) ? lead : pick(pool))); };

/** 広間を六角の大きな格子に置き、通路でつなぐ。輪になった道と、行き止まりがまざる */
function lay(tale: Tale): Cell[] {
  const cells: Cell[] = []; const used = new Map<string, Cell>(); const add = (q: number, r: number, kind: Cell['kind'] = 'plain') => { const had = used.get(key(q, r)); if (had) return had; const c: Cell = { id: cells.length, q, r, h: Math.round(rnd() * 3) / 3, kind, look: irand(0, 5), seen: false, been: false, lv: 1 }; cells.push(c); used.set(key(q, r), c); return c; };
  const touch = (q: number, r: number) => DIRS.filter(([a, b]) => used.has(key(q + a, r + b))).length; const xOf = (q: number, r: number) => q + r / 2;
  const wide = 3.6 + tale.size * 0.24; const deep = -(tale.size * 1.15 + 4); const low = tale.size >= 6 ? 4 : 1; const inside = (q: number, r: number, m = 0) => Math.abs(xOf(q, r)) <= wide + m && r >= deep - m && r <= low + m;
  // 広間の中心。入口から四方へのびるので、奥がどちらかは歩かないとわからない
  interface Hub { q: number; r: number; d: number; to: number[] } const hubs: Hub[] = [{ q: 0, r: 0, d: 0, to: [] }]; const want = Math.round(tale.size * 0.8) + 2; const at = (q: number, r: number) => hubs.findIndex((h) => h.q === q && h.r === r);
  for (let guard = 0; hubs.length < want && guard < 400; guard++) { const i = chance(0.5) ? hubs.length - 1 : irand(0, hubs.length - 1); const from = hubs[i]!; const [a, b] = pick(DIRS); const q = from.q + a * 3; const r = from.r + b * 3; if (!inside(q, r) || at(q, r) >= 0 || from.to.length >= 4) continue; hubs.push({ q, r, d: from.d + 1, to: [i] }); from.to.push(hubs.length - 1); }
  const far = Math.max(...hubs.map((h) => h.d)); const ends = hubs.map((_, i) => i).filter((i) => i > 0 && hubs[i]!.to.length === 1 && hubs[i]!.d >= Math.min(3, far)); if (!ends.length) return []; const end = ends.sort((x, y) => hubs[y]!.d - hubs[x]!.d)[0]!; const goal = hubs[end]!; const byGoal = (q: number, r: number) => near({ q, r } as Cell, goal as unknown as Cell);
  // 輪になる道を足す。同じ所へ、いくつもの行き方ができる
  hubs.forEach((h, i) => { for (const [a, b] of DIRS) { const j = at(h.q + a * 3, h.r + b * 3); if (j > i && i !== end && j !== end && !h.to.includes(j) && chance(0.4)) { h.to.push(j); hubs[j]!.to.push(i); } } });
  add(0, 0, 'start'); hubs.forEach((h, i) => { if (i && i !== end) add(h.q, h.r); });
  hubs.forEach((h, i) => { for (const j of h.to) { if (j < i) continue; const o = hubs[j]!; const k = DIRS.findIndex(([a, b]) => h.q + a * 3 === o.q && h.r + b * 3 === o.r); const [a, b] = DIRS[k]!; const [x, y] = DIRS[(k + (chance(0.5) ? 1 : 5)) % 6]!; const bend = [[h.q + x, h.r + y], [h.q + x + a, h.r + y + b], [h.q + x + a * 2, h.r + y + b * 2]] as const; if (i !== end && j !== end && chance(0.4) && !bend.some(([q, r]) => byGoal(q, r))) bend.forEach(([q, r]) => add(q, r)); else { add(h.q + a, h.r + b); add(h.q + a * 2, h.r + b * 2); } } });
  add(goal.q, goal.r, 'goal');
  // 広間のふくらみと、行き止まりの小道
  hubs.forEach((h, i) => { if (i === end) return; for (const [a, b] of shuffle(DIRS.map((x) => x)).slice(0, irand(1, 3))) { const q = h.q + a; const r = h.r + b; if (!used.has(key(q, r)) && !byGoal(q, r) && inside(q, r, 1)) add(q, r); } });
  for (let n = 0, guard = 0; n < Math.round(tale.size * 0.6) && guard < 200; guard++) { const c = pick(cells.filter((x) => x.kind !== 'goal')); const [a, b] = pick(DIRS); const q = c.q + a; const r = c.r + b; if (used.has(key(q, r)) || byGoal(q, r) || touch(q, r) > 1 || !inside(q, r, 1)) continue; add(q, r); n++; }
  // 近道をふさぐ障害
  const place = PLACES[tale.place]!; const d = steps(cells, 0); const holes = new Map<string, Cell[]>(); for (const c of cells) for (const [a, b] of DIRS) { const k = key(c.q + a, c.r + b); if (!used.has(k)) holes.set(k, [...(holes.get(k) ?? []), c]); } const wild = tale.twist === 'flood';
  const cuts = [...holes].map(([k, near2]) => ({ k, near2, gain: Math.max(...near2.map((c) => d.get(c.id)!)) - Math.min(...near2.map((c) => d.get(c.id)!)) })).filter((x) => x.gain >= (wild ? 2 : 4)).sort((a, b) => b.gain - a.gain);
  for (const x of shuffle(cuts.slice(0, 7)).slice(0, wild ? 4 : tale.size >= 7 ? 3 : 2)) { const [a, b] = x.k.split(',').map(Number) as [number, number]; if (cells.some((c) => c.block && near(c, { q: a, r: b } as Cell))) continue; const c = add(a, b, 'block'); c.block = { type: wild ? 'water' : pick<BlockType>(place.blocks), diff: blockDiff(tale), open: false }; }
  // 川と中州。奥の宝へは、川を渡る技がなければ着けない。着けなくても先へは進める
  const wet = place.blocks.includes('water'); const isles = chance(wet || wild ? 0.95 : 0.6) ? 1 + Number((wet || wild) && tale.size >= 7 && chance(0.5)) : 0; const fits = (a: number, b: number) => !used.has(key(a, b)) && inside(a, b, 2) && !byGoal(a, b);
  for (let n = 0; n < isles; n++) {
    const spots = shuffle(cells.filter((c) => !c.block && !c.isle && (d.get(c.id) ?? 0) >= 2)).flatMap((c) => DIRS.map(([a, b]) => [c.q + a, c.r + b] as const).filter(([a, b]) => fits(a, b) && !cells.some((x) => x.block && near(x, { q: a, r: b } as Cell))).flatMap(([a, b]) => DIRS.map(([x, y]) => [a + x, b + y] as const).filter(([x, y]) => fits(x, y) && touch(x, y) === 0).map(([x, y]) => [a, b, x, y] as const)));
    if (!spots.length) break; const [a, b, x, y] = spots[0]!; const river = add(a, b, 'block'); river.block = { type: 'water', diff: blockDiff(tale), open: false }; add(x, y).isle = true;
  }
  return cells;
}
const blockDiff = (tale: Tale) => Math.min(5, 1 + Math.floor(tale.rank * 0.6) + irand(0, 1));
function trace(cells: Cell[], to: number, d: Map<number, number>): Cell[] { const out = [cells[to]!]; let c = cells[to]!; while (d.get(c.id)! > 0) { c = neighbors(cells, c).find((n) => d.get(n.id) === d.get(c.id)! - 1)!; out.unshift(c); } return out; }

/** マスに立つ。まわりのマスがめくれる。めくれた枚数を返す。霧だまりでは自分のマスだけ */
export const hasBoon = (t: Trip, id: BoonId) => t.boons.find((b) => b.id === id && b.left > 0);
export function arrive(t: Trip, id: number): number[] { const c = t.cells[id]!; t.at = id; c.been = true; const lit = !!hasBoon(t, 'torch'); if (hasBoon(t, 'guide')) for (const x of neighbors(t.cells, c)) if (x.trap?.live) x.trap.known = true; const round = (c.kind === 'fog' || c.kind === 'wood') && !lit ? [] : neighbors(t.cells, c); const open = [...new Set([c, ...round, ...(lit || hasBoon(t, 'guide') ? round.flatMap((x) => neighbors(t.cells, x)) : [])])].filter((x) => !x.seen); open.forEach((x) => { x.seen = true; }); return open.map((x) => x.id); }
/** 伏せたマスのうち、めくれたマスのとなりにあるもの。「？」として見える */
export const rumor = (t: Trip) => new Set(t.cells.filter((c) => !c.seen && neighbors(t.cells, c).some((n) => n.seen)).map((c) => c.id));
export function revealNear(t: Trip, reach: number): number[] { const d = steps(t.cells, t.at, true); const o = t.cells.filter((c) => !c.seen && (d.get(c.id) ?? 99) <= reach); o.forEach((c) => { c.seen = true; }); return o.map((c) => c.id); }
/** マスの中心。六角の一辺を1とした平面の位置 */
export const spot = (c: { q: number; r: number }) => ({ x: Math.sqrt(3) * (c.q + c.r / 2), z: 1.5 * c.r });

/** 冒険の盤をつくる。六角のマスが、入口から奥へつながる */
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
export const neighbors = (cells: Cell[], c: Cell) => DIRS.flatMap(([q, r]) => cells.filter((x) => x.q === c.q + q && x.r === c.r + r));
export const near = (a: Cell, b: Cell) => DIRS.some(([q, r]) => a.q + q === b.q && a.r + r === b.r);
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
  for (let tries = 0; tries < 60; tries++) { cells = lay(tale); if (cells.length >= tale.size * 2) break; }
  const last = cells.find((c) => c.kind === 'goal')!; const from = steps(cells, 0); const path = trace(cells, last.id, from); const deep = Math.max(1, from.get(last.id)!); for (const c of cells) c.lv = c.id === 0 ? 1 : levelAt(hard, Math.min(1, (from.get(c.id) ?? deep) / deep));
  // 物語の出来事は、必ず通る道の上に置く
  tale.events.forEach((_, i) => { const c = path[Math.round(((i + 1) / (tale.events.length + 1)) * (path.length - 1))]!; if (c.kind === 'plain') { c.kind = 'event'; c.event = i; } });
  const free = () => shuffle(cells.filter((c) => c.kind === 'plain' && !c.isle && from.has(c.id) && from.get(c.id)! >= 2)); const ends = shuffle(cells.filter((c) => c.kind === 'plain' && !c.isle && c.id !== 0 && neighbors(cells, c).filter((n) => !n.block).length === 1));
  const need = tale.goal.kind === 'gather' ? tale.goal.need ?? 2 : 0; const chests = Math.max(need + 1, 2 + Math.floor(tale.size / 4)) + (tw?.chests ?? 0); const spots = [...ends, ...free()].filter((c, i, a) => a.indexOf(c) === i);
  for (let i = 0; i < chests; i++) { const c = spots[i]; if (!c) break; const quest = i < need; const trap = !quest ? chance(0.55) : chance(0.4); const box: Chest = { diff: Math.min(6, 1 + Math.floor(tale.rank * 0.65) + irand(0, 1)), locked: chance(quest ? 0.45 : 0.65), trap: trap ? pick<Trap['type']>(['spike', 'gas', 'alarm']) : null, read: false, open: false, loot: loot(worth + (c.lv >= 4 ? 1 : 0), quest, hard, luck) }; c.kind = 'chest'; c.chest = box; }
  // 中州の宝。川を渡る技がある隊だけの取り分
  for (const c of cells) if (c.isle) { c.kind = 'chest'; c.chest = { diff: 1, locked: false, trap: null, read: false, open: false, loot: loot(worth + 1, false, hard, luck, true) }; }
  const rest = free(); rest.splice(0, 1).forEach((c) => { c.kind = 'spring'; }); rest.splice(0, tale.size > 7 ? 2 : 1).forEach((c) => { c.kind = 'cover'; });
  // 残りの道を、恵みのマスと危ないマスに変える。手ごわいほど危ないマスが増える
  const kind = Math.round(rest.length * (0.34 - hard * 0.012)); const harsh = Math.round(rest.length * Math.min(0.48, 0.05 + hard * 0.042)); const beasts = localBeasts(place.terrain);
  const count = new Map<CellKind, number>(); const cap = (k: CellKind) => (count.get(k) ?? 0) < (k === 'nest' || k === 'warp' || k === 'shop' ? 1 + (more[k] ? 1 : 0) : HARSH.includes(k) ? 4 : 2 + (more[k] ? 2 : 0)); const put2 = (c: Cell, k: CellKind | null) => { if (!k || !cap(k)) return; count.set(k, (count.get(k) ?? 0) + 1); c.kind = k; if (k === 'beast') { const o = beasts.filter((b) => b.diff <= 1 + hard * 0.6); c.beast = pick(o.length ? o : beasts).id; } };
  if (hard >= 1 && rest.length && beasts.length) put2(rest.shift()!, tale.floor === 1 || chance(0.55) ? 'beast' : kindFor(KIND, hard, more)); rest.splice(0, kind).forEach((c) => put2(c, kindFor(KIND, hard, more))); rest.splice(0, harsh).forEach((c) => put2(c, kindFor(HARSH, Math.max(hard, c.lv), more)));
  for (const c of cells) if (c.id !== 0 && (c.kind === 'plain' || c.kind === 'chest') && chance(c.kind === 'chest' ? 0 : 0.2 + tale.rank * 0.02 + (tw?.traps ?? 0))) c.trap = trapOf(tale.rank);
  const seq = { n: 0 }; const tokens: Token[] = []; const put = (at: number, foes: string[], mode: Token['mode'], boss = false) => tokens.push({ id: ++seq.n, at, foes, mode, boss, weak: false, ...(boss ? {} : mightBe(tale)) });
  if (tale.goal.foes) put(last.id, tale.goal.foes, 'guard', true);
  const party = poolOf(tale); const n = Math.max(1, 2 + Math.floor(tale.size / 4) + (tw?.foes ?? 0));
  shuffle(cells.filter((c) => !c.block && c.kind !== 'goal' && c.kind !== 'event' && c.kind !== 'nest' && c.kind !== 'shop' && (from.get(c.id) ?? 0) >= 3)).slice(0, n).forEach((c, i) => put(c.id, group(party, tale.rank), i === 0 ? 'hunt' : chance(0.3) ? 'guard' : 'roam'));
  const trip: Trip = { tale: { ...tale }, turn: 0, cells, at: 0, tokens, elems: { ...place.elems }, got: 0, seq: seq.n, wins: 0, meet: null, edge: null, log: [], boons: [], stride: 0, xp: 0, lv: 0, draft: null, split: null, works: [] }; arrive(trip, 0); return trip;
}
const poolOf = (tale: Tale) => { const f = PLACES[tale.place]!.foes; const o = f.filter((x) => FOES[x]!.rank <= tale.rank + 1 && FOES[x]!.rank >= tale.rank - 2); return o.length ? o : f; };
/** とつぜん現れる敵の一群 */
export const pack = (tale: Tale) => group(poolOf(tale), tale.rank);
export const lootFor = (tale: Tale): Loot => loot(tale.floor ? hardOf(tale) * 0.85 : tale.rank, false, hardOf(tale));
const group = (pool: string[], rank: number) => { const lead = pick(pool); const n = rank <= 1 ? irand(1, 2) : rank <= 3 ? irand(1, 3) : irand(2, 3); return Array.from({ length: n }, (_, i) => (i === 0 || chance(0.6) ? lead : pick(pool))); };

function lay(tale: Tale): Cell[] {
  const cells: Cell[] = []; const used = new Map<string, Cell>(); const add = (q: number, r: number, kind: Cell['kind'] = 'plain') => { const c: Cell = { id: cells.length, q, r, h: Math.round(rnd() * 3) / 3, kind, look: irand(0, 5), seen: false, been: false, lv: 1 }; cells.push(c); used.set(key(q, r), c); return c; };
  const touch = (q: number, r: number) => DIRS.filter(([a, b]) => used.has(key(q + a, r + b))).length; const xOf = (q: number, r: number) => q + r / 2;
  // 奥（r の負の向き）へ向かって、蛇行する本道
  let q = 0; let r = 0; add(0, 0, 'start');
  for (let i = 1; i < tale.size + 3; i++) {
    const opts = DIRS.map(([a, b]) => [q + a, r + b] as const).filter(([a, b]) => !used.has(key(a, b)) && touch(a, b) === 1 && b <= r && Math.abs(xOf(a, b)) <= 2.6); if (!opts.length) return []; const up = opts.filter(([, b]) => b < r); const [a, b] = up.length && chance(0.62) ? pick(up) : pick(opts); q = a; r = b; add(q, r);
  }
  cells[cells.length - 1]!.kind = 'goal'; const goal = cells.length - 1;
  // 枝道
  const want = Math.round(tale.size * 1.15); for (let n = 0, guard = 0; n < want && guard < 200; guard++) {
    let c = pick(cells.filter((x) => x.kind !== 'goal')); const len = irand(1, 3); for (let i = 0; i < len && n < want; i++) { const o = DIRS.map(([a, b]) => [c.q + a, c.r + b] as const).filter(([a, b]) => !used.has(key(a, b)) && touch(a, b) <= (chance(0.25) ? 2 : 1) && Math.abs(xOf(a, b)) <= 3.1 && b >= cells[goal]!.r && b <= 1 && !near({ q: a, r: b } as Cell, cells[goal]!)); if (!o.length) break; const [a, b] = pick(o); c = add(a, b); n++; }
  }
  // 近道をふさぐ障害
  const place = PLACES[tale.place]!; const d = steps(cells, 0); const holes = new Map<string, Cell[]>(); for (const c of cells) for (const [a, b] of DIRS) { const k = key(c.q + a, c.r + b); if (!used.has(k)) holes.set(k, [...(holes.get(k) ?? []), c]); }
  const cuts = [...holes].map(([k, near2]) => ({ k, near2, gain: Math.max(...near2.map((c) => d.get(c.id)!)) - Math.min(...near2.map((c) => d.get(c.id)!)) })).filter((x) => x.gain >= 4 && Math.abs(xOf(...(x.k.split(',').map(Number) as [number, number]))) <= 3.1).sort((a, b) => b.gain - a.gain);
  for (const x of shuffle(cuts.slice(0, 5)).slice(0, 2)) { const [a, b] = x.k.split(',').map(Number) as [number, number]; if (cells.some((c) => c.block && near(c, { q: a, r: b } as Cell))) continue; const c = add(a, b, 'block'); c.block = { type: pick<BlockType>(place.blocks), diff: blockDiff(tale), open: false }; }
  // 川と中州。奥の宝へは、川を渡る技がなければ着けない。着けなくても先へは進める
  const wet = place.blocks.includes('water'); const isles = chance(wet ? 0.9 : 0.5) ? 1 + Number(wet && tale.size >= 8 && chance(0.4)) : 0; const goalAt = cells[goal]!; const fits = (a: number, b: number) => !used.has(key(a, b)) && b <= 1 && Math.abs(xOf(a, b)) <= 3.6 && !near({ q: a, r: b } as Cell, goalAt);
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
export function arrive(t: Trip, id: number): number[] { const c = t.cells[id]!; t.at = id; c.been = true; const lit = !!hasBoon(t, 'torch'); if (hasBoon(t, 'guide')) for (const x of neighbors(t.cells, c)) if (x.trap?.live) x.trap.known = true; const round = c.kind === 'fog' && !lit ? [] : neighbors(t.cells, c); const open = [...new Set([c, ...round, ...(lit || hasBoon(t, 'guide') ? round.flatMap((x) => neighbors(t.cells, x)) : [])])].filter((x) => !x.seen); open.forEach((x) => { x.seen = true; }); return open.map((x) => x.id); }
/** 伏せたマスのうち、めくれたマスのとなりにあるもの。「？」として見える */
export const rumor = (t: Trip) => new Set(t.cells.filter((c) => !c.seen && neighbors(t.cells, c).some((n) => n.seen)).map((c) => c.id));
export function revealNear(t: Trip, reach: number): number[] { const d = steps(t.cells, t.at, true); const o = t.cells.filter((c) => !c.seen && (d.get(c.id) ?? 99) <= reach); o.forEach((c) => { c.seen = true; }); return o.map((c) => c.id); }
/** マスの中心。六角の一辺を1とした平面の位置 */
export const spot = (c: { q: number; r: number }) => ({ x: Math.sqrt(3) * (c.q + c.r / 2), z: 1.5 * c.r });

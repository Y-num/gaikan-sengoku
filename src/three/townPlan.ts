/** 街の見取り図。道・建物・家並み・人の立つ所を、街ごとに決める。絵は持たない */
import { PLACES } from '../saga/places';
import { hashStr, mulberry32 } from '../saga/rng';

/** 地図に決まった場所のある建物。home は自分の家で、家並みの1軒 */
export type FixedId = 'go' | 'inn' | 'shop' | 'forge' | 'lab'; export type SpotId = FixedId | 'home'; export type P2 = readonly [number, number];
export interface Road { a: number; b: number; w: number; /** 広場のまわり */ ring?: boolean; /** 海へ伸びる桟橋 */ pier?: boolean }
export interface Spot { x: number; z: number; ry: number; /** 前の道 */ node: number }
/** k は家の型 */
export interface House { x: number; z: number; ry: number; k: number; s: number }
export type DecoKind = 'tree' | 'garden' | 'well' | 'cart' | 'wood' | 'crates' | 'hay' | 'stall' | 'lamp' | 'rock';
export interface Deco { x: number; z: number; ry: number; k: DecoKind; s: number }
export type Edge = 'wall' | 'wild';
export interface Plan {
  place: string; nodes: P2[]; roads: Road[]; /** 広場のまんなか */ center: P2; spots: Record<FixedId, Spot>; houses: House[]; deco: Deco[]; /** 街の目じるし */ mark: P2; /** 海ぎわの z。無ければ null */ sea: number | null; edge: Edge;
  /** 話せる人の立つ所。x, z, 向き */ folk: [number, number, number][]; /** 落とし物のありそうな所 */ nooks: P2[];
}
/** 自分の家にあたる1軒。広場に近い家から、世帯の番号で決める */
export function homeSpot(p: Plan, hh: number): Spot {
  const near = [...p.houses].filter((h) => Math.cos(h.ry) > 0.5).sort((a, b) => Math.hypot(a.x - p.center[0], a.z - p.center[1]) - Math.hypot(b.x - p.center[0], b.z - p.center[1])); const h = near[(hh * 3 + 1) % Math.min(10, near.length)] ?? p.houses[0]!; let node = 0; let d = Infinity; p.nodes.forEach(([x, z], i) => { const q = Math.hypot(x - h.x, z - h.z - 0.6); if (q < d) { d = q; node = i; } }); return { x: h.x, z: h.z, ry: h.ry, node };
}
/** 街の広さ */
export const TOWN_X = 10.8; export const TOWN_N = -11.7; export const TOWN_S = 9.9; export const HOUSE_KINDS = 8;

interface Shape { c: P2; nodes: P2[]; roads: [number, number, number?][]; /** 建物の前の道。右や奥へのずれ */ at: Record<FixedId, readonly [node: number, ry: number]>; mark: P2; piers?: [number, number][]; folk: number[]; sea?: number }
/** 街の形。0〜3 は広場のまわり（北・東・南・西）で、どの形にも付く */
const SHAPES: Record<'cross' | 'bend' | 'shore' | 'round', Shape> = {
  cross: { c: [0, 0], nodes: [[0.1, -4.2], [-0.2, -7.6], [0, -10.5], [-3.5, 0.4], [-8.4, -0.6], [3.5, -0.3], [8.3, 0.7], [0.2, 4.3], [-0.2, 8.2], [-4.9, -4.6], [4.8, -5], [-4.7, 5], [4.6, 4.7], [-8.2, -5.2], [8.2, -4.6], [-8.2, 5.4], [8, 5.2], [4.4, -8.2], [-4.2, -8.4], [-4.8, 8.4], [4.9, 8.5]],
    roads: [[0, 4, 1.15], [4, 5, 1.15], [5, 6, 1.15], [3, 7, 1], [7, 8], [1, 9, 1], [9, 10], [2, 11, 1.1], [11, 12, 1], [4, 13], [13, 17], [17, 8], [4, 14], [14, 18], [18, 10], [11, 15], [15, 19], [19, 8], [11, 16], [16, 20], [20, 10], [5, 21, 0.7], [5, 22, 0.7], [21, 18, 0.7], [22, 17, 0.7], [15, 23, 0.7], [23, 12, 0.7], [12, 24, 0.7], [24, 16, 0.7]], at: { go: [6, 0], inn: [7, 0.18], shop: [9, -0.18], forge: [16, -0.12], lab: [13, 0.16] }, mark: [-6.5, 2.75], folk: [15, 10, 21] },
  bend: { c: [1.4, 1.2], nodes: [[-1.5, -2.6], [0.8, -5.8], [-0.6, -10.5], [-4, -1.9], [-7.9, 0.6], [4.9, 0.9], [8.4, -0.4], [0.3, 4.9], [1.6, 8.3], [-4.4, 4.8], [-7.7, 5.6], [5.2, -5.2], [7.9, -6.8], [-4.6, -6.3], [5.3, 5.5], [8.2, 5], [-8.1, -5.4], [4.2, -8.9], [-4.6, 8.3], [5.8, 8.4]],
    roads: [[0, 4, 1.15], [4, 5, 1.15], [5, 6, 1.15], [4, 7, 1], [7, 8], [8, 14], [14, 13], [13, 11], [2, 11, 1.1], [11, 12, 1], [1, 9, 1], [9, 10], [10, 16], [16, 15], [15, 5], [5, 17], [17, 20], [20, 8], [11, 18], [18, 19], [19, 10], [16, 21, 0.7], [21, 6, 0.7], [13, 22, 0.7], [22, 12, 0.7], [12, 23, 0.7], [23, 18, 0.7]], at: { go: [6, 0], inn: [7, 0.14], shop: [9, -0.14], forge: [18, -0.1], lab: [17, 0.14] }, mark: [-5.5, 2.3], folk: [13, 15, 20] },
  shore: { c: [-0.6, -0.7], nodes: [[-0.4, -4.5], [0.6, -7.7], [0.2, -10.5], [-8.3, 4.6], [-3.7, 5], [-0.6, 5.1], [4.2, 4.9], [8.3, 4.5], [-0.6, 9], [-5, -0.7], [-8.4, -1.4], [3.1, -0.9], [8.3, -0.4], [-4.8, -5], [-8.1, -5.7], [5, -5], [8.2, -5.3], [4.4, 8.6], [4.6, -8.7]],
    roads: [[0, 4, 1.15], [4, 5, 1.15], [5, 6, 1.15], [2, 9, 1.1], [7, 8, 1.1], [8, 9, 1.1], [9, 10, 1.1], [10, 11, 1.1], [3, 13, 1], [13, 14], [14, 7], [1, 15, 1], [15, 16], [16, 11], [4, 17], [17, 18], [18, 14], [4, 19], [19, 20], [20, 16], [5, 22, 0.7], [22, 20, 0.7]], piers: [[9, 12], [10, 21]], at: { go: [6, 0], inn: [8, 0.12], shop: [15, -0.16], forge: [10, -0.1], lab: [17, 0.14] }, mark: [6.5, 2.1], folk: [7, 13, 19], sea: 6.1 },
  round: { c: [0, -1], nodes: [[0, -5.9], [4.6, -4.8], [6.4, -1], [4.8, 3.1], [0, 4.5], [-4.8, 3.1], [-6.4, -1], [-4.6, -4.8], [0, -10.5], [0.4, 8.3], [-9, 1.6], [9, 1.2], [-7.9, -7], [7.9, -7.2], [-2.4, 4.05], [2.4, 4.05], [-2.35, -5.55], [2.35, -5.55], [-4.4, 7], [4.8, 6.8]],
    roads: [[0, 4, 1], [4, 12, 1.15], [20, 4], [20, 11], [11, 10], [10, 9], [9, 18], [18, 8], [8, 19], [19, 7], [7, 6], [6, 5], [5, 21], [21, 4], [2, 8, 1], [8, 13, 1.1], [3, 10, 0.9], [1, 6, 0.9], [10, 14], [6, 15], [11, 16], [5, 17], [13, 22, 0.7], [22, 14, 0.7], [13, 23, 0.7], [23, 15, 0.7], [16, 12, 0.7], [17, 12, 0.7]], at: { go: [12, 0], inn: [18, 0.1], shop: [19, -0.1], forge: [21, -0.1], lab: [20, 0.1] }, mark: [-7.6, 4.9], folk: [7, 14, 11] },
};
/** 街ごとの形。true は左右を裏返す */
const FORM: Record<string, [keyof typeof SHAPES, boolean]> = { fort: ['cross', false], ferry: ['shore', false], forest: ['round', false], port: ['shore', true], mine: ['bend', false], gate: ['bend', true], cathedral: ['round', true], castle: ['cross', true], frost: ['bend', false], whale: ['shore', false], oasis: ['round', false], tomb: ['cross', true], reef: ['shore', true], ember: ['bend', true], cloud: ['round', true], dusk: ['cross', false] };
const WILD = ['forest', 'frost', 'ferry', 'port', 'reef', 'whale', 'oasis', 'ember', 'mine'];

/** 点から道への、いちばん近い所 */
export interface Near { road: number; d: number; at: P2 }
const onRoad = (a: P2, b: P2, x: number, z: number): { d: number; at: P2 } => { const dx = b[0] - a[0]; const dz = b[1] - a[1]; const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); const at: P2 = [a[0] + dx * t, a[1] + dz * t]; return { d: Math.hypot(x - at[0], z - at[1]), at }; };
export function nearRoad(p: Pick<Plan, 'nodes' | 'roads'>, x: number, z: number): Near { let best: Near = { road: 0, d: Infinity, at: [x, z] }; p.roads.forEach((r, i) => { const q = onRoad(p.nodes[r.a]!, p.nodes[r.b]!, x, z); if (q.d < best.d) best = { road: i, ...q }; }); return best; }
/** 道の外を押しても、道のふちまでで止まる */
export function snap(p: Plan, x: number, z: number): P2 { const n = nearRoad(p, x, z); const top = p.roads[n.road]!.w / 2 - 0.08; const [cx, cz] = p.center; let q: P2 = n.d <= top ? [x, z] : [n.at[0] + ((x - n.at[0]) / n.d) * top, n.at[1] + ((z - n.at[1]) / n.d) * top]; const c = Math.hypot(q[0] - cx, q[1] - cz); if (c < 0.72) { const k = c < 0.01 ? [0, 1] : [(q[0] - cx) / c, (q[1] - cz) / c]; q = [cx + k[0]! * 0.78, cz + k[1]! * 0.78]; } return q; }
/** 道をたどる、いちばん短い道のり。はじめの点は含まない */
export function route(p: Plan, from: P2, to: P2): P2[] {
  const A = nearRoad(p, ...from); const B = nearRoad(p, ...to); const gap = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]); const thin = (l: P2[]) => { const o: P2[] = []; let last = from; for (const q of l) if (gap(last, q) > 0.05) { o.push(q); last = q; } return o.length ? o : [to]; };
  if (A.road === B.road || gap(from, to) < 0.9) return thin([to]);
  const n = p.nodes.length; const cost = Array<number>(n).fill(Infinity); const prev = Array<number>(n).fill(-1); const done = Array<boolean>(n).fill(false); const ra = p.roads[A.road]!; const rb = p.roads[B.road]!; for (const k of [ra.a, ra.b]) cost[k] = gap(A.at, p.nodes[k]!);
  for (;;) { let u = -1; for (let i = 0; i < n; i++) if (!done[i] && cost[i]! < Infinity && (u < 0 || cost[i]! < cost[u]!)) u = i; if (u < 0) break; done[u] = true; for (const r of p.roads) { const v = r.a === u ? r.b : r.b === u ? r.a : -1; if (v < 0) continue; const c = cost[u]! + gap(p.nodes[u]!, p.nodes[v]!); if (c < cost[v]!) { cost[v] = c; prev[v] = u; } } }
  const end = cost[rb.a]! + gap(B.at, p.nodes[rb.a]!) <= cost[rb.b]! + gap(B.at, p.nodes[rb.b]!) ? rb.a : rb.b; if (cost[end] === Infinity) return [to]; const mid: P2[] = []; for (let k = end; k >= 0; k = prev[k]!) mid.unshift(p.nodes[k]!); return thin([...mid, to]);
}
export const pathLength = (from: P2, l: readonly P2[]) => { let n = 0; let a = from; for (const b of l) { n += Math.hypot(b[0] - a[0], b[1] - a[1]); a = b; } return n; };

const kept = new Map<string, Plan>();
export function planOf(place: string): Plan { let p = kept.get(place); if (!p) { p = draw(place); kept.set(place, p); } return p; }
function draw(place: string): Plan {
  const [form, flip] = FORM[place] ?? ['cross', false]; const S = SHAPES[form]; const m = flip ? -1 : 1; const rnd = mulberry32(hashStr(`plan:${place}`)); const pt = ([x, z]: P2): P2 => [x * m, z]; const c = pt(S.c); const R = 1.32;
  const held = new Set<number>([...Object.values(S.at).map(([n]) => n), ...(S.piers ?? []).flat()]);
  const nodes: P2[] = [[c[0], c[1] - R], [c[0] + R * m, c[1]], [c[0], c[1] + R], [c[0] - R * m, c[1]], ...S.nodes.map((q, i): P2 => { const [x, z] = pt(q); const j = held.has(i + 4) ? 0 : 0.5; return [x + (rnd() - 0.5) * j, z + (rnd() - 0.5) * j]; })];
  const roads: Road[] = [...[[0, 1], [1, 2], [2, 3], [3, 0]].map(([a, b]): Road => ({ a: a!, b: b!, w: 1.3, ring: true })), ...S.roads.map(([a, b, w]): Road => ({ a, b, w: w ?? 0.85 })), ...(S.piers ?? []).map(([a, b]): Road => ({ a, b, w: 0.9, pier: true }))];
  const spot = (id: FixedId): Spot => { const [n, ry] = S.at[id]; const [x, z] = nodes[n]!; return { x, z: z - (id === 'go' ? 1.15 : 1.5), ry: ry * m, node: n }; }; const spots: Record<FixedId, Spot> = { go: spot('go'), inn: spot('inn'), shop: spot('shop'), forge: spot('forge'), lab: spot('lab') };
  const sea = S.sea ?? null; const mark = pt(S.mark); const houses: House[] = []; const deco: Deco[] = []; const base = { nodes, roads }; const four = [spots.inn, spots.shop, spots.forge, spots.lab];
  const line: P2[] = roads.flatMap((r) => { const a = nodes[r.a]!; const b = nodes[r.b]!; const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.35); return Array.from({ length: n + 1 }, (_, i): P2 => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]); });
  /** 建物の前は、カメラから見えるようにあけておく */
  const front = (x: number, z: number, wide: number) => four.some((s) => Math.abs(x - s.x) < wide && z > s.z + 0.2 && z < s.z + 4.1) || (Math.abs(x - spots.go.x) < wide && z < spots.go.z + 4.2);
  const inside = (x: number, z: number, e: number) => Math.abs(x) < TOWN_X - e && z > TOWN_N + e && z < (sea ?? TOWN_S) - e;
  const clear = (x: number, z: number, r: number) => inside(x, z, r + 0.15) && !front(x, z, r + 0.95) && four.every((s) => Math.hypot(x - s.x, z - s.z) > r + 1.08) && Math.hypot(x - mark[0], z - mark[1]) > r + 1.05 && houses.every((h) => Math.hypot(x - h.x, z - h.z) > r + 0.62) && deco.every((d) => Math.hypot(x - d.x, z - d.z) > r + 0.3) && Math.hypot(x - c[0], z - c[1]) > r + 1.75;
  /** 家のかげに、道がかくれないか */
  const hides = (x: number, z: number, tall: number) => line.some(([a, b]) => Math.abs(a - x) < 0.5 && b < z - 0.45 && b > z - tall);
  const off = (x: number, z: number) => { const n = nearRoad(base, x, z); return n.d - roads[n.road]!.w / 2; };
  const house = (x: number, z: number, ry: number) => { if (houses.length >= 74 || (Math.abs(x - mark[0]) < 1.45 && z > mark[1] && z < mark[1] + 2.5) || off(x, z) < 0.58 || !clear(x, z, 0.5) || hides(x, z, 1.8)) return false; houses.push({ x, z, ry, k: Math.floor(rnd() * HOUSE_KINDS), s: 0.94 + rnd() * 0.18 }); return true; };
  // 道にそって、家をならべる
  for (const r of roads) { if (r.ring || r.pier) continue; const a = nodes[r.a]!; const b = nodes[r.b]!; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); const u: P2 = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; for (const s of [-1, 1]) { const n: P2 = [-u[1] * s, u[0] * s]; const face = Math.atan2(-n[0], -n[1]); if (Math.cos(face) < -0.15) continue; for (let t = 0.6; t < L - 0.3; t += 0.42) house(a[0] + u[0] * t + n[0] * (r.w / 2 + 0.66), a[1] + u[1] * t + n[1] * (r.w / 2 + 0.66), Math.max(-0.72, Math.min(0.72, face)) + (rnd() - 0.5) * 0.1); } }
  // 残った所に、裏の家と庭と木
  for (let z = TOWN_N + 0.8; z < (sea ?? TOWN_S); z += 0.95) for (let x = -TOWN_X + 0.7; x < TOWN_X; x += 0.95) house(x + (rnd() - 0.5) * 0.4, z + (rnd() - 0.5) * 0.3, (rnd() - 0.5) * 0.6);
  const put = (k: DecoKind, x: number, z: number, r: number, s: number, tall = 0) => { if (off(x, z) < r * 0.9 || !clear(x, z, r) || (tall && hides(x, z, tall))) return; deco.push({ k, x, z, ry: (rnd() - 0.5) * 0.9, s }); };
  const KINDS: [DecoKind, number, number, number][] = [['garden', 0.5, 1, 0], ['tree', 0.36, 1.25, 0.95], ['garden', 0.5, 1, 0], ['tree', 0.36, 1.5, 1.1], ['hay', 0.3, 1, 0], ['well', 0.34, 1, 0], ['tree', 0.36, 1.1, 0.9], ['wood', 0.3, 1, 0], ['cart', 0.42, 1, 0], ['crates', 0.28, 1, 0], ['rock', 0.3, 1, 0]];
  for (let i = 0; i < 620; i++) { const [k, r, s, tall] = KINDS[Math.floor(rnd() * KINDS.length)]!; if (k === 'well' && deco.filter((d) => d.k === 'well').length > 2) continue; put(k, (rnd() - 0.5) * 2 * TOWN_X, TOWN_N + rnd() * (TOWN_S - TOWN_N), r, s * (0.9 + rnd() * 0.25), tall); }
  // 灯り。道のかどに立てる
  nodes.forEach(([x, z], i) => { if (i < 4) return; for (const [dx, dz] of [[0.62, -0.42], [-0.62, -0.42], [0.62, 0.5], [-0.62, 0.5]] as const) { if (dz > 0 && S.folk.includes(i)) break; const q: P2 = [x + dx, z + dz]; if (off(...q) > 0.02 && inside(...q, 0.2) && !front(...q, 0.35) && houses.every((h) => Math.hypot(h.x - q[0], h.z - q[1]) > 0.72) && deco.every((d) => Math.hypot(d.x - q[0], d.z - q[1]) > 0.5) && four.every((s) => Math.hypot(s.x - q[0], s.z - q[1]) > 1.05)) { deco.push({ k: 'lamp', x: q[0], z: q[1], ry: 0, s: 1 }); break; } } });
  for (const [dx, dz] of [[1.75, -1.1], [-1.75, -1.1], [1.75, 1.2], [-1.75, 1.2]] as const) { const q: P2 = [c[0] + dx, c[1] + dz]; if (off(...q) > 0) deco.push({ k: 'lamp', x: q[0], z: q[1], ry: 0, s: 1 }); }
  // 広場の市
  for (const [dx, dz, ry] of [[1.72, -1.75, -0.35], [-1.72, -1.75, 0.35], [2.3, 0.95, -0.7], [-2.3, 0.95, 0.7]] as const) { const q: P2 = [c[0] + dx, c[1] + dz]; if (off(...q) > 0.12 && houses.every((h) => Math.hypot(h.x - q[0], h.z - q[1]) > 0.9) && four.every((s) => Math.hypot(s.x - q[0], s.z - q[1]) > 1.2)) deco.push({ k: 'stall', x: q[0], z: q[1], ry, s: 1 }); }
  const folk = S.folk.map((n, i): [number, number, number] => { const [x, z] = nodes[n]!; return [x + (i % 2 ? -0.26 : 0.26), z - 0.16, (i - 1) * 0.3]; });
  const nooks: P2[] = roads.flatMap((r, i) => { if (r.ring || (r.w > 1 && !r.pier)) return []; const a = nodes[r.a]!; const b = nodes[r.b]!; const t = r.pier ? 0.92 : 0.3 + ((i * 37) % 40) / 100; return [[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] as P2]; });
  return { place, nodes, roads, center: c, spots, houses, deco, mark, sea, edge: WILD.includes(place) || PLACES[place]!.terrain === 'forest' ? 'wild' : 'wall', folk, nooks };
}

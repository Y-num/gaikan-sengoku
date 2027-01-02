/** 街の見取り図。どの街も広く、道がつながり、建物が道をふさがない */
import { describe, expect, it } from 'vitest';
import { TOWN_IDS } from '../src/saga/wares';
import { nearRoad, pathLength, planOf, route, snap, type FixedId } from '../src/three/townPlan';

const IDS: FixedId[] = ['go', 'inn', 'shop', 'forge', 'lab']; const gap = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!);
describe('街の見取り図', () => {
  it.each(TOWN_IDS)('%s', (id) => {
    const p = planOf(id); expect(planOf(id)).toBe(p); expect(p.houses.length).toBeGreaterThanOrEqual(30); expect(p.roads.reduce((a, r) => a + gap(p.nodes[r.a]!, p.nodes[r.b]!), 0)).toBeGreaterThan(70);
    for (const r of p.roads) expect(Math.max(r.a, r.b)).toBeLessThan(p.nodes.length);
    const seen = new Set([0]); for (let i = 0; i < p.nodes.length; i++) for (const r of p.roads) { if (seen.has(r.a)) seen.add(r.b); if (seen.has(r.b)) seen.add(r.a); } expect(seen.size).toBe(p.nodes.length);
    for (const k of IDS) { const s = p.spots[k]; if (k !== 'go') { const n = nearRoad(p, s.x, s.z); expect(n.d - p.roads[n.road]!.w / 2, `${id} ${k}`).toBeGreaterThan(0.5); } expect(gap([s.x, s.z], p.nodes[s.node]!)).toBeLessThan(1.6); }
    for (const [i, h] of p.houses.entries()) { const n = nearRoad(p, h.x, h.z); expect(n.d - p.roads[n.road]!.w / 2).toBeGreaterThan(0.5); for (const o of p.houses.slice(i + 1)) expect(gap([h.x, h.z], [o.x, o.z])).toBeGreaterThan(1); for (const k of IDS) expect(gap([h.x, h.z], [p.spots[k].x, p.spots[k].z])).toBeGreaterThan(1.2); }
    expect(p.folk).toHaveLength(3); expect(p.nooks.length).toBeGreaterThan(8);
  });
  it('どこからどこへでも、道を通って歩ける', () => {
    for (const id of TOWN_IDS) { const p = planOf(id); for (const a of p.nooks) for (const k of IDS) { const to = p.nodes[p.spots[k].node]!; const l = route(p, a, to); expect(l.at(-1)).toBe(to); let q = a; for (const b of l) { for (let t = 0; t <= 1; t += 0.1) { const n = nearRoad(p, q[0] + (b[0] - q[0]) * t, q[1] + (b[1] - q[1]) * t); expect(n.d).toBeLessThan(0.75); } q = b; } expect(pathLength(a, l)).toBeLessThan(45); } }
  });
  it('道の外や噴水を押しても、道の上で止まる', () => { const p = planOf('fort'); for (const q of [[40, 40], [0, 0], [-6, 2.7], [0.3, 0.1]] as const) { const s = snap(p, q[0], q[1]); const n = nearRoad(p, ...s); expect(n.d).toBeLessThanOrEqual(p.roads[n.road]!.w / 2 + 0.01); expect(gap(s, p.center)).toBeGreaterThan(0.7); } });
});

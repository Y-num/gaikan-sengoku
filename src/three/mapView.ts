/** 地図：机に並んだ8つのガラスの器。中の国は、育つほど緑と家と灯りが増える */
import * as THREE from 'three';
import { BASES } from '../data/bases';
import { PLAYER } from '../data/world';
import { enemiesAt, factionInfo } from '../core/state';
import { isWithering, moodOf } from '../core/growth';
import type { GameState } from '../core/types';
import { figure } from './figures';
import { Daylight } from './light';
import { damp, fit, pin, type View } from './stage';
import { Puffs, banner, freeGroup, solid } from './world';
import { horn, ring, type V3 } from './kit';
import { DEPTH, Garden, R, TABLE, VESSEL, shade, table } from './terrarium';

/** 縦長の画面に合わせた器の置き場所 */
export const PLACE: Record<string, readonly [number, number]> = { fort: [-1.95, 2.56], gate: [0.95, 2.44], ferry: [-2.36, 0.26], mine: [0.04, 0.0], cathedral: [2.44, 0.78], port: [-2.28, -2.0], forest: [0.0, -2.34], castle: [2.36, -1.62] };
/** 上の見出しが重なる高さ(px) */
const TOP = 66;
/** 下のシートと名札のために空ける高さ(px) */
const BOTTOM = 50;
export interface PlaceNote { id: string; name: string; el: HTMLElement }

export class MapView implements View {
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(24, 1, 0.1, 80);
  shadowStep = 2; private garden: Garden; private puffs = new Puffs(170); private flags = new Map<string, { key: string; g: THREE.Group }>(); private men = new Map<string, THREE.Group>(); private roads: { a: string; b: string; m: THREE.Mesh }[] = []; private halo: THREE.Mesh; private desk: THREE.Mesh; private leaf: THREE.Mesh;
  private day: Daylight; private hour = 0; private hourTo = 0; private state: GameState | null = null; private selected: string | null = null; private hold = false; private fresh = true;
  private w = 1; private h = 1; private far = { d: 20, off: 0, tilt: 0.93 }; private near = { d: 8, off: 0 }; private close: string | null = null; private zoom = 0; private look = new THREE.Vector3(0, 0, -0.12); private spin = 0; private seen = new Map<string, number>();
  constructor(private notes: PlaceNote[]) {
    const s = this.scene; this.day = new Daylight(s, [-5, 8.2, 4.4], 5.4);
    this.garden = kept ??= new Garden(BASES.map((q, i) => ({ terrain: q.terrain, x: PLACE[q.id]![0], z: PLACE[q.id]![1], size: 1, seed: i * 1.7 + 0.6 }))); s.add(this.garden.group);
    this.desk = table('#bfb5a4'); this.leaf = shade([-5, 8.2, 4.4], [[-5.6, -5.2, 0.7], [5.4, 5.6, 3.9]], 1.15); s.add(this.desk, this.leaf);
    for (const q of BASES) for (const l of q.links) { if (l < q.id) continue; const [x, z] = PLACE[q.id]!; const [u, v] = PLACE[l]!; const dx = u - x; const dz = v - z; const d = Math.hypot(dx, dz); const e = 1.0; const nx = -dz / d; const nz = dx / d; const at = (k: number, side: number): V3 => [x + (dx / d) * (e + (d - 2 * e) * k) + nx * side, TABLE + 0.022, z + (dz / d) * (e + (d - 2 * e) * k) + nz * side]; const m = new THREE.Mesh(horn([at(0, 0), at(0.3, 0.07), at(0.68, -0.06), at(1, 0)], 0.021, { tip: 1, seg: 14 }), CORD); m.receiveShadow = true; m.castShadow = true; s.add(m); this.roads.push({ a: q.id, b: l, m }); }
    this.halo = new THREE.Mesh(ring(R * 1.19, 0.026, Math.PI * 2, 80).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#d8452a', toneMapped: false })); this.halo.visible = false; s.add(this.halo, this.puffs.mesh);
  }
  /** close は近くで見る島。hold の間は、育つ動きを次に画面が見えるまで待たせる */
  update(state: GameState, selected: string | null, close: string | null = null, hold = false) {
    this.selected = selected; this.close = close; this.hold = hold; if (state === this.state) return; this.state = state; this.hourTo = 1 - Math.min(1, state.ap / Math.max(1, state.maxAp)); if (this.fresh) this.hour = this.hourTo;
    BASES.forEach((q, i) => {
      const st = state.bases[q.id]!; const f = factionInfo(state, st.owner); const [x, z] = PLACE[q.id]!; const key = `${st.owner}${f.color}`; const old = this.flags.get(q.id); this.garden.set(i, st.growth, moodOf(state, st) === 'thorn', isWithering(st), this.fresh);
      if (old?.key !== key) { if (old) { this.scene.remove(old.g); freeGroup(old.g); } const g = solid((b) => { banner(b, f.color, [0.36, 0, 0.26], 0.72, 0.9); b.add(ring(R * 1.055, 0.036, Math.PI * 2, 56), f.color, { at: [0, -DEPTH - 0.03, 0], rot: [Math.PI / 2, 0, 0], size: [1, 1, 1.5] }, 'gloss'); }); g.position.set(x, 0, z); this.scene.add(g); this.flags.set(q.id, { key, g }); }
      const mine = st.owner === PLAYER; const here = mine ? [] : enemiesAt(state, q.id); const who = mine ? (q.id === (state.factions[PLAYER]?.capital ?? 'fort') ? 'noa' : '') : (here.find((c) => c.lord) ?? here[0])?.sprite ?? '';
      const m = this.men.get(q.id); if ((m?.name ?? '') !== who) { if (m) { this.scene.remove(m); this.men.delete(q.id); } if (who) { const g = figure(who, f.color); g.name = who; g.scale.setScalar(0.28); g.position.set(x - 0.02, 0, z + 0.38); g.rotation.y = -0.12; this.scene.add(g); this.men.set(q.id, g); } }
    });
    for (const r of this.roads) { const a = state.bases[r.a]!.owner === PLAYER; const b = state.bases[r.b]!.owner === PLAYER; r.m.material = a || b ? THREAD : CORD; } this.fresh = false;
  }
  /** 器がすべて入る、いちばん近い位置を探す。横長の枠ではカメラを寝かせて、横幅いっぱいに使う */
  resize(w: number, h: number) {
    this.w = w; this.h = h; const small = h < 330; const e = R * 1.06; const pts = BASES.flatMap((q) => { const [x, y] = PLACE[q.id]!; const t = VESSEL[q.terrain].h; return [[x - e, 0, y], [x + e, 0, y], [x, t, y - 0.25], [x, TABLE, y + e]] as [number, number, number][]; });
    const run = (tilt: number) => fit(this.camera, w, h, pts, { top: TOP, bottom: small ? 40 : BOTTOM, side: 6 }, (d) => this.aim(d, tilt, 0, 0, 0, -0.12));
    let best = 1.02; let near = Infinity; for (let a = 1.02; a > (small ? 0.56 : 0.7); a -= 0.08) { const d = run(a); if (d < near * 0.94) { near = d; best = a; } } this.far = { d: run(best), off: this.camera.view?.offsetY ?? 0, tilt: best };
    const one: [number, number, number][] = [[-e, 0, 0], [e, 0, 0], [0, 1.25, -0.4], [0, TABLE, e], [-e, TABLE, 0.3], [e, TABLE, 0.3]]; this.near = { d: fit(this.camera, w, h, one, { top: TOP - 8, bottom: small ? 62 : 80, side: 14 }, (d) => this.aim(d, NEAR, 0, 0, 0.3, 0)), off: this.camera.view?.offsetY ?? 0 };
  }
  private aim(d: number, tilt: number, yaw: number, x: number, y: number, z: number) { const c = Math.cos(tilt) * d; this.camera.position.set(x + Math.sin(yaw) * c, y + Math.sin(tilt) * d, z + Math.cos(yaw) * c); this.camera.lookAt(x, y, z); }
  frame(dt: number, t: number) {
    this.hour = damp(this.hour, this.hourTo, 1.6, dt); const night = this.day.set(this.hour); this.zoom = damp(this.zoom, this.close ? 1 : 0, 3.4, dt); const k = this.zoom * this.zoom * (3 - 2 * this.zoom); const c = this.close ? PLACE[this.close]! : null; const p = this.selected ? PLACE[this.selected]! : null;
    if (c) { this.look.x = damp(this.look.x, c[0], 4.5, dt); this.look.z = damp(this.look.z, c[1], 4.5, dt); this.look.y = damp(this.look.y, 0.3, 4.5, dt); this.spin += dt * 0.16; } else { this.look.x = damp(this.look.x, p ? p[0] * 0.07 : 0, 3, dt); this.look.y = damp(this.look.y, 0, 3, dt); this.look.z = damp(this.look.z, -0.12 + (p ? p[1] * 0.05 : 0), 3, dt); this.spin = damp(this.spin, 0, 3, dt); }
    const d = this.far.d + (this.near.d - this.far.d) * k; const sway = Math.sin(t * 0.12) * 0.012; this.aim(d, this.far.tilt + (NEAR - this.far.tilt) * k, sway * (1 - k) + Math.sin(this.spin) * 0.55 * k, this.look.x, this.look.y, this.look.z); this.camera.setViewOffset(this.w, this.h, 0, this.far.off + (this.near.off - this.far.off) * k, this.w, this.h); this.camera.updateMatrixWorld();
    const f = this.scene.fog as THREE.Fog; f.near = d + 3 + 2 * (1 - k); f.far = d + 24; this.garden.frame(dt, t, night, this.h / (2 * Math.tan((this.camera.fov * Math.PI) / 360)) * Math.min(2, window.devicePixelRatio || 1), this.hold);
    if (p) { this.halo.visible = k < 0.9; this.halo.position.set(p[0], TABLE + 0.03, p[1]); this.halo.scale.setScalar(1 + Math.sin(t * 3) * 0.008); } else this.halo.visible = false; this.leaf.rotation.set(Math.sin(t * 0.5) * 0.02, Math.sin(t * 0.21) * 0.03, 0);
    for (const [id, m] of this.men) m.position.y = id === this.selected && !this.close ? Math.abs(Math.sin(t * 4)) * 0.07 : 0;
    const s = this.state; if (s) BASES.forEach((q, i) => {
      const [x, z] = PLACE[q.id]!; const g = this.garden.growth(i); const was = this.seen.get(q.id) ?? g; if (g > was + 0.0001 && Math.random() < dt * 26) this.puffs.emit(x, 0.12, z, ['#ffffff', '#d8ec8a', '#ffe08a'], 1, { spread: 1.3, speed: 0.06, up: 0.5, g: -0.05, r: 0.022, life: 1.1 }); this.seen.set(q.id, g);
      const st = s.bases[q.id]!; if (!st.tags.length && s.pendingAttack?.baseId !== q.id) return; const has = (n: string) => st.tags.some((v) => v.name === n); const go = (l: string[], up: number) => { if (Math.random() < dt * 9) this.puffs.emit(x, 0.22, z - 0.1, l, 1, { spread: 0.8, speed: 0.08, up, g: -0.1, r: 0.06, life: 1.5, grow: 0.6 }); }; if (has('炎上')) go(['#ff7a2c', '#ffc45e', '#6a5a58'], 0.55); if (has('毒汚染') || has('疫病')) go(['#a6d05a', '#7a9c4a', '#8a6fbf'], 0.3); if (has('暴動') || s.pendingAttack?.baseId === q.id) go(['#d8452a', '#f2b8a4'], 0.45); });
    this.puffs.step(dt); for (const n of this.notes) { const [x, z] = PLACE[n.id]!; pin(n.el, x, TABLE + 0.1, z + R * 1.02, this.camera, this.w, this.h, 30 + n.name.length * 6.5); }
  }
  dispose() { this.scene.remove(this.garden.group); for (const f of this.flags.values()) freeGroup(f.g); this.roads.forEach((r) => r.m.geometry.dispose()); for (const m of [this.desk, this.leaf, this.halo]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } this.puffs.dispose(); this.day.sun.dispose(); }
}
/** 8つの国は形が変わらず、組み立てに時間がかかるので、一度作ったら使い回す */
let kept: Garden | null = null;
/** 近くで見る時の、見下ろす角度 */
const NEAR = 0.44;
/** 自分の島から伸びる道は赤い糸、ほかは麻の紐 */
const THREAD = new THREE.MeshStandardMaterial({ color: '#c2331d', roughness: 0.7 }); const CORD = new THREE.MeshStandardMaterial({ color: '#a4967f', roughness: 0.9 });

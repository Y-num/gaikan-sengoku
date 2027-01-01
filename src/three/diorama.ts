/** 題字・街・主人公えらびの場面。盤と同じ六角のマスの上に、建物と人が立つ */
import * as THREE from 'three';
import { Builder, toGroup } from './kit';
import { figure } from './figures';
import { keyLight } from './light';
import { damp, fit, type View } from './stage';
import { LAND, Puffs, SITES, freeGroup } from './world';
import { THICK, back, decor, freeSheet, mapSheet, scatter, slab, turf } from './tiles';
import { spot } from '../saga/board';
import { PLACES, type Terrain } from '../saga/places';

export interface Cast { id: string; x: number; z: number; turn: number; size?: number }
/** 背の高い拠点は、屋根まで収まるように少し縮める */
const TALL: Partial<Record<Terrain, number>> = { cathedral: 1.58, castle: 1.48, abyss: 1.62, forest: 1.66, mine: 1.8 };
type Hex = readonly [number, number, number]; // q, r, 高さ
/** 場面に敷くマスの並び */
const GROUND: readonly Hex[] = [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 1, -0.05], [-1, 1, -0.05], [1, -1, 0.1], [0, -1, 0.14], [2, -1, 0.05], [-1, 2, -0.12], [0, 2, -0.12], [-2, 1, -0.03], [-2, 2, -0.1], [1, 1, -0.06], [-1, -1, 0.12], [1, -2, 0.2], [2, -2, 0.16], [0, -2, 0.22], [3, -2, 0.1], [2, 0, -0.02]];
export function ground(b: Builder, t: Terrain, seed: number, hexes: readonly Hex[] = GROUND, bare = false, sod = 1) { hexes.forEach(([q, r, h], i) => { const p = spot({ q, r }); b.origin = [p.x, h, p.z]; slab(b, t, seed + i * 5, 0); if (bare && sod) turf(b, t, seed + i, sod); else if (!bare && r <= 0 && i > 2) scatter(b, t, seed + i, 3); else scatter(b, t, seed + i, 1, true); }); b.origin = [0, 0, 0]; }

export class Diorama implements View {
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(24, 1, 0.1, 80); shadowStep = 2; private sheet = mapSheet(); private set: THREE.Group | null = null; private men: { g: THREE.Group; size: number }[] = []; private puffs = new Puffs(50); private sun: THREE.DirectionalLight; private fill = new THREE.HemisphereLight('#c3d0e2', '#3b3026', 0.42); private dist = 14; private w = 1; private h = 1; private cards: { g: THREE.Group; phase: number }[] = []; private inTop = 0.2; private inBottom = 0.36; private rise = 1; private lift = 0.5;
  constructor(private o: { up?: number; spread?: number; cards?: boolean } = {}) { const s = this.scene; s.background = new THREE.Color('#10131a'); s.fog = new THREE.Fog('#10131a', 18, 34); s.environmentIntensity = 0.5; this.sun = keyLight('#ffdfb4', 3.5, [-5.5, 5.4, 4.2], 6, 2048); const rim = new THREE.DirectionalLight('#9dbcff', 2); rim.position.set(4, 4, -6); s.add(this.sun, this.sun.target, this.fill, rim, this.sheet, this.puffs.mesh); if (o.cards) this.deal(); }
  /** 題字の場面で、まわりに浮かぶマス */
  private deal() { const T: Terrain[] = ['forest', 'swamp', 'mine', 'cathedral', 'castle', 'port']; ([[-3.1, -2.9], [3.2, -2.2], [-3.4, 0.6], [3.5, 0.9], [-1.6, -4.6], [1.9, -4.7]] as const).forEach(([x, z], i) => { const b = new Builder(0.1); slab(b, T[i]!, i * 9); back(b); decor(b, T[i]!, 'goal', i); const g = toGroup(b.merged()); g.position.set(x, 0.4, z); this.cards.push({ g, phase: i * 1.1 }); this.scene.add(g); }); }
  /** 上下に重なる部品の割合 */
  inset(top: number, bottom: number) { this.inTop = top; this.inBottom = bottom; if (this.w > 1) this.resize(this.w, this.h); }
  show(place: string, cast: Cast[], o: { site?: boolean; solo?: boolean } = {}) {
    if (this.set) { this.scene.remove(this.set); freeGroup(this.set); } this.men.forEach((m) => this.scene.remove(m.g)); this.men = []; const t = PLACES[place]!.terrain; const l = LAND[t]; const b = new Builder(0.12); ground(b, t, place.length * 11, o.solo ? [[0, 0, 0]] : GROUND, o.solo); if (o.site) { b.origin = [0, 0.1, -2.15]; b.zoom = TALL[t] ?? 1.9; SITES[t](b); b.origin = [0, 0, 0]; b.zoom = 1; } this.set = toGroup(b.merged()); this.scene.add(this.set); this.sun.color.set('#ffdfb4').lerp(new THREE.Color(l.sun), 0.5); this.lift = o.solo ? 0.95 : 0.55;
    for (const c of cast) { const g = figure(c.id, '#5a5470', { plinth: '#c9a45c' }); const s = (c.size ?? 0.8) * 1.06; g.scale.setScalar(s); g.position.set(c.x, 0.09 * s, c.z); g.rotation.y = c.turn; this.men.push({ g, size: s }); this.scene.add(g); } this.rise = 0; if (this.w > 1) this.resize(this.w, this.h);
  }
  private aim(d: number, a: number) { const up = this.o.up ?? 0.42; const c = Math.cos(up) * d; this.camera.position.set(Math.sin(a) * c, this.lift + Math.sin(up) * d, Math.cos(a) * c); this.camera.lookAt(0, this.lift, 0); this.camera.updateMatrixWorld(); }
  resize(w: number, h: number) { this.w = w; this.h = h; const s = this.o.spread ?? 2.3; this.dist = fit(this.camera, w, h, [[-s, 0, 0.4], [s, 0, 0.4], [0, this.lift > 0.7 ? 2.45 : 2.3, this.lift > 0.7 ? 0 : -1.6], [0, -THICK, this.lift > 0.7 ? 1 : 2.4]], { top: h * this.inTop, bottom: h * this.inBottom, side: 12 }, (d) => this.aim(d, 0)); const f = this.scene.fog as THREE.Fog; f.near = this.dist + 3; f.far = this.dist + 16; }
  frame(dt: number, t: number) {
    this.rise = damp(this.rise, 1, 5, dt); this.aim(this.dist, Math.sin(t * 0.13) * 0.12); this.men.forEach((m, i) => { m.g.scale.set(m.size, m.size * (1 + Math.sin(t * 1.6 + i * 1.3) * 0.009), m.size); m.g.position.y = 0.09 * m.size + (1 - this.rise) * (0.6 + i * 0.25); });
    for (const c of this.cards) { const u = (t * 0.22 + c.phase) % 6.283; const k = Math.min(1, Math.max(0, Math.sin(u) * 2.4 + 0.5)); c.g.rotation.x = Math.PI * (1 - k * k * (3 - 2 * k)); c.g.position.y = 0.35 + Math.sin(t * 0.7 + c.phase) * 0.12; }
    if (Math.random() < dt * 5) this.puffs.emit((Math.random() - 0.5) * 5, Math.random() * 1.6, (Math.random() - 0.5) * 4, ['#ffe6b0', '#ffd27a'], 1, { speed: 0.04, up: 0.14, g: 0, r: 0.016, life: 4 }); this.puffs.step(dt);
  }
  dispose() { if (this.set) freeGroup(this.set); this.cards.forEach((c) => freeGroup(c.g)); freeSheet(this.sheet); this.puffs.dispose(); this.sun.dispose(); }
}

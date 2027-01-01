/** 研究の魔法陣。暗い塔の石の台に19の穴があり、属性の結晶が降り、溶け合い、次の属性に生まれ変わる */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Elem } from '../saga/types';
import { ELEM } from '../saga/kinds';
import { CORE, SPOTS, type Rite, type RiteEv, type Stone } from '../saga/rite';
import { chime, sfx } from '../audio/sfx';
import { Builder, rod, toGroup } from './kit';
import { keyLight } from './light';
import { damp, fit, pin, type View } from './stage';
import { Puffs, freeGroup } from './world';

const STEP = 1.06; const TILT = 0.98;
export const spotAt = (i: number) => { const [q, r] = SPOTS[i]!; return new THREE.Vector3((q + r / 2) * STEP, 0, r * STEP * 0.866); };
const TONE: Record<Elem, string[]> = { fire: ['#fff0b0', '#ff9a3c', '#e2452a'], earth: ['#fff0c8', '#e0aa4c', '#8a5f2c'], metal: ['#ffffff', '#ffe96a', '#b98cff'], water: ['#ecfbff', '#7fc4ff', '#3a78d0'], wood: ['#eaffd8', '#86dca4', '#2f9a78'] };
const HUE: Record<Elem, [string, string]> = { fire: ['#ff5a2c', '#d81f08'], earth: ['#d8963a', '#7a3f08'], metal: ['#ffe24a', '#a87a00'], water: ['#3f9dff', '#0a3cc0'], wood: ['#46d69a', '#00704c'] };

/* ───── 結晶の形。属性ごとに輪郭を変える ───── */
const join = (l: THREE.BufferGeometry[]) => { const g = mergeGeometries(l.map((x) => { const y = x.index ? x.toNonIndexed() : x; for (const k of Object.keys(y.attributes)) if (k !== 'position') y.deleteAttribute(k); return y; }))!; g.computeVertexNormals(); return g; };
const spike = (r: number, h: number, seg: number, lean: number, turn: number, out: number) => new THREE.ConeGeometry(r, h, seg).translate(0, h / 2, 0).rotateZ(lean).translate(-out, 0, 0).rotateY(turn);
const gem = (r: number, h: number, seg: number) => join([new THREE.CylinderGeometry(r * 0.62, r, h * 0.5, seg).translate(0, h * 0.45, 0), new THREE.ConeGeometry(r * 0.62, h * 0.32, seg).translate(0, h * 0.86, 0), new THREE.CylinderGeometry(r, r * 0.55, h * 0.2, seg).translate(0, h * 0.1, 0)]);
const blade = (turn: number) => { const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.36, 0.06, 0.4, 0.46); s.quadraticCurveTo(0.16, 0.3, 0, 0); return new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.04, bevelSegments: 1 }).translate(0.02, 0.06, -0.035).rotateY(turn); };
function shapes(): Record<Elem | 'mud' | 'wild', THREE.BufferGeometry> {
  const lump = new THREE.IcosahedronGeometry(0.3, 1); const p = lump.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const k = 0.8 + 0.35 * Math.abs(Math.sin(p.getX(i) * 17 + p.getY(i) * 11 + p.getZ(i) * 23)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.7 + 0.2, p.getZ(i) * k); }
  return {
    fire: join([spike(0.17, 0.72, 5, 0, 0, 0), ...[0, 1, 2, 3, 4].map((i) => spike(0.12, 0.4 + (i % 2) * 0.1, 4, 0.42, i * 1.257, 0.13))]),
    earth: join([new THREE.BoxGeometry(0.36, 0.36, 0.36).rotateY(0.5).translate(0, 0.18, 0), new THREE.BoxGeometry(0.25, 0.25, 0.25).rotateY(1.1).translate(0.06, 0.48, 0.02), new THREE.BoxGeometry(0.2, 0.2, 0.2).rotateY(0.2).translate(-0.24, 0.1, 0.16), new THREE.BoxGeometry(0.17, 0.17, 0.17).rotateY(0.8).translate(0.25, 0.085, -0.12)]),
    metal: join([new THREE.OctahedronGeometry(0.24, 0).scale(0.8, 1.75, 0.8).translate(0, 0.44, 0), new THREE.OctahedronGeometry(0.12, 0).scale(0.8, 1.7, 0.8).translate(0.25, 0.24, 0.08), new THREE.OctahedronGeometry(0.1, 0).scale(0.8, 1.6, 0.8).translate(-0.24, 0.2, -0.06)]),
    water: (() => { const g = new THREE.LatheGeometry([[0, 0], [0.18, 0.03], [0.28, 0.14], [0.29, 0.25], [0.2, 0.41], [0.08, 0.56], [0, 0.7]].map(([x, y]) => new THREE.Vector2(x, y)), 20); return g; })(),
    wood: join([0, 1, 2, 3].map((i) => blade((i * Math.PI) / 2))), mud: join([lump]), wild: gem(0.27, 0.74, 7),
  };
}
const soft = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!; const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#ffffffff'); g.addColorStop(0.35, '#ffffff66'); g.addColorStop(1, '#ffffff00'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); };

interface Gem { s: Stone; root: THREE.Group; body: THREE.Mesh; halo: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; motes: THREE.Group; pos: THREE.Vector3; goal: THREE.Vector3; vy: number; size: number; to: number; k: number; spin: number; gone: boolean }
interface Wave { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; t: number; life: number; r: number }
export interface Hint { chain: number; gain: number }

export class RiteView implements View {
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(27, 1, 0.1, 80); onPick: (i: number) => void = () => {};
  private geo = shapes(); private tex = soft(); private disc = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); private bit = new THREE.OctahedronGeometry(0.045, 0); private ringGeo = new THREE.RingGeometry(0.93, 1, 56).rotateX(-Math.PI / 2);
  private mats = {} as Record<Elem | 'mud' | 'wild', THREE.MeshStandardMaterial>; private bits = {} as Record<Elem | 'mud' | 'wild', THREE.MeshBasicMaterial>;
  private gems = new Map<number, Gem>(); private dying: Gem[] = []; private puffs = new Puffs(420); private waves: Wave[] = []; private rings: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = []; private tags: HTMLElement[] = []; private pops: HTMLElement[] = [];
  private altar: THREE.Group; private lines: THREE.Group; private glowMat = new THREE.MeshBasicMaterial({ color: '#c9a45c', transparent: true, opacity: 0.35, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending }); private beam: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; private lamp = new THREE.PointLight('#ffb060', 12, 9, 1.6); private beamTo = 0;
  private w = 1; private h = 1; private dist = 14; private quake = 0; private heat = 0; private heatTo = 0; private hints: (Hint | null)[] = []; private picked: number[] = []; private stars: number[] = []; private alive = true; private main: THREE.Color; private inTop = 100; private inBottom = 200; private drift = 0; private back: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; private raw: HTMLElement; private down: (e: PointerEvent) => void;

  constructor(private ui: HTMLElement, el: Elem) {
    const s = this.scene; s.background = new THREE.Color('#0b0e18'); s.environmentIntensity = 0.8; this.main = new THREE.Color(ELEM[el].color); const sun = keyLight('#ffdcae', 3.4, [-3.5, 7, 3], 5, 1024); const rim = new THREE.DirectionalLight('#8aa8ff', 3.4); rim.position.set(4, 3, -6); this.lamp.position.set(0, 1.8, 0); this.lamp.color.copy(this.main);
    for (const e of ['fire', 'earth', 'metal', 'water', 'wood'] as Elem[]) { this.mats[e] = new THREE.MeshStandardMaterial({ color: HUE[e][0], emissive: HUE[e][1], emissiveIntensity: 0.75, roughness: e === 'earth' ? 0.42 : 0.1, metalness: e === 'metal' ? 0.45 : 0.05, flatShading: e !== 'water', envMapIntensity: 2.2 }); this.bits[e] = new THREE.MeshBasicMaterial({ color: TONE[e][0], toneMapped: false }); }
    this.mats.mud = new THREE.MeshStandardMaterial({ color: '#2a2230', emissive: '#2c0a34', emissiveIntensity: 0.5, roughness: 0.75, flatShading: true }); this.bits.mud = new THREE.MeshBasicMaterial({ color: '#5a3a66' }); this.mats.wild = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#8060ff', emissiveIntensity: 0.6, roughness: 0.06, metalness: 0.2, flatShading: true, envMapIntensity: 2.6 }); this.bits.wild = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
    this.altar = this.build(); this.lines = this.draw(); this.beam = new THREE.Mesh(mergeGeometries([0, 1, 2].map((i) => new THREE.PlaneGeometry(3.4, 17).rotateY((i * Math.PI) / 3)))!, new THREE.MeshBasicMaterial({ map: this.tex, color: this.main, transparent: true, opacity: 0, toneMapped: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    const back = new THREE.Mesh(new THREE.PlaneGeometry(26, 20), new THREE.MeshBasicMaterial({ map: this.tex, color: this.main.clone().lerp(new THREE.Color('#3a5aa8'), 0.72).multiplyScalar(0.36), transparent: true, depthWrite: false, fog: false })); back.position.set(0, -3, -7); back.lookAt(0, 6, 8); back.renderOrder = -1; this.back = back; s.add(back, sun, sun.target, rim, new THREE.HemisphereLight('#a8bcf0', '#4a3426', 0.9), this.lamp, this.altar, this.lines, this.beam, this.puffs.mesh);
    SPOTS.forEach((_, i) => { const m = new THREE.Mesh(new THREE.RingGeometry(0.47, 0.54, 6, 1, Math.PI / 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, toneMapped: false, depthWrite: false })); m.position.copy(spotAt(i)).setY(0.075); s.add(m); this.rings.push(m); const t = document.createElement('i'); t.className = 'rite-tag'; ui.append(t); this.tags.push(t); });
    this.raw = ui.parentElement!; this.down = (e) => { if (!(e.target instanceof HTMLCanvasElement) && e.target !== ui) return; const b = this.raw.getBoundingClientRect(); const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1), this.camera); const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.12), new THREE.Vector3()); if (!hit) return; let best = -1; let d = 0.62; SPOTS.forEach((_, i) => { const k = spotAt(i).distanceTo(hit.setY(0)); if (k < d) { d = k; best = i; } }); if (best >= 0) this.onPick(best); }; this.raw.addEventListener('pointerdown', this.down);
  }
  private build() {
    const b = new Builder(0.1); b.add(rod(3.5, 3.25, 0.3, 48), '#595e70', { at: [0, -0.42, 0] }, 'stone'); b.add(rod(3.9, 3.6, 0.5, 48), '#454a5a', { at: [0, -0.92, 0] }, 'stone'); b.add(new THREE.TorusGeometry(3.27, 0.05, 8, 72).rotateX(Math.PI / 2), '#a8823e', { at: [0, -0.1, 0] }, 'metal'); b.add(new THREE.TorusGeometry(3.72, 0.07, 8, 72).rotateX(Math.PI / 2), '#8a6a34', { at: [0, -0.43, 0] }, 'metal');
    SPOTS.forEach((_, i) => { const p = spotAt(i); b.add(new THREE.CylinderGeometry(0.55, 0.59, 0.16, 6), i === CORE ? '#8f95ac' : '#6d7389', { at: [p.x, -0.06, p.z] }, 'stone'); b.add(new THREE.CylinderGeometry(0.43, 0.38, 0.03, 6), '#1f2333', { at: [p.x, 0.02, p.z] }, 'stone'); });
    for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3 + 0.52; const x = Math.cos(a) * 3.62; const z = Math.sin(a) * 3.62; b.add(rod(0.16, 0.12, 0.3, 8), '#6f5a34', { at: [x, -0.42, z] }, 'metal'); b.add(rod(0.07, 0.065, 0.34, 10), '#e8dcc0', { at: [x, -0.14, z] }); b.add(new THREE.SphereGeometry(0.05, 8, 6).scale(1, 1.9, 1), '#ffd98a', { at: [x, 0.3, z] }, 'glow'); }
    return toGroup(b.merged());
  }
  /** 床に刻まれた光の線 */
  private draw() {
    const g = new THREE.Group(); const line = (geo: THREE.BufferGeometry) => { const m = new THREE.Mesh(geo, this.glowMat); m.position.y = -0.1; g.add(m); }; line(new THREE.RingGeometry(3.02, 3.05, 72).rotateX(-Math.PI / 2)); line(new THREE.RingGeometry(3.13, 3.145, 72).rotateX(-Math.PI / 2)); for (const t of [0, Math.PI]) line(new THREE.RingGeometry(3.0, 3.025, 3, 1, t + Math.PI / 2).rotateX(-Math.PI / 2)); for (let i = 0; i < 24; i++) line(new THREE.PlaneGeometry(0.03, i % 2 ? 0.07 : 0.13).rotateX(-Math.PI / 2).translate(0, 0, 3.22).rotateY((i * Math.PI) / 12)); return g;
  }
  inset(top: number, bottom: number) { if (top === this.inTop && bottom === this.inBottom) return; this.inTop = top; this.inBottom = bottom; if (this.w > 1) this.resize(this.w, this.h); }
  resize(w: number, h: number) { this.w = w; this.h = h; const R = 2 * STEP + 0.62; const pts: [number, number, number][] = [[-R, 0, 0], [R, 0, 0], [0, 0, R * 0.93], [0, 0.55, -R * 0.93], [-R * 0.62, 0, R * 0.9], [R * 0.62, 0, -R * 0.9]]; this.dist = fit(this.camera, w, h, pts, { top: this.inTop, bottom: this.inBottom, side: 6 }, (d) => this.put(d)); this.label(); }
  private put(d: number, x = 0, y = 0) { this.camera.position.set(x, Math.sin(TILT) * d + y, Math.cos(TILT) * d); this.camera.lookAt(x * 0.3, 0, 0); }

  /* ───── 結晶 ───── */
  private make(s: Stone, k: number): Gem {
    const root = new THREE.Group(); const body = new THREE.Mesh(this.geo[s.el], this.mats[s.el]); body.castShadow = true; body.position.y = 0.05; const halo = new THREE.Mesh(this.disc, new THREE.MeshBasicMaterial({ map: this.tex, color: s.el === 'mud' ? '#4a1a5a' : s.el === 'wild' ? '#c8b0ff' : ELEM[s.el].color, transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending })); halo.position.y = 0.06; const motes = new THREE.Group(); root.add(body, halo, motes); this.scene.add(root); const pos = spotAt(k);
    const g: Gem = { s, root, body, halo, motes, pos, goal: pos.clone(), vy: 0, size: 0, to: 1, k, spin: Math.random() * 6, gone: false }; this.grow(g, s); this.gems.set(k, g); return g;
  }
  private grow(g: Gem, s: Stone) { g.s = s; g.to = 0.8 + s.lv * 0.1; g.motes.clear(); if (s.el !== 'mud' && s.lv > 1) for (let i = 0; i < s.lv; i++) { const m = new THREE.Mesh(this.bit, this.bits[s.el]); const a = (i / s.lv) * Math.PI * 2; m.position.set(Math.cos(a) * 0.4, 0.14, Math.sin(a) * 0.4); g.motes.add(m); } g.halo.scale.setScalar(1.15 + s.lv * 0.22); g.halo.material.opacity = s.el === 'mud' ? 0.4 : 0.34 + s.lv * 0.11; }
  private drop(g: Gem) { this.scene.remove(g.root); g.halo.material.dispose(); }
  /** 陣をそのまま写す */
  sync(r: Rite) {
    r.cells.forEach((s, k) => { const g = this.gems.get(k); if (!s) { if (g) { this.gems.delete(k); this.drop(g); } return; } if (!g) this.make(s, k); else if (g.s.el !== s.el) { this.drop(g); this.gems.delete(k); this.make(s, k).size = g.size; } else if (g.s.lv !== s.lv) this.grow(g, s); }); this.stars = r.stars; this.heatTo = Math.min(1.6, r.score / r.goal);
  }
  /** 置ける穴の先読みと、選んでいる結晶 */
  show(hints: (Hint | null)[], picked: number[] = []) { this.hints = hints; this.picked = picked; this.tags.forEach((t, i) => { const h = hints[i]; const c = h && h.chain > 0 ? h : null; t.className = `rite-tag ${c ? (c.chain > 1 ? 'big' : 'on') : ''}`; t.textContent = c ? (c.chain > 1 ? `${c.chain}連鎖` : `+${c.gain}`) : ''; }); this.label(); }
  private label() { if (this.w < 2) return; this.camera.updateMatrixWorld(); this.tags.forEach((t, i) => { const p = spotAt(i); pin(t, p.x, 0.05, p.z, this.camera, this.w, this.h); }); }
  private pop(text: string, k: number, cls = '') { const p = spotAt(k); const e = document.createElement('b'); e.className = `rite-pop ${cls}`; const i = document.createElement('i'); i.textContent = text; e.append(i); this.ui.append(e); pin(e, p.x, 0.7, p.z, this.camera, this.w, this.h, 46); this.pops.push(e); window.setTimeout(() => { e.remove(); this.pops = this.pops.filter((x) => x !== e); }, 1100); }
  private wave(k: number, color: string, r: number, life = 0.5) { const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending })); m.position.copy(spotAt(k)).setY(0.12); m.scale.setScalar(0.01); this.scene.add(m); this.waves.push({ mesh: m, t: 0, life, r }); }
  private wait = (ms: number) => new Promise<void>((r) => setTimeout(r, this.alive ? ms : 0));

  /* ───── 再生 ───── */
  async play(ev: RiteEv[], tell: (e: RiteEv) => void) {
    this.show([]); for (const e of ev) {
      if (!this.alive) return; const p = 'at' in e && typeof e.at === 'number' ? spotAt(e.at) : null;
      if (e.t === 'put') { const g = this.make(e.s, e.at); g.pos.y = 1.7; g.size = 0.9; g.vy = -2; await this.wait(190); sfx('land'); if (e.s.el !== 'mud' && e.s.el !== 'wild') this.puffs.emit(p!.x, 0.15, p!.z, TONE[e.s.el], 7, { speed: 1, up: 0.5, g: 2, r: 0.04, life: 0.4 }); this.quake = Math.max(this.quake, 0.02); await this.wait(70); }
      else if (e.t === 'fuse') {
        const c = TONE[e.el]; const late = Math.min(4, e.chain - 1); for (const k of e.from) { const g = this.gems.get(k); if (!g) continue; this.gems.delete(k); this.dying.push(g); g.gone = true; g.goal.copy(p!).setY(0.45); g.to = 0.55; this.puffs.emit(g.pos.x, 0.3, g.pos.z, c, 5, { speed: 0.5, up: 0.7, g: 0, r: 0.045, life: 0.5 }); } await this.wait(210 - late * 15);
        for (const g of this.dying) this.drop(g); this.dying = []; chime(e.chain); if (e.chain >= 3) sfx('chain'); tell(e); this.wave(e.at, c[1]!, 1.1 + e.chain * 0.5, 0.45 + e.chain * 0.05); if (e.star) this.wave(e.at, '#ffe9a8', 2.6, 0.7); this.puffs.emit(p!.x, 0.45, p!.z, c, 16 + e.chain * 9, { speed: 1.7 + e.chain * 0.35, up: 1.5, g: 3, r: 0.06, life: 0.7 }); this.lamp.color.set(c[1]!); this.lamp.intensity = 70 + e.chain * 45; this.quake = Math.max(this.quake, 0.03 + e.chain * 0.022);
        this.pop(`+${e.gain}`, e.at, e.star ? 'star' : ''); if (e.chain > 1) this.pop(`${e.chain}連鎖`, e.at, `chain c${Math.min(6, e.chain)}`); if (e.s) { const g = this.make(e.s, e.at); g.size = 0.1; g.vy = 1.9; } await this.wait(300 - late * 28);
      }
      else if (e.t === 'clean') { for (const k of e.at) { const g = this.gems.get(k); if (!g) continue; this.gems.delete(k); this.drop(g); this.puffs.emit(g.pos.x, 0.3, g.pos.z, ['#b48ad0', '#5a3a66', '#2a2230'], 12, { speed: 1.6, up: 1, g: 3, r: 0.07, life: 0.6 }); } sfx('hit'); tell(e); this.pop(`+${e.gain}`, e.at[0]!); await this.wait(150); }
      else if (e.t === 'mud') { const g = this.make(e.s, e.at); g.pos.y = 2.4; g.size = 1; g.vy = -5; await this.wait(200); sfx('down'); this.quake = 0.07; this.puffs.emit(p!.x, 0.1, p!.z, ['#5a3a66', '#2a2230'], 10, { speed: 1.3, up: 0.4, g: 2, r: 0.08, life: 0.6 }); await this.wait(140); }
      else if (e.t === 'swap') { const a = this.gems.get(e.a); const b = this.gems.get(e.b); if (a && b) { a.goal = spotAt(e.b); b.goal = spotAt(e.a); a.k = e.b; b.k = e.a; this.gems.set(e.b, a); this.gems.set(e.a, b); } sfx('flip'); await this.wait(260); }
      else if (e.t === 'lift') { const g = this.gems.get(e.at); if (g) { this.grow(g, e.s); g.vy = 2; } sfx('buff'); this.wave(e.at, '#ffe9a8', 1.1); await this.wait(240); }
      else if (e.t === 'wipe') { const g = this.gems.get(e.at); if (g) { this.gems.delete(e.at); this.drop(g); } this.puffs.emit(p!.x, 0.3, p!.z, ['#ffffff', '#c9d6ff'], 16, { speed: 1.2, up: 1.2, g: 1, r: 0.06, life: 0.7 }); sfx('heal'); await this.wait(200); }
    }
  }
  /** 仕上げ。結晶が中央に集まり、光の柱になる */
  async bloom(big: number) { this.show([]); for (const g of this.gems.values()) { g.goal.set(0, 0.9, 0); g.to = 0.3; } for (let i = 0; i < 5; i++) { chime(i + 1); this.wave(CORE, `#${this.main.getHexString()}`, 3.4 - i * 0.55, 0.5); await this.wait(110); } for (const g of this.gems.values()) this.drop(g); this.gems.clear(); this.beamTo = 0.55 + big * 0.08; this.lamp.color.copy(this.main); this.lamp.intensity = 220; this.quake = 0.16; sfx('critical'); for (const c of [0, 1, 2]) this.puffs.emit(0, 0.4 + c * 0.7, 0, ['#ffffff', `#${this.main.getHexString()}`, '#ffe9a8'], 46, { speed: 2.6, up: 3.4, g: 2, r: 0.075, life: 1.3, spread: 0.6 }); await this.wait(620); }
  /** 爆発 */
  async burst() { this.show([]); this.quake = 0.05; sfx('gong'); await this.wait(420); this.quake = 0.42; this.lamp.color.set('#ffb070'); this.lamp.intensity = 420; for (const g of this.gems.values()) { g.goal.copy(g.pos).multiplyScalar(4).setY(5 + Math.random() * 3); g.to = 0.6; this.puffs.emit(g.pos.x, 0.3, g.pos.z, ['#fff2c0', '#ff9a4c', '#4a3a3a', '#8a7a70'], 16, { speed: 3.4, up: 2.6, g: 3, r: 0.13, life: 1.1 }); } sfx('crit'); this.wave(CORE, '#ffd090', 5, 0.7); await this.wait(900); }
  /** しぼむ */
  async fade() { this.show([]); for (const g of this.gems.values()) { g.to = 0; g.halo.material.opacity = 0.05; } sfx('fail'); await this.wait(700); }

  frame(dt: number, t: number) {
    this.drift += dt; this.quake = damp(this.quake, 0, 7, dt); const q = this.quake; this.put(this.dist, Math.sin(t * 47) * q, Math.cos(t * 53) * q); this.heat = damp(this.heat, this.heatTo, 2, dt); this.lamp.intensity = damp(this.lamp.intensity, 16 + this.heat * 30, 4, dt); this.glowMat.opacity = 0.42 + this.heat * 0.5 + Math.sin(t * 2.2) * 0.05; this.lines.rotation.y = this.drift * (0.03 + this.heat * 0.09);
    this.beam.material.opacity = damp(this.beam.material.opacity, this.beamTo, 5, dt); this.beam.rotation.y = t * 0.4; this.mats.wild.emissive.setHSL((t * 0.25) % 1, 0.9, 0.5);
    const step = (g: Gem) => { g.spin += dt * 0.45; if (g.gone || g.goal.y > 0) g.pos.lerp(g.goal, 1 - Math.exp(-13 * dt)); else { g.pos.x = damp(g.pos.x, g.goal.x, 12, dt); g.pos.z = damp(g.pos.z, g.goal.z, 12, dt); g.vy -= 15 * dt; g.pos.y += g.vy * dt; if (g.pos.y < 0) { g.pos.y = 0; g.vy = g.vy < -1.5 ? -g.vy * 0.28 : 0; } } g.size = damp(g.size, g.to, 11, dt); const on = this.picked.includes(g.k); g.root.position.copy(g.pos); g.root.position.y += (g.s.el === 'mud' ? 0 : Math.sin(t * 1.7 + g.k) * 0.02) + (on ? 0.16 : 0); g.body.scale.setScalar(Math.max(0.001, g.size * (on ? 1.14 : 1))); g.body.rotation.y = g.spin; g.motes.rotation.y = -t * 0.9 - g.k; g.motes.position.y = 0.1 + Math.sin(t * 2 + g.k) * 0.04; }; for (const g of this.gems.values()) step(g); for (const g of this.dying) step(g);
    this.rings.forEach((m, i) => { const h = this.hints[i]; const star = this.stars.includes(i); const c = h && h.chain > 0; m.material.color.set(this.picked.includes(i) ? '#ffffff' : c ? (h.chain > 1 ? '#ffd24a' : '#9be8ff') : star ? '#e8cd8f' : '#8d98b4'); m.material.opacity = damp(m.material.opacity, this.picked.includes(i) ? 1 : c ? 0.72 + Math.sin(t * 6) * 0.26 : star ? 0.5 + Math.sin(t * 2.4 + i) * 0.14 : h ? 0.2 : 0.1, 12, dt); });
    this.waves = this.waves.filter((w) => { w.t += dt; const u = w.t / w.life; w.mesh.scale.setScalar(Math.max(0.01, w.r * (1 - (1 - u) ** 2.4))); w.mesh.material.opacity = Math.max(0, 0.9 * (1 - u)); if (u < 1) return true; this.scene.remove(w.mesh); w.mesh.material.dispose(); return false; });
    if (Math.random() < dt * (3 + this.heat * 9)) { const a = Math.random() * 6.28; this.puffs.emit(Math.cos(a) * 3, 0, Math.sin(a) * 3, ['#ffe2a0', `#${this.main.getHexString()}`], 1, { speed: 0.15, up: 0.5, g: -0.2, r: 0.022, life: 2.6 }); } this.puffs.step(dt);
  }
  dispose() { this.alive = false; this.raw.removeEventListener('pointerdown', this.down); this.tags.forEach((t) => t.remove()); this.pops.forEach((t) => t.remove()); for (const g of [...this.gems.values(), ...this.dying]) this.drop(g); for (const w of this.waves) w.mesh.material.dispose(); freeGroup(this.altar); freeGroup(this.lines); for (const g of [...Object.values(this.geo), this.disc, this.bit, this.ringGeo, this.beam.geometry, this.back.geometry, ...this.rings.map((r) => r.geometry)]) g.dispose(); for (const m of [...Object.values(this.mats), ...Object.values(this.bits), this.glowMat, this.beam.material, this.back.material, ...this.rings.map((r) => r.material)]) m.dispose(); this.tex.dispose(); this.puffs.dispose(); }
}

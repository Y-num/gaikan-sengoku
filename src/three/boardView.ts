/** 冒険の盤。伏せたマスをめくりながら、コマが1つずつ進む */
import * as THREE from 'three';
import { Builder, toGroup } from './kit';
import { figure } from './figures';
import { SEAT } from './monsters';
import { keyLight } from './light';
import { damp, pin, type View } from './stage';
import { LAND, Puffs, freeGroup } from './world';
import { THICK, back, decor, freeSheet, mapSheet, slab, trapMark } from './tiles';
import { workHouse } from './works';
import { workAt } from '../saga/works';
import type { Cell, Elem, Token, Trip } from '../saga/types';
import { rumor, spot } from '../saga/board';
import { shown, shutDoor } from '../saga/trip';
import { PLACES } from '../saga/places';
import { FOES } from '../saga/foes';
import { sfx } from '../audio/sfx';

const LIFT = 0.26; const MAN = 0.72; const yOf = (c: Cell) => c.h * LIFT;
interface Tile { id: number; root: THREE.Group; pivot: THREE.Group; decor: THREE.Group | null; sig: string; angle: number; goal: number; show: number; pop: number; wait: number; mark: THREE.Group | null }
interface Piece { root: THREE.Group; man: THREE.Group; path: { a: THREE.Vector3; b: THREE.Vector3; t: number } | null; at: THREE.Vector3; face: number; el: HTMLElement | null; who?: string; mount?: string }
const ease = (k: number) => k * k * (3 - 2 * k);

export class BoardView implements View {
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(27, 1, 0.1, 90); onTap: (id: number) => void = () => {}; shadowStep = 2;
  private tiles = new Map<number, Tile>(); private tokens = new Map<number, Piece>(); private hero: Piece | null = null; /** 別に動く、もう1つの隊 */ private mate: Piece | null = null; private shot: { m: THREE.Mesh; a: THREE.Vector3; b: THREE.Vector3; t: number } | null = null; private hum: { ring: THREE.Mesh; el: HTMLElement; at: number } | null = null; private humMat = new THREE.MeshBasicMaterial({ color: '#8fd0ff', transparent: true, toneMapped: false, depthWrite: false, side: THREE.DoubleSide }); private trip: Trip | null = null; private sheet = mapSheet(); private puffs = new Puffs(160); private rings: THREE.Mesh[] = []; private ringMat = new THREE.MeshBasicMaterial({ color: '#ffe2a0', transparent: true, toneMapped: false, depthWrite: false }); private ringGeo = new THREE.RingGeometry(0.83, 0.93, 6, 1, Math.PI / 2).rotateX(-Math.PI / 2);
  private look = new THREE.Vector3(); private pan = new THREE.Vector2(); private wide = 0; private wideTo = 0; private w = 1; private h = 1; private sun: THREE.DirectionalLight; private alive = true; private picks = new Set<number>(); private box = { x0: 0, x1: 0, z0: 0, z1: 0 }; private drag: { x: number; y: number; px: number; py: number; moved: boolean } | null = null; private quake = 0; private bottom = 190; private top = 90;
  constructor(private ui: HTMLElement, private host: HTMLElement) {
    const s = this.scene; s.background = new THREE.Color('#10131a'); s.fog = new THREE.Fog('#10131a', 20, 40); s.environmentIntensity = 0.5; this.sun = keyLight('#ffe6c4', 3.3, [-5, 7, 3.6], 8, 2048); s.add(this.sun, this.sun.target, new THREE.HemisphereLight('#c3d0e2', '#3b3026', 0.42), this.sheet, this.puffs.mesh);
    host.addEventListener('pointerdown', this.down); host.addEventListener('pointermove', this.move); host.addEventListener('pointerup', this.up); host.addEventListener('pointercancel', this.cancel);
  }
  /** 上下に重なる部品の高さ(px) */
  inset(top: number, bottom: number) { this.top = top; this.bottom = bottom; this.shift(); }
  private shift() { this.camera.setViewOffset(this.w, this.h, 0, (this.bottom - this.top) / 2, this.w, this.h); }
  /** 1で全体、0で手もと。魔法や石をねらうときは、その間まで引く */
  setWide(on: number) { this.wideTo = on; this.pan.set(0, 0); }

  /* ───── 盤を合わせる ───── */
  sync(t: Trip, leader: string, second: string | null = null) {
    const first = !this.trip; this.trip = t; const terrain = PLACES[t.tale.place]!.terrain; const hint = rumor(t); if (first) { const l = LAND[terrain]; this.sun.color.set('#ffe6c4').lerp(new THREE.Color(l.sun), 0.6); }
    for (const c of t.cells) {
      const known = c.seen || hint.has(c.id); let e = this.tiles.get(c.id); if (!known) continue; const p = spot(c);
      if (!e) { const root = new THREE.Group(); const pivot = new THREE.Group(); pivot.position.y = -THICK / 2; root.add(pivot); root.position.set(p.x, yOf(c), p.z); const b = new Builder(); slab(b, terrain, c.id * 7 + t.tale.size, c.kind === 'goal' ? 0.6 : 0, undefined, c.kind === 'start' ? 0 : c.lv); back(b); const g = toGroup(b.merged()); g.position.y = THICK / 2; pivot.add(g); e = { id: c.id, root, pivot, decor: null, sig: '', angle: c.seen ? 0 : Math.PI, goal: c.seen ? 0 : Math.PI, show: first ? 1 : 0, pop: first ? 1 : 0, wait: first ? 0 : Math.random() * 0.15, mark: null }; pivot.rotation.x = e.angle; this.tiles.set(c.id, e); this.scene.add(root); }
      if (c.seen) e.goal = 0; const work = workAt(t, c.id); const sig = c.seen ? `${c.kind === 'goal' && shutDoor(t) ? 'shut' : ''}${c.kind}${c.beast ?? ''}${c.chest?.open ? 'o' : ''}${c.done ? 'd' : ''}${c.block?.open ? 'b' : ''}${work ? `${work.id}${work.lv}` : ''}` : '';
      if (sig !== e.sig) { if (e.decor) { e.pivot.remove(e.decor); freeGroup(e.decor); e.decor = null; } if (sig) { const b = new Builder(0.12); decor(b, terrain, c.kind, c.id * 13 + c.look, { block: c.block?.type, by: c.block?.by, open: c.chest?.open || c.block?.open, done: c.done, shut: c.kind === 'goal' && shutDoor(t) > 0, beast: c.beast }); if (work) workHouse(b, work.id, work.lv, c.kind === 'plain' || c.kind === 'start'); e.decor = toGroup(b.merged()); e.decor.position.y = THICK / 2; if (e.sig) e.pop = 1; e.pivot.add(e.decor); } e.sig = sig; }
      const trap = c.seen && !!c.trap?.known && c.trap.live; if (trap && !e.mark) { const b = new Builder(); trapMark(b); e.mark = toGroup(b.merged(), false); e.mark.position.y = THICK / 2; e.pivot.add(e.mark); } else if (!trap && e.mark) { e.pivot.remove(e.mark); freeGroup(e.mark); e.mark = null; }
    }
    const ride = t.boons.find((b) => b.id === 'ride')?.fig ?? ''; if (this.hero && this.mate && leader !== this.hero.who && leader === this.mate.who) { const m = this.mate; this.mate = this.hero; this.hero = m; const el = m.el; m.el = null; this.mate.el = el; this.pan.set(0, 0); } if (this.hero && (ride !== this.hero.mount || leader !== this.hero.who)) this.saddle(this.hero, leader, ride);
    if (!this.hero) { const man = figure(leader, '#3f6ea3', { plinth: '#d9a94a' }); man.scale.setScalar(MAN); man.position.y = 0.09 * MAN; const root = new THREE.Group(); root.add(man); this.scene.add(root); this.hero = { root, man, path: null, at: this.stand(t.at, false), face: 0.35, el: null, who: leader, mount: '' }; root.position.copy(this.hero.at); this.look.set(this.hero.at.x, 0, this.hero.at.z); if (ride) this.saddle(this.hero, leader, ride); }
    if (t.band && second) { if (!this.mate) { const root = new THREE.Group(); const man = new THREE.Group(); root.add(man); this.scene.add(root); const el = document.createElement('div'); el.className = 'token ally'; this.ui.append(el); this.mate = { root, man, path: null, at: this.stand(t.band.at, false), face: 0.35, el }; root.position.copy(this.mate.at); } if (this.mate.who !== second || this.mate.mount !== ride) this.saddle(this.mate, second, ride); this.mate.el!.textContent = `${t.band.who.length}人`; }
    else if (this.mate) { this.scene.remove(this.mate.root); this.mate.el?.remove(); this.mate = null; }
    if (t.noise) { if (!this.hum) { const ring = new THREE.Mesh(this.ringGeo, this.humMat); ring.renderOrder = 3; this.scene.add(ring); const el = document.createElement('div'); el.className = 'token hum'; el.textContent = '音'; this.ui.append(el); this.hum = { ring, el, at: 0 }; } const c = t.cells[t.noise.at]!; const p = spot(c); this.hum.at = c.id; this.hum.ring.position.set(p.x, yOf(c) + 0.04, p.z); } else if (this.hum) { this.scene.remove(this.hum.ring); this.hum.el.remove(); this.hum = null; }
    const live = new Set<number>(); for (const k of t.tokens) if (t.cells[k.at]!.seen && shown(t, k)) { live.add(k.id); if (!this.tokens.has(k.id)) this.addToken(k); } for (const [id, p] of this.tokens) if (!live.has(id)) { this.scene.remove(p.root); p.el?.remove(); this.puffs.emit(p.at.x, 0.5, p.at.z, ['#3c4256', '#8d93a8'], 14, { spread: 0.5, speed: 0.6, up: 0.9, g: 0.6, r: 0.09, life: 0.7, grow: 0.8 }); this.tokens.delete(id); }
    const vis = t.cells.filter((c) => this.tiles.has(c.id)).map(spot); this.box = { x0: Math.min(...vis.map((v) => v.x)), x1: Math.max(...vis.map((v) => v.x)), z0: Math.min(...vis.map((v) => v.z)), z1: Math.max(...vis.map((v) => v.z)) }; this.settle();
  }
  /** 獣の背に乗る、または降りる */
  private saddle(p: Piece, leader: string, fig: string) {
    p.root.remove(p.man); const man = new THREE.Group(); p.mount = fig; p.who = leader;
    if (fig) { const beast = figure(fig, '#5a5470', { plinth: '#d9a94a' }); beast.scale.setScalar(1.06); const [y, z] = SEAT[fig.slice(4)] ?? [0.8, -0.1]; const rider = figure(leader, '#3f6ea3', { ride: true }); rider.scale.setScalar(0.84); rider.position.set(0, y * 1.06 - 0.74, z * 1.06); man.add(beast, rider); } else man.add(figure(leader, '#3f6ea3', { plinth: '#d9a94a' }));
    man.scale.setScalar(MAN); man.position.y = 0.09 * MAN; p.man = man; p.root.add(man); this.puffs.emit(p.root.position.x, p.root.position.y + 0.4, p.root.position.z, ['#e8dcc4', '#c9a45c'], 16, { spread: 0.5, speed: 0.8, up: 0.9, g: 1.2, r: 0.07, life: 0.6 });
  }
  private addToken(k: Token) { const f = FOES[k.foes[0]!]!; const man = figure(f.fig, '#5a5470', { plinth: k.boss ? '#c8402f' : '#7d879c' }); man.scale.setScalar(MAN * Math.min(1.25, f.size)); man.position.y = 0.08; const root = new THREE.Group(); root.add(man); const el = document.createElement('div'); el.className = `token ${k.boss ? 'boss' : k.elite ? 'elite' : ''}`; el.textContent = k.boss ? '主' : k.elite ? '猛' : `${k.foes.length}`; this.ui.append(el); const p: Piece = { root, man, path: null, at: this.stand(k.at, true), face: 0, el }; root.position.copy(p.at); this.scene.add(root); this.tokens.set(k.id, p); }
  /** マスの上で立つ所。敵と同じマスなら手前と奥に分かれる */
  private stand(id: number, foe: boolean, mate = false) { const c = this.trip!.cells[id]!; const p = spot(c); const band = this.trip!.band; if (!foe && band && band.at === this.trip!.at) return new THREE.Vector3(p.x + (mate ? 0.38 : -0.32), yOf(c), p.z + (mate ? 0.02 : 0.26)); const both = !foe ? (this.trip!.meet !== null && !mate) || (!!c.beast && !c.done) || !!workAt(this.trip!, id) : this.trip!.at === id || band?.at === id; return new THREE.Vector3(p.x + (both ? (foe ? 0.4 : -0.4) : 0), yOf(c), p.z + (both ? (foe ? 0.02 : 0.26) : 0.16)); }
  private settle() { if (this.hero && !this.hero.path) this.hero.at = this.stand(this.trip!.at, false); if (this.mate && !this.mate.path && this.trip!.band) this.mate.at = this.stand(this.trip!.band.at, false, true); for (const k of this.trip!.tokens) { const p = this.tokens.get(k.id); if (p && !p.path) p.at = this.stand(k.at, true); } }
  /** 石や矢が、弧をえがいて飛ぶ */
  async fling(id: number, arrow = false) { const c = this.trip?.cells[id]; if (!c || !this.hero) return; const p = spot(c); const m = new THREE.Mesh(arrow ? new THREE.CylinderGeometry(0.018, 0.018, 0.5) : new THREE.IcosahedronGeometry(0.1), new THREE.MeshStandardMaterial({ color: arrow ? '#c9a45c' : '#9aa0ac', roughness: 0.9 })); m.castShadow = true; this.scene.add(m); this.shot = { m, a: this.hero.at.clone().add(new THREE.Vector3(0, 0.7, 0)), b: new THREE.Vector3(p.x, yOf(c) + 0.1, p.z), t: 0 }; sfx('shoot'); await this.sleep(620); this.drop(); this.puffs.emit(p.x, yOf(c) + 0.1, p.z, ['#8fd0ff', '#d9d2c4', '#ffffff'], 22, { spread: 0.3, speed: 1.1, up: 1.2, g: 2.4, r: 0.05, life: 0.7 }); }
  /** 魔法。火は弧をえがき、雷は空から落ち、氷は地をはい、風はうずを巻き、石は下からせり上がる */
  async spell(id: number, el: Elem, lands = true) {
    const c = this.trip?.cells[id]; if (!c || !this.hero) return; const p = spot(c); const y = yOf(c); const a = this.hero.at; const col = { fire: ['#ff7a2c', '#ffd36a', '#f2542a'], metal: ['#fff6b0', '#b9d8ff', '#ffffff'], water: ['#cfefff', '#8fd0ff', '#ffffff'], wood: ['#d8f5c8', '#9fdc9a', '#ffffff'], earth: ['#c9a06a', '#8a7660', '#e8cd8f'] }[el]; sfx('magic'); this.puffs.emit(a.x, a.y + 0.6, a.z, col, 16, { spread: 0.3, speed: 0.5, up: 1, g: 0.4, r: 0.05, life: 0.6 }); await this.sleep(260); if (!lands) return;
    if (el === 'fire') { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 1), new THREE.MeshBasicMaterial({ color: '#ffb04a', toneMapped: false })); this.scene.add(m); this.shot = { m, a: a.clone().add(new THREE.Vector3(0, 0.8, 0)), b: new THREE.Vector3(p.x, y + 0.2, p.z), t: 0 }; for (let i = 0; i < 8; i++) { await this.sleep(70); const q = m.position; this.puffs.emit(q.x, q.y, q.z, col, 5, { spread: 0.08, speed: 0.2, up: 0.3, g: 0.2, r: 0.07, life: 0.4 }); } this.drop(); sfx('fire'); for (let i = 0; i < 3; i++) { this.puffs.emit(p.x, y + 0.2, p.z, [...col, '#6a5a50'], 26, { spread: 0.6, speed: 1, up: 2, g: -0.3, r: 0.1, life: 0.9, grow: 0.8 }); await this.sleep(110); } return; }
    if (el === 'metal') { const pts: THREE.Vector3[] = []; for (let i = 0; i <= 9; i++) pts.push(new THREE.Vector3(p.x + (i && i < 9 ? (Math.random() - 0.5) * 0.7 : 0), y + 0.05 + (9 - i) * 0.55, p.z + (i && i < 9 ? (Math.random() - 0.5) * 0.4 : 0))); const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.05), 40, 0.035, 5); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#e8f2ff', toneMapped: false })); const f = new THREE.PointLight('#cfe2ff', 40, 9); f.position.set(p.x, y + 1.4, p.z); sfx('crit'); for (let i = 0; i < 3; i++) { this.scene.add(m, f); this.quake = 0.22; await this.sleep(70); this.scene.remove(m, f); await this.sleep(50); m.rotation.y += 0.01; } g.dispose(); (m.material as THREE.Material).dispose(); f.dispose(); this.puffs.emit(p.x, y + 0.1, p.z, col, 40, { spread: 0.3, speed: 2, up: 1.6, g: 3, r: 0.045, life: 0.6 }); return; }
    const n = 8; sfx(el === 'earth' ? 'march' : el === 'water' ? 'spark' : 'shoot'); for (let i = 1; i <= n; i++) { const k = i / n; const x = a.x + (p.x - a.x) * k; const z = a.z + (p.z - a.z) * k; const sw = el === 'wood' ? 0.45 : 0; this.puffs.emit(x + Math.cos(i * 1.4) * sw, a.y + (y - a.y) * k + (el === 'wood' ? 0.5 : 0.08), z + Math.sin(i * 1.4) * sw, col, 9, { spread: 0.25, speed: 0.5, up: el === 'earth' ? 1.5 : 0.7, g: el === 'wood' ? 0.1 : 1.6, r: 0.07, life: 0.7 }); await this.sleep(45); }
    if (el === 'earth') this.quake = 0.35; this.puffs.emit(p.x, y + 0.15, p.z, col, 40, { spread: 0.7, speed: 1, up: 1.6, g: el === 'wood' ? 0.2 : 2.4, r: 0.08, life: 0.9 }); await this.sleep(200);
  }
  /** ねらいの候補を、少しはねさせて示す */
  point(id: number) { const c = this.trip?.cells[id]; if (c) { const p = spot(c); this.puffs.emit(p.x, yOf(c) + 0.3, p.z, ['#ffffff', '#ffe2a0'], 8, { spread: 0.5, speed: 0.3, up: 0.7, g: 0.3, r: 0.04, life: 0.5 }); } }
  private drop() { const s = this.shot; if (!s) return; this.scene.remove(s.m); s.m.geometry.dispose(); (s.m.material as THREE.Material).dispose(); this.shot = null; }
  setPicks(ids: number[], color = '#ffe2a0') { this.ringMat.color.set(color); this.picks = new Set(ids); this.rings.forEach((r) => this.scene.remove(r)); this.rings = ids.flatMap((id) => { const c = this.trip?.cells[id]; if (!c) return []; const p = spot(c); const m = new THREE.Mesh(this.ringGeo, this.ringMat); m.position.set(p.x, yOf(c) + 0.035, p.z); m.renderOrder = 2; this.scene.add(m); return [m]; }); }

  /* ───── 動き ───── */
  private sleep(ms: number) { return new Promise<void>((r) => setTimeout(r, this.alive ? ms : 0)); }
  private go(p: Piece, to: THREE.Vector3) { p.path = { a: p.at.clone(), b: to, t: 0 }; p.at = to; const d = to.clone().sub(p.path.a); if (d.lengthSq() > 0.05) p.face = Math.atan2(d.x, d.z); }
  async hop(id: number) { if (!this.hero) return; this.pan.set(0, 0); this.wideTo = 0; sfx('step'); this.go(this.hero, this.stand(id, false)); await this.sleep(330); sfx('land'); const p = this.hero.at; this.puffs.emit(p.x, p.y + 0.05, p.z, ['#d9d2c4', '#a59c8e'], 7, { spread: 0.5, speed: 0.5, up: 0.4, g: 1, r: 0.045, life: 0.4 }); }
  async flip(n: number) { if (n) { sfx('flip'); await this.sleep(300); } }
  async march(moves: { id: number; to: number }[]) { let any = false; for (const m of moves) { const p = this.tokens.get(m.id); if (p && this.trip!.cells[m.to]!.seen) { this.go(p, this.stand(m.to, true)); any = true; } } if (any) { sfx('march'); await this.sleep(340); } }
  shake(k = 0.3) { this.quake = k; }
  burst(color: string[], id = this.trip?.at ?? 0) { const c = this.trip?.cells[id]; if (!c) return; const p = spot(c); this.puffs.emit(p.x, 0.5, p.z, color, 26, { spread: 0.5, speed: 1.3, up: 1.8, g: 3, r: 0.06, life: 0.8 }); }
  say(text: string, tone = '') { if (!this.hero) return; const n = document.createElement('div'); n.className = 'pop'; const i = document.createElement('span'); i.className = tone; i.textContent = text; n.append(i); this.ui.append(n); pin(n, this.hero.at.x, this.hero.at.y + 1.3, this.hero.at.z, this.camera, this.w, this.h, 60); setTimeout(() => n.remove(), 1100); }

  /* ───── 指 ───── */
  private down = (e: PointerEvent) => { if (!(e.target as HTMLElement).classList.contains('gl') && e.target !== this.host) return; this.drag = { x: e.clientX, y: e.clientY, px: this.pan.x, py: this.pan.y, moved: false }; };
  private move = (e: PointerEvent) => { const d = this.drag; if (!d) return; const dx = e.clientX - d.x; const dy = e.clientY - d.y; if (!d.moved && Math.hypot(dx, dy) < 9) return; d.moved = true; const k = (2 * this.reach()) / this.w; this.pan.set(d.px - dx * k, d.py - dy * k * 1.25); };
  private up = (e: PointerEvent) => { const d = this.drag; this.drag = null; if (!d || d.moved || !this.trip) return; const r = this.host.getBoundingClientRect(); const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.camera); const hit = new THREE.Vector3(); let best = -1; let near = 0.98; for (const c of this.trip.cells) { if (!this.tiles.has(c.id)) continue; if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -yOf(c)), hit)) continue; const p = spot(c); const q = Math.hypot(hit.x - p.x, hit.z - p.z) - (this.picks.has(c.id) ? 0.25 : 0); if (q < near) { near = q; best = c.id; } } if (best >= 0) this.onTap(best); };
  private cancel = () => { this.drag = null; };

  /* ───── 毎コマ ───── */
  private reach() { const aspect = this.w / Math.max(1, this.h); const fit = Math.max((this.box.x1 - this.box.x0) / 2 + 1.4, ((this.box.z1 - this.box.z0) / 2 + 1.6) * 0.86 * (this.w / Math.max(1, this.h - this.top - this.bottom))); return THREE.MathUtils.lerp(Math.min(5.4, Math.max(3.1, 3.1 * (aspect / 0.5))), Math.max(3.4, fit), ease(this.wide)); }
  resize(w: number, h: number) { this.w = w; this.h = h; this.shift(); }
  frame(dt: number, t: number) {
    this.wide = damp(this.wide, this.wideTo, 6, dt); const he = this.hero; const k = 1 - Math.exp(-5 * dt); const cx = (this.box.x0 + this.box.x1) / 2; const cz = (this.box.z0 + this.box.z1) / 2; const q = ease(this.wide);
    if (he) { const tx = THREE.MathUtils.lerp(he.at.x * 0.8 + cx * 0.2, cx, q) + this.pan.x; const tz = THREE.MathUtils.lerp(he.at.z - 0.5, cz, q) + this.pan.y; this.look.x += (tx - this.look.x) * k; this.look.z += (tz - this.look.z) * k; }
    const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.camera.aspect; const d = this.reach() / tan; const up = THREE.MathUtils.lerp(0.9, 1.08, q); this.quake = Math.max(0, this.quake - dt); const sh = this.quake * 0.3; this.camera.position.set(this.look.x + (Math.random() - 0.5) * sh, Math.sin(up) * d, this.look.z + Math.cos(up) * d); this.camera.lookAt(this.look.x, 0, this.look.z); const f = this.scene.fog as THREE.Fog; f.near = d + 4; f.far = d + 17; this.sun.position.set(this.look.x - 5, 7, this.look.z + 3.6); this.sun.target.position.set(this.look.x, 0, this.look.z); this.sheet.position.x = this.look.x * 0.0;
    for (const e of this.tiles.values()) { if (e.wait > 0) { e.wait -= dt; e.root.scale.setScalar(0.001); continue; } e.show = damp(e.show, 1, 9, dt); e.root.scale.setScalar(Math.max(0.001, e.show)); const was = e.angle; e.angle = damp(e.angle, e.goal, 10, dt); if (Math.abs(e.angle - e.goal) < 0.01) e.angle = e.goal; e.pivot.rotation.x = e.angle; e.pivot.position.y = -THICK / 2 + Math.sin(e.angle) * 0.75; if (e.decor) { const on = e.angle < 0.5; if (on && was >= 0.5) e.pop = 0; e.pop = on ? Math.min(1, e.pop + dt * 3.4) : 0; const u = e.pop - 1; e.decor.visible = e.pop > 0.01; e.decor.scale.set(1, Math.max(0.01, e.pop >= 1 ? 1 : 1 + 2.7 * u * u * u + 1.7 * u * u), 1); } if (e.mark) e.mark.visible = e.angle < 0.3; }
    if (he) this.pose(he, dt, t, 0); if (this.mate) this.pose(this.mate, dt, t, 9);
    if (this.shot) { const s = this.shot; s.t = Math.min(1, s.t + dt / 0.58); s.m.position.lerpVectors(s.a, s.b, s.t); s.m.position.y += Math.sin(Math.PI * s.t) * 1.5; s.m.rotation.z = s.t * 7; } if (this.hum) { const u = (t * 0.8) % 1; this.hum.ring.scale.setScalar(0.35 + u * 0.95); this.humMat.opacity = (1 - u) * 0.95; }
    let i = 1; for (const p of this.tokens.values()) this.pose(p, dt, t, i++); this.ringMat.opacity = 0.5 + Math.sin(t * 4) * 0.3; this.rings.forEach((r) => r.scale.setScalar(1 + Math.sin(t * 4) * 0.012)); this.puffs.step(dt); this.camera.updateMatrixWorld();
    if (this.hum) { const p = this.hum.ring.position; pin(this.hum.el, p.x, p.y + 0.75, p.z, this.camera, this.w, this.h); }
    for (const p of [...this.tokens.values(), ...(this.mate ? [this.mate] : [])]) if (p.el) pin(p.el, p.root.position.x + 0.42, p.root.position.y + 1.34, p.root.position.z, this.camera, this.w, this.h);
  }
  private pose(p: Piece, dt: number, t: number, i: number) { if (p.path) { p.path.t = Math.min(1, p.path.t + dt * 3.2); const u = ease(p.path.t); p.root.position.lerpVectors(p.path.a, p.path.b, u); p.root.position.y += Math.sin(Math.PI * u) * 0.62; if (p.path.t >= 1) p.path = null; } else p.root.position.lerp(p.at, 1 - Math.exp(-9 * dt)); let a = p.face - p.root.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); p.root.rotation.y += a * (1 - Math.exp(-9 * dt)); const s = p.man.scale.x; p.man.scale.y = s * (1 + Math.sin(t * 1.7 + i * 1.3) * 0.012); if (!p.path && this.trip?.meet == null && i === 0) p.face = damp(Math.atan2(Math.sin(p.face), Math.cos(p.face)), 0.35, 2.2, dt); }
  dispose() {
    this.alive = false; const h = this.host; h.removeEventListener('pointerdown', this.down); h.removeEventListener('pointermove', this.move); h.removeEventListener('pointerup', this.up); h.removeEventListener('pointercancel', this.cancel); for (const e of this.tiles.values()) freeGroup(e.root); for (const p of this.tokens.values()) p.el?.remove(); this.mate?.el?.remove(); this.hum?.el.remove(); this.drop(); this.humMat.dispose(); this.ringGeo.dispose(); this.ringMat.dispose(); this.puffs.dispose(); freeSheet(this.sheet); this.sun.dispose();
  }
}

/** タイトル：窓辺の机に置いた大きな器。荒れ地が芽ぶき、花ざかりの国になる。手前に灰狼衆の四人 */
import * as THREE from 'three';
import { figure } from './figures';
import { Daylight } from './light';
import { fit, type View } from './stage';
import { Puffs, freeGroup, solid } from './world';
import { Garden, TABLE, shade, table } from './terrarium';

/** 器の大きさ */
const BIG = 2.05;
const FLOOR = TABLE * BIG;
/** 見下ろす角度 */
const UP = 0.36;
const CAST: readonly (readonly [string, number, number, number, number])[] = [['noa', -0.38, 2.5, 0.16, 0.66], ['garm', -1.32, 2.12, 0.4, 0.66], ['tsubame', 0.42, 2.62, -0.14, 0.62], ['melchi', 1.26, 2.2, -0.36, 0.64]];
/** 育ちきるまでの秒数 */
const GROW = 8;
const FROM: readonly [number, number, number] = [-5, 7.4, 5.2];

export class TitleView implements View {
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(22, 1, 0.1, 90); shadowStep = 2;
  private garden: Garden; private desk: THREE.Mesh; private leaf: THREE.Mesh; private men: THREE.Group[] = []; private bits: THREE.Group; private motes = new Puffs(60); private day: Daylight; private age = 0; private dist = 14; private h = 1;
  constructor() {
    const s = this.scene; this.day = new Daylight(s, FROM, 5.6); const rim = new THREE.DirectionalLight('#ffe2c0', 0.9); rim.position.set(3, 4, -6); s.add(rim);
    this.garden = new Garden([{ terrain: 'plain', x: 0, z: 0, size: BIG, seed: 0.6 }]); this.garden.set(0, 4, false, false, true); s.add(this.garden.group);
    this.desk = table('#bfb5a4', 90, 11, FLOOR); this.leaf = shade(FROM, [[-5.4, -3.6, 0.6], [4.6, 5.4, 3.8]], 1.3); s.add(this.desk, this.leaf);
    this.bits = solid((b) => { const y = FLOOR; ([[-2.35, 1.5, 0.12], [2.3, 1.75, 0.1], [2.55, 1.3, 0.15], [-2.0, 2.75, 0.07]] as const).forEach(([x, z, r], i) => b.add(new THREE.IcosahedronGeometry(r, 1), ['#b9b2a6', '#d6d0c4', '#9d978c', '#e6e1d6'][i]!, { at: [x, y + r * 0.6, z], rot: [i, i * 2, 0], size: [1.25, 0.75, 1] })); });
    s.add(this.bits, this.motes.mesh);
    for (const [id, x, z, r, q] of CAST) { const g = figure(id, '#3f6ea3'); g.position.set(x, FLOOR, z); g.rotation.y = r; g.scale.setScalar(q); this.men.push(g); s.add(g); }
  }
  /** 上は題字、下はボタンに空けて、器と四人をそのあいだに収める */
  resize(w: number, h: number) {
    this.h = h; const e = BIG * 1.04; const pts: [number, number, number][] = [[-e, FLOOR, 0.5], [e, FLOOR, 0.5], [0, BIG * 1.16, 0], [-1.7, FLOOR, 2.3], [1.7, FLOOR, 2.3], [0, FLOOR, 2.95]];
    this.dist = fit(this.camera, w, h, pts, { top: h * (h < 700 ? 0.13 : 0.2), bottom: h < 700 ? 268 : 282, side: 20 }, (d) => this.aim(d, 0)); const f = this.scene.fog as THREE.Fog; f.near = this.dist + 2; f.far = this.dist + 26;
  }
  private aim(d: number, a: number) { const c = Math.cos(UP) * d; this.camera.position.set(Math.sin(a) * c, 0.2 + Math.sin(UP) * d, Math.cos(a) * c); this.camera.lookAt(0, 0.2, 0.5); this.camera.updateMatrixWorld(); }
  frame(dt: number, t: number) {
    this.age += dt; const k = Math.min(1, Math.max(0, (this.age - 0.6) / GROW)); this.garden.set(0, 4 + 96 * k, false, false, true); const night = this.day.set(0.12);
    this.aim(this.dist, Math.sin(t * 0.11) * 0.16);
    this.garden.frame(dt, t, night, (this.h / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)))) * Math.min(2, window.devicePixelRatio || 1)); this.leaf.rotation.set(Math.sin(t * 0.5) * 0.02, Math.sin(t * 0.21) * 0.03, 0);
    this.men.forEach((m, i) => { const s = m.scale.x; m.scale.y = s * (1 + Math.sin(t * 1.5 + i * 1.4) * 0.007); });
    if (Math.random() < dt * (k < 1 ? 14 : 4)) this.motes.emit((Math.random() - 0.5) * 3, 0.3 + Math.random() * 1.2, (Math.random() - 0.5) * 2.4, ['#ffffff', '#fff0c0', '#e2efb0'], 1, { speed: 0.05, up: 0.16, g: 0, r: 0.018, life: 4 }); this.motes.step(dt);
  }
  dispose() { this.garden.dispose(); freeGroup(this.bits); for (const m of [this.desk, this.leaf]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } this.motes.dispose(); this.scene.traverse((o) => { if (o instanceof THREE.DirectionalLight) o.dispose(); }); }
}

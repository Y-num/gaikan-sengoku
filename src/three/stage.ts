/** 3Dの舞台。描画装置は1つだけ作り、画面ごとに見せる場面を差し替える */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { makeRenderer } from './light';

export interface View { scene: THREE.Scene; camera: THREE.PerspectiveCamera; resize(w: number, h: number): void; frame(dt: number, t: number): void; dispose(): void; /** 影を何コマに1回描き直すか */ shadowStep?: number }

class Stage {
  private r: THREE.WebGLRenderer | null = null; private env: THREE.Texture | null = null; private failed = false;
  private view: View | null = null; private host: HTMLElement | null = null; private raf = 0; private last = 0; private slow = 0; private ratio = 2; private size = [0, 0]; private count = 0;
  private ensure() {
    if (this.r || this.failed) return;
    try { this.r = makeRenderer(false); const c = this.r.domElement; c.className = 'gl'; c.setAttribute('aria-hidden', 'true'); const p = new THREE.PMREMGenerator(this.r); this.env = p.fromScene(new RoomEnvironment(), 0.04).texture; p.dispose(); this.ratio = Math.min(2, window.devicePixelRatio || 1); }
    catch { this.failed = true; } // 使えないことは題字の画面で伝える
  }
  show(host: HTMLElement, view: View) {
    this.ensure(); this.view = view; this.host = host; this.size = [0, 0]; this.count = 0; if (this.r) { host.prepend(this.r.domElement); view.scene.environment = this.env; }
    cancelAnimationFrame(this.raf); this.last = 0; this.raf = requestAnimationFrame(this.loop);
  }
  hide(view: View) { if (this.view === view) { cancelAnimationFrame(this.raf); this.view = null; this.host = null; this.r?.domElement.remove(); } view.dispose(); }
  private loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop); const v = this.view; const h = this.host; if (!v || !h) return;
    const w = h.clientWidth; const hh = h.clientHeight; if (!w || !hh) return;
    if (w !== this.size[0] || hh !== this.size[1]) { this.size = [w, hh]; if (this.r) { this.r.setPixelRatio(this.ratio); this.r.setSize(w, hh); } v.camera.aspect = w / hh; v.resize(w, hh); v.camera.updateProjectionMatrix(); }
    const raw = this.last ? now - this.last : 16; this.last = now; const dt = Math.min(0.05, raw / 1000);
    // 重い端末では解像度を下げて動きを守る
    if (raw < 250) this.slow = raw > 30 ? this.slow + 1 : Math.max(0, this.slow - 0.5); if (this.slow > 50 && this.ratio > 1) { this.ratio = Math.max(1, this.ratio - 0.4); this.slow = 0; this.size = [0, 0]; }
    v.frame(dt, now / 1000); if (!this.r) return; const n = (v.shadowStep ?? 1) + (this.ratio < 1.7 ? 1 : 0); this.r.shadowMap.autoUpdate = false; if (this.count++ % n === 0) this.r.shadowMap.needsUpdate = true; this.r.render(v.scene, v.camera);
  };
  get broken() { return this.failed; }
  info() { return this.r ? { ...this.r.info.render, geometries: this.r.info.memory.geometries, textures: this.r.info.memory.textures, ratio: this.ratio } : null; }
}
export const stage = new Stage();
const tmp = new THREE.Vector3();
/** 立体の位置を画面の位置に直し、札を動かす */
export function pin(el: HTMLElement, x: number, y: number, z: number, cam: THREE.Camera, w: number, h: number, pad = 0) { tmp.set(x, y, z).project(cam); let px = (tmp.x * 0.5 + 0.5) * w; if (pad) px = Math.max(pad, Math.min(w - pad, px)); el.style.transform = `translate(${px.toFixed(1)}px,${((-tmp.y * 0.5 + 0.5) * h).toFixed(1)}px) translate(-50%,-50%)`; }
/** 渡した点がすべて収まる、いちばん近い距離を探す。inset は上下左右に重なる部品の高さ(px)。place は距離からカメラを置く */
export function fit(cam: THREE.PerspectiveCamera, w: number, h: number, pts: readonly (readonly [number, number, number])[], inset: { top: number; bottom: number; side: number }, place: (d: number) => void): number {
  const room = Math.max(60, h - inset.top - inset.bottom); const half = Math.max(40, w / 2 - inset.side); let lo = 4; let hi = 60; let mid = 0;
  cam.clearViewOffset(); cam.aspect = w / h; cam.updateProjectionMatrix();
  const ok = (d: number) => { place(d); cam.updateMatrixWorld(); let a = Infinity; let b = -Infinity; let x = 0; for (const p of pts) { tmp.set(...p).project(cam); const y = (-tmp.y * 0.5 + 0.5) * h; a = Math.min(a, y); b = Math.max(b, y); x = Math.max(x, Math.abs(tmp.x) * w / 2); } mid = (a + b) / 2; return b - a <= room && x <= half; };
  for (let i = 0; i < 22; i++) { const d = (lo + hi) / 2; if (ok(d)) hi = d; else lo = d; }
  ok(hi); cam.setViewOffset(w, h, 0, mid - (inset.top + room / 2), w, h); return hi;
}
export const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));

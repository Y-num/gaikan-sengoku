/** 会話や一覧に出す肖像。同じ駒を小さな撮影台で撮り、絵として取っておく */
import * as THREE from 'three';
import { factionInfo } from '../core/state';
import { figure } from './figures';
import { ambient, keyLight, makeRenderer } from './light';
import { Garden } from './terrarium';
import type { Terrain } from '../data/bases';

export type Shot = 'face' | 'body';
const SIZE: Record<Shot, readonly [number, number]> = { face: [240, 240], body: [600, 760] };
const cache = new Map<string, HTMLCanvasElement>();
let studio: { r: THREE.WebGLRenderer; s: THREE.Scene; c: THREE.PerspectiveCamera } | null | undefined;
function setup() {
  if (studio !== undefined) return studio;
  try {
    const r = makeRenderer(true); r.setPixelRatio(1); const s = new THREE.Scene(); ambient(r, s, 0.36); s.add(new THREE.HemisphereLight('#eef4f8', '#a08f88', 1.0)); const k = keyLight('#fff0dc', 2.3, [2.6, 4.4, 4.6], 2.2, 1024); k.target.position.set(0, 0.9, 0); const rim = new THREE.DirectionalLight('#c4d8ff', 1.8); rim.position.set(-3.5, 3, -3.5); s.add(k, k.target, rim);
    studio = { r, s, c: new THREE.PerspectiveCamera(18, 1, 0.1, 40) };
  } catch { studio = null; }
  return studio;
}
/** 駒の色。武将は自分の色、一般兵は勢力の色 */
export const tint = (key: string) => (key.startsWith('mob:') ? factionInfo(null, key.split(':')[1]!).color : factionInfo(null, 'wolf').color);
export function portrait(key: string, shot: Shot): HTMLCanvasElement {
  const id = `${shot}:${key}`; const hit = cache.get(id); if (hit) return hit;
  const [w, h] = SIZE[shot]; const out = document.createElement('canvas'); out.width = w; out.height = h; const st = setup();
  if (st) {
    const f = figure(key, tint(key)); f.rotation.y = 0.28; st.s.add(f); st.c.aspect = w / h;
    if (shot === 'face') { st.c.position.set(0, 1.5, 4.5); st.c.lookAt(0, 1.38, 0); st.c.zoom = 1.42; } else { st.c.position.set(0, 1.45, 7.1); st.c.lookAt(0, 0.98, 0); st.c.zoom = 1; }
    st.c.updateProjectionMatrix(); st.r.setSize(w, h, false); st.r.render(st.s, st.c); out.getContext('2d')!.drawImage(st.r.domElement, 0, 0); st.s.remove(f);
  }
  cache.set(id, out); return out;
}
/** 国の入った器の写真。あそびかたと、結末で育てた国を並べるときに使う */
export function vessel(terrain: Terrain, growth: number, thorn = false): HTMLCanvasElement {
  const id = `jar:${terrain}:${growth}:${thorn}`; const hit = cache.get(id); if (hit) return hit;
  const [w, h] = [300, 300]; const out = document.createElement('canvas'); out.width = w; out.height = h; const st = setup();
  if (st) {
    const g = new Garden([{ terrain, x: 0, z: 0, size: 1, seed: 0.6 }]); g.set(0, growth, thorn, false, true); g.frame(0, 0, 0, 100); st.s.add(g.group); st.c.aspect = 1; st.c.zoom = 1;
    st.c.position.set(0, 3.5, 6.9); st.c.lookAt(0, 0.16, 0); st.c.updateProjectionMatrix(); st.r.setSize(w, h, false); st.r.render(st.s, st.c); out.getContext('2d')!.drawImage(st.r.domElement, 0, 0); st.s.remove(g.group); g.dispose();
  }
  cache.set(id, out); return out;
}

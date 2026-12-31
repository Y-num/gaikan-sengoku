/** 会話や一覧に出す肖像。同じ駒を小さな撮影台で撮り、絵として取っておく */
import * as THREE from 'three';
import { figure } from './figures';
import { figOf } from '../saga/people';
import { ambient, keyLight, makeRenderer } from './light';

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
export function portrait(who: string, shot: Shot): HTMLCanvasElement {
  const key = figOf(who);
  const id = `${shot}:${key}`; const hit = cache.get(id); if (hit) return hit;
  const [w, h] = SIZE[shot]; const out = document.createElement('canvas'); out.width = w; out.height = h; const st = setup();
  if (st) {
    const f = figure(key, '#5a5470'); f.rotation.y = 0.28; st.s.add(f); st.c.aspect = w / h;
    const mon = key.startsWith('mon:'); if (shot === 'face') { const y = mon ? 0.75 : 1.38; st.c.position.set(0, y + 0.3, 4.5); st.c.lookAt(0, y, 0); st.c.zoom = mon ? 0.82 : 1.42; } else {
      // 背の高い帽子や冠も切れないように、高さに合わせて引く
      const box = new THREE.Box3().setFromObject(f); const top = box.max.y; const wide = mon ? (Math.max(box.max.x, -box.min.x) * 1.05) / (w / h) : 0; const mid = Math.max(0.98, top / 2); const d = Math.max(7.1, Math.max((top / 2) * 1.05, wide) / Math.tan((9 * Math.PI) / 180) + 0.5); st.c.position.set(0, mid + 0.47, d); st.c.lookAt(0, mid, 0); st.c.zoom = 1;
    }
    st.c.updateProjectionMatrix(); st.r.setSize(w, h, false); st.r.render(st.s, st.c); out.getContext('2d')!.drawImage(st.r.domElement, 0, 0); st.s.remove(f);
  }
  cache.set(id, out); const o = [...cache.keys()].filter((k) => k.includes(':look:')); if (o.length > 40) cache.delete(o[0]!); return out;
}

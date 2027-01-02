/** 3Dの型を、手描きのドット絵と同じ粗さの1枚に焼く。色数をしぼり、暗い輪郭をつけて、人物の絵と並べても浮かないようにする */
import * as THREE from 'three';
import type { Warp } from './gait';
import { makeRenderer, skyMap } from './light';

export interface Baked { cvs: HTMLCanvasElement; w: number; h: number; /** 足元の中心のx、下の余白 */ cx: number; foot: number; /** 1の長さが何ドットか */ unit: number; /** 使った色 */ pal: number[][] }
export interface BakeOpt { yaw: number; unit: number; pitch?: number; /** これより前（z）だけを焼く */ front?: number; /** 頭を大きく、脚を短くする */ chibi?: boolean; /** 点のずらし方 */ warp?: Warp; /** 前のコマと同じ色を使う */ pal?: number[][] }
const FINE = 4; let room: { r: THREE.WebGLRenderer; s: THREE.Scene; c: THREE.OrthographicCamera } | null | undefined;
function studio() {
  if (room !== undefined) return room;
  try {
    const r = makeRenderer(true); r.setPixelRatio(1); r.toneMappingExposure = 1.18; r.shadowMap.enabled = false; const s = new THREE.Scene(); s.environment = skyMap(r); s.environmentIntensity = 0.7; s.add(new THREE.HemisphereLight('#e6ecf6', '#6a5a50', 0.8));
    const key = new THREE.DirectionalLight('#fff0d8', 3.4); key.position.set(-3, 5, 4.5); const rim = new THREE.DirectionalLight('#cfdcff', 1.6); rim.position.set(4, 3, -3); s.add(key, rim); room = { r, s, c: new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60) };
  } catch { room = null; }
  return room;
}
const NECK = 1.42; const LEG = 0.76; const BIG = 1.62;
/** 点を動かし、chibi なら手描きの絵の頭身に合わせる。頭か得物かは、動かす前の場所で見分ける（動きで形が変わらないように） */
function bend(g: THREE.BufferGeometry, warp?: Warp, chibi?: boolean): THREE.BufferGeometry {
  const o = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) o.setAttribute(k, k === 'position' ? a.clone() : a); o.setIndex(g.index); const p = o.attributes.position as THREE.BufferAttribute; const q: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i); const y = p.getY(i); const z = p.getZ(i); q[0] = x; q[1] = y; q[2] = z; warp?.(q); if (!chibi) { p.setXYZ(i, q[0], q[1], q[2]); continue; }
    const head = y > NECK && Math.hypot(x, z) < 0.42 && !(x > 0.28 && z > 0.1); if (head) p.setXYZ(i, x * BIG + (q[0] - x) * 1.08, NECK * LEG + (y - NECK) * BIG + q[1] - y, z * BIG + (q[2] - z) * 1.08); else p.setXYZ(i, q[0] * 1.08, q[1] > NECK ? q[1] - NECK * (1 - LEG) : q[1] * LEG, q[2] * 1.08);
  }
  p.needsUpdate = true; return o;
}
/** 色数をしぼる。近い色の箱を分けていき、それぞれの平均に寄せる */
function reduce(px: number[][], n: number): number[][] {
  const boxes = [px.slice()]; while (boxes.length < n) { let bi = -1; let ax = 0; let best = 0; boxes.forEach((b, i) => { if (b.length < 2) return; for (let a = 0; a < 3; a++) { let lo = 255; let hi = 0; for (const c of b) { lo = Math.min(lo, c[a]!); hi = Math.max(hi, c[a]!); } const v = (hi - lo) * Math.sqrt(b.length); if (v > best) { best = v; bi = i; ax = a; } } }); if (bi < 0) break; const b = boxes[bi]!.sort((p, q) => p[ax]! - q[ax]!); const m = b.length >> 1; boxes.splice(bi, 1, b.slice(0, m), b.slice(m)); }
  return boxes.map((b) => [0, 1, 2].map((a) => b.reduce((s, c) => s + c[a]!, 0) / b.length));
}
export function bake(man: THREE.Group, o: BakeOpt): Baked | null {
  const st = studio(); if (!st) return null; const temp: THREE.BufferGeometry[] = []; const root = new THREE.Group(); root.add(man); root.rotation.y = o.yaw; const was: [THREE.Mesh, THREE.BufferGeometry][] = []; if (o.chibi || o.warp) man.traverse((q) => { const m = q as THREE.Mesh; if (m.isMesh) { was.push([m, m.geometry]); m.geometry = bend(m.geometry, o.warp, o.chibi); temp.push(m.geometry); } });
  root.updateMatrixWorld(true); const pitch = o.pitch ?? 0.2; const c = st.c; c.position.set(0, Math.sin(pitch) * 20, Math.cos(pitch) * 20); c.lookAt(0, 0, 0); c.updateMatrixWorld(); const inv = c.matrixWorldInverse.copy(c.matrixWorld).invert();
  let x0 = Infinity; let x1 = -Infinity; let y0 = Infinity; let y1 = -Infinity; const v = new THREE.Vector3(); root.traverse((q) => { const m = q as THREE.Mesh; if (!m.isMesh) return; const p = m.geometry.attributes.position!; const k = Math.max(1, Math.floor(p.count / 9000)); for (let i = 0; i < p.count; i += k) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).applyMatrix4(inv); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); } });
  const u = o.unit; const pad = 3; const left = Math.ceil(-x0 * u) + pad; const right = Math.ceil(x1 * u) + pad; const low = Math.ceil(Math.max(0, -y0) * u) + pad; const high = Math.ceil(y1 * u) + pad; const w = left + right; const h = low + high;
  c.left = -left / u; c.right = right / u; c.bottom = -low / u; c.top = high / u; c.updateProjectionMatrix(); st.r.clippingPlanes = o.front === undefined ? [] : [new THREE.Plane(new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), o.yaw), -o.front)];
  st.r.setSize(w * FINE, h * FINE, false); st.s.add(root); st.r.render(st.s, c); st.s.remove(root); st.r.clippingPlanes = []; was.forEach(([m, g]) => { m.geometry = g; }); temp.forEach((g) => g.dispose());
  const big = document.createElement('canvas'); big.width = w * FINE; big.height = h * FINE; const bg = big.getContext('2d', { willReadFrequently: true })!; bg.drawImage(st.r.domElement, 0, 0); const src = bg.getImageData(0, 0, big.width, big.height).data;
  const cvs = document.createElement('canvas'); cvs.width = w; cvs.height = h; const g = cvs.getContext('2d')!; const img = g.createImageData(w, h); const d = img.data; const on: number[] = []; const col: number[][] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let r = 0; let gg = 0; let b = 0; let a = 0; for (let j = 0; j < FINE; j++) for (let i = 0; i < FINE; i++) { const k = ((y * FINE + j) * w * FINE + x * FINE + i) * 4; const q = src[k + 3]! / 255; r += src[k]! * q; gg += src[k + 1]! * q; b += src[k + 2]! * q; a += q; } if (a < FINE * FINE * 0.27) continue; r /= a; gg /= a; b /= a; const l = r * 0.3 + gg * 0.59 + b * 0.11; const n = l / 255; const up = 255 * (n * 0.62 + n * n * (3 - 2 * n) * 0.38); const f = (q: number) => Math.max(0, Math.min(255, up + (q - l) * (up / Math.max(8, l)) * 1.3)); on.push(y * w + x); col.push([f(r), f(gg), f(b)]); }
  const pal = o.pal ?? reduce(col, 26); const mask = new Uint8Array(w * h); on.forEach((at, i) => { const q = col[i]!; let best = pal[0]!; let m = Infinity; for (const p of pal) { const e = (p[0]! - q[0]!) ** 2 * 0.5 + (p[1]! - q[1]!) ** 2 + (p[2]! - q[2]!) ** 2 * 0.4; if (e < m) { m = e; best = p; } } mask[at] = 1; d[at * 4] = best[0]!; d[at * 4 + 1] = best[1]!; d[at * 4 + 2] = best[2]!; d[at * 4 + 3] = 255; });
  if (o.front === undefined) for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const at = y * w + x; if (mask[at]) continue; const n = [at - 1, at + 1, at - w, at + w].find((q) => mask[q]); if (n === undefined) continue; d[at * 4] = d[n * 4]! * 0.2 + 8; d[at * 4 + 1] = d[n * 4 + 1]! * 0.2 + 7; d[at * 4 + 2] = d[n * 4 + 2]! * 0.2 + 12; d[at * 4 + 3] = 255; }
  g.putImageData(img, 0, 0); return { cvs, w, h, cx: left, foot: low, unit: u, pal };
}

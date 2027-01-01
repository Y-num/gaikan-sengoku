/** 戦場のジオラマ。木の台座に載った、ひとかたまりの土地。切り口には地層が見え、奥には建物と木々が並ぶ */
import * as THREE from 'three';
import { Builder, mixColor, rnd, toGroup, wave } from './kit';
import { scatter, turf } from './tiles';
import { LAND, SITES, freeGroup } from './world';
import type { Terrain } from '../saga/places';

/** 土地の形。角のまるい四角 */
const W = 2.66; const D = 3.3; const MID = -0.42; const DEEP = 0.5; const SEG = 112;
const rim = (a: number, k = 1): [number, number] => { const c = Math.cos(a); const s = Math.sin(a); const p = 2 / 5; return [Math.sign(c) * Math.abs(c) ** p * W * k, Math.sign(s) * Math.abs(s) ** p * D * k + MID]; };
const ease = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
/** 地面の高さ。駒の立つ所は平らで、奥へ行くほど丘になる */
export const rise = (x: number, z: number, seed: number) => { const back = ease((-2.15 - z) / 1.1); const side = ease((Math.abs(x) - 2.05) / 0.6) * 0.5; const n = wave(x * 1.1 + seed, z * 1.1 + 4) - 0.5; return back * (0.3 + n * 0.34) + side * n * 0.3; };
function land(t: Terrain, seed: number) {
  const l = LAND[t]; const rows = 44; const pos: number[] = []; const col: number[] = []; const idx: number[] = []; const a = new THREE.Color(l.a); const b = new THREE.Color(l.b); const d = new THREE.Color(l.soil); const c = new THREE.Color();
  for (let j = 0; j <= rows; j++) for (let i = 0; i < SEG; i++) { const k = (j / rows) ** 0.85; const [x, z0] = rim((i / SEG) * Math.PI * 2, k); const z = z0; const f = wave(x * 3.1 + seed * 3.7, z * 3.1 + seed) * 0.62 + wave(x * 8 + seed, z * 8 + 5) * 0.38 - 0.5; pos.push(x, rise(x, z, seed) + f * l.rough * 1.5 - (k > 0.97 ? 0.03 : 0), z); const m = wave(x * 1.5 + seed * 2.3, z * 1.5 + 9); const s = wave(x * 2.6 + seed * 1.9, z * 2.6 + 3); const path = Math.max(0, 1 - Math.abs(x - Math.sin(z * 0.8 + seed) * 0.35) / 0.75) * 0.55; c.copy(a).lerp(b, Math.min(1, Math.max(0, m * 1.7 - 0.35))).lerp(d, Math.min(0.85, Math.max(path, (s - 0.58) * 4))); c.multiplyScalar((0.88 + f * 0.4) * (k > 0.97 ? 0.7 : 1)); col.push(c.r, c.g, c.b); }
  for (let j = 0; j < rows; j++) for (let i = 0; i < SEG; i++) { const p = j * SEG + i; const q = j * SEG + ((i + 1) % SEG); idx.push(p, q, p + SEG, q, q + SEG, p + SEG); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** 切り口。表土の下に、うねる岩の層が重なる */
function cut(t: Terrain, seed: number) {
  const l = LAND[t]; const rows = 15; const pos: number[] = []; const col: number[] = []; const idx: number[] = []; const top = new THREE.Color(l.soil).multiplyScalar(0.6); const r1 = new THREE.Color(l.rock); const r2 = new THREE.Color(mixColor(l.rock, l.soil, 0.6)); const pale = new THREE.Color(mixColor(l.rock, '#e8dcc0', 0.35)); const c = new THREE.Color();
  for (let j = 0; j <= rows; j++) for (let i = 0; i < SEG; i++) { const u = j / rows; const k = rnd(i + seed, j * 3.1); const [x, z] = rim((i / SEG) * Math.PI * 2, j ? 1.004 + (k - 0.5) * 0.012 - (j % 4 === 3 ? 0.007 : 0) : 1); const y0 = rise(x, z, seed) - 0.03; pos.push(x, y0 + (-DEEP - y0) * u, z); const band = u * 6 + wave(i * 0.09 + seed, 2) * 1.6; const b = Math.floor(band) % 4; c.copy(u < 0.2 ? top : b === 1 ? r2 : b === 3 ? pale : r1).multiplyScalar(0.76 + k * 0.34); col.push(c.r, c.g, c.b); }
  for (let j = 0; j < rows; j++) for (let i = 0; i < SEG; i++) { const p = j * SEG + i; const q = j * SEG + ((i + 1) % SEG); idx.push(p, q, p + SEG, q, q + SEG, p + SEG); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const shape = (k: number) => { const s = new THREE.Shape(); for (let i = 0; i <= SEG; i++) { const [x, z] = rim((i / SEG) * Math.PI * 2, 1); const X = x + Math.sign(x) * Math.min(1, Math.abs(x)) * k; const Z = z - MID; const y = Z + Math.sign(Z) * Math.min(1, Math.abs(Z)) * k; if (i) s.lineTo(X, y); else s.moveTo(X, y); } return s; };
const board = (k: number, h: number, bevel: number) => new THREE.ExtrudeGeometry(shape(k), { depth: h, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 1 }).rotateX(Math.PI / 2);
/** 台座の下の面の高さ */
export const FLOOR = -DEEP - 0.36;
function label(text: string): THREE.Mesh {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d')!; const g = x.createLinearGradient(0, 0, 512, 96); g.addColorStop(0, '#8c6a30'); g.addColorStop(0.45, '#d8b56a'); g.addColorStop(1, '#7c5c28'); x.fillStyle = g; x.fillRect(0, 0, 512, 96); x.strokeStyle = '#4a3517'; x.lineWidth = 4; x.strokeRect(8, 8, 496, 80); x.fillStyle = '#2b1e0c'; x.font = '700 60px "Hiragino Mincho ProN", "Noto Serif JP", serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 51, 450);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.33), new THREE.MeshStandardMaterial({ map: t, metalness: 0.55, roughness: 0.38 })); m.position.set(0, -DEEP - 0.17, MID + D + 0.235); return m;
}
/** 画面に収める点。城の先から、台座の手前のふちまで */
export const FRAME: [number, number, number][] = [[0, 1.75, -2.95], [-W - 0.2, 0, MID - D * 0.7], [W + 0.2, 0, MID - D * 0.7], [-W - 0.14, FLOOR, MID + D * 0.7], [W + 0.14, FLOOR, MID + D * 0.7], [0, FLOOR + 0.1, MID + D + 0.24]];
export interface Miniature { groups: THREE.Group[]; dispose: () => void }
export function miniature(t: Terrain, name: string, seed: number): Miniature {
  const b = new Builder(0); b.add(land(t, seed), '', {}, LAND[t].top); b.add(cut(t, seed), '', {}, 'stone');
  b.add(board(0.06, 0.05, 0.03), '#2a1a10', { at: [0, -DEEP + 0.03, MID] }, 'wood'); b.add(board(0.12, 0.2, 0.045), '#4b2f1c', { at: [0, -DEEP - 0.05, MID] }, 'wood'); b.add(board(0.085, 0.012, 0.012), '#b08a45', { at: [0, -DEEP - 0.012, MID] }, 'metal');
  // 草と小石。駒の足もとにも短く生やす
  const g = new Builder(0.08); const at = (x: number, z: number, zoom = 1) => { g.origin = [x, rise(x, z, seed), z]; g.zoom = zoom; };
  for (let j = 0; j < 5; j++) for (let i = -1; i <= 1; i++) { const x = i * 1.55 + (j % 2 ? 0.3 : -0.3); at(Math.max(-1.7, Math.min(1.7, x)), 1.95 - j * 1.1); turf(g, t, seed + j * 7 + i * 3, 0.52); }
  for (const [i, x, z, k] of [[0, -1.78, -2.6, 1.5], [1, 1.8, -2.55, 1.5], [2, -1.5, -3.2, 1.6], [3, 1.55, -3.2, 1.6], [4, -0.75, -3.25, 1.2], [5, 0.8, -3.25, 1.2]] as const) { at(x, z, k * 0.72); scatter(g, t, seed + 11 + i * 5, 4); }
  for (const [i, x, z] of [[0, -2.2, -0.35], [1, 2.22, -0.2], [2, -2.2, 0.55], [3, 2.2, 0.75]] as const) { at(x, z, 0.62); scatter(g, t, seed + 31 + i * 3, 4); }
  const s = new Builder(0.1); s.origin = [0, rise(0, -2.95, seed) - 0.02, -2.95]; s.zoom = 1.45; SITES[t](s);
  const groups = [toGroup(b.merged()), toGroup(g.merged()), toGroup(s.merged())]; const plate = label(name); groups[0]!.add(plate);
  return { groups, dispose: () => { const m = plate.material as THREE.MeshStandardMaterial; m.map?.dispose(); m.dispose(); groups.forEach(freeGroup); } };
}

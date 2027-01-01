/** 粘土のように、丸みをなじませて形を作る。体や獣、岩に使う。距離の場を組み、表面を網に起こす */
import * as THREE from 'three';
import type { V3 } from './kit';

type Sd = (x: number, y: number, z: number) => number;
interface Op { a: V3; b: V3; sd: Sd; c: THREE.Color; k: number; cut: boolean }
interface Opt { /** なじませる幅 */ k?: number; rot?: V3; /** くり抜く */ cut?: boolean }
const hash = (x: number, y: number, z: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
/** なめらかな立体のゆらぎ(0〜1) */
export function cloud(x: number, y: number, z: number) { const a = Math.floor(x); const b = Math.floor(y); const c = Math.floor(z); const f = (t: number) => t * t * (3 - 2 * t); const u = f(x - a); const v = f(y - b); const w = f(z - c); const l = (p: number, q: number, t: number) => p + (q - p) * t; return l(l(l(hash(a, b, c), hash(a + 1, b, c), u), l(hash(a, b + 1, c), hash(a + 1, b + 1, c), u), v), l(l(hash(a, b, c + 1), hash(a + 1, b, c + 1), u), l(hash(a, b + 1, c + 1), hash(a + 1, b + 1, c + 1), u), v), w); }

/** 網の粗さ。盤の上の小さなコマは粗く、大写しの肖像は細かく作る */
export const GRAIN = { k: 1, /** 角を丸めず、箱を軽くする */ sharp: false };
export class Sculpt {
  private ops: Op[] = []; private paints: { at: V3; r: V3; c: THREE.Color; soft: number }[] = [];
  private cell: number;
  constructor(cell = 0.022) { this.cell = cell * GRAIN.k; }
  private turn(at: V3, rot: V3 | undefined, f: Sd): Sd { if (!rot) return (x, y, z) => f(x - at[0], y - at[1], z - at[2]); const e = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rot[0], rot[1], rot[2], 'YXZ')).invert().elements; return (x, y, z) => { const p = x - at[0]; const q = y - at[1]; const r = z - at[2]; return f(e[0]! * p + e[4]! * q + e[8]! * r, e[1]! * p + e[5]! * q + e[9]! * r, e[2]! * p + e[6]! * q + e[10]! * r); }; }
  ball(at: V3, r: number | V3, c: string, o: Opt = {}) {
    const s: V3 = typeof r === 'number' ? [r, r, r] : r; const m = o.rot ? Math.max(...s) : 0; const e: V3 = o.rot ? [m, m, m] : s; const f: Sd = typeof r === 'number' ? (x, y, z) => Math.sqrt(x * x + y * y + z * z) - r : (x, y, z) => { const a = Math.sqrt((x / s[0]) ** 2 + (y / s[1]) ** 2 + (z / s[2]) ** 2); const b = Math.sqrt((x / s[0] ** 2) ** 2 + (y / s[1] ** 2) ** 2 + (z / s[2] ** 2) ** 2); return b < 1e-6 ? -Math.min(...s) : (a * (a - 1)) / b; };
    this.ops.push({ a: [at[0] - e[0], at[1] - e[1], at[2] - e[2]], b: [at[0] + e[0], at[1] + e[1], at[2] + e[2]], sd: this.turn(at, o.rot, f), c: new THREE.Color(c), k: o.k ?? 0.03, cut: !!o.cut }); return this;
  }
  /** 太さの変わる管。点は [x, y, z, 太さ] */
  limb(pts: readonly (readonly [number, number, number, number])[], c: string, o: Opt & { fine?: number } = {}) {
    const n = o.fine ?? 4; const at = (i: number) => pts[Math.max(0, Math.min(pts.length - 1, i))]!; const q: number[][] = []; for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < n; j++) { const t = j / n; const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; q.push([0, 1, 2, 3].map((d) => 0.5 * (2 * p1[d]! + (p2[d]! - p0[d]!) * t + (2 * p0[d]! - 5 * p1[d]! + 4 * p2[d]! - p3[d]!) * t * t + (3 * p1[d]! - p0[d]! - 3 * p2[d]! + p3[d]!) * t * t * t))); } q.push([...at(pts.length - 1)]);
    const lo = [0, 1, 2].map((d) => Math.min(...q.map((p) => p[d]! - p[3]!))) as unknown as V3; const hi = [0, 1, 2].map((d) => Math.max(...q.map((p) => p[d]! + p[3]!))) as unknown as V3; const s = q.slice(1).map((e, i) => { const p = q[i]!; const d = [e[0]! - p[0]!, e[1]! - p[1]!, e[2]! - p[2]!]; return [p[0]!, p[1]!, p[2]!, p[3]!, d[0]!, d[1]!, d[2]!, e[3]! - p[3]!, Math.max(1e-9, d[0]! ** 2 + d[1]! ** 2 + d[2]! ** 2)]; });
    const sd: Sd = (x, y, z) => { let m = 1e3; for (const g of s) { const a = x - g[0]!; const b = y - g[1]!; const e = z - g[2]!; const h = Math.max(0, Math.min(1, (a * g[4]! + b * g[5]! + e * g[6]!) / g[8]!)); const u = a - g[4]! * h; const v = b - g[5]! * h; const w = e - g[6]! * h; const d = Math.sqrt(u * u + v * v + w * w) - g[3]! - g[7]! * h; if (d < m) m = d; } return m; };
    this.ops.push({ a: lo, b: hi, sd, c: new THREE.Color(c), k: o.k ?? 0.03, cut: !!o.cut }); return this;
  }
  block(at: V3, half: V3, c: string, o: Opt & { round?: number } = {}) { const r = o.round ?? 0.02; const m = o.rot ? Math.hypot(...half) : 0; const e: V3 = o.rot ? [m, m, m] : half; this.ops.push({ a: [at[0] - e[0], at[1] - e[1], at[2] - e[2]], b: [at[0] + e[0], at[1] + e[1], at[2] + e[2]], c: new THREE.Color(c), k: o.k ?? 0.02, cut: !!o.cut, sd: this.turn(at, o.rot, (x, y, z) => { const p = Math.abs(x) - half[0] + r; const q = Math.abs(y) - half[1] + r; const w = Math.abs(z) - half[2] + r; return Math.hypot(Math.max(p, 0), Math.max(q, 0), Math.max(w, 0)) + Math.min(Math.max(p, q, w), 0) - r; }) }); return this; }
  /** できた表面に、色をぼかして置く */
  paint(at: V3, r: number | V3, c: string, soft = 0.6) { this.paints.push({ at, r: typeof r === 'number' ? [r, r, r] : r, c: new THREE.Color(c), soft }); return this; }
  both(f: (s: 1 | -1, g: this) => void) { f(1, this); f(-1, this); return this; }
  /** 網に起こす。rough は表面のうねりの深さ、freq は細かさ */
  geo(o: { rough?: number; freq?: number } = {}): THREE.BufferGeometry {
    const h = this.cell; const pad = h * 2.5; const body = this.ops.filter((p) => !p.cut); const lo = [0, 1, 2].map((d) => Math.min(...body.map((p) => p.a[d]! - p.k)) - pad); const hi = [0, 1, 2].map((d) => Math.max(...body.map((p) => p.b[d]! + p.k)) + pad); const N = [0, 1, 2].map((d) => Math.ceil((hi[d]! - lo[d]!) / h) + 1) as [number, number, number]; const [nx, ny, nz] = N; const sx = nx; const sz = nx * ny; const F = new Float32Array(nx * ny * nz).fill(1e3); const C = new Float32Array(F.length * 3);
    for (const p of this.ops) {
      const m = p.k + h * 2.2; const r = [0, 1, 2].map((d) => [Math.max(0, Math.floor((p.a[d]! - m - lo[d]!) / h)), Math.min(N[d]! - 1, Math.ceil((p.b[d]! + m - lo[d]!) / h))] as const);
      for (let k = r[2]![0]; k <= r[2]![1]; k++) for (let j = r[1]![0]; j <= r[1]![1]; j++) for (let i = r[0]![0]; i <= r[0]![1]; i++) {
        const q = k * sz + j * sx + i; const f = F[q]!; if (p.cut && f > 1e2) continue; const d = p.sd(lo[0]! + i * h, lo[1]! + j * h, lo[2]! + k * h);
        if (p.cut) { const t = Math.max(0, Math.min(1, 0.5 - (0.5 * (f + d)) / p.k)); F[q] = f + (-d - f) * t + p.k * t * (1 - t); if (t > 0) { C[q * 3]! += (p.c.r - C[q * 3]!) * t; C[q * 3 + 1]! += (p.c.g - C[q * 3 + 1]!) * t; C[q * 3 + 2]! += (p.c.b - C[q * 3 + 2]!) * t; } continue; }
        if (f > 1e2) { F[q] = d; C[q * 3] = p.c.r; C[q * 3 + 1] = p.c.g; C[q * 3 + 2] = p.c.b; continue; }
        const t = Math.max(0, Math.min(1, 0.5 + (0.5 * (f - d)) / p.k)); F[q] = f + (d - f) * t - p.k * t * (1 - t); C[q * 3]! += (p.c.r - C[q * 3]!) * t; C[q * 3 + 1]! += (p.c.g - C[q * 3 + 1]!) * t; C[q * 3 + 2]! += (p.c.b - C[q * 3 + 2]!) * t;
      }
    }
    if (o.rough) { const w = o.freq ?? 9; for (let q = 0; q < F.length; q++) if (Math.abs(F[q]!) < h * 3 + o.rough) { const x = (lo[0]! + (q % nx) * h) * w; const y = (lo[1]! + (Math.floor(q / sx) % ny) * h) * w; const z = (lo[2]! + Math.floor(q / sz) * h) * w; F[q]! += (cloud(x, y, z) * 0.65 + cloud(x * 2.3 + 5, y * 2.3, z * 2.3) * 0.35 - 0.5) * 2 * o.rough; } }
    const id = new Int32Array(F.length).fill(-1); const pos: number[] = []; const col: number[] = []; const off = [0, 1, sx, sx + 1, sz, sz + 1, sz + sx, sz + sx + 1]; const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]] as const;
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const q = k * sz + j * sx + i; let mask = 0; for (let e = 0; e < 8; e++) if (F[q + off[e]!]! < 0) mask |= 1 << e; if (!mask || mask === 255) continue; let x = 0; let y = 0; let z = 0; let n = 0;
      for (const [a, b] of E) { if (((mask >> a) & 1) === ((mask >> b) & 1)) continue; const fa = F[q + off[a]!]!; const t = fa / (fa - F[q + off[b]!]!); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
      x /= n; y /= n; z /= n; id[q] = pos.length / 3; pos.push(lo[0]! + (i + x) * h, lo[1]! + (j + y) * h, lo[2]! + (k + z) * h); let r = 0; let g = 0; let b = 0; let w = 0; for (let e = 0; e < 8; e++) { const p = q + off[e]!; if (F[p]! > 1e2) continue; const u = (e & 1 ? x : 1 - x) * (e & 2 ? y : 1 - y) * (e & 4 ? z : 1 - z) + 1e-5; r += C[p * 3]! * u; g += C[p * 3 + 1]! * u; b += C[p * 3 + 2]! * u; w += u; } col.push(r / w, g / w, b / w);
    }
    const idx: number[] = []; const quad = (a: number, b: number, c: number, d: number, flip: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const q = k * sz + j * sx + i; const s = F[q]! < 0; if (s !== F[q + 1]! < 0) quad(id[q - sx - sz]!, id[q - sz]!, id[q]!, id[q - sx]!, !s); if (s !== F[q + sx]! < 0) quad(id[q - 1 - sz]!, id[q - 1]!, id[q]!, id[q - sz]!, !s); if (s !== F[q + sz]! < 0) quad(id[q - 1 - sx]!, id[q - sx]!, id[q]!, id[q - 1]!, !s); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const P = g.attributes.position as THREE.BufferAttribute; const Q = g.attributes.normal as THREE.BufferAttribute; const sh = new Float32Array(P.count);
    // くぼみほど暗くする。法線の先がまた形の中に近ければ、奥まった所
    const look = (x: number, y: number, z: number) => { const i = Math.round((x - lo[0]!) / h); const j = Math.round((y - lo[1]!) / h); const k = Math.round((z - lo[2]!) / h); return i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz ? 1e3 : F[k * sz + j * sx + i]!; };
    for (let i = 0; i < P.count; i++) { const x = P.getX(i); const y = P.getY(i); const z = P.getZ(i); let a = 0; for (const r of [2.5, 5]) { const l = r * h; a += Math.max(0, Math.min(1, look(x + Q.getX(i) * l, y + Q.getY(i) * l, z + Q.getZ(i) * l) / (l * 0.85))); } sh[i] = 0.34 + 0.33 * a; for (const p of this.paints) { const d = Math.sqrt(((x - p.at[0]) / p.r[0]) ** 2 + ((y - p.at[1]) / p.r[1]) ** 2 + ((z - p.at[2]) / p.r[2]) ** 2); const t = Math.max(0, Math.min(1, (1 - d) / Math.max(0.01, p.soft))); if (t) { col[i * 3]! += (p.c.r - col[i * 3]!) * t; col[i * 3 + 1]! += (p.c.g - col[i * 3 + 1]!) * t; col[i * 3 + 2]! += (p.c.b - col[i * 3 + 2]!) * t; } } }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('shade', new THREE.BufferAttribute(sh, 1)); return g;
  }
}

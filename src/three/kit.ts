/** 立体を組み立てる道具。部品に色を塗って足し、質感ごとに1つの形へまとめる */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export type V3 = readonly [number, number, number];
/** 布や石 / 磁器や漆 / 金属 / 光るもの */
export type Finish = 'matte' | 'gloss' | 'metal' | 'glow';
export const FINISH: Record<Finish, THREE.Material> = {
  matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0, side: THREE.DoubleSide }),
  gloss: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.34, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.25, side: THREE.DoubleSide }),
  metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.85, side: THREE.DoubleSide }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
};
export interface Put { at?: V3; rot?: V3; size?: V3 | number }

export const mixColor = (a: string, b: string, k: number) => `#${new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString()}`;

const HSL = { h: 0, s: 0, l: 0 }; const MELLOW = new Map<string, THREE.Color>();
/** どの色も、少し明るく甘くしてから塗る。黒だけは、目や線のために黒のまま残す */
export function mellow(color: string): THREE.Color {
  let c = MELLOW.get(color); if (c) return c; c = new THREE.Color(color); c.getHSL(HSL, THREE.SRGBColorSpace); const k = Math.min(1, Math.max(0, (HSL.l - 0.14) / 0.16));
  c.setHSL(HSL.h, HSL.s < 0.04 ? HSL.s : Math.min(0.95, HSL.s * 1.12 + 0.03), HSL.l + (0.93 - HSL.l) * 0.17 * k, THREE.SRGBColorSpace); MELLOW.set(color, c); return c;
}

/** 育つ部品の印。root=根元、birth=生える育ち具合(0〜1)、isle=島の番号、kind=種類。読むのは terrarium.ts の質感だけ */
export interface Tag { root: V3; birth: number; isle: number; kind: number; sway?: number; extra?: number; alt?: V3 }
export class Builder {
  tag: Tag | null = null;
  /** 組んだものを置く場所と大きさ */
  origin: V3 = [0, 0, 0]; zoom = 1;
  /** 組んだ形を置く前に曲げる。コマの頭身を変えるのに使う */
  warp: ((g: THREE.BufferGeometry) => void) | null = null;
  private parts: Record<Finish, THREE.BufferGeometry[]> = { matte: [], gloss: [], metal: [], glow: [] };
  /** 足元ほど暗くして、接地感を出す高さ */
  constructor(readonly shadeTo = 0) {}
  add(geo: THREE.BufferGeometry, color: string, put: Put = {}, finish: Finish = 'matte', tip?: string) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    const own = color === '' ? (g.attributes.color as THREE.BufferAttribute) : null; // 形そのものに塗ってある色を使う
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const s = put.size ?? 1; const m = new THREE.Matrix4().compose(new THREE.Vector3(...(put.at ?? [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(put.rot ?? [0, 0, 0]), 'YXZ')), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s));
    const p = g.attributes.position as THREE.BufferAttribute; const n = p.count; const col = new Float32Array(n * 3); const a = color ? mellow(color) : new THREE.Color('#ffffff'); const b = tip ? mellow(tip) : a;
    g.computeBoundingBox(); const y0 = g.boundingBox!.min.y; const h = Math.max(1e-6, g.boundingBox!.max.y - y0); const ks = Array.from({ length: tip ? n : 0 }, (_, i) => (p.getY(i) - y0) / h);
    g.applyMatrix4(m); if (m.determinant() < 0) for (let i = 0; i < n; i += 3) for (const at of [g.attributes.position, g.attributes.normal] as THREE.BufferAttribute[]) { const x = at.getX(i); const y = at.getY(i); const z = at.getZ(i); at.setXYZ(i, at.getX(i + 1), at.getY(i + 1), at.getZ(i + 1)); at.setXYZ(i + 1, x, y, z); }
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) { c.copy(a); if (own) c.setRGB(own.getX(i), own.getY(i), own.getZ(i)); if (tip) c.lerp(b, ks[i]!); if (this.shadeTo && finish !== 'glow') c.multiplyScalar(0.62 + 0.38 * Math.min(1, Math.max(0, p.getY(i) / this.shadeTo))); col.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); this.settle(g); this.parts[finish].push(g); return this;
  }
  private settle(g: THREE.BufferGeometry) {
    this.warp?.(g); const [x, y, z] = this.origin; const k = this.zoom; if (k !== 1) g.scale(k, k, k); if (x || y || z) g.translate(x, y, z); const t = this.tag; if (!t) return;
    const n = g.attributes.position!.count; const pv = new Float32Array(n * 4); const mt = new Float32Array(n * 4); const al = new Float32Array(n * 3); const a = t.alt ?? [0, 0, 0];
    for (let i = 0; i < n; i++) { pv.set([t.root[0] * k + x, t.root[1] * k + y, t.root[2] * k + z, t.birth], i * 4); mt.set([t.isle, t.sway ?? 0, t.kind, t.extra ?? 0], i * 4); al.set(a, i * 3); }
    g.setAttribute('pv', new THREE.BufferAttribute(pv, 4)); g.setAttribute('mt', new THREE.BufferAttribute(mt, 4)); g.setAttribute('alt', new THREE.BufferAttribute(al, 3));
  }
  /** 属性まで自分で用意した形をそのまま足す */
  raw(g: THREE.BufferGeometry, finish: Finish = 'matte') { this.parts[finish].push(g); return this; }
  /** 左右対称に2つ置く */
  pair(geo: THREE.BufferGeometry, color: string, put: Put = {}, finish: Finish = 'matte', tip?: string) {
    this.add(geo, color, put, finish, tip); const [x, y, z] = put.at ?? [0, 0, 0]; const [rx, ry, rz] = put.rot ?? [0, 0, 0]; const s = put.size ?? 1; const [a, b, c] = typeof s === 'number' ? [s, s, s] : s;
    return this.add(geo, color, { at: [-x, y, z], rot: [rx, -ry, -rz], size: [-a, b, c] }, finish, tip);
  }
  merged(): Partial<Record<Finish, THREE.BufferGeometry>> {
    const out: Partial<Record<Finish, THREE.BufferGeometry>> = {};
    for (const f of Object.keys(this.parts) as Finish[]) if (this.parts[f].length) { out[f] = mergeGeometries(this.parts[f])!; this.parts[f].forEach((g) => g.dispose()); }
    return out;
  }
}
export function toGroup(parts: Partial<Record<Finish, THREE.BufferGeometry>>, shadow = true): THREE.Group {
  const g = new THREE.Group();
  for (const f of Object.keys(parts) as Finish[]) { const m = new THREE.Mesh(parts[f]!, FINISH[f]); m.castShadow = shadow && f !== 'glow'; m.receiveShadow = shadow && f !== 'glow'; g.add(m); }
  return g;
}

/* ───── 形 ───── */
export const ball = (r = 1, seg = 16) => new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7));
export const box = (w: number, h: number, d: number, r = 0.03) => new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const rod = (r0: number, r1: number, h: number, seg = 14) => new THREE.CylinderGeometry(r1, r0, h, seg).translate(0, h / 2, 0);
export const cone = (r: number, h: number, seg = 16) => new THREE.ConeGeometry(r, h, seg).translate(0, h / 2, 0);
export const pill = (r: number, h: number) => new THREE.CapsuleGeometry(r, h, 5, 12);
export const ring = (r: number, t: number, arc = Math.PI * 2, seg = 30) => new THREE.TorusGeometry(r, t, 8, seg, arc);
/** 輪郭を回した形。open を付けると背中側だけの外套になる */
export function turned(pts: readonly (readonly [number, number])[], open?: { from: number; arc: number }, seg = 28, fine = 4) {
  const c = new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(Math.max(0, x), y))).getPoints(pts.length * fine).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
  return new THREE.LatheGeometry(c, seg, open?.from ?? 0, open?.arc ?? Math.PI * 2);
}
/** 顔の所だけ丸く開いた頭巾・兜・髪の土台。open は開き具合（ラジアン）、tilt は開きを下へ向ける量 */
export const hoodShell = (r: number, open = 1.02, tilt = 0.17) => new THREE.SphereGeometry(r, 34, 16, 0, Math.PI * 2, open, Math.PI - open).rotateX(Math.PI / 2 + tilt);
/** 体の前に重ねる一枚。裾へ向かって自然に広がる */
export function panel(pts: readonly (readonly [number, number])[], half: number, y0: number, y1: number, lift = 0.008) {
  const c = new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(Math.max(0, x), y))).getPoints(pts.length * 5).filter((p) => p.y >= y0 && p.y <= y1).map((p) => new THREE.Vector2(p.x + lift, p.y));
  return new THREE.LatheGeometry(c, 8, -half, half * 2);
}
/** 先細りの管。髪・角・耳・尾・布の端・羽根に使う。flat<1 で平たくなる */
export function horn(path: readonly V3[], r: number, opt: { tip?: number; flat?: number; seg?: number; swell?: number } = {}) {
  const n = opt.seg ?? 9; const rad = 8; const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p))); const f = curve.computeFrenetFrames(n); const pos: number[] = []; const idx: number[] = []; const tip = opt.tip ?? 0.02; const swell = opt.swell ?? 0;
  for (let i = 0; i <= n; i++) {
    const t = i / n; const p = curve.getPointAt(t); const k = r * ((1 - t ** 1.6) * (1 - tip) + tip + swell * Math.sin(Math.PI * t));
    for (let j = 0; j < rad; j++) { const a = (j / rad) * Math.PI * 2; const u = Math.cos(a) * k; const v = Math.sin(a) * k * (opt.flat ?? 1); const N = f.normals[i]!; const B = f.binormals[i]!; pos.push(p.x + B.x * u + N.x * v, p.y + B.y * u + N.y * v, p.z + B.z * u + N.z * v); }
  }
  const e0 = pos.length / 3; const s = curve.getPointAt(0); const q = curve.getPointAt(1); pos.push(s.x, s.y, s.z, q.x, q.y, q.z);
  for (let i = 0; i < n; i++) for (let j = 0; j < rad; j++) { const a = i * rad + j; const b = i * rad + ((j + 1) % rad); idx.push(a, a + rad, b, b, a + rad, b + rad); }
  for (let j = 0; j < rad; j++) { idx.push(e0, j, (j + 1) % rad); idx.push(e0 + 1, n * rad + ((j + 1) % rad), n * rad + j); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** 板を押し出す。羽根・刃・紋に使う */
export function plate(pts: readonly (readonly [number, number])[], depth = 0.03, bevel = 0.008, smooth = false) {
  const s = new THREE.Shape(); if (smooth) { const c = new THREE.SplineCurve([...pts, pts[0]!].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(30); s.setFromPoints(c); } else s.setFromPoints(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 8 }).translate(0, 0, -depth / 2);
}

/* ───── 面 ───── */
/** 盛り上げ：中心x,y・広がりx,y・高さ */
export type Bump = readonly [number, number, number, number, number];
export class MaskForm {
  constructor(readonly rx: number, readonly ry: number, readonly rz: number, readonly bumps: readonly Bump[]) {}
  z(x: number, y: number) {
    let d = 0; for (const [cx, cy, sx, sy, h] of this.bumps) for (const s of cx ? [1, -1] : [1]) d += h * Math.exp(-(((x - cx * s) / sx) ** 2) - ((y - cy) / sy) ** 2);
    return this.rz * Math.sqrt(Math.max(0, 1 - (x / this.rx) ** 2 - (y / this.ry) ** 2)) + d;
  }
  /** 面の本体。cut より下を開ける（半面） */
  shell(cut = -1, top = 0.86, side = 0.93) {
    const n = 26; const m = 30; const pos: number[] = []; const idx: number[] = [];
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
      const v = cut + (top - cut) * (j / m); const w = Math.sqrt(Math.max(0, 1 - v * v)) * side; const x = this.rx * w * ((i / n) * 2 - 1); const y = this.ry * v; pos.push(x, y, this.z(x, y) + 0.018);
    }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; idx.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  /** 面の上に筆を置く。幅は中ほどが最も太い */
  stroke(pts: readonly (readonly [number, number])[], w: number, lift = 0.024, taper: 'both' | 'end' | 'none' = 'both') {
    const c = new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))); const n = 12; const pos: number[] = []; const idx: number[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n; const p = c.getPoint(t); const q = c.getTangent(t); const k = (w / 2) * (taper === 'both' ? Math.sin(Math.PI * t) ** 0.7 : taper === 'end' ? 1 - t ** 2 : 1);
      for (let j = -2; j <= 2; j++) { const x = p.x - q.y * k * j / 2; const y = p.y + q.x * k * j / 2; pos.push(x, y, this.z(x, y) + lift); }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const a = i * 5 + j; idx.push(a, a + 5, a + 1, a + 1, a + 5, a + 6); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const N = g.attributes.normal as THREE.BufferAttribute; if (N.getZ(0) + N.getZ(30) < 0) { g.setIndex(idx.reverse()); g.computeVertexNormals(); } return g;
  }
}

/** 面を平らにする。岩や屋根の、削ったような表情 */
export function facet(g: THREE.BufferGeometry) { const n = g.index ? g.toNonIndexed() : g; n.computeVertexNormals(); return n; }
/** 位置から決まる 0..1 の乱数と、なめらかなゆらぎ */
export const rnd = (a: number, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + 17.3) * 43758.5453; return s - Math.floor(s); };
export function wave(x: number, y: number) { const i = Math.floor(x); const j = Math.floor(y); const u = (x - i) ** 2 * (3 - 2 * (x - i)); const v = (y - j) ** 2 * (3 - 2 * (y - j)); return (rnd(i, j) * (1 - u) + rnd(i + 1, j) * u) * (1 - v) + (rnd(i, j + 1) * (1 - u) + rnd(i + 1, j + 1) * u) * v; }

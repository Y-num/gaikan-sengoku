/** 立体を組み立てる道具。部品に色を塗って足し、質感ごとに1つの形へまとめる */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { GRAIN } from './sculpt';
import { SKIN, Surface, type Skin } from './surface';

export type V3 = readonly [number, number, number];
/** 光るもののほかは、質感の名前（surface.ts） */
export type Finish = Skin | 'glow' | 'mist';
/** 組んだ立体。光る所とそれ以外の2枚にまとまる */
export type Parts = { solid?: THREE.BufferGeometry; glow?: THREE.BufferGeometry; /** ふちが透ける霧や煙 */ mist?: THREE.BufferGeometry };
export const FINISH = { solid: new Surface(), glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide }), mist: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }) };
export interface Put { at?: V3; rot?: V3; size?: V3 | number }

export const mixColor = (a: string, b: string, k: number) => `#${new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString()}`;
const HSL = { h: 0, s: 0, l: 0 };
/** 色から素材を見立てる。灰は石、茶は木、緑は葉、明るい灰は漆喰 */
const guess = (c: THREE.Color): Skin => { c.getHSL(HSL, THREE.SRGBColorSpace); const d = HSL.h * 360; if (HSL.s < 0.16) return HSL.l > 0.8 ? 'plaster' : 'stone'; if (d > 12 && d < 50) return HSL.l > 0.72 ? 'plaster' : HSL.s < 0.62 ? 'wood' : 'matte'; return d > 58 && d < 165 && HSL.s < 0.6 ? 'leaf' : 'matte'; };

export class Builder {
  /** 組んだものを置く場所と大きさ */
  origin: V3 = [0, 0, 0]; zoom = 1; /** 置く前にかける変形。頭だけ小さくする時などに使う */ warp: THREE.Matrix4 | null = null;
  /** matte と書いた時の素材。auto は色から見立てる */
  base: Skin | 'auto' = 'auto'; /** 色を落ち着かせる度合いと、全体の明るさ */ mute = 0.26; dim = 1; /** 模様をずらす種 */ seed = 0;
  private parts: { solid: THREE.BufferGeometry[]; glow: THREE.BufferGeometry[]; mist: THREE.BufferGeometry[] } = { solid: [], glow: [], mist: [] };
  /** 足元ほど暗くして、接地感を出す高さ */
  constructor(readonly shadeTo = 0) {}
  /** 色を '' にすると、形そのものに塗ってある色を使う */
  add(geo: THREE.BufferGeometry, color: string, put: Put = {}, finish: Finish = 'matte', tip?: string) {
    const g = geo.clone(); const own = color === '' ? (g.attributes.color as THREE.BufferAttribute) : null; const shade = g.attributes.shade as THREE.BufferAttribute | undefined;
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); const p = g.attributes.position as THREE.BufferAttribute; const n = p.count; if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i));
    const s = put.size ?? 1; const m = new THREE.Matrix4().compose(new THREE.Vector3(...(put.at ?? [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(put.rot ?? [0, 0, 0]), 'YXZ')), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s));
    const col = new Float32Array(n * 3); const a = new THREE.Color(color || '#ffffff'); const b = new THREE.Color(tip ?? color); const skin: Finish = finish !== 'matte' ? finish : (geo.userData.skin as Skin | undefined) ?? (this.base === 'auto' ? guess(a) : this.base);
    g.computeBoundingBox(); const y0 = g.boundingBox!.min.y; const h = Math.max(1e-6, g.boundingBox!.max.y - y0); const ks = Array.from({ length: tip ? n : 0 }, (_, i) => (p.getY(i) - y0) / h); g.boundingBox = null;
    if (this.warp) m.premultiply(this.warp); g.applyMatrix4(m); if (m.determinant() < 0) { const x = g.index!; for (let i = 0; i < x.count; i += 3) { const t = x.getX(i); x.setX(i, x.getX(i + 1)); x.setX(i + 1, t); } }
    const c = new THREE.Color(); const calm = skin === 'glow' || skin === 'mist' ? 0 : this.mute * (skin === 'leaf' ? 0.25 : 1);
    for (let i = 0; i < n; i++) { c.copy(a); if (own) c.setRGB(own.getX(i), own.getY(i), own.getZ(i)); if (tip) c.lerp(b, ks[i]!); if (calm) { const l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11; c.setRGB(c.r + (l - c.r) * calm, c.g + (l - c.g) * calm, c.b + (l - c.b) * calm); } if (skin !== 'glow' && skin !== 'mist') c.multiplyScalar((shade ? shade.getX(i) : 1) * this.dim); if (this.shadeTo && skin !== 'glow' && skin !== 'mist') c.multiplyScalar(0.55 + 0.45 * Math.min(1, Math.max(0, p.getY(i) / this.shadeTo))); col.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); const [x, y, z] = this.origin; const k = this.zoom; if (k !== 1) g.scale(k, k, k); if (x || y || z) g.translate(x, y, z);
    if (skin === 'mist') { const al = geo.attributes.alpha as THREE.BufferAttribute | undefined; const c4 = new Float32Array(n * 4); for (let j = 0; j < n; j++) c4.set([col[j * 3]!, col[j * 3 + 1]!, col[j * 3 + 2]!, al ? al.getX(j) : 0.5], j * 4); g.setAttribute('color', new THREE.BufferAttribute(c4, 4)); this.parts.mist.push(g); return this; }
    if (skin === 'glow') { this.parts.glow.push(g); return this; } const q = SKIN[skin]; const f = new Float32Array(n * 4); for (let i = 0; i < n; i++) { f[i * 4] = q[0]; f[i * 4 + 1] = q[1]; f[i * 4 + 2] = q[2]; f[i * 4 + 3] = this.seed; } g.setAttribute('sfc', new THREE.BufferAttribute(f, 4)); this.parts.solid.push(g); return this;
  }
  /** 左右対称に2つ置く */
  pair(geo: THREE.BufferGeometry, color: string, put: Put = {}, finish: Finish = 'matte', tip?: string) {
    this.add(geo, color, put, finish, tip); const [x, y, z] = put.at ?? [0, 0, 0]; const [rx, ry, rz] = put.rot ?? [0, 0, 0]; const s = put.size ?? 1; const [a, b, c] = typeof s === 'number' ? [s, s, s] : s;
    return this.add(geo, color, { at: [-x, y, z], rot: [rx, -ry, -rz], size: [-a, b, c] }, finish, tip);
  }
  merged(): Parts { const out: Parts = {}; for (const f of ['solid', 'glow', 'mist'] as const) if (this.parts[f].length) { out[f] = mergeGeometries(this.parts[f])!; this.parts[f].forEach((g) => g.dispose()); } return out; }
}
export function toGroup(parts: Parts, shadow = true): THREE.Group {
  const g = new THREE.Group(); for (const f of ['solid', 'glow', 'mist'] as const) { if (!parts[f]) continue; const m = new THREE.Mesh(parts[f]!, FINISH[f]); m.castShadow = m.receiveShadow = shadow && f === 'solid'; if (f === 'mist') m.renderOrder = 4; g.add(m); } return g;
}

/* ───── 形 ───── */
const coarse = (seg: number, min: number) => (GRAIN.k > 1 ? Math.max(Math.min(seg, min), Math.round(seg / GRAIN.k)) : seg);
export const ball = (r = 1, seg = 16) => new THREE.SphereGeometry(r, coarse(seg, 8), Math.round(coarse(seg, 8) * 0.7));
export const box = (w: number, h: number, d: number, r = 0.03) => new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const rod = (r0: number, r1: number, h: number, seg = 14) => new THREE.CylinderGeometry(r1, r0, h, seg).translate(0, h / 2, 0);
export const cone = (r: number, h: number, seg = 16) => new THREE.ConeGeometry(r, h, seg).translate(0, h / 2, 0);
export const pill = (r: number, h: number) => new THREE.CapsuleGeometry(r, h, 5, 12);
export const ring = (r: number, t: number, arc = Math.PI * 2, seg = 30) => new THREE.TorusGeometry(r, t, GRAIN.k > 1 ? 5 : 8, coarse(seg, 12), arc);
/** 輪郭を回した形。open を付けると背中側だけの外套になる */
export function turned(pts: readonly (readonly [number, number])[], open?: { from: number; arc: number }, seg = 28, fine = 4) {
  const c = new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(Math.max(0, x), y))).getPoints(pts.length * fine).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
  return new THREE.LatheGeometry(c, seg, open?.from ?? 0, open?.arc ?? Math.PI * 2);
}
/** 顔の所だけ丸く開いた頭巾・兜・髪の土台。open は開き具合（ラジアン）、tilt は開きを下へ向ける量 */
export const hoodShell = (r: number, open = 1.02, tilt = 0.17) => new THREE.SphereGeometry(r, 34, 16, 0, Math.PI * 2, open, Math.PI - open).rotateX(Math.PI / 2 + tilt);
/** 髪の土台。額の生えぎわから耳の前、うなじまでを包み、ふちは頭へなじませる */
export function hairCap(r: number) {
  const n = 44; const m = 18; const pos: number[] = []; const idx: number[] = [];
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2; const u = Math.sin(a); const open = u > 0 ? 1.08 - 0.3 * u ** 1.5 : 1.08 + 1.1 * (-u) ** 2.2; const t = j / m; const q = open + (Math.PI - open) * t; const k = r * (0.985 + 0.05 * Math.min(1, t * 4) ** 0.6); const y = u * Math.sin(q); const e = Math.max(0, Math.min(1, -y - 0.05)); const slim = 1 - 0.34 * e * e * (3 - 2 * e); pos.push(Math.cos(a) * Math.sin(q) * k * slim, y * k, Math.cos(q) * k * (1 - 0.1 * e)); }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; idx.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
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
/** 布。輪郭を回し、裾へ向かって深くなるひだを付ける。正面は角度0 */
export function drape(pts: readonly (readonly [number, number])[], o: { folds?: number; depth?: number; from?: number; arc?: number; seg?: number; rows?: number; squash?: number; seed?: number; hem?: number; /** 裾の帯だけを作る時、全体のうち何割の高さか */ span?: number } = {}) {
  const from = o.from ?? 0; const arc = o.arc ?? Math.PI * 2; const shut = arc > 6.28; const n = o.seg ?? Math.round(18 * arc); const m = o.rows ?? 18; const s = o.seed ?? 1; const nf = o.folds ?? 11; const dp = o.depth ?? 0.16; const c = new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))); const pos: number[] = []; const sh: number[] = []; const idx: number[] = []; const w = shut ? n : n + 1;
  for (let j = 0; j <= m; j++) { const u = j / m; const t = u * (o.span ?? 1); const p = c.getPoint(u); const k = (1 - t) ** 0.9 * 0.85 + 0.15 * (1 - t); for (let i = 0; i < w; i++) { const a = from + (arc * i) / n; const A = a * nf + Math.sin(a * 2 + s) * 1.5 + Math.sin(a * 3 + s * 2.1) * 0.9 + t * Math.sin(a * 2 + s * 3) * 1.4; const f = Math.abs(Math.sin(A / 2)) ** 0.75 - 0.58 + 0.16 * Math.sin(A * 1.6 + s + t * 2); const r = Math.max(0, p.x) * (1 + dp * k * f); pos.push(Math.sin(a) * r, p.y + (o.hem ?? 0) * (1 - t) ** 3 * Math.sin(a * 5 + s), Math.cos(a) * r * (o.squash ?? 1)); sh.push(0.96 + Math.min(0.1, f * 0.9 * Math.min(1, k * 1.5 + 0.1) * Math.min(1, dp * 7))); } }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * w + i; const b = j * w + ((i + 1) % w); idx.push(a, b, a + w, b, b + w, a + w); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('shade', new THREE.Float32BufferAttribute(sh, 1)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** 口の開いた布の筒。広い袖に使う。点は [x, y, z, 太さ] */
export function sleeve(pts: readonly (readonly [number, number, number, number])[], o: { folds?: number; depth?: number; flat?: number; seed?: number } = {}) {
  const n = 12; const q = 30; const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]))); const f = c.computeFrenetFrames(n); const R = new THREE.SplineCurve(pts.map((p, i) => new THREE.Vector2(i / (pts.length - 1), p[3]))); const pos: number[] = []; const sh: number[] = []; const idx: number[] = []; const s = o.seed ?? 1;
  for (let j = 0; j <= n; j++) { const t = j / n; const p = c.getPoint(t); const r = R.getPoint(t).y; for (let i = 0; i < q; i++) { const a = (i / q) * Math.PI * 2; const e = Math.sin(a * (o.folds ?? 5) + s + Math.sin(a * 2) + t * 3) * (o.depth ?? 0.12) * (0.4 + 0.6 * t); const k = r * (1 + e); const u = Math.cos(a) * k; const v = Math.sin(a) * k * (o.flat ?? 1); const N = f.normals[j]!; const B = f.binormals[j]!; pos.push(p.x + N.x * u + B.x * v, p.y + N.y * u + B.y * v, p.z + N.z * u + B.z * v); sh.push(0.86 + e * 1.5); } }
  for (let j = 0; j < n; j++) for (let i = 0; i < q; i++) { const a = j * q + i; const b = j * q + ((i + 1) % q); idx.push(a, a + q, b, b, a + q, b + q); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('shade', new THREE.Float32BufferAttribute(sh, 1)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** 細い穂や毛をまとめて植える。1本は先のとがった細い板。at は i 番目の根元・向き・長さ・太さ */
export function blades(n: number, at: (i: number) => { p: V3; d: V3; l: number; w: number; bend?: number; c: THREE.Color; root?: number }) {
  const pos = new Float32Array(n * 15); const nor = new Float32Array(n * 15); const col = new Float32Array(n * 15); const idx: number[] = []; const D = new THREE.Vector3(); const S = new THREE.Vector3(); const Y = new THREE.Vector3(0, 1, 0); const N = new THREE.Vector3();
  for (let i = 0; i < n; i++) { const e = at(i); D.set(...e.d).normalize(); S.crossVectors(D, Y); if (S.lengthSq() < 1e-4) S.set(1, 0, 0); S.normalize().applyAxisAngle(D, rnd(i, 91) * 3.1); N.crossVectors(S, D).normalize(); if (N.y < 0) N.negate(); N.y += 0.7; N.normalize(); const b = e.bend ?? 0.25; const o = i * 15; const v = i * 5; for (let k = 0; k < 5; k++) { const t = k < 2 ? 0 : k < 4 ? 0.52 : 1; const w = (k === 4 ? 0 : k % 2 ? 1 : -1) * e.w * (k < 2 ? 1 : 0.72); const q = b * t * t * e.l; pos.set([e.p[0] + D.x * e.l * t + S.x * w, e.p[1] + D.y * e.l * t + S.y * w - q, e.p[2] + D.z * e.l * t + S.z * w], o + k * 3); nor.set([N.x, N.y, N.z], o + k * 3); const z = (e.root ?? 0.45) + (1 - (e.root ?? 0.45)) * t; col.set([e.c.r * z, e.c.g * z, e.c.b * z], o + k * 3); } idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2, v + 2, v + 3, v + 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); return g;
}
/** 彫った形の表面に毛を植える。色は下地に合わせ、flow の向きへ寝かせる */
export function coat(t: THREE.BufferGeometry, n: number, l: number, flow: V3, o: { w?: number; seed?: number; stand?: number } = {}) {
  const P = t.attributes.position as THREE.BufferAttribute; const N = t.attributes.normal as THREE.BufferAttribute; const C = t.attributes.color as THREE.BufferAttribute; const S = t.attributes.shade as THREE.BufferAttribute | undefined; const k = o.stand ?? 0.5;
  return blades(n, (i) => { const j = Math.floor(rnd(i, (o.seed ?? 0) + 3) * P.count); const z = (1.2 + rnd(i, 8) * 0.7) * (S ? S.getX(j) : 1); return { p: [P.getX(j), P.getY(j), P.getZ(j)], d: [N.getX(j) * k + flow[0] + (rnd(i, 5) - 0.5) * 0.35, N.getY(j) * k + flow[1] + (rnd(i, 6) - 0.5) * 0.35, N.getZ(j) * k + flow[2]], l: l * (0.55 + rnd(i, 2) * 0.8), w: o.w ?? 0.006, bend: 0.1, c: new THREE.Color(C.getX(j) * z, C.getY(j) * z, C.getZ(j) * z), root: 0.55 }; });
}
/** 霧・煙・灯りのにじみ。中心が濃く、ふちで消える円。見下ろすカメラへ向けて寝かせてある */
export function haze(r: number, a: number, lean = 0.75) { const n = 20; const pos = [0, 0, 0]; const idx: number[] = []; const al = [a]; for (const [k, v] of [[0.3, 0.86], [0.6, 0.42], [1, 0]] as const) for (let i = 0; i < n; i++) { const q = (i / n) * Math.PI * 2; pos.push(Math.cos(q) * r * k, Math.sin(q) * r * k, 0); al.push(a * v); } for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(0, 1 + i, 1 + j); for (let k = 0; k < 2; k++) { const o = 1 + k * n; idx.push(o + i, o + n + i, o + j, o + j, o + n + i, o + n + j); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('alpha', new THREE.Float32BufferAttribute(al, 1)); g.setIndex(idx); g.rotateX(-lean); g.computeVertexNormals(); return g; }
/** 板を押し出す。羽根・刃・紋に使う */
export function plate(pts: readonly (readonly [number, number])[], depth = 0.03, bevel = 0.008, smooth = false) {
  const s = new THREE.Shape(); if (smooth) { const c = new THREE.SplineCurve([...pts, pts[0]!].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(30); s.setFromPoints(c); } else s.setFromPoints(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 8 }).translate(0, 0, -depth / 2);
}

/* ───── 面 ───── */
/** 盛り上げ：中心x,y・広がりx,y・高さ */
export type Bump = readonly [number, number, number, number, number];
export class MaskForm {
  constructor(readonly rx: number, readonly ry: number, readonly rz: number, readonly bumps: readonly Bump[], /** 顎へ向けて細くする量 */ readonly jaw = 0) {}
  /** その高さでの横幅 */
  private wide(y: number) { const t = Math.max(0, Math.min(1, -y / this.ry - 0.08)); return this.rx * (1 - this.jaw * t * t * (3 - 2 * t)); }
  z(x: number, y: number) {
    let d = 0; for (const [cx, cy, sx, sy, h] of this.bumps) for (const s of cx ? [1, -1] : [1]) d += h * Math.exp(-(((x - cx * s) / sx) ** 2) - ((y - cy) / sy) ** 2);
    return this.rz * Math.sqrt(Math.max(0, 1 - (x / this.wide(y)) ** 2 - (y / this.ry) ** 2)) + d;
  }
  /** 面の本体。cut より下を開ける（半面） */
  shell(cut = -1, top = 0.86, side = 0.93) {
    const n = 44; const m = 50; const sh: number[] = []; const pos: number[] = []; const idx: number[] = [];
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
      const v = cut + (top - cut) * (j / m); const w = Math.sqrt(Math.max(0, 1 - v * v)) * side; const y = this.ry * v; const x = this.wide(y) * w * ((i / n) * 2 - 1); pos.push(x, y, this.z(x, y) + 0.018); const q = 0.045; sh.push(this.jaw ? 1 : Math.max(0.42, Math.min(1.08, 1 - 7 * ((this.z(x + q, y) + this.z(x - q, y) + this.z(x, y + q) + this.z(x, y - q)) / 4 - this.z(x, y) + 0.008)) - 0.25 * Math.max(0, Math.abs((i / n) * 2 - 1) - 0.72) * 3));
    }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; idx.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('shade', new THREE.Float32BufferAttribute(sh, 1)); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  /** 面のうしろの頭。すき間から中が見えないように閉じる */
  cranium() { const g = new THREE.SphereGeometry(1, 28, 20); const p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const y = p.getY(i) * this.ry * 0.985; p.setXYZ(i, p.getX(i) * this.wide(y) * 0.975, y, p.getZ(i) * this.rz * (p.getZ(i) < 0 ? 1.02 : 0.94)); } g.computeVertexNormals(); return g; }
  /** 肌の色を、頬や鼻先の赤みとともに面へ塗る */
  flesh(cut: number, skin: string, blush: string, k: number) { const g = this.shell(cut, 0.9, 0.95); const p = g.attributes.position as THREE.BufferAttribute; const a = new THREE.Color(skin); const b = new THREE.Color(blush); const c = new THREE.Color(); const col = new Float32Array(p.count * 3); const spot = (x: number, y: number, r: number, q: number) => Math.exp(-(x * x) / (r * r) - (y * y) / (q * q)); for (let i = 0; i < p.count; i++) { const x = Math.abs(p.getX(i)); const y = p.getY(i); const t = spot(x - 0.15, y + 0.085, 0.06, 0.045) * 0.55 + spot(x, y + 0.085, 0.03, 0.025) * 0.35 + spot(x - 0.11, y - 0.045, 0.08, 0.02) * 0.2; c.copy(a).lerp(b, Math.min(0.8, t * k)); col.set([c.r, c.g, c.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g; }
  /** 目。まぶたの形に切り抜いた面へ、白目・瞳・光を塗る。瞳がまぶたに少し隠れるので、にらんで見えない */
  eye(side: 1 | -1, o: { x: number; y: number; w: number; up: number; down: number; tilt: number; iris: string; r: number; look: number }, lift: number) {
    const n = 36; const m = 24; const pos: number[] = []; const col: number[] = []; const idx: number[] = []; const white = new THREE.Color('#f3ece4'); const shade = new THREE.Color('#c9b5ab'); const iris = new THREE.Color(o.iris); const deep = iris.clone().multiplyScalar(0.28); const pale = iris.clone().lerp(new THREE.Color('#ffffff'), 0.28); const c = new THREE.Color(); const lid = (t: number) => Math.max(0, 1 - Math.abs(t) ** 2.3) ** 0.72;
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const t = (i / n) * 2 - 1; const e = lid(t); const base = o.tilt * t; const y = base - o.down * e + (o.up + o.down) * e * (j / m); const px = o.x + o.w * t; pos.push(side * px, o.y + y, this.z(px, o.y + y) + lift); const dx = side * o.w * t - o.look; const d = Math.hypot(dx, y - 0.003) / o.r; const top = Math.max(0, (j / m - 0.72) / 0.28);
      if (d > 1) c.copy(white).lerp(shade, top * 0.8 + Math.abs(t) ** 3 * 0.35); else if (d < 0.42) c.set('#0c0b0e'); else { c.copy(deep).lerp(iris, Math.min(1, (1 - d) * 5)); c.lerp(pale, Math.max(0, -(y - 0.003) / o.r) * 0.7 * Math.min(1, (1 - d) * 4)); c.multiplyScalar(1 - top * 0.4); } col.push(c.r, c.g, c.b); }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; if (side > 0) idx.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); else idx.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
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

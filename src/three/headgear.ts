/**
 * 頭のかぶり物。人の目鼻は作らない。兜の面頬、深い頭巾、襟巻き、前髪で顔をおおい、形と素材だけで人物を見分ける。
 * 大きな原型（中心は y=HY）で組み、figures.ts の head が体に合う大きさへ縮める。
 */
import * as THREE from 'three';
import { Builder, ball, horn, mixColor, ring, rnd, type Finish, type V3 } from './kit';

export const HY = 1.33;
type B = Builder;
const BRASS = '#c8994a';
/** 顔のあるはずの所の影。真っ黒な穴に見えないよう、暗い茶にする */
const SHADE = '#211a18';

/** 頭を包む面の上の1点。a は正面からの角度、y は中心からの高さ。snout は口元の突き出し */
export interface Form { snout: number; /** 突き出しの高さと、縦・横の広がり */ at: number; tall: number; wide: number; k: number }
export const form = (o: Partial<Form> = {}): Form => ({ snout: 0.05, at: -0.08, tall: 0.22, wide: 0.3, k: 1, ...o });
const point = (f: Form, a: number, y: number, lift: number): V3 => {
  const r = (y > 0.05 ? 0.31 * Math.sqrt(Math.max(0, 1 - ((y - 0.05) / 0.33) ** 2)) : 0.31 - 0.055 * ((0.05 - y) / 0.41) ** 2) * f.k + lift;
  return [Math.sin(a) * r, HY + y * f.k, Math.cos(a) * r * 1.05 + f.snout * Math.exp(-((a / f.wide) ** 2) - ((y - f.at) / f.tall) ** 2)];
};
/** 面に沿った布や板。map は 0..1 の2つの値から、角度・高さ・浮かせる量を返す */
function wrap(f: Form, n: number, m: number, map: (s: number, t: number) => readonly [number, number, number]) {
  const pos: number[] = []; const idx: number[] = [];
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) pos.push(...point(f, ...map(i / n, j / m)));
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; idx.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** ふちへ向けて薄くなる厚み */
const edge = (s: number, t: number, k: number) => Math.min(1, k * Math.min(s, 1 - s, t, 1 - t));
/** 面に沿った帯。点は [角度, 高さ] */
function band(b: B, f: Form, pts: readonly (readonly [number, number])[], w: number, c: string, fin: Finish, lift: number, both = false, taper = false) {
  const c2 = new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x * 0.31, y)));
  for (const q of both ? [1, -1] : [1]) b.add(wrap(f, 24, 6, (s, t) => { const p = c2.getPoint(s); const d = c2.getTangent(s); const k = w * (t - 0.5) * (taper ? Math.sin(Math.PI * Math.min(1, s * 0.94 + 0.03)) ** 0.6 : 1); return [(q * (p.x - d.y * k)) / 0.31, p.y + d.x * k, lift * (0.35 + 0.65 * Math.sin(Math.PI * t))]; }), c, {}, fin);
}

export interface Helm { steel: string; trim?: string; form?: Partial<Form>; /** のぞき穴。角度と高さの並び */ slit?: readonly (readonly [number, number])[]; gap?: number; /** 縦の割れ目 */ split?: boolean; /** 正面の飾り筋 */ ridge?: boolean; /** 息抜きの穴 */ holes?: boolean }
/** 面頬の下りた兜 */
export function helm(b: B, o: Helm): Form {
  const f = form(o.form); const trim = o.trim ?? BRASS; const slit = o.slit ?? [[0.07, 0.028], [0.36, 0.034], [0.72, 0.03]]; const gap = o.gap ?? 0.034; const deep = mixColor(o.steel, '#15161d', 0.25);
  b.add(wrap(f, 64, 40, (s, t) => [(s - 0.5) * Math.PI * 2, t < 0.5 ? -0.35 + 0.8 * t : 0.05 + 0.33 * Math.sin((t - 0.5) * Math.PI), 0]), deep, {}, 'metal');
  b.add(wrap(f, 44, 26, (s, t) => { const a = (s - 0.5) * 2.5; return [a, -0.33 + 0.05 * (a / 1.25) ** 2 + (0.47 - 0.07 * (a / 1.25) ** 2) * t, 0.016 * edge(s, t, 16)]; }), o.steel, {}, 'metal');
  band(b, f, [[-1.25, 0.1], [-0.6, 0.145], [0, 0.16], [0.6, 0.145], [1.25, 0.1]], 0.026, trim, 'metal', 0.026); band(b, f, [[-3.14, -0.335], [-1.3, -0.33], [0, -0.335], [1.3, -0.33], [3.14, -0.335]], 0.034, trim, 'metal', 0.022);
  if (o.ridge ?? true) band(b, f, [[0, 0.37], [0.0001, 0.2], [0, 0.07]], 0.03, trim, 'metal', 0.03);
  band(b, f, slit, gap + 0.026, trim, 'metal', 0.019, true, true); band(b, f, slit, gap, '#0b0a0d', 'matte', 0.027, true, true);
  if (o.split) { band(b, f, [[0, 0.03], [0.0001, -0.12], [0, -0.3]], 0.05, trim, 'metal', 0.019); band(b, f, [[0, 0.035], [0.0001, -0.12], [0, -0.3]], 0.026, '#0b0a0d', 'matte', 0.028); }
  if (o.holes ?? !o.split) for (const s of [1, -1]) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) b.add(ball(0.0095, 8), '#0b0a0d', { at: point(f, s * (0.26 + i * 0.13 + (j % 2) * 0.06), -0.1 - j * 0.05, 0.015) }, 'matte');
  for (const s of [1, -1]) { b.add(ball(0.034, 14), trim, { at: point(f, s * 1.3, 0.05, 0.012), size: [0.6, 1, 1] }, 'metal'); for (let i = 0; i < 4; i++) b.add(ball(0.0095, 8), trim, { at: point(f, s * (0.3 + i * 0.28), 0.105 - i * 0.004, 0.018) }, 'metal'); }
  return f;
}
/** 顔の影。頭巾や帽子の奥に置く */
export const shade = (b: B) => b.add(ball(1, 28), SHADE, { at: [0, HY - 0.01, -0.02], size: [0.265, 0.32, 0.27] }, 'cloth');
/** 鼻の上まで引き上げた襟巻き */
export function scarf(b: B, c: string, o: { top?: number; k?: number; tail?: boolean } = {}) {
  const f = form({ snout: 0.045, at: -0.1, tall: 0.12, wide: 0.34, k: 0.97 }); const top = (o.top ?? 0) + 0.035;
  b.add(wrap(f, 60, 34, (s, t) => { const a = (s - 0.5) * Math.PI * 2; const e = Math.abs(a) / Math.PI; const y = -0.4 + (0.4 + top - 0.05 * e - 0.012 * Math.cos(a * 2)) * t; const fold = Math.sin(t * 20 - Math.abs(a) * 1.5 + Math.sin(a * 2 + 1) * 0.7); return [a, y, 0.01 + 0.017 * fold * (1 - 0.5 * t) - 0.036 * (1 - t) ** 1.2]; }), c, {}, 'cloth');
  for (let i = 0; i < 2; i++) b.add(ring(0.215 + i * 0.075, 0.066 - i * 0.004, Math.PI * 2, 40), i ? mixColor(c, '#15161d', 0.14) : c, { at: [0, HY - 0.38 - i * 0.07, 0.0], rot: [Math.PI / 2 - 0.16 + i * 0.1, 0.07 - i * 0.12, 0], size: [1, 0.98, 1] }, 'cloth');
  if (o.tail) b.add(horn([[0.2, HY - 0.36, -0.2], [0.34, HY - 0.5, -0.42], [0.36, HY - 0.85, -0.5]], 0.1, { flat: 0.25, tip: 0.6, seg: 14 }), c, {}, 'cloth');
}
/** 深い頭巾。ふちを前へ張り出して、顔を影に沈める */
export function cowl(b: B, c: string, o: { trim?: string; lining?: string; k?: number; peak?: number } = {}) {
  const n = 56; const m = 24; const r = 0.345 * (o.k ?? 1); const peak = o.peak ?? 0.09;
  const at = (i: number, t: number, lift: number): V3 => { const a = (i / n) * Math.PI * 2; const u = Math.sin(a); const q0 = u > 0 ? 0.86 - 0.1 * u : 0.86 + 0.34 * -u; const q = q0 + (Math.PI - q0) * t; const out = Math.max(0, 1 - t * 3.2); const R = (r + lift) * (1 + 0.012 * Math.sin(a * 7 + t * 5) * (1 - t)); return [Math.cos(a) * Math.sin(q) * R * 1.02, HY + 0.02 + u * Math.sin(q) * R * 1.12 + Math.max(0, u) ** 3 * peak * (1 - Math.abs(t - 0.3)) * 0.6, Math.cos(q) * R * 1.05 - 0.02 + out * (0.075 + 0.05 * Math.max(0, u))]; };
  const make = (t0: number, t1: number, rows: number, lift: (t: number) => number) => { const pos: number[] = []; const idx: number[] = []; for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) pos.push(...at(i, t0 + ((t1 - t0) * j) / rows, lift(j / rows))); for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; idx.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  b.add(make(0, 1, m, () => 0), c, {}, 'cloth'); b.add(make(0.005, 0.5, 10, () => -0.014), o.lining ?? mixColor(c, '#15161d', 0.55), {}, 'cloth'); b.add(make(-0.012, 0.055, 5, (t) => 0.012 * Math.sin(Math.PI * t)), o.trim ?? mixColor(c, '#15161d', 0.2), {}, o.trim ? 'silk' : 'cloth');
  b.add(horn([[0, HY + 0.3, -0.16], [0, HY + 0.28, -0.36], [0.02, HY + 0.08, -0.5]], 0.13, { tip: 0.2, seg: 14 }), c, {}, 'cloth');
}
/** 目の上までかかる前髪。from は生えぎわの高さで、帽子の下では低くする */
export function bangs(b: B, c: string, o: { to?: number; from?: number; n?: number; tip?: string } = {}) {
  const n = o.n ?? 19; const top = o.from ?? 0.34; const under = top < 0.2; const f = form({ snout: 0.01 }); const to = (o.to ?? -0.03) - 0.012; b.add(wrap(f, 40, 14, (s, t) => { const a = (s - 0.5) * 2.5; return [a, to - 0.03 + 0.008 * Math.sin(a * 11) + (top - to + 0.03) * t, 0.006 + 0.022 * (1 - t)]; }), mixColor(c, '#15161d', 0.22), {}, 'hair');
  for (let i = 0; i < n; i++) { const a = (i / (n - 1) - 0.5) * 2.5; const e = (rnd(i, 3) - 0.5) * 0.3 + 0.1; const y = to - 0.02 - 0.055 * rnd(i, 7) - 0.1 * Math.abs(a / 1.25) ** 2; b.add(horn([point(f, a * (under ? 0.95 : 0.35), top, 0.01), point(f, a * (under ? 1 : 0.8) + e * 0.4, under ? top * 0.7 + y * 0.3 : 0.2, 0.028), point(f, a + e, under ? top * 0.3 + y * 0.7 : 0.07, 0.04), point(f, a + e * 1.7, y, 0.038)], 0.04 + 0.018 * rnd(i, 5), { flat: 0.5, tip: 0.03, seg: 12 }), i % 3 ? c : mixColor(c, '#15161d', 0.12), {}, 'hair', i % 2 ? o.tip : undefined); }
}

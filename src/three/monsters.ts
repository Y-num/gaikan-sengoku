/** 魔物のコマ。丸い体に短い足、大きな頭と目。正面は +z、足元が y=0 */
import * as THREE from 'three';
import { Builder, ball, box, cone, horn, mixColor, pill, plate, ring, rnd, rod, turned, type V3 } from './kit';
type B = Builder;
const INK = '#241a26'; const IVORY = '#fff6e6'; const PINK = '#ff9aa6';
const arc = (b: B, pts: readonly V3[], r: number, c = INK) => b.add(horn(pts, r, { tip: 0.7, seg: 8 }), c);

interface Peep { c?: string; blush?: boolean; tall?: number; /** 顔の丸み。大きいほど横を向く */ turn?: number }
/** まんまるの目。光を2つ入れ、ほおを染める */
function peep(b: B, [x, y, z]: V3, r: number, o: Peep = {}) {
  const t = o.tall ?? 1.2; const rot: V3 = [0, o.turn ?? 0.3, 0]; const c = o.c ?? '#7a5a4a';
  b.pair(ball(r, 18), INK, { at: [x, y, z], rot, size: [0.92, t, 0.42] }, 'gloss'); b.pair(ball(r * 0.76, 16), mixColor(c, '#4a2440', 0.15), { at: [x, y - r * 0.24, z + r * 0.13], rot, size: [0.92, t * 0.86, 0.42] }, 'gloss', mixColor(c, INK, 0.6)); b.pair(ball(r * 0.3, 10), INK, { at: [x, y - r * 0.1, z + r * 0.34], rot, size: [0.9, t, 0.4] }, 'gloss');
  for (const s of [1, -1]) { b.add(ball(r * 0.32, 10), '#ffffff', { at: [s * x + r * 0.26, y + r * 0.46, z + r * 0.34], size: [1, 1.1, 0.5] }, 'glow'); b.add(ball(r * 0.16, 8), '#ffffff', { at: [s * x - r * 0.3, y - r * 0.56, z + r * 0.34], size: [1, 1, 0.5] }, 'glow'); }
  if (o.blush !== false) b.pair(ball(r * 0.66, 12), PINK, { at: [x + r * 1.25, y - r * 1.5, z - r * 0.28], rot: [0, rot[1] + 0.35, 0], size: [1.2, 0.68, 0.3] });
}
/** 「ω」の口 */
const mew = (b: B, y: number, z: number, w: number) => b.pair(horn([[0.002, y, z], [w * 0.5, y - w * 0.45, z - 0.002], [w, y + w * 0.05, z - 0.012]], w * 0.13, { tip: 0.8, seg: 8 }), INK);
const smile = (b: B, y: number, z: number, w: number, c = INK) => arc(b, [[-w, y, z - 0.01], [0, y - w * 0.55, z], [w, y, z - 0.01]], w * 0.14, c);

/** 四つ足の獣の骨組み。大きさと色と、耳や尾で描き分ける */
interface Pup { c: string; /** 手足の先 */ d: string; /** 腹と口もと */ l: string; /** 胴の中心の高さと、大きさ */ y: number; r: V3; leg: number; head: V3; hr: number; /** 口もとの大きさ */ mz: number; eye?: string; nose?: string }
function pup(b: B, o: Pup) {
  const { c, d, l, y, r, leg, head: [hx, hy, hz], hr, mz } = o; const up = mixColor(c, '#ffffff', 0.16);
  b.add(ball(1, 24), c, { at: [0, y, -0.1], size: r }, 'matte', up); b.add(ball(1, 20), l, { at: [0, y - r[1] * 0.16, 0.02], size: [r[0] * 0.84, r[1] * 0.88, r[2] * 0.9] });
  for (const z of [r[2] * 0.5 - 0.06, -r[2] * 0.62 - 0.08]) { b.pair(rod(leg * 1.08, leg, y - 0.02, 14), c, { at: [r[0] * 0.58, 0.02, z] }); b.pair(ball(leg * 1.22, 14), d, { at: [r[0] * 0.58, leg * 0.66, z + leg * 0.22], size: [1, 0.72, 1.15] }); }
  b.add(ball(hr, 26), c, { at: [hx, hy, hz], size: [1.06, 0.96, 1] }, 'matte', up); const mzY = hy - hr * 0.3; const mzZ = hz + hr * 0.8; b.add(ball(mz, 20), l, { at: [0, mzY, mzZ], size: [1.2, 0.82, 0.86] });
  b.add(ball(mz * 0.3, 14), o.nose ?? INK, { at: [0, mzY + mz * 0.5, mzZ + mz * 0.7], size: [1.3, 0.85, 0.8] }, 'gloss'); mew(b, mzY + mz * 0.08, mzZ + mz * 0.86, mz * 0.36); const ex = hr * 0.46; const ey = hr * 0.14; peep(b, [ex, hy + ey, hz + Math.sqrt(hr * hr - ex * ex - ey * ey) * 0.985], hr * 0.2, { c: o.eye, turn: 0.45 });
}
const pricked = (b: B, c: string, inner: string, x: number, y: number, z: number, h: number, w: number) => { b.pair(horn([[0, 0, 0], [0.01, h * 0.5, 0], [0.04, h, -0.01]], w, { flat: 0.55, tip: 0.12 }), c, { at: [x, y, z], rot: [0, 0, -0.22] }); b.pair(horn([[0, 0, 0], [0.01, h * 0.4, 0], [0.03, h * 0.74, 0]], w * 0.58, { flat: 0.45, tip: 0.12 }), inner, { at: [x, y + 0.02, z + w * 0.4], rot: [0, 0, -0.22] }); };
const rounded = (b: B, c: string, inner: string, x: number, y: number, z: number, r: number) => { b.pair(ball(r, 16), c, { at: [x, y, z], size: [1, 1, 0.6] }); b.pair(ball(r * 0.6, 14), inner, { at: [x, y, z + r * 0.42], size: [1, 1, 0.5] }); };
const flower = (b: B, x: number, y: number, z: number, s: number, c: string, rot: V3 = [0, 0, 0]) => { const g = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot, 'YXZ')); for (let i = 0; i < 5; i++) { const v = new THREE.Vector3(Math.cos(i * 1.257) * s, Math.sin(i * 1.257) * s, 0).applyMatrix4(g); b.add(ball(s * 0.72, 10), c, { at: [x + v.x, y + v.y, z + v.z], rot, size: [1, 1, 0.5] }); } const v = new THREE.Vector3(0, 0, s * 0.3).applyMatrix4(g); b.add(ball(s * 0.5, 10), '#ffd76a', { at: [x + v.x, y + v.y, z + v.z] }); };

function wolf(b: B, c: string, d: string, l: string, eye: string) {
  pup(b, { c, d, l, y: 0.48, r: [0.33, 0.3, 0.46], leg: 0.095, head: [0, 0.84, 0.3], hr: 0.37, mz: 0.17, eye }); pricked(b, c, '#f5b4b4', 0.2, 1.08, 0.26, 0.28, 0.13); for (let i = 0; i < 7; i++) b.add(ball(0.1, 12), i % 2 ? l : '#e6e6ee', { at: [(i - 3) * 0.09, 0.52 - Math.abs(i - 3) * -0.02, 0.34 - Math.abs(i - 3) * 0.04] });
    b.add(horn([[0, 0.56, -0.5], [0.04, 0.84, -0.74], [0.02, 1.12, -0.66]], 0.13, { swell: 0.75, tip: 0.1, seg: 14 }), c, {}, 'matte', l); b.add(horn([[0, 1.16, 0.4], [0.03, 1.3, 0.38], [0.1, 1.32, 0.46]], 0.07), mixColor(c, '#ffffff', 0.2));
}

/** 騎乗した人の足もとの高さ(+0.2)と前後の位置 */
export const SEAT: Record<string, readonly [number, number]> = { horse: [1.08, -0.22], bonehorse: [1.08, -0.22], deer: [1.0, -0.22], boar: [0.98, -0.22], wolf: [0.96, -0.24], snowwolf: [0.96, -0.24], bear: [1.14, -0.24], turtle: [0.92, -0.14], crab: [0.9, -0.14], lizard: [0.74, -0.2], eagle: [1.0, -0.3], moth: [1.1, -0.3], drake: [1.02, -0.26] };

export const MONSTERS: Record<string, (b: B) => void> = {
  // ぷるんとした雫。頭に双葉
  slime(b) {
    b.add(turned([[0, 0], [0.5, 0.0], [0.62, 0.09], [0.62, 0.28], [0.5, 0.52], [0.3, 0.72], [0.12, 0.84], [0, 0.88]], undefined, 36), '#5fc79a', {}, 'gloss', '#b4f0c4'); b.add(ball(0.09, 14), '#f2fff4', { at: [-0.27, 0.6, 0.24], rot: [0.3, -0.5, 0.5], size: [1.4, 0.75, 0.5] }, 'gloss'); b.add(ball(0.035, 10), '#f2fff4', { at: [-0.38, 0.46, 0.27], size: [1, 1, 0.6] }, 'gloss');
    peep(b, [0.17, 0.37, 0.545], 0.085, { c: '#3f8f6a', turn: 0.28 }); smile(b, 0.25, 0.62, 0.05); b.add(rod(0.02, 0.016, 0.12, 8), '#5aa85a', { at: [0, 0.86, 0] }); b.pair(horn([[0, 0.96, 0], [0.11, 1.06, 0.02], [0.24, 1.02, 0.03]], 0.055, { flat: 0.35, swell: 0.7 }), '#7fd06a'); for (const [x, z, r] of [[0.62, 0.3, 0.09], [-0.66, 0.16, 0.07]] as const) b.add(ball(r, 14), '#8fe0b0', { at: [x, r * 0.6, z], size: [1, 0.72, 1] }, 'gloss');
  },
  wolf: (b) => wolf(b, '#8792ad', '#6a7490', '#f4f1ee', '#e0a038'),
  // まるい甲羅に、ぶあついはさみ
  crab(b) {
    const c = '#f08a6c'; const d = '#d96a54'; b.add(ball(0.56, 28), c, { at: [0, 0.44, 0], size: [1.12, 0.68, 0.88] }, 'gloss', '#ffb896'); b.add(ball(0.5, 22), '#ffe4cc', { at: [0, 0.34, 0.08], size: [1.05, 0.56, 0.9] }, 'gloss'); for (const [x, y, z, r] of [[0.24, 0.79, -0.1, 0.06], [-0.18, 0.81, -0.02, 0.045], [-0.3, 0.74, -0.16, 0.06]] as const) b.add(ball(r, 12), '#ffd0b0', { at: [x, y, z], size: [1, 0.5, 1] }, 'gloss');
    for (let i = 0; i < 3; i++) b.pair(horn([[0.46, 0.32, 0.02 - i * 0.17], [0.72, 0.36, 0.0 - i * 0.22], [0.8 - i * 0.04, 0.04, 0.04 - i * 0.25]], 0.075, { tip: 0.5 }), d, {}, 'gloss'); for (const [s, k] of [[1, 1.15], [-1, 0.95]] as const) { b.add(horn([[s * 0.48, 0.42, 0.24], [s * 0.72, 0.5, 0.38], [s * 0.7, 0.62, 0.5]], 0.09, { tip: 0.9 }), d, {}, 'gloss'); b.add(ball(0.2 * k, 20), c, { at: [s * 0.7, 0.76, 0.54], size: [0.95, 1.05, 0.72] }, 'gloss', '#ffb896'); b.add(horn([[0, 0, 0], [0.07 * s, 0.12 * k, 0.01], [0.02 * s, 0.25 * k, 0.02]], 0.1 * k, { tip: 0.2, flat: 0.8 }), c, { at: [s * 0.77, 0.86, 0.55] }, 'gloss', '#ffe4cc'); b.add(horn([[0, 0, 0], [-0.06 * s, 0.1 * k, 0.01], [0, 0.2 * k, 0.02]], 0.07 * k, { tip: 0.2, flat: 0.8 }), d, { at: [s * 0.6, 0.86, 0.56] }, 'gloss', '#ffe4cc'); }
    b.pair(rod(0.04, 0.035, 0.18, 10), c, { at: [0.17, 0.74, 0.24] }, 'gloss'); b.pair(ball(0.115, 18), IVORY, { at: [0.17, 0.95, 0.25] }, 'gloss'); peep(b, [0.17, 0.95, 0.35], 0.066, { blush: false, turn: 0.1, c: '#6a4a3a' }); b.pair(ball(0.07, 12), PINK, { at: [0.3, 0.42, 0.47], rot: [0, 0.6, 0], size: [1.2, 0.7, 0.3] }); smile(b, 0.46, 0.5, 0.06);
  },
  // ふわふわの襟と、まるい羽
  moth(b) {
    const y = 0.72; const wing = (r0: number, r1: number, x: number, h: number, z: number, c: string, t: string) => b.pair(ball(1, 22), c, { at: [x, h, z], rot: [0, 0.35, 0.25], size: [r0, r1, 0.035] }, 'matte', t); wing(0.4, 0.34, 0.46, y + 0.3, -0.16, '#c9a0e0', '#f3c4de'); wing(0.28, 0.26, 0.38, y - 0.18, -0.18, '#b48cd4', '#e0b4e6');
    for (const [x, h, r] of [[0.5, y + 0.33, 0.15], [0.4, y - 0.18, 0.1]] as const) { b.pair(ball(r, 18), '#fff3cf', { at: [x, h, -0.145], rot: [0, 0.35, 0], size: [1, 1, 0.2] }); b.pair(ball(r * 0.55, 16), '#ff9ac0', { at: [x, h, -0.125], rot: [0, 0.35, 0], size: [1, 1, 0.22] }); }
    b.add(ball(0.2, 18), '#fff0d6', { at: [0, y - 0.28, -0.02], size: [1, 1.35, 1] }, 'matte', IVORY); for (const k of [0.42, 0.24]) b.add(ring(0.165, 0.035), '#f0cfa0', { at: [0, y - 0.28 - 0.12 + k * 0.3, -0.02], rot: [Math.PI / 2, 0, 0] }); for (let i = 0; i < 12; i++) { const a = i * 0.524; b.add(ball(0.095, 12), i % 2 ? IVORY : '#fbe8cc', { at: [Math.cos(a) * 0.19, y - 0.01, Math.sin(a) * 0.17] }); }
    b.add(ball(0.3, 24), '#fff0d6', { at: [0, y + 0.3, 0.06], size: [1.06, 0.95, 0.98] }, 'matte', IVORY); peep(b, [0.135, y + 0.32, 0.325], 0.085, { c: '#9a5ac0', turn: 0.4 }); mew(b, y + 0.2, 0.35, 0.045); for (const s of [1, -1]) { b.add(horn([[s * 0.09, y + 0.54, 0.08], [s * 0.2, y + 0.74, 0.1], [s * 0.38, y + 0.76, 0.06]], 0.028, { tip: 0.6 }), '#c99a6a'); for (let i = 0; i < 4; i++) b.add(ball(0.042, 10), '#e8c08a', { at: [s * (0.19 + i * 0.065), y + 0.71 + i * 0.02, 0.09], size: [0.7, 1.3, 0.7] }); } b.pair(pill(0.035, 0.06), '#c99a6a', { at: [0.1, y - 0.52, 0.03] });
  },
  // 青い火の子
  wisp(b) {
    b.add(turned([[0, 0.14], [0.26, 0.18], [0.4, 0.4], [0.38, 0.66], [0.24, 0.92], [0.1, 1.12], [0.03, 1.26], [0, 1.3]], undefined, 34), '#58aef5', {}, 'glow', '#dff7ff'); b.add(horn([[-0.02, 1.12, 0], [0.02, 1.3, 0], [0.14, 1.42, 0]], 0.085, { tip: 0.05 }), '#d4f4ff', {}, 'glow', '#ffffff'); b.pair(horn([[0.26, 0.74, 0], [0.38, 0.9, 0], [0.38, 1.06, 0.02]], 0.1, { swell: 0.2 }), '#8ccefb', {}, 'glow', '#dff7ff'); b.pair(horn([[0.33, 0.44, 0.1], [0.47, 0.46, 0.18], [0.55, 0.56, 0.2]], 0.075, { tip: 0.4 }), '#7cc4fa', {}, 'glow', '#d4f4ff');
    peep(b, [0.14, 0.52, 0.375], 0.08, { c: '#3f6ad0', turn: 0.35 }); smile(b, 0.4, 0.405, 0.05); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.5; b.add(ball(0.05 + (i % 2) * 0.02, 12), '#9fdcff', { at: [Math.cos(a) * 0.6, 0.32 + i * 0.22, Math.sin(a) * 0.36], size: [1, 1.3, 1] }, 'glow', '#ffffff'); }
  },
  // 切り株の体に、もこもこの葉
  treant(b) {
    const c = '#b98a62'; const d = '#94694a'; b.add(turned([[0, 0.05], [0.44, 0.06], [0.36, 0.22], [0.35, 0.56], [0.38, 0.86], [0, 0.9]], undefined, 26), c, {}, 'matte', '#d6ab80'); for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.5; b.add(ball(0.13, 14), i % 2 ? c : d, { at: [Math.cos(a) * 0.38, 0.07, Math.sin(a) * 0.38], size: [1.2, 0.6, 1.2] }); }
    b.add(horn([[0.33, 0.5, 0.06], [0.56, 0.5, 0.2], [0.66, 0.66, 0.3]], 0.085, { tip: 0.6 }), c); b.add(horn([[-0.33, 0.54, 0.04], [-0.58, 0.64, 0.12], [-0.62, 0.86, 0.18]], 0.085, { tip: 0.6 }), c); b.add(ball(0.09, 12), '#8fd07a', { at: [0.68, 0.74, 0.31] }); b.add(ball(0.1, 12), '#8fd07a', { at: [-0.63, 0.95, 0.19] });
    for (const [x, y, z, r] of [[0, 1.16, -0.06, 0.4], [0.34, 1.02, 0.02, 0.27], [-0.34, 1.02, 0, 0.28], [0.16, 1.42, -0.04, 0.27], [-0.2, 1.38, 0.02, 0.25], [0, 0.98, 0.24, 0.2]] as const) b.add(ball(r, 20), '#6cbb72', { at: [x, y, z] }, 'matte', '#b8e68c'); for (const [x, y, z] of [[0.32, 1.16, 0.25], [-0.16, 1.24, 0.33], [-0.42, 1.14, 0.2]] as const) b.add(ball(0.065, 12), '#ff7a7a', { at: [x, y, z] }, 'gloss'); flower(b, 0.12, 1.4, 0.26, 0.055, '#ffd6e4', [-0.3, 0.2, 0]);
    peep(b, [0.145, 0.57, 0.325], 0.075, { c: '#6a8a3a', turn: 0.4 }); smile(b, 0.42, 0.37, 0.06, '#5a3a2a');
  },
  // 積み石の子。胸と目がともり、頭に花が咲く
  golem(b) {
    const c = '#bdb8c9'; const d = '#9a94ab'; const M = '#9be0d0'; b.add(box(0.72, 0.56, 0.54, 0.2), c, { at: [0, 0.5, 0] }, 'matte', '#d8d4e2'); b.add(box(0.7, 0.5, 0.56, 0.2), c, { at: [0, 1.0, 0.04] }, 'matte', '#e4e0ec'); b.pair(box(0.24, 0.26, 0.3, 0.1), d, { at: [0.2, 0.13, 0.03] }); b.pair(ball(0.17, 16), d, { at: [0.5, 0.68, 0.02] }); b.pair(box(0.28, 0.4, 0.3, 0.13), c, { at: [0.57, 0.38, 0.1] }, 'matte', '#d8d4e2');
    b.add(box(0.5, 0.26, 0.06, 0.08), '#6a6480', { at: [0, 1.0, 0.31] }); b.pair(ball(0.06, 16), '#8ff5e0', { at: [0.12, 1.01, 0.345], size: [1, 1.35, 0.5] }, 'glow'); for (const s of [1, -1]) b.add(ball(0.02, 8), '#ffffff', { at: [s * 0.12 + 0.02, 1.045, 0.37] }, 'glow'); smile(b, 0.94, 0.352, 0.035, '#8ff5e0'); b.pair(ball(0.05, 12), PINK, { at: [0.29, 0.9, 0.315], size: [1.2, 0.7, 0.3] });
    b.pair(ball(0.07, 14), M, { at: [0.07, 0.56, 0.27], size: [1, 1, 0.4] }, 'glow'); b.add(cone(0.118, 0.14, 4), M, { at: [0, 0.545, 0.268], rot: [Math.PI, 0.785, 0], size: [1, 1, 0.3] }, 'glow'); for (let i = 0; i < 7; i++) b.add(ball(0.09 + rnd(i, 3) * 0.05, 12), i % 2 ? '#8fce7a' : '#a8dc8c', { at: [(i - 3) * 0.1, 1.24 + rnd(i, 2) * 0.03, -0.06 + (rnd(i, 5) - 0.5) * 0.24], size: [1.2, 0.6, 1.1] }); b.add(rod(0.014, 0.012, 0.16, 6), '#6fb060', { at: [0.14, 1.26, 0.04] }); flower(b, 0.14, 1.46, 0.05, 0.06, '#ffb3c8', [-0.2, 0, 0]);
  },
  horse(b) {
    const c = '#c98f62'; const d = '#7a5038'; pup(b, { c, d, l: '#ffe2c2', y: 0.62, r: [0.32, 0.3, 0.46], leg: 0.095, head: [0, 1.06, 0.34], hr: 0.33, mz: 0.2, eye: '#6a4030', nose: '#c98a72' }); pricked(b, c, '#f5b4a4', 0.16, 1.3, 0.3, 0.18, 0.085); for (const [y, z, r] of [[1.42, 0.38, 0.13], [1.4, 0.2, 0.15], [1.28, 0.05, 0.15], [1.1, -0.02, 0.14], [0.94, -0.03, 0.12]] as const) b.add(ball(r, 14), d, { at: [0, y, z] }, 'matte', '#a06a48');
    b.add(ball(0.09, 12), '#a06a48', { at: [0.05, 1.33, 0.56], size: [1, 1.1, 0.7] }); b.add(horn([[0, 0.74, -0.52], [0, 0.78, -0.76], [0, 0.36, -0.82]], 0.13, { swell: 0.5, tip: 0.2 }), d, {}, 'matte', '#a06a48'); b.add(ball(0.335, 20), '#f0788a', { at: [0, 0.68, -0.16], size: [1, 0.86, 0.62] }); b.add(ring(0.325, 0.025), '#ffe6b0', { at: [0, 0.67, 0.02], size: [1, 0.9, 1] });
  },
  // 骨の子馬。たてがみは紫の火
  bonehorse(b) {
    const w = '#f6efe2'; pup(b, { c: w, d: '#9a8cc4', l: '#fffaf0', y: 0.62, r: [0.29, 0.27, 0.44], leg: 0.075, head: [0, 1.06, 0.34], hr: 0.32, mz: 0.19, eye: '#a07af0', nose: '#8a78b0' }); pricked(b, w, '#d4c4f5', 0.16, 1.3, 0.3, 0.17, 0.08); for (let i = 0; i < 4; i++) b.add(ring(0.292, 0.028, Math.PI * 1.1), '#d9cfe6', { at: [0, 0.62, 0.1 - i * 0.14], rot: [0, 0, -0.16], size: [1, 0.95, 1] });
    for (const [y, z, r] of [[1.4, 0.34, 0.12], [1.36, 0.14, 0.13], [1.18, 0.02, 0.13], [0.98, -0.02, 0.11]] as const) b.add(horn([[0, y - 0.06, z], [0, y + 0.1, z - 0.08], [0.03, y + 0.2, z - 0.2]], r, { swell: 0.5 }), '#a58af5', {}, 'glow', '#e6dcff'); b.add(horn([[0, 0.74, -0.5], [0, 0.86, -0.74], [0.04, 0.62, -0.9]], 0.12, { swell: 0.5 }), '#a58af5', {}, 'glow', '#e6dcff');
  },
  deer(b) {
    const c = '#dba06c'; pup(b, { c, d: '#8a5f48', l: '#fff0d8', y: 0.58, r: [0.28, 0.27, 0.42], leg: 0.07, head: [0, 1.0, 0.3], hr: 0.32, mz: 0.15, eye: '#6a4434', nose: '#7a4a44' }); b.pair(horn([[0.24, 1.14, 0.26], [0.4, 1.2, 0.24], [0.52, 1.14, 0.22]], 0.09, { flat: 0.45, swell: 0.4, tip: 0.2 }), c); b.pair(ball(0.05, 12), '#f8c4b4', { at: [0.4, 1.18, 0.275], size: [1.4, 0.8, 0.3] }); for (let i = 0; i < 9; i++) b.pair(ball(0.04, 10), '#fff6e4', { at: [0.17 + rnd(i, 2) * 0.07, 0.765 - rnd(i, 2) * 0.09, -0.34 + i * 0.05], size: [1, 0.6, 1] });
    const a = '#c9a478'; b.pair(horn([[0.1, 1.28, 0.26], [0.2, 1.46, 0.22], [0.22, 1.66, 0.24]], 0.042, { tip: 0.6 }), a); b.pair(horn([[0.19, 1.44, 0.22], [0.3, 1.52, 0.26], [0.34, 1.62, 0.28]], 0.034, { tip: 0.6 }), a); flower(b, 0.14, 1.34, 0.42, 0.05, '#ffb3c8', [-0.5, 0.2, 0]); b.add(ball(0.1, 14), '#fff6e4', { at: [0, 0.66, -0.52] });
  },
  // うりぼうの縞と、ちいさな牙
  boar(b) {
    const c = '#b07e5c'; pup(b, { c, d: '#7a5240', l: '#f0cfa8', y: 0.48, r: [0.4, 0.34, 0.5], leg: 0.1, head: [0, 0.68, 0.34], hr: 0.36, mz: 0.19, eye: '#5a3a30', nose: '#f0a090' }); b.add(ball(0.14, 18), '#f5b0a0', { at: [0, 0.6, 0.78], size: [1.15, 0.85, 0.5] }); b.pair(ball(0.026, 10), '#a85f58', { at: [0.05, 0.61, 0.845] }); b.pair(horn([[0.15, 0.5, 0.72], [0.2, 0.53, 0.8], [0.2, 0.64, 0.82]], 0.04, { tip: 0.2 }), IVORY, {}, 'gloss'); pricked(b, c, '#f5b4a4', 0.22, 0.94, 0.28, 0.17, 0.11);
    for (const x of [-0.18, 0, 0.18]) b.add(horn([[x, 0.77 - Math.abs(x) * 0.3, 0.02], [x * 1.1, 0.84 - Math.abs(x) * 0.4, -0.2], [x, 0.7 - Math.abs(x) * 0.3, -0.5]], 0.045, { flat: 0.6, swell: 0.5 }), '#f0d4a8'); b.add(horn([[0, 1.0, 0.38], [0, 1.14, 0.3], [0, 1.16, 0.18]], 0.08), '#7a5240'); b.add(horn([[0, 0.56, -0.58], [0.07, 0.66, -0.68], [0, 0.72, -0.64]], 0.035, { tip: 0.5 }), '#7a5240');
  },
  bear(b) {
    const c = '#a67858'; pup(b, { c, d: '#85593f', l: '#f2d8b4', y: 0.56, r: [0.44, 0.42, 0.5], leg: 0.14, head: [0, 1.0, 0.28], hr: 0.42, mz: 0.2, eye: '#5a3a30' }); rounded(b, c, '#f5c4a8', 0.31, 1.32, 0.22, 0.14); b.add(ball(0.1, 14), c, { at: [0, 0.62, -0.6] }); b.add(ball(0.2, 18), '#fff0d0', { at: [0, 0.66, 0.34], size: [1.2, 0.5, 0.5] }); b.add(ball(0.12, 14), '#ffc24a', { at: [0.5, 0.18, 0.42], size: [1, 1.05, 1] }, 'gloss'); b.add(rod(0.09, 0.09, 0.05, 14), '#fff0d0', { at: [0.5, 0.28, 0.42] });
  },
  snowwolf(b) { wolf(b, '#dcebfa', '#a8c8ea', '#ffffff', '#4a90e0'); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; for (let j = 0; j < 3; j++) b.add(rod(0.012, 0.012, 0.16, 6).translate(0, -0.08, 0), '#a8e0ff', { at: [Math.cos(a) * 0.62, 0.5 + i * 0.22, Math.sin(a) * 0.4], rot: [0, 0, j * 1.047] }, 'glow'); } b.add(ring(0.25, 0.07), '#7cc0f0', { at: [0, 0.56, 0.2], rot: [1.2, 0, 0], size: [1, 1, 0.8] }); },
  // 花の咲く、まるい甲羅
  turtle(b) {
    const c = '#8fd0a0'; b.add(new THREE.SphereGeometry(0.58, 30, 16, 0, Math.PI * 2, 0, Math.PI / 2), '#c99a6a', { at: [0, 0.26, -0.1], size: [1, 0.92, 1.04] }, 'gloss', '#edc994'); b.add(ring(0.57, 0.075), '#f5deb0', { at: [0, 0.27, -0.1], rot: [Math.PI / 2, 0, 0], size: [1, 1.04, 1] }); for (const [x, y, z, r] of [[0, 0.79, -0.1, 0.15], [0.33, 0.6, 0.02, 0.12], [-0.33, 0.6, 0.02, 0.12], [0.26, 0.62, -0.38, 0.12], [-0.26, 0.62, -0.38, 0.12], [0, 0.66, 0.2, 0.11]] as const) b.add(ball(r, 14), '#e0b47c', { at: [x, y - r * 0.35, z], size: [1, 0.5, 1] }, 'gloss');
    for (const z of [0.3, -0.48]) b.pair(ball(0.16, 16), c, { at: [0.44, 0.13, z], size: [1.05, 0.8, 1.2] }, 'gloss'); b.add(ball(0.09, 12), c, { at: [0, 0.16, -0.72], size: [0.8, 0.7, 1.3] }, 'gloss'); b.add(horn([[0, 0.28, 0.36], [0, 0.4, 0.5], [0, 0.56, 0.54]], 0.16, { tip: 0.9 }), c, {}, 'gloss'); b.add(ball(0.29, 24), c, { at: [0, 0.68, 0.58], size: [1.08, 0.96, 1] }, 'gloss', '#c4efc0'); peep(b, [0.145, 0.71, 0.82], 0.072, { c: '#3f7a5a', turn: 0.45 }); smile(b, 0.58, 0.87, 0.06); flower(b, -0.1, 0.85, -0.14, 0.07, '#ffb3c8', [-0.9, 0, 0]); flower(b, 0.13, 0.83, -0.26, 0.05, '#fff0f6', [-0.9, 0, 0]);
  },
  lizard(b) {
    const c = '#9c8fe0'; b.add(horn([[0, 0.3, 0.3], [0, 0.34, 0.0], [0.05, 0.26, -0.4], [0.24, 0.16, -0.74], [0.06, 0.16, -1.0]], 0.27, { swell: 0.25, seg: 22, tip: 0.06 }), c, {}, 'gloss', '#c9c0f5'); b.add(ball(0.24, 18), '#fff0dc', { at: [0, 0.25, 0.1], size: [0.9, 0.75, 1.3] }, 'gloss'); for (const z of [0.26, -0.28]) { b.pair(horn([[0.18, 0.24, z], [0.36, 0.22, z + 0.06], [0.42, 0.06, z + 0.1]], 0.085, { tip: 0.8 }), c, {}, 'gloss'); b.pair(ball(0.09, 12), c, { at: [0.43, 0.05, z + 0.14], size: [1.1, 0.55, 1.2] }, 'gloss'); }
    b.add(ball(0.33, 26), c, { at: [0, 0.6, 0.42], size: [1.16, 0.88, 1] }, 'gloss', '#c9c0f5'); b.add(ball(0.2, 20), '#d9d0fa', { at: [0, 0.5, 0.64], size: [1.3, 0.66, 0.8] }, 'gloss'); peep(b, [0.18, 0.67, 0.69], 0.085, { c: '#e0a030', turn: 0.45 }); smile(b, 0.5, 0.8, 0.075); for (let i = 0; i < 6; i++) b.add(cone(0.075 - i * 0.006, 0.15 - i * 0.012, 8), '#7fe0d4', { at: [Math.max(0, i - 4) * 0.06, [0.88, 0.84, 0.62, 0.58, 0.5, 0.4][i]!, [0.42, 0.24, 0.04, -0.14, -0.32, -0.48][i]!], rot: [-0.3 - i * 0.05, 0, 0] }, 'gloss', '#c8fff4');
  },
  // ころんとした鷲の子
  eagle(b) {
    const c = '#a87850'; b.add(ball(0.42, 26), c, { at: [0, 0.5, -0.06], size: [1, 1.0, 0.98] }, 'matte', '#c99a70'); b.add(ball(0.34, 22), '#fff0d8', { at: [0, 0.46, 0.1], size: [0.94, 1, 0.94] }); b.add(ball(0.35, 26), IVORY, { at: [0, 0.98, 0.08], size: [1.06, 0.96, 1] }); b.add(horn([[0, 0.96, 0.38], [0, 0.95, 0.54], [0, 0.86, 0.58]], 0.095, { tip: 0.15 }), '#ffb83a', {}, 'gloss'); peep(b, [0.16, 1.02, 0.385], 0.078, { c: '#e09a28', turn: 0.4 }); b.pair(horn([[0.08, 1.16, 0.38], [0.16, 1.18, 0.36], [0.24, 1.14, 0.3]], 0.022, { swell: 0.4 }), c); for (const [x, r] of [[0, 0.1], [0.07, 0.08], [-0.07, 0.08]] as const) b.add(horn([[x, 1.28, 0.1], [x * 1.4, 1.42, 0.04], [x * 2, 1.48, -0.08]], r * 0.8), IVORY);
    for (let i = 0; i < 4; i++) b.pair(horn([[0.34, 0.72 - i * 0.05, -0.04], [0.56 + i * 0.01, 0.74 - i * 0.13, -0.08 - i * 0.02], [0.74 - i * 0.05, 0.84 - i * 0.2, -0.12 - i * 0.04]], 0.12, { flat: 0.45, tip: 0.5 }), i % 2 ? '#8a5f40' : c, {}, 'matte', '#e0b890'); for (let i = -1; i <= 1; i++) b.add(horn([[0, 0.34, -0.38], [i * 0.1, 0.3, -0.54], [i * 0.18, 0.32, -0.68]], 0.09, { flat: 0.5, tip: 0.7 }), IVORY); for (let i = -1; i <= 1; i++) b.pair(ball(0.045, 10), '#ffb83a', { at: [0.16 + i * 0.06, 0.035, 0.18], size: [0.9, 0.8, 1.7] });
  },
  // 火をふく子竜
  drake(b) {
    const c = '#6cc4b4'; const l = '#fff0c4'; b.add(ball(0.4, 26), c, { at: [0, 0.48, -0.04], size: [0.98, 1.08, 1] }, 'gloss', '#a8e6d4'); b.add(ball(0.34, 22), l, { at: [0, 0.44, 0.1], size: [0.84, 1.02, 0.96] }, 'gloss'); b.add(horn([[0, 0.3, -0.3], [0.08, 0.16, -0.62], [0.3, 0.2, -0.82], [0.42, 0.38, -0.8]], 0.2, { tip: 0.1, seg: 16 }), c, {}, 'gloss', '#a8e6d4'); b.pair(ball(0.14, 14), c, { at: [0.22, 0.1, 0.1], size: [1, 0.75, 1.35] }, 'gloss'); b.pair(horn([[0.32, 0.6, 0.12], [0.45, 0.54, 0.24], [0.42, 0.5, 0.36]], 0.085, { tip: 0.7 }), c, {}, 'gloss');
    b.add(ball(0.37, 28), c, { at: [0, 1.04, 0.12], size: [1.08, 0.95, 1] }, 'gloss', '#a8e6d4'); b.add(ball(0.2, 20), '#b4ecd8', { at: [0, 0.93, 0.4], size: [1.3, 0.72, 0.8] }, 'gloss'); b.pair(ball(0.02, 8), '#3f8a7c', { at: [0.07, 0.99, 0.545] }); smile(b, 0.9, 0.565, 0.075); peep(b, [0.18, 1.1, 0.42], 0.088, { c: '#f08a30', turn: 0.42 }); b.pair(horn([[0.17, 1.32, 0.06], [0.24, 1.46, 0.0], [0.22, 1.58, -0.04]], 0.065, { tip: 0.15 }), IVORY, {}, 'gloss', '#ffd9a0');
    b.pair(plate([[0, 0], [0.14, 0.34], [0.46, 0.44], [0.42, 0.2], [0.36, 0.06], [0.24, 0.02], [0.14, -0.08]], 0.03, 0.014, true), '#ff9a8a', { at: [0.24, 0.66, -0.26], rot: [-0.1, 0.4, 0] }, 'matte', '#ffc8a8'); for (const [y, z, r] of [[1.42, 0.06, 0.07], [1.3, -0.16, 0.08], [1.06, -0.26, 0.08], [0.74, -0.42, 0.085], [0.48, -0.46, 0.075]] as const) b.add(cone(r, r * 1.9, 8), l, { at: [0, y - 0.02, z], rot: [-0.6, 0, 0] }, 'gloss'); b.add(horn([[0, 0, 0], [0.03, 0.09, 0], [-0.01, 0.2, 0]], 0.06, { swell: 0.5 }), '#ff9a3c', { at: [0.43, 0.4, -0.8] }, 'glow', '#ffe38a');
  },
  // 布をかぶったような影の子
  shade(b) {
    const c = '#6a5a9c'; b.add(turned([[0, 0.1], [0.5, 0.08], [0.52, 0.14], [0.44, 0.34], [0.42, 0.66], [0.4, 0.92], [0.26, 1.16], [0, 1.24]], undefined, 34), c, {}, 'matte', '#a796dc'); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; b.add(ball(0.14, 14), i % 2 ? c : '#7768ac', { at: [Math.cos(a) * 0.42, 0.12, Math.sin(a) * 0.42], size: [1, 0.9, 1] }); } b.add(horn([[0, 1.18, 0], [0.06, 1.36, -0.05], [0.22, 1.4, -0.08]], 0.11, { tip: 0.1 }), '#a796dc'); b.pair(horn([[0.36, 0.66, 0.1], [0.54, 0.64, 0.28], [0.56, 0.76, 0.38]], 0.1, { tip: 0.65 }), '#8a7ac0');
    b.pair(ball(0.088, 18), '#fff6c8', { at: [0.15, 0.82, 0.375], rot: [0, 0.35, 0], size: [0.95, 1.3, 0.35] }, 'glow'); b.pair(ball(0.036, 12), '#4a3a78', { at: [0.155, 0.81, 0.405], size: [0.9, 1.4, 0.3] }); b.add(ball(0.06, 14), '#3a2c60', { at: [0, 0.64, 0.415], size: [1.1, 0.8, 0.3] }, 'gloss'); b.add(ball(0.03, 10), '#ff9ab0', { at: [0, 0.615, 0.43], size: [1.1, 0.7, 0.3] }); b.pair(ball(0.06, 12), '#ff9ac4', { at: [0.27, 0.68, 0.335], rot: [0, 0.65, 0], size: [1.2, 0.7, 0.3] }); for (let i = 0; i < 3; i++) b.add(ball(0.05 - i * 0.01, 10), '#c4b4f5', { at: [0.5 + i * 0.06, 1.0 + i * 0.16, -0.1] }, 'glow');
  },
  // 花びらの口から、大きな一つ目がのぞく主
  maw(b) {
    const c = '#8c6cc0'; b.add(ball(0.66, 28), c, { at: [0, 0.34, 0], size: [1.12, 0.62, 1] }, 'matte', '#b89ae0'); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283 + 0.35; b.add(horn([[Math.cos(a) * 0.46, 0.5, Math.sin(a) * 0.46], [Math.cos(a) * 0.68, 0.72, Math.sin(a) * 0.66], [Math.cos(a) * 0.66, 0.96, Math.sin(a) * 0.64]], 0.18, { flat: 0.45, tip: 0.3, swell: 0.3 }), i % 2 ? '#e886b4' : '#f2a0c4', {}, 'matte', '#ffd6e6'); }
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; b.add(cone(0.06, 0.15, 8), IVORY, { at: [Math.cos(a) * 0.4, 0.58, Math.sin(a) * 0.4], rot: [Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3] }, 'gloss'); } b.add(ball(0.46, 32), IVORY, { at: [0, 1.0, 0.04] }, 'gloss'); b.add(ball(0.27, 26), '#a05ad8', { at: [0, 1.0, 0.41], size: [1, 1.1, 0.5] }, 'gloss', '#5a2a90'); b.add(ball(0.14, 20), INK, { at: [0, 1.01, 0.52], size: [0.95, 1.2, 0.4] }, 'gloss'); b.add(ball(0.075, 14), '#ffffff', { at: [0.1, 1.13, 0.55], size: [1, 1, 0.5] }, 'glow'); b.add(ball(0.035, 12), '#ffffff', { at: [-0.1, 0.88, 0.54], size: [1, 1, 0.5] }, 'glow');
    b.add(new THREE.SphereGeometry(0.485, 28, 10, 0, Math.PI * 2, 0, Math.PI * 0.3), '#b89ae0', { at: [0, 1.01, 0.03], rot: [-0.1, 0, 0] }); for (const x of [-0.16, 0, 0.16]) b.add(horn([[x, 1.38, 0.28], [x * 1.3, 1.43, 0.37], [x * 1.5, 1.47, 0.38]], 0.03), '#5a3f80'); b.pair(ball(0.09, 14), PINK, { at: [0.36, 0.84, 0.3], rot: [0, 0.8, 0], size: [1.2, 0.7, 0.3] }); b.add(cone(0.1, 0.18, 6), '#ffd76a', { at: [0, 1.46, -0.04] }, 'gloss'); b.pair(cone(0.07, 0.13, 6), '#ffd76a', { at: [0.13, 1.43, -0.04], rot: [0, 0, -0.35] }, 'gloss');
    for (const [x, z, h] of [[0.74, 0.3, 0.52], [-0.76, 0.24, 0.6]] as const) { b.add(horn([[x * 0.7, 0.2, z * 0.8], [x * 1.1, h * 0.6, z], [x, h, z + 0.12]], 0.1, { tip: 0.7 }), c, {}, 'matte', '#b89ae0'); b.add(ball(0.09, 14), '#f2a0c4', { at: [x, h + 0.03, z + 0.13] }); }
  },
};

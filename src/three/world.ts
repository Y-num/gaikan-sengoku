/** 土地ごとの色と光、建物、粒の演出。地図・戦場・タイトルで同じものを使う */
import * as THREE from 'three';
import { Builder, ball, box, cone, facet, horn, mixColor, plate, ring, rnd, rod, toGroup, turned, type V3 } from './kit';
import type { Terrain } from '../saga/places';

type B = Builder;
/** 地面2色、崖、その地の光 */
export interface Land { a: string; b: string; rock: string; sky: string; mist: string; sun: string; sunK: number; from: V3; fill: string; fillK: number }
export const LAND: Record<Terrain, Land> = {
  plain: { a: '#8fa06a', b: '#a9ad74', rock: '#8c857c', sky: '#cfd9d9', mist: '#eef1ee', sun: '#fff0d8', sunK: 2.3, from: [-4, 8, 5], fill: '#dfeaf0', fillK: 1.0 },
  swamp: { a: '#75896f', b: '#8b9a7c', rock: '#6f7670', sky: '#b9c9c6', mist: '#dfe8e4', sun: '#eef4e6', sunK: 1.8, from: [-3, 9, 4], fill: '#cfe2e0', fillK: 1.1 },
  port: { a: '#b9a888', b: '#a89a80', rock: '#8a7f78', sky: '#3f4a68', mist: '#8b93b4', sun: '#ffd2a0', sunK: 1.9, from: [5, 6, 5], fill: '#7f8fc4', fillK: 1.05 },
  forest: { a: '#5e8a5c', b: '#79a064', rock: '#6f6a5c', sky: '#a9c4b4', mist: '#d8e8da', sun: '#fff3c8', sunK: 2.2, from: [-5, 8, 3], fill: '#bfe0c8', fillK: 0.95 },
  mine: { a: '#8f8a92', b: '#a39c9c', rock: '#6f6a76', sky: '#b4b6c2', mist: '#dcdce4', sun: '#fff0e2', sunK: 1.9, from: [4, 8, 4], fill: '#ccd0e4', fillK: 0.95 },
  gorge: { a: '#c08a62', b: '#cf9f74', rock: '#a35c40', sky: '#e6c3a4', mist: '#f6e2cc', sun: '#ffe0b0', sunK: 2.3, from: [5, 7, 3], fill: '#ffe2cc', fillK: 0.9 },
  cathedral: { a: '#d5c9b4', b: '#c4b89f', rock: '#a89684', sky: '#e8a682', mist: '#f8d8bc', sun: '#ffc890', sunK: 2.4, from: [-6, 5, 4], fill: '#f0b8b0', fillK: 0.95 },
  castle: { a: '#6d6a80', b: '#7d7890', rock: '#4c4860', sky: '#2c2c48', mist: '#6c6a96', sun: '#cfd4ff', sunK: 2.0, from: [-4, 9, 3], fill: '#6f68a8', fillK: 1.1 },
  snow: { a: '#dfe7ee', b: '#cbd8e4', rock: '#7f8c9c', sky: '#b8c8da', mist: '#eaf1f8', sun: '#eef4ff', sunK: 2.0, from: [-5, 7, 4], fill: '#c4d6f0', fillK: 1.05 },
  abyss: { a: '#4a3f5c', b: '#594a68', rock: '#33283f', sky: '#1c1628', mist: '#5c4472', sun: '#ffcfd8', sunK: 2.0, from: [4, 9, 3], fill: '#8a5aa8', fillK: 1.15 },
};

/* ───── 部品 ───── */
/** 反りのある四方屋根 */
export const hip = (w: number, d: number, h: number) => facet(new THREE.LatheGeometry([[0.74, -0.04], [0.76, 0], [0.5, 0.3], [0.28, 0.66], [0.1, 0.98], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y! * h)), 4, Math.PI / 4)).scale(w, 1, d);
export const rock = (s: number, seed: number) => { const g = new THREE.IcosahedronGeometry(s, 1); const p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const k = 0.8 + 0.4 * rnd(Math.round(p.getX(i) * 40) + seed, Math.round(p.getY(i) * 40) + Math.round(p.getZ(i) * 40) * 7); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.8, p.getZ(i) * k); } return facet(g); };
export function house(b: B, x: number, z: number, w: number, h: number, wall: string, roof: string, ry = 0, lit = true) { const q = (dx: number, dz: number): V3 => [x + dx * Math.cos(ry) + dz * Math.sin(ry), 0, z - dx * Math.sin(ry) + dz * Math.cos(ry)]; b.add(box(w, h, w * 0.86, 0.01), wall, { at: [x, h / 2, z], rot: [0, ry, 0] }); b.add(hip(w * 1.12, w, w * 0.62), roof, { at: [x, h, z], rot: [0, ry, 0] }); if (lit) for (const s of [-1, 1]) { const p = q(s * w * 0.22, w * 0.435); b.add(box(w * 0.17, h * 0.3, 0.012, 0.003), '#ffd48a', { at: [p[0], h * 0.55, p[2]], rot: [0, ry, 0] }, 'glow'); } }
const stake = (b: B, x: number, z: number, h: number, c = '#8a6a4c') => b.add(rod(0.035, 0.03, h, 6), c, { at: [x, 0, z] }).add(cone(0.032, 0.07, 6), mixColor(c, '#ffffff', 0.25), { at: [x, h, z] });
function crenels(b: B, x: number, y: number, z: number, w: number, d: number, c: string) { const n = Math.max(2, Math.round(w / 0.11)); for (let i = 0; i <= n; i++) for (const s of [-1, 1]) b.add(box(0.055, 0.07, 0.05, 0.006), c, { at: [x - w / 2 + (w * i) / n, y + 0.03, z + (s * d) / 2] }); }

/* ───── 8拠点の建物。中心が原点、正面が +z、半径ほぼ 1 に収める ───── */
export const SITES: Record<Terrain, (b: B) => void> = {
  // 崩れかけの石垣と青い屋根の櫓
  plain(b) {
    b.add(facet(new THREE.CylinderGeometry(0.4, 0.5, 0.3, 4, 1).rotateY(Math.PI / 4)), '#9b968e', { at: [-0.1, 0.15, -0.22], size: [1.1, 1, 1] }); b.add(box(0.5, 0.26, 0.42, 0.01), '#efe9dc', { at: [-0.1, 0.42, -0.22] }); b.add(hip(0.68, 0.6, 0.2), '#3c5a80', { at: [-0.1, 0.54, -0.22] }); b.add(box(0.34, 0.2, 0.28, 0.01), '#efe9dc', { at: [-0.1, 0.78, -0.22] }); b.add(hip(0.5, 0.44, 0.27), '#3c5a80', { at: [-0.1, 0.87, -0.22] }); for (const x of [-0.24, 0.04]) b.add(box(0.07, 0.1, 0.012, 0.003), '#ffd48a', { at: [x, 0.42, -0.005] }, 'glow'); b.add(box(0.06, 0.08, 0.012, 0.003), '#ffd48a', { at: [-0.1, 0.78, -0.075] }, 'glow');
    for (let i = 0; i < 15; i++) { const a = 0.35 + i * 0.165; if (i === 6 || i === 7 || i === 11) continue; stake(b, Math.cos(a + 0.35) * 0.82 - 0.02, Math.sin(a + 0.35) * 0.74, 0.2 + rnd(i, 3) * 0.09); } house(b, 0.52, -0.3, 0.24, 0.16, '#d8c9ac', '#6d5a48', -0.4); b.add(rock(0.09, 3), '#a39d94', { at: [-0.62, 0.02, 0.12] });
  },
  // 杭の上の小屋と桟橋、舟
  swamp(b) {
    for (const [x, z] of [[-0.42, -0.42], [0.06, -0.42], [-0.42, -0.02], [0.06, -0.02]] as const) b.add(rod(0.03, 0.03, 0.32, 6), '#5f5044', { at: [x, 0, z] }); b.add(box(0.66, 0.045, 0.58, 0.01), '#8b7058', { at: [-0.18, 0.32, -0.22] }); b.add(box(0.44, 0.24, 0.36, 0.01), '#cdbf9f', { at: [-0.18, 0.46, -0.24] }); b.add(hip(0.64, 0.56, 0.3), '#7a5a7a', { at: [-0.18, 0.58, -0.24] }); b.add(box(0.1, 0.14, 0.012, 0.003), '#ffd48a', { at: [-0.18, 0.45, -0.055] }, 'glow');
    b.add(turned([[0, 0], [0.34, 0.002], [0.38, 0.008], [0.36, 0.012], [0, 0.014]]), '#8fb0ac', { at: [0.5, -0.004, 0.36], size: [1, 1, 0.8] }, 'gloss'); for (let i = 0; i < 7; i++) b.add(box(0.2, 0.022, 0.085, 0.006), i % 2 ? '#8b7058' : '#9a7e64', { at: [0.16 + i * 0.03, 0.06, 0.02 + i * 0.095] });
    b.add(horn([[-0.2, 0.05, 0], [0, 0, 0], [0.22, 0.06, 0]], 0.075, { tip: 0.3, swell: 0.4 }), '#6d4c38', { at: [0.62, 0.02, 0.4], rot: [0, 0.6, 0] }); b.add(rod(0.012, 0.012, 0.34, 5), '#5f5044', { at: [0.62, 0.04, 0.4] }); b.add(ball(0.045, 10), '#ffcf7a', { at: [0.62, 0.38, 0.4] }, 'glow'); for (let i = 0; i < 26; i++) { const a = rnd(i, 1) * 6.3; const r = 0.6 + rnd(i, 2) * 0.24; b.add(rod(0.008, 0.004, 0.14 + rnd(i, 4) * 0.12, 4), i % 3 ? '#7f9364' : '#b0a878', { at: [Math.cos(a) * r, 0, Math.sin(a) * r], rot: [rnd(i, 5) * 0.3, 0, rnd(i, 6) * 0.3] }); }
  },
  // 灯台と、提灯の並ぶ歓楽街
  port(b) {
    house(b, -0.42, -0.4, 0.36, 0.3, '#f0dfc0', '#c8643c', 0.2); house(b, 0.02, -0.46, 0.34, 0.44, '#e8cfa8', '#a84a5c', -0.05); house(b, -0.6, 0.04, 0.28, 0.2, '#f0dfc0', '#d99a3c', 0.5); house(b, 0.0, 0.04, 0.26, 0.2, '#e4c79c', '#c8643c', -0.3);
    b.add(rod(0.13, 0.085, 0.72, 14), '#f7f2e8', { at: [0.54, 0, -0.3] }); for (const y of [0.16, 0.42]) b.add(rod(0.122 - y * 0.05, 0.112 - y * 0.05, 0.12, 14), '#c23b32', { at: [0.54, y, -0.3], size: [1.04, 1, 1.04] }); b.add(ball(0.08, 12), '#ffe39a', { at: [0.54, 0.79, -0.3] }, 'glow'); b.add(cone(0.13, 0.15, 12), '#3e4a6a', { at: [0.54, 0.86, -0.3] });
    b.add(horn([[-0.62, 0.42, 0.3], [-0.2, 0.32, 0.36], [0.24, 0.42, 0.34]], 0.006, { tip: 1 }), '#5a4636'); for (const [x, z] of [[-0.62, 0.3], [0.24, 0.34]] as const) b.add(rod(0.016, 0.014, 0.42, 6), '#5a4636', { at: [x, 0, z] }); for (let i = 0; i < 5; i++) b.add(ball(0.045, 10), i % 2 ? '#ff8a5a' : '#ffcf6a', { at: [-0.5 + i * 0.15, 0.31 - Math.sin((i + 0.6) / 5 * Math.PI) * 0.03, 0.32 + Math.sin(i / 4 * Math.PI) * 0.035], size: [1, 1.15, 1] }, 'glow'); for (const [x, z, s] of [[0.44, 0.2, 0.1], [0.56, 0.26, 0.08], [0.5, 0.09, 0.08]] as const) b.add(box(s, s, s, 0.01), '#a37c52', { at: [x, s / 2, z], rot: [0, x * 3, 0] }); b.add(rod(0.05, 0.05, 0.12, 10), '#7a5438', { at: [0.62, 0, 0.12] });
  },
  // 大樹と赤い鳥居
  forest(b) {
    b.add(rod(0.15, 0.09, 0.62, 9), '#6b4d38', { at: [-0.12, 0, -0.32] }); for (const [x, y, z, r] of [[-0.12, 0.88, -0.32, 0.4], [0.18, 0.72, -0.26, 0.26], [-0.44, 0.7, -0.24, 0.27], [-0.1, 1.16, -0.36, 0.25]] as const) b.add(ball(r, 14), '#3f7a50', { at: [x, y, z], size: [1, 0.82, 1] }, 'matte', '#8fbf6a'); for (const s of [-1, 1]) b.add(horn([[s * 0.08, 0.1, 0], [s * 0.2, 0.03, 0.06], [s * 0.32, 0, 0.1]], 0.06), '#6b4d38', { at: [-0.12, 0, -0.32] });
    b.pair(rod(0.032, 0.028, 0.4, 8), '#c23b22', { at: [0.17, 0, 0.3] }); b.add(horn([[-0.29, 0.46, 0.3], [0, 0.42, 0.3], [0.29, 0.46, 0.3]], 0.034, { tip: 1 }), '#c23b22'); b.add(box(0.42, 0.03, 0.03, 0.006), '#c23b22', { at: [0, 0.33, 0.3] }); for (const [x, z] of [[-0.24, 0.42], [0.27, 0.42]] as const) { b.add(rod(0.03, 0.03, 0.1, 6), '#a8a498', { at: [x, 0, z] }); b.add(box(0.075, 0.05, 0.075, 0.01), '#ffd48a', { at: [x, 0.125, z] }, 'glow'); b.add(hip(0.09, 0.09, 0.05), '#8b877c', { at: [x, 0.15, z] }); }
  },
  // 地から突き出た魔王の肋骨と坑道
  mine(b) {
    b.add(rock(0.42, 5), '#7d7784', { at: [-0.06, 0.08, -0.4], size: [1.35, 1.1, 0.9] }); b.add(rock(0.25, 8), '#8c8692', { at: [0.42, 0.04, -0.42] }); b.add(rock(0.2, 2), '#7d7784', { at: [-0.58, 0.03, -0.26] }); b.add(box(0.22, 0.24, 0.1, 0.02), '#17141c', { at: [-0.06, 0.12, -0.03] }); b.pair(box(0.04, 0.28, 0.05, 0.006), '#8a6748', { at: [0.13, 0.14, 0.02] }); b.add(box(0.05, 0.28, 0.05, 0.006), '#8a6748', { at: [-0.21, 0.14, 0.02] }); b.add(box(0.36, 0.05, 0.06, 0.006), '#9c7654', { at: [-0.06, 0.29, 0.02] });
    for (let i = 0; i < 4; i++) { const z = -0.44 + i * 0.22; const k = 1 - Math.abs(i - 1.2) * 0.12; for (const s of [-1, 1]) b.add(horn([[s * 0.72, -0.02, z], [s * 0.78, 0.46 * k, z - 0.02], [s * 0.42, 0.92 * k, z - 0.03], [s * 0.12, 0.98 * k, z]], 0.058, { tip: 0.3, seg: 12 }), '#ebe3d0', {}, 'gloss'); } b.add(horn([[0, 0.98, -0.62], [0, 1.0, -0.2], [0, 0.86, 0.32]], 0.05, { tip: 0.4 }), '#e2d8c2', {}, 'gloss');
    for (const s of [-1, 1]) b.add(box(0.016, 0.016, 0.5, 0.004), '#6a6a72', { at: [-0.06 + s * 0.06, 0.012, 0.3] }, 'metal'); b.add(box(0.17, 0.1, 0.22, 0.02), '#6d5a4c', { at: [-0.06, 0.1, 0.36] }); b.add(rock(0.07, 6), '#efe8d6', { at: [-0.06, 0.17, 0.36] }); b.add(ball(0.03, 8), '#ffcf7a', { at: [0.16, 0.27, 0.06] }, 'glow');
  },
  // 赤い崖にはさまれた関所
  gorge(b) {
    for (const s of [-1, 1]) { b.add(rock(0.36, 4 + s), '#b5694a', { at: [s * 0.6, 0.22, -0.26], size: [0.85, 1.9, 1] }); b.add(rock(0.22, 7 + s), '#c47a56', { at: [s * 0.72, 0.1, 0.1], size: [0.9, 1.5, 0.9] }); b.add(box(0.2, 0.66, 0.24, 0.01), '#d9b08a', { at: [s * 0.27, 0.33, -0.14] }); b.add(hip(0.3, 0.32, 0.18), '#8e2f2a', { at: [s * 0.27, 0.67, -0.14] }); b.add(plate([[-0.05, 0.13], [0.05, 0.13], [0.05, -0.12], [0, -0.17], [-0.05, -0.12]], 0.008, 0.002), '#c8372c', { at: [s * 0.27, 0.42, -0.01] }); }
    b.add(box(0.4, 0.2, 0.18, 0.01), '#d9b08a', { at: [0, 0.48, -0.14] }); crenels(b, 0, 0.58, -0.14, 0.34, 0.16, '#d9b08a'); b.add(box(0.33, 0.38, 0.06, 0.006), '#6b4632', { at: [0, 0.19, -0.13] }); for (const y of [0.1, 0.27]) b.add(box(0.34, 0.03, 0.075, 0.004), '#3b3a40', { at: [0, y, -0.13] }, 'metal'); for (const s of [-1, 1]) { b.add(rod(0.02, 0.016, 0.28, 6), '#5a4636', { at: [s * 0.3, 0, 0.26] }); b.add(horn([[0, 0, 0], [0.01, 0.07, 0], [-0.01, 0.15, 0]], 0.045, { swell: 0.5 }), '#ff7a2c', { at: [s * 0.3, 0.28, 0.26] }, 'glow', '#ffd36a'); }
  },
  // 双塔の白い聖堂。奥の大塔の頂に聖火
  cathedral(b) {
    const w = '#f6efe2'; const r = '#b8452f'; b.add(box(0.5, 0.42, 0.72, 0.01), w, { at: [0, 0.21, -0.24] }); b.add(plate([[-0.3, 0], [0.3, 0], [0, 0.32]], 0.74, 0), r, { at: [0, 0.42, -0.24] }); for (const s of [-1, 1]) { b.add(box(0.2, 0.76, 0.2, 0.01), w, { at: [s * 0.29, 0.38, 0.12] }); b.add(cone(0.155, 0.44, 4), r, { at: [s * 0.29, 0.76, 0.12], rot: [0, Math.PI / 4, 0] }); b.add(ball(0.025, 8), '#e0b04c', { at: [s * 0.29, 1.21, 0.12] }, 'metal'); b.add(box(0.055, 0.17, 0.012, 0.004), '#ffc06a', { at: [s * 0.29, 0.56, 0.226] }, 'glow'); for (const z of [-0.12, -0.34]) b.add(box(0.08, 0.3, 0.09, 0.01), '#e6dcc8', { at: [s * 0.29, 0.15, z] }); }
    b.add(ring(0.085, 0.016), '#e0b04c', { at: [0, 0.48, 0.13] }, 'metal'); b.add(ball(0.08, 14), '#ff9a4a', { at: [0, 0.48, 0.12], size: [1, 1, 0.12] }, 'glow'); b.add(box(0.14, 0.22, 0.02, 0.006), '#6b3a2a', { at: [0, 0.11, 0.125] }); b.add(rod(0.17, 0.13, 1.0, 8), w, { at: [0, 0, -0.48] }); b.add(turned([[0.06, 0], [0.18, 0.05], [0.2, 0.1], [0, 0.08]]), '#e0b04c', { at: [0, 1.0, -0.48] }, 'metal'); b.add(horn([[0, 0, 0], [0.03, 0.16, 0], [-0.04, 0.42, 0]], 0.11, { swell: 0.7 }), '#ff6a2c', { at: [0, 1.06, -0.48] }, 'glow', '#ffd36a'); for (let i = 0; i < 4; i++) b.add(box(0.5 - i * 0.05, 0.03, 0.09, 0.004), '#e6dcc8', { at: [0, 0.06 - i * 0.016, 0.26 + i * 0.07] });
  },
  // 棺の形の門を持つ黒鉄の城
  castle(b) {
    const k = '#4a4660'; const d = '#2f2c42'; const r = '#6a4fa8'; b.add(facet(new THREE.CylinderGeometry(0.62, 0.74, 0.24, 8)), '#5a5670', { at: [0, 0.12, -0.18] }); b.add(box(0.52, 0.62, 0.42, 0.01), k, { at: [0, 0.54, -0.24] }); b.add(hip(0.72, 0.6, 0.2), r, { at: [0, 0.85, -0.24] }); b.add(box(0.32, 0.24, 0.27, 0.01), k, { at: [0, 1.08, -0.24] }); b.add(hip(0.5, 0.44, 0.34), r, { at: [0, 1.19, -0.24] }); b.add(cone(0.03, 0.2, 6), '#cfa04a', { at: [0, 1.5, -0.24] }, 'metal');
    for (const [x, z, h] of [[-0.52, -0.46, 0.8], [0.52, -0.46, 0.8], [-0.5, 0.18, 0.56], [0.5, 0.18, 0.56]] as const) { b.add(rod(0.13, 0.105, h, 8), k, { at: [x, 0.1, z] }); b.add(cone(0.165, 0.38, 8), r, { at: [x, 0.1 + h, z] }); b.add(box(0.035, 0.1, 0.012, 0.003), '#c79bff', { at: [x, h * 0.72, z + 0.115] }, 'glow'); }
    const cof = (s: number): [number, number][] => [[-0.1 * s, 0.24 * s], [0.1 * s, 0.24 * s], [0.16 * s, 0.1 * s], [0.09 * s, -0.24 * s], [-0.09 * s, -0.24 * s], [-0.16 * s, 0.1 * s]]; b.add(plate(cof(1.15), 0.06), '#cfa04a', { at: [0, 0.5, -0.02] }, 'metal'); b.add(plate(cof(0.92), 0.08), d, { at: [0, 0.5, -0.02] }); for (const x of [-0.17, 0.17]) b.add(box(0.045, 0.13, 0.012, 0.003), '#c79bff', { at: [x, 0.7, -0.025] }, 'glow'); b.add(box(0.06, 0.1, 0.012, 0.003), '#c79bff', { at: [0, 1.08, -0.1] }, 'glow'); for (let i = 0; i < 9; i++) { const a = 0.3 + i * 0.32; b.add(cone(0.025, 0.17, 5), '#8b87a0', { at: [Math.cos(a) * 0.78, 0.02, Math.sin(a) * 0.66], rot: [0.25 * Math.sin(a), 0, -0.25 * Math.cos(a)] }, 'metal'); }
  },
  // 雪をかぶった社と氷柱
  snow(b) {
    b.add(rock(0.46, 4), '#8a98a8', { at: [-0.1, 0.06, -0.46], size: [1.4, 1.2, 0.8] }, 'matte', '#f2f7fc'); b.add(box(0.62, 0.1, 0.5, 0.01), '#6b5a50', { at: [0, 0.1, -0.1] }); b.add(box(0.46, 0.34, 0.36, 0.01), '#8a6a54', { at: [0, 0.32, -0.12] }); b.add(hip(0.86, 0.72, 0.34), '#eef4fa', { at: [0, 0.49, -0.12] }); b.add(box(0.13, 0.2, 0.014, 0.003), '#ffd48a', { at: [0, 0.27, 0.066] }, 'glow'); for (let i = 0; i < 7; i++) b.add(cone(0.02, 0.1 + rnd(i, 3) * 0.08, 5), '#bfe6ff', { at: [-0.33 + i * 0.11, 0.5, 0.2], rot: [Math.PI, 0, 0] }, 'gloss');
    for (const [x, z, h] of [[-0.66, -0.12, 0.62], [0.62, -0.34, 0.84], [0.76, 0.06, 0.44], [-0.5, 0.2, 0.32]] as const) b.add(facet(new THREE.ConeGeometry(0.11, h, 5)), '#a8daf6', { at: [x, h / 2, z], rot: [0, x * 5, x * 0.16] }, 'gloss', '#f0fbff'); for (const s of [-1, 1]) { b.add(box(0.1, 0.2, 0.1, 0.01), '#8b97a4', { at: [s * 0.36, 0.1, 0.36] }); b.add(box(0.08, 0.06, 0.08, 0.01), '#ffd48a', { at: [s * 0.36, 0.23, 0.36] }, 'glow'); b.add(hip(0.15, 0.15, 0.07), '#eef4fa', { at: [s * 0.36, 0.26, 0.36] }); }
  },
  // 地の底で脈打つ、巨大な心臓の祭壇
  abyss(b) {
    b.add(facet(new THREE.CylinderGeometry(0.56, 0.72, 0.16, 7)), '#33283f', { at: [0, 0.08, -0.14] }); b.add(facet(new THREE.CylinderGeometry(0.4, 0.5, 0.14, 7)), '#46365a', { at: [0, 0.23, -0.14] }); b.add(ball(0.27, 18), '#a8304a', { at: [0, 0.72, -0.14], size: [1, 1.16, 0.92] }, 'gloss', '#e85a5a'); b.add(ball(0.15, 14), '#ff7a5a', { at: [0.02, 0.74, 0.05], size: [1, 1.2, 0.5] }, 'glow', '#ffd08a'); for (const s of [-1, 1]) b.add(horn([[s * 0.12, 0.92, -0.16], [s * 0.3, 1.14, -0.2], [s * 0.2, 1.4, -0.3]], 0.07, { tip: 0.5 }), '#7a2a44', {}, 'gloss');
    for (let i = 0; i < 6; i++) { const a = 0.52 + i * 1.047; b.add(horn([[Math.cos(a) * 0.76, 0, -0.14 + Math.sin(a) * 0.68], [Math.cos(a) * 0.86, 0.62, -0.14 + Math.sin(a) * 0.76], [Math.cos(a) * 0.36, 1.04, -0.14 + Math.sin(a) * 0.32]], 0.075, { tip: 0.12 }), '#241c30', {}, 'gloss', '#6a4a80'); } for (let i = 0; i < 5; i++) { const a = i * 1.256; b.add(horn([[Math.cos(a) * 0.5, 0.17, -0.14 + Math.sin(a) * 0.46], [Math.cos(a) * 0.3, 0.42, -0.14 + Math.sin(a) * 0.28], [Math.cos(a) * 0.1, 0.52, -0.14 + Math.sin(a) * 0.1]], 0.035), '#7a2a44', {}, 'gloss'); }
  },
};
/** 旗。持ち主の色で染める */
export function banner(b: B, c: string, at: V3, h = 0.95, s = 1) { b.add(rod(0.016 * s, 0.013 * s, h, 7), '#4a3f3a', { at }); b.add(ball(0.03 * s, 10), '#d9a94a', { at: [at[0], at[1] + h, at[2]] }, 'metal'); b.add(box(0.26 * s, 0.018 * s, 0.018 * s, 0.004), '#4a3f3a', { at: [at[0] + 0.11 * s, at[1] + h - 0.05 * s, at[2]] }); b.add(plate([[0, 0], [0.22 * s, 0], [0.22 * s, -0.42 * s], [0.11 * s, -0.36 * s], [0, -0.42 * s]], 0.01, 0.002), c, { at: [at[0] + 0.012, at[1] + h - 0.06 * s, at[2]] }); b.add(ball(0.05 * s, 12), '#fbf6ec', { at: [at[0] + 0.12 * s, at[1] + h - 0.21 * s, at[2]], size: [1, 1, 0.22] }); }

/* ───── 粒 ───── */
interface Puff { p: THREE.Vector3; v: THREE.Vector3; g: number; life: number; max: number; r: number; grow: number; c: THREE.Color }
/** 小さな玉の煙・火の粉・火花。まとめて1回で描く */
export class Puffs {
  readonly mesh: THREE.InstancedMesh; private list: Puff[] = []; private m = new THREE.Matrix4(); private s = new THREE.Vector3(); private q = new THREE.Quaternion();
  constructor(private cap = 260) { this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ toneMapped: false }), cap); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.setColorAt(0, new THREE.Color()); }
  emit(x: number, y: number, z: number, colors: readonly string[], n: number, o: { spread?: number; speed?: number; up?: number; g?: number; r?: number; life?: number; grow?: number } = {}) {
    for (let i = 0; i < n && this.list.length < this.cap; i++) { const a = Math.random() * 6.283; const k = (o.speed ?? 1) * (0.35 + Math.random()); const sp = o.spread ?? 0.2; const life = (o.life ?? 0.7) * (0.6 + Math.random() * 0.7); this.list.push({ p: new THREE.Vector3(x + (Math.random() - 0.5) * sp, y + (Math.random() - 0.5) * sp, z + (Math.random() - 0.5) * sp), v: new THREE.Vector3(Math.cos(a) * k, (o.up ?? 0.8) * (0.4 + Math.random()), Math.sin(a) * k), g: o.g ?? 2, life, max: life, r: (o.r ?? 0.06) * (0.5 + Math.random() * 0.8), grow: o.grow ?? 0, c: new THREE.Color(colors[Math.floor(Math.random() * colors.length)]) }); }
  }
  step(dt: number) {
    this.list = this.list.filter((q) => (q.life -= dt) > 0); this.list.forEach((q, i) => { q.v.y -= q.g * dt; q.p.addScaledVector(q.v, dt); const u = q.life / q.max; const r = q.r * (1 + q.grow * (1 - u)) * Math.min(1, u * 2.2); this.mesh.setMatrixAt(i, this.m.compose(q.p, this.q, this.s.setScalar(r))); this.mesh.setColorAt(i, q.c); });
    this.mesh.count = this.list.length; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}
export const solid = (make: (b: B) => void, shade = 0) => { const b = new Builder(shade); make(b); return toGroup(b.merged()); };
export const freeGroup = (g: THREE.Object3D) => g.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose(); });

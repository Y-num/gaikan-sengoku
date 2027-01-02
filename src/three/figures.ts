/**
 * 駒の設計。実物の人に近い頭身の、塗装した小さな彫像。人の目鼻は作らず、兜・頭巾・襟巻き・前髪でおおい、形と素材で見分ける。
 * 正面は +z、足元が y=0、背はおよそ 1.8。
 */
import * as THREE from 'three';
import { Builder, ball, blades, box, coat, cone, drape, hairCap, hoodShell, horn, mixColor, plate, ring, rnd, rod, sleeve, toGroup, turned, type Finish, type Parts, type V3 } from './kit';
import { HY, animeFace, bangs, cowl, helm, scarf, shade, type Helm } from './headgear';
import { GRAIN, Sculpt } from './sculpt';
import { MONSTERS, SEAT } from './monsters';
import { warpOf } from './gait';
import { bake } from './pixelBake';
import { bakedMesh, buildPixelSpriteMesh, hasPixelSprite, mountedMesh, type Model } from './pixelSprite';
import { figOf } from '../saga/people';
import { DYES, PAINTS, TINTS } from '../saga/make';
import type { Look } from '../saga/types';
export type ClassId = 'guard' | 'sword' | 'lancer' | 'archer' | 'mage' | 'rogue' | 'priest' | 'beast' | 'gunner';

const INK = '#1f2126'; const BONE = '#dccfb4'; const IVORY = '#e9e1d0'; const GOLD = '#c8994a'; const IRON = '#5b6068'; const WOOD = '#6b4a32'; const RED = '#a52a22'; const HIDE = '#4a3324'; const FLESH = '#cb9a7a';
type B = Builder;
/** 暗い色が白茶けないよう、その色のまま明るくする */
const LIGHT = (c: string, k = 0.2) => { const a = new THREE.Color(c); const f = (v: number) => Math.min(1, v + (Math.min(1, v * 2.6 + 0.03) - v) * k); return `#${a.setRGB(f(a.r), f(a.g), f(a.b)).getHexString()}`; }; const DARK = (c: string, k = 0.4) => mixColor(c, '#15161d', k);

/* ───── 体 ───── */
/** 獣の背にまたがる姿勢で作るか */
let riding = false;
/** 両脚と靴。loose は布のゆとり、stance は足の開き */
function legs(b: B, c: string, o: { boot?: string; top?: number; loose?: number; w?: number; stance?: number; f?: Finish; plate?: string } = {}) {
  const w = o.w ?? 1; const z = o.loose ?? 0; const st = o.stance ?? 0.05; const top = o.top ?? 0.4; const g = new Sculpt(0.021); const bt = new Sculpt(0.017); const boot = o.boot ?? HIDE; g.ball([0, 0.94, -0.005], [0.165 * w + z * 0.4, 0.12, 0.125 * w + z * 0.3], c, { k: 0.05 });
  for (const s of [1, -1] as const) {
    const k = s > 0 ? 0.07 : -0.05; const hip: V3 = [s * 0.092 * w, 0.9, 0]; const knee: V3 = riding ? [s * 0.34, 0.8, 0.2] : [s * (0.11 * w + st * 0.6), 0.5, 0.035 + k]; const ank: V3 = riding ? [s * 0.36, 0.4, 0.06] : [s * (0.12 * w + st), 0.11, k * 1.1 - 0.02]; const mid = (a: V3, e: V3, t: number): V3 => [a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t, a[2] + (e[2] - a[2]) * t]; const cf = mid(knee, ank, 0.32); const low = mid(knee, ank, Math.min(0.97, (0.5 - top) / 0.39 + 0.16));
    g.limb([[...hip, 0.098 * w + z * 0.6], [...mid(hip, knee, 0.45), 0.086 * w + z * 0.9], [...knee, 0.061 * w + z], [cf[0], cf[1], cf[2] - 0.018, 0.06 * w + z * 1.1], [...low, 0.046 * w + z * 1.1]], c, { k: 0.05 });
    const sh = mid(knee, ank, Math.max(0.1, (0.5 - top) / 0.39)); bt.limb([[...sh, 0.07 * w], [...mid(sh, ank, 0.5), 0.062 * w], [...ank, 0.05]], boot, { k: 0.02 }); bt.limb([[ank[0], ank[1] - 0.03, ank[2] - 0.035, 0.046], [ank[0] + s * 0.012, ank[1] - 0.048, ank[2] + 0.06, 0.044], [ank[0] + s * 0.028, ank[1] - 0.064, ank[2] + 0.145, 0.034]], boot, { k: 0.03 }); bt.block([ank[0] + s * 0.012, ank[1] - 0.1, ank[2] + 0.05], [0.05, 0.012, 0.125], '#17130f', { rot: [0, s * 0.14, 0], k: 0.008, round: 0.01 }); b.add(ring(0.073 * w, 0.011, Math.PI * 2, 20), DARK(boot, 0.35), { at: sh, rot: [Math.PI / 2, 0, 0] }, 'leather');
    if (o.plate) { const p = new Sculpt(0.016); const a = mid(knee, ank, 0.14); const q = mid(knee, ank, 0.86); p.limb([[a[0], a[1], a[2] + 0.02, 0.066 * w], [...mid(a, q, 0.35), 0.069 * w], [q[0], q[1], q[2] + 0.014, 0.05]], o.plate, { k: 0.01 }); p.ball([knee[0], knee[1], knee[2] + 0.045], [0.056, 0.062, 0.04], LIGHT(o.plate, 0.12), { k: 0.012 }); b.add(p.geo(), '', {}, 'metal'); }
  }
  b.add(g.geo({ rough: 0.009, freq: 13 }), '', {}, o.f ?? 'cloth'); b.add(bt.geo({ rough: 0.003, freq: 20 }), '', {}, 'leather');
}
/** 胴。服や素肌の下地 */
function torso(b: B, c: string, o: { w?: number; belly?: number; f?: Finish; skin?: string } = {}) {
  const w = o.w ?? 1; const g = new Sculpt(0.021); const q = o.belly ?? 0; g.ball([0, 1.29, 0], [0.172 * w, 0.17, 0.118 * w], c, { k: 0.06 }).ball([0, 1.08, 0.02 * q], [0.142 * w + q * 0.05, 0.17, 0.108 * w + q * 0.07], c, { k: 0.07 }).ball([0, 0.97, 0], [0.155 * w, 0.1, 0.12 * w], c, { k: 0.05 }); g.both((s) => { g.ball([s * 0.072 * w, 1.33, 0.072 * w], [0.082 * w, 0.06, 0.05 * w], c, { k: 0.04 }).ball([s * 0.165 * w, 1.42, -0.004], [0.066 * w, 0.06, 0.06 * w], c, { k: 0.05 }); g.limb([[s * 0.03, 1.5, -0.015, 0.05 * w], [s * 0.13 * w, 1.45, -0.012, 0.05 * w]], c, { k: 0.05 }); });
  if (o.f === 'matte') { g.both((s) => { for (let i = 0; i < 3; i++) g.ball([s * 0.036 * w, 1.2 - i * 0.062, 0.1 * w - i * 0.003], [0.033 * w, 0.03, 0.018], c, { k: 0.018 }); }); } g.limb([[0, 1.44, -0.012, 0.055 * w], [0, 1.58, 0.01, 0.05]], o.skin ?? FLESH, { k: 0.02 }); b.add(g.geo({ rough: o.f === 'matte' ? 0.002 : 0.008, freq: 12 }), '', {}, o.f ?? 'cloth');
}
interface ArmOpt { c: string; glove?: string; r?: number; f?: Finish; /** 広い袖 */ wide?: number; cuff?: string; /** 前腕の当て板 */ plate?: string; w?: number }
/** 腕。肩と手の位置からひじを決め、こぶしを彫る */
function arm(b: B, side: 1 | -1, hand: V3, o: ArmOpt) {
  const r = o.r ?? 1; const S = new THREE.Vector3(side * 0.19 * (o.w ?? 1), 1.415, 0); const H = new THREE.Vector3(...hand); const L1 = 0.285; const L2 = 0.265; const d = H.clone().sub(S); const len = Math.min(d.length(), (L1 + L2) * 0.985); d.normalize(); H.copy(S).addScaledVector(d, len); const a = (L1 * L1 - L2 * L2 + len * len) / (2 * len); const e = Math.sqrt(Math.max(0, L1 * L1 - a * a)); const pole = new THREE.Vector3(side * 0.55, -0.75, -0.6); pole.addScaledVector(d, -pole.dot(d)).normalize(); const E = S.clone().addScaledVector(d, a).addScaledVector(pole, e); const P = (v: THREE.Vector3, k: number): [number, number, number, number] => [v.x, v.y, v.z, k]; const mid = (p: THREE.Vector3, q: THREE.Vector3, t: number) => p.clone().lerp(q, t);
  const g = new Sculpt(0.018); g.limb([P(S, 0.062 * r), P(mid(S, E, 0.45), 0.056 * r), P(E, 0.043 * r)], o.c, { k: 0.02 }); g.limb([P(E, 0.043 * r), P(mid(E, H, 0.3), 0.046 * r), P(mid(E, H, 0.9), 0.031 * r)], o.c, { k: 0.03 }); b.add(g.geo({ rough: o.f === 'matte' || o.f === 'metal' ? 0.002 : 0.007, freq: 15 }), '', {}, o.f ?? 'cloth');
  if (o.wide) b.add(sleeve([P(mid(S, E, 0.55), 0.066 * r), P(E, 0.085 * r), P(mid(E, H, 0.5), 0.07 + o.wide * 0.6), P(mid(E, H, 0.93).add(new THREE.Vector3(0, -o.wide * 0.35, 0)), 0.06 + o.wide)], { depth: 0.16, flat: 0.72, seed: side }), o.c, {}, o.f ?? 'cloth');
  if (o.plate) { const p = new Sculpt(0.015); p.limb([P(mid(E, H, 0.1), 0.054 * r), P(mid(E, H, 0.4), 0.055 * r), P(mid(E, H, 0.84), 0.041 * r)], o.plate, { k: 0.01 }); p.ball([E.x, E.y, E.z], 0.056 * r, LIGHT(o.plate, 0.1), { k: 0.01 }); b.add(p.geo(), '', {}, 'metal'); } if (o.cuff) { const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), H.clone().sub(E).normalize()); const x = new THREE.Euler().setFromQuaternion(q, 'YXZ'); const m = mid(E, H, 0.84); b.add(ring(0.039 * r, 0.011, Math.PI * 2, 18), o.cuff, { at: [m.x, m.y, m.z], rot: [x.x, x.y, x.z] }, 'leather'); }
  // こぶし
  const f = new Sculpt(0.0105); const c = o.glove ?? FLESH; f.ball([H.x, H.y, H.z], [0.032 * r, 0.038 * r, 0.035 * r], c, { k: 0.012 }); for (let i = 0; i < 4; i++) { const y = H.y + (0.026 - i * 0.0175) * r; f.limb([[H.x + side * 0.024 * r, y, H.z + 0.012, 0.0115 * r], [H.x + side * 0.014 * r, y, H.z + 0.037 * r, 0.0115 * r], [H.x - side * 0.014 * r, y, H.z + 0.034 * r, 0.0105 * r]], c, { k: 0.004, fine: 2 }); } f.limb([[H.x - side * 0.016 * r, H.y + 0.012 * r, H.z, 0.012 * r], [H.x - side * 0.018 * r, H.y + 0.036 * r, H.z + 0.03 * r, 0.0105 * r]], c, { k: 0.006, fine: 2 }); b.add(f.geo(), '', {}, o.glove ? 'leather' : 'skin');
}
type Prof = readonly (readonly [number, number])[];
/** 裾の長い衣。腰から下のひだと、前の開き */
function skirt(b: B, c: string, o: { hem?: number; y0?: number; y1?: number; waist?: number; folds?: number; depth?: number; open?: number; trim?: string; lining?: string; f?: Finish; seed?: number; tip?: string } = {}) {
  const y0 = o.y0 ?? 0.1; const y1 = o.y1 ?? 1.06; const h = o.hem ?? 0.32; const w = o.waist ?? 0.158; const p: Prof = [[h, y0], [h * 0.9 + w * 0.06, y0 + (y1 - y0) * 0.28], [h * 0.64 + w * 0.34, y0 + (y1 - y0) * 0.62], [w * 1.08, y0 + (y1 - y0) * 0.9], [w, y1]]; const a = o.open ?? 0; const q = { folds: o.folds ?? 9, depth: o.depth ?? 0.24, from: a, arc: Math.PI * 2 - a * 2, squash: 0.8, seed: o.seed ?? 1, hem: 0.006, seg: 120, rows: 20 };
  b.add(drape(p, q), c, {}, o.f ?? 'cloth', o.tip ?? LIGHT(c, 0.05)); if (o.lining || a) b.add(drape(p.map(([x, y]) => [x - 0.011, y + 0.003] as const), q), o.lining ?? DARK(c), {}, 'cloth'); if (o.trim) b.add(drape([[h * 1.004 + 0.005, y0 - 0.002], [h * 0.985 + 0.005, y0 + 0.03]], { ...q, rows: 2, span: 0.03 / (y1 - y0) }), o.trim, {}, 'silk');
}
/** 背中の外套。肩から落ち、裾で深く波打つ */
function cape(b: B, c: string, o: { w?: number; y0?: number; lining?: string; trim?: string; seed?: number; f?: Finish } = {}) {
  const w = o.w ?? 0.38; const y0 = o.y0 ?? 0.12; const p: Prof = [[w, y0], [w * 0.92, 0.45], [w * 0.74, 0.85], [0.235, 1.24], [0.2, 1.4], [0.095, 1.485]]; const q = { folds: 9, depth: 0.3, from: Math.PI * 0.56, arc: Math.PI * 0.88, squash: 0.98, seed: o.seed ?? 2, hem: 0.012, seg: 80, rows: 22 }; b.add(drape(p, q), c, { at: [0, 0, -0.03] }, o.f ?? 'cloth', LIGHT(c, 0.05)); b.add(drape(p.map(([x, y]) => [x - 0.014, y + 0.002] as const), q), o.lining ?? DARK(c, 0.5), { at: [0, 0, -0.03] }, 'silk'); if (o.trim) b.add(drape([[w * 1.005 + 0.004, y0 - 0.002], [w * 0.99 + 0.005, y0 + 0.036]], { ...q, rows: 2, span: 0.03 }), o.trim, { at: [0, 0, -0.03] }, 'silk');
}
/** 帯と留め金。腰の小物もここで下げる */
function belt(b: B, c: string, o: { y?: number; r?: number; t?: number; buckle?: string; pouch?: boolean; f?: Finish } = {}) {
  const y = o.y ?? 1.04; const r = o.r ?? 0.162; const t = o.t ?? 0.024; b.add(turned([[r - 0.01, -t], [r + 0.008, -t], [r + 0.011, 0], [r + 0.008, t], [r - 0.01, t]], undefined, 40, 2), c, { at: [0, y, 0], size: [1, 1, 0.8] }, o.f ?? 'leather'); if (o.buckle) { b.add(ring(0.025, 0.006, Math.PI * 2, 18), o.buckle, { at: [0, y, r * 0.8 + 0.014], size: [1.15, 1, 1] }, 'metal'); b.add(box(0.006, 0.045, 0.006, 0.002), o.buckle, { at: [0.004, y, r * 0.8 + 0.017] }, 'metal'); }
  if (o.pouch) for (const [a, s] of [[0.95, 1], [-1.15, 0.85]] as const) { b.add(box(0.07 * s, 0.075 * s, 0.038, 0.014), HIDE, { at: [Math.sin(a) * (r + 0.02), y - 0.055, Math.cos(a) * (r * 0.8 + 0.02)], rot: [0, a, 0] }, 'leather'); b.add(box(0.074 * s, 0.03 * s, 0.043, 0.01), DARK(HIDE, 0.3), { at: [Math.sin(a) * (r + 0.022), y - 0.028, Math.cos(a) * (r * 0.8 + 0.022)], rot: [0, a, 0] }, 'leather'); b.add(ball(0.006, 8), GOLD, { at: [Math.sin(a) * (r + 0.045), y - 0.046, Math.cos(a) * (r * 0.8 + 0.045)] }, 'metal'); }
}
/** 前に重ねる布や帯。腰から垂らす */
function tabard(b: B, c: string, o: { w?: number; y0?: number; y1?: number; r0?: number; r1?: number; trim?: string; back?: boolean } = {}) { const w = o.w ?? 0.34; const y0 = o.y0 ?? 0.34; const y1 = o.y1 ?? 1.05; for (const at of o.back ? [0, Math.PI] : [0]) { const p: Prof = [[o.r0 ?? 0.26, y0], [(o.r0 ?? 0.26) * 0.8 + 0.03, (y0 + y1) / 2], [o.r1 ?? 0.176, y1]]; const q = { from: at - w, arc: w * 2, folds: 11, depth: 0.1, squash: 0.84, seg: 24, rows: 12 }; b.add(drape(p, q), c, {}, 'cloth'); if (o.trim) b.add(drape([[p[0]![0] + 0.003, y0], [p[0]![0] * 0.985 + 0.003, y0 + 0.035]], { ...q, rows: 2, span: 0.05 }), o.trim, {}, 'silk'); } }
/** 鋼の胴。胸の張りと腰のくびれ、縁の金具 */
function cuirass(b: B, c: string, o: { w?: number; trim?: string; fem?: boolean; f?: Finish } = {}) {
  const w = o.w ?? 1; const g = new Sculpt(0.017); g.ball([0, 1.29, 0.006], [0.188 * w, 0.17, 0.14 * w], c, { k: 0.05 }).ball([0, 1.13, 0.004], [0.158 * w, 0.14, 0.122 * w], c, { k: 0.06 }); g.both((s) => g.ball([s * 0.075 * w, 1.315, 0.078 * w], [0.083 * w, 0.072, 0.064 * w], c, { k: 0.03 })); g.limb([[0, 1.43, 0.11 * w, 0.02], [0, 1.26, 0.148 * w, 0.018], [0, 1.08, 0.122 * w, 0.014]], LIGHT(c, 0.1), { k: 0.022 }); g.block([0, 0.9, 0], [0.3, 0.125, 0.3], c, { cut: true, k: 0.012 }); g.block([0, 1.6, 0.0], [0.1, 0.12, 0.3], c, { cut: true, k: 0.02 }); b.add(g.geo(), '', {}, o.f ?? 'metal'); const t = o.trim ?? DARK(c, 0.2); b.add(ring(0.155 * w, 0.0115, Math.PI * 2, 44), t, { at: [0, 1.032, 0.002], rot: [Math.PI / 2, 0, 0], size: [1, 0.8, 1] }, 'metal'); b.add(ring(0.085, 0.01, Math.PI * 2, 30), t, { at: [0, 1.462, 0.012], rot: [Math.PI / 2 - 0.16, 0, 0], size: [1, 0.86, 1] }, 'metal'); for (let i = 0; i < 6; i++) for (const s of [1, -1]) b.add(ball(0.0062, 8), t, { at: [s * 0.1 * w * Math.cos(i * 0.1), 1.4 - i * 0.062, (0.118 - Math.abs(i - 1.5) * 0.004) * w + 0.008] }, 'metal');
}
/** 肩当て。板を重ねて鋲で留める */
function pads(b: B, c: string, o: { r?: number; x?: number; n?: number; trim?: string; f?: Finish } = {}) {
  const r = o.r ?? 0.1; const x = o.x ?? 0.205; const n = o.n ?? 4; for (let i = n - 1; i >= 0; i--) { const k = 1 - i * 0.045; const at: V3 = [x + i * 0.021, 1.425 - i * 0.045, 0]; const rot: V3 = [0, 0, -0.5 - i * 0.12]; b.pair(new THREE.SphereGeometry(r * k, 26, 9, 0, Math.PI * 2, 0, Math.PI * 0.44), i ? mixColor(c, '#1a1c24', 0.05 + i * 0.05) : c, { at, rot, size: [1, 0.8, 1.12] }, o.f ?? 'metal'); const e = Math.PI * 0.44; const t = new THREE.Vector3(0, r * k * Math.cos(e) * 0.8, 0).applyEuler(new THREE.Euler(0, 0, rot[2])); b.pair(ring(r * k * Math.sin(e), 0.0055, Math.PI * 2, 30).rotateX(Math.PI / 2), o.trim ?? LIGHT(c, 0.16), { at: [at[0] + t.x, at[1] + t.y, 0], rot, size: [1, 1, 1.12] }, 'metal'); } b.pair(ball(0.011, 10), o.trim ?? GOLD, { at: [x + 0.03, 1.425 + r * 0.72, 0] }, 'metal');
}
/** 草摺。小札をひもで綴じた板を腰のまわりに下げる */
function tassets(b: B, c: string, o: { n?: number; len?: number; lace?: string; f?: Finish; r?: number; rows?: number } = {}) {
  const n = o.n ?? 7; const rows = o.rows ?? 4; const len = o.len ?? 0.28; const r = o.r ?? 0.172; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + Math.PI / n; const w = ((Math.PI * 2 * (r + 0.03)) / n) * 0.94; for (let j = 0; j < rows; j++) { const t = (j + 0.5) / rows; const d = r + 0.012 + t * 0.085; const y = 1.03 - t * len; const k = w * (1 + t * 0.24); b.add(box(k, len / rows + 0.016, 0.013, 0.005), j % 2 ? c : LIGHT(c, 0.07), { at: [Math.sin(a) * d, y, Math.cos(a) * d * 0.84], rot: [-0.3, a, 0] }, o.f ?? 'metal'); if (o.lace) for (const u of [-0.3, 0, 0.3]) b.add(box(0.008, len / rows * 0.62, 0.006, 0.002), o.lace, { at: [Math.sin(a) * (d + 0.01) + Math.cos(a) * k * u, y + 0.006, Math.cos(a) * (d * 0.84 + 0.01) - Math.sin(a) * k * u], rot: [-0.3, a, 0] }, 'cloth'); } }
}
/** 毛皮。根元の暗い細い毛を、輪に沿って外と下へ流す */
function fur(b: B, c: string, o: { y?: number; r?: number; l?: number; n?: number; sq?: number; tip?: string; down?: number; thick?: number; from?: number; arc?: number } = {}) {
  const A = new THREE.Color(c); const T = new THREE.Color(o.tip ?? LIGHT(c, 0.3)); const r = o.r ?? 0.125; const y = o.y ?? 1.46; const l = o.l ?? 0.1; const th = o.thick ?? 0.035; const from = o.from ?? 0; const arc = o.arc ?? Math.PI * 2; if (arc > 6) b.add(ring(r, th, Math.PI * 2, 34), DARK(c, 0.3), { at: [0, y, 0], rot: [Math.PI / 2, 0, 0], size: [1, o.sq ?? 0.84, 1] }, 'fur');
  b.add(blades(o.n ?? 560, (i) => { const a = from + arc * rnd(i, 1); const e = (rnd(i, 2) - 0.25) * 2.3; const x = Math.sin(a); const z = Math.cos(a); const R = r + Math.cos(e) * th; return { p: [x * R, y + Math.sin(e) * th, z * R * (o.sq ?? 0.84)], d: [x * (0.5 + Math.cos(e)) + (rnd(i, 3) - 0.5) * 0.7, Math.sin(e) * 0.9 - (o.down ?? 0.7), z * (0.5 + Math.cos(e)) + (rnd(i, 4) - 0.5) * 0.7], l: l * (0.6 + rnd(i, 5) * 0.7), w: 0.0065, bend: 0.35, c: A.clone().lerp(T, rnd(i, 6)), root: 0.3 }; }), '', {}, 'fur');
}

/* ───── 頭 ───── */
const HEAD = new THREE.Matrix4().makeTranslation(0, 1.648, 0.014).multiply(new THREE.Matrix4().makeScale(0.395, 0.43, 0.41)).multiply(new THREE.Matrix4().makeTranslation(0, -HY, 0));
const ANIME_HEAD = new THREE.Matrix4().makeTranslation(0, 1.654, 0.018).multiply(new THREE.Matrix4().makeScale(0.425, 0.455, 0.43)).multiply(new THREE.Matrix4().makeTranslation(0, -HY, 0));
/** 頭は大きな原型で組み、体に合う大きさへ縮めて載せる */
function head(b: B, f: (b: B) => void) { const k = b.mute; const d = b.dim; b.warp = HEAD; b.mute = 0.34; b.dim = d * 0.82; f(b); b.warp = null; b.mute = k; b.dim = d; }
/** 2D立ち絵に合わせた素顔・髪用の頭部変換。肌・瞳・髪色がくすまないよう鮮やかさを保つ */
function animeHead(b: B, f: (b: B) => void) { const k = b.mute; const d = b.dim; b.warp = ANIME_HEAD; b.mute = 0.06; b.dim = d * 0.98; f(b); b.warp = null; b.mute = k; b.dim = d; }
/** 兜をかぶっている間は、兜の上に髪が出ないようにする */
let helmed = false;
const skullcap = (b: B, c: string, k = 1.04, back = 0, f: Finish = 'hair', open?: number) => helmed ? b : b.add(f === 'metal' || open ? hoodShell(0.3, open) : hairCap(0.3), c, { at: [0, HY + 0.02, -0.025 - back], size: [1.04 * k, 1.12 * k, 1.03 * k] }, f);
/** 毛束。太い束ではなく、ずらした細い束を重ねて髪の流れを出す */
function locks(b: B, c: string, list: readonly (readonly [V3, V3, V3, number])[], tip?: string, both = false) {
  const n = 7; for (const [li, [p, q, r, w]] of list.filter(([p]) => !helmed || p[2] < 0).entries()) for (const s of both ? [1, -1] : [1]) for (let i = 0; i < n; i++) { const k = (a: number) => (rnd(li * 17 + i, a + (s > 0 ? 0 : 9)) - 0.5) * 2; const u = w * 0.62; const m = (v: V3, e: number, z: number): V3 => [s * (v[0] + k(z) * u * e), v[1] + k(z + 1) * u * e * 0.5 - (e > 0.7 ? Math.abs(k(z + 2)) * w * 0.55 : 0), v[2] + k(z + 3) * u * e * 0.8]; b.add(horn([m(p, 0.6, 1), m(q, 0.7, 11), m(r, 0.75, 21)], w * (0.5 + 0.16 * rnd(i, li)), { flat: 0.5, tip: 0.04, seg: 9 }), i % 3 ? c : DARK(c, 0.1), {}, 'hair', tip && i % 2 ? tip : undefined); }
}
const ears = (b: B, c: string, inner: string, x = 0.17, h = 0.26, w = 0.1, y = HY + 0.24) => { b.pair(horn([[0, 0, 0], [0.02, h * 0.55, 0], [0.05, h, -0.02]], w, { flat: 0.5 }), c, { at: [x, y, -0.02], rot: [0, 0, -0.14] }, 'fur'); b.pair(horn([[0, 0, 0], [0.02, h * 0.45, 0], [0.04, h * 0.8, -0.01]], w * 0.6, { flat: 0.4 }), inner, { at: [x, y + 0.015, 0.03], rot: [0.05, 0, -0.14] }, 'fur'); };
/** 頭のまわりの毛。たてがみや襟に使う */
function fluff(b: B, c: string, r: number, y: number, n = 16, s = 0.075) { const A = new THREE.Color(c); const T = new THREE.Color(DARK(c, 0.25)); b.add(blades(n * 24, (i) => { const a = rnd(i, 1) * 6.283; return { p: [Math.cos(a) * r, y + (rnd(i, 2) - 0.5) * s, Math.sin(a) * r * 0.9], d: [Math.cos(a) + (rnd(i, 3) - 0.5) * 0.8, rnd(i, 4) - 0.75, Math.sin(a) + (rnd(i, 5) - 0.5) * 0.8], l: s * (1.6 + rnd(i, 6) * 1.6), w: 0.016, bend: 0.4, c: A.clone().lerp(T, rnd(i, 7)), root: 0.35 }; }), '', {}, 'fur'); }

/* ───── 得物 ───── */
/** 剣。o は握りの位置、刃は局所の上向き */
function blade(b: B, o: V3, rot: V3, len: number, c = '#c9d0d8', guard = GOLD, w = 0.034, grip = INK, curve = 0) {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rot[0], rot[1], rot[2], 'YXZ')).setPosition(...o); const put = (g: THREE.BufferGeometry, col: string, f: Finish) => b.add(g.applyMatrix4(m), col, {}, f);
  put(rod(0.0135, 0.0125, 0.19, 12).translate(0, -0.1, 0), grip, 'leather'); for (let i = 0; i < 7; i++) put(ring(0.0138, 0.0028, Math.PI * 2, 12).rotateX(Math.PI / 2 + (i % 2 ? 0.4 : -0.4)).translate(0, -0.085 + i * 0.026, 0), LIGHT(grip, 0.16), 'cloth'); put(ball(0.018, 12).scale(1, 0.8, 1).translate(0, -0.108, 0), guard, 'metal'); put(box(w * 4.4, 0.017, 0.02, 0.005).translate(0, 0.095, 0), guard, 'metal'); for (const q of [-1, 1]) put(ball(0.013, 10).translate(q * w * 2.2, 0.095, 0), guard, 'metal'); put(box(w * 1.1, 0.024, 0.016, 0.004).translate(0, 0.11, 0), guard, 'metal');
  const n = 14; const pos: number[] = []; const idx: number[] = []; for (let i = 0; i <= n; i++) { const t = i / n; const x = curve * t * t; const k = (w / 2) * (1 - t * 0.28) * (i === n ? 0.02 : t > 0.9 ? 0.72 : 1); const y = 0.1 + len * t; pos.push(x - k, y, 0, x - k * 0.1, y, 0.0068, x + k, y + (i === n ? -0.0 : 0), 0, x - k * 0.1, y, -0.0068); if (i < n) for (let j = 0; j < 4; j++) { const a = i * 4 + j; const e = i * 4 + ((j + 1) % 4); idx.push(a, e, a + 4, e, e + 4, a + 4); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const q = g.toNonIndexed(); q.computeVertexNormals(); put(q, c, 'metal');
}
function pole(b: B, o: V3, h: number, c: string, rot: V3 = [0, 0, 0], r = 0.0145) { b.add(rod(r, r, h, 12), c, { at: o, rot }, 'wood'); }
/** 槍の穂 */
function tip(b: B, at: V3, k = 1, c = '#c9d0d8', trim = GOLD) { b.add(new THREE.OctahedronGeometry(1).toNonIndexed(), c, { at: [at[0], at[1] + 0.13 * k, at[2]], size: [0.034 * k, 0.15 * k, 0.011 * k] }, 'metal'); b.add(rod(0.019, 0.014, 0.07 * k, 12), trim, { at: [at[0], at[1] - 0.045 * k, at[2]] }, 'metal'); b.add(ring(0.018, 0.005, Math.PI * 2, 16), trim, { at: [at[0], at[1] - 0.045 * k, at[2]], rot: [Math.PI / 2, 0, 0] }, 'metal'); }
function shield(b: B, o: V3, w: number, h: number, c: string, trim: string, emblem: (b: B, o: V3) => void) { const s: [number, number][] = [[-w / 2, h * 0.45], [0, h * 0.52], [w / 2, h * 0.45], [w * 0.48, -h * 0.16], [0, -h * 0.52], [-w * 0.48, -h * 0.16]]; b.add(plate(s, 0.026, 0.01), trim, { at: o }, 'metal'); b.add(plate(s.map(([x, y]) => [x * 0.88, y * 0.9]), 0.03, 0.006), c, { at: [o[0], o[1], o[2] + 0.008] }, 'leather'); for (let i = 0; i < s.length; i++) { const [x, y] = s[i]!; const [u, v] = s[(i + 1) % s.length]!; for (const t of [0.12, 0.38, 0.62, 0.88]) b.add(ball(0.0085, 8), LIGHT(trim, 0.2), { at: [o[0] + (x + (u - x) * t) * 0.94, o[1] + (y + (v - y) * t) * 0.95, o[2] + 0.024] }, 'metal'); } emblem(b, [o[0], o[1], o[2] + 0.032]); }
function bow(b: B, o: V3, c: string, k = 1) { for (const s of [1, -1]) b.add(horn([[0, 0, 0.1 * k], [0, s * 0.26 * k, 0.1 * k], [0, s * 0.5 * k, -0.02 * k], [0, s * 0.58 * k, -0.005 * k]], 0.0165, { tip: 0.45, seg: 16 }), c, { at: o }, 'wood'); b.add(rod(0.0185, 0.0185, 0.1, 12), HIDE, { at: [o[0], o[1] - 0.05, o[2] + 0.1 * k] }, 'leather'); b.add(rod(0.0022, 0.0022, 1.08 * k, 5), IVORY, { at: [o[0], o[1] - 0.54 * k, o[2] - 0.014 * k] }); }
/** 矢筒 */
function quiver(b: B, c: string, f: string, at: V3 = [-0.09, 1.1, -0.18]) { const rot: V3 = [-0.14, 0, 0.38]; const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot, 'YXZ')).setPosition(...at); const put = (g: THREE.BufferGeometry, col: string, fin: Finish) => b.add(g.applyMatrix4(m), col, {}, fin); put(rod(0.042, 0.052, 0.4, 16), c, 'leather'); for (const y of [0.05, 0.36]) put(ring(0.05, 0.007, Math.PI * 2, 20).rotateX(Math.PI / 2).translate(0, y, 0), GOLD, 'metal'); for (let i = 0; i < 6; i++) { const x = Math.cos(i * 1.05) * 0.026; const z = Math.sin(i * 1.05) * 0.026; const h = 0.46 + rnd(i, 3) * 0.05; put(rod(0.0036, 0.0036, h, 5).translate(x, 0.08, z), WOOD, 'wood'); for (const r of [0, 1.57]) put(box(0.026, 0.07, 0.002, 0.001).rotateY(r + i).translate(x, h + 0.035, z), i % 2 ? f : LIGHT(f, 0.3), 'cloth'); } }
const flame = (b: B, o: V3, s: number, a = '#ffe08a', c = '#ff8a3c') => { for (let i = 0; i < 9; i++) { const q = i * 2.4; const r = i < 3 ? 0.04 : 0.15; const h = (i < 3 ? 1.05 : 0.62) * (0.8 + rnd(i, 3) * 0.4); b.add(horn([[Math.cos(q) * r, 0, Math.sin(q) * r], [Math.cos(q + 0.7) * r * 1.3, h * 0.45, Math.sin(q + 0.7) * r * 1.3], [Math.cos(q + 1.6) * r * 0.5, h, Math.sin(q + 1.6) * r * 0.5]], 0.13, { swell: 0.5, tip: 0.02, seg: 12 }), i < 3 ? a : i % 2 ? c : '#f2662a', { at: o, size: s }, 'glow', i < 3 ? '#fff6d8' : '#ffc45e'); } };
const book = (b: B, o: V3, c: string) => { const rot: V3 = [-0.45, 0, 0.1]; b.add(box(0.15, 0.2, 0.046, 0.008), c, { at: o, rot }, 'leather'); b.add(box(0.142, 0.186, 0.036, 0.003), '#d8c9a4', { at: [o[0] + 0.009, o[1], o[2]], rot }, 'plaster'); for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) b.add(box(0.03, 0.03, 0.052, 0.006), GOLD, { at: [o[0] + x * 0.062, o[1] + y * 0.08, o[2] - y * 0.037], rot }, 'metal'); b.add(ring(0.022, 0.005, Math.PI * 2, 18), GOLD, { at: [o[0], o[1] + 0.011, o[2] + 0.025], rot }, 'metal'); };
const cannon = (b: B, o: V3, c: string) => { const R: V3 = [1.35, 0, 0]; const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...R, 'YXZ')).setPosition(...o); const put = (g: THREE.BufferGeometry, col: string, f: Finish) => b.add(g.applyMatrix4(m), col, {}, f); put(rod(0.032, 0.026, 0.62, 18).translate(0, 0.02, 0), c, 'metal'); put(rod(0.036, 0.036, 0.05, 18).translate(0, 0.6, 0), GOLD, 'metal'); put(rod(0.019, 0.019, 0.008, 14).translate(0, 0.648, 0), '#08080a', 'matte'); for (const y of [0.14, 0.36]) put(ring(0.033, 0.006, Math.PI * 2, 18).rotateX(Math.PI / 2).translate(0, y, 0), GOLD, 'metal'); put(box(0.05, 0.42, 0.045, 0.012).translate(0, 0.1, 0.036), WOOD, 'wood'); put(box(0.045, 0.24, 0.085, 0.02).rotateX(-0.28).translate(0, -0.2, 0.065), WOOD, 'wood'); put(box(0.022, 0.07, 0.03, 0.006).translate(0.03, 0.02, -0.012), GOLD, 'metal'); };
/** 服を着た上半身と腕をまとめて作る近道 */
const both = (b: B, r: V3, l: V3, o: ArmOpt) => { arm(b, 1, r, o); arm(b, -1, l, o); };
/** 胸の前で合わせた襟 */
const collar = (b: B, c: string, w = 1) => { for (const s of [1, -1]) b.add(horn([[s * 0.085, 1.5, -0.03], [s * 0.088 * w, 1.42, 0.088 * w], [s * 0.02, 1.25, 0.142 * w], [-s * 0.05, 1.06, 0.13 * w]], 0.026, { flat: 0.3, tip: 0.8, seg: 18 }), c, { at: [0, 0, s > 0 ? 0.006 : 0] }, 'silk'); };
/** 斜めにかけた革帯 */
const strap = (b: B, c: string, w = 1) => { b.add(horn([[0.17 * w, 1.47, -0.01], [0.09, 1.34, 0.142 * w], [-0.06, 1.17, 0.142 * w], [-0.16 * w, 1.05, 0.05]], 0.02, { flat: 0.3, tip: 1, seg: 18 }), c, {}, 'leather'); b.add(ring(0.018, 0.0045, Math.PI * 2, 16), GOLD, { at: [0.015, 1.26, 0.162 * w], rot: [0, 0, 0.8] }, 'metal'); };

/* ───── 武将 ───── */
/** 羽根を差した、つばの広い革帽子 */
function hat(b: B, c: string, band: string, plume: string) { b.add(turned([[0.56, 0.05], [0.53, 0.02], [0.4, 0], [0.29, 0.02], [0.275, 0.16], [0.22, 0.24], [0.08, 0.235], [0, 0.22]], undefined, 48), c, { at: [0, HY + 0.08, 0.0], rot: [0.09, 0, -0.07], size: [1.1, 1.15, 1.08] }, 'leather'); b.add(ring(0.288, 0.019, Math.PI * 2, 40), band, { at: [0.004, HY + 0.14, 0.0], rot: [Math.PI / 2 + 0.09, -0.07, 0], size: [1.1, 1.08, 1.3] }, 'leather'); for (const [l, k] of [[0.62, 1], [0.48, 0.7]] as const) b.add(horn([[0.3, HY + 0.14, 0.02], [0.37 * k + 0.06, HY + 0.2 + l * 0.42, -0.12], [0.34 * k, HY + 0.16 + l * 0.72, -0.34], [0.24 * k, HY + 0.1 + l * 0.7, -0.54]], 0.05 * k + 0.01, { flat: 0.16, tip: 0.3, seg: 18 }), k === 1 ? plume : mixColor(plume, '#7a2c24', 0.5), {}, 'cloth'); }
export const FIGURES: Record<string, (b: B) => void> = {
  // 2D立ち絵準拠サンプル1：銀青のツンツン髪、紅の瞳と頬傷、白狼の毛皮襟、紅襟の濃紺軍外套と鋼の胸甲
  noa(b) {
    const navy = '#1f2d46'; const crim = '#9c222a'; const steel = '#949fae';
    legs(b, '#23252d', { boot: '#34241c', top: 0.42 });
    // 太ももの革ベルト
    b.add(ring(0.088, 0.011, Math.PI * 2, 20), '#4c2e1e', { at: [-0.115, 0.68, 0.01], rot: [Math.PI / 2, 0, 0] }, 'leather');
    torso(b, '#252832', { skin: '#ecc09e' });
    // 内襟（黒紺の立ち襟）
    b.add(ring(0.072, 0.024, Math.PI * 2, 26), '#222530', { at: [0, 1.485, 0.008], rot: [Math.PI / 2 - 0.12, 0, 0] }, 'cloth');
    cuirass(b, steel, { trim: '#565f6c', f: 'metal' });
    // 腰の紅フラップと濃紺ロングコート裾（金縁・紅裏地）
    tabard(b, crim, { w: 0.36, y0: 0.72, y1: 1.04, r0: 0.22, r1: 0.168, trim: GOLD });
    skirt(b, navy, { y0: 0.18, hem: 0.32, open: 0.48, trim: GOLD, lining: crim, seed: 3 });
    // 胸の両脇に開いた紅の折り返しラペル＋金ボタン
    for (const s of [1, -1] as const) {
      b.add(horn([[s * 0.145, 1.47, 0.055], [s * 0.16, 1.33, 0.128], [s * 0.135, 1.16, 0.136], [s * 0.12, 1.03, 0.122]], 0.038, { flat: 0.25, tip: 0.75, seg: 14 }), crim, {}, 'cloth');
      b.add(horn([[s * 0.17, 1.47, 0.05], [s * 0.186, 1.33, 0.122], [s * 0.16, 1.16, 0.13], [s * 0.142, 1.03, 0.118]], 0.0085, { tip: 0.9, seg: 14 }), GOLD, {}, 'metal');
      for (let i = 0; i < 3; i++) b.add(box(0.022, 0.009, 0.01, 0.003), GOLD, { at: [s * (0.145 - i * 0.006), 1.38 - i * 0.085, 0.142 - i * 0.003], rot: [0, s * 0.3, 0] }, 'metal');
    }
    pads(b, steel, { r: 0.105, x: 0.21, n: 3, trim: '#5a6370' });
    // 二重の革ベルトと胸の斜め革帯
    belt(b, '#52311f', { y: 1.035, buckle: '#bfc7d2', r: 0.166 });
    belt(b, '#462818', { y: 0.975, buckle: GOLD, pouch: true, r: 0.172, t: 0.02 });
    strap(b, '#583420', 1.07);
    // 濃紺の袖＋紅の折り返しカフス＋茶革グローブ（左手は腰の剣柄に添える）
    both(b, [0.3, 0.92, 0.14], [-0.23, 0.98, 0.22], { c: navy, glove: '#3d281d', cuff: crim, r: 1.04 });
    cape(b, '#1a263c', { lining: '#7c1d24', trim: GOLD, w: 0.4, y0: 0.14 });
    // 喉元を開けた白い狼毛皮の立ち襟（あごと首元がしっかり見えるように正面を開く）
    fur(b, '#cfd6e0', { tip: '#f8fafd', y: 1.475, r: 0.165, l: 0.145, n: 880, thick: 0.046, from: 0.48, arc: Math.PI * 2 - 0.96 });
    // 腰に佩いた金鍔の長剣
    blade(b, [-0.23, 0.97, 0.22], [2.35, -0.25, 0.42], 0.86, '#d2d9e2', GOLD, 0.039, '#4c2e1e');

    animeHead(b, (q) => {
      animeFace(q, { skin: '#ecc09e', eye: '#c41e2a', brow: '#4a5568', style: 'sharp', mouth: 'grin', scar: true });
      const hBase = '#b8c8df'; const hTip = '#eef4fc'; const hDark = '#8b9cb6';
      // 額の生え際〜眉上まで隙間なく覆う前髪ベース（毛束の根元の肌透けを完全に防ぐ）
      q.add(hoodShell(0.272, 0.58, 0.42), hDark, { at: [0, HY + 0.032, -0.006], size: [1.04, 1.09, 1.04] }, 'hair');
      // 額全体を覆い、眉と目元へシャープに落ちる平たい多層アニメ前髪
      for (const [p0, p1, p2, r, col] of [
        [[-0.02, HY + 0.25, 0.17], [-0.01, HY + 0.12, 0.264], [0.02, HY - 0.02, 0.27], 0.084, hBase],
        [[0.07, HY + 0.25, 0.16], [0.07, HY + 0.13, 0.258], [0.04, HY + 0.01, 0.266], 0.08, hBase],
        [[-0.09, HY + 0.25, 0.16], [-0.09, HY + 0.13, 0.256], [-0.06, HY + 0.01, 0.264], 0.08, hBase],
        [[0.14, HY + 0.24, 0.13], [0.15, HY + 0.13, 0.24], [0.13, HY + 0.02, 0.25], 0.076, hBase],
        [[-0.14, HY + 0.24, 0.13], [-0.16, HY + 0.13, 0.238], [-0.14, HY + 0.02, 0.248], 0.076, hBase],
        // こめかみ〜頬骨をシャープに縁取るサイドロック（もみあげ）
        [[0.19, HY + 0.21, 0.08], [0.23, HY + 0.06, 0.18], [0.2, HY - 0.13, 0.18], 0.074, hBase],
        [[-0.19, HY + 0.21, 0.08], [-0.23, HY + 0.06, 0.18], [-0.2, HY - 0.13, 0.18], 0.074, hBase],
        [[0.22, HY + 0.15, 0.01], [0.265, HY + 0.01, 0.09], [0.245, HY - 0.16, 0.09], 0.068, hDark],
        [[-0.22, HY + 0.15, 0.01], [-0.265, HY + 0.01, 0.09], [-0.245, HY - 0.16, 0.09], 0.068, hDark],
      ] as const) {
        q.add(horn([p0, p1, p2], r, { flat: 0.26, tip: 0.06, seg: 10 }), col, {}, 'hair', hTip);
      }
      // 立ち絵の丸みあるウルフ調シルエットを作る外ハネ毛束（上に突き立てすぎず横・斜め後ろへ流す）
      for (const [p0, p1, p2, r, col] of [
        [[0.02, HY + 0.29, 0.05], [-0.05, HY + 0.36, 0.02], [-0.15, HY + 0.38, -0.04], 0.082, hBase],
        [[-0.03, HY + 0.29, 0.02], [0.08, HY + 0.37, -0.03], [0.18, HY + 0.39, -0.1], 0.082, hBase],
        [[-0.12, HY + 0.25, 0.02], [-0.26, HY + 0.3, -0.02], [-0.36, HY + 0.27, -0.08], 0.085, hBase],
        [[0.12, HY + 0.25, 0.02], [0.26, HY + 0.29, -0.02], [0.36, HY + 0.25, -0.08], 0.085, hBase],
        [[-0.2, HY + 0.15, -0.03], [-0.33, HY + 0.15, -0.08], [-0.4, HY + 0.08, -0.14], 0.082, hDark],
        [[0.2, HY + 0.15, -0.03], [0.33, HY + 0.14, -0.08], [0.4, HY + 0.07, -0.14], 0.082, hDark],
        [[-0.18, HY + 0.02, -0.1], [-0.28, HY - 0.05, -0.18], [-0.33, HY - 0.17, -0.22], 0.076, hDark],
        [[0.18, HY + 0.02, -0.1], [0.28, HY - 0.05, -0.18], [0.33, HY - 0.17, -0.22], 0.076, hDark],
        [[0, HY + 0.22, -0.16], [0.02, HY + 0.25, -0.32], [0.03, HY + 0.18, -0.44], 0.11, hBase],
        [[0, HY + 0.04, -0.2], [0, HY - 0.08, -0.33], [0, HY - 0.24, -0.36], 0.115, hDark],
      ] as const) {
        q.add(horn([p0, p1, p2], r, { flat: 0.48, tip: 0.05, seg: 9 }), col, {}, 'hair', hTip);
      }
    });
  },
  // 鉄の面頬、床まで届く白髭、城壁の大盾
  garm(b) {
    legs(b, '#3a414c', { boot: '#3a3f47', top: 0.42, w: 1.25, plate: '#7c8792', stance: 0.07 }); torso(b, '#3a414c', { w: 1.25, belly: 0.5 }); cuirass(b, '#8792a0', { w: 1.3, trim: GOLD }); tassets(b, '#7c8796', { r: 0.2, n: 7, len: 0.34, rows: 5, }); belt(b, '#4a2f20', { r: 0.208, buckle: GOLD, t: 0.03 }); pads(b, '#8c98a6', { r: 0.145, x: 0.255, trim: GOLD, n: 5 }); cape(b, '#263a58', { w: 0.44, trim: '#8792a0' }); both(b, [0.42, 0.98, 0.14], [-0.3, 1.02, 0.3], { c: '#59626f', f: 'metal', glove: '#3a3f47', r: 1.35, w: 1.25, plate: '#8792a0' });
    shield(b, [-0.3, 0.86, 0.38], 0.46, 0.98, '#26406a', '#8a95a2', (q, o) => { q.add(box(0.032, 0.62, 0.012, 0.004), GOLD, { at: o }, 'metal'); q.add(box(0.28, 0.032, 0.012, 0.004), GOLD, { at: [o[0], o[1] + 0.14, o[2]] }, 'metal'); q.add(ball(0.04, 18), GOLD, { at: [o[0], o[1] + 0.14, o[2]], size: [1, 1, 0.5] }, 'metal'); });
    pole(b, [0.43, 0.06, 0.16], 1.42, WOOD, [0, 0, 0], 0.019); b.add(box(0.22, 0.13, 0.13, 0.014), IRON, { at: [0.43, 1.48, 0.16] }, 'metal'); for (const s of [-1, 1]) b.add(box(0.022, 0.15, 0.15, 0.008), GOLD, { at: [0.43 + s * 0.085, 1.48, 0.16] }, 'metal');
    head(b, (b) => {
    helm(b, { steel: '#7b8897', form: { snout: 0.05 } }); b.add(horn([[0, HY + 0.33, 0.14], [0, HY + 0.46, 0], [0, HY + 0.36, -0.28]], 0.05, { flat: 2.2 }), '#33507c');
    locks(b, '#eceae6', [[[0.11, HY - 0.3, 0.29], [0.13, HY - 0.46, 0.4], [0.08, HY - 0.68, 0.38], 0.1], [[0.22, HY - 0.28, 0.18], [0.24, HY - 0.4, 0.24], [0.2, HY - 0.54, 0.3], 0.08]], '#c9ccd3', true); locks(b, '#f4f2ee', [[[0, HY - 0.3, 0.33], [0, HY - 0.5, 0.45], [0, HY - 0.84, 0.4], 0.13]], '#c9ccd3');
    });
  },
  // 2D立ち絵準拠サンプル2：高い黒紺ポニーテール、翠の瞳、赤いマフラー、深緑の肩ケープと編み上げ革コルセット、二刀の短剣
  tsubame(b) {
    const skin = '#f7d2b8'; const pine = '#2e4742'; const corset = '#6a4127'; const scarfRed = '#b42b30';
    legs(b, '#2d2e2a', { boot: '#523421', top: 0.42, loose: 0.006, w: 0.92, stance: 0.085 });
    // 太ももの革ホルスター帯
    for (const s of [1, -1] as const) {
      b.add(ring(0.084, 0.014, Math.PI * 2, 22), '#5c3a24', { at: [s * 0.105, 0.67, 0.015], rot: [Math.PI / 2, 0, 0] }, 'leather');
    }
    torso(b, skin, { w: 0.9, f: 'skin', skin });
    // 胸元が開いた滑らかな茶革の編み上げコルセット胴着
    const cs = new Sculpt(0.015);
    cs.ball([0, 1.26, 0.005], [0.156, 0.145, 0.118], corset, { k: 0.04 })
      .ball([0, 1.1, 0.002], [0.138, 0.13, 0.104], corset, { k: 0.05 });
    cs.both((s) => cs.ball([s * 0.066, 1.305, 0.07], [0.07, 0.064, 0.054], '#7a4c2e', { k: 0.03 }));
    b.add(cs.geo(), '', {}, 'silk');
    // コルセットの縦縫い目ラインと正面の編み上げ紐
    for (const s of [1, -1] as const) {
      b.add(horn([[s * 0.066, 1.33, 0.106], [s * 0.06, 1.17, 0.112], [s * 0.056, 1.02, 0.102]], 0.005, { tip: 1, seg: 8 }), '#3b2316', {}, 'leather');
    }
    for (let i = 0; i < 5; i++) {
      for (const s of [1, -1] as const) {
        b.add(box(0.046, 0.007, 0.006, 0.002), '#2b1b12', { at: [0, 1.31 - i * 0.05, 0.122 - Math.abs(i - 1.5) * 0.003], rot: [0, 0, s * 0.48] }, 'leather');
      }
    }
    belt(b, '#4c2e1c', { y: 1.01, r: 0.15, t: 0.028, buckle: '#bfc7d2', pouch: true });
    // 深緑のスマートな短い肩ケープ（喉元で合わさり、胸元で逆V字に開いて革コルセットを見せる立ち絵準拠の形）
    b.add(drape([[0.195, 1.37], [0.165, 1.43], [0.105, 1.475]], { folds: 8, depth: 0.1, squash: 0.88 }), pine, {}, 'cloth');
    b.add(drape([[0.235, 1.24], [0.215, 1.33], [0.188, 1.385]], { folds: 9, depth: 0.15, from: 0.42, arc: Math.PI * 2 - 0.84, squash: 0.88, hem: 0.012 }), pine, {}, 'cloth');
    // 首元の赤いマフラー＋左右へなびく2本の長い赤マフラー端
    for (let i = 0; i < 2; i++) {
      b.add(ring(0.102 + i * 0.016, 0.032 - i * 0.003, Math.PI * 2, 32), i ? '#942025' : scarfRed, { at: [0, 1.482 - i * 0.033, 0.012], rot: [Math.PI / 2 - 0.14, 0, 0], size: [1.05, 0.94, 1] }, 'cloth');
    }
    b.add(horn([[0.12, 1.45, -0.05], [0.34, 1.34, -0.14], [0.5, 1.12, -0.2], [0.56, 0.88, -0.18]], 0.052, { flat: 0.22, tip: 0.35, seg: 14 }), scarfRed, {}, 'cloth', '#d63e44');
    b.add(horn([[-0.1, 1.44, -0.08], [-0.28, 1.25, -0.22], [-0.42, 0.98, -0.28]], 0.046, { flat: 0.22, tip: 0.35, seg: 14 }), '#982026', {}, 'cloth');
    // 素肌の上腕＋革アームバンド＋革の籠手と指ぬきグローブ
    both(b, [0.27, 1.02, 0.24], [-0.35, 1.34, 0.18], { c: skin, f: 'skin', glove: '#342218', r: 0.88, w: 0.92, plate: '#593722', cuff: '#784c30' });
    b.add(ring(0.054, 0.01, Math.PI * 2, 18), '#4c2e1c', { at: [0.25, 1.29, 0.04], rot: [1.3, 0, -0.35] }, 'leather');
    // 二本の鋼の短剣（立ち絵ポーズ準拠）
    blade(b, [0.27, 1.02, 0.25], [1.85, -0.45, 0.55], 0.34, '#d5dce6', '#b89b5e', 0.031, '#3a2418');
    blade(b, [-0.35, 1.34, 0.19], [1.15, -0.45, -0.65], 0.34, '#d5dce6', '#b89b5e', 0.031, '#3a2418');

    animeHead(b, (q) => {
      animeFace(q, { skin, eye: '#159454', brow: '#222434', style: 'lively', fem: true, blush: true, mouth: 'open' });
      const hair = '#222536'; const hi = '#32374f';
      // 額の生え際〜眉上まで隙間なく包む黒紺ヘアシェル
      q.add(hoodShell(0.266, 0.58, 0.42), hair, { at: [0, HY + 0.03, -0.006], size: [1.03, 1.09, 1.04] }, 'hair');
      // 眉上までなめらかに重なる平たいアニメ前髪と、頬の両脇を包む長いサイドロック
      for (const [p0, p1, p2, r] of [
        [[0.01, HY + 0.25, 0.17], [-0.01, HY + 0.12, 0.258], [-0.04, HY - 0.01, 0.258], 0.086],
        [[0.08, HY + 0.25, 0.16], [0.07, HY + 0.13, 0.252], [0.04, HY + 0.01, 0.255], 0.082],
        [[-0.08, HY + 0.25, 0.16], [-0.09, HY + 0.13, 0.25], [-0.09, HY + 0.01, 0.253], 0.082],
        [[0.14, HY + 0.23, 0.13], [0.15, HY + 0.12, 0.235], [0.14, HY + 0.01, 0.24], 0.078],
        [[-0.14, HY + 0.23, 0.13], [-0.15, HY + 0.12, 0.235], [-0.14, HY + 0.01, 0.24], 0.078],
        // 顔まわりをシャープに小顔に見せる頬横の長いサイドロック
        [[0.18, HY + 0.18, 0.09], [0.22, HY - 0.01, 0.172], [0.19, HY - 0.27, 0.172], 0.074],
        [[-0.18, HY + 0.18, 0.09], [-0.22, HY - 0.01, 0.172], [-0.19, HY - 0.27, 0.172], 0.074],
        [[0.22, HY + 0.13, 0.01], [0.25, HY - 0.04, 0.08], [0.225, HY - 0.24, 0.09], 0.066],
        [[-0.22, HY + 0.13, 0.01], [-0.25, HY - 0.04, 0.08], [-0.225, HY - 0.24, 0.09], 0.066],
      ] as const) {
        q.add(horn([p0, p1, p2], r, { flat: 0.25, tip: 0.06, seg: 10 }), hair, {}, 'hair', hi);
      }
      // 正面からも横に大きく弾んで見えるハイポニーテール（立ち絵と同じ向かって左＝+x側へ流す）
      q.add(ring(0.062, 0.024, Math.PI * 2, 20), '#7a3c28', { at: [0.11, HY + 0.3, -0.1], rot: [0.55, 0.45, 0] }, 'leather');
      for (const [p0, p1, p2, p3, r] of [
        [[0.11, HY + 0.31, -0.1], [0.3, HY + 0.44, -0.12], [0.48, HY + 0.22, -0.12], [0.46, HY - 0.2, -0.06], 0.115],
        [[0.11, HY + 0.3, -0.12], [0.24, HY + 0.4, -0.24], [0.39, HY + 0.14, -0.26], [0.38, HY - 0.26, -0.2], 0.105],
        [[0.1, HY + 0.29, -0.11], [0.34, HY + 0.32, -0.08], [0.55, HY + 0.08, -0.06], [0.58, HY - 0.12, -0.02], 0.082],
      ] as const) {
        q.add(horn([p0, p1, p2, p3], r, { flat: 0.56, swell: 0.26, tip: 0.05, seg: 14 }), hair, {}, 'hair', hi);
      }
    });
  },
  // 2D立ち絵準拠サンプル3：折れ曲がった大魔女帽と翠玉、丸眼鏡の素顔、薄紫の長髪と青緑マフラー、魔導書と蒼球の杖
  melchi(b) {
    const skin = '#f6dac6'; const robe = '#3b3158'; const trim = '#8373ad'; const teal = '#318d86';
    legs(b, '#231e34', { top: 0.26 });
    torso(b, '#dfd7c8', { w: 0.92, skin });
    // 内側の黒紫衣と外側の紫ローブ（薄紫の縦縁取りつき）
    skirt(b, '#231f33', { y0: 0.05, hem: 0.31, folds: 10, depth: 0.14 });
    skirt(b, robe, { y0: 0.06, hem: 0.38, open: 0.26, trim, lining: '#27203d', folds: 10 });
    for (const s of [1, -1] as const) {
      b.add(horn([[s * 0.06, 1.38, 0.125], [s * 0.055, 1.04, 0.155], [s * 0.095, 0.55, 0.24], [s * 0.13, 0.08, 0.33]], 0.018, { flat: 0.35, tip: 0.95, seg: 14 }), trim, {}, 'cloth');
    }
    // 肩を覆うケープ襟（薄紫トリム）
    b.add(drape([[0.275, 1.18], [0.25, 1.3], [0.2, 1.41], [0.11, 1.47]], { folds: 8, depth: 0.15, squash: 0.88 }), robe, {}, 'cloth');
    b.add(drape([[0.278, 1.178], [0.272, 1.208]], { folds: 8, depth: 0.15, squash: 0.88, rows: 2 }), trim, {}, 'cloth');
    // 青緑のマフラー＋金枠の翠玉ブローチ＋胸前に垂れるマフラー端
    for (let i = 0; i < 2; i++) {
      b.add(ring(0.115 + i * 0.022, 0.036 - i * 0.003, Math.PI * 2, 34), i ? '#26726d' : teal, { at: [0, 1.465 - i * 0.04, 0.012], rot: [Math.PI / 2 - 0.16, 0, 0], size: [1.08, 0.94, 1] }, 'cloth');
    }
    b.add(horn([[0.09, 1.42, 0.13], [0.105, 1.26, 0.165], [0.095, 1.09, 0.172]], 0.048, { flat: 0.22, tip: 0.82, seg: 10 }), teal, {}, 'cloth', '#4ab0a6');
    b.add(plate([[0, 0.032], [0.024, 0], [0, -0.032], [-0.024, 0]], 0.012, 0.004), GOLD, { at: [0.105, 1.4, 0.148], rot: [-0.2, 0.2, -0.2] }, 'metal');
    b.add(plate([[0, 0.021], [0.015, 0], [0, -0.021], [-0.015, 0]], 0.014, 0.003), '#2bc4a8', { at: [0.105, 1.4, 0.151], rot: [-0.2, 0.2, -0.2] }, 'gloss');
    belt(b, '#211d2e', { y: 1.02, r: 0.154, t: 0.028, f: 'cloth' });
    // 広いベルスリーブ（右手は胸前で魔導書を抱え、左手は杖を握る）
    both(b, [0.18, 1.06, 0.24], [-0.36, 1.18, 0.22], { c: robe, wide: 0.08, glove: undefined, cuff: trim, r: 0.94 });
    book(b, [0.14, 1.12, 0.27], '#3b2e38');
    // うねる自然木の杖＋先端に抱かれた蒼く輝く宝珠（立ち絵と同じ左手に保持）
    b.add(horn([[-0.36, 0.03, 0.22], [-0.37, 0.58, 0.23], [-0.35, 1.15, 0.22], [-0.37, 1.56, 0.22]], 0.018, { tip: 0.85, seg: 18 }), '#6e4e32', {}, 'wood');
    b.add(horn([[-0.37, 1.55, 0.22], [-0.43, 1.65, 0.22], [-0.41, 1.76, 0.22]], 0.018, { tip: 0.35, seg: 12 }), '#6e4e32', {}, 'wood');
    b.add(horn([[-0.37, 1.55, 0.22], [-0.3, 1.66, 0.22], [-0.32, 1.83, 0.22], [-0.36, 1.89, 0.22]], 0.02, { tip: 0.25, seg: 14 }), '#7d5a3a', {}, 'wood');
    b.add(ball(0.056, 22), '#48dff5', { at: [-0.368, 1.72, 0.22] }, 'glow');
    b.add(ball(0.032, 16), '#d6ffff', { at: [-0.355, 1.735, 0.238] }, 'glow');

    animeHead(b, (q) => {
      animeFace(q, { skin, eye: '#7c64c4', brow: '#5b4888', style: 'cool', mouth: 'smirk', glasses: '#c4ccd8' });
      const hair = '#9b82d6'; const hi = '#c4b0f2';
      // 帽子の下のおでこから後頭部まで隙間なく包む薄紫ヘアベース
      q.add(hoodShell(0.268, 0.62, 0.38), '#846bc0', { at: [0, HY + 0.03, -0.006], size: [1.03, 1.08, 1.04] }, 'hair');
      // 眼鏡の上縁へ自然に流れるセンター分けカーテンバングと顔横の長髪
      for (const [p0, p1, p2, r] of [
        [[-0.01, HY + 0.22, 0.18], [-0.05, HY + 0.11, 0.258], [-0.1, HY - 0.01, 0.255], 0.06],
        [[0.02, HY + 0.22, 0.18], [0.07, HY + 0.11, 0.258], [0.12, HY - 0.01, 0.252], 0.06],
        [[-0.1, HY + 0.21, 0.15], [-0.16, HY + 0.09, 0.238], [-0.19, HY - 0.06, 0.225], 0.062],
        [[0.11, HY + 0.21, 0.15], [0.17, HY + 0.09, 0.238], [0.2, HY - 0.06, 0.222], 0.062],
      ] as const) {
        q.add(horn([p0, p1, p2], r, { flat: 0.42, tip: 0.05, seg: 10 }), hair, {}, 'hair', hi);
      }
      locks(q, hair, [
        [[0.2, HY + 0.13, 0.11], [0.245, HY - 0.16, 0.2], [0.2, HY - 0.58, 0.23], 0.068],
        [[0.23, HY + 0.08, -0.08], [0.34, HY - 0.24, -0.14], [0.35, HY - 0.74, -0.18], 0.11],
        [[0.09, HY + 0.04, -0.22], [0.16, HY - 0.34, -0.34], [0.14, HY - 0.84, -0.4], 0.13],
      ], hi, true);
      // 眉上へ深く優雅にかぶった大つば魔女帽＋生成り布帯＋翠玉ダイヤ飾り＋折れ曲がった先端
      const hatTilt: V3 = [-0.09, 0, 0.06];
      q.add(turned([[0.74, -0.04], [0.66, -0.005], [0.43, 0.042], [0.3, 0.08]], undefined, 48), '#2a2448', { at: [0, HY + 0.115, 0.0], rot: hatTilt, size: [1.08, 1, 1.05] }, 'cloth');
      q.add(horn([[0, 0.04, 0], [-0.02, 0.32, -0.02], [0.1, 0.58, -0.08], [0.36, 0.48, -0.12], [0.48, 0.36, -0.15]], 0.32, { tip: 0.04, seg: 22 }), '#322b56', { at: [0, HY + 0.135, 0.0], rot: hatTilt }, 'cloth', '#4d4380');
      q.add(ring(0.305, 0.038, Math.PI * 2, 38), '#e2dac8', { at: [0, HY + 0.205, -0.01], rot: [Math.PI / 2 - 0.09, 0.06, 0], size: [1.06, 1.06, 1.15] }, 'cloth');
      q.add(plate([[0, 0.068], [0.044, 0], [0, -0.068], [-0.044, 0]], 0.022, 0.008), GOLD, { at: [-0.01, HY + 0.23, 0.315], rot: [-0.18, 0, 0.06] }, 'metal');
      q.add(plate([[0, 0.048], [0.03, 0], [0, -0.048], [-0.03, 0]], 0.026, 0.005), '#25c4a6', { at: [-0.01, HY + 0.23, 0.32], rot: [-0.18, 0, 0.06] }, 'gloss');
    });
  },
  // 冠をのせた骸骨、床に引く紫の外套、大鎌、背の棺
  gardrik(b) {
    const c = '#2f2650'; legs(b, '#1c1a24', { boot: '#2a2530', plate: '#6e5a34' }); torso(b, '#1e1a2a', { w: 1.12 }); cuirass(b, '#4a4456', { w: 1.14, trim: GOLD }); for (let i = 0; i < 4; i++) b.pair(horn([[0.012, 1.34 - i * 0.07, 0.158 - i * 0.006], [0.1, 1.35 - i * 0.07, 0.146 - i * 0.006], [0.172, 1.32 - i * 0.07, 0.05]], 0.0125, { tip: 0.6, seg: 12 }), BONE, {}, 'bone'); skirt(b, c, { y0: 0.04, hem: 0.42, open: 0.26, trim: GOLD, lining: '#5b1a26', seed: 5 }); belt(b, '#2a1c1a', { r: 0.18, buckle: GOLD, t: 0.03 }); cape(b, '#2a2148', { w: 0.56, y0: 0.03, lining: '#6b1c2a', trim: GOLD }); pads(b, GOLD, { r: 0.125, x: 0.235, trim: '#e0b866' }); fur(b, '#8e8a90', { tip: '#d9d4d0', r: 0.155, l: 0.13, n: 700 }); both(b, [0.42, 1.14, 0.2], [-0.34, 1.16, 0.3], { c: '#2a2148', r: 1.1, w: 1.15, glove: BONE, wide: 0.05 }); for (let i = 0; i < 6; i++) b.add(horn([[0, 0, 0], [Math.cos(i) * 0.05, 0.05, Math.sin(i) * 0.05], [Math.cos(i + 1) * 0.02, 0.13, Math.sin(i + 1) * 0.02]], 0.018, { swell: 0.5 }), '#9f6bff', { at: [-0.34, 1.21, 0.33] }, 'glow', '#dcc4ff');
    pole(b, [0.43, 0.02, 0.22], 1.98, '#2c211d', [0, 0, 0], 0.017); b.add(plate([[0.02, 0.02], [-0.18, 0.11], [-0.42, 0.06], [-0.68, -0.2], [-0.44, -0.055], [-0.2, -0.01], [0.02, -0.06]], 0.006, 0.005, true), '#b9c0ca', { at: [0.43, 1.94, 0.22], rot: [0, -0.5, 0] }, 'metal'); b.add(rod(0.026, 0.022, 0.13, 14), GOLD, { at: [0.43, 1.88, 0.22] }, 'metal');
    b.add(plate([[-0.15, 0.44], [0.15, 0.44], [0.23, 0.2], [0.13, -0.46], [-0.13, -0.46], [-0.23, 0.2]], 0.12, 0.012), '#241a1a', { at: [0, 1.14, -0.33], rot: [0.1, 0, 0] }, 'wood'); b.add(plate([[-0.115, 0.37], [0.115, 0.37], [0.18, 0.17], [0.1, -0.38], [-0.1, -0.38], [-0.18, 0.17]], 0.02, 0.006), GOLD, { at: [0, 1.15, -0.405], rot: [0.1, 0, 0] }, 'metal');
    head(b, (b) => {
    helm(b, { steel: '#6a6384', slit: [[0.08, 0.03], [0.36, 0.05], [0.7, 0.062]], split: true }); b.add(new THREE.CylinderGeometry(0.31, 0.29, 0.12, 32, 1, true).translate(0, 0.06, 0), GOLD, { at: [0, HY + 0.2, -0.02] }, 'metal'); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 2; b.add(cone(0.075, i % 2 ? 0.17 : 0.27, 4), GOLD, { at: [Math.cos(a) * 0.29, HY + 0.3, Math.sin(a) * 0.29 - 0.02] }, 'metal'); if (i % 2 === 0) b.add(ball(0.034, 12), i ? '#8f6bff' : '#ff4858', { at: [Math.cos(a) * 0.32, HY + 0.265, Math.sin(a) * 0.32 - 0.02] }, 'gloss'); }
    // 翼の兜、銀の胸当て、長い金の三つ編み
    });
  },
  // 翼の兜、銀の胸当て、長い金の三つ編み
  brunna(b) {
    const s = '#b4bcc6'; legs(b, '#39335c', { boot: '#8f98a4', plate: s, top: 0.4 }); torso(b, '#39335c', { w: 0.96 }); cuirass(b, s, { w: 0.98, trim: GOLD, fem: true }); skirt(b, '#4b4180', { y0: 0.2, hem: 0.33, open: 0.55, trim: GOLD, lining: '#7a6fae' }); tassets(b, s, { n: 7, len: 0.2, rows: 3, lace: '#4b4180', r: 0.16 }); belt(b, '#4c3122', { buckle: GOLD, r: 0.164 }); pads(b, s, { r: 0.1, trim: GOLD }); cape(b, '#4f458c', { w: 0.42, trim: GOLD }); both(b, [0.35, 1.06, 0.2], [-0.3, 1.08, 0.28], { c: '#6b7480', f: 'metal', plate: s, glove: '#4a3a2e', r: 0.95 }); blade(b, [0.35, 1.06, 0.21], [-0.15, 0, -0.18], 0.84, '#ccd4dc', GOLD, 0.042, '#3a2a22', 0);
    shield(b, [-0.3, 1.04, 0.37], 0.32, 0.5, '#4b4180', s, (q, o) => { q.add(plate([[0, 0.14], [0.05, 0], [0, -0.14], [-0.05, 0]], 0.012, 0.004), GOLD, { at: o }, 'metal'); });
    head(b, (b) => {
    const h = '#f0c860'; helm(b, { steel: '#c9d1da', split: true });
    for (const [i, l] of [0.5, 0.42, 0.33].entries()) b.pair(horn([[0, 0, 0], [0.06, l * 0.5, -0.06], [0.03, l, -0.2]], 0.075, { flat: 0.3 }), i ? '#dfe5ec' : IVORY, { at: [0.31, HY + 0.14 - i * 0.045, -0.02 - i * 0.05], rot: [-0.2 - i * 0.28, 0, -0.24] }, 'gloss');
    for (const s of [1, -1]) for (let i = 0; i < 7; i++) for (const q of [1, -1]) b.add(ball(0.056 - i * 0.003, 12), i % 2 ? h : '#c89c40', { at: [s * 0.25 + q * 0.024, HY - 0.16 - i * 0.092 - (q > 0 ? 0.045 : 0), 0.08 + i * 0.022], size: [0.72, 1.25, 0.8], rot: [0, 0, q * 0.65] }, 'fur'); locks(b, h, [[[0.05, HY + 0.18, 0.28], [0.17, HY + 0.1, 0.32], [0.26, HY - 0.08, 0.24], 0.05]], '#e0b248', true);
    // 二つの丸硝子、橙の爆発頭、背中の大きなねじ巻き
    });
  },
  // 二つの丸硝子、橙の爆発頭、背中の大きなねじ巻き
  oswald(b) {
    const c = '#b9ae98'; legs(b, '#54443a', { boot: '#3a271c', top: 0.42, loose: 0.01 }); torso(b, '#7d5f45'); skirt(b, c, { y0: 0.32, hem: 0.3, open: 0.5, folds: 8, lining: '#8a7c66', depth: 0.2 }); b.add(new Sculpt(0.018).ball([0, 1.26, 0.01], [0.176, 0.17, 0.13], '#4a3020').ball([0, 1.06, 0.01], [0.16, 0.14, 0.122], '#4a3020', { k: 0.05 }).geo({ rough: 0.004 }), '', {}, 'leather'); collar(b, '#a89c84'); for (let i = 0; i < 4; i++) b.pair(ball(0.0095, 8), GOLD, { at: [0.05, 1.34 - i * 0.075, 0.14 - i * 0.002] }, 'metal'); belt(b, '#3a271c', { buckle: GOLD, pouch: true, r: 0.17 }); strap(b, '#3a271c', 1.05); both(b, [0.34, 1.08, 0.28], [-0.33, 1.16, 0.2], { c, glove: '#3f2a1d', r: 1.1, cuff: '#8a5a2c' }); cannon(b, [0.34, 1.09, 0.22], '#9a6a38');
    b.add(rod(0.022, 0.022, 0.22, 14), GOLD, { at: [0, 1.26, -0.1], rot: [-Math.PI / 2, 0, 0] }, 'metal'); b.pair(ring(0.075, 0.017, Math.PI * 2, 30), GOLD, { at: [0.085, 1.26, -0.33] }, 'metal'); b.add(box(0.2, 0.26, 0.09, 0.02), '#6e4a2c', { at: [0, 1.24, -0.16] }, 'leather'); for (const x of [-0.06, 0.06]) b.add(rod(0.022, 0.022, 0.3, 12), '#8c5a30', { at: [x, 1.16, -0.2] }, 'metal'); b.add(ring(0.115, 0.028, Math.PI * 2, 34), '#8a5a34', { at: [0, 1.47, 0], rot: [Math.PI / 2, 0, 0], size: [1, 0.86, 1] }, 'leather');
    head(b, (b) => {
    const h = '#ec7f35'; skullcap(b, h, 1.05); shade(b); scarf(b, '#46645f', { top: -0.04 }); b.add(ring(0.315, 0.03), '#4a3020', { at: [0, HY + 0.03, -0.01], rot: [Math.PI / 2, 0, 0], size: [1, 1, 1.5] }, 'leather'); b.pair(rod(0.098, 0.112, 0.09, 28), '#a9743a', { at: [0.118, HY + 0.03, 0.235], rot: [Math.PI / 2, 0.3, 0] }, 'metal'); b.pair(ring(0.1, 0.014, Math.PI * 2, 30), GOLD, { at: [0.145, HY + 0.03, 0.322], rot: [0, 0.3, 0] }, 'metal'); b.pair(ball(0.092, 22), '#2c5a50', { at: [0.142, HY + 0.03, 0.312], size: [1, 1, 0.34], rot: [0, 0.3, 0] }, 'water'); b.add(box(0.07, 0.035, 0.05, 0.012), '#a9743a', { at: [0, HY + 0.035, 0.31] }, 'metal'); bangs(b, h, { to: 0.15, n: 13, tip: '#ffb35c' });
    locks(b, h, [[[0.14, HY + 0.26, 0.08], [0.32, HY + 0.4, 0.12], [0.5, HY + 0.4, 0.06], 0.11], [[0.22, HY + 0.14, 0], [0.42, HY + 0.16, 0], [0.58, HY + 0.08, -0.06], 0.11], [[0.22, HY, -0.06], [0.4, HY - 0.06, -0.1], [0.5, HY - 0.2, -0.16], 0.1], [[0.08, HY + 0.3, 0.02], [0.14, HY + 0.5, 0], [0.24, HY + 0.68, -0.06], 0.11], [[0.12, HY + 0.2, -0.2], [0.28, HY + 0.3, -0.4], [0.4, HY + 0.32, -0.56], 0.12]], '#ffb35c', true); locks(b, h, [[[0, HY + 0.3, 0.12], [-0.03, HY + 0.46, 0.24], [0.02, HY + 0.56, 0.3], 0.09], [[0, HY + 0.1, -0.24], [0, HY + 0.1, -0.46], [0, HY + 0.02, -0.62], 0.13]], '#ffb35c');
    // 白い面紗、後光、手の中の聖火
    });
  },
  // 白い面紗、後光、手の中の聖火
  ignacia(b) {
    legs(b, '#8a7c70', { top: 0.2 }); torso(b, '#d8ccba', { w: 0.9 }); skirt(b, '#e0d6c6', { y0: 0.03, hem: 0.4, folds: 13, trim: GOLD, waist: 0.142, seed: 2, y1: 1.1 }); tabard(b, '#9c2a24', { w: 0.3, y0: 0.1, r0: 0.4, r1: 0.16, y1: 1.1, trim: GOLD }); tabard(b, '#9c2a24', { w: 0.34, y0: 1.06, y1: 1.44, r0: 0.17, r1: 0.14 }); belt(b, GOLD, { f: 'metal', r: 0.148, t: 0.018, y: 1.1 }); b.add(drape([[0.25, 1.12], [0.235, 1.28], [0.2, 1.42], [0.1, 1.5]], { folds: 9, depth: 0.2, squash: 0.85 }), '#e6dccb', {}, 'cloth'); b.add(drape([[0.252, 1.118], [0.248, 1.145]], { folds: 9, depth: 0.2, squash: 0.85, rows: 2 }), GOLD, {}, 'silk'); cape(b, '#ddd3c2', { w: 0.46, y0: 0.05, lining: '#b9a894', trim: GOLD }); both(b, [0.15, 1.15, 0.32], [-0.15, 1.15, 0.32], { c: '#e0d6c6', wide: 0.08, r: 0.9, w: 0.9 }); b.add(turned([[0.012, 0], [0.05, 0.012], [0.09, 0.05], [0.096, 0.075], [0.086, 0.07], [0.05, 0.035], [0, 0.028]], undefined, 36), GOLD, { at: [0, 1.17, 0.37] }, 'metal'); flame(b, [0, 1.21, 0.37], 0.2);
    head(b, (b) => {
    b.add(ring(0.46, 0.022, Math.PI * 2, 48), GOLD, { at: [0, HY + 0.1, -0.24] }, 'metal'); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; b.add(cone(0.035, i % 2 ? 0.11 : 0.19, 8), GOLD, { at: [Math.cos(a) * 0.48, HY + 0.1 + Math.sin(a) * 0.48, -0.24], rot: [0, 0, a - Math.PI / 2] }, 'metal'); }
    const h = '#f58b3c'; skullcap(b, h, 1.02); shade(b); bangs(b, h, { to: -0.02, tip: '#ffb765' }); scarf(b, '#efe6d6', { top: -0.05 });
    b.add(turned([[0.5, 0.3], [0.46, 0.5], [0.4, 0.8], [0.36, 1.1], [0.36, 1.36], [0.3, 1.58], [0.16, 1.7], [0, 1.73]], { from: Math.PI * 0.3, arc: Math.PI * 1.4 }), '#fbf6ec', { at: [0, 0, -0.03] }); b.add(ring(0.33, 0.02, Math.PI), GOLD, { at: [0, HY + 0.06, 0.05], rot: [-0.18, 0, 0], size: [1, 1.1, 1] }, 'metal'); locks(b, h, [[[0.04, HY + 0.3, 0.16], [0.2, HY + 0.18, 0.29], [0.28, HY - 0.16, 0.22], 0.07], [[0.24, HY + 0.05, 0.12], [0.3, HY - 0.3, 0.24], [0.22, HY - 0.64, 0.28], 0.075]], '#ffb765', true);
    // 高い司教冠、眉間にしわを刻んだ金の面、鎖つきの聖典
    });
  },
  // 高い司教冠、眉間にしわを刻んだ金の面、鎖つきの聖典
  balthazar(b) {
    const c = '#6b1d26'; legs(b, '#2a1a1a', { top: 0.2 }); torso(b, '#c9bda4'); skirt(b, '#c9bda4', { y0: 0.05, hem: 0.34, folds: 15, depth: 0.14, trim: GOLD }); skirt(b, c, { y0: 0.05, hem: 0.41, open: 0.42, folds: 9, trim: GOLD, lining: '#8a6a3a', waist: 0.17 }); tabard(b, '#dccfb0', { w: 0.2, y0: 0.24, r0: 0.37, r1: 0.18, trim: GOLD }); b.add(drape([[0.3, 1.0], [0.285, 1.16], [0.245, 1.36], [0.12, 1.5]], { folds: 7, depth: 0.16, squash: 0.84 }), c, {}, 'silk'); b.add(drape([[0.303, 0.998], [0.299, 1.045]], { folds: 7, depth: 0.16, squash: 0.84, rows: 2 }), GOLD, {}, 'metal'); collar(b, GOLD, 1.5); both(b, [0.4, 1.16, 0.2], [-0.24, 1.12, 0.3], { c, wide: 0.08, w: 1.1, glove: '#d8ccb4' }); book(b, [-0.23, 1.19, 0.35], '#3a1014');
    pole(b, [0.41, 0.03, 0.22], 1.84, GOLD, [0, 0, 0], 0.013); b.add(ring(0.075, 0.011, Math.PI * 2, 30), GOLD, { at: [0.41, 1.95, 0.22] }, 'metal'); b.add(box(0.022, 0.3, 0.018, 0.005), GOLD, { at: [0.41, 1.95, 0.22] }, 'metal'); b.add(box(0.24, 0.022, 0.018, 0.005), GOLD, { at: [0.41, 1.95, 0.22] }, 'metal'); b.add(ball(0.019, 14), '#9a1f1f', { at: [0.41, 1.95, 0.235] }, 'gloss');
    head(b, (b) => {
    shade(b); bangs(b, '#e4dfd6', { to: 0.03, n: 15, tip: '#bdb7ae' }); scarf(b, c, { top: -0.01 }); cowl(b, '#efe6d2', { trim: GOLD, lining: '#8a7a5c', peak: 0 }); locks(b, '#e4dfd6', [[[0.1, HY - 0.2, 0.3], [0.11, HY - 0.4, 0.4], [0.07, HY - 0.62, 0.38], 0.08]], '#bdb7ae', true); locks(b, '#e4dfd6', [[[0, HY - 0.18, 0.33], [0, HY - 0.45, 0.44], [0, HY - 0.76, 0.4], 0.09]], '#bdb7ae');
    const mitre = plate([[-0.31, 0], [-0.34, 0.24], [-0.2, 0.44], [0, 0.6], [0.2, 0.44], [0.34, 0.24], [0.31, 0]], 0.05, 0.03); for (const [z, r] of [[0.13, -0.16], [-0.17, 0.16]] as const) b.add(mitre, '#f5ecd8', { at: [0, HY + 0.19, z + 0.01], rot: [r, 0, 0] }); b.add(new THREE.CylinderGeometry(0.36, 0.36, 0.09, 36), c, { at: [0, HY + 0.22, -0.01] }); for (const [w, hh, y] of [[0.05, 0.36, 0.2], [0.22, 0.05, 0.27]] as const) b.add(box(w, hh, 0.03, 0.01), RED, { at: [0, HY + y + 0.2, 0.225 - (y - 0.1) * 0.2], rot: [-0.16, 0, 0] }); b.add(ball(0.035, 12), '#ff6a4a', { at: [0, HY + 0.22, 0.36] }, 'gloss'); b.pair(plate([[-0.045, 0], [0.045, 0], [0.055, -0.5], [-0.055, -0.5]], 0.015), '#f5ecd8', { at: [0.13, HY + 0.14, -0.33], rot: [0.12, 0, 0] });
    // 朱の羽根飾り、横に流した赤髪、炎の槍
    });
  },
  // 朱の羽根飾り、横に流した赤髪、炎の槍
  mireille(b) {
    const g = '#b98c48'; legs(b, '#4a1a1e', { boot: '#4a2a1c', plate: g, top: 0.42, w: 0.96 }); torso(b, '#7a2226', { w: 0.93 }); cuirass(b, g, { w: 0.95, trim: '#e0b866', fem: true }); skirt(b, '#8a2428', { y0: 0.6, hem: 0.25, open: 0.2, trim: g, depth: 0.28 }); tassets(b, g, { n: 8, len: 0.19, rows: 2, lace: RED, r: 0.158 }); belt(b, '#3a1c14', { buckle: '#e0b866', r: 0.16 }); pads(b, g, { r: 0.1, trim: '#e0b866' }); cape(b, '#7a1e24', { w: 0.36, y0: 0.3, trim: g }); both(b, [0.37, 1.2, 0.22], [-0.33, 0.98, 0.16], { c: '#7a2226', plate: g, glove: '#3a1c14', r: 0.92 }); pole(b, [0.375, 0.04, 0.24], 1.84, '#4a1c18'); tip(b, [0.375, 1.9, 0.24], 1.15, '#d8d2c4', g); flame(b, [0.375, 1.9, 0.24], 0.17); b.add(blades(70, (i) => ({ p: [0.375, 1.83, 0.24], d: [rnd(i, 1) - 0.5, -0.7, rnd(i, 2) - 0.5], l: 0.16, w: 0.005, bend: 0.2, c: new THREE.Color(i % 3 ? '#a3231f' : '#d0542c') })), '', {}, 'fur');
    head(b, (b) => {
    const h = '#d8303c'; helm(b, { steel: '#c99a48', trim: '#f0d9a0', split: true, slit: [[0.08, 0.02], [0.34, 0.04], [0.62, 0.05]] });
    locks(b, h, [[[0.24, HY + 0.12, -0.08], [0.5, HY + 0.06, -0.12], [0.5, HY - 0.6, -0.04], 0.15], [[0.24, HY + 0.08, -0.12], [0.42, HY - 0.1, -0.22], [0.36, HY - 0.74, -0.18], 0.12]], '#ff8a5a'); b.add(ring(0.08, 0.03), GOLD, { at: [0.31, HY + 0.11, -0.09], rot: [0, 1.3, 0] }, 'metal');
    for (const [i, l] of [0.62, 0.52, 0.44].entries()) b.add(horn([[0, 0, 0], [-0.05 - i * 0.05, l * 0.6, -0.05], [-0.22 - i * 0.08, l, -0.24]], 0.07, { flat: 0.3 }), i === 1 ? IVORY : '#e8503c', { at: [-0.22, HY + 0.2, 0.02 - i * 0.07] }, 'matte', '#ffb765');
    // 蛾の触角と大きな翅、扇、紫の裾
    });
  },
  // 蛾の触角と大きな翅、扇、紫の裾
  violetta(b) {
    const c = '#4a1f54'; legs(b, '#2a1830', { top: 0.2 }); torso(b, '#6b2c70', { w: 0.88 }); skirt(b, '#a88a5c', { y0: 0.03, hem: 0.4, folds: 16, depth: 0.16, waist: 0.135, y1: 1.1 }); skirt(b, c, { y0: 0.06, hem: 0.44, open: 0.62, folds: 11, trim: GOLD, waist: 0.14, y1: 1.1, lining: '#7a3a80', seed: 4 }); belt(b, '#2a1230', { r: 0.145, t: 0.045, y: 1.1, buckle: GOLD, f: 'silk' }); collar(b, '#a88a5c', 0.95); fur(b, '#a898a8', { tip: '#e6dbe4', r: 0.19, y: 1.42, l: 0.13, n: 800, down: 0.5 }); both(b, [0.3, 1.24, 0.25], [-0.32, 1.02, 0.16], { c: '#5c2866', r: 0.86, w: 0.88, wide: 0.06 });
    for (let i = 0; i < 9; i++) b.add(plate([[-0.006, 0], [0.006, 0], [0.026, 0.22], [-0.026, 0.22]], 0.003, 0.001), i % 2 ? '#b99a62' : '#5a2062', { at: [0.3, 1.27, 0.28 + i * 0.002], rot: [0, -0.3, -0.9 + i * 0.225] }, 'silk');
    for (const s of [1, -1]) { const up = [[0, 0], [0.24, 0.3], [0.58, 0.44], [0.74, 0.28], [0.56, 0.02], [0.2, -0.08]] as const; const lo = [[0, 0], [0.28, -0.06], [0.5, -0.24], [0.46, -0.5], [0.24, -0.52], [0.06, -0.2]] as const; const k = (p: readonly (readonly [number, number])[], z: number) => p.map(([x, y]) => [x * z * s, y * z] as const); const r: V3 = [0, s * 0.34, 0]; b.add(plate(k(up, 1), 0.005, 0.003, true), '#8a6844', { at: [0, 1.3, -0.17], rot: r }, 'fur', '#c9a878'); b.add(plate(k(lo, 1), 0.005, 0.003, true), '#5c3a4c', { at: [0, 1.28, -0.18], rot: r }, 'fur', '#a07a68'); for (const [x, y, q] of [[0.5, 0.22, 0.085], [0.34, -0.3, 0.055]] as const) { const at: V3 = [s * x * 0.94, 1.3 + y, -0.17 - x * 0.33]; b.add(ball(q, 22), '#1e0f24', { at, size: [1, 1, 0.1], rot: r }); b.add(ball(q * 0.62, 20), '#b98a4a', { at, size: [1, 1, 0.2], rot: r }, 'silk'); b.add(ball(q * 0.34, 16), '#2a1030', { at, size: [1, 1, 0.42], rot: r }, 'gloss'); } for (let i = 0; i < 5; i++) b.add(horn([[0, 1.3, -0.165], [s * (0.24 + i * 0.03), 1.48 - i * 0.07, -0.245 - i * 0.01], [s * (0.64 - i * 0.03), 1.66 - i * 0.14, -0.385]], 0.007, { tip: 0.3 }), '#4a3020', {}, 'matte'); }
    head(b, (b) => {
    shade(b); bangs(b, '#6a3a98', { to: 0.02, n: 15, tip: '#9a68c8' }); scarf(b, '#8a5a8e', { top: -0.01 }); cowl(b, '#4c2470', { trim: GOLD, lining: '#2a1440' }); locks(b, '#6a3a98', [[[0.17, HY + 0.1, 0.24], [0.27, HY - 0.1, 0.28], [0.25, HY - 0.42, 0.3], 0.055]], '#9a68c8', true); b.add(ball(0.035, 14), '#b06ae0', { at: [0, HY + 0.3, 0.27] }, 'gloss');
    for (const s of [1, -1]) { b.add(horn([[s * 0.08, HY + 0.32, 0.12], [s * 0.2, HY + 0.6, 0.18], [s * 0.44, HY + 0.74, 0.1]], 0.02, { tip: 0.4 }), '#e9c98a'); for (let i = 0; i < 6; i++) b.add(horn([[0, 0, 0], [s * 0.05, 0.07, 0.02], [s * 0.1, 0.09, 0.02]], 0.018, { flat: 0.5 }), '#e9c98a', { at: [s * (0.15 + i * 0.05), HY + 0.48 + i * 0.045, 0.16 - i * 0.01] }); }
    // 長い嘴の鴉面、羽根を重ねた外套
    });
  },
  // 長い嘴の鴉面、羽根を重ねた外套
  crow(b) {
    const c = '#1d1e25'; legs(b, c, { boot: '#15151a', top: 0.4 }); torso(b, '#24252e'); skirt(b, c, { y0: 0.26, hem: 0.28, open: 0.45, trim: '#7a6030' }); belt(b, '#2c211b', { buckle: '#a8843c', pouch: true }); strap(b, '#2c211b'); both(b, [0.36, 1.02, 0.27], [-0.36, 1.02, 0.27], { c, glove: '#141419', plate: '#3a3d48' }); blade(b, [0.36, 1.02, 0.28], [1.5, -0.3, 0], 0.4, '#b9c2ce', '#a8843c', 0.03); blade(b, [-0.36, 1.02, 0.28], [1.5, 0.3, 0], 0.4, '#b9c2ce', '#a8843c', 0.03); cape(b, '#16171d', { w: 0.4, y0: 0.18 });
    for (let r = 0; r < 7; r++) for (let i = 0; i < 17; i++) { const a = Math.PI * (0.5 + 1.0 * ((i + (r % 2) / 2) / 16.5)); const y = 1.44 - r * 0.15; const d = 0.17 + r * 0.033; b.add(horn([[0, 0, 0], [0, -0.1, 0.018], [0, -0.24 - rnd(i, r) * 0.05, 0.02]], 0.034, { flat: 0.16, swell: 0.3 }), r % 2 ? '#23252f' : '#1a1b22', { at: [Math.sin(a) * d, y, Math.cos(a) * d - 0.03], rot: [0, a, (rnd(i, r + 5) - 0.5) * 0.3] }, 'silk', '#3c4058'); }
    head(b, (b) => {
    helm(b, { steel: '#9298ac', trim: '#b08a44', form: { snout: 0.38, at: -0.06, tall: 0.12, wide: 0.34 }, slit: [[0.2, 0.05], [0.44, 0.066], [0.76, 0.07]], ridge: false });
    b.add(turned([[0.36, 0.9], [0.4, 1.1], [0.385, 1.36], [0.3, 1.62], [0.12, 1.74], [0, 1.75]], { from: Math.PI * 0.26, arc: Math.PI * 1.48 }), '#2a2c3a', { at: [0, 0, -0.02] }); locks(b, '#343750', [[[0, HY + 0.4, -0.02], [0.02, HY + 0.52, -0.16], [0, HY + 0.44, -0.42], 0.08], [[0.1, HY + 0.38, -0.06], [0.14, HY + 0.46, -0.2], [0.18, HY + 0.34, -0.42], 0.07], [[-0.1, HY + 0.38, -0.06], [-0.14, HY + 0.46, -0.2], [-0.18, HY + 0.34, -0.42], 0.07]], '#4d5070');
    // 笑う金の面、中折れ帽、葉巻
    });
  },
  // 笑う金の面、中折れ帽、葉巻
  bruno(b) {
    const c = '#4c1f27'; legs(b, '#2c1a1e', { boot: '#1e1614', top: 0.14, w: 1.2, loose: 0.012 }); torso(b, '#7a5a34', { w: 1.22, belly: 1.3, f: 'silk' }); const g = new Sculpt(0.02); g.ball([0, 1.28, 0.0], [0.222, 0.18, 0.152], c, { k: 0.05 }).ball([0, 1.06, 0.035], [0.225, 0.19, 0.185], c, { k: 0.08 }).limb([[0, 1.48, 0.2, 0.04], [0, 1.24, 0.21, 0.05], [0, 1.1, 0.26, 0.018]], c, { cut: true, k: 0.02 }); b.add(g.geo({ rough: 0.005 }), '', {}, 'cloth'); skirt(b, c, { y0: 0.62, hem: 0.28, waist: 0.21, y1: 1.0, open: 0.24, folds: 6, depth: 0.1 }); for (let i = 0; i < 4; i++) b.pair(ball(0.013, 10), GOLD, { at: [0.05, 1.12 - i * 0.07, 0.215 - Math.max(0, i - 1) * 0.012] }, 'metal'); b.add(horn([[0, 1.45, 0.13], [0, 1.32, 0.168], [0, 1.16, 0.2]], 0.028, { flat: 0.35, tip: 0.6, swell: 0.3 }), GOLD, {}, 'silk'); b.add(horn([[-0.14, 1.0, 0.2], [0, 0.95, 0.24], [0.1, 1.04, 0.21]], 0.005, { tip: 1 }), GOLD, {}, 'metal'); both(b, [0.42, 1.12, 0.28], [-0.4, 0.95, 0.16], { c, r: 1.3, w: 1.22, cuff: IVORY }); cape(b, '#241016', { w: 0.44, y0: 0.2, lining: '#5a1e28' }); fur(b, '#5a4030', { tip: '#8a6a4c', r: 0.19, l: 0.11, n: 700, y: 1.44 });
    b.add(rod(0.016, 0.014, 0.22, 14), IRON, { at: [0.42, 1.17, 0.3], rot: [1.5, 0, 0] }, 'metal'); b.add(rod(0.026, 0.026, 0.07, 12), IRON, { at: [0.42, 1.17, 0.28], rot: [1.5, 0, 0] }, 'metal'); b.add(box(0.03, 0.1, 0.042, 0.012), WOOD, { at: [0.42, 1.12, 0.285], rot: [0.25, 0, 0] }, 'wood'); b.add(new Sculpt(0.014).ball([-0.41, 0.8, 0.19], [0.085, 0.085, 0.08], '#7a5a30').ball([-0.41, 0.9, 0.18], [0.035, 0.04, 0.035], '#7a5a30', { k: 0.03 }).geo({ rough: 0.008, freq: 20 }), '', {}, 'leather');
    head(b, (b) => {
    skullcap(b, '#3d2a22', 1.0); shade(b); bangs(b, '#3d2a22', { to: 0.02, from: 0.08, n: 15 }); scarf(b, '#7a3038', { top: -0.02 });
    b.add(turned([[0.5, 0.05], [0.47, 0.0], [0.32, 0.02], [0.3, 0.05]]), '#51202a', { at: [0, HY + 0.1, 0.0], rot: [0.08, 0, 0.07], size: [1, 1, 1.05] }); b.add(turned([[0.31, 0], [0.3, 0.16], [0.26, 0.29], [0.15, 0.3], [0, 0.25]]), '#51202a', { at: [0, HY + 0.11, 0.0], rot: [0.08, 0, 0.07], size: [1.1, 1.1, 1.14] }, 'matte', '#7a3340'); b.add(ring(0.312, 0.03), '#1c1216', { at: [0, HY + 0.16, 0.0], rot: [Math.PI / 2 + 0.08, 0.07, 0], size: [1.1, 1.14, 1.2] });
    // たてがみと牙の面、裸の大きな体、骨の首飾り
    });
  },
  // たてがみと牙の面、裸の大きな体、骨の首飾り
  zanga(b) {
    const s = '#8a5a3c'; legs(b, '#5a4030', { boot: '#3a281c', w: 1.32, loose: 0.012, f: 'leather', stance: 0.1 }); torso(b, s, { w: 1.38, f: 'matte', skin: s }); skirt(b, '#4a3424', { y0: 0.5, hem: 0.29, waist: 0.21, y1: 1.02, folds: 7, depth: 0.16, f: 'leather' }); fur(b, '#9a8468', { tip: '#d9c8a8', r: 0.215, y: 1.0, l: 0.16, n: 800, down: 1.3 }); belt(b, '#3a2418', { r: 0.222, y: 1.05, t: 0.03, buckle: BONE }); for (let i = 0; i < 11; i++) { const a = -1.15 + i * 0.23; b.add(horn([[0, 0, 0], [0, -0.05, 0.012], [0, -0.1, 0.004]], 0.0135), BONE, { at: [Math.sin(a) * 0.19, 1.43 - Math.cos(a) * 0.085, Math.cos(a) * 0.19], rot: [0, a, 0] }, 'bone'); } cape(b, '#4a3424', { w: 0.42, y0: 0.3, f: 'fur' });
    for (const [d, h] of [[1, [0.5, 0.98, 0.26]], [-1, [-0.5, 1.16, 0.28]]] as const) { arm(b, d, h as unknown as V3, { c: s, r: 1.55, w: 1.38, f: 'matte', glove: '#4a3020', cuff: '#3a2418' }); for (let i = -1; i <= 1; i++) b.add(horn([[0, 0, 0], [0, -0.01, 0.09], [0, -0.06, 0.16]], 0.017), BONE, { at: [h[0] + i * 0.034, h[1], h[2] + 0.04] }, 'bone'); } for (const d of [1, -1]) for (const y of [1.3, 1.24, 1.18]) b.add(horn([[d * 0.05, y, 0.166], [d * 0.13, y + 0.03, 0.155], [d * 0.2, y + 0.02, 0.09]], 0.008, { flat: 0.3 }), '#8e2018'); fur(b, '#a8977c', { tip: '#e0d2b6', r: 0.2, y: 1.44, l: 0.17, n: 1000, thick: 0.05 });
    head(b, (b) => {
    const h = '#2c8c8c'; helm(b, { steel: '#8a6a44', trim: '#e0d3b4', form: { snout: 0.12, at: -0.1, tall: 0.12, wide: 0.46 }, slit: [[0.14, 0.03], [0.4, 0.05], [0.74, 0.066]], ridge: false }); for (const s of [1, -1]) b.add(horn([[s * 0.16, HY - 0.24, 0.3], [s * 0.2, HY - 0.2, 0.42], [s * 0.19, HY - 0.07, 0.46]], 0.035), IVORY, {}, 'bone');
    ears(b, h, '#d58c74', 0.24, 0.17, 0.11, HY + 0.24); const L: (readonly [V3, V3, V3, number])[] = []; for (let i = 0; i < 9; i++) { const a = -0.35 + i * 0.44; const x = Math.cos(a); const y = Math.sin(a); L.push([[x * 0.24, HY + y * 0.26, 0.04], [x * 0.46, HY + y * 0.48, -0.03], [x * 0.62, HY + y * 0.58 - 0.1, -0.16], 0.13]); L.push([[x * 0.22, HY + y * 0.24, -0.12], [x * 0.44, HY + y * 0.4, -0.28], [x * 0.56, HY + y * 0.46 - 0.16, -0.44], 0.14]); } locks(b, h, L, '#6fc7b8');
    });
  },
  // 白狐の面、紅の袴、ふさふさの尾
  kohaku(b) {
    const w = '#dcd6c8'; const u = '#2f5488'; legs(b, w, { boot: '#5a4434', top: 0.14, w: 0.9 }); torso(b, w, { w: 0.9 }); skirt(b, w, { y0: 0.05, hem: 0.32, folds: 11, depth: 0.2, y1: 1.1, waist: 0.145, trim: GOLD, seed: 6 }); belt(b, '#8a6a3a', { r: 0.15, y: 1.07, t: 0.022, buckle: GOLD }); for (const s of [1, -1]) { b.add(plate([[-0.032, 0], [0.032, 0], [0.038, -0.74], [-0.038, -0.74]], 0.008, 0.002), u, { at: [s * 0.068, 1.43, 0.118], rot: [-0.15, s * 0.1, 0] }, 'silk'); b.add(box(0.075, 0.018, 0.012, 0.002), GOLD, { at: [s * 0.072, 0.74, 0.232], rot: [-0.15, s * 0.1, 0] }, 'metal'); b.add(box(0.016, 0.07, 0.008, 0.002), GOLD, { at: [s * 0.072, 0.83, 0.224], rot: [-0.15, 0, 0] }, 'metal'); b.add(box(0.046, 0.016, 0.008, 0.002), GOLD, { at: [s * 0.072, 0.843, 0.224], rot: [-0.15, 0, 0] }, 'metal'); }
    cape(b, '#e6e0d2', { w: 0.3, y0: 0.72, lining: u, trim: GOLD, seed: 2 }); b.add(ring(0.112, 0.026, Math.PI * 2, 34), u, { at: [0, 1.462, 0.004], rot: [Math.PI / 2 - 0.16, 0, 0], size: [1.1, 1, 0.9] }, 'cloth'); both(b, [0.33, 1.14, 0.24], [-0.28, 1.06, 0.24], { c: w, wide: 0.09, r: 0.88, w: 0.9 }); pole(b, [0.34, 0.04, 0.24], 1.66, '#8a6a46', [0, 0, 0], 0.014); b.add(ring(0.085, 0.012, Math.PI * 2, 30), GOLD, { at: [0.34, 1.79, 0.24] }, 'metal'); for (let i = 0; i < 8; i++) b.add(cone(0.011, 0.05, 6), GOLD, { at: [0.34 + Math.sin(i * 0.785) * 0.09, 1.79 + Math.cos(i * 0.785) * 0.09, 0.24], rot: [0, 0, -i * 0.785] }, 'metal'); b.add(ball(0.038, 18), '#8fd4ff', { at: [0.34, 1.79, 0.24] }, 'glow');
    { const g = new Sculpt(0.026); g.limb([[0, 0.92, -0.12, 0.035], [0.1, 0.8, -0.32, 0.065], [0.2, 0.84, -0.48, 0.09], [0.28, 1.06, -0.52, 0.075], [0.3, 1.26, -0.46, 0.016]], '#c98a4a'); g.paint([0.3, 1.24, -0.48], 0.16, '#efe8da', 0.8); const t = g.geo({ rough: 0.012, freq: 16 }); b.add(t, '', {}, 'fur'); b.add(coat(t, 1500, 0.08, [0, 0.7, 0]), '', {}, 'fur'); }
    head(b, (b) => {
    const h = '#d9a05c'; skullcap(b, h, 1.05); shade(b); bangs(b, h, { to: -0.01, tip: '#f0cf9a' }); scarf(b, u, { top: -0.045 });
    ears(b, h, '#f0dcc4', 0.17, 0.3, 0.1); locks(b, h, [[[0.24, HY + 0.12, 0.08], [0.32, HY - 0.16, 0.16], [0.27, HY - 0.5, 0.2], 0.075], [[0.2, HY + 0.1, -0.12], [0.34, HY - 0.26, -0.2], [0.3, HY - 0.66, -0.24], 0.12], [[0.06, HY + 0.33, 0.12], [0.18, HY + 0.28, 0.28], [0.21, HY + 0.1, 0.3], 0.065]], '#f0cf9a', true); locks(b, h, [[[0, HY + 0.1, -0.24], [0, HY - 0.3, -0.34], [0, HY - 0.7, -0.34], 0.14], [[-0.01, HY + 0.33, 0.14], [0.03, HY + 0.3, 0.31], [0.06, HY + 0.14, 0.33], 0.05]], '#f0cf9a'); b.add(ring(0.362, 0.014), GOLD, { at: [0, HY + 0.13, 0.005], rot: [Math.PI / 2 - 0.1, 0, 0] }, 'metal'); b.add(ball(0.024, 12), '#4a86d0', { at: [0, HY + 0.115, 0.37] }, 'gloss');
    });
  },
  // 羽根つきの帽子と外套、長弓
  shigure(b) {
    const c = '#2f5240'; legs(b, '#4a4234', { boot: '#3a2a20', top: 0.42, loose: 0.01 }); torso(b, '#a39a80'); b.add(new Sculpt(0.018).ball([0, 1.27, 0], [0.18, 0.165, 0.132], '#5f4029').ball([0, 1.12, 0], [0.16, 0.12, 0.116], '#5f4029', { k: 0.05 }).geo({ rough: 0.003 }), '', {}, 'leather'); skirt(b, c, { y0: 0.62, hem: 0.255, open: 0.3, lining: '#1e3632', trim: '#8a6a3a' }); collar(b, '#a39a80'); belt(b, '#4a2f1e', { buckle: GOLD, pouch: true }); strap(b, '#4a2f1e', 1.04); cape(b, '#2a4636', { w: 0.38, y0: 0.34, lining: '#1e2e26', seed: 5 }); b.add(ring(0.125, 0.036, Math.PI * 2, 34), '#2a4636', { at: [0, 1.462, 0.004], rot: [Math.PI / 2 - 0.16, 0, 0], size: [1.12, 1, 0.92] }, 'cloth'); both(b, [0.33, 1.22, 0.27], [-0.3, 1.1, 0.22], { c: '#a39a80', glove: '#4a3426', plate: '#4a3426' }); quiver(b, '#4a3020', '#b9c4bc'); bow(b, [0.33, 1.22, 0.2], '#5a3820', 1.25);
    head(b, (b) => {
    const h = '#4a5a78'; skullcap(b, h, 1.0); shade(b); bangs(b, h, { to: 0.02, from: 0.07, tip: '#8296b4' }); scarf(b, '#6e7f5a', { top: -0.02, tail: true }); locks(b, h, [[[0.23, HY + 0.08, 0.1], [0.32, HY - 0.08, 0.18], [0.3, HY - 0.3, 0.17], 0.07], [[0.14, HY, -0.2], [0.26, HY - 0.16, -0.3], [0.26, HY - 0.38, -0.32], 0.11]], '#8296b4', true); hat(b, '#35553f', '#6a4a2c', '#d8cdb4');
    });
  },
};

/* ───── 一般兵 ───── */
/** 勢力ごとの頭。離れて見ても、かぶり物の形だけでどこの兵か分かるようにする */
const HEADS: Record<string, (b: B, c: string) => void> = {
  wolf(b, c) { helm(b, { steel: '#767c86', trim: c, form: { snout: 0.13, at: -0.1, tall: 0.13, wide: 0.42 }, slit: [[0.16, 0.022], [0.4, 0.044], [0.74, 0.07]] }); ears(b, '#6c7078', '#c9ced6', 0.18, 0.24, 0.1); },
  coffin(b, c) { helm(b, { steel: '#4a4c54', trim: c, split: true }); b.add(cone(0.05, 0.16, 8), IRON, { at: [0, HY + 0.37, -0.01] }, 'metal'); },
  crimson(b, c) { helm(b, { steel: '#c9a052', trim: '#f0d9a0' }); for (let i = 0; i < 5; i++) b.add(horn([[0, 0, 0], [0, 0.16, -0.03], [0, 0.3 - i * 0.02, -0.14]], 0.07, { flat: 1.6 }), c, { at: [0, HY + 0.32 - i * i * 0.012, 0.16 - i * 0.1], rot: [-i * 0.22, 0, 0] }, 'matte', '#ffab4a'); },
  banquet(b, c) { shade(b); skullcap(b, '#2c2430', 1.02); bangs(b, '#2c2430', { to: 0.03, from: 0.1, n: 13 }); scarf(b, mixColor(c, '#3c4a5c', 0.3), { top: 0.0 }); b.add(turned([[0.3, 0], [0.38, 0.1], [0.33, 0.24], [0.16, 0.32], [0, 0.33]]), c, { at: [0, HY + 0.11, -0.03] }); b.add(ring(0.33, 0.045), '#5a2c5e', { at: [0, HY + 0.15, -0.03], rot: [Math.PI / 2 - 0.1, 0, 0] }); b.add(ball(0.045, 12), '#d85aa8', { at: [0, HY + 0.2, 0.31] }, 'gloss'); },
  fang(b, c) { shade(b); scarf(b, mixColor(c, '#4a5a58', 0.5), { top: -0.01 }); bangs(b, '#3a2a1e', { to: 0.02, n: 15 }); cowl(b, '#5d4634', { trim: '#8a6a4a' }); b.pair(horn([[0.2, HY + 0.24, -0.02], [0.42, HY + 0.4, -0.04], [0.4, HY + 0.68, 0.02]], 0.06), '#efe6d2', {}, 'bone'); fluff(b, '#5d4634', 0.28, 1.0, 12, 0.09); },
};
HEADS.free = (b, c) => { helm(b, { steel: '#8b8f96', trim: DARK(c, 0.2) }); };
const KIT: Record<ClassId, (b: B, c: string, d: string) => void> = {
  guard(b, c, d) { legs(b, d, { plate: IRON, w: 1.15, boot: '#33302e' }); torso(b, d, { w: 1.15 }); cuirass(b, '#7c838c', { w: 1.18, trim: '#5a4630' }); tassets(b, '#6b727c', { r: 0.185, len: 0.3, lace: c }); belt(b, HIDE, { r: 0.19, buckle: '#8a6a3a' }); pads(b, '#7c838c', { r: 0.125, x: 0.235 }); both(b, [0.4, 1.0, 0.18], [-0.28, 1.06, 0.3], { c: d, plate: '#7c838c', glove: '#2a2420', r: 1.2, w: 1.15 }); shield(b, [-0.26, 0.92, 0.38], 0.42, 0.78, c, '#7c838c', (q, o) => q.add(box(0.03, 0.5, 0.01, 0.004), '#b9ab8c', { at: o })); blade(b, [0.4, 1.0, 0.19], [-0.1, 0, -0.14], 0.6, '#b9c0c8', '#8a6a3a', 0.04, HIDE, 0); },
  sword(b, c, d) { legs(b, '#33312f', { top: 0.42 }); torso(b, d); skirt(b, c, { y0: 0.42, hem: 0.27, open: 0.3, lining: d }); cuirass(b, '#6f6a66', { f: 'leather', trim: '#8a6a3a' }); belt(b, HIDE, { buckle: '#8a6a3a', pouch: true, r: 0.168 }); pads(b, '#7c838c', { r: 0.09 }); both(b, [0.34, 1.02, 0.27], [-0.33, 0.96, 0.14], { c: d, glove: '#2a2420', plate: '#6b727c' }); blade(b, [0.34, 1.02, 0.28], [0.45, 0.15, -0.6], 0.8, '#b9c0c8', '#8a6a3a', 0.038); },
  lancer(b, c, d) { legs(b, '#33312f', { top: 0.42, plate: '#6b727c' }); torso(b, d); skirt(b, c, { y0: 0.5, hem: 0.26, open: 0.25, lining: d }); cuirass(b, '#7c838c', { trim: '#8a6a3a' }); tassets(b, '#6b727c', { len: 0.18, rows: 2, lace: c }); belt(b, HIDE, { buckle: '#8a6a3a', r: 0.168 }); pads(b, '#7c838c', { r: 0.095 }); both(b, [0.36, 1.16, 0.22], [-0.33, 0.96, 0.14], { c: d, glove: '#2a2420', plate: '#6b727c' }); pole(b, [0.365, 0.02, 0.24], 2.02, WOOD); tip(b, [0.365, 2.05, 0.24], 1.05, '#b9c0c8', '#8a6a3a'); b.add(horn([[0.37, 1.94, 0.24], [0.5, 1.96, 0.2], [0.62, 1.88, 0.24], [0.74, 1.9, 0.18]], 0.07, { flat: 0.05, tip: 0.5, seg: 18 }), c, {}, 'cloth'); },
  archer(b, c, d) { legs(b, '#3a3530', { top: 0.4, loose: 0.01 }); torso(b, d); skirt(b, c, { y0: 0.46, hem: 0.26, open: 0.25, lining: d }); b.add(new Sculpt(0.018).ball([0, 1.26, 0], [0.178, 0.16, 0.13], '#4a3424').ball([0, 1.1, 0], [0.156, 0.12, 0.114], '#4a3424', { k: 0.05 }).geo({ rough: 0.004 }), '', {}, 'leather'); belt(b, HIDE, { buckle: '#8a6a3a', pouch: true, r: 0.168 }); both(b, [0.33, 1.2, 0.27], [-0.3, 1.12, 0.22], { c: d, glove: '#2a2420', plate: '#4a3424' }); bow(b, [0.33, 1.2, 0.2], WOOD, 1.12); quiver(b, '#4a3020', c); strap(b, HIDE, 1.06); },
  mage(b, c, d) { legs(b, '#22202a', { top: 0.2 }); torso(b, d); skirt(b, d, { y0: 0.08, hem: 0.3, folds: 13, depth: 0.14 }); skirt(b, c, { y0: 0.06, hem: 0.37, open: 0.4, trim: '#a8843c', lining: d }); collar(b, '#a8843c'); belt(b, HIDE, { buckle: '#a8843c', pouch: true }); cape(b, d, { w: 0.4, trim: '#a8843c' }); both(b, [0.37, 1.16, 0.22], [-0.26, 1.08, 0.28], { c, wide: 0.075 }); pole(b, [0.375, 0.03, 0.24], 1.64, WOOD); for (let i = 0; i < 3; i++) b.add(horn([[0, 0, 0], [Math.cos(i * 2.1) * 0.06, 0.06, Math.sin(i * 2.1) * 0.06], [Math.cos(i * 2.1 + 0.9) * 0.045, 0.16, Math.sin(i * 2.1 + 0.9) * 0.045]], 0.012, { tip: 0.3 }), '#a8843c', { at: [0.375, 1.66, 0.24] }, 'metal'); b.add(ball(0.038, 18), '#ffd9a0', { at: [0.375, 1.745, 0.24] }, 'glow'); },
  rogue(b, c, d) { const k = '#6a5b48'; legs(b, '#3a332c', { boot: '#2c2018', top: 0.34, loose: 0.01, w: 0.94, stance: 0.09 }); torso(b, k, { w: 0.93 }); b.add(new Sculpt(0.018).ball([0, 1.27, 0], [0.17, 0.16, 0.126], '#4a3122').ball([0, 1.12, 0], [0.15, 0.12, 0.11], '#4a3122', { k: 0.05 }).geo({ rough: 0.003 }), '', {}, 'leather'); skirt(b, mixColor(d, INK, 0.3), { y0: 0.66, hem: 0.23, open: 0.5 }); belt(b, '#3a2418', { r: 0.16, t: 0.03, buckle: IRON }); strap(b, '#241a15', 0.96); cape(b, mixColor(c, INK, 0.35), { w: 0.32, y0: 0.55 }); both(b, [0.34, 1.1, 0.27], [-0.4, 1.26, 0.1], { c: k, glove: '#1d1a19', plate: '#3c4048', r: 0.9, w: 0.94 }); blade(b, [0.34, 1.1, 0.28], [1.4, 0.1, 0], 0.38, '#b9c0c8', IRON, 0.03); blade(b, [-0.4, 1.26, 0.11], [0.6, 0, 1.7], 0.38, '#b9c0c8', IRON, 0.03); },
  priest(b, c, d) { legs(b, '#4a443c', { top: 0.2 }); torso(b, '#cfc4ac'); skirt(b, '#cfc4ac', { y0: 0.05, hem: 0.37, folds: 13, trim: c }); tabard(b, c, { w: 0.26, y0: 0.2, r0: 0.35, trim: '#a8843c' }); b.add(drape([[0.25, 1.1], [0.24, 1.24], [0.205, 1.4], [0.1, 1.5]], { folds: 8, depth: 0.18, squash: 0.85 }), d, {}, 'cloth'); belt(b, HIDE, { buckle: '#a8843c' }); both(b, [0.26, 1.16, 0.3], [-0.2, 1.1, 0.3], { c: '#cfc4ac', wide: 0.07 }); book(b, [-0.2, 1.17, 0.35], d); b.add(ball(0.032, 16), '#c8ffd0', { at: [0.26, 1.25, 0.33] }, 'glow'); b.add(ring(0.045, 0.005, Math.PI * 2, 24), '#a8843c', { at: [0.26, 1.25, 0.33] }, 'metal'); },
  beast(b, c) { const s = '#8a5c40'; legs(b, '#4a3526', { w: 1.25, f: 'leather', stance: 0.09 }); torso(b, s, { w: 1.3, f: 'matte', skin: s }); skirt(b, c, { y0: 0.52, hem: 0.28, waist: 0.2, y1: 1.02, folds: 7, depth: 0.16 }); fur(b, '#8f7a60', { tip: '#cdb996', r: 0.205, y: 1.0, l: 0.14, n: 600, down: 1.3 }); belt(b, '#3a2418', { r: 0.212, y: 1.05, buckle: BONE }); fur(b, '#8f7a60', { tip: '#cdb996', r: 0.185, y: 1.44, l: 0.15, n: 800, thick: 0.045 }); for (const d of [1, -1] as const) { const h: V3 = [d * 0.47, 1.04, 0.26]; arm(b, d, h, { c: s, r: 1.45, w: 1.3, f: 'matte', glove: '#4a3020', cuff: '#3a2418' }); for (let i = -1; i <= 1; i++) b.add(horn([[0, 0, 0], [0, -0.01, 0.08], [0, -0.05, 0.14]], 0.015), BONE, { at: [h[0] + i * 0.032, h[1], h[2] + 0.04] }, 'bone'); } },
  gunner(b, c, d) { legs(b, '#33312f', { top: 0.42 }); torso(b, '#8a8070'); skirt(b, c, { y0: 0.34, hem: 0.28, open: 0.4, lining: d, trim: '#8a6a3a' }); b.add(new Sculpt(0.018).ball([0, 1.27, 0], [0.18, 0.165, 0.132], c).ball([0, 1.1, 0], [0.16, 0.12, 0.116], c, { k: 0.05 }).geo({ rough: 0.006 }), '', {}, 'cloth'); for (let i = 0; i < 4; i++) b.pair(ball(0.0085, 8), '#a8843c', { at: [0.045, 1.35 - i * 0.07, 0.136] }, 'metal'); belt(b, HIDE, { buckle: '#a8843c', pouch: true, r: 0.17 }); strap(b, HIDE, 1.08); both(b, [0.32, 1.12, 0.27], [-0.3, 1.02, 0.2], { c, glove: '#2a2420', cuff: '#8a6a3a', r: 1.05 }); cannon(b, [0.32, 1.13, 0.2], IRON); },
};

/* ───── 自分でつくる仲間。衣・面・髪・得物を組み合わせる ───── */
const WEAR: Record<string, (b: B, c: string, t: string) => number> = {
  coat(b, c, t) {
    legs(b, '#262830', { boot: '#36261d', top: 0.44 });
    torso(b, '#2a2d36');
    cuirass(b, '#929aa6', { trim: '#58606c', f: 'metal' });
    skirt(b, DARK(c, 0.38), { y0: 0.2, hem: 0.31, open: 0.44, trim: t, lining: c });
    for (const s of [1, -1] as const) {
      b.add(horn([[s * 0.145, 1.46, 0.055], [s * 0.158, 1.32, 0.128], [s * 0.135, 1.15, 0.136], [s * 0.12, 1.03, 0.122]], 0.036, { flat: 0.25, tip: 0.78, seg: 14 }), c, {}, 'cloth');
    }
    pads(b, '#8e96a2', { r: 0.1, x: 0.205, n: 3, trim: '#58606c' });
    b.add(drape([[0.27, 1.34], [0.235, 1.41], [0.18, 1.465], [0.105, 1.495]], { folds: 7, depth: 0.15, from: 0.44, arc: Math.PI * 2 - 0.88, squash: 0.9 }), c, {}, 'cloth');
    belt(b, HIDE, { buckle: t, pouch: true, r: 0.17 });
    strap(b, HIDE, 1.07);
    cape(b, DARK(c, 0.32), { w: 0.39, trim: t });
    return 1;
  },
  plate(b, c, t) { legs(b, '#33353c', { plate: '#8c949e', w: 1.14, boot: '#4a4e56' }); torso(b, DARK(c, 0.5), { w: 1.14 }); cuirass(b, '#98a0aa', { w: 1.18, trim: t }); tassets(b, '#858d98', { r: 0.185, len: 0.3, lace: c }); tabard(b, c, { w: 0.24, y0: 0.44, r0: 0.3, r1: 0.2, trim: t }); belt(b, HIDE, { r: 0.192, buckle: t }); pads(b, '#98a0aa', { r: 0.128, x: 0.235, trim: t }); return 1.14; },
  shinobi(b, c, t) { const k = DARK(c, 0.25); legs(b, '#3a332c', { boot: '#2c2018', top: 0.36, loose: 0.01, w: 0.94, stance: 0.09 }); torso(b, '#a89f8c', { w: 0.93 }); b.add(new Sculpt(0.018).ball([0, 1.27, 0], [0.17, 0.16, 0.126], '#5a3b26').ball([0, 1.12, 0], [0.15, 0.12, 0.11], '#5a3b26', { k: 0.05 }).geo({ rough: 0.003 }), '', {}, 'leather'); skirt(b, '#4a3a2c', { y0: 0.66, hem: 0.23, open: 0.5, trim: t }); belt(b, '#3a2418', { r: 0.16, t: 0.03, buckle: GOLD, pouch: true }); strap(b, '#3a2418', 0.96); cape(b, k, { w: 0.34, y0: 0.5, seed: 4 }); b.add(ring(0.118, 0.034, Math.PI * 2, 34), k, { at: [0, 1.462, 0.004], rot: [Math.PI / 2 - 0.16, 0, 0], size: [1.12, 1, 0.92] }, 'cloth'); return 0.94; },
  robe(b, c, t) { legs(b, '#2a2830', { top: 0.2 }); torso(b, '#b9ae98'); skirt(b, '#b9ae98', { y0: 0.08, hem: 0.3, folds: 13, depth: 0.14 }); skirt(b, c, { y0: 0.05, hem: 0.38, open: 0.34, trim: t, lining: DARK(c) }); collar(b, t); belt(b, DARK(c), { buckle: t, pouch: true }); b.add(drape([[0.25, 1.14], [0.24, 1.26], [0.205, 1.4], [0.1, 1.5]], { folds: 8, depth: 0.2, squash: 0.85, from: 0.3, arc: 5.68 }), c, {}, 'cloth'); cape(b, DARK(c, 0.3), { w: 0.42, trim: t }); return 1; },
  gown(b, c, t) { legs(b, '#3a3238', { top: 0.2 }); torso(b, c, { w: 0.9 }); skirt(b, LIGHT(c, 0.4), { y0: 0.03, hem: 0.38, folds: 16, depth: 0.16, waist: 0.136, y1: 1.1 }); skirt(b, c, { y0: 0.06, hem: 0.42, open: 0.5, folds: 11, trim: t, waist: 0.142, y1: 1.1, lining: LIGHT(c, 0.15) }); belt(b, DARK(c), { r: 0.147, t: 0.04, y: 1.1, buckle: t, f: 'silk' }); collar(b, LIGHT(c, 0.45), 0.95); return 0.9; },
  fur(b, c, t) { legs(b, '#4a3a2c', { w: 1.06, f: 'leather' }); torso(b, '#6b5340', { w: 1.06 }); skirt(b, '#5a4230', { y0: 0.42, hem: 0.3, folds: 7, depth: 0.16, waist: 0.17, f: 'leather' }); tabard(b, c, { w: 0.3, y0: 0.5, r0: 0.3, r1: 0.19, trim: t }); belt(b, '#3a2418', { r: 0.18, buckle: t, pouch: true }); b.add(new Sculpt(0.02).ball([0, 1.28, 0], [0.19, 0.17, 0.14], '#6b4e36').ball([0, 1.1, 0], [0.168, 0.13, 0.124], '#6b4e36', { k: 0.05 }).geo({ rough: 0.01 }), '', {}, 'fur'); fur(b, '#8f7a60', { tip: '#d9c8a8', r: 0.165, l: 0.16, n: 1000, thick: 0.05 }); fur(b, '#7a664e', { tip: '#b9a482', r: 0.29, y: 0.44, l: 0.08, n: 500, down: 1.2, thick: 0.012 }); return 1.06; },
};
const HOLD: Record<string, (b: B, a: ArmOpt, t: string) => void> = {
  sword(b, a, t) { both(b, [0.34, 1.02, 0.27], [-0.34, 0.96, 0.14], a); blade(b, [0.34, 1.02, 0.28], [0.45, 0.15, -0.6], 0.84, '#c6cdd6', t, 0.039); },
  spear(b, a, t) { both(b, [0.37, 1.16, 0.22], [-0.34, 0.96, 0.14], a); pole(b, [0.375, 0.02, 0.24], 2.0, WOOD); tip(b, [0.375, 2.03, 0.24], 1.1, '#c6cdd6', t); },
  heavy(b, a, t) { both(b, [0.36, 1.12, 0.26], [-0.34, 0.98, 0.16], a); pole(b, [0.3, 0.3, 0.28], 1.46, WOOD, [0, 0, -0.08], 0.018); b.add(box(0.3, 0.16, 0.16, 0.016), IRON, { at: [0.42, 1.78, 0.28], rot: [0, 0, -0.08] }, 'metal'); for (const s of [-1, 1]) b.add(box(0.026, 0.185, 0.185, 0.008), t, { at: [0.42 + s * 0.115, 1.78 - s * 0.01, 0.28], rot: [0, 0, -0.08] }, 'metal'); },
  dagger(b, a, t) { both(b, [0.34, 1.1, 0.28], [-0.38, 1.22, 0.14], a); blade(b, [0.34, 1.1, 0.29], [1.35, 0.1, 0], 0.38, '#c6cdd6', t, 0.03); blade(b, [-0.38, 1.22, 0.15], [0.6, 0, 1.6], 0.38, '#c6cdd6', t, 0.03); },
  bow(b, a, t) { both(b, [0.33, 1.22, 0.27], [-0.3, 1.12, 0.22], a); bow(b, [0.33, 1.22, 0.2], WOOD, 1.15); quiver(b, '#4a3020', t); },
  fist(b, a, t) { for (const [s, h] of [[1, [0.34, 1.18, 0.34]], [-1, [-0.3, 1.28, 0.28]]] as const) { arm(b, s, h as unknown as V3, { ...a, r: 1.15 }); b.add(new Sculpt(0.012).ball(h as unknown as V3, [0.055, 0.056, 0.06], '#7c838c').block([h[0], h[1], h[2] + 0.045], [0.045, 0.03, 0.016], t, { k: 0.008 }).geo(), '', {}, 'metal'); } },
};
/** 顔のおおい。p は飾りの色、h は髪の色 */
const beak = (snout: number, o: Partial<Helm> = {}): Helm => ({ steel: '#8d96a2', form: { snout, at: -0.1, tall: 0.13, wide: 0.4 }, slit: [[0.16, 0.024], [0.4, 0.044], [0.74, 0.066]], ...o });
const metal = (p: string) => mixColor('#8d96a2', p, 0.3);
const FACE: Record<string, (b: B, p: string, h: string, hair: string) => void> = {
  // 街を歩く一般住民用（townView.ts）
  human(b, p, h, hair) { shade(b); bangs(b, h, { to: -0.02, from: { kasa: 0.07, witch: 0.16, horned: 0.05 }[hair], tip: LIGHT(h, 0.2) }); scarf(b, mixColor(p, '#4a5a68', 0.45), { top: -0.045 }); },
  // 自作キャラ標準の「冒険者の兜」（2D立ち絵 made.webp と揃えた側翼・鶏冠・正面からも映える大きな羽根飾りつきバイザーヘルメット）
  visor(b, p, h, hair) {
    const st = metal(p);
    helm(b, { steel: st, trim: GOLD, split: true, form: { snout: 0.09, at: -0.08, tall: 0.16, wide: 0.36 }, slit: [[0.08, 0.024], [0.38, 0.036], [0.74, 0.048]] });
    b.add(horn([[0, HY + 0.16, 0.29], [0, HY + 0.4, 0.06], [0, HY + 0.35, -0.22]], 0.044, { flat: 2.1, tip: 0.4, seg: 14 }), GOLD, {}, 'metal');
    b.pair(horn([[0.29, HY + 0.05, 0.08], [0.365, HY + 0.19, -0.02], [0.405, HY + 0.34, -0.14]], 0.058, { flat: 0.25, tip: 0.12, seg: 10 }), LIGHT(st, 0.18), {}, 'metal');
    if (hair !== 'hood' && hair !== 'kasa' && hair !== 'witch') {
      const hi = LIGHT(h, 0.28);
      for (const [p0, p1, p2, p3, r] of [
        [[0, HY + 0.37, -0.06], [-0.14, HY + 0.48, -0.2], [-0.28, HY + 0.24, -0.3], [-0.3, HY - 0.18, -0.26], 0.108],
        [[0, HY + 0.35, -0.1], [-0.06, HY + 0.44, -0.34], [-0.14, HY + 0.16, -0.48], [-0.14, HY - 0.24, -0.44], 0.1],
      ] as const) {
        b.add(horn([p0, p1, p2, p3], r, { flat: 0.5, swell: 0.26, tip: 0.06, seg: 14 }), h, {}, 'hair', hi);
      }
    }
  },
  wolf(b, p, h) { helm(b, beak(0.15, { steel: metal(p) })); ears(b, h, LIGHT(h, 0.6), 0.18, 0.28, 0.11); },
  fox(b, p, h) { helm(b, beak(0.22, { steel: metal(p), ridge: false })); ears(b, h, LIGHT(h, 0.6), 0.16, 0.36, 0.1); },
  cat(b, p, h) { helm(b, beak(0.07, { steel: metal(p) })); ears(b, h, LIGHT(h, 0.5), 0.18, 0.2, 0.12); },
  bird(b, p, h) { helm(b, beak(0.3, { steel: metal(p), ridge: false })); for (let i = 0; i < 4; i++) b.pair(horn([[0.27, HY + 0.02 + i * 0.045, 0.04], [0.38, HY + 0.1 + i * 0.06, -0.02], [0.46, HY + 0.2 + i * 0.07, -0.15]], 0.04, { flat: 0.4 }), i % 2 ? h : LIGHT(h, 0.25), {}, 'cloth'); },
  oni(b, p) { helm(b, { steel: mixColor('#5a2a2a', p, 0.12), split: true }); b.pair(horn([[0.15, HY + 0.24, 0.12], [0.27, HY + 0.4, 0.14], [0.22, HY + 0.62, 0.0]], 0.058, { tip: 0.1 }), '#3a2f2a', {}, 'gloss', '#8a7a64'); },
  iron(b, p) { helm(b, { steel: metal(p) }); },
  skull(b, p) { helm(b, { steel: mixColor('#d8cdb6', p, 0.1), trim: '#8a7a5c', split: true, ridge: false }); },
};
/** 髪とかぶり物 */
const HAIR: Record<string, (b: B, c: string, t: string) => void> = {
  short(b, c) { const l = LIGHT(c, 0.22); skullcap(b, c, 1.08); locks(b, c, [[[0.05, HY + 0.33, 0.12], [0.15, HY + 0.3, 0.3], [0.2, HY + 0.13, 0.33], 0.08], [[0.2, HY + 0.24, 0.1], [0.33, HY + 0.12, 0.16], [0.33, HY - 0.06, 0.15], 0.085], [[0.18, HY + 0.18, -0.16], [0.32, HY + 0.02, -0.22], [0.3, HY - 0.14, -0.24], 0.11]], l, true); locks(b, c, [[[0, HY + 0.32, 0.12], [-0.05, HY + 0.31, 0.31], [-0.02, HY + 0.15, 0.36], 0.07], [[0, HY + 0.12, -0.24], [0, HY - 0.04, -0.36], [0, HY - 0.2, -0.32], 0.13]], l); },
  long(b, c) { const l = LIGHT(c, 0.22); skullcap(b, c, 1.08); locks(b, c, [[[0.06, HY + 0.33, 0.1], [0.17, HY + 0.28, 0.3], [0.24, HY + 0.08, 0.31], 0.08], [[0.24, HY + 0.2, 0.08], [0.36, HY - 0.08, 0.14], [0.3, HY - 0.52, 0.2], 0.085], [[0.2, HY + 0.14, -0.14], [0.36, HY - 0.2, -0.22], [0.3, HY - 0.72, -0.28], 0.13]], l, true); locks(b, c, [[[0, HY + 0.12, -0.24], [0, HY - 0.3, -0.42], [0, HY - 0.86, -0.4], 0.17]], l); },
  tail(b, c, t) { const l = LIGHT(c, 0.22); skullcap(b, c, 1.07); locks(b, c, [[[0.04, HY + 0.33, 0.12], [0.16, HY + 0.29, 0.3], [0.24, HY + 0.1, 0.3], 0.07], [[0.25, HY + 0.18, 0.1], [0.33, HY - 0.02, 0.16], [0.3, HY - 0.24, 0.18], 0.05]], l, true); b.add(ring(0.07, 0.03), t, { at: [0, HY + 0.36, -0.2], rot: [0.7, 0, 0] }); locks(b, c, [[[0, HY + 0.36, -0.2], [0.06, HY + 0.44, -0.5], [0.1, HY - 0.1, -0.6], 0.13], [[0, HY + 0.36, -0.2], [-0.08, HY + 0.34, -0.48], [-0.1, HY - 0.3, -0.52], 0.1]], l); },
  wild(b, c) { const l = LIGHT(c, 0.3); skullcap(b, c, 1.08); for (let i = 0; i < 7; i++) { const a = -1.35 + i * 0.45; locks(b, c, [[[Math.sin(a) * 0.2, HY + 0.2 + Math.cos(a) * 0.08, 0.04], [Math.sin(a) * 0.36, HY + 0.28 + Math.cos(a) * 0.18, -0.02], [Math.sin(a) * 0.5, HY + 0.3 + Math.cos(a) * 0.34, -0.12], 0.11]], l); } locks(b, c, [[[0.08, HY + 0.32, 0.1], [0.2, HY + 0.42, 0.26], [0.26, HY + 0.32, 0.36], 0.075], [[0.16, HY + 0.14, -0.2], [0.34, HY + 0.12, -0.42], [0.46, HY + 0.2, -0.56], 0.13]], l, true); },
  hood(b, c, t) { cowl(b, c, { k: helmed ? 1.08 : 1, trim: mixColor(t, c, 0.5) }); b.add(ring(0.21, 0.08), c, { at: [0, 1.02, 0.0], rot: [Math.PI / 2 - 0.1, 0, 0] }); b.add(ball(0.04, 12), t, { at: [0, 0.98, 0.27] }, 'metal'); },
  kasa(b, c, t) { skullcap(b, DARK(c), 1.02); locks(b, c, [[[0.2, HY + 0.08, -0.12], [0.33, HY - 0.12, -0.18], [0.28, HY - 0.34, -0.22], 0.1]], LIGHT(c, 0.2), true); hat(b, '#5a4330', t, '#d8cdb4'); },
  horned(b, c, t) { b.add(new THREE.SphereGeometry(0.35, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), c, { at: [0, HY + 0.07, -0.03], size: [1, 1.02, 1.04] }, 'metal'); b.add(ring(0.35, 0.03), t, { at: [0, HY + 0.09, -0.03], rot: [Math.PI / 2 - 0.08, 0, 0] }, 'metal'); b.pair(horn([[0.26, HY + 0.2, 0.06], [0.52, HY + 0.32, 0.08], [0.56, HY + 0.66, 0.1]], 0.075), IVORY, {}, 'gloss', t); b.add(box(0.05, 0.3, 0.03, 0.012), t, { at: [0, HY + 0.06, 0.335], rot: [-0.06, 0, 0] }, 'metal'); b.add(turned([[0.35, 0], [0.335, 0.22]], { from: Math.PI * 0.62, arc: Math.PI * 0.76 }), mixColor(c, '#15161d', 0.25), { at: [0, HY - 0.13, -0.03] }, 'metal'); },
  witch(b, c, t) { const l = LIGHT(c, 0.25); skullcap(b, DARK(c, 0.2), 1.04); b.add(turned([[0.62, 0.0], [0.6, 0.03], [0.34, 0.06], [0.3, 0.14], [0.2, 0.42], [0.1, 0.66], [0, 0.72]], undefined, 32), c, { at: [0, HY + 0.2, -0.04], rot: [-0.12, 0, 0.05] }, 'matte', l); b.add(horn([[0.02, HY + 0.82, -0.12], [0.1, HY + 1.0, -0.2], [0.26, HY + 0.96, -0.24]], 0.09), c, {}, 'matte', l); b.add(ring(0.315, 0.035), t, { at: [0, HY + 0.31, -0.05], rot: [Math.PI / 2 - 0.12, 0.05, 0] }); b.add(box(0.1, 0.09, 0.03, 0.01), GOLD, { at: [0, HY + 0.33, 0.27] }, 'metal'); locks(b, DARK(c, 0.1), [[[0.22, HY + 0.12, 0.06], [0.34, HY - 0.1, 0.12], [0.28, HY - 0.4, 0.16], 0.08], [[0.18, HY + 0.08, -0.16], [0.32, HY - 0.16, -0.24], [0.24, HY - 0.46, -0.28], 0.12]], l, true); },
};
function dress(b: B, look: Look) {
  const c = mixColor(TINTS[look.c1] ?? TINTS[0]!, '#1a1712', 0.2); const h = DYES[look.c2] ?? DYES[0]!; const p = PAINTS[look.c3] ?? PAINTS[0]!; const t = look.mask === 'iron' || look.mask === 'visor' || look.c3 === 0 ? GOLD : mixColor(p, '#6b5430', 0.25); const w = (WEAR[look.wear] ?? WEAR.coat)!(b, c, t); const k = look.wear;
  (HOLD[look.arms] ?? HOLD.sword)!(b, { c: k === 'plate' ? DARK(c, 0.4) : k === 'shinobi' ? '#a89f8c' : k === 'fur' ? '#6b5340' : c, glove: k === 'robe' || k === 'gown' ? undefined : '#2a2420', plate: k === 'plate' ? '#8c949e' : k === 'shinobi' ? '#5a3b26' : k === 'coat' ? '#6b727c' : k === 'fur' ? '#4a3424' : undefined, wide: k === 'robe' ? 0.07 : k === 'gown' ? 0.045 : 0, r: k === 'plate' ? 1.15 : k === 'gown' ? 0.88 : 1, w }, t); head(b, (q) => { (FACE[look.mask] ?? FACE.visor)!(q, p, h, look.hair); helmed = look.mask !== 'human' && look.mask in FACE; (HAIR[look.hair] ?? HAIR.short)!(q, h, t); helmed = false; });
}
const readLook = (key: string): Look => { try { return JSON.parse(key.slice(5)) as Look; } catch { return { wear: 'coat', mask: 'visor', hair: 'short', arms: 'sword', c1: 0, c2: 0, c3: 0 }; } };

/** 盤に立てる台座。黒い塗りの台に、土をひとすくい */
function plinth(b: B, c: string, r = 0.5) { b.add(turned([[0, -0.11], [r, -0.11], [r + 0.02, -0.095], [r + 0.016, -0.06], [r - 0.012, -0.035], [r - 0.006, -0.012], [r - 0.03, 0], [r - 0.05, 0]], undefined, 56), '#16130f', {}, 'gloss'); b.add(ring(r + 0.008, 0.0085, Math.PI * 2, 56), c, { at: [0, -0.062, 0], rot: [Math.PI / 2, 0, 0] }, 'metal'); b.add(turned([[r - 0.045, -0.004], [r * 0.7, 0.004], [r * 0.3, 0.007], [0, 0.008]], undefined, 40), '#5a4a38', {}, 'ground'); b.add(blades(70, (i) => { const a = rnd(i, 1) * 6.283; const d = r * (0.62 + 0.27 * rnd(i, 2)); return { p: [Math.cos(a) * d, 0, Math.sin(a) * d], d: [(rnd(i, 3) - 0.5) * 0.8, 1, (rnd(i, 4) - 0.5) * 0.8], l: 0.035 + rnd(i, 5) * 0.045, w: 0.0045, c: new THREE.Color('#5f6a38').lerp(new THREE.Color('#a39a5c'), rnd(i, 6)) }; }), '', {}, 'leaf'); }

export interface FigureOpt { plinth?: string; /** またがった姿 */ ride?: boolean; /** 乗っている獣（mon:…） */ mount?: string; /** 大写し用の細かい彫り */ fine?: boolean; /** 遠くに小さく立つとき用の、軽い彫り */ far?: boolean }
const cache = new Map<string, Parts>();
const plinthCache = new Map<string, Parts>();
function plinthGroup(color: string): THREE.Group {
  let p = plinthCache.get(color);
  if (!p) {
    const b = new Builder(0.34); b.base = 'cloth'; b.mute = 0.16; b.dim = 0.84;
    plinth(b, color);
    p = b.merged();
    plinthCache.set(color, p);
  }
  return toGroup(p);
}
/** 自作の姿は組み合わせが多いので、古いものから手放す */
function trim() { const o = [...cache.keys()].filter((k) => k.startsWith('look:')); for (const k of o.slice(0, Math.max(0, o.length - 24))) { Object.values(cache.get(k)!).forEach((g) => g.dispose()); cache.delete(k); } }
/** key: 人物ID / look:自作の見た目 / mon:魔物 / mob:勢力:兵種。color は一般兵の旗の色 */
export function figure(who: string, color: string, opt: FigureOpt = {}): THREE.Group {
  const key = figOf(who);
  const g = opt.plinth ? plinthGroup(opt.plinth) : new THREE.Group(); const hand = hasPixelSprite(key);
  const mesh = opt.mount && hand ? mountedMesh(key, opt.mount, SEAT[opt.mount.slice(4)] ?? [0.8, -0.1], () => model(opt.mount!, color)) : hand ? buildPixelSpriteMesh(key) : bakedMesh(key, () => model(key, color));
  if (mesh) g.add(mesh); return g;
}
/** 勢力ごとの布の色 */
const CLOTH: Record<string, string> = { crimson: '#a8342a', banquet: '#6d4688', coffin: '#4a6a72', fang: '#8a5a34', free: '#3f6ea3' };
/** 3Dの型を組み、動作のコマごとにドット絵に焼く。獣や魔物は横顔が見える向き、人は正面寄り。焼き終えたら型は手放す */
function model(key: string, color: string): Model {
  const mon = key.startsWith('mon:'); let man: THREE.Group | null = null;
  return {
    // 兵は頭身を縮めた分だけ低くなるので、大きめに焼いて名のある人物と背をそろえる
    shot: (act, i, o = {}) => { man ??= sculpt(key, color, { fine: true }); const q = bake(man, { yaw: mon ? (UPRIGHT.has(key.slice(4)) ? 0.5 : 0.95) : 0.45, unit: mon ? 66 : 71, chibi: !mon, ...(act ? { warp: warpOf(key, act, i) } : {}), ...o }); return q && !mon ? { ...q, unit: 66 } : q; },
    free: () => { man?.traverse((q) => { (q as THREE.Mesh).geometry?.dispose(); }); man = null; for (const k of [...cache.keys()]) if (k.startsWith(`${key}@`)) cache.delete(k); },
  };
}
const UPRIGHT = new Set(['golem', 'maw', 'shade', 'slime', 'treant', 'wisp']);
/** 3Dの型 */
export function sculpt(key: string, flag: string, opt: FigureOpt = {}): THREE.Group {
  const color = (key.startsWith('mob:') && CLOTH[key.split(':')[1]!]) || flag;
  const id = `${key}@${key in FIGURES ? '' : color}@${opt.plinth ?? ''}${opt.ride ? 'r' : ''}${opt.fine ? 'f' : opt.far ? 'l' : ''}`; let parts = cache.get(id);
  if (!parts) {
    const b = new Builder(0.34); b.base = 'cloth'; b.mute = 0.16; b.dim = 0.84; riding = !!opt.ride; GRAIN.k = opt.fine ? 1 : opt.far ? 2.6 : 1.5; GRAIN.sharp = !!opt.far;
    if (Object.hasOwn(FIGURES, key)) FIGURES[key]!(b);
    else if (key.startsWith('look:')) dress(b, readLook(key));
    else if (key.startsWith('mon:')) (MONSTERS[key.slice(4)] ?? MONSTERS.slime)!(b);
    else { const p = key.split(':'); const faction = p[0] === 'mob' ? p[1]! : 'free'; const cls = ((p[0] === 'mob' ? p[2] : p[1]) ?? 'sword') as ClassId; const c = mixColor(color, '#3a2a20', 0.15); (KIT[cls] ?? KIT.sword)(b, c, mixColor(color, '#15161d', 0.55)); head(b, (q) => (HEADS[faction] ?? HEADS.free)!(q, c)); }
    riding = false; if (opt.plinth) plinth(b, opt.plinth); GRAIN.k = 1; GRAIN.sharp = false;
    parts = b.merged(); cache.set(id, parts); if (key.startsWith('look:')) trim();
  }
  return toGroup(parts);
}
export const FIGURE_CLASSES = Object.keys(KIT) as ClassId[];

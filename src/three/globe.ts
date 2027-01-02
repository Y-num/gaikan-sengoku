/** 結晶になった街の器。ガラスの覆い、木と真鍮の台、街のあちこちに生えた結晶 */
import * as THREE from 'three';
import { Builder, ring, rnd, toGroup } from './kit';
import type { P2 } from './townPlan';

/** 器の半径と、中心の奥行き。街の壁のかどまで入る */
export const GLOBE_R = 17.4; export const GLOBE_Z = -0.8;
/** 覆いの材料。片づけるときに捨てる */
const used = new Set<THREE.Material>(); export const GLOBE = { clear() { used.forEach((m) => m.dispose()); used.clear(); } };
/** 丸い地面。海のある街では、海ぎわで切る */
export function chord(sea: number): THREE.BufferGeometry { const g = new THREE.CylinderGeometry(GLOBE_R - 0.05, GLOBE_R - 0.05, 0.1, 96); g.translate(0, -0.07, GLOBE_Z); const p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) if (p.getZ(i) > sea) p.setZ(i, sea); return g; }
export function dome(): THREE.Group {
  const g = new THREE.Group(); const glass = (side: THREE.Side, k: number) => { const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side, blending: THREE.AdditiveBlending, uniforms: { k: { value: k } },
    vertexShader: 'varying vec3 n; varying vec3 v; varying vec3 w; void main(){ vec4 p = modelViewMatrix * vec4(position,1.); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); w = position; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform float k; varying vec3 n; varying vec3 v; varying vec3 w; void main(){ float f = pow(1. - abs(dot(normalize(n), normalize(v))), 2.6); vec3 h = normalize(vec3(-.5,.75,.45)); float s = smoothstep(.9975,.9998,dot(normalize(w),h))*.55 + smoothstep(.02,.0,abs(dot(normalize(w),normalize(vec3(.72,.12,-.68)))))*smoothstep(.5,.9,normalize(w).y)*.12; gl_FragColor = vec4(mix(vec3(.45,.78,1.),vec3(1.),f*.6)*(f*.75+s+.018)*k, 1.); }' }); used.add(m); return m; };
  const s = new THREE.SphereGeometry(GLOBE_R, 72, 36, 0, Math.PI * 2, 0, Math.PI / 2); for (const [side, k, order] of [[THREE.BackSide, 0.5, 5], [THREE.FrontSide, 1, 6]] as const) { const m = new THREE.Mesh(side === THREE.BackSide ? s : s.clone(), glass(side, k)); m.scale.y = 0.78; m.position.set(0, -0.1, GLOBE_Z); m.renderOrder = order; g.add(m); } return g;
}
/** 台 */
export function stand(): THREE.Group {
  const b = new Builder(0.1); const R = GLOBE_R; const put = (r0: number, r1: number, h: number, y: number, c: string, f: 'wood' | 'metal') => b.add(new THREE.CylinderGeometry(r0, r1, h, 96), c, { at: [0, y, GLOBE_Z] }, f);
  put(R + 0.1, R + 0.1, 0.5, -0.62, '#c79a4a', 'metal'); put(R + 0.5, R + 0.9, 0.7, -1.2, '#5a3a26', 'wood'); put(R + 1.3, R + 1.5, 0.4, -1.75, '#3f2819', 'wood'); b.add(ring(R + 0.12, 0.2, Math.PI * 2, 96), '#e0b860', { at: [0, -0.2, GLOBE_Z], rot: [Math.PI / 2, 0, 0] }, 'metal'); b.add(ring(R + 0.72, 0.1, Math.PI * 2, 96), '#c79a4a', { at: [0, -0.86, GLOBE_Z], rot: [Math.PI / 2, 0, 0] }, 'metal');
  return toGroup(b.merged(), false);
}
const HUE = ['#8fdcf7', '#b9a6ff', '#a6f0e0', '#d8f4ff'];
/** 結晶の群れ */
export function crystals(at: readonly P2[]): THREE.Group {
  const b = new Builder(0.1); const shard = new THREE.CylinderGeometry(0.62, 1, 1, 6); shard.translate(0, 0.5, 0); const tip = new THREE.ConeGeometry(0.62, 0.42, 6); tip.translate(0, 1.21, 0);
  at.forEach(([x, z], i) => { const big = i === at.length - 1 ? 2.6 : 0.8 + rnd(i, 4) * 0.9; for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.283 + rnd(i, k) * 1.2; const lean = k ? 0.34 + rnd(k, i) * 0.3 : 0; const h = (k ? 0.34 + rnd(i + k, 7) * 0.34 : 0.95) * big; const w = (k ? 0.07 : 0.11) * big; const put = { at: [x + (k ? Math.cos(a) * 0.1 * big : 0), -0.02, z + (k ? Math.sin(a) * 0.1 * big : 0)] as [number, number, number], rot: [Math.sin(a) * lean, a, -Math.cos(a) * lean] as [number, number, number], size: [w, h, w] as [number, number, number] }; const c = HUE[(i + (k > 2 ? 1 : 0)) % HUE.length]!; b.add(shard, c, put, k === 0 ? 'glow' : 'metal'); b.add(tip, c, put, k === 0 ? 'glow' : 'metal'); } });
  return toGroup(b.merged(), false);
}

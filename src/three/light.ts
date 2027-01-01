/** 光。どの場面でも同じ質感に見えるように、環境光と主光をまとめて作る */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/** どの場面も、晴れた空の色を背にする */
export const SKY = '#c6e8f3';
export const AIR = ['#f4fbff', '#f6d9cf'] as const;
export function makeRenderer(alpha: boolean): THREE.WebGLRenderer {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha, powerPreference: 'high-performance' });
  r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.0; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; return r;
}
export function ambient(r: THREE.WebGLRenderer, scene: THREE.Scene, k = 0.5) { const p = new THREE.PMREMGenerator(r); scene.environment = p.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = k; p.dispose(); }
export function keyLight(color: string, k: number, at: readonly [number, number, number], area: number, size = 1024) {
  const l = new THREE.DirectionalLight(color, k); l.position.set(...at); l.castShadow = true; l.shadow.mapSize.set(size, size); const c = l.shadow.camera; c.left = c.bottom = -area; c.right = c.top = area; c.near = 0.1; c.far = area * 8; l.shadow.bias = -0.0006; l.shadow.normalBias = 0.02; l.shadow.radius = 5; return l;
}

/** 朝・昼・夕・夜の光 */
const HOURS = [
  { at: 0, sun: '#ffecd0', k: 2.95, up: '#e6eff2', low: '#a89c90', h: 0.86, sky: '#d3d8d2', env: 0.34, n: 0 },
  { at: 0.6, sun: '#ffdba6', k: 2.85, up: '#ece5da', low: '#a8968a', h: 0.78, sky: '#d8d3c6', env: 0.3, n: 0.12 },
  { at: 0.82, sun: '#ff9f62', k: 2.1, up: '#c4b6d0', low: '#8a7674', h: 0.66, sky: '#b39c9a', env: 0.2, n: 0.6 },
  { at: 1, sun: '#8fa8f0', k: 0.85, up: '#6f82bc', low: '#3f3d58', h: 0.6, sky: '#38405c', env: 0.09, n: 1 },
] as const;
const T = new THREE.Color();
/** 窓から入る光。0=朝 〜 1=夜 */
export class Daylight {
  readonly hemi = new THREE.HemisphereLight(); readonly sun: THREE.DirectionalLight; readonly sky = new THREE.Color();
  constructor(private scene: THREE.Scene, from: readonly [number, number, number], area: number) { this.sun = keyLight('#ffffff', 1, from, area, 2048); scene.background = this.sky; scene.fog = new THREE.Fog('#ffffff', 24, 44); scene.add(this.hemi, this.sun, this.sun.target); this.set(0); }
  /** 夜の濃さ(0〜1)を返す */
  set(u: number): number {
    const i = Math.max(0, HOURS.findIndex((_, k) => k < HOURS.length - 1 && u <= HOURS[k + 1]!.at)); const a = HOURS[i]!; const b = HOURS[i + 1]!; const k = Math.min(1, Math.max(0, (u - a.at) / (b.at - a.at))); const mix = (p: number, q: number) => p + (q - p) * k; const col = (c: THREE.Color, p: string, q: string) => c.set(p).lerp(T.set(q), k);
    col(this.sun.color, a.sun, b.sun); this.sun.intensity = mix(a.k, b.k); col(this.hemi.color, a.up, b.up); col(this.hemi.groundColor, a.low, b.low); this.hemi.intensity = mix(a.h, b.h); this.scene.environmentIntensity = mix(a.env, b.env); col(this.sky, a.sky, b.sky); this.scene.fog!.color.copy(this.sky); return mix(a.n, b.n);
  }
}

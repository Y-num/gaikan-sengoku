/** ガラスの器に入った小さな国。育ち(0〜1)に合わせて、苔・草木・家・灯り・人が増えていく */
import * as THREE from 'three';
import { Builder, ball, cone, facet, horn, mixColor, ring, rnd, rod, turned, wave, type Finish, type Tag, type V3 } from './kit';
import { LAND, SITES, hip, rock } from './world';
import type { Terrain } from '../data/bases';

/* ───── 育つ質感 ───── */
/** 0=地面 1=育つもの 2=善政で咲く花 3=悪政で茂るいばら 4=歩く人 5=荒れ地の枯れ枝 6=はじめからある建物 */
const K = { ground: 0, plant: 1, bloom: 2, thorn: 3, folk: 4, dead: 5, fixed: 6 } as const;
/** 灯籠の置き場所（角度と、立つ育ち具合） */
const LAMPS = [[104, 0.44], [76, 0.52], [186, 0.66], [354, 0.72], [222, 0.82], [318, 0.9]] as const;
const LAMP_R = 0.625;
interface Shared { /** 島の中心と大きさ */ uC: { value: THREE.Vector4[] }; uG: { value: number[] }; uM: { value: number[] }; uH: { value: number[] }; uT: { value: number }; uN: { value: number } }
const HEAD = (n: number) => `attribute vec4 pv; attribute vec4 mt; attribute vec3 alt; uniform float uG[${n}]; uniform float uM[${n}]; uniform float uH[${n}]; uniform vec4 uC[${n}]; uniform float uT;
/* 灯りの届き具合。建物の窓と、立っている灯籠のまわりが明るい */
float pool(vec2 p, vec2 l, float k){ vec2 d=p-l; return exp(-dot(d,d)*k); }
float lamps(vec3 w, int i, float g){ vec4 c=uC[i]; vec2 p=(w.xz-c.xy)/c.z; float y=w.y/c.z; float s=pool(p,vec2(0.,.05),11.)*.75; ${LAMPS.map(([d, at]) => `s+=step(${at.toFixed(2)},g)*pool(p,vec2(${(Math.cos((d * Math.PI) / 180) * LAMP_R).toFixed(3)},${(Math.sin((d * Math.PI) / 180) * LAMP_R).toFixed(3)})*c.w,26.);`).join(' ')} return min(s,1.25)*smoothstep(-.12,.02,y)*exp(-max(0.,y-.12)*2.6); }
float popUp(float g, float b){ float k=clamp((g-b)/.045,0.,1.); float q=k-1.; return k<=0. ? 0. : 1.+2.9*q*q*q+1.9*q*q; }
`;
const MOVE = `int isle=int(mt.x+.5); float gr=uG[isle]; vec3 transformed=vec3(position);
if(mt.z>.5 && mt.z<5.5){
  float s; if(mt.z>4.5) s=1.-smoothstep(.12,.3,gr); else s=popUp(gr,pv.w)*mix(.8,1.08,smoothstep(pv.w,pv.w+.5,gr));
  if(mt.z>1.5&&mt.z<2.5) s*=smoothstep(-.4,.4,uM[isle]); if(mt.z>2.5&&mt.z<3.5) s*=smoothstep(-.4,.4,-uM[isle]);
  vec3 d=(transformed-pv.xyz)*s;
  if(mt.z>3.5&&mt.z<4.5){ float a=uT*mt.y+mt.w; vec3 o=pv.xyz-alt; float r=length(o.xz); d.y+=abs(sin(uT*5.+mt.w*3.))*.012*s; transformed=alt+vec3(cos(a)*r,o.y,sin(a)*r)+d; }
  else { float y=max(d.y,0.); transformed=pv.xyz+d; transformed.x+=sin(uT*1.4+pv.x*2.7+pv.z*1.9)*mt.y*y*y; transformed.z+=cos(uT*1.1+pv.z*2.3)*mt.y*y*y*.6; }
}`;
const TINT = `#include <color_vertex>
{ int q=int(mt.x+.5); if(mt.z<.5) vColor.rgb=mix(alt,color,smoothstep(mt.w-.1,mt.w+.1,uG[q]*1.3-.14)); vColor.rgb*=mix(vec3(1.),vec3(.62,.5,.44),uH[q]); vWarm=lamps(transformed,q,uG[q])*(1.-.55*uH[q]); }`;
function living<M extends THREE.Material>(m: M, u: Shared, lit: boolean): M {
  const n = u.uG.value.length;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); const depth = m instanceof THREE.MeshDepthMaterial;
    s.vertexShader = HEAD(n) + (depth ? '' : 'varying float vWarm;\n') + s.vertexShader.replace('#include <begin_vertex>', MOVE);
    if (depth) return;
    // 色は動いたあとの高さも使うので、位置の計算より後ろへ移す
    s.vertexShader = s.vertexShader.replace('#include <color_vertex>', '').replace('#include <project_vertex>', `${TINT}\n#include <project_vertex>`);
    s.fragmentShader = `varying float vWarm; uniform float uN;\n${s.fragmentShader}`;
    s.fragmentShader = lit ? s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb*vec3(1.,.6,.26)*(uN*vWarm*1.7);')
      : s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=mix(.82,1.45,uN);');
  };
  m.customProgramCacheKey = () => `living${n}${lit}${m.type}`; return m;
}

/* ───── 器 ───── */
interface Vessel { kind: 'cloche' | 'bowl' | 'frame'; h: number; n: number; wood: string; metal: string }
export const VESSEL: Record<Terrain, Vessel> = {
  plain: { kind: 'cloche', h: 1.06, n: 48, wood: '#9a7350', metal: '#c79a52' }, swamp: { kind: 'bowl', h: 0.4, n: 48, wood: '#6d5846', metal: '#8d8a80' },
  port: { kind: 'cloche', h: 0.98, n: 48, wood: '#b08a62', metal: '#c79a52' }, forest: { kind: 'bowl', h: 0.46, n: 48, wood: '#7d5f45', metal: '#8d8a80' },
  mine: { kind: 'frame', h: 1.06, n: 6, wood: '#4b4642', metal: '#a8734c' }, gorge: { kind: 'frame', h: 1.0, n: 8, wood: '#8a5a40', metal: '#c08a48' },
  cathedral: { kind: 'cloche', h: 1.2, n: 48, wood: '#c9b490', metal: '#d3a856' }, castle: { kind: 'frame', h: 1.3, n: 8, wood: '#34313a', metal: '#4c4a55' },
};
export const R = 0.94; export const DEPTH = 0.46;
/** 高さ y での器の半径 */
function bodyR(v: Vessel, y: number) { if (v.kind === 'bowl') { const t = Math.max(-1, Math.min(1, (y + 0.02) / (DEPTH + 0.06))); return R * (1.05 - 0.3 * t * t * (t < 0 ? 1 : 0.55)); } return v.kind === 'frame' ? R * (1.02 + 0.06 * (y + DEPTH)) : R; }
/** 角ばった器では、辺に合わせて半径を縮める */
const poly = (v: Vessel, a: number) => { if (v.kind !== 'frame') return 1; const s = (Math.PI * 2) / v.n; const m = ((a % s) + s) % s; return Math.cos(s / 2) / Math.cos(m - s / 2); };
const frameRings = (v: Vessel): [number, number][] => [[bodyR(v, -DEPTH), -DEPTH], [bodyR(v, v.h * 0.5), v.h * 0.5], [R * 0.66, v.h * 0.84], [0.05, v.h]];
function glassGeometry(v: Vessel): THREE.BufferGeometry {
  if (v.kind === 'frame') return facet(new THREE.LatheGeometry(frameRings(v).map(([x, y]) => new THREE.Vector2(x, y)), v.n, Math.PI / 2));
  if (v.kind === 'bowl') return new THREE.LatheGeometry(Array.from({ length: 10 }, (_, i) => { const y = -DEPTH + ((v.h + DEPTH) * i) / 9; return new THREE.Vector2(bodyR(v, y), y); }), 44);
  const h = v.h; return turned([[R, -DEPTH], [R, -0.1], [R, h * 0.3], [R * 0.99, h * 0.52], [R * 0.9, h * 0.74], [R * 0.68, h * 0.9], [R * 0.36, h * 0.985], [0.02, h]], undefined, 44, 2);
}
/** 木の台、金具、つまみ */
function stand(b: Builder, v: Vessel) {
  const y = -DEPTH; const r = bodyR(v, y); b.add(turned([[0, y - 0.15], [r * 1.02, y - 0.15], [r * 1.1, y - 0.12], [r * 1.11, y - 0.05], [r * 1.05, y - 0.005], [0, y]], undefined, 44, 2), v.wood, {}, 'gloss', mixColor(v.wood, '#ffffff', 0.14));
  if (v.kind === 'cloche') { b.add(ring(R * 1.012, 0.022, Math.PI * 2, 44), v.metal, { at: [0, y + 0.02, 0], rot: [Math.PI / 2, 0, 0] }, 'metal'); b.add(rod(0.05, 0.03, 0.05, 12), v.metal, { at: [0, v.h - 0.01, 0] }, 'metal').add(ball(0.07, 14), v.wood, { at: [0, v.h + 0.09, 0] }, 'gloss'); }
  if (v.kind === 'bowl') b.add(ring(bodyR(v, v.h), 0.02, Math.PI * 2, 44), '#f4fbf9', { at: [0, v.h, 0], rot: [Math.PI / 2, 0, 0] }, 'gloss');
  if (v.kind === 'frame') { const q = frameRings(v); for (let i = 0; i < v.n; i++) { const a = (i / v.n) * Math.PI * 2; const c = ((i + 1) / v.n) * Math.PI * 2; for (let k = 0; k < q.length; k++) { const at = (g: number, w: number): V3 => [Math.cos(g) * q[w]![0], q[w]![1], Math.sin(g) * q[w]![0]]; if (k < q.length - 1) b.add(bar(at(a, k), at(a, k + 1), 0.017), v.metal, {}, 'metal'); if (k < 3) b.add(bar(at(a, k), at(c, k), 0.017), v.metal, {}, 'metal'); } } b.add(ball(0.06, 12), v.metal, { at: [0, v.h + 0.01, 0] }, 'metal'); }
}
const bar = (p: V3, q: V3, r: number) => { const d = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]); const g = new THREE.CylinderGeometry(r, r, d.length(), 6); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); return g.translate((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2); };

/* ───── 土と地面 ───── */
interface Flora { a: string; b: string; path: string; leaf: string; leaf2: string; tree: 'round' | 'pine' | 'palm' | 'reed' | 'crystal' | 'maple' | 'cypress'; flower: readonly string[]; wall: string; roof: string; big: string }
const FLORA: Record<Terrain, Flora> = {
  plain: { a: '#6f9a45', b: '#8db154', path: '#dcc99c', leaf: '#5d9147', leaf2: '#86ad4f', tree: 'round', flower: ['#ffd24a', '#ffffff', '#f2934a'], wall: '#f2e7cf', roof: '#3c5a80', big: '#f6b6c4' },
  swamp: { a: '#4f8562', b: '#6c9c69', path: '#c4bb96', leaf: '#5f9460', leaf2: '#88a860', tree: 'reed', flower: ['#b79be8', '#f7f2ff', '#e58fc0'], wall: '#d9cdb0', roof: '#7a5a7a', big: '#cdb4f0' },
  port: { a: '#8db25c', b: '#d6c48e', path: '#ecdcae', leaf: '#4f9a58', leaf2: '#7dba5e', tree: 'palm', flower: ['#ff6f59', '#ffd24a', '#ff9ec0'], wall: '#f7e6c6', roof: '#c8643c', big: '#ff9f7a' },
  forest: { a: '#3f7f4a', b: '#5f9c50', path: '#b7a67c', leaf: '#34704a', leaf2: '#5c9650', tree: 'pine', flower: ['#ffffff', '#ff9fb4', '#ffe07a'], wall: '#d9c6a2', roof: '#5d7a48', big: '#e8f0a8' },
  mine: { a: '#5b8878', b: '#7e9c86', path: '#b9b2ab', leaf: '#5c8f80', leaf2: '#88ab8c', tree: 'crystal', flower: ['#8fd8f2', '#c8f0ff', '#ffe08a'], wall: '#cfc4b6', roof: '#6d5a48', big: '#a9d8f0' },
  gorge: { a: '#9a9a48', b: '#c28a52', path: '#ecca9c', leaf: '#d2683a', leaf2: '#e89a44', tree: 'maple', flower: ['#ff8a4a', '#ffd24a', '#f2584a'], wall: '#efd2a8', roof: '#8e2f2a', big: '#f0673f' },
  cathedral: { a: '#84ab5c', b: '#aabd70', path: '#efe2c4', leaf: '#5b8a4c', leaf2: '#83a65a', tree: 'cypress', flower: ['#ffffff', '#ffb3a0', '#ffd98a'], wall: '#fbf4e6', roof: '#b8452f', big: '#fff0d8' },
  castle: { a: '#4d7a72', b: '#6a8c86', path: '#a9a3b4', leaf: '#3c6a66', leaf2: '#5f8c84', tree: 'pine', flower: ['#a8b4ff', '#ffffff', '#d8a0ff'], wall: '#c9c4d4', roof: '#6a4fa8', big: '#c0b0ff' },
};
/** 地面の起伏。建物のある真ん中は平ら */
const hill = (x: number, z: number, s: number) => { const r = Math.hypot(x, z); const k = Math.max(0, Math.min(1, (r - 0.62) / 0.24)); return k * k * (3 - 2 * k) * (wave(x * 2.6 + s * 3, z * 2.6 + s) * 0.17 - 0.03) * (z > 0.25 ? 0.4 : 1); };
function soil(b: Builder, v: Vessel, t: Terrain, seed: number, isle: number) {
  const f = FLORA[t]; const l = LAND[t]; const n = 54; const rings = 11; const [ox, oy, oz] = b.origin; const k0 = b.zoom; const A = new THREE.Color(f.a); const B = new THREE.Color(f.b); const P = new THREE.Color(f.path); const D = new THREE.Color(mixColor(l.rock, '#c4b59c', 0.55)); const E = new THREE.Color(mixColor(l.rock, '#8d8071', 0.5)); const c = new THREE.Color(); const e = new THREE.Color();
  const pos: number[] = []; const col: number[] = []; const alt: number[] = []; const th: number[] = []; const idx: number[] = [];
  for (let k = 0; k <= rings; k++) for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2; const r = (k / rings) * bodyR(v, 0) * poly(v, a) * 0.962; const x = Math.cos(a) * r; const z = Math.sin(a) * r; pos.push(x * k0 + ox, hill(x, z, seed) * k0 + oy, z * k0 + oz);
    const w = wave(x * 5 + seed * 7, z * 5 + seed); c.copy(A).lerp(B, wave(x * 3.1 + seed * 5, z * 3.1)); const q = Math.hypot(x, z); const road = Math.max(0, 1 - Math.abs(q - 0.555) / 0.06) ; const gate = Math.abs(x) < 0.1 && z > 0.2 && z < 0.55 ? 0.8 : 0; c.lerp(P, Math.min(0.92, Math.max(road * 1.4, gate))); col.push(c.r, c.g, c.b);
    e.copy(D).lerp(E, w * 0.8 + rnd(i, k) * 0.2); alt.push(e.r, e.g, e.b); th.push(isle, 0, K.ground, 0.12 + 0.62 * wave(x * 4.2 + seed * 2, z * 4.2 + 9) + rnd(i * 3, k + seed) * 0.12);
  }
  for (let k = 0; k < rings; k++) for (let i = 0; i < n; i++) { const p = k * n + i; const q = k * n + ((i + 1) % n); if (k) idx.push(p, q, p + n); idx.push(q, q + n, p + n); }
  const g = new THREE.BufferGeometry(); const F = (a: number[], s: number) => new THREE.Float32BufferAttribute(a, s); g.setAttribute('position', F(pos, 3)); g.setAttribute('color', F(col, 3)); g.setAttribute('alt', F(alt, 3)); g.setAttribute('mt', F(th, 4)); g.setAttribute('pv', F(new Array(th.length).fill(0), 4)); g.setIndex(idx); g.computeVertexNormals(); b.raw(g.toNonIndexed());
  // ガラス越しに見える地層。上から苔、黒土、砂、炭、小石
  const band: [number, number, string][] = [[0, -0.045, ''], [-0.045, -0.2, '#5a4332'], [-0.2, -0.255, mixColor(l.rock, '#e4cfa2', 0.62)], [-0.255, -0.31, '#3d3936'], [-0.31, -DEPTH, '#a9a297']]; const m = 54; const wob = (y: number, a: number) => (y === 0 || y === -DEPTH ? 0 : 0.022 * Math.sin(a * 3 + seed * 5 + y * 40) + 0.014 * Math.sin(a * 7 + seed + y * 90));
  const p2: number[] = []; const c2: number[] = []; const a2: number[] = []; const t2: number[] = []; const i2: number[] = [];
  band.forEach(([y0, y1, hex], s) => { for (const y of [y0, y1]) for (let i = 0; i < m; i++) { const a = (i / m) * Math.PI * 2; const r = bodyR(v, y) * poly(v, a) * 0.962; const yy = y === 0 ? hill(Math.cos(a) * r, Math.sin(a) * r, seed) : y + wob(y, a); p2.push(Math.cos(a) * r * k0 + ox, yy * k0 + oy, Math.sin(a) * r * k0 + oz); if (hex) c.set(hex).multiplyScalar(0.88 + rnd(i * 5 + s, seed * 9) * 0.24); else c.copy(A).lerp(B, rnd(i, seed)); c2.push(c.r, c.g, c.b); if (hex) e.copy(c); else e.copy(E); a2.push(e.r, e.g, e.b); t2.push(isle, 0, hex ? K.fixed : K.ground, 0.3 + rnd(i, 3) * 0.3); } const o = s * m * 2; for (let i = 0; i < m; i++) { const j = (i + 1) % m; i2.push(o + i, o + j, o + m + i, o + j, o + m + j, o + m + i); } });
  const h = new THREE.BufferGeometry(); h.setAttribute('position', F(p2, 3)); h.setAttribute('color', F(c2, 3)); h.setAttribute('alt', F(a2, 3)); h.setAttribute('mt', F(t2, 4)); h.setAttribute('pv', F(new Array(t2.length).fill(0), 4)); h.setIndex(i2); h.computeVertexNormals(); b.raw(h.toNonIndexed());
  b.tag = { root: [0, 0, 0], birth: 0, isle, kind: K.fixed }; const y = -DEPTH + 0.075; for (let i = 0; i < 34; i++) { const a = (i / 34) * Math.PI * 2 + rnd(i, seed) * 0.12; const r = bodyR(v, y) * poly(v, a) * 0.945; b.add(new THREE.IcosahedronGeometry(0.05 + rnd(i, 7) * 0.022, 0), i % 4 ? mixColor('#cdc6ba', l.rock, rnd(i, 5) * 0.7) : '#f0ece4', { at: [Math.cos(a) * r, y + (rnd(i, 2) - 0.5) * 0.08, Math.sin(a) * r], rot: [i, i * 2, 0], size: [1, 0.8, 1] }); }
}

/* ───── 育つもの ───── */
/** 細い葉を何枚か束ねた株。三角形だけの軽い形 */
function tuft(n: number, h: number, spread: number, wide: number, seed: number) {
  const p: number[] = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + rnd(i, seed); const k = h * (0.65 + rnd(i, seed + 3) * 0.5); const u = Math.cos(a); const v = Math.sin(a); const q = spread * (0.5 + rnd(i, seed + 5)); p.push(u * 0.012 - v * wide, 0, v * 0.012 + u * wide, u * 0.012 + v * wide, 0, v * 0.012 - u * wide, u * q, k, v * q); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0.15)), 3)); return g;
}
const dome = (r: number) => new THREE.SphereGeometry(r, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2);
const puff = (r: number) => new THREE.IcosahedronGeometry(r, 1);
function plantTree(b: Builder, kind: Flora['tree'], x: number, y: number, z: number, s: number, c: string, c2: string, i: number) {
  const hi = mixColor(c2, '#f6f2a8', 0.3); const at = (dx: number, dy: number, dz: number): V3 => [x + dx * s, y + dy * s, z + dz * s];
  if (kind === 'pine' || kind === 'cypress') { const w = kind === 'pine' ? 1 : 0.52; const h = kind === 'pine' ? 1 : 1.45; b.add(rod(0.05 * s, 0.035 * s, 0.24 * s, 5), '#5d4636', { at: at(0, -0.02, 0) }); for (let k = 0; k < 3; k++) b.add(cone(0.27 * s * w * (1 - k * 0.24), 0.36 * s * h, 8), mixColor(c, c2, k * 0.3), { at: at(0, (0.14 + k * 0.2) * h, 0), rot: [0, k + i, 0] }, 'matte', hi); return; }
  if (kind === 'palm') { b.add(horn([[0, 0, 0], [0.05 * s, 0.3 * s, 0], [0.13 * s, 0.62 * s, 0.02 * s]], 0.035 * s, { tip: 0.6, seg: 5 }), '#8a6a4a', { at: [x, y, z] }); for (let k = 0; k < 7; k++) { const a = (k / 7) * 6.283 + i; const u = Math.cos(a); const v = Math.sin(a); b.add(horn([[0, 0, 0], [u * 0.17 * s, 0.09 * s, v * 0.17 * s], [u * 0.35 * s, -0.07 * s, v * 0.35 * s]], 0.055 * s, { flat: 0.18, seg: 4, swell: 0.4 }), k % 2 ? c : c2, { at: at(0.13, 0.62, 0.02) }); } return; }
  if (kind === 'reed') { b.add(tuft(9, 0.62 * s, 0.13 * s, 0.018, i), c, { at: [x, y, z] }, 'matte', hi); for (let k = 0; k < 3; k++) { const a = k * 2.1 + i; b.add(rod(0.006, 0.006, (0.55 + k * 0.07) * s, 4), '#7f8a55', { at: at(Math.cos(a) * 0.07, 0, Math.sin(a) * 0.07) }); b.add(new THREE.CapsuleGeometry(0.022 * s * 1.4, 0.09 * s, 2, 6), '#7b4f33', { at: at(Math.cos(a) * 0.07, 0.6 + k * 0.07, Math.sin(a) * 0.07) }); } return; }
  if (kind === 'crystal') { for (let k = 0; k < 4; k++) { const a = k * 1.9 + i; b.add(facet(new THREE.CylinderGeometry(0.0, 0.075 * s, (0.62 - k * 0.1) * s, 5)), ['#8fd3ee', '#b9a8f2', '#d8f2ff', '#7fb6e6'][k]!, { at: at(Math.cos(a) * 0.09 * k, 0.24 - k * 0.04, Math.sin(a) * 0.09 * k), rot: [Math.sin(a) * 0.22 * k, 0, -Math.cos(a) * 0.22 * k] }, 'gloss', '#ffffff'); } return; }
  b.add(rod(0.05 * s, 0.03 * s, 0.32 * s, 5), '#6b4d38', { at: at(0, -0.02, 0) }); const m = kind === 'maple' ? 0.9 : 1; b.add(puff(0.25 * s), c, { at: at(0, 0.45, 0), size: [1.05, 0.86 * m, 1.05] }, 'matte', hi); b.add(puff(0.17 * s), c2, { at: at(0.17 * Math.cos(i * 2.3), 0.36, 0.17 * Math.sin(i * 2.3)) }, 'matte', hi); b.add(puff(0.18 * s), c, { at: at(0.05, 0.64, -0.03), size: [1, 0.85, 1] }, 'matte', hi);
}
function flora(b: Builder, t: Terrain, seed: number, isle: number, span: number) {
  const f = FLORA[t]; const [ox, , oz] = b.origin;
  const put = (kind: number, birth: number, x: number, z: number, sway: number, make: (y: number) => void, more: Partial<Tag> = {}) => { const y = hill(x, z, seed); b.tag = { root: [x, y, z], birth, isle, kind, sway, ...more }; make(y); };
  const pol = (deg: number, r: number): [number, number] => { const a = (deg * Math.PI) / 180; return [Math.cos(a) * r, Math.sin(a) * r]; };
  const spot = (i: number, salt: number, r0 = 0.64, r1 = 0.86): [number, number] => pol(i * 137.5 + salt * 53 + rnd(i, salt) * 40, (r0 + (r1 - r0) * rnd(i * 3 + salt, seed)) * span);
  // 荒れ地の枯れ枝とひび石
  for (let i = 0; i < 9; i++) { const [x, z] = spot(i, 1); put(K.dead, 0, x, z, 0, (y) => { const s = 0.13 + rnd(i, seed) * 0.1; b.add(horn([[0, 0, 0], [0.02, s * 0.6, 0.01], [(rnd(i, 4) - 0.5) * 0.12, s * 1.3, 0.02]], 0.011, { tip: 0.3, seg: 4 }), '#85735f', { at: [x, y, z] }); b.add(horn([[0.015, s * 0.55, 0], [(rnd(i, 9) - 0.5) * 0.18, s, 0.05]], 0.007, { tip: 0.3, seg: 3 }), '#9a8871', { at: [x, y, z] }); }); }
  for (let i = 0; i < 6; i++) { const [x, z] = spot(i, 2); put(K.fixed, 0, x, z, 0, (y) => b.add(rock(0.045 + rnd(i, seed) * 0.03, i), mixColor(LAND[t].rock, '#ffffff', 0.2), { at: [x, y, z] })); }
  // 苔の座布団、芽、草
  for (let i = 0; i < 24; i++) { const [x, z] = spot(i, 3, 0.63, 0.83); const s = 0.055 + rnd(i, seed + 2) * 0.07; put(K.plant, 0.07 + rnd(i, 5) * 0.45, x, z, 0, (y) => b.add(dome(s), mixColor(f.a, f.b, rnd(i, 8)), { at: [x, y - 0.012, z], size: [1.15, 0.62, 1.15] }, 'matte', mixColor(f.b, '#eef2a0', 0.3))); }
  for (let i = 0; i < 16; i++) { const [x, z] = spot(i, 4, 0.2, 0.86); if (Math.hypot(x, z) < 0.42) continue; put(K.plant, 0.04 + rnd(i, 6) * 0.2, x, z, 2, (y) => b.add(tuft(3, 0.09, 0.05, 0.02, i), '#8fc052', { at: [x, y, z] }, 'matte', '#d9ea86')); }
  for (let i = 0; i < 46; i++) { const [x, z] = spot(i, 5, 0.62, 0.9); put(K.plant, 0.1 + rnd(i, 7) * 0.8, x, z, 2.4, (y) => b.add(tuft(5, 0.1 + rnd(i, 3) * 0.09, 0.05, 0.012, i), i % 3 ? f.a : f.leaf2, { at: [x, y, z] }, 'matte', mixColor(f.b, '#f4f4b0', 0.35))); }
  // 木。奥は大きく、手前は小さく
  const wood: [number, number, number, number][] = [[214, 0.76, 0.5, 0.22], [322, 0.76, 0.46, 0.3], [250, 0.76, 0.6, 0.38], [178, 0.77, 0.4, 0.46], [284, 0.77, 0.56, 0.54], [2, 0.77, 0.42, 0.6], [232, 0.66, 0.46, 0.68], [334, 0.64, 0.44, 0.74], [146, 0.79, 0.3, 0.8], [34, 0.79, 0.3, 0.86]];
  wood.forEach(([deg, r, s, birth], i) => { const [x, z] = pol(deg + (rnd(i, seed) - 0.5) * 12, r * span); put(K.plant, birth, x, z, 0.5, (y) => plantTree(b, i % 4 === 3 && f.tree !== 'reed' ? 'round' : f.tree, x, y, z, s * (0.9 + rnd(i, seed + 1) * 0.25), i % 2 ? f.leaf : mixColor(f.leaf, f.leaf2, 0.6), f.leaf2, i + seed)); });
  // 家と煙突、畑、灯籠
  ([[196, 0.4], [338, 0.5], [268, 0.6], [160, 0.7], [20, 0.78], [236, 0.88]] as const).forEach(([deg, birth], i) => { const [x, z] = pol(deg, 0.715 * span); const w = 0.17 + (i % 3) * 0.022; const ry = Math.atan2(-x, -z) + (z < 0 ? Math.PI : 0) * 0 + (i % 2 ? 0.2 : -0.2); const q = (dx: number, dz: number): [number, number] => [x + dx * Math.cos(ry) + dz * Math.sin(ry), z - dx * Math.sin(ry) + dz * Math.cos(ry)]; put(K.plant, birth, x, z, 0, (y) => {
    b.add(new THREE.BoxGeometry(w, w * 0.8, w * 0.9), f.wall, { at: [x, y + w * 0.36, z], rot: [0, ry, 0] }); b.add(hip(w * 1.2, w * 1.1, w * 0.66), i % 2 ? f.roof : mixColor(f.roof, '#d9a06a', 0.35), { at: [x, y + w * 0.76, z], rot: [0, ry, 0] }); const [cx, cz] = q(w * 0.28, -w * 0.12); b.add(new THREE.BoxGeometry(w * 0.16, w * 0.42, w * 0.16), '#8d7f74', { at: [cx, y + w * 1.12, cz], rot: [0, ry, 0] });
    for (const s of [-1, 1]) { const [a, c] = q(s * w * 0.23, w * 0.452); b.add(new THREE.BoxGeometry(w * 0.2, w * 0.24, 0.008), '#ffd48a', { at: [a, y + w * 0.42, c], rot: [0, ry, 0] }, 'glow'); } }); });
  ([[124, 0.56], [52, 0.64]] as const).forEach(([deg, birth], j) => { const [cx, cz] = pol(deg, 0.74 * span); for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) { const x = cx + (r - 1) * 0.07; const z = cz + (k - 1.5) * 0.055 - Math.abs(r - 1) * 0.02; if (Math.hypot(x, z) > 0.88 * span) continue; put(K.plant, birth + r * 0.03 + k * 0.012, x, z, 3, (y) => { b.add(new THREE.BoxGeometry(0.05, 0.02, 0.05), '#6b4f39', { at: [x, y + 0.004, z] }); b.add(tuft(5, 0.12, 0.028, 0.012, r * 4 + k), j ? '#b9c257' : '#d9b04a', { at: [x, y + 0.01, z] }, 'matte', j ? '#eef0a0' : '#fff0a8'); }); } });
  LAMPS.forEach(([deg, birth]) => { const [x, z] = pol(deg, LAMP_R * span); put(K.plant, birth, x, z, 0, (y) => { b.add(rod(0.012, 0.009, 0.15, 5), '#5a4a3c', { at: [x, y, z] }); b.add(new THREE.BoxGeometry(0.042, 0.05, 0.042), '#ffcf7a', { at: [x, y + 0.165, z] }, 'glow'); b.add(cone(0.04, 0.03, 4), '#4a3f3a', { at: [x, y + 0.19, z], rot: [0, Math.PI / 4, 0] }); }); });
  // 善政なら花、悪政ならいばらと茸
  for (let i = 0; i < 26; i++) { const [x, z] = spot(i, 6, 0.63, 0.9); const c = f.flower[i % f.flower.length]!; put(K.bloom, 0.42 + rnd(i, 11) * 0.54, x, z, 2, (y) => { b.add(tuft(3, 0.07, 0.04, 0.012, i), f.a, { at: [x, y, z] }); for (let k = 0; k < 3; k++) { const a = k * 2.1 + i; const h = 0.07 + rnd(i, k) * 0.05; const u = x + Math.cos(a) * 0.032; const v = z + Math.sin(a) * 0.032; b.add(new THREE.OctahedronGeometry(0.02 + rnd(k, i) * 0.007, 0), c, { at: [u, y + h, v], size: [1.2, 0.65, 1.2] }, 'matte', mixColor(c, '#ffffff', 0.4)); } }); }
  { const [x, z] = pol(296, 0.6 * span); put(K.bloom, 0.8, x, z, 0.35, (y) => { b.add(horn([[0, 0, 0], [0.03, 0.2, 0], [-0.02, 0.38, 0.02]], 0.045, { tip: 0.5, seg: 6 }), '#6b4a3c', { at: [x, y, z] }); for (const [dx, dy, dz, r] of [[0, 0.52, 0, 0.17], [-0.16, 0.43, 0.05, 0.12], [0.15, 0.44, 0.04, 0.13], [0.03, 0.65, 0, 0.11]] as const) b.add(puff(r), f.big, { at: [x + dx, y + dy, z + dz], size: [1, 0.84, 1] }, 'matte', '#ffffff'); }); }
  for (let i = 0; i < 9; i++) { const [x, z] = spot(i, 8, 0.66, 0.84); put(K.thorn, 0.26 + rnd(i, 12) * 0.6, x, z, 0.4, (y) => { const s = 0.7 + rnd(i, 2) * 0.6; const a = i * 1.3; const u = Math.cos(a) * 0.15 * s; const v = Math.sin(a) * 0.15 * s; b.add(horn([[-u, 0, -v], [-u * 0.5, 0.19 * s, -v * 0.4], [u * 0.4, 0.2 * s, v * 0.5], [u, 0.02, v]], 0.016, { tip: 0.4, seg: 7 }), '#40303f', { at: [x, y, z] }); for (let k = 0; k < 5; k++) b.add(cone(0.01, 0.05, 3), '#6a4a62', { at: [x + (k / 4 - 0.5) * 1.5 * u, y + (0.13 + 0.05 * Math.sin((k / 4) * 3.14)) * s, z + (k / 4 - 0.5) * 1.5 * v], rot: [k - 2, k, 0.6] }); }); }
  for (let i = 0; i < 14; i++) { const [x, z] = spot(i, 9, 0.64, 0.87); const s = 0.6 + rnd(i, 14) * 0.9; put(K.thorn, 0.2 + rnd(i, 13) * 0.75, x, z, 0, (y) => { b.add(rod(0.016 * s, 0.012 * s, 0.08 * s, 6), '#d9cfe0', { at: [x, y, z] }); b.add(dome(0.05 * s), i % 3 ? '#7b4fa0' : '#a83e5e', { at: [x, y + 0.07 * s, z], size: [1, 0.85, 1] }, 'gloss'); b.add(new THREE.OctahedronGeometry(0.012 * s, 0), '#e6c8ff', { at: [x + 0.012, y + 0.112 * s, z + 0.012] }, 'glow'); }); }
  // 道を歩く人
  ([0.3, 0.44, 0.58, 0.7, 0.8, 0.92] as const).forEach((birth, i) => { const p = i * 1.17 + seed; const r = 0.555 * span; b.tag = { root: [r, 0.004, 0], birth, isle, kind: K.folk, sway: (i % 2 ? -1 : 1) * (0.1 + (i % 3) * 0.03), extra: p, alt: [ox, b.origin[1], oz] }; const c = ['#c8553a', '#e3b04c', '#5b82a8', '#f0e6d2', '#6f8f52', '#a86a8c'][i]!; b.add(new THREE.CylinderGeometry(0.009, 0.026, 0.07, 7).translate(0, 0.035, 0), c, { at: [r, 0.004, 0] }); b.add(new THREE.SphereGeometry(0.021, 7, 5), '#f3d9bd', { at: [r, 0.09, 0] }); });
  b.tag = null;
}

/* ───── 戦場の盆 ───── */
/** 戦場になる横長の盆。土の層の上に苔が広がり、縁に木と家が並ぶ。g は国の育ち(0〜1) */
export function arena(b: Builder, t: Terrain, rx: number, rz: number, cz: number, g: number) {
  const f = FLORA[t]; const l = LAND[t]; const seed = 2.4; const rim = (a: number) => 1 + 0.018 * Math.sin(a * 3 + 1) + 0.012 * Math.sin(a * 5); const D = new THREE.Color(mixColor(l.rock, '#c4b59c', 0.5)); const A = new THREE.Color(mixColor(f.a, '#ffffff', 0.04)); const B = new THREE.Color(f.b); const P = new THREE.Color(mixColor(f.path, f.b, 0.25)); const c = new THREE.Color(); const n = 84; const rings = 18; const pos: number[] = []; const col: number[] = []; const idx: number[] = [];
  for (let k = 0; k <= rings; k++) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; const u = (k / rings) * rim(a); const x = Math.cos(a) * rx * u; const z = Math.sin(a) * rz * u; const out = Math.max(0, u - 0.8) / 0.2; pos.push(x, out * out * (wave(x * 1.3, z * 1.3) * 0.26 - 0.05), z + cz); const lush = Math.min(1, Math.max(0, (g * 1.25 + 0.12 - wave(x * 1.1 + 5, z * 1.1)) * 4)); c.copy(A).lerp(B, wave(x * 0.8 + 3, z * 0.8)); const field = Math.max(0, 1 - Math.hypot(x / 2.9, z / 4.2) ** 3); c.lerp(P, field * 0.42); const e = D.clone().multiplyScalar(0.92 + rnd(i, k) * 0.12); c.lerp(e, 1 - lush); col.push(c.r, c.g, c.b); }
  for (let k = 0; k < rings; k++) for (let i = 0; i < n; i++) { const p = k * n + i; const q = k * n + ((i + 1) % n); if (k) idx.push(p, q, p + n); idx.push(q, q + n, p + n); }
  const F = (a: number[]) => new THREE.Float32BufferAttribute(a, 3); const top = new THREE.BufferGeometry(); top.setAttribute('position', F(pos)); top.setAttribute('color', F(col)); top.setIndex(idx); top.computeVertexNormals(); b.add(top, '');
  const wall = (y0: number, y1: number, hex: string, first = false) => { const p: number[] = []; const w: number[] = []; const q: number[] = []; for (const y of [y0, y1]) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; const x = Math.cos(a) * rx * rim(a); const z = Math.sin(a) * rz * rim(a); const yy = first && y === y0 ? wave(x * 1.3, z * 1.3) * 0.26 - 0.05 : y + 0.05 * Math.sin(a * 5 + y * 9 + seed); p.push(x, yy, z + cz); c.set(hex).multiplyScalar(0.9 + rnd(i, y0 * 10) * 0.2); w.push(c.r, c.g, c.b); } for (let i = 0; i < n; i++) { const j = (i + 1) % n; q.push(i, j, n + i, j, n + j, n + i); } const h = new THREE.BufferGeometry(); h.setAttribute('position', F(p)); h.setAttribute('color', F(w)); h.setIndex(q); h.computeVertexNormals(); b.add(h, ''); };
  wall(0, -0.16, g > 0.25 ? f.a : mixColor(l.rock, '#8d8071', 0.5), true); wall(-0.16, -0.62, '#5a4332'); wall(-0.62, -0.8, mixColor(l.rock, '#e4cfa2', 0.62)); wall(-0.8, -0.95, '#3d3936'); wall(-0.95, -1.35, '#a9a297');
  for (let i = 0; i < 70; i++) { const a = (i / 70) * Math.PI * 2 + rnd(i, 1) * 0.06; b.add(new THREE.IcosahedronGeometry(0.13 + rnd(i, 7) * 0.05, 0), i % 4 ? mixColor('#cdc6ba', l.rock, rnd(i, 5) * 0.7) : '#f0ece4', { at: [Math.cos(a) * rx * rim(a) * 0.985, -1.15 + (rnd(i, 2) - 0.5) * 0.2, Math.sin(a) * rz * rim(a) * 0.985 + cz], rot: [i, i * 2, 0] }); }
  b.add(new THREE.CylinderGeometry(1.045, 1.05, 0.28, 72), VESSEL[t].wood, { at: [0, -1.5, cz], size: [rx, 1, rz] }, 'gloss', mixColor(VESSEL[t].wood, '#ffffff', 0.14)); b.add(new THREE.TorusGeometry(1, 0.008, 6, 90).rotateX(Math.PI / 2), VESSEL[t].metal, { at: [0, -1.33, cz], size: [rx * 1.012, 6, rz * 1.012] }, 'metal');
  // 縁の草木と家。戦う場所（中央）は空けておく
  for (let i = 0; i < 64; i++) { const a = i * 2.399 + 0.4; const u = 0.82 + rnd(i, 3) * 0.13; const x = Math.cos(a) * rx * u; const z = Math.sin(a) * rz * u + cz; const y = Math.max(0, u - 0.8) * 5 * Math.max(0, u - 0.8) * 5 * (wave(x * 1.3, (z - cz) * 1.3) * 0.26 - 0.05); const back = z < -0.6; const need = rnd(i, 9); if (need > g + 0.25) { if (i % 3 === 0) b.add(rock(0.13 + rnd(i, 5) * 0.12, i), l.rock, { at: [x, y, z] }); continue; } if (Math.abs(x) < 2.35 && z < -3.6) continue;
    if (back && i % 3 === 0) plantTree(b, f.tree === 'reed' || i % 6 ? f.tree : 'round', x, y, z, 1.35 + rnd(i, 6) * 0.7, i % 2 ? f.leaf : f.leaf2, f.leaf2, i); else if (i % 3 === 1) b.add(dome(0.2 + rnd(i, 8) * 0.18), i % 2 ? f.a : f.b, { at: [x, y - 0.03, z], size: [1.2, 0.62, 1.2] }, 'matte', mixColor(f.b, '#eef2a0', 0.3)); else { b.add(tuft(7, 0.3 + rnd(i, 4) * 0.2, 0.14, 0.03, i), f.leaf2, { at: [x, y, z] }, 'matte', mixColor(f.b, '#f4f4b0', 0.4)); if (g > 0.5 && i % 2) for (let k = 0; k < 3; k++) b.add(new THREE.OctahedronGeometry(0.055, 0), f.flower[(i + k) % f.flower.length]!, { at: [x + (k - 1) * 0.11, y + 0.24 + k * 0.05, z + 0.05], size: [1.2, 0.65, 1.2] }); } }
  ([[-3.05, -2.5, 0.3], [3.05, -2.7, 0.45], [-3.2, -1.2, 0.6], [3.25, -1.3, 0.75]] as const).forEach(([x, z, need], i) => { if (g < need) return; const w = 0.5 + (i % 2) * 0.08; const ry = x < 0 ? 0.5 : -0.5; b.add(new THREE.BoxGeometry(w, w * 0.8, w * 0.9), f.wall, { at: [x, w * 0.38, z], rot: [0, ry, 0] }); b.add(hip(w * 1.2, w * 1.1, w * 0.66), i % 2 ? f.roof : mixColor(f.roof, '#d9a06a', 0.35), { at: [x, w * 0.78, z], rot: [0, ry, 0] }); for (const s of [-1, 1]) b.add(new THREE.BoxGeometry(w * 0.2, w * 0.24, 0.02), '#ffd48a', { at: [x + s * w * 0.23 * Math.cos(ry) + w * 0.452 * Math.sin(ry), w * 0.42, z - s * w * 0.23 * Math.sin(ry) + w * 0.452 * Math.cos(ry)], rot: [0, ry, 0] }, 'glow'); });
}
/** 盆の底が置かれる高さ */
export const TRAY = -1.64;

/* ───── ガラス ───── */
function glassMaterial(side: THREE.Side, u: { uN: { value: number } }) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side, uniforms: { uN: u.uN, k: { value: side === THREE.FrontSide ? 1 : 0.5 }, L: { value: new THREE.Vector3(-0.52, 0.72, 0.46).normalize() } },
    vertexShader: 'varying vec3 n,p; void main(){ vec4 w=modelMatrix*vec4(position,1.); p=w.xyz; n=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 n,p; uniform float k,uN; uniform vec3 L;
      void main(){ vec3 V=normalize(cameraPosition-p); vec3 N=normalize(n); if(dot(N,V)<0.) N=-N; float f=pow(1.-dot(N,V),2.6);
        vec3 r=reflect(-V,N); vec3 U=normalize(cross(vec3(0,1,0),L)); vec3 W=cross(L,U); float d=dot(r,L); vec2 q=vec2(dot(r,U),dot(r,W))/max(d,.02);
        vec2 e=smoothstep(vec2(.4,.52),vec2(.36,.48),abs(q)); float w=d>0. ? e.x*e.y*smoothstep(.02,.05,abs(q.x))*smoothstep(.02,.05,abs(q.y+.08)) : 0.;
        float s=smoothstep(.97,1.,dot(r,normalize(vec3(.7,.35,.5))))*.35;
        float edge=smoothstep(.45,.95,f); vec3 c=mix(vec3(1.),vec3(.62,.76,.74),edge*.7); c=mix(c,vec3(.72,.82,1.),uN*.35);
        float a=k*(.03+f*.55+w*mix(.42,.16,uN)+s*.4); gl_FragColor=vec4(c,clamp(a,0.,.85));
#include <colorspace_fragment>
      }` });
}
/** 昼は蝶、夜は蛍。育った島ほど多い */
function critters(items: readonly Plot[], u: Shared) {
  const c: number[] = []; const a: number[] = []; items.forEach((q, i) => { for (let k = 0; k < 9; k++) { c.push(q.x, (q.y ?? 0) + (0.24 + rnd(k, i) * 0.4) * q.size, q.z); a.push(i, k * 2.4 + i, 0.5 + k * 0.055, (0.3 + rnd(k, 5) * 0.4) * q.size); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(a, 4));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uG: u.uG, uT: u.uT, uN: u.uN, uM: u.uM, px: { value: 600 } },
    vertexShader: `attribute vec4 a; uniform float uG[${items.length}]; uniform float uM[${items.length}]; uniform float uT,uN,px; varying float h,o,m; void main(){ int i=int(a.x+.5); vec3 p=position; float t=uT*(.35+fract(a.y)*.25)+a.y; p.x+=cos(t)*a.w; p.z+=sin(t*1.3+a.y)*a.w*.8; p.y+=sin(t*2.1)*.12; vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; o=smoothstep(a.z,a.z+.04,uG[i]); h=fract(a.y*1.7); m=uM[i]; gl_PointSize=o*px*mix(.05,.13+.04*sin(uT*3.+a.y*4.),uN)/-v.z; }`,
    fragmentShader: `uniform float uN,uT; varying float h,o,m; void main(){ if(o<.01) discard; vec2 q=gl_PointCoord-.5; float flap=.55+.45*sin(uT*14.+h*20.); float wing=smoothstep(.27,.2,length(vec2((abs(q.x)-.2*flap)/max(flap,.25),q.y))); float g=smoothstep(.5,0.,length(q)); vec3 day=mix(vec3(1.,.98,.9),mix(vec3(.55,.35,.75),vec3(1.,.82,.35),step(0.,m)),step(.5,h)); vec3 night=mix(vec3(.75,.55,1.),vec3(1.,.9,.5),step(0.,m)); gl_FragColor=vec4(mix(day,night,uN),mix(wing,g*g+smoothstep(.12,.04,length(q)),uN)*o);
#include <colorspace_fragment>
    }` });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 4; return pts;
}

/** 箱庭ひとつ分の置き場所。vessel を false にすると器なし */
export interface Plot { terrain: Terrain; x: number; z: number; y?: number; size: number; seed: number; vessel?: Vessel | false; site?: (b: Builder) => void }
/** 器の形に合わせた、草木の広がり */
const reach = (v: Vessel | null) => (v?.kind === 'bowl' ? 1.03 : v?.kind === 'frame' ? 0.97 : 1);
export class Garden {
  readonly group = new THREE.Group(); readonly u: Shared; private goal: { g: number; m: number; h: number }[]; private mats: THREE.Material[] = []; private bugs: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  constructor(plots: readonly Plot[]) {
    const n = plots.length; this.goal = plots.map(() => ({ g: 0, m: 1, h: 0 })); this.u = { uG: { value: new Array<number>(n).fill(0) }, uM: { value: new Array<number>(n).fill(1) }, uH: { value: new Array<number>(n).fill(0) }, uC: { value: plots.map((q) => { const v = q.vessel === false ? null : q.vessel ?? VESSEL[q.terrain]; return new THREE.Vector4(q.x, q.z, q.size, reach(v)); }) }, uT: { value: 0 }, uN: { value: 0 } };
    const b = new Builder(); const still = new Builder(); const glass: Builder = new Builder();
    plots.forEach((q, i) => {
      const at: V3 = [q.x, q.y ?? 0, q.z]; const v = q.vessel === false ? null : q.vessel ?? VESSEL[q.terrain]; b.origin = at; b.zoom = q.size; soil(b, v ?? VESSEL.plain, q.terrain, q.seed, i);
      b.tag = { root: [0, 0, 0], birth: 0, isle: i, kind: K.fixed }; b.zoom = q.size * 0.62; b.origin = [at[0], at[1], at[2] - 0.05 * q.size]; (q.site ?? SITES[q.terrain])(b); b.origin = at; b.zoom = q.size; flora(b, q.terrain, q.seed, i, reach(v));
      if (v) { still.origin = at; still.zoom = q.size; stand(still, v); glass.origin = at; glass.zoom = q.size; glass.add(glassGeometry(v), '#ffffff'); }
    });
    const mk: Record<Finish, THREE.Material> = { matte: living(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide }), this.u, true), gloss: living(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, side: THREE.DoubleSide }), this.u, true), metal: living(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.85, side: THREE.DoubleSide }), this.u, true), glow: living(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), this.u, false) };
    const depth = living(new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }), this.u, false); this.mats.push(...Object.values(mk), depth);
    const parts = b.merged(); for (const f of Object.keys(parts) as Finish[]) { const m = new THREE.Mesh(parts[f]!, mk[f]); m.frustumCulled = false; m.castShadow = f !== 'glow'; m.receiveShadow = f !== 'glow'; m.customDepthMaterial = depth; this.group.add(m); }
    const fixed = still.merged(); for (const f of Object.keys(fixed) as Finish[]) { const m = new THREE.Mesh(fixed[f]!, f === 'metal' ? BRASS : LACQUER); m.castShadow = m.receiveShadow = true; this.group.add(m); }
    const shell = glass.merged().matte; if (shell) for (const side of [THREE.BackSide, THREE.FrontSide] as const) { const m = glassMaterial(side, this.u); this.mats.push(m); const g = new THREE.Mesh(shell, m); g.renderOrder = side === THREE.BackSide ? 3 : 6; g.frustumCulled = false; this.group.add(g); }
    this.bugs = critters(plots, this.u); this.group.add(this.bugs);
  }
  /** 目標の育ち具合を伝える。now なら動きを省いてすぐ変える */
  set(i: number, growth: number, thorn: boolean, hurt: boolean, now = false) { const q = this.goal[i]!; q.g = growth / 100; q.m = thorn ? -1 : 1; q.h = hurt ? 1 : 0; if (now) { this.u.uG.value[i] = q.g; this.u.uM.value[i] = q.m; this.u.uH.value[i] = q.h; } }
  growth(i: number) { return this.u.uG.value[i]!; }
  /** px は1の長さが画面の何ピクセルに当たるか（粒の大きさに使う） */
  frame(dt: number, t: number, night: number, px: number, hold = false) {
    this.u.uT.value = t; this.u.uN.value = night; this.bugs.material.uniforms.px!.value = px; if (hold) return;
    this.goal.forEach((q, i) => { const g = this.u.uG.value; const d = q.g - g[i]!; const step = dt * (0.05 + Math.abs(d) * 0.9); g[i] = Math.abs(d) < step ? q.g : g[i]! + Math.sign(d) * step; const m = this.u.uM.value; m[i] = m[i]! + (q.m - m[i]!) * Math.min(1, dt * 1.2); const h = this.u.uH.value; h[i] = h[i]! + (q.h - h[i]!) * Math.min(1, dt * 1.5); });
  }
  dispose() { const seen = new Set<THREE.BufferGeometry>(); this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) seen.add(m.geometry); }); seen.forEach((g) => g.dispose()); this.mats.forEach((m) => m.dispose()); this.bugs.material.dispose(); }
}
const LACQUER = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.3, side: THREE.DoubleSide });
const BRASS = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.9, side: THREE.DoubleSide });
/** 器の下の台まで含めた高さ。机の面はここ */
export const TABLE = -(DEPTH + 0.15);

/* ───── 机 ───── */
let grain: THREE.CanvasTexture | null = null;
/** 木目。細い線を重ねて描く */
function woodGrain() {
  if (grain) return grain; const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d')!; g.fillStyle = '#ffffff'; g.fillRect(0, 0, 1024, 1024);
  for (let p = 0; p < 4; p++) { const y0 = p * 256; g.fillStyle = `rgba(${p % 2 ? '120,96,70' : '150,130,105'},${0.05 + rnd(p, 3) * 0.05})`; g.fillRect(0, y0, 1024, 256); for (let i = 0; i < 70; i++) { const y = y0 + rnd(i, p) * 256; const a = 1.5 + rnd(i, p + 9) * 5; const w = 0.6 + rnd(i, p + 4) * 2.2; g.strokeStyle = `rgba(104,82,58,${0.035 + rnd(i, p + 7) * 0.08})`; g.lineWidth = w; g.beginPath(); for (let x = 0; x <= 1024; x += 32) { const v = y + Math.sin((x / 1024) * Math.PI * 2 + p * 2 + i * 0.05) * a + Math.sin((x / 1024) * Math.PI * 4 + i) * a * 0.35; if (x) g.lineTo(x, v); else g.moveTo(x, v); } g.stroke(); } g.fillStyle = 'rgba(70,54,38,.28)'; g.fillRect(0, y0, 1024, 1.5); }
  grain = new THREE.CanvasTexture(c); grain.colorSpace = THREE.SRGBColorSpace; grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.anisotropy = 8; return grain;
}
export function table(color: string, size = 60, tile = 7, y = TABLE) {
  const t = woodGrain(); const g = new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2); const uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * size) / tile, (uv.getY(i) * size) / tile);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, map: t, roughness: 0.86 })); m.position.y = y; m.receiveShadow = true; return m;
}
/** 窓辺の枝。画面には映らず、机に葉の影だけを落とす */
export function shade(from: V3, spots: readonly (readonly [number, number, number])[], size = 1) {
  const b = new Builder(); const d = new THREE.Vector3(...from).normalize().multiplyScalar(6);
  spots.forEach(([x0, z0, turn], s) => { for (let k = 0; k < 4; k++) { const a = turn + (k - 1.5) * 0.42; for (let i = 0; i < 9; i++) { const q = (0.35 + i * 0.27) * size; const bend = a + i * 0.05 * (k % 2 ? 1 : -1); const x = x0 + Math.cos(bend) * q; const z = z0 + Math.sin(bend) * q; const w = (0.32 - Math.abs(i - 4) * 0.025) * size; for (const m of [-1, 1]) { const f = bend + m * 0.85; b.add(new THREE.SphereGeometry(w, 7, 4), '#ffffff', { at: [x + Math.cos(f) * w * 0.8, rnd(i, k + s) * 0.3, z + Math.sin(f) * w * 0.8], rot: [0, -f, 0], size: [0.95, 0.03, 0.26] }); } } } });
  const m = new THREE.Mesh(b.merged().matte!, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); m.castShadow = true; m.position.copy(d); m.frustumCulled = false; return m;
}


/** 質感。布・革・金属・木・石・毛・地面などの細かな凹凸と色むらを、画像を使わず計算で付ける */
import * as THREE from 'three';

/** 素材。数字は [粗さ, 金属らしさ, 模様の番号] */
export const SKIN = {
  matte: [0.82, 0, 0], gloss: [0.3, 0, 0], metal: [0.34, 1, 3], cloth: [0.92, 0, 1], leather: [0.56, 0, 2], wood: [0.8, 0, 4], stone: [0.92, 0, 5], fur: [0.86, 0, 6], pelt: [0.86, 0, 7], leaf: [0.72, 0, 8], ground: [0.96, 0, 9], scale: [0.42, 0, 10], water: [0.07, 0, 11], roof: [0.72, 0, 12], bone: [0.5, 0, 13], plaster: [0.94, 0, 14], silk: [0.48, 0, 1], wet: [0.16, 0, 9], skin: [0.62, 0, 16], hair: [0.56, 0, 17], mask: [0.42, 0, 15],
} as const;
export type Skin = keyof typeof SKIN;

/** くり返しても継ぎ目の出ない、立体のむら。r=ゆるい雲、g=細かい粒、b=石目の中心からの遠さ、a=石目の境 */
function noiseBox(n = 48): THREE.Data3DTexture {
  const d = new Uint8Array(n * n * n * 4); const R = (i: number, s: number) => { const v = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return v - Math.floor(v); };
  const grid = (c: number, s: number) => { const g = new Float32Array(c * c * c).map((_, i) => R(i, s)); return (x: number, y: number, z: number) => { x *= c; y *= c; z *= c; const a = Math.floor(x); const b = Math.floor(y); const e = Math.floor(z); const f = (t: number) => t * t * (3 - 2 * t); const u = f(x - a); const v = f(y - b); const w = f(z - e); const q = (i: number, j: number, k: number) => g[((k % c) * c + (j % c)) * c + (i % c)]!; const l = (p: number, r: number, t: number) => p + (r - p) * t; return l(l(l(q(a, b, e), q(a + 1, b, e), u), l(q(a, b + 1, e), q(a + 1, b + 1, e), u), v), l(l(q(a, b, e + 1), q(a + 1, b, e + 1), u), l(q(a, b + 1, e + 1), q(a + 1, b + 1, e + 1), u), v), w); }; };
  const A = grid(4, 1); const B = grid(8, 2); const C = grid(16, 3); const D = grid(24, 4); const c = 6; const P = Array.from({ length: c * c * c }, (_, i) => [R(i, 5), R(i, 6), R(i, 7)] as const);
  for (let k = 0, p = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++, p += 4) {
    const x = i / n; const y = j / n; const z = k / n; d[p] = 255 * (A(x, y, z) * 0.5 + B(x, y, z) * 0.3 + C(x, y, z) * 0.2); d[p + 1] = 255 * (C(x, y, z) * 0.45 + D(x, y, z) * 0.55); let f1 = 9; let f2 = 9; const X = x * c; const Y = y * c; const Z = z * c; const a = Math.floor(X); const b = Math.floor(Y); const e = Math.floor(Z);
    for (let w = -1; w <= 1; w++) for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const q = P[(((e + w + c) % c) * c + ((b + v + c) % c)) * c + ((a + u + c) % c)]!; const l = (a + u + q[0] - X) ** 2 + (b + v + q[1] - Y) ** 2 + (e + w + q[2] - Z) ** 2; if (l < f1) { f2 = f1; f1 = l; } else if (l < f2) f2 = l; }
    d[p + 2] = Math.min(255, Math.sqrt(f1) * 220); d[p + 3] = Math.min(255, (Math.sqrt(f2) - Math.sqrt(f1)) * 300);
  }
  const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
let box: THREE.Data3DTexture | null = null;
/** 水面のゆれに使う時計 */
export const CLOCK = { value: 0 };

const DETAIL = /* glsl */`
  int kd = int(vS.z + 0.5); vec3 o = vO; float hgt = 0.0; float rgh = 1.0; float mtl = 1.0; float fuzz = 0.0; float soft = 0.0; vec3 alb = vec3(1.0);
  vec4 n1 = texture(uNoise, o * 1.1); vec4 n2 = texture(uNoise, o * 4.3 + 0.37); float mott = n1.r + n2.r - 1.0;
  if (kd == 1) { vec2 q = vec2(o.y, o.x * 0.83 + o.z * 0.91) * 170.0; float w = (1.0 - smoothstep(0.5, 1.6, max(fwidth(q.x), fwidth(q.y)))) * sin(q.x) * sin(q.y); alb *= 1.0 + mott * 0.42 + w * 0.045; hgt = w * 0.0004 + n2.r * 0.007; fuzz = 0.5; }
  else if (kd == 2) { float c = texture(uNoise, o * 6.0).a; alb *= 0.66 + 0.62 * n2.r + 0.12 * c; hgt = smoothstep(0.0, 0.3, c) * 0.0022 + n2.r * 0.004; rgh = 0.72 + 0.6 * n2.g; }
  else if (kd == 3) { float s = texture(uNoise, o * vec3(3.0, 17.0, 3.0)).g; float gr = smoothstep(0.5, 0.72, n1.r * 0.55 + n2.r * 0.45); alb *= (0.84 + 0.26 * s) * mix(1.0, 0.5, gr * 0.75); rgh = 0.62 + 0.55 * s + gr * 1.1; mtl = 1.0 - gr * 0.3; hgt = s * 0.0006 + n2.r * 0.0035; }
  else if (kd == 4) { float g = texture(uNoise, o * vec3(6.0, 0.9, 6.0)).r; float r = sin(g * 46.0); alb *= (0.5 + 0.86 * g) * (1.0 + r * 0.1) * (0.88 + 0.24 * n2.g); hgt = r * 0.0014 + g * 0.006; }
  else if (kd == 5) { float c = texture(uNoise, o * 1.7).a; float m = texture(uNoise, o * 9.0).g; alb *= 0.44 + 0.5 * n1.r + 0.34 * n2.r + 0.32 * m; alb *= mix(0.62, 1.0, smoothstep(0.02, 0.16, c)); hgt = n2.r * 0.024 + m * 0.006 + smoothstep(0.0, 0.14, c) * 0.009; rgh = 0.85 + 0.25 * m; }
  else if (kd == 6 || kd == 7) { vec3 f = kd == 6 ? vec3(11.0, 2.0, 11.0) : vec3(11.0, 11.0, 2.0); float s = texture(uNoise, o * f + n1.r * 0.25).g; float u = texture(uNoise, o * f * 0.45 + 0.6).r; alb *= 0.34 + 0.85 * s + 0.46 * u; hgt = s * 0.008 + u * 0.016; fuzz = 0.55; }
  else if (kd == 8) { alb *= 0.62 + 0.76 * n2.r; fuzz = 0.35; }
  else if (kd == 9) { float m = texture(uNoise, o * 12.0).g; float c = texture(uNoise, o * 3.1).b; float pb = (1.0 - smoothstep(0.16, 0.26, c)) * step(0.52, n1.g); alb *= 0.36 + 0.56 * n2.r + 0.66 * m + 0.14 * n1.r; alb = mix(alb, vec3(0.92, 0.9, 0.86) * (0.6 + 0.5 * m), pb * 0.5); hgt = n2.r * 0.026 + m * 0.01 + pb * 0.014; }
  else if (kd == 10) { float c = texture(uNoise, o * 3.6).a; alb *= mix(0.42, 1.08, smoothstep(0.0, 0.3, c)) * (0.8 + 0.4 * n1.r); hgt = smoothstep(0.0, 0.36, c) * 0.009; rgh = mix(1.5, 0.85, smoothstep(0.0, 0.2, c)); }
  else if (kd == 11) { float a = texture(uNoise, o * vec3(1.9, 1.0, 1.9) + vec3(uTime * 0.05, uTime * 0.02, uTime * 0.03)).r; float e = texture(uNoise, o * vec3(4.4, 1.0, 4.4) - vec3(uTime * 0.06, uTime * 0.03, 0.0)).r; hgt = a * 0.05 + e * 0.022; alb *= 0.7 + 0.5 * a; alb += smoothstep(0.66, 0.74, a * 0.55 + e * 0.5) * 1.6; }
  else if (kd == 12) { float y = o.y * 30.0; float s = fract(y); float c = abs(sin((abs(vN.x) > abs(vN.z) ? o.z : o.x) * 62.0)); alb *= (0.5 + 0.44 * s + 0.22 * c) * (0.72 + 0.56 * n2.r); hgt = s * 0.009 + c * 0.004; }
  else if (kd == 13) { float s = texture(uNoise, o * vec3(7.0, 1.6, 7.0)).r; alb *= mix(vec3(0.58, 0.5, 0.4), vec3(1.05), smoothstep(0.28, 0.58, n2.r * 0.6 + s * 0.4)); hgt = s * 0.003 + n2.g * 0.0012; rgh = 0.8 + 0.5 * n2.g; }
  else if (kd == 14) { float s = texture(uNoise, o * vec3(5.0, 0.8, 5.0)).r; alb *= 0.62 + 0.3 * n1.r + 0.3 * s + 0.14 * n2.g; hgt = n2.g * 0.004; }
  else if (kd == 15) { float c = texture(uNoise, o * 9.0).a; float cr = smoothstep(0.0, 0.07, c); float g = smoothstep(0.42, 0.7, n2.r); alb *= (0.84 + 0.2 * n1.r) * mix(0.76, 1.0, cr) * mix(vec3(1.0), vec3(0.8, 0.7, 0.56), g * 0.5); rgh = 0.8 + 0.5 * g + 0.3 * (1.0 - cr); hgt = cr * 0.0006 + n2.r * 0.0015; }
  else if (kd == 16) { alb *= 1.0 + mott * 0.05; soft = 0.11; }
  else if (kd == 17) { float s = texture(uNoise, o * vec3(13.0, 2.2, 13.0)).g; alb *= 0.74 + 0.46 * s; hgt = s * 0.003; rgh = 0.85 + 0.3 * s; fuzz = 0.25; soft = 0.05; }
  else { alb *= 1.0 + mott * 0.2; rgh = 0.86 + 0.34 * n2.g; hgt = n2.r * 0.0018; }
  diffuseColor.rgb *= alb;`;
const BUMP = /* glsl */`
  { vec3 vp = -vViewPosition; vec3 dx = dFdx(vp); vec3 dy = dFdy(vp); vec3 r1 = cross(dy, normal); vec3 r2 = cross(normal, dx); float det = dot(dx, r1); vec3 g = sign(det) * (dFdx(hgt) * r1 + dFdy(hgt) * r2); normal = normalize(abs(det) * normal - g * 0.9); }`;

/** ひとつの素材で、頂点ごとの印(sfc)を見て質感を描き分ける */
export class Surface extends THREE.MeshStandardMaterial {
  constructor() { super({ vertexColors: true, side: THREE.DoubleSide, roughness: 1, metalness: 1 }); }
  override onBeforeCompile(s: THREE.WebGLProgramParametersWithUniforms) {
    s.uniforms.uNoise = { value: (box ??= noiseBox()) }; s.uniforms.uTime = CLOCK;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 sfc; varying vec4 vS; varying vec3 vO; varying vec3 vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = sfc; vN = normal; vO = position + vec3(sfc.w * 3.7, sfc.w * 1.3, sfc.w * 5.1);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler3D; uniform sampler3D uNoise; uniform float uTime; varying vec4 vS; varying vec3 vO; varying vec3 vN;')
      .replace('#include <color_fragment>', `#include <color_fragment>\n${DETAIL}`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vS.x * rgh, 0.05, 1.0);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = clamp(vS.y * mtl, 0.0, 1.0);')
      .replace('#include <normal_fragment_maps>', BUMP).replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * fuzz * pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.5) * vec3(0.9, 0.95, 1.05) + diffuseColor.rgb * soft * vec3(1.0, 0.86, 0.78);\n#include <opaque_fragment>');
  }
  override customProgramCacheKey() { return 'surface'; }
}

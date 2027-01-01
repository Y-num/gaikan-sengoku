/** 光。どの場面でも同じ質感に見えるように、環境光と主光をまとめて作る */
import * as THREE from 'three';

export function makeRenderer(alpha: boolean): THREE.WebGLRenderer {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha, powerPreference: 'high-performance' });
  r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; return r;
}
/** 夕暮れ前の空と、横に置いた大きな窓。金属や水に映り込む */
export function skyMap(r: THREE.WebGLRenderer): THREE.Texture {
  const s = new THREE.Scene(); const g = new THREE.SphereGeometry(20, 48, 32); const p = g.attributes.position as THREE.BufferAttribute; const c = new Float32Array(p.count * 3); const up = new THREE.Color('#4a6690'); const mid = new THREE.Color('#d8cfc2'); const low = new THREE.Color('#2a231d'); const t = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 20; if (y > 0) t.copy(mid).lerp(up, Math.min(1, y * 1.7) ** 0.7).multiplyScalar(0.95 - 0.3 * y); else t.copy(mid).multiplyScalar(0.5).lerp(low, Math.min(1, -y * 5)).multiplyScalar(0.55); c.set([t.r, t.g, t.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const lamp = (color: string, k: number, at: readonly [number, number, number], w: number, h: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...at); m.lookAt(0, 0, 0); s.add(m); }; lamp('#ffe2b8', 11, [-9, 9, 8], 6, 6); lamp('#a8c4ff', 5, [11, 5, -9], 3, 11); lamp('#fff4e4', 3, [2, 14, 1], 9, 5);
  const m = new THREE.PMREMGenerator(r); const x = m.fromScene(s, 0.02).texture; m.dispose(); s.traverse((o) => { const q = o as THREE.Mesh; if (q.isMesh) { q.geometry.dispose(); (q.material as THREE.Material).dispose(); } }); return x;
}
export function keyLight(color: string, k: number, at: readonly [number, number, number], area: number, size = 1024) {
  const l = new THREE.DirectionalLight(color, k); l.position.set(...at); l.castShadow = true; l.shadow.mapSize.set(size, size); const c = l.shadow.camera; c.left = c.bottom = -area; c.right = c.top = area; c.near = 0.1; c.far = area * 8; l.shadow.bias = -0.0005; l.shadow.normalBias = 0.018; l.shadow.radius = 3.5; return l;
}

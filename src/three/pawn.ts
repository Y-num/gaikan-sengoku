/** 兵の小駒。1部隊に最大8つ並び、兵が減ると倒れていく */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ClassId } from '../core/types';
import { Builder, ball, box, cone, horn, mixColor, plate, ring, rod, turned } from './kit';

const cache = new Map<string, THREE.BufferGeometry>();
export function pawnGeometry(faction: string, cls: ClassId, color: string): THREE.BufferGeometry {
  const key = `${faction}:${cls}:${color}`; const hit = cache.get(key); if (hit) return hit;
  const b = new Builder(0.2); const d = mixColor(color, '#17181f', 0.4);
  b.add(turned([[0, 0], [0.19, 0], [0.18, 0.05], [0.12, 0.22], [0.09, 0.36], [0, 0.42]], undefined, 14), d, {}, 'matte', mixColor(color, '#ffffff', 0.1)); b.add(ball(0.13, 12), '#f0eadd', { at: [0, 0.48, 0.015] });
  const cap = () => new THREE.SphereGeometry(0.146, 14, 7, 0, Math.PI * 2, 0, Math.PI * 0.55);
  if (faction === 'wolf') { b.add(cap(), color, { at: [0, 0.49, -0.015], rot: [-0.3, 0, 0] }); b.pair(cone(0.045, 0.12, 6), color, { at: [0.08, 0.58, -0.02], rot: [0, 0, -0.2] }); }
  else if (faction === 'coffin') { b.add(cap(), '#565d68', { at: [0, 0.5, -0.01], rot: [-0.15, 0, 0] }); b.add(cone(0.022, 0.1, 5), '#565d68', { at: [0, 0.63, -0.02] }); }
  else if (faction === 'crimson') { b.add(cap(), '#c9a052', { at: [0, 0.49, -0.015], rot: [-0.3, 0, 0] }); b.add(horn([[0, 0, 0.06], [0, 0.11, 0], [0, 0.03, -0.12]], 0.035, { flat: 2, seg: 6 }), color, { at: [0, 0.6, 0] }); }
  else if (faction === 'banquet') { b.add(ball(0.16, 10), color, { at: [0, 0.6, -0.01], size: [1, 0.55, 1] }); b.add(ring(0.14, 0.022, Math.PI * 2, 14), '#5a2c5e', { at: [0, 0.55, -0.01], rot: [Math.PI / 2, 0, 0] }); }
  else if (faction === 'fang') { b.add(cap(), '#5d4634', { at: [0, 0.49, -0.015], rot: [-0.3, 0, 0] }); b.pair(horn([[0.09, 0.56, 0], [0.18, 0.62, 0], [0.17, 0.74, 0.01]], 0.026, { seg: 5 }), '#efe6d2', {}); }
  else { b.add(cap(), color, { at: [0, 0.49, -0.015], rot: [-0.3, 0, 0] }); b.add(ring(0.145, 0.018, Math.PI * 2, 14), '#f7f3ea', { at: [0, 0.52, -0.01], rot: [Math.PI / 2, 0, 0] }); }
  const steel = '#d5dde6'; const wood = '#7a5439';
  if (cls === 'lancer') { b.add(rod(0.011, 0.011, 0.86, 5), wood, { at: [0.19, 0, 0.05] }); b.add(cone(0.03, 0.11, 4), steel, { at: [0.19, 0.86, 0.05] }); }
  else if (cls === 'archer') b.add(new THREE.TorusGeometry(0.19, 0.012, 5, 12, Math.PI), wood, { at: [0.18, 0.3, 0.06], rot: [0, -Math.PI / 2, 0] });
  else if (cls === 'mage' || cls === 'priest') { b.add(rod(0.011, 0.011, 0.6, 5), wood, { at: [0.19, 0, 0.05] }); b.add(ball(0.045, 8), '#ffd79a', { at: [0.19, 0.63, 0.05] }); }
  else if (cls === 'gunner') b.add(rod(0.026, 0.03, 0.34, 8), '#4a505a', { at: [0.15, 0.27, 0], rot: [1.3, 0, 0] });
  else { b.add(plate([[-0.018, 0], [0.018, 0], [0.018, 0.3], [0, 0.36], [-0.018, 0.3]], 0.008, 0), steel, { at: [0.18, 0.2, 0.08], rot: [0.5, 0, -0.15] }); if (cls === 'guard') b.add(box(0.2, 0.26, 0.03, 0.01), mixColor(color, '#ffffff', 0.25), { at: [-0.06, 0.22, 0.16] }); }
  const m = b.merged(); const g = mergeGeometries(Object.values(m))!; cache.set(key, g); return g;
}
/** 将のまわりの立ち位置（前が +z） */
export const RANK: readonly (readonly [number, number])[] = [[0.52, 0.2], [-0.52, 0.2], [0.6, -0.2], [-0.6, -0.2], [0.26, -0.5], [-0.26, -0.5], [0.62, -0.58], [-0.62, -0.58]];

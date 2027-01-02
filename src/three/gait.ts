/** 敵と獣の動き。3Dの型の点を、動作とコマごとにずらす。正面は +z、足元が y=0 */
import { ACT_FRAMES, type Act } from './pixelRig';
export type Warp = (p: [number, number, number]) => void;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)); const ramp = (v: number, a: number, b: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** 四つ足。top は脚の付け根の高さ、step は歩幅 */
const QUAD: Record<string, { top: number; step: number }> = { horse: { top: 0.82, step: 0.3 }, bonehorse: { top: 0.82, step: 0.3 }, deer: { top: 0.76, step: 0.26 }, boar: { top: 0.42, step: 0.17 }, wolf: { top: 0.52, step: 0.22 }, snowwolf: { top: 0.52, step: 0.22 }, bear: { top: 0.5, step: 0.2 }, turtle: { top: 0.24, step: 0.13 }, lizard: { top: 0.24, step: 0.15 }, drake: { top: 0.56, step: 0.22 } };
const WING = new Set(['eagle', 'moth', 'drake']);
/** 振り下ろす得物を持つ兵。ほかは突き出す */
const SWING = new Set(['sword', 'guard', 'rogue', 'beast']);
export function warpOf(key: string, act: Act, i: number): Warp {
  const n = ACT_FRAMES[act]; const ph = (i / n) * Math.PI * 2; const s = Math.sin(ph); const s2 = Math.sin(ph * 2); const walk = act === 'walk'; const idle = act === 'idle'; const id = key.split(':').pop()!;
  // 攻撃の4コマ: ため、打つ、打ち切り、もどり
  const fwd = act === 'attack' ? [-0.16, 0.36, 0.3, 0.1][i]! : act === 'hit' ? -0.18 : 0; const rear = act === 'attack' ? [-0.05, 0.3, 0.06, 0][i]! : act === 'hit' ? 0.14 : 0; const low = act === 'attack' ? [0.9, 1.04, 0.96, 1][i]! : act === 'hit' ? 0.93 : 1;
  const wing: Warp = (p) => { const w = Math.abs(p[0]); if (w < 0.16 || (id === 'drake' && p[1] < 0.62)) return; const beat = walk ? s * 0.75 : idle ? s * 0.28 : act === 'attack' ? [0.8, -0.5, -0.2, 0.2][i]! : 0.5; p[1] += (w - 0.16) * beat; p[0] *= 1 - Math.abs(beat) * 0.16 * ramp(w, 0.16, 0.6); };
  const q = QUAD[id]; if (key.startsWith('mon:') && q) return (p) => {
    if (WING.has(id)) wing(p); const [x, y, z] = p; const k = clamp((q.top - y) / q.top) * ramp(Math.abs(z), 0.08, 0.2);
    if (walk) { const o = ph + (x > 0 === z > 0 ? 0 : Math.PI); p[2] += Math.sin(o) * q.step * k; p[1] += Math.max(0, Math.cos(o)) * q.step * 0.55 * k + s2 * 0.018 * (1 - k); }
    const head = ramp(z, 0.35, 0.85) * (1 - k); const tail = ramp(-z, 0.45, 1) * (1 - k); p[1] += head * (walk ? Math.sin(ph * 2 + 0.8) * 0.035 : idle ? s * 0.028 : act === 'attack' ? [0.1, 0.02, -0.14, 0][i]! : 0.08); p[0] += tail * (walk || idle ? s * 0.12 : 0); if (idle) p[1] += s * 0.012 * y * (1 - k);
    p[1] = p[1] * low + Math.max(-0.02, z * rear) * (1 - (rear > 0 && z < 0 ? k : 0)); p[2] += fwd;
  };
  if (key.startsWith('mon:')) return (p) => {
    const [x, y, z] = p; const sway = (k: number, f = 0) => { p[0] += Math.sin(ph + f) * k * y; };
    if (id === 'eagle' || id === 'moth') { wing(p); p[1] += id === 'moth' ? s * 0.07 : walk ? 0.1 + s * 0.05 : 0; p[2] += fwd; p[1] = p[1] * low + Math.max(0, rear) * 0.3; return; }
    if (id === 'slime') { const k = idle ? s * 0.06 : walk ? s * 0.14 : act === 'attack' ? [-0.24, 0.3, 0.05, 0][i]! : -0.2; p[1] = y * (1 + k); p[0] = x * (1 - k * 0.5); p[2] = z * (1 - k * 0.5) + fwd * (0.4 + y * 0.9); return; }
    if (id === 'crab') { const leg = ramp(Math.abs(x), 0.3, 0.5) * ramp(0.45 - y, 0, 0.25); if (walk) { p[1] += Math.max(0, Math.sin(ph + z * 11 + (x > 0 ? Math.PI : 0))) * 0.12 * leg; p[0] += s * 0.03; } const claw = ramp(y, 0.4, 0.62) * ramp(Math.abs(x), 0.1, 0.3); p[1] += claw * (act === 'attack' ? [0.12, -0.05, -0.03, 0][i]! : s * 0.04); p[2] += fwd * (0.6 + claw * 0.4); return; }
    if (id === 'wisp') { p[1] += s * 0.05 + (act === 'attack' ? rear * 0.4 : 0); p[0] += Math.sin(ph + y * 6) * 0.05 * ramp(y, 0.3, 1); p[2] += fwd; return; }
    if (id === 'maw') { p[0] += Math.sin(ph + x * 4) * 0.07 * y; p[1] += Math.cos(ph + x * 3) * 0.03 * y; p[2] += fwd * y; return; }
    const arm = ramp(Math.abs(x), 0.3, 0.5) * ramp(y, 0.2, 0.5); if (walk) { const o = x > 0 ? s : -s; const leg = ramp(0.45 - y, 0, 0.35); if (id === 'golem') { p[1] += Math.max(0, o) * 0.14 * leg; p[2] += o * 0.14 * leg; } p[2] -= o * 0.12 * arm; p[0] += s * 0.05 * y; } if (idle) sway(id === 'golem' ? 0.012 : 0.03);
    if (act === 'attack') { const t = [0.26, -0.04, -0.14, -0.04][i]!; p[1] += arm * t; p[2] += arm * [0.05, 0.3, 0.24, 0.06][i]!; } p[2] += fwd * y * 0.55; p[1] *= low > 1 ? 1 : 1 - (1 - low) * 0.5;
  };
  // 人の形の兵。得物は +x の手に持つ
  return (p) => {
    const x = p[0]; const y = p[1]; const side = clamp(x / 0.08, -1, 1); const leg = clamp((0.86 - y) / 0.86) * ramp(0.5 - Math.abs(x), 0, 0.15); const held = ramp(x, 0.17, 0.27) * (x > 0.42 ? 1 : ramp(y, 0.74, 0.9) * (1 - ramp(y, 1.4, 1.48)));
    if (walk) { p[2] += s * side * 0.3 * leg; p[1] += Math.max(0, Math.cos(ph) * side) * 0.16 * leg + Math.abs(s) * 0.02; p[2] -= s * side * 0.09 * ramp(Math.abs(x), 0.17, 0.27) * ramp(y, 0.6, 0.76); }
    if (idle) p[1] += ramp(y, 0.9, 1.3) * (s > 0.5 ? 0.014 : 0);
    if (act === 'attack') { if (SWING.has(id)) { const a = [1.25, -0.35, -0.2, 0.1][i]! * held; const dy = p[1] - 1.36; const dz = p[2]; const c = Math.cos(a); const v = Math.sin(a); p[1] = 1.36 + dy * c + dz * v; p[2] = -dy * v + dz * c; } else { p[2] += held * [-0.16, 0.4, 0.3, 0.1][i]!; p[1] += held * [0.04, 0.1, 0.06, 0][i]!; } if (i === 1 || i === 2) p[2] += side * -0.16 * leg; }
    if (act === 'hit') p[2] += held * 0.2; p[2] += fwd * clamp(y / 1.3) * 0.8;
  };
}

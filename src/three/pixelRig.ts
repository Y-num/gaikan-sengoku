/** 1枚の立ち姿のドット絵を、脚・得物の腕・髪や外套に分けて動かし、コマ割りの絵にする。ドットの粗さはそのまま保つ */
import folkInfo from '../assets/folk/folk.json';
export type Act = 'idle' | 'walk' | 'attack' | 'hit';
export const ACT_FRAMES: Record<Act, number> = { idle: 4, walk: 6, attack: 4, hit: 1 };
type P = readonly [number, number];
type Poly = readonly P[];
/** 得物を持つ腕。角度は絵の上で時計まわりが正（度）。wind は振りかぶり、hit は打ち終わり */
interface Arm { poly: Poly; at: P; wind: number; hit: number; /** 打つときに腕ごと動くドット */ reach?: P; /** 刃の残像 */ arc?: boolean; /** ふだんは体の後ろに回る */ under?: boolean; /** 体にかくれて見えない柄 */ shaft?: { a: P; b: P; c: string } }
/** 風になびく所。at から遠いほど大きくゆれる */
interface Flow { poly: Poly; at: P; k?: number; /** 体の手前でゆれる */ over?: boolean }
export interface Rig { /** 脚の付け根と、左右の脚の境 */ hip: number; split: number; /** 長い裾。hem より下の足だけが交互に出る */ hem?: number; dir: 1 | -1; /** 息で上がる高さ */ chest?: number; /** 得物の下に、かならず体がある範囲 */ solid?: Poly; /** 街の人。構えず、ゆっくり歩く */ calm?: boolean; arm?: Arm; flow?: readonly Flow[] }

export const RIGS: Record<string, Rig> = {
  noa: { hip: 100, split: 43, dir: 1, solid: [[22, 86], [60, 86], [65, 100], [70, 121], [58, 127], [47, 122], [42, 112], [37, 127], [20, 122]], arm: { poly: [[16, 54], [33, 56], [33, 74], [27, 80], [26, 90], [33, 87], [36, 94], [87, 125], [85, 140], [36, 113], [24, 116], [17, 108], [20, 100], [12, 98], [3, 93], [3, 84], [13, 86], [13, 74]], at: [27, 62], wind: -150, hit: -30, arc: true } },
  garm: { hip: 86, split: 41, dir: 1, arm: { poly: [[0, 0], [30, 0], [30, 17], [34, 22], [30, 27], [24, 25], [20, 33], [0, 33]], at: [62, 48], wind: -14, hit: 132, arc: true, under: true, shaft: { a: [25, 20], b: [66, 38], c: '#6b4630' } }, flow: [{ poly: [[62, 62], [74, 98], [74, 108], [60, 106], [57, 88]], at: [58, 60] }] },
  tsubame: { hip: 102, split: 48, dir: 1, solid: [[46, 92], [64, 92], [66, 100], [67, 114], [56, 116], [49, 102]], arm: { poly: [[62, 72], [70, 72], [84, 88], [85, 99], [74, 103], [66, 109], [48, 117], [45, 110], [65, 94], [68, 88]], at: [65, 76], wind: -150, hit: -50, arc: true }, flow: [{ poly: [[10, 18], [27, 12], [29, 30], [29, 63], [10, 64]], at: [27, 20] }, { poly: [[64, 50], [87, 46], [87, 70], [64, 68]], at: [64, 60], k: 1.3 }] },
  melchi: { hip: 92, split: 43, hem: 134, dir: -1, arm: { poly: [[70, 44], [87, 44], [87, 62], [79, 76], [76, 92], [71, 104], [69, 147], [60, 147], [63, 118], [65, 104], [60, 100], [57, 92], [57, 76], [66, 74], [70, 64]], at: [59, 74], wind: 12, hit: -26, reach: [-2, -9] }, flow: [{ poly: [[55, 0], [74, 8], [74, 24], [57, 18]], at: [54, 12] }, { poly: [[60, 48], [69, 60], [69, 76], [60, 74]], at: [58, 48] }] },
  brunna: { hip: 80, split: 34, dir: 1, arm: { poly: [[50, 46], [57, 50], [60, 40], [66, 7], [75, 7], [70, 50], [70, 58], [62, 62], [62, 74], [54, 73], [55, 63], [49, 58]], at: [51, 50], wind: -62, hit: 74, arc: true }, flow: [{ poly: [[52, 74], [63, 92], [63, 102], [50, 96]], at: [50, 72] }, { poly: [[0, 84], [14, 84], [14, 104], [0, 104]], at: [14, 84] }] },
  mireille: { hip: 97, split: 46, dir: -1, arm: { poly: [[0, 0], [23, 0], [24, 45], [18, 47], [19, 64], [30, 66], [30, 78], [20, 79], [24, 130], [16, 130], [12, 76], [10, 46], [0, 44]], at: [28, 70], wind: 24, hit: -62, arc: true }, flow: [{ poly: [[55, 16], [73, 20], [73, 65], [56, 50]], at: [54, 24] }, { poly: [[56, 84], [66, 84], [79, 100], [79, 118], [58, 114]], at: [55, 82] }] },
  kohaku: { hip: 78, split: 44, hem: 103, dir: -1, arm: { poly: [[0, 3], [28, 3], [28, 30], [20, 32], [22, 49], [32, 50], [34, 58], [31, 76], [25, 86], [26, 111], [20, 111], [19, 88], [14, 92], [14, 76], [18, 70], [14, 58], [14, 48], [0, 32]], at: [32, 54], wind: 14, hit: -28, reach: [-2, -8] }, flow: [{ poly: [[64, 46], [66, 32], [78, 26], [86, 40], [86, 76], [70, 76]], at: [66, 74], k: 1.2 }] },
  shigure: { hip: 88, split: 39, dir: 1, arm: { poly: [[66, 8], [78, 8], [78, 80], [71, 99], [60, 115], [53, 114], [51, 108], [59, 94], [65, 76], [54, 71], [54, 60], [66, 60], [69, 50], [67, 28]], at: [53, 64], wind: -20, hit: 8, reach: [3, -2] }, flow: [{ poly: [[0, 72], [12, 64], [22, 72], [20, 96], [0, 102]], at: [18, 64] }] },
  crow: { hip: 90, split: 36, dir: 1, arm: { poly: [[50, 46], [62, 48], [66, 60], [65, 78], [80, 90], [78, 97], [58, 88], [50, 82], [52, 62]], at: [54, 52], wind: -70, hit: -16, reach: [-3, 0], arc: true }, flow: [{ poly: [[0, 74], [14, 76], [14, 106], [0, 108]], at: [14, 74] }] },
  zanga: { hip: 90, split: 42, dir: -1, arm: { poly: [[20, 42], [28, 46], [28, 66], [21, 86], [14, 98], [0, 99], [0, 84], [12, 64]], at: [26, 48], wind: 128, hit: 22, arc: true }, flow: [{ poly: [[60, 12], [74, 28], [74, 44], [60, 40]], at: [58, 20] }] },
  oswald: { hip: 88, split: 42, dir: -1, arm: { poly: [[0, 12], [16, 12], [27, 44], [24, 48], [20, 56], [29, 52], [30, 62], [24, 73], [14, 66], [4, 60], [4, 52], [8, 44], [2, 24]], at: [27, 62], wind: -50, hit: -74, reach: [0, 4] } },
  gardrik: { hip: 92, split: 56, dir: 1, arm: { poly: [[0, 0], [72, 0], [72, 11], [46, 10], [22, 22], [24, 56], [34, 58], [36, 66], [30, 73], [28, 76], [34, 119], [26, 119], [22, 72], [17, 66], [17, 58], [12, 30], [0, 32]], at: [36, 60], wind: -34, hit: 80, arc: true }, flow: [{ poly: [[86, 42], [99, 42], [99, 61], [86, 61]], at: [92, 62], k: 2 }, { poly: [[82, 76], [99, 92], [99, 106], [80, 100]], at: [80, 76] }] },
  ignacia: { hip: 78, split: 32, hem: 118, dir: 1, arm: { poly: [[24, 44], [40, 44], [42, 54], [40, 64], [32, 65], [24, 64], [21, 54]], at: [32, 64], wind: 0, hit: 0, reach: [0, -6] }, flow: [{ poly: [[0, 76], [16, 74], [16, 102], [0, 104]], at: [18, 76] }, { poly: [[64, 76], [48, 74], [48, 102], [64, 104]], at: [46, 76] }] },
  balthazar: { hip: 80, split: 44, hem: 104, dir: -1, arm: { poly: [[0, 8], [27, 8], [27, 30], [17, 32], [19, 54], [33, 57], [33, 70], [24, 73], [28, 118], [20, 118], [15, 68], [12, 66], [13, 40], [0, 30]], at: [33, 60], wind: 12, hit: -30, reach: [-2, -7] }, flow: [{ poly: [[66, 70], [82, 96], [82, 110], [70, 108]], at: [64, 70] }] },
  violetta: { hip: 88, split: 70, hem: 126, dir: 1, flow: [{ poly: [[0, 18], [20, 18], [44, 40], [38, 66], [20, 70], [0, 40]], at: [46, 50], k: 1.6 }, { poly: [[118, 18], [104, 18], [92, 40], [105, 43], [108, 60], [118, 40]], at: [92, 48], k: 1.6 }] },
  bruno: { hip: 92, split: 54, dir: -1, arm: { poly: [[0, 0], [20, 0], [31, 34], [28, 45], [25, 51], [32, 52], [35, 62], [28, 75], [20, 70], [14, 62], [6, 58], [6, 46], [12, 44]], at: [33, 62], wind: -40, hit: -66, reach: [-2, 3] }, flow: [{ poly: [[72, 16], [98, 14], [98, 36], [74, 38]], at: [72, 38], k: 1.6 }] },
};
export const MADE_RIG: Rig = { hip: 104, split: 42, dir: 1, solid: [[22, 88], [58, 88], [64, 100], [68, 120], [58, 128], [48, 122], [42, 114], [37, 124], [24, 122]], arm: { poly: [[17, 62], [31, 62], [31, 78], [26, 86], [26, 94], [31, 90], [35, 97], [87, 126], [85, 140], [36, 114], [24, 117], [20, 108], [18, 104], [14, 98], [4, 94], [4, 85], [13, 88], [13, 74]], at: [26, 70], wind: -150, hit: -30, arc: true }, flow: [{ poly: [[5, 2], [24, 0], [30, 14], [20, 42], [5, 42]], at: [32, 8] }] };

interface Pose { bob: number; breath: number; lean: number; legs: readonly [P, P]; turn: number; reach: P; wave: number; gust: number; arc?: boolean }
const NONE: readonly [P, P] = [[0, 0], [0, 0]];
function poseOf(r: Rig, act: Act, i: number): Pose {
  const a = r.arm; const ph = (i / ACT_FRAMES[act]) * Math.PI * 2; const d = r.dir;
  if (act === 'idle') return r.calm ? { bob: 0, breath: i === 1 || i === 2 ? 1 : 0, lean: 0, legs: NONE, turn: 0, reach: [0, 0], wave: ph, gust: 0.6 } : { bob: 0, breath: i === 1 || i === 2 ? 1 : 0, lean: 0, legs: NONE, turn: [0, -1.5, -1.5, 0][i]! * d, reach: [0, 0], wave: ph, gust: 1 };
  if (act === 'walk' && r.calm) { const s = Math.sin(ph); const c = Math.cos(ph); const A = r.hem ? 3 : 5; return { bob: Math.abs(s) > 0.7 ? 0 : -1, breath: 0, lean: 0, legs: [[s * A * d, Math.max(0, c) * 2.4], [-s * A * d, Math.max(0, -c) * 2.4]], turn: -s * 13 * d, reach: [0, 0], wave: ph, gust: 1 }; }
  if (act === 'walk') { const s = Math.sin(ph); const c = Math.cos(ph); const A = r.hem ? 3 : 7; const L = r.hem ? 3 : 6; return { bob: Math.abs(s) > 0.7 ? 1 : -1, breath: 0, lean: 2, legs: [[s * A * d, Math.max(0, c) * L], [-s * A * d, Math.max(0, -c) * L]], turn: a?.arc && !a.under ? s * 7 : s * 2, reach: [0, 0], wave: ph, gust: 1.7 }; }
  if (act === 'hit') return { bob: 2, breath: 0, lean: -9, legs: [[2 * d, 0], [-3 * d, 0]], turn: a ? -Math.sign(a.hit - a.wind || 1) * 14 : 0, reach: [0, 0], wave: 1.6, gust: 2.4 };
  const k = a ?? { wind: 0, hit: 0, reach: undefined }; const g = k.reach ?? [0, 0]; const over = Math.sign(k.hit - k.wind || 1) * 9; const st: readonly [P, P] = r.hem ? NONE : d > 0 ? [[-5, 0], [6, 0]] : [[-6, 0], [5, 0]];
  return [
    { bob: 2, breath: 0, lean: -6, legs: NONE, turn: k.wind, reach: [0, 0] as P, wave: 0, gust: 1 },
    { bob: 3, breath: 0, lean: 11, legs: st, turn: k.hit, reach: g, wave: 3.4, gust: 3, arc: a?.arc },
    { bob: 2, breath: 0, lean: 9, legs: st, turn: k.hit + over, reach: g, wave: 4.2, gust: 2.4 },
    { bob: 1, breath: 0, lean: 3, legs: NONE, turn: (k.hit > 90 || k.hit < -90 ? k.hit : k.hit) * 0.5, reach: [g[0] / 2, g[1] / 2] as P, wave: 5, gust: 1.4 },
  ][i]!;
}
const inside = (p: Poly, x: number, y: number) => { let on = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [ax, ay] = p[i]!; const [bx, by] = p[j]!; if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) on = !on; } return on; };
const shade = (c: number, k: number) => ((255 << 24) | (Math.round(((c >> 16) & 255) * k) << 16) | (Math.round(((c >> 8) & 255) * k) << 8) | Math.round((c & 255) * k)) >>> 0;
const hex = (c: string) => { const n = parseInt(c.slice(1), 16); return ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0; };

/** 外側に足す余白。振り上げた得物が切れない広さ */
export const PAD = 56;
export interface Cut { w: number; h: number; rig: Rig; body: Uint32Array; arm: Uint32Array | null; flow: Uint32Array[]; /** 得物の先までの長さと、向き */ tip: P; /** 脚の上からかぶさる外套 */ cape?: Uint32Array }
/** 絵を部品に切り分ける。抜いた跡は、まわりの布の色で埋める */
export function cutUp(img: HTMLCanvasElement, rig: Rig, hand?: HTMLCanvasElement): Cut {
  const w = img.width; const h = img.height; const src = new Uint32Array(img.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, w, h).data.buffer.slice(0)); for (let i = 0; i < src.length; i++) if (src[i]! >>> 24 < 128) src[i] = 0;
  const body = src.slice(); const hole = new Uint8Array(w * h); const take = (p: Poly) => { const out = new Uint32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (body[i] && inside(p, x + 0.5, y + 0.5)) { out[i] = body[i]!; body[i] = 0; hole[i] = 1; } } return out; };
  const arm = hand ? new Uint32Array(hand.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, w, h).data.buffer.slice(0)) : rig.arm ? take(rig.arm.poly) : null; const flow = (rig.flow ?? []).map((f) => take(f.poly)); const rest = body.slice();
  const side = (x: number, y: number, dx: number, dy: number) => { for (let k = 1; k <= 26; k++) { const X = x + dx * k; const Y = y + dy * k; if (X < 0 || Y < 0 || X >= w || Y >= h) return false; if (rest[Y * w + X]) return true; } return false; };
  const lum = (v: number) => (v & 255) * 0.3 + ((v >> 8) & 255) * 0.59 + ((v >> 16) & 255) * 0.11;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (!hole[i] || !(rig.solid && inside(rig.solid, x + 0.5, y + 0.5)) && !(side(x, y, -1, 0) && side(x, y, 1, 0) && side(x, y, 0, -1) && (!rig.solid || y < rig.hip - 4))) continue; let m = Infinity; let c = 0; for (let b = -12; b <= 12; b++) for (let a = -12; a <= 12; a++) { const X = x + a; const Y = y + b; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const v = rest[Y * w + X]!; if (!v) continue; const q = a * a * 1.5 + b * b + (lum(v) < 34 ? 60 : 0); if (q < m) { m = q; c = v; } } if (c) body[i] = shade(c, 0.86); }
  const tip: [number, number] = [0, 0]; if (arm && rig.arm) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (arm[y * w + x]) { const dx = x - rig.arm.at[0]; const dy = y - rig.arm.at[1]; const q = Math.hypot(dx, dy); if (q > tip[0]) { tip[0] = q; tip[1] = Math.atan2(dy, dx); } }
  return { w, h, rig, body, arm, flow, tip };
}
/** 後ろ姿では体の手前に来る、結んだ髪・しっぽ・羽・羽根飾り */
const BEHIND: Record<string, readonly number[]> = { tsubame: [0, 1], mireille: [0], kohaku: [0], zanga: [0], violetta: [0, 1], look: [0] };
/** 前向きの絵から、後ろ姿を組み立てる。back は左半分が体に重ねる絵、右半分が外套（scripts/back.py が書き出す） */
export function cutBack(img: HTMLCanvasElement, back: HTMLCanvasElement, key: string, rig: Rig): Cut {
  const c = cutUp(img, rig); const px = back.getContext('2d', { willReadFrequently: true })!; const half = (n: number) => { const q = new Uint32Array(px.getImageData(c.w * n, 0, c.w, c.h).data.buffer); for (let i = 0; i < q.length; i++) if (q[i]! >>> 24 < 128) q[i] = 0; return q; }; half(0).forEach((v, i) => { if (v) c.body[i] = v; }); const over = BEHIND[key.startsWith('look:') ? 'look' : key] ?? [];
  return { ...c, cape: half(1), rig: { ...rig, flow: rig.flow?.map((f, i) => ({ ...f, over: over.includes(i) })), ...(rig.arm ? { arm: { ...rig.arm, under: true } } : {}) } };
}
export function drawPose(c: Cut, act: Act, i: number): HTMLCanvasElement {
  const { w, h, rig, body } = c; const p = poseOf(rig, act, i); const W = w + PAD * 2; const H = h + PAD; const out = new Uint32Array(W * H); const foot = h - 3; const chest = rig.chest ?? rig.hip - 14; const put = (x: number, y: number, v: number) => { const X = x + PAD; const Y = y + PAD; if (X >= 0 && Y >= 0 && X < W && Y < H) out[Y * W + X] = v; };
  const leanAt = (y: number) => Math.round(p.lean * rig.dir * Math.max(0, 1 - y / foot)); const upAt = (y: number) => p.bob - (y < chest ? p.breath : 0);
  const flows = (over: boolean) => c.flow.forEach((f, n) => { const q = rig.flow![n]!; if (!!q.over !== over) return; const far = 42; for (let Y = -6; Y < h + 8; Y++) for (let X = -14; X < w + 14; X++) { let x = X - leanAt(Y); let y = Y - upAt(Y); const s = Math.hypot(x - q.at[0], y - q.at[1]) / far; const a = Math.sin(p.wave - s * 2.6) * Math.min(1.3, s) * 2.2 * p.gust * (q.k ?? 1); const side = Math.abs(x - q.at[0]) > Math.abs(y - q.at[1]) * 1.2; if (side) y -= Math.round(a); else x -= Math.round(a - Math.min(1.2, s) * (p.gust - 1) * 2.4 * -rig.dir); if (x < 0 || y < 0 || x >= w || y >= h) continue; const v = f[y * w + x]!; if (v) put(X, Y, v); } });
  const arm = () => {
    const a = rig.arm; if (!a || !c.arm) return; const t = (p.turn * Math.PI) / 180; const co = Math.cos(t); const si = Math.sin(t); const ox = a.at[0] + leanAt(a.at[1]) + Math.round(p.reach[0]); const oy = a.at[1] + upAt(a.at[1]) + Math.round(p.reach[1]);
    if (a.shaft && Math.abs(p.turn) > 3) { const { a: m, b: n, c: k } = a.shaft; const col = hex(k); for (let s = 0; s <= 60; s++) { const x = m[0] + ((n[0] - m[0]) * s) / 60 - a.at[0]; const y = m[1] + ((n[1] - m[1]) * s) / 60 - a.at[1]; const X = Math.round(ox + x * co - y * si); const Y = Math.round(oy + x * si + y * co); for (let j = -2; j <= 2; j++) { const v = Math.abs(j) === 2 ? 0xff10141a : j < 0 ? col : shade(col, 0.7); if (Math.abs(co) > 0.7) put(X, Y + j, v); else put(X + j, Y, v); } } }
    const R = Math.ceil(c.tip[0]) + 3; for (let Y = -R; Y <= R; Y++) for (let X = -R; X <= R; X++) {
      if (!p.turn) { const x = X + a.at[0]; const y = Y + a.at[1]; if (x >= 0 && y >= 0 && x < w && y < h && c.arm[y * w + x]) put(X + ox, Y + oy, c.arm[y * w + x]!); continue; }
      // 9つの点で拾い、いちばん多い側の、平均に近い色を使う。輪郭がくずれにくい
      let n = 0; let r = 0; let g = 0; let b = 0; const got: number[] = []; for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const u = X + k / 3; const v = Y + j / 3; const x = Math.round(a.at[0] + u * co + v * si); const y = Math.round(a.at[1] - u * si + v * co); if (x < 0 || y < 0 || x >= w || y >= h) continue; const q = c.arm[y * w + x]!; if (!q) continue; n++; got.push(q); r += q & 255; g += (q >> 8) & 255; b += (q >> 16) & 255; } if (n < 5) continue;
      let best = got[0]!; let m = Infinity; for (const q of got) { const e = Math.abs((q & 255) - r / n) + Math.abs(((q >> 8) & 255) - g / n) + Math.abs(((q >> 16) & 255) - b / n); if (e < m) { m = e; best = q; } } put(X + ox, Y + oy, best);
    }
  };
  const arc = () => { const a = rig.arm!; const from = c.tip[1] + ((a.wind * 0.72 + a.hit * 0.28) * Math.PI) / 180; const span = ((a.hit - a.wind) * 0.72 * Math.PI) / 180; const R = c.tip[0]; const ox = a.at[0] + leanAt(a.at[1]); const oy = a.at[1] + p.bob; for (let Y = -R; Y <= R; Y++) for (let X = -R; X <= R; X++) { const q = Math.hypot(X, Y); if (q > R) continue; let s = Math.atan2(Y, X) - from; while (s < -Math.PI) s += Math.PI * 2; while (s > Math.PI) s -= Math.PI * 2; if (span < 0) { if (s > 0) s -= Math.PI * 2; } else if (s < 0) s += Math.PI * 2; const u = s / span; if (u < 0 || u > 1) continue; const thick = R * 0.34 * u * u; if (q < R - thick) continue; put(Math.round(X + ox), Math.round(Y + oy), q > R - thick * 0.45 ? 0xfff4fcff : 0xffe8d2b0); } };
  const cape = () => { const q = c.cape; if (!q) return; let y0 = h; let y1 = 0; for (let j = 0; j < q.length; j++) if (q[j]) { const y = (j / w) | 0; if (y < y0) y0 = y; if (y > y1) y1 = y; } for (let y = y0; y <= y1; y++) { const t = (y - y0) / Math.max(1, y1 - y0); const sh = leanAt(y) + Math.round((Math.sin(p.wave - t * 2.4) * 1.5 * p.gust - (p.gust - 1) * 1.8 * rig.dir) * t * t); const lift = act === 'walk' ? Math.round(Math.max(0, Math.sin(p.wave * 2 - t)) * t * 1.6) : 0; for (let x = 0; x < w; x++) { const v = q[y * w + x]!; if (v) { if (lift && y === y1) continue; put(x + sh, y + upAt(y) - lift, v); } } } };
  flows(false); const under = !!rig.arm?.under && (!!c.cape || !(act === 'attack' && i > 0)); if (under) arm(); if (p.arc) arc();
  // 脚。付け根は動かさず、足先ほど大きく前後に出す
  const top = rig.hip; const low = rig.hem ?? foot; const span = Math.max(1, foot - top); const order = p.legs[0][1] > p.legs[1][1] ? [0, 1] : [1, 0];
  for (let Y = top + p.bob; Y < h; Y++) for (const s of order) {
    const [dx, lift] = p.legs[s]!; const robe = rig.hem; let y: number; let sh: number;
    if (robe) { y = top + ((Y - top - p.bob) * (low - top)) / Math.max(1, low - top - p.bob); if (y >= low) { y = Y + Math.round(lift); sh = Math.round(dx); if (y < low || y >= h) continue; } else sh = Math.round(p.legs[0][0] * 0.7 * ((y - top) / (low - top))); } else { y = top + ((Y - top - p.bob) * span) / Math.max(1, span - p.bob - lift); sh = Math.round(dx * Math.max(0, (y - top) / span)); }
    y = Math.round(y); if (y < 0 || y >= h) continue; sh += leanAt(y); for (let x = 0; x < w; x++) { if (s === 0 ? x >= rig.split : x < rig.split) continue; const v = body[y * w + x]!; if (v) put(x + sh, Y, v); }
    // 左右に開いた分のすき間を、奥の布で埋める
    if (!robe && s === order[1]) { const a = body[y * w + rig.split - 1]!; const b = body[y * w + rig.split]!; if (a && b) { const t = Math.max(0, (y - top) / span); const l = rig.split + Math.round(p.legs[0][0] * t) + leanAt(y); const r = rig.split + Math.round(p.legs[1][0] * t) + leanAt(y); for (let x = l; x < r; x++) put(x, Y, shade(a, 0.7)); } }
  }
  for (let Y = -4; Y < top + p.bob; Y++) { let y = Y - p.bob; if (p.breath && y < chest - 1) y += p.breath; if (y < 0 || y >= h) continue; const sh = leanAt(y); for (let x = 0; x < w; x++) { const v = body[y * w + x]!; if (v) put(x + sh, Y, v); } }
  cape(); flows(true); if (!under) arm();
  // 空いた余白を落とす。足元の中心は、いつも横の中央
  let x0 = W; let x1 = 0; let y0 = H; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (out[y * W + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; } const cut = Math.max(0, Math.min(x0, W - 1 - x1) - 1); const head = Math.max(0, y0 - 1);
  const cvs = document.createElement('canvas'); cvs.width = W - cut * 2; cvs.height = H - head; cvs.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(out.buffer), W, H), -cut, -head); return cvs;
}

/** 街の人の絵の分け方。絵といっしょに scripts/folk.py が書き出す。絵は 体・下ろした腕・後ろ姿 の順に横へ並ぶ */
export interface FolkInfo { w: number; h: number; tall: number; dir: number; hip: number; split: number; hem: number; cape: string; off: number[]; at: number[] | null }
export const FOLK_INFO: readonly FolkInfo[] = folkInfo;
export function rigOf(key: string): Rig | null {
  if (key.startsWith('look:')) return MADE_RIG; if (!key.startsWith('folk:')) return RIGS[key] ?? null;
  const q = FOLK_INFO[Number(key.slice(5))]!; const go = (p: P): P => [p[0] + q.off[0]!, p[1] + q.off[1]!]; const flow = (RIGS[q.cape]?.flow ?? []).slice(0, 1).map((f) => ({ ...f, poly: f.poly.map(go), at: go(f.at) }));
  return { hip: q.hip, split: q.split, dir: q.dir as 1 | -1, flow, calm: true, ...(q.hem ? { hem: q.hem } : {}), ...(q.at ? { arm: { poly: [], at: [q.at[0]!, q.at[1]!] as P, wind: 0, hit: 0 } } : {}) };
}

/**
 * ドット絵ラスタライザ。
 * 図形（多角形・楕円・曲線）をアンチエイリアス無しでドットに落とし、左上光源のセル影と色付き輪郭線を自動で付ける。
 * 座標変換を持つので、同じ図形定義から顔グラ(等倍)と戦闘用SD(縮小)の両方を「拡大縮小の劣化なし」で描ける。
 */
export type Pt = readonly [number, number];
/** [ハイライト, 基本色, 影, 線] */
export type Ramp = readonly [string, string, string, string];
export type Mask = Uint8Array;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
/** 影色はHSVで作る（HSLだと肌や金髪の影が派手な橙になる） */
function toHsv(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16); const r = (n >> 16) / 255; const g = ((n >> 8) & 255) / 255; const b = (n & 255) / 255;
  const mx = Math.max(r, g, b); const d = mx - Math.min(r, g, b);
  if (!d) return [265, 0, mx];
  const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, d / mx, mx];
}
function fromHsv(h: number, s: number, v: number): string {
  const f = (n: number) => { const k = (n + h / 60) % 6; return Math.round(255 * v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, '0'); };
  return `#${f(5)}${f(3)}${f(1)}`;
}
/** 色相 h を to 方向へ最大 d 度だけ寄せる（影は青紫、光は黄へ転がすと絵が濁らない） */
const lean = (h: number, to: number, d: number) => { const diff = ((to - h + 540) % 360) - 180; return (h + Math.max(-d, Math.min(d, diff)) + 360) % 360; };

const rampCache = new Map<string, Ramp>();
export function ramp(hex: string): Ramp {
  const hit = rampCache.get(hex); if (hit) return hit;
  const [h, s, v] = toHsv(hex);
  const pale = v > 0.8 && s < 0.45; // 肌・白布・銀髪は影を浅くして透明感を残す
  const r: Ramp = [
    fromHsv(lean(h, 50, 8), clamp01(s * 0.6), clamp01(v + (1 - v) * 0.6 + 0.04)), hex,
    fromHsv(lean(h, pale ? 350 : 265, pale ? 12 : 14), clamp01(s * 1.15 + 0.07), clamp01(v * (pale ? 0.86 : 0.7))),
    fromHsv(lean(h, 290, 24), clamp01(s * 0.75 + 0.22), clamp01(v * 0.3 + 0.07)),
  ];
  rampCache.set(hex, r); return r;
}

/** 点列をなめらかな曲線でつなぐ（Catmull-Rom） */
export function smooth(pts: readonly Pt[], closed = true, n = 6): Pt[] {
  const out: Pt[] = []; const L = pts.length; const at = (i: number) => (closed ? pts[(i + L) % L]! : pts[Math.max(0, Math.min(L - 1, i))]!);
  for (let i = 0; i < (closed ? L : L - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n; const t2 = t * t; const t3 = t2 * t;
      const f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3);
      out.push([f(0), f(1)]);
    }
  }
  if (!closed) out.push(at(L - 1));
  return out;
}
/** 楕円弧。角度は度、0=右 90=下 */
export function arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n = 16): Pt[] {
  return Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * (i / n)) * Math.PI / 180; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry] as Pt; });
}
export const mirror = (pts: readonly Pt[], cx = 32): Pt[] => pts.map(([x, y]) => [cx * 2 - x, y] as Pt);
export function rotate(pts: readonly Pt[], deg: number, ox: number, oy: number): Pt[] {
  const a = deg * Math.PI / 180; const c = Math.cos(a); const s = Math.sin(a);
  return pts.map(([x, y]) => [ox + x * c - y * s, oy + x * s + y * c] as Pt);
}

export interface FillOpt { shade?: number; light?: number; line?: boolean; clip?: Mask }

export class Art {
  readonly px: (string | null)[];
  private s = 1; private ox = 0; private oy = 0;
  constructor(readonly w: number, readonly h: number) { this.px = Array<string | null>(w * h).fill(null); }
  /** 以降の図形の座標変換（倍率と平行移動） */
  at(s: number, ox: number, oy: number) { this.s = s; this.ox = ox; this.oy = oy; return this; }
  get scale() { return this.s; }
  tx(x: number) { return x * this.s + this.ox; }
  ty(y: number) { return y * this.s + this.oy; }

  poly(pts: readonly Pt[]): Mask {
    const m = new Uint8Array(this.w * this.h); const P = pts.map(([x, y]) => [this.tx(x), this.ty(y)] as Pt);
    for (let y = 0; y < this.h; y++) {
      const cy = y + 0.5; const xs: number[] = [];
      for (let i = 0; i < P.length; i++) { const a = P[i]!; const b = P[(i + 1) % P.length]!; if ((a[1] <= cy) !== (b[1] <= cy)) xs.push(a[0] + ((cy - a[1]) / (b[1] - a[1])) * (b[0] - a[0])); }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(0, Math.ceil(xs[i]! - 0.5)); x <= Math.min(this.w - 1, Math.floor(xs[i + 1]! - 0.5)); x++) m[y * this.w + x] = 1;
    }
    return m;
  }
  ell(cx: number, cy: number, rx: number, ry: number): Mask { return this.poly(arc(cx, cy, rx, ry, 0, 360, 40)); }
  union(...ms: Mask[]): Mask { const o = new Uint8Array(this.w * this.h); for (const m of ms) for (let i = 0; i < o.length; i++) if (m[i]) o[i] = 1; return o; }
  cut(a: Mask, b: Mask): Mask { const o = a.slice(); for (let i = 0; i < o.length; i++) if (b[i]) o[i] = 0; return o; }

  fill(m: Mask, r: Ramp, o: FillOpt = {}): Mask {
    const { w, h } = this; const sh = o.shade ?? Math.max(1, Math.round(3 * this.s)); const li = o.light ?? 1; const line = o.line ?? this.s > 0.8;
    const on = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && !!m[y * w + x];
    // 画面端で切れている部分は「縁」とみなさない
    const out = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && !m[y * w + x];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (!m[i] || (o.clip && !o.clip[i])) continue;
      let c = r[1];
      if (line && (out(x - 1, y) || out(x + 1, y) || out(x, y - 1) || out(x, y + 1))) c = r[3];
      else {
        const k = line ? 1 : 0; let dark = false; let lit = false;
        for (let d = 1; d <= sh; d++) if (out(x + d + k, y) && !on(x + d + k, y) || out(x + (d >> 1) + k, y + d + k)) { dark = true; break; }
        if (!dark) for (let d = 1; d <= li; d++) if (out(x - d - k, y - d - k)) { lit = true; break; }
        if (sh > 0 && dark) c = r[2]; else if (li > 0 && lit) c = r[0];
      }
      this.px[i] = c;
    }
    return m;
  }
  flat(m: Mask, color: string, clip?: Mask) { for (let i = 0; i < m.length; i++) if (m[i] && (!clip || clip[i])) this.px[i] = color; return m; }
  line(pts: readonly Pt[], color: string, clip?: Mask, width = 1) {
    for (let i = 0; i + 1 < pts.length; i++) {
      const x0 = this.tx(pts[i]![0]); const y0 = this.ty(pts[i]![1]); const x1 = this.tx(pts[i + 1]![0]); const y1 = this.ty(pts[i + 1]![1]);
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
      for (let k = 0; k <= n; k++) for (let a = 0; a < width; a++) for (let b = 0; b < width; b++) this.dot(Math.floor(x0 + (x1 - x0) * k / n) + a, Math.floor(y0 + (y1 - y0) * k / n) + b, color, clip);
    }
  }
  /** 変換を通さない実ピクセル座標 */
  dot(x: number, y: number, color: string, clip?: Mask) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = y * this.w + x; if (!clip || clip[i]) this.px[i] = color; }
  /** 手打ちのドット（目・口など）。中心を変換後の座標に合わせる */
  stamp(rows: readonly string[], cx: number, cy: number, pal: Record<string, string>, flip = false) {
    const W = rows[0]!.length; const x0 = Math.round(this.tx(cx) - W / 2); const y0 = Math.round(this.ty(cy) - rows.length / 2);
    rows.forEach((r, y) => [...r].forEach((ch, x) => { const c = pal[ch]; if (c) this.dot(x0 + (flip ? W - 1 - x : x), y0 + y, c); }));
  }
  /** 全体のシルエットに1pxの外枠 */
  outline(color: string) {
    const { w, h, px } = this; const src = px.slice();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (src[y * w + x]) continue;
      if ((x > 0 && src[y * w + x - 1]) || (x < w - 1 && src[y * w + x + 1]) || (y > 0 && src[(y - 1) * w + x]) || (y < h - 1 && src[(y + 1) * w + x])) px[y * w + x] = color;
    }
  }
}

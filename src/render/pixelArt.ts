/**
 * PC-98 / 90年代後半アリスソフト（大悪司・織音調）風の高密度ドット絵ソフトウェアラスタライザ。
 * ブラウザCanvasのアンチエイリアス（ボケ）を一切使わず、整数ピクセル配列上で
 * ・パキッとしたセルアニメ塗り
 * ・4x4 ベイヤー市松ディザ（網点グラデーション）
 * ・入り抜きのある太黒主線（1〜2px）と色トレス内線
 * を確定的に描画する。Node環境でもそのまま動作し、PNG検証にも使える。
 */

export type Pt = readonly [number, number];

// 4x4 Bayer 行列 (0..15)
const BAYER4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const v = h.length === 3
    ? parseInt(h.split('').map((c) => c + c).join(''), 16)
    : parseInt(h, 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const c = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

export function mixHex(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  return rgbToHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

/** 曲線コマンド付きポリゴン頂点列を生成するビルダ */
export class PathBuilder {
  readonly pts: [number, number][] = [];
  private cx = 0;
  private cy = 0;

  move(x: number, y: number): this {
    this.cx = x; this.cy = y;
    this.pts.push([x, y]);
    return this;
  }
  line(x: number, y: number): this {
    this.cx = x; this.cy = y;
    this.pts.push([x, y]);
    return this;
  }
  quad(cpx: number, cpy: number, x: number, y: number, steps = 12): this {
    const x0 = this.cx; const y0 = this.cy;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps; const u = 1 - t;
      this.pts.push([u * u * x0 + 2 * u * t * cpx + t * t * x, u * u * y0 + 2 * u * t * cpy + t * t * y]);
    }
    this.cx = x; this.cy = y;
    return this;
  }
  cubic(c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number, steps = 16): this {
    const x0 = this.cx; const y0 = this.cy;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps; const u = 1 - t;
      this.pts.push([
        u * u * u * x0 + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * x,
        u * u * u * y0 + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * y,
      ]);
    }
    this.cx = x; this.cy = y;
    return this;
  }
}

export const path = () => new PathBuilder();

export type FillShader = (x: number, y: number) => string | null;

/** 段階色パレット上を 4x4 ベイヤー市松ディザで補間するシェーダ */
export function ditherRamp(colors: readonly string[], tAt: (x: number, y: number) => number, bandWidth = 0.28): FillShader {
  return (x, y) => {
    const n = colors.length - 1;
    if (n <= 0) return colors[0] ?? '#000000';
    const raw = Math.max(0, Math.min(0.9999, tAt(x, y))) * n;
    const idx = Math.min(n - 1, Math.floor(raw));
    const frac = raw - idx;
    // セル塗りのパキッとした面を残しつつ、境界 bandWidth の範囲だけ市松ディザをかける
    const lo = 0.5 - bandWidth * 0.5;
    const hi = 0.5 + bandWidth * 0.5;
    if (frac <= lo) return colors[idx]!;
    if (frac >= hi) return colors[idx + 1]!;
    const u = (frac - lo) / Math.max(0.001, hi - lo);
    const th = (BAYER4[((y & 3) << 2) | (x & 3)]! + 0.5) / 16;
    return u > th ? colors[idx + 1]! : colors[idx]!;
  };
}

export class PixelBuf {
  readonly data: Uint8ClampedArray;
  private clipMask: Uint8Array | null = null;

  constructor(readonly w: number, readonly h: number) {
    this.data = new Uint8ClampedArray(w * h * 4);
  }

  set(x: number, y: number, hex: string | null) {
    const ix = Math.round(x); const iy = Math.round(y);
    if (!hex || ix < 0 || iy < 0 || ix >= this.w || iy >= this.h) return;
    if (this.clipMask && !this.clipMask[iy * this.w + ix]) return;
    const [r, g, b] = hexToRgb(hex);
    const o = (iy * this.w + ix) * 4;
    this.data[o] = r; this.data[o + 1] = g; this.data[o + 2] = b; this.data[o + 3] = 255;
  }

  /** チェッカーボード（1px市松）で条件付き打点 */
  setDither(x: number, y: number, hex: string, density = 0.5) {
    const ix = Math.round(x); const iy = Math.round(y);
    if (ix < 0 || iy < 0 || ix >= this.w || iy >= this.h) return;
    const th = (BAYER4[((iy & 3) << 2) | (ix & 3)]! + 0.5) / 16;
    if (density > th) this.set(ix, iy, hex);
  }

  has(x: number, y: number): boolean {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return false;
    return this.data[(y * this.w + x) * 4 + 3]! > 0;
  }

  /** クリップマスクを生成し、fn 内の描画をポリゴン内部に限定する */
  withClip(pts: readonly Pt[], fn: () => void) {
    const mask = new Uint8Array(this.w * this.h);
    scanPolygon(this.w, this.h, pts, (x, y) => { mask[y * this.w + x] = 1; });
    const prev = this.clipMask;
    if (prev) {
      for (let i = 0; i < mask.length; i++) mask[i] = mask[i]! & prev[i]!;
    }
    this.clipMask = mask;
    try { fn(); } finally { this.clipMask = prev; }
  }

  /** 多角形・閉曲線を単色またはディザシェーダで塗り潰す（ボケ一切なし） */
  fillPoly(pts: readonly Pt[], fill: string | FillShader) {
    const shader = typeof fill === 'string' ? () => fill : fill;
    scanPolygon(this.w, this.h, pts, (x, y) => {
      const c = shader(x, y);
      if (c) this.set(x, y, c);
    });
  }

  fillRect(x: number, y: number, w: number, h: number, fill: string | FillShader) {
    const shader = typeof fill === 'string' ? () => fill : fill;
    const x0 = Math.max(0, Math.round(x)); const y0 = Math.max(0, Math.round(y));
    const x1 = Math.min(this.w, Math.round(x + w)); const y1 = Math.min(this.h, Math.round(y + h));
    for (let py = y0; py < y1; py++) for (let px = x0; px < x1; px++) {
      const c = shader(px, py);
      if (c) this.set(px, py, c);
    }
  }

  fillOval(cx: number, cy: number, rx: number, ry: number, fill: string | FillShader, rot = 0) {
    const pts: [number, number][] = [];
    const ca = Math.cos(rot); const sa = Math.sin(rot);
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const lx = Math.cos(a) * rx; const ly = Math.sin(a) * ry;
      pts.push([cx + lx * ca - ly * sa, cy + lx * sa + ly * ca]);
    }
    this.fillPoly(pts, fill);
  }

  /** 1px / 2px / 入り抜き付きのドット主線を引く */
  stroke(pts: readonly Pt[], color: string, width: number | ((t: number) => number) = 1, closed = false) {
    if (pts.length < 2) return;
    const list = closed ? [...pts, pts[0]!] : pts;
    let total = 0;
    const segs: number[] = [];
    for (let i = 0; i < list.length - 1; i++) {
      const d = Math.hypot(list[i + 1]![0] - list[i]![0], list[i + 1]![1] - list[i]![1]);
      segs.push(d); total += d;
    }
    let acc = 0;
    for (let i = 0; i < list.length - 1; i++) {
      const [x0, y0] = list[i]!; const [x1, y1] = list[i + 1]!;
      const len = segs[i]!;
      const steps = Math.max(1, Math.ceil(len * 2.5));
      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const t = total > 0 ? (acc + len * u) / total : 0;
        const w = typeof width === 'function' ? width(t) : width;
        const px = x0 + (x1 - x0) * u;
        const py = y0 + (y1 - y0) * u;
        this.brush(px, py, w, color);
      }
      acc += len;
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, color: string, width = 1) {
    this.stroke([[x0, y0], [x1, y1]], color, width, false);
  }

  private brush(x: number, y: number, w: number, color: string) {
    const ix = Math.round(x); const iy = Math.round(y);
    if (w <= 1.15) {
      this.set(ix, iy, color);
    } else if (w <= 1.85) {
      // 十字/2x2の中間太さ主線（織音調の力強い輪郭線）
      const fx = x - Math.floor(x) >= 0.5 ? 0 : -1;
      const fy = y - Math.floor(y) >= 0.5 ? 0 : -1;
      this.set(ix, iy, color);
      this.set(ix + fx, iy, color);
      this.set(ix, iy + fy, color);
    } else {
      const r = Math.floor(w / 2);
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy <= r * r + 0.5) this.set(ix + dx, iy + dy, color);
      }
    }
  }

  /** 不透明シルエットの外周に1pxのセル輪郭線を付与する */
  outline(color = '#120914', thick = false) {
    const snap = new Uint8Array(this.w * this.h);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (this.has(x, y)) snap[y * this.w + x] = 1;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (snap[y * this.w + x]) continue;
      const n4 = (y > 0 && snap[(y - 1) * this.w + x]) || (y + 1 < this.h && snap[(y + 1) * this.w + x])
        || (x > 0 && snap[y * this.w + x - 1]) || (x + 1 < this.w && snap[y * this.w + x + 1]);
      const n8 = thick && (
        (y > 0 && x > 0 && snap[(y - 1) * this.w + x - 1]) || (y > 0 && x + 1 < this.w && snap[(y - 1) * this.w + x + 1])
        || (y + 1 < this.h && x > 0 && snap[(y + 1) * this.w + x - 1]) || (y + 1 < this.h && x + 1 < this.w && snap[(y + 1) * this.w + x + 1])
      );
      if (n4 || n8) this.set(x, y, color);
    }
  }

  /** 左右反転した新しい PixelBuf を返す（会話立ち絵・敵味方カットインの向き合わせ用） */
  flipX(): PixelBuf {
    const out = new PixelBuf(this.w, this.h);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const src = (y * this.w + x) * 4;
        const dst = (y * this.w + (this.w - 1 - x)) * 4;
        out.data[dst] = this.data[src]!;
        out.data[dst + 1] = this.data[src + 1]!;
        out.data[dst + 2] = this.data[src + 2]!;
        out.data[dst + 3] = this.data[src + 3]!;
      }
    }
    return out;
  }

  /** 不透明ピクセル数を返す（テスト検証用） */
  opaqueCount(): number {
    let n = 0;
    for (let i = 3; i < this.data.length; i += 4) if (this.data[i]! > 0) n++;
    return n;
  }

  toCanvas(): { canvas: HTMLCanvasElement; white: HTMLCanvasElement } {
    const c = document.createElement('canvas');
    c.width = this.w; c.height = this.h;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(this.w, this.h);
    img.data.set(this.data);
    ctx.putImageData(img, 0, 0);

    const wc = document.createElement('canvas');
    wc.width = this.w; wc.height = this.h;
    const wctx = wc.getContext('2d')!;
    const wimg = wctx.createImageData(this.w, this.h);
    for (let i = 0; i < this.data.length; i += 4) {
      if (this.data[i + 3]! > 0) {
        wimg.data[i] = 255; wimg.data[i + 1] = 255; wimg.data[i + 2] = 255; wimg.data[i + 3] = 255;
      }
    }
    wctx.putImageData(wimg, 0, 0);
    return { canvas: c, white: wc };
  }
}

function scanPolygon(w: number, h: number, pts: readonly Pt[], plot: (x: number, y: number) => void) {
  if (pts.length < 3) return;
  let minY = h; let maxY = 0;
  for (const [, y] of pts) { if (y < minY) minY = y; if (y > maxY) maxY = y; }
  const y0 = Math.max(0, Math.floor(minY));
  const y1 = Math.min(h - 1, Math.ceil(maxY));
  const xs: number[] = [];
  for (let y = y0; y <= y1; y++) {
    xs.length = 0;
    const sy = y + 0.5;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i]!; const [xj, yj] = pts[j]!;
      if ((yi <= sy && yj > sy) || (yj <= sy && yi > sy)) {
        xs.push(xi + ((sy - yi) / (yj - yi)) * (xj - xi));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const xa = Math.max(0, Math.ceil(xs[k]! - 0.5));
      const xb = Math.min(w - 1, Math.floor(xs[k + 1]! - 0.5));
      for (let x = xa; x <= xb; x++) plot(x, y);
    }
  }
}

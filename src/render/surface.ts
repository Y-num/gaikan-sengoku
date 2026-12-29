/** 低解像度バッファ(論理180px幅)に描いて最近傍拡大し、文字だけ高解像度で重ねるための下地 */
export const LW = 180;

export class Surface {
  readonly buf: HTMLCanvasElement;
  readonly p: CanvasRenderingContext2D;
  readonly out: CanvasRenderingContext2D;
  scale = 1;
  constructor(readonly canvas: HTMLCanvasElement, readonly lh: number, readonly lw = LW) {
    this.buf = document.createElement('canvas');
    this.buf.width = lw; this.buf.height = lh;
    this.p = this.buf.getContext('2d')!;
    this.p.imageSmoothingEnabled = false;
    this.out = canvas.getContext('2d')!;
  }
  fit() {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(this.canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round((this.canvas.clientWidth * this.lh) / this.lw * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    this.scale = w / this.lw;
  }
  present(ox = 0, oy = 0) {
    this.out.imageSmoothingEnabled = false;
    this.out.drawImage(this.buf, Math.round(ox * this.scale), Math.round(oy * this.scale), this.canvas.width, this.canvas.height);
  }
  text(t: string, x: number, y: number, size: number, color: string, opt: { align?: CanvasTextAlign; stroke?: string; bold?: boolean; alpha?: number } = {}) {
    const c = this.out; const s = this.scale;
    c.save();
    c.globalAlpha = opt.alpha ?? 1;
    c.font = `${opt.bold ? '700 ' : ''}${size * s}px "DotGothic16","Hiragino Kaku Gothic ProN","Noto Sans JP","Yu Gothic",sans-serif`;
    c.textAlign = opt.align ?? 'center'; c.textBaseline = 'middle';
    c.lineJoin = 'round'; c.lineWidth = Math.max(2, size * s * 0.28); c.strokeStyle = opt.stroke ?? '#120e18';
    c.strokeText(t, x * s, y * s); c.fillStyle = color; c.fillText(t, x * s, y * s);
    c.restore();
  }
}
export const noise = (x: number, y: number, seed = 0) => {
  let h = Math.imul(x + 374761, 668265263) ^ Math.imul(y + 1274126, 2246822519) ^ Math.imul(seed + 1, 3266489917);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

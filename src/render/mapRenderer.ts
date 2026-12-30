import { BASES } from '../data/bases';
import { MAP_TILES, TILE_COLORS, TILE_DECOR } from '../data/sprites';
import type { GameState } from '../core/types';
import { PLAYER, enemiesAt, factionInfo } from '../core/state';
import { attackable, odds, type Odds } from '../core/guide';
import { forceRatio } from '../core/battle';
import { getPortrait, getSprite } from './sprite';
import { LW, Surface, noise } from './surface';

export const MAP_H = 120;
const DECOR_PAL: Record<string, string> = { T: '#1d3a2f', t: '#3b6a52', k: '#2b2220', W: '#b9b4c2', M: '#7a7587', K: '#5a5566', '~': '#4a6d99', i: '#6d8a62', w: '#8f8a99' };

/** 地形は一度だけ焼き込み、毎フレームは拠点・炎・選択枠だけ描く */
export class MapRenderer {
  private s: Surface;
  private terrain: HTMLCanvasElement;
  private raf = 0;
  private state: GameState | null = null;
  private selected: string | null = null;
  private tintKey = '';
  private tint: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement) {
    this.s = new Surface(canvas, MAP_H);
    this.terrain = this.bake();
    this.tint = document.createElement('canvas');
    this.tint.width = LW; this.tint.height = MAP_H;
    const loop = (t: number) => { this.draw(t); this.raf = requestAnimationFrame(loop); };
    this.raf = requestAnimationFrame(loop);
  }
  destroy() { cancelAnimationFrame(this.raf); }
  private odds: Record<string, Odds> = {};
  update(state: GameState, selected: string | null) {
    if (state !== this.state) this.odds = Object.fromEntries(attackable(state).map((id) => [id, odds(forceRatio(state, id))]));
    this.state = state; this.selected = selected;
  }

  private bake() {
    const c = document.createElement('canvas'); c.width = LW; c.height = MAP_H;
    const g = c.getContext('2d')!;
    const at = (x: number, y: number) => MAP_TILES[Math.max(0, Math.min(9, y))]![Math.max(0, Math.min(14, x))]!;
    for (let y = 0; y < MAP_H; y++) for (let x = 0; x < LW; x++) {
      // タイル境界をノイズで崩して自然な海岸線・森の縁にする
      const jx = Math.round((noise(x >> 1, y >> 1, 1) - 0.5) * 7); const jy = Math.round((noise(x >> 1, y >> 1, 2) - 0.5) * 7);
      const ch = at(Math.floor((x + jx) / 12), Math.floor((y + jy) / 12));
      const pal = TILE_COLORS[ch]!; const n = noise(x, y, 3);
      g.fillStyle = n > 0.86 ? pal[1] : n < 0.12 ? pal[2] : pal[0];
      g.fillRect(x, y, 1, 1);
    }
    for (let ty = 0; ty < 10; ty++) for (let tx = 0; tx < 15; tx++) {
      const d = TILE_DECOR[at(tx, ty)];
      if (!d || noise(tx, ty, 9) < 0.22) continue;
      const ox = tx * 12 + Math.round(noise(tx, ty, 4) * 4 - 2); const oy = ty * 12 + 2;
      if (BASES.some((b) => Math.abs(b.x - ox - 6) < 15 && Math.abs(b.y - oy - 4) < 11)) continue;
      d.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') { g.fillStyle = DECOR_PAL[ch] ?? '#fff'; g.fillRect(ox + x, oy + y, 1, 1); } }));
    }
    // 街道
    for (const b of BASES) for (const l of b.links) {
      if (l < b.id) continue;
      const e = BASES.find((x) => x.id === l)!;
      const steps = Math.hypot(e.x - b.x, e.y - b.y);
      for (let i = 0; i < steps; i++) {
        if (i % 5 > 2) continue;
        const k = i / steps; const bend = Math.sin(k * Math.PI) * 4;
        g.fillStyle = '#a08c6a'; g.fillRect(Math.round(b.x + (e.x - b.x) * k + bend), Math.round(b.y + 3 + (e.y - b.y) * k), 2, 1);
        g.fillStyle = '#2b2430'; g.fillRect(Math.round(b.x + (e.x - b.x) * k + bend), Math.round(b.y + 4 + (e.y - b.y) * k), 2, 1);
      }
    }
    return c;
  }

  /** 勢力圏を薄い色面と濃い国境線で塗る。支配権や旗色が変わった時だけ再計算 */
  private updateTint(s: GameState) {
    const key = BASES.map((b) => { const o = s.bases[b.id]!.owner; return `${o}:${factionInfo(s, o).color}`; }).join('|');
    if (key === this.tintKey) return;
    this.tintKey = key;
    const g = this.tint.getContext('2d')!;
    g.clearRect(0, 0, LW, MAP_H);
    const owner = (x: number, y: number) => {
      let best = BASES[0]!; let bd = 1e9;
      for (const b of BASES) { const d = Math.hypot(b.x - x, (b.y - y) * 1.15) + noise(x >> 2, y >> 2, 5) * 6; if (d < bd) { bd = d; best = b; } }
      return bd < 44 ? s.bases[best.id]!.owner : null;
    };
    const map: (string | null)[][] = Array.from({ length: MAP_H }, (_, y) => Array.from({ length: LW }, (_, x) => owner(x, y)));
    for (let y = 0; y < MAP_H; y++) for (let x = 0; x < LW; x++) {
      const o = map[y]![x]; if (!o) continue;
      const edge = map[y]![x + 1] !== o || map[y + 1]?.[x] !== o;
      g.globalAlpha = edge ? 0.88 : 0.25; g.fillStyle = factionInfo(s, o).color; g.fillRect(x, y, 1, 1);
    }
  }

  private draw(t: number) {
    const s = this.state; const p = this.s.p;
    if (!s || !this.s.canvas.clientWidth) return;
    this.s.fit();
    this.updateTint(s);
    p.drawImage(this.terrain, 0, 0);
    p.drawImage(this.tint, 0, 0);
    for (const b of BASES) {
      const st = s.bases[b.id]!; const f = factionInfo(s, st.owner);
      const sp = getSprite(`icon:${b.icon}:${st.owner}`);
      const x = b.x - 9; const y = b.y - 8;
      p.fillStyle = 'rgba(10,8,16,.55)'; p.fillRect(x + 1, y + 12, 16, 2);
      p.drawImage(sp.canvas, x, y);
      // 戦国風のぼり旗
      const wave = Math.floor(t / 240 + b.x) % 2;
      const fx = x + 16; const fy = y - 3;
      p.fillStyle = '#140d1c'; p.fillRect(fx, fy, 1, 13); p.fillRect(fx, fy, 5, 1);
      p.fillStyle = f.color; p.fillRect(fx + 1, fy + 1 + wave, 4, 8);
      p.fillStyle = '#f8cc54'; p.fillRect(fx + 2, fy + 3 + wave, 2, 2);
      p.fillStyle = f.dark; p.fillRect(fx + 3, fy + 6 + wave, 2, 3);
      const tag = (n: string) => st.tags.some((x2) => x2.name === n);
      if (tag('炎上')) this.particles(p, b.x, b.y, t, ['#ffe07a', '#f58a2c', '#d8374a'], 9);
      if (tag('毒汚染') || tag('疫病')) this.particles(p, b.x, b.y, t, ['#a6e05a', '#6b9c3a', '#8a4fbf'], 7);
      if (tag('暴動')) this.particles(p, b.x, b.y, t, ['#f4f0e6', '#d8374a'], 5);
      if (tag('要塞化')) { p.strokeStyle = '#e9b44c'; p.strokeRect(x - 0.5, y - 0.5, 19, 15); }
      if (b.id === this.selected) {
        const o = Math.floor(t / 300) % 2; p.fillStyle = '#ffe07a';
        const L = x - 2 - o; const R = x + 20 + o; const T = y - 4 - o; const B = y + 14 + o;
        for (const [cx, cy, dx, dy] of [[L, T, 1, 1], [R, T, -1, 1], [L, B, 1, -1], [R, B, -1, -1]] as const) for (let i = 0; i < 4; i++) { p.fillRect(cx + dx * i, cy, 1, 1); p.fillRect(cx, cy + dy * i, 1, 1); }
      }
      if (s.pendingAttack?.baseId === b.id && Math.floor(t / 250) % 2) { p.fillStyle = '#d8374a'; p.fillRect(b.x - 1, y - 10, 3, 5); p.fillRect(b.x - 1, y - 4, 3, 2); }
    }
    // 降る灰
    for (let i = 0; i < 26; i++) {
      const x = (noise(i, 1) * LW + Math.sin(t / 1400 + i) * 6 + LW) % LW; const y = (noise(i, 2) * MAP_H + t * (0.004 + noise(i, 3) * 0.006)) % MAP_H;
      p.fillStyle = i % 3 ? 'rgba(214,208,222,.35)' : 'rgba(214,208,222,.6)'; p.fillRect(Math.floor(x), Math.floor(y), 1, 1);
    }
    if (s.coalition > 0) { p.fillStyle = `rgba(160,20,40,${0.1 + Math.sin(t / 500) * 0.05})`; p.fillRect(0, 0, LW, MAP_H); }
    this.s.present();
    for (const b of BASES) {
      const st = s.bases[b.id]!;
      this.s.text(b.name, b.x, b.y + 10, 6.2, b.id === this.selected ? '#ffe07a' : '#f4f0e6', { bold: true });
      const mine = st.owner === PLAYER;
      this.s.text(`兵${st.garrison}`, b.x, b.y + 16.5, 5.4, mine ? '#a9d4ff' : '#e6dfec', { bold: true });
      this.face(s, b.id, b.x - 20, b.y - 9);
      const o = this.odds[b.id];
      if (o) this.pill(`${o.mark}${o.label}`, b.x + 1, b.y - 13.5, o.tone);
    }
  }

  /** その拠点を守る将の顔。自分の拠点は主人公、将がいなければ描かない */
  private face(s: GameState, id: string, x: number, y: number) {
    const mine = s.bases[id]!.owner === PLAYER; const here = mine ? [] : enemiesAt(s, id);
    const who = mine ? (id === (s.factions[PLAYER]?.capital ?? 'fort') ? 'noa' : null) : (here.find((c) => c.lord) ?? here[0])?.sprite;
    if (!who) return;
    const o = this.s.out; const k = this.s.scale; const f = factionInfo(s, s.bases[id]!.owner); const w = 13;
    o.fillStyle = '#120e18'; o.fillRect((x - 1.4) * k, (y - 1.4) * k, (w + 2.8) * k, (w + 2.8) * k);
    o.fillStyle = f.color; o.fillRect((x - 0.8) * k, (y - 0.8) * k, (w + 1.6) * k, (w + 1.6) * k);
    o.imageSmoothingEnabled = true; o.drawImage(getPortrait(who).canvas, 6, 8, 52, 52, x * k, y * k, w * k, w * k); o.imageSmoothingEnabled = false;
  }
  private pill(text: string, x: number, y: number, tone: Odds['tone']) {
    const o = this.s.out; const k = this.s.scale; const w = [...text].length * 5.4 + 4;
    o.fillStyle = '#120e18'; o.fillRect((x - w / 2 - 0.7) * k, (y - 4.2) * k, (w + 1.4) * k, 8.4 * k);
    o.fillStyle = tone === 'good' ? '#2f8a5c' : tone === 'warn' ? '#a8752a' : '#93293c'; o.fillRect((x - w / 2) * k, (y - 3.5) * k, w * k, 7 * k);
    this.s.text(text, x, y + 0.2, 5.2, '#ffffff', { bold: true, stroke: 'rgba(0,0,0,.35)' });
  }

  private particles(p: CanvasRenderingContext2D, x: number, y: number, t: number, colors: string[], n: number) {
    for (let i = 0; i < n; i++) {
      const life = (t / 900 + noise(i, x)) % 1;
      const px = x - 7 + noise(i, 7, x) * 14 + Math.sin(life * 6 + i) * 1.5;
      p.globalAlpha = 1 - life; p.fillStyle = colors[Math.min(colors.length - 1, Math.floor(life * colors.length))]!;
      const sz = life < 0.4 ? 2 : 1; p.fillRect(Math.round(px), Math.round(y + 2 - life * 13), sz, sz);
    }
    p.globalAlpha = 1;
  }
}

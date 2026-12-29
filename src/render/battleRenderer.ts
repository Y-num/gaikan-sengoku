import { BASE, type Terrain } from '../data/bases';
import type { BattleEvent, BattleState, BattleUnit, FxKind, Side, StatusKey } from '../core/types';
import { getSprite } from './sprite';
import { LW, Surface, noise } from './surface';
import { sfx } from '../audio/sfx';

export const BATTLE_H = 136;

interface View {
  uid: string; name: string; sprite: string; side: Side; slot: number; lord: boolean; general: boolean;
  x: number; y: number; hx: number; hy: number; troops: number; max: number; shown: number;
  flash: number; shake: number; alpha: number; gone: boolean; status: Set<StatusKey>; phase: number;
}
interface Particle { x: number; y: number; vx: number; vy: number; g: number; life: number; max: number; color: string; size: number }
interface Popup { x: number; y: number; text: string; color: string; size: number; born: number; life: number }
interface Streak { kind: 'slash' | 'line' | 'claw' | 'ring'; x: number; y: number; x2: number; y2: number; color: string; born: number; life: number }

/** 味方は左、敵は右。前衛が中央寄り、後衛が外側に並ぶ */
export function slotPos(side: Side, slot: number): { x: number; y: number } {
  const row = slot % 3; const front = slot < 3;
  const x = front ? 68 : 34; const y = 57 + row * 34 + (front ? 0 : -4);
  const lean = (row - 1) * 4;
  return { x: side === 'ally' ? x - lean : LW - x + lean, y };
}

const FX_COLORS: Record<FxKind, string[]> = {
  slash: ['#ffffff', '#cfe0f0'], pierce: ['#ffffff', '#ffe07a'], arrow: ['#f4f0e6', '#8b5e3c'], fire: ['#ffe07a', '#f58a2c', '#d8374a'], ice: ['#d6f4ff', '#6fc3e8'],
  dark: ['#d9a8ff', '#8a4fbf', '#3b2060'], holy: ['#ffffff', '#ffe9a0', '#f2c14e'], poison: ['#c6f06a', '#7db33c', '#8a4fbf'], claw: ['#ffffff', '#ff8a7a'],
  shot: ['#ffe07a', '#f4f0e6', '#777788'], heal: ['#d8ffd0', '#7ee08a', '#39a86b'], smoke: ['#d6d0de', '#97909f', '#5f586a'], charm: ['#ffd0e6', '#ff7ab8', '#d8374a'],
};
export const STATUS_ICON: Record<StatusKey, { ch: string; color: string; label: string }> = {
  poison: { ch: '毒', color: '#b4ec5a', label: '毒' }, burn: { ch: '炎', color: '#ff9a3c', label: '炎上' }, confuse: { ch: '乱', color: '#ff8fd0', label: '混乱' }, stun: { ch: '止', color: '#ffe07a', label: '行動不能' },
  taunt: { ch: '挑', color: '#ffb070', label: '挑発' }, guard: { ch: '守', color: '#9fd0ff', label: '防御' }, atkUp: { ch: '攻↑', color: '#ff8a7a', label: '攻撃上昇' }, defUp: { ch: '防↑', color: '#8ac6ff', label: '防御上昇' },
  atkDown: { ch: '攻↓', color: '#a8a0b4', label: '攻撃低下' }, defDown: { ch: '防↓', color: '#a8a0b4', label: '防御低下' },
};

export class BattleRenderer {
  private s: Surface;
  private views = new Map<string, View>();
  private parts: Particle[] = [];
  private pops: Popup[] = [];
  private streaks: Streak[] = [];
  private banner: { text: string; tone: string; born: number; life: number } | null = null;
  private veil: { color: string; born: number; life: number } | null = null;
  private quake = 0;
  private bg: HTMLCanvasElement | null = null;
  private raf = 0;
  private last = 0;
  private alive = true;
  private active: string | null = null;
  private targets = new Set<string>();
  speed = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.s = new Surface(canvas, BATTLE_H);
    const loop = (t: number) => { this.draw(t); this.raf = requestAnimationFrame(loop); };
    this.raf = requestAnimationFrame(loop);
  }
  destroy() { this.alive = false; cancelAnimationFrame(this.raf); }

  sync(b: BattleState) {
    if (!this.bg) this.bg = bakeBackground(BASE[b.baseId]!.terrain);
    const seen = new Set<string>();
    for (const u of b.units) {
      if (u.out) continue;
      seen.add(u.uid);
      const v = this.views.get(u.uid);
      if (!v) this.addView(u);
      else {
        const home = slotPos(u.side, u.slot);
        Object.assign(v, { side: u.side, slot: u.slot, hx: home.x, hy: home.y, troops: u.troops, max: u.maxTroops, gone: false, status: new Set(Object.keys(u.status) as StatusKey[]) });
      }
    }
    for (const [id, v] of this.views) if (!seen.has(id)) v.gone = true;
  }
  highlight(active: string | null, targets: string[]) { this.active = active; this.targets = new Set(targets); }

  private addView(u: BattleUnit, fromSide = false) {
    const h = slotPos(u.side, u.slot);
    this.views.set(u.uid, {
      uid: u.uid, name: u.name, sprite: u.sprite, side: u.side, slot: u.slot, lord: u.lord, general: !!u.charId, x: fromSide ? (u.side === 'ally' ? -20 : LW + 20) : h.x, y: h.y, hx: h.x, hy: h.y,
      troops: u.troops, max: u.maxTroops, shown: u.troops, flash: 0, shake: 0, alpha: 1, gone: false, status: new Set(Object.keys(u.status) as StatusKey[]), phase: noise(u.slot, u.side === 'ally' ? 1 : 2) * 6,
    });
  }

  /** 描画が止まる背景タブでも進行できるよう、待ちは setTimeout で行う */
  private wait(ms: number) { return new Promise<void>((r) => setTimeout(r, this.alive ? ms / this.speed : 0)); }

  async play(events: BattleEvent[], onLog: (t: string) => void) {
    for (let i = 0; i < events.length; i++) {
      if (!this.alive) return;
      const e = events[i]!;
      switch (e.t) {
        case 'banner':
          this.banner = { text: e.text, tone: e.tone, born: performance.now(), life: 1050 / this.speed };
          onLog(`【${e.text}】`);
          sfx(e.tone === 'bad' ? 'fail' : e.tone === 'good' ? 'scheme' : 'gong');
          await this.wait(e.tone === 'info' ? 900 : 650);
          break;
        case 'log': onLog(e.text); await this.wait(420); break;
        case 'scene': await this.scene(e.fx); break;
        case 'act': {
          const v = this.views.get(e.uid); if (!v) break;
          this.returning = false;
          const names = e.targets.map((t) => this.views.get(t)?.name).filter(Boolean);
          onLog(`${v.name}の${e.name}！${names.length === 1 && e.targets[0] !== e.uid ? ` → ${names[0]}` : ''}`);
          if (e.name !== '攻撃') this.pops.push({ x: v.hx, y: v.hy - 32, text: e.name, color: '#ffe07a', size: 7, born: performance.now(), life: 800 / this.speed });
          const t = this.views.get(e.targets[0] ?? '');
          if (e.style === 'melee' && t) { v.x = t.x + (v.side === 'ally' ? -20 : 20); v.y = t.y + 1; await this.wait(150); }
          else {
            v.x = v.hx + (v.side === 'ally' ? 7 : -7);
            if (e.style === 'ranged' && t) { sfx('shoot'); for (const id of e.targets.slice(0, 6)) { const d = this.views.get(id); if (d) this.streaks.push({ kind: 'line', x: v.hx, y: v.hy - 9, x2: d.x, y2: d.y - 9, color: '#f4f0e6', born: performance.now(), life: 170 / this.speed }); } }
            if (e.style === 'magic') { sfx('magic'); this.burst(v.hx, v.hy - 8, FX_COLORS.dark, 14, 0.7); }
            if (e.style === 'self') { sfx('buff'); this.burst(v.hx, v.hy - 8, FX_COLORS.holy, 14, 0.9); }
            await this.wait(230);
          }
          break;
        }
        case 'hit': {
          const v = this.views.get(e.uid); if (!v) break;
          this.hitFx(v, e.fx, !!e.crit);
          v.troops = e.troops; v.flash = 1; v.shake = e.crit ? 5 : 3;
          this.pops.push({ x: v.x + (noise(i, e.dmg) - 0.5) * 8, y: v.y - 20, text: `${e.dmg}`, color: e.crit ? '#ffe07a' : v.side === 'ally' ? '#ff9a8a' : '#ffffff', size: e.crit ? 13 : 9.5, born: performance.now(), life: 850 / this.speed });
          if (e.crit) this.quake = 4;
          sfx(e.crit ? 'crit' : e.fx === 'fire' ? 'fire' : e.fx === 'poison' ? 'poison' : 'hit');
          await this.wait(events[i + 1]?.t === 'hit' ? 90 : 260);
          if (events[i + 1]?.t !== 'hit') this.sendHome();
          break;
        }
        case 'heal': {
          const v = this.views.get(e.uid); if (!v) break;
          v.troops = e.troops; this.burst(v.x, v.y - 8, FX_COLORS.heal, 16, 0.8, -0.03); sfx('heal');
          this.pops.push({ x: v.x, y: v.y - 20, text: `+${e.amount}`, color: '#9cf0a0', size: 9, born: performance.now(), life: 850 / this.speed });
          await this.wait(150); this.sendHome(); break;
        }
        case 'status': {
          const v = this.views.get(e.uid); if (!v) break;
          if (e.on) { v.status.add(e.status); this.pops.push({ x: v.x, y: v.y - 27, text: STATUS_ICON[e.status].label, color: STATUS_ICON[e.status].color, size: 6.5, born: performance.now(), life: 750 / this.speed }); await this.wait(60); }
          else v.status.delete(e.status);
          break;
        }
        case 'down': {
          const v = this.views.get(e.uid); if (!v) break;
          v.gone = true; v.troops = e.how === 'retreat' ? 0 : v.troops;
          this.burst(v.x, v.y - 6, FX_COLORS.smoke, 20, 1);
          onLog(e.how === 'surrender' ? `${v.name}は武器を捨てた！` : e.how === 'fled' ? `${v.name}は戦線を離れた` : `${v.name}、撤退！`);
          this.pops.push({ x: v.x, y: v.y - 14, text: e.how === 'surrender' ? '投降' : e.how === 'fled' ? '離脱' : '撤退', color: '#ffe07a', size: 8, born: performance.now(), life: 900 / this.speed });
          sfx('down'); await this.wait(330); break;
        }
        case 'turncoat': {
          const v = this.views.get(e.uid); if (!v) break;
          const h = slotPos('ally', e.slot);
          onLog(`${v.name}が寝返った！`);
          this.burst(v.x, v.y - 8, FX_COLORS.charm, 26, 1.2); sfx('capture');
          Object.assign(v, { side: 'ally', slot: e.slot, hx: h.x, hy: h.y, status: new Set() });
          await this.wait(800); break;
        }
        case 'spawn': this.addView(e.unit, true); onLog(`${e.unit.name}が駆けつけた！`); sfx('buff'); await this.wait(500); break;
      }
    }
    this.sendHome();
    await this.wait(110);
  }
  private returning = true;
  private sendHome() { this.returning = true; }

  private async scene(fx: 'poison' | 'fire' | 'ambush' | 'gate' | 'chaos' | 'dark') {
    const foes = [...this.views.values()].filter((v) => v.side === 'enemy' && !v.gone);
    const color = { poison: '#6b9c3a', fire: '#d85a1c', ambush: '#1a1430', gate: '#c9c2b4', chaos: '#8a4fbf', dark: '#2a1040' }[fx];
    this.veil = { color, born: performance.now(), life: 900 / this.speed };
    const pal = fx === 'poison' ? FX_COLORS.poison : fx === 'fire' ? FX_COLORS.fire : fx === 'gate' ? FX_COLORS.smoke : fx === 'chaos' ? FX_COLORS.charm : FX_COLORS.dark;
    sfx(fx === 'fire' ? 'fire' : fx === 'poison' ? 'poison' : fx === 'gate' ? 'crit' : 'scheme');
    if (fx === 'gate') this.quake = 7;
    if (fx === 'ambush') for (let i = 0; i < 7; i++) this.streaks.push({ kind: 'line', x: 10 + i * 12, y: 46 + (i % 4) * 18, x2: LW - 10 - i * 5, y2: 50 + (i % 3) * 22, color: '#cfe0f0', born: performance.now() + i * 40, life: 260 });
    for (let k = 0; k < 4; k++) {
      for (const v of foes) this.burst(v.hx + (noise(k, v.slot) - 0.5) * 20, v.hy - 4, pal, 7, fx === 'fire' ? 0.8 : 0.5, fx === 'gate' ? 0.05 : -0.025);
      await this.wait(110);
    }
  }

  private burst(x: number, y: number, colors: string[], n: number, power = 1, g = 0.02) {
    if (this.parts.length > 420) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2; const v = (0.2 + Math.random() * 0.9) * power;
      const max = 18 + Math.random() * 26;
      this.parts.push({ x: x + (Math.random() - 0.5) * 8, y: y + (Math.random() - 0.5) * 10, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.15, g, life: max, max, color: colors[i % colors.length]!, size: Math.random() < 0.35 ? 2 : 1 });
    }
  }
  private hitFx(v: View, fx: FxKind, crit: boolean) {
    const now = performance.now(); const y = v.y - 9;
    const c = FX_COLORS[fx];
    if (fx === 'slash') this.streaks.push({ kind: 'slash', x: v.x - 11, y: y - 9, x2: v.x + 11, y2: y + 9, color: c[0]!, born: now, life: 200 });
    if (fx === 'claw') this.streaks.push({ kind: 'claw', x: v.x, y, x2: 0, y2: 0, color: c[1]!, born: now, life: 230 });
    if (fx === 'pierce') this.streaks.push({ kind: 'line', x: v.x - 16, y, x2: v.x + 16, y2: y, color: c[1]!, born: now, life: 180 });
    if (fx === 'holy' || fx === 'dark' || fx === 'charm') this.streaks.push({ kind: 'ring', x: v.x, y, x2: 0, y2: 0, color: c[1]!, born: now, life: 300 });
    this.burst(v.x, y, c, crit ? 24 : 11, crit ? 1.6 : 1, fx === 'fire' || fx === 'poison' || fx === 'smoke' ? -0.03 : 0.05);
  }

  private draw(t: number) {
    if (!this.s.canvas.clientWidth) return;
    this.s.fit();
    const dt = Math.min(3, (t - this.last) / 16.7 || 1); this.last = t;
    const p = this.s.p; const now = performance.now();
    p.clearRect(0, 0, LW, BATTLE_H);
    if (this.bg) p.drawImage(this.bg, 0, 0);
    const list = [...this.views.values()].sort((a, b) => a.y - b.y);
    for (const v of list) {
      if (this.returning) { v.x += (v.hx - v.x) * Math.min(1, 0.18 * dt * this.speed); v.y += (v.hy - v.y) * Math.min(1, 0.18 * dt * this.speed); }
      v.shown += (v.troops - v.shown) * Math.min(1, 0.16 * dt);
      v.flash = Math.max(0, v.flash - 0.1 * dt); v.shake = Math.max(0, v.shake - 0.3 * dt);
      v.alpha = v.gone ? Math.max(0, v.alpha - 0.05 * dt) : Math.min(1, v.alpha + 0.1 * dt);
      if (v.alpha <= 0) continue;
      const sp = getSprite(v.sprite);
      const bob = v.gone ? 0 : Math.round(Math.sin(t / 260 + v.phase) * 0.9);
      const sx = Math.round(v.x - sp.w / 2 + (v.shake ? Math.sin(t / 18) * v.shake * 0.6 : 0)); const sy = Math.round(v.y - sp.h + 3 + bob);
      p.globalAlpha = v.alpha * 0.45; p.fillStyle = '#08060c'; p.fillRect(Math.round(v.x - 8), Math.round(v.y + 1), 16, 2); p.fillRect(Math.round(v.x - 6), Math.round(v.y), 12, 4);
      p.globalAlpha = v.alpha;
      if (v.uid === this.active || this.targets.has(v.uid)) {
        p.fillStyle = v.uid === this.active ? '#9fd0ff' : '#ff8a7a';
        const w = 9 + (Math.floor(t / 200) % 2); p.fillRect(Math.round(v.x - w), Math.round(v.y + 4), w * 2, 1); p.fillRect(Math.round(v.x - w), Math.round(v.y + 1), 1, 3); p.fillRect(Math.round(v.x + w - 1), Math.round(v.y + 1), 1, 3);
      }
      const img = v.flash > 0.45 ? sp.white : sp.canvas;
      // 武器は右手側に描かれているので、敵は左右反転して向かい合わせる
      if (v.side === 'enemy') { p.save(); p.translate(sx + sp.w, sy); p.scale(-1, 1); p.drawImage(img, 0, 0); p.restore(); } else p.drawImage(img, sx, sy);
      if (v.status.has('poison') && Math.random() < 0.08) this.parts.push({ x: v.x + (Math.random() - 0.5) * 12, y: v.y - 6, vx: 0, vy: -0.25, g: 0, life: 24, max: 24, color: '#a6e05a', size: 1 });
      if (v.status.has('burn') && Math.random() < 0.2) this.parts.push({ x: v.x + (Math.random() - 0.5) * 12, y: v.y - 4, vx: 0, vy: -0.45, g: 0, life: 20, max: 20, color: Math.random() < 0.5 ? '#f58a2c' : '#ffe07a', size: 1 });
      p.globalAlpha = 1;
    }
    this.parts = this.parts.filter((q) => (q.life -= dt) > 0);
    for (const q of this.parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += q.g * dt; p.globalAlpha = Math.min(1, q.life / q.max * 1.6); p.fillStyle = q.color; p.fillRect(Math.round(q.x), Math.round(q.y), q.size, q.size); }
    p.globalAlpha = 1;
    this.drawStreaks(p, now);
    if (this.veil) { const k = (now - this.veil.born) / this.veil.life; if (k >= 1) this.veil = null; else { p.globalAlpha = 0.45 * Math.sin(k * Math.PI); p.fillStyle = this.veil.color; p.fillRect(0, 0, LW, BATTLE_H); p.globalAlpha = 1; } }
    this.quake = Math.max(0, this.quake - 0.3 * dt);
    this.s.out.fillStyle = '#0c0a12'; this.s.out.fillRect(0, 0, this.s.canvas.width, this.s.canvas.height);
    this.s.present(Math.sin(t / 15) * this.quake * 0.5, Math.cos(t / 19) * this.quake * 0.4);
    this.overlay(list, now);
  }

  private drawStreaks(p: CanvasRenderingContext2D, now: number) {
    this.streaks = this.streaks.filter((s) => now - s.born < s.life);
    for (const s of this.streaks) {
      const k = (now - s.born) / s.life; if (k < 0) continue;
      p.fillStyle = s.color;
      if (s.kind === 'slash') for (let i = 0; i < 22; i++) { const u = i / 22; if (u > k * 1.8 || u < k * 1.8 - 0.9) continue; const w = 1 + Math.round(Math.sin(u * Math.PI) * 2); p.fillRect(Math.round(s.x + (s.x2 - s.x) * u + Math.sin(u * Math.PI) * 5), Math.round(s.y + (s.y2 - s.y) * u), w, w); }
      else if (s.kind === 'line') { for (let i = 0; i < 9; i++) { const u = Math.min(1, k * 1.2) - i * 0.018; if (u < 0) continue; p.fillRect(Math.round(s.x + (s.x2 - s.x) * u), Math.round(s.y + (s.y2 - s.y) * u - Math.sin(u * Math.PI) * 6), 2, 1); } }
      else if (s.kind === 'claw') for (let c = -1; c <= 1; c++) for (let i = 0; i < 14; i++) { if (i / 14 > k * 2) break; p.fillRect(Math.round(s.x + c * 5 + 5 - i * 0.7), Math.round(s.y - 9 + i * 1.3), 2, 1); }
      else { const r = 4 + k * 14; for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; p.globalAlpha = 1 - k; p.fillRect(Math.round(s.x + Math.cos(a) * r), Math.round(s.y + Math.sin(a) * r * 0.7), 1, 1); } p.globalAlpha = 1; }
    }
  }

  private overlay(list: View[], now: number) {
    const o = this.s.out; const k = this.s.scale;
    for (const v of list) {
      if (v.alpha < 0.3 || v.gone) continue;
      const w = 27; const x = v.hx - w / 2; const y = v.hy + 3.8; const r = Math.max(0, v.shown / v.max);
      o.fillStyle = '#120e18'; o.fillRect((x - 0.7) * k, (y - 0.7) * k, (w + 1.4) * k, 3.6 * k);
      o.fillStyle = r > 0.5 ? (v.side === 'ally' ? '#5fc79a' : '#e0785a') : r > 0.22 ? '#e9b44c' : '#d8374a'; o.fillRect(x * k, y * k, w * r * k, 2.2 * k);
      this.s.text(`${Math.round(v.shown)}`, v.hx, y + 1.2, 5.6, '#ffffff', { bold: true });
      if (v.general) this.s.text(`${v.lord ? '★' : ''}${v.name}`, v.hx, v.hy - 23.6, 5.2, v.side === 'ally' ? '#bfe0ff' : '#ffc9b8', { bold: true });
      let i = 0; for (const st of v.status) { if (i >= 3) break; const ic = STATUS_ICON[st]; this.s.text(ic.ch, v.hx + (v.side === 'ally' ? -14 : 14), v.hy - 16 + i * 6.5, 5.4, ic.color, { bold: true }); i++; }
    }
    this.pops = this.pops.filter((q) => now - q.born < q.life);
    for (const q of this.pops) { const u = (now - q.born) / q.life; this.s.text(q.text, Math.max(14, Math.min(LW - 14, q.x)), Math.max(6, q.y - Math.sin(Math.min(1, u * 1.6) * Math.PI / 2) * 10), q.size, q.color, { bold: true, alpha: u > 0.7 ? (1 - u) / 0.3 : 1 }); }
    if (this.banner) {
      const u = (now - this.banner.born) / this.banner.life;
      if (u >= 1) this.banner = null;
      else {
        const a = Math.min(1, u * 8, (1 - u) * 5); const open = Math.min(1, u * 7);
        o.save(); o.globalAlpha = a * 0.88; o.fillStyle = this.banner.tone === 'good' ? '#1d3a5a' : this.banner.tone === 'bad' ? '#5a1626' : '#1a1526';
        o.fillRect(0, (24 - 9 * open) * k, LW * k, 18 * open * k); o.fillStyle = '#e9b44c'; o.fillRect(0, (24 - 9 * open) * k, LW * k, k * 0.7); o.fillRect(0, (24 + 9 * open) * k, LW * k, k * 0.7); o.restore();
        this.s.text(this.banner.text, LW / 2, 24, 10, '#fff6dc', { bold: true, alpha: a });
      }
    }
  }
}

/* ───── 背景 ───── */
const BG: Record<Terrain, { sky: string[]; far: string; mid: string; ground: [string, string, string]; shape: 'hills' | 'towers' | 'trees' | 'cliffs' | 'ships' | 'cave' }> = {
  plain: { sky: ['#2a2740', '#4a4060', '#8a6070', '#c98a70'], far: '#3a3450', mid: '#2c2a3c', ground: ['#4a5340', '#566049', '#3d4536'], shape: 'hills' },
  swamp: { sky: ['#1e2a34', '#2f414a', '#4f6464', '#7f908a'], far: '#33474c', mid: '#24343a', ground: ['#38463f', '#44544a', '#2c3833'], shape: 'trees' },
  port: { sky: ['#141430', '#2a2550', '#5a3560', '#c06a50'], far: '#2a2548', mid: '#1c1a34', ground: ['#5a4636', '#6a5442', '#48372b'], shape: 'ships' },
  cathedral: { sky: ['#3a1018', '#6a1c20', '#a83c28', '#f0863c'], far: '#5a1a22', mid: '#3c1018', ground: ['#6a5048', '#7c6056', '#54403a'], shape: 'towers' },
  forest: { sky: ['#0f2028', '#1a3a3a', '#2f5a4c', '#6a9468'], far: '#1c3c38', mid: '#122a28', ground: ['#2f4632', '#3a553c', '#253a29'], shape: 'trees' },
  mine: { sky: ['#0e0c14', '#1a1620', '#2a2430', '#3a3240'], far: '#262030', mid: '#18141e', ground: ['#443c44', '#524852', '#363037'], shape: 'cave' },
  castle: { sky: ['#120e24', '#241a40', '#42306a', '#7a5a9a'], far: '#241a3c', mid: '#181028', ground: ['#3c3848', '#494456', '#2f2b39'], shape: 'towers' },
  gorge: { sky: ['#2a1826', '#5a2a2c', '#9a4a36', '#e09058'], far: '#6a3228', mid: '#4a221e', ground: ['#7a4a38', '#8a5844', '#643b2d'], shape: 'cliffs' },
};

function bakeBackground(t: Terrain): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = LW; c.height = BATTLE_H;
  const g = c.getContext('2d')!; const d = BG[t]; const horizon = 42;
  const px = (x: number, y: number, w: number, h: number, col: string) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); };
  for (let y = 0; y < horizon; y++) for (let x = 0; x < LW; x++) {
    const v = y / horizon * (d.sky.length - 1); const i = Math.floor(v);
    // 4x4 のディザで階調を作る
    const th = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5][(y % 4) * 4 + (x % 4)]! / 16;
    px(x, y, 1, 1, d.sky[Math.min(d.sky.length - 1, i + (v - i > th ? 1 : 0))]!);
  }
  if (t !== 'mine') { const mx = 136; for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) if (x * x + y * y < 46) px(mx + x, 14 + y, 1, 1, (x + 2) ** 2 + (y + 1) ** 2 < 6 ? '#e8d8c0' : '#fff2d8'); }
  for (const [layer, col, base] of [[1, d.far, 0], [2, d.mid, 5]] as const) {
    for (let x = 0; x < LW; x++) {
      let h: number;
      const n = noise(Math.floor(x / 9), layer, 20); const n2 = noise(Math.floor(x / 3), layer, 21);
      switch (d.shape) {
        case 'hills': h = 9 + Math.sin(x / 17 + layer * 2) * 5 + Math.sin(x / 7) * 1.5; break;
        case 'trees': h = 10 + n * 9 + Math.abs(((x + layer * 4) % 9) - 4) * -1.5 + n2 * 2; break;
        case 'towers': h = n > 0.62 ? 20 + n * 9 - Math.abs((x % 9) - 4) * (n > 0.8 ? 2 : 0) : 8 + (x % 4 < 2 ? 2 : 0); break;
        case 'cliffs': h = (x < 50 || x > 130 ? 26 : 9) * (0.8 + n * 0.4) + n2 * 2; break;
        case 'ships': h = x % 60 > 26 && x % 60 < 30 ? 27 : x % 60 > 14 && x % 60 < 44 ? 6 + Math.max(0, 14 - Math.abs(x % 60 - 30)) : 4 + n * 7; break;
        default: h = 8 + n * 12 + n2 * 3;
      }
      px(x, horizon + base - h, 1, h + 4, col);
      if (d.shape === 'cave') px(x, 0, 1, 5 + noise(Math.floor(x / 5), layer, 30) * 14 - layer * 3, col);
      if ((d.shape === 'towers' || d.shape === 'ships') && layer === 2 && n > 0.4 && x % 9 === 4) px(x, horizon + base - h * 0.6, 1, 2, '#ffcf70');
    }
  }
  for (let y = horizon; y < BATTLE_H; y++) for (let x = 0; x < LW; x++) {
    const n = noise(Math.floor(x / 2), y, 40); const band = Math.floor((y - horizon) / 11) % 2;
    px(x, y, 1, 1, n > 0.88 ? d.ground[1] : n < 0.1 || (band && n < 0.2) ? d.ground[2] : d.ground[0]);
  }
  for (let i = 0; i < 26; i++) { const x = noise(i, 1, 50) * LW; const y = horizon + 8 + noise(i, 2, 50) * (BATTLE_H - horizon - 12); px(x, y, 3, 1, d.ground[2]); px(x + 1, y - 1, 1, 1, d.ground[1]); }
  px(0, horizon, LW, 1, d.ground[2]);
  return c;
}

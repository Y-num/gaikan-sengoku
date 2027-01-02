/** 戦場。手前が味方、奥が敵。ルール側から届く出来事を、コマの動きとして順に見せる */
import * as THREE from 'three';
import type { Ail, Battle, BattleEvent, Fighter } from '../saga/types';
import { AIL } from '../saga/fight';
import { FORM } from '../saga/tactics';
import { ARTS } from '../saga/arts';
import { FOES } from '../saga/foes';
import { PLACES } from '../saga/places';
import { sfx } from '../audio/sfx';
import { FLOOR, FRAME, miniature, type Miniature } from './miniature';
import { figure } from './figures';
import { play } from './pixelSprite';
import { ball, rod } from './kit';
import { keyLight } from './light';
import { onPortraitReady, portrait } from './portrait';
import { damp, fit, pin, type View } from './stage';
import { freeSheet, mapSheet } from './tiles';
import { LAND, Puffs } from './world';

const FX: Record<string, string[]> = {
  slash: ['#ffffff', '#dfe8ee'], pierce: ['#ffffff', '#ffe6a0'], smash: ['#ffe9c4', '#c9a880', '#8f7a66'], stab: ['#ffffff', '#ffb0a0'], arrow: ['#f4f0e6', '#c9a880'], claw: ['#ffffff', '#ffb09a'],
  fire: ['#ffd36a', '#ff8a3c', '#e2452a'], earth: ['#f0cf8a', '#cf9f4c', '#7d6038'], metal: ['#ffffff', '#c9d2dc', '#8aa0b8'], water: ['#e6f8ff', '#8fc8f0', '#4f86c8'], wood: ['#d8f0a8', '#7dbb62', '#3f7a48'], dark: ['#d9b4ff', '#8a5ad0', '#4a2f80'], poison: ['#c6e06a', '#7da83c', '#8a6fbf'], charm: ['#ffd6ea', '#ff8ac0'], heal: ['#e6ffd8', '#8fdc8a'],
};
const tone = (fx: string) => FX[fx] ?? FX.slash!;
const TILT = 0.6; const SIZE = 0.8;
const seat = (side: Fighter['side'], i: number, n: number, form = 'line') => side === 'ally' ? new THREE.Vector3(FORM[form]!.seat(i, n)[0], 0, 1.78 + FORM[form]!.seat(i, n)[1]) : new THREE.Vector3((i - (n - 1) / 2) * (n > 3 ? 1.25 : 1.7), 0, -1.3 - (i % 2) * 0.85);
const facing = (s: Fighter['side']) => (s === 'ally' ? Math.PI - 0.4 : -0.5);

interface Piece { f: Fighter; key: string; root: THREE.Group; man: THREE.Group; mats: THREE.MeshStandardMaterial[]; size: number; home: THREE.Vector3; goal: THREE.Vector3; pos: THREE.Vector3; hp: number; lp: number; shown: number; flash: number; jolt: number; lunge: number; hop: number; out: number; gone: boolean; ail: Set<Ail>; el: HTMLButtonElement; bar: HTMLElement; num: HTMLElement; life: HTMLElement; marks: HTMLElement; guard: HTMLElement | null }
interface Shot { mesh: THREE.Mesh; a: THREE.Vector3; b: THREE.Vector3; t: number; life: number; arc: number; delay: number; trail: string[] | null }
interface Ring { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; t: number; life: number; r: number; slash: boolean }
const el = (cls: string, text = '') => { const e = document.createElement('div'); e.className = cls; e.textContent = text; return e; };

export class BattleView implements View {
  private grand = new Set(Object.values(ARTS).filter((a) => a.heat || a.solo).map((a) => a.name));
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(17, 1, 0.5, 90); speed = 1; onPick: (uid: string) => void = () => {};
  private pieces = new Map<string, Piece>(); private puffs = new Puffs(300); private shots: Shot[] = []; private rings: Ring[] = []; private sheet = mapSheet(); private land: Miniature | null = null; private disc: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; private aimRing: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private sun: THREE.DirectionalLight; private wash = 0; private alive = true; private active: string | null = null; private focus: string | null = null; private quake = 0; private dist = 16; private zoom = 1; private zoomTo = 1; private look = new THREE.Vector3(); private lookTo = new THREE.Vector3(); private w = 1; private h = 1; private ready = false; private inTop = 60; private inBottom = 40; private hemi = new THREE.HemisphereLight('#c3d0e2', '#3b3026', 0.45);
  private arrow = rod(0.018, 0.018, 0.4, 5).rotateX(Math.PI / 2); private orb = ball(0.12, 12); private torus = new THREE.TorusGeometry(1, 0.05, 6, 40); private arcGeo = new THREE.TorusGeometry(0.62, 0.05, 5, 24, Math.PI * 1.1);

  constructor(private ui: HTMLElement) {
    const s = this.scene; s.background = new THREE.Color('#10131a'); s.fog = new THREE.Fog('#10131a', 18, 34); s.environmentIntensity = 0.5; this.sun = keyLight('#ffe2bc', 3.3, [-5, 6.2, 4.2], 6, 2048); const rim = new THREE.DirectionalLight('#9dbcff', 1.7); rim.position.set(4, 4, -6); const face = new THREE.DirectionalLight('#f4e4cc', 1.7); face.position.set(3, 3.4, 9); s.add(face);
    const flat = (color: string) => new THREE.MeshBasicMaterial({ color, transparent: true, toneMapped: false, depthWrite: false }); this.disc = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.56, 6, 1, Math.PI / 2).rotateX(-Math.PI / 2), flat('#ffe2a0')); this.aimRing = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.7, 6, 1, Math.PI / 2).rotateX(-Math.PI / 2), flat('#ff6a4a')); this.disc.visible = this.aimRing.visible = false; this.sheet.position.y = FLOOR; s.add(this.sun, this.sun.target, this.hemi, rim, this.sheet, this.puffs.mesh, this.disc, this.aimRing);
  }
  private build(b: Battle) {
    const place = PLACES[b.place]!; const t = place.terrain; this.sun.color.set('#ffe2bc').lerp(new THREE.Color(LAND[t].sun), 0.6); this.land = miniature(t, place.name, b.place.length * 7); for (const g of this.land.groups) this.scene.add(g); this.ready = true;
  }
  private add(f: Fighter, home: THREE.Vector3) {
    const def = f.side === 'foe' ? FOES[f.ref]! : null; const key = def ? def.fig : f.ref; const size = SIZE * (def ? Math.min(1.5, def.size) : 1); const man = figure(key, '#5a5470', { plinth: f.side === 'ally' ? '#c9a45c' : f.boss ? '#c8402f' : '#7d879c' }); man.scale.setScalar(size); const mats: THREE.MeshStandardMaterial[] = [];
    man.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && (m.material as THREE.MeshStandardMaterial).isMeshStandardMaterial) { const c = (m.material as THREE.MeshStandardMaterial).clone(); c.emissive.set('#ffffff'); c.emissiveMap = null; c.emissiveIntensity = 0; m.material = c; mats.push(c); } });
    const root = new THREE.Group(); root.add(man); root.rotation.y = facing(f.side); this.scene.add(root); const pos = home.clone(); pos.z += f.side === 'ally' ? 2.5 : -2.5;
    const e = document.createElement('button'); e.type = 'button'; e.className = `unit ${f.side} ${f.boss ? 'boss' : ''}`; const name = el('unit-name', f.name); const bar = el('unit-bar'); const fill = document.createElement('i'); bar.append(fill); const guard = f.side === 'foe' ? el('unit-poise') : null; if (guard) { const gi = document.createElement('i'); gi.style.width = `${((f.poise ?? 1) / (f.firm ?? 1)) * 100}%`; guard.append(gi); } const row = el('unit-row'); const num = el('unit-num'); const life = el('unit-lp'); row.append(num, life); const marks = el('unit-marks'); e.append(marks, name, bar, ...(guard ? [guard] : []), row); e.onclick = () => this.onPick(f.uid); this.ui.append(e);
    const p: Piece = { f, key, root, man, mats, size, home, goal: home.clone(), pos, hp: f.hp, lp: f.lp, shown: f.hp, flash: 0, jolt: 0, lunge: 0, hop: 0, out: 0, gone: f.out, ail: new Set(Object.keys(f.ail) as Ail[]), el: e, bar: fill, num, life, marks, guard }; this.pieces.set(f.uid, p); this.paint(p);
  }
  private paint(p: Piece) { p.marks.replaceChildren(...[...p.ail].slice(0, 4).map((a) => { const i = el(`mk ${AIL[a].good ? 'good' : 'bad'}`, AIL[a].mark); i.title = AIL[a].name; return i; })); p.life.textContent = `LP${p.lp}`; p.life.classList.toggle('low', p.lp <= 2); p.el.setAttribute('aria-label', `${p.f.name} HP${Math.round(p.hp)} LP${p.lp}`); }

  sync(b: Battle) {
    if (!this.ready) this.build(b); for (const s of ['ally', 'foe'] as const) { const list = b.fighters.filter((f) => f.side === s); list.forEach((f, i) => { if (f.out && !this.pieces.has(f.uid)) return; const home = seat(s, i, list.length, b.form); const p = this.pieces.get(f.uid); if (!p) this.add(f, home); else { p.home.copy(home); p.goal.copy(home); p.f = f; if (p.guard) { (p.guard.firstChild as HTMLElement).style.width = `${((f.poise ?? 1) / (f.firm ?? 1)) * 100}%`; p.guard.classList.toggle('fell', !!f.ail.down); } p.hp = f.hp; p.lp = f.lp; p.gone = f.out; p.ail = new Set(Object.keys(f.ail) as Ail[]); this.paint(p); } }); } if (this.w > 1) this.resize(this.w, this.h);
  }
  inset(top: number, bottom: number) { if (top === this.inTop && bottom === this.inBottom) return; this.inTop = top; this.inBottom = bottom; if (this.w > 1) this.resize(this.w, this.h); }
  mark(active: string | null, focus: string | null) { this.active = active; this.focus = focus; for (const p of this.pieces.values()) { p.el.classList.toggle('now', p.f.uid === active); p.el.classList.toggle('aim', p.f.uid === focus); } }

  /* ───── 再生 ───── */
  private wait(ms: number) { return new Promise<void>((r) => setTimeout(r, this.alive ? ms / this.speed : 0)); }
  private float(cls: string, node: HTMLElement, ms: number) { node.className = cls; node.style.animationDuration = `${ms / this.speed}ms`; this.ui.append(node); setTimeout(() => node.remove(), ms / this.speed); }
  private pop(p: Piece, text: string, cls = '', up = 0) { const n = el('pop'); const i = document.createElement('span'); i.textContent = text; i.className = cls; i.style.animationDuration = `${950 / this.speed}ms`; n.append(i); this.ui.append(n); pin(n, p.pos.x + (Math.random() - 0.5) * 0.35, 1.35 + up, p.pos.z, this.camera, this.w, this.h, 30); setTimeout(() => n.remove(), 950 / this.speed); }
  private cut(p: Piece, text: string, cls: string, ms: number) { this.ui.querySelector('.cut')?.remove(); const n = el(''); const src = portrait(p.key, 'body'); const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const paint = () => { const g = c.getContext('2d')!; g.clearRect(0, 0, c.width, c.height); g.drawImage(src, 0, 0); }; paint(); const off = onPortraitReady(p.key, paint); setTimeout(off, ms / this.speed); const t = el('cut-text'); const s = document.createElement('small'); s.textContent = p.f.name; const b = document.createElement('b'); b.textContent = text; t.append(s, b); n.append(el('cut-band'), c, t); this.float(`cut ${p.f.side} ${cls}`, n, ms); }
  private burst(p: Piece, fx: string, n: number, k = 1) { const soft = ['fire', 'heal', 'poison', 'dark', 'charm'].includes(fx); this.puffs.emit(p.pos.x, 0.6, p.pos.z, tone(fx), n, { spread: 0.45, speed: 1.5 * k, up: soft ? 1.5 : 1.9 * k, g: soft ? 0.4 : 5, r: 0.075, life: 0.65, grow: 0.2 }); }
  private ring(p: { x: number; z: number }, color: string, r = 1, y = 0.06) { const m = new THREE.Mesh(this.torus, new THREE.MeshBasicMaterial({ color, transparent: true, toneMapped: false, depthWrite: false })); m.rotation.x = Math.PI / 2; m.position.set(p.x, y, p.z); m.scale.setScalar(0.01); this.scene.add(m); this.rings.push({ mesh: m, t: 0, life: 0.45, r, slash: false }); }
  private slash(p: Piece, color: string, tilt: number, big: number) { const m = new THREE.Mesh(this.arcGeo, new THREE.MeshBasicMaterial({ color, transparent: true, toneMapped: false, depthWrite: false, depthTest: false })); m.position.set(p.pos.x, 0.65, p.pos.z + 0.3); m.quaternion.copy(this.camera.quaternion); m.rotateZ(tilt); m.scale.setScalar(big); m.renderOrder = 5; this.scene.add(m); this.rings.push({ mesh: m, t: 0, life: 0.24, r: big, slash: true }); }
  private throwAt(a: Piece, t: Piece, kind: 'arrow' | 'orb', color: string, delay = 0) { const m = new THREE.Mesh(kind === 'arrow' ? this.arrow : this.orb, new THREE.MeshBasicMaterial({ color, toneMapped: false })); m.visible = false; this.scene.add(m); this.shots.push({ mesh: m, a: new THREE.Vector3(a.pos.x, 0.8, a.pos.z), b: new THREE.Vector3(t.pos.x, 0.6, t.pos.z), t: 0, life: 0.24, arc: kind === 'arrow' ? 0.7 : 0.35, delay, trail: kind === 'orb' ? [color, '#ffffff'] : null }); }
  private back() { for (const p of this.pieces.values()) p.goal.copy(p.home); this.zoomTo = 1; this.lookTo.set(0, 0, 0); }

  async play(events: BattleEvent[], say: (t: string) => void) {
    let fx = 'slash'; let linked = 0;
    for (let i = 0; i < events.length; i++) {
      if (!this.alive) return; const e = events[i]!; const p = 'uid' in e ? this.pieces.get(e.uid) : undefined;
      switch (e.t) {
        case 'chain': { linked = e.broken ? 0 : e.n; const n = el(''); const b = document.createElement('b'); b.textContent = e.broken ? '連携がくずれた' : `${e.n}連携`; n.append(b); this.float(`chain-call ${e.broken ? 'bad' : ''}`, n, 1000); this.wash = e.broken ? 0 : 1; sfx(e.broken ? 'fail' : 'chain'); say(e.broken ? '割り込まれて、つないだ技のLVが半分になった' : `${e.n}つの技がつながった`); await this.wait(620); break; }
        case 'learn': if (!p) break; this.cut(p, ARTS[e.art]!.name, 'spark', 1500); this.burst(p, 'fire', 30, 1.1); this.ring(p.pos, '#ffe08a', 1.6); sfx('spark'); say(`${p.f.name}が「${ARTS[e.art]!.name}」をひらめいた！`); await this.wait(1150); break;
        case 'act': {
          if (!p) break; fx = e.fx; const to = e.targets.map((t) => this.pieces.get(t)).filter((x): x is Piece => !!x); say(`${p.f.name}の「${e.name}」${e.lv ? ` LV${e.lv}` : ''}`); const ult = this.grand.has(e.name); const big = ult || e.lv >= 4 || (p.f.boss && !linked); if (ult) { this.wash = 1; this.quake = 0.5; this.burst(p, fx, 34, 1.3); this.ring(p.pos, '#ffe08a', 2.2); sfx('spark'); } if (big) { this.zoomTo = 1.18; this.lookTo.set(p.pos.x * 0.5, 0, p.pos.z * 0.4); this.cut(p, e.name, `lv${e.lv}`, 900); await this.wait(640); } else this.pop(p, e.lv ? `${e.name} LV${e.lv}` : e.name, 'skill', 0.35);
          const t = to[0]; if (e.style === 'melee' && t && t !== p) { const d = t.home.clone().sub(p.home).normalize().multiplyScalar(0.95); p.goal.copy(t.home).sub(d); p.hop = 1; await this.wait(linked ? 190 : 260); p.lunge = 1; await this.wait(50); }
          else { p.lunge = 0.7; if (e.style === 'shot') { sfx('shoot'); to.forEach((d) => { for (let k = 0; k < 2; k++) this.throwAt(p, d, fx === 'arrow' ? 'arrow' : 'orb', fx === 'arrow' ? '#e8dcc0' : tone(fx)[1]!, k * 0.05); }); } else if (e.style === 'spell') { sfx('magic'); this.ring(p.pos, tone(fx)[0]!, 1); to.forEach((d) => { if (d !== p) this.throwAt(p, d, 'orb', tone(fx)[1]!); }); } else { sfx('buff'); this.ring(p.pos, '#ffe08a', 1.1); } await this.wait(270); } break;
        }
        case 'hit': {
          if (!p) break; const venom = e.chain === 0; const f = venom ? 'poison' : fx; p.hp = e.hp; p.lp = e.lp; p.flash = 1; p.jolt = e.lpDmg ? 1.6 : 1; const c = tone(f)[0]!; if (['slash', 'claw', 'pierce', 'stab'].includes(f)) { this.slash(p, c, -0.5, e.lpDmg ? 1.3 : 1); if (e.lpDmg > 1) this.slash(p, c, 0.9, 1.1); } else this.ring(p.pos, tone(f)[1] ?? c, 1.05, 0.3);
          this.burst(p, f, e.lpDmg ? 26 : 13, e.lpDmg ? 1.35 : 1); this.pop(p, `${e.dmg}`, p.f.side === 'ally' ? 'hurt' : ''); if (e.lpDmg) { this.pop(p, `LP-${e.lpDmg}`, 'lp', 0.45); this.quake = Math.min(1.4, 0.7 + e.lpDmg * 0.2); p.life.classList.remove('cut-lp'); void p.life.offsetWidth; p.life.classList.add('cut-lp'); }
          this.paint(p); sfx(e.lpDmg ? 'crit' : f === 'fire' ? 'fire' : f === 'poison' ? 'poison' : 'hit'); const more = events[i + 1]?.t === 'hit'; await this.wait(more ? 110 : linked ? 210 : 290); if (!more) this.back(); break;
        }
        case 'heal': if (!p) break; p.hp = e.hp; this.ring(p.pos, '#9fe39a', 1); this.burst(p, 'heal', 12, 0.7); sfx('heal'); this.pop(p, `+${e.n}`, 'heal'); await this.wait(150); this.back(); break;
        case 'ail': if (!p) break; if (e.on) { p.ail.add(e.ail); this.pop(p, AIL[e.ail].name, `st ${AIL[e.ail].good ? 'good' : 'bad'}`, 0.3); } else p.ail.delete(e.ail); this.paint(p); if (e.on) await this.wait(170); break;
        case 'out': if (!p) break; p.gone = true; p.lp = 0; this.paint(p); this.burst(p, 'smash', 22, 1); this.pop(p, e.gem ?? (p.f.side === 'foe' ? '撃破' : '倒れた'), 'skill'); if (e.gem) this.ring(p.pos, '#a8e4ff', 2); say(e.gem ? `${p.f.name}は${e.gem}になった` : p.f.side === 'foe' ? `${p.f.name}をたおした` : `${p.f.name}が倒れた`); sfx('down'); await this.wait(420); break;
        case 'rise': if (!p) break; p.gone = false; p.hp = e.hp; p.lp = e.lp; p.ail.clear(); this.paint(p); this.ring(p.pos, '#ffe6a8', 2); this.burst(p, 'heal', 30, 1.2); this.pop(p, '起き上がった', 'skill'); say(`${p.f.name}が起き上がった`); sfx('heal'); await this.wait(420); break;
        case 'break': if (!p) break; this.pop(p, '刃が立たない', 'st bad', 0.5); say(`${e.name}が使い減り、刃が立たなくなった`); sfx('fail'); await this.wait(520); break;
        case 'crack': if (!p) break; this.pop(p, '大技をくずした', 'skill', 0.6); this.ring(p.pos, '#9fd4ff', 1.7); this.burst(p, 'smash', 26, 1.2); this.quake = 1; sfx('shatter'); say(`${p.f.name}の溜めがくずれ、守りが下がった`); await this.wait(620); break;
        case 'kata': { const n = el(''); const b = document.createElement('b'); b.textContent = e.names.join('・'); n.append(b); this.float('chain-call kata', n, 1200); sfx('spark'); say(`型「${e.names.join('」「')}」が決まった`); await this.wait(720); break; }
        case 'react': if (!p) break; { const n = el(''); const t = document.createElement('b'); t.textContent = e.name; n.append(t); this.float('chain-call react', n, 900); this.ring(p.pos, '#8fe0ff', 1.9); this.burst(p, fx, 22, 1.4); this.quake = Math.max(this.quake, 0.6); sfx('spark'); say(`反応「${e.name}」が起きた`); await this.wait(420); } break;
        case 'poise': if (p?.guard) { (p.guard.firstChild as HTMLElement).style.width = `${e.v * 100}%`; } break;
        case 'down': if (!p) break; p.guard?.classList.add('fell'); { const n = el(''); const t = document.createElement('b'); t.textContent = '体勢をくずした'; n.append(t); this.float('chain-call down', n, 950); } p.jolt = 1.8; this.ring(p.pos, '#ffd36a', 2); this.burst(p, 'smash', 30, 1.3); this.quake = 1.1; sfx('shatter'); say(`${p.f.name}の体勢がくずれた`); await this.wait(560); break;
        case 'note': if (!p) break; this.pop(p, e.text, 'skill', 0.45); if (e.fx) { this.burst(p, e.fx, 14, 0.9); this.ring(p.pos, tone(e.fx)[0]!, 1.1); } sfx(e.fx === 'smash' ? 'hit' : 'buff'); say(e.tell); await this.wait(620); break;
        case 'miss': if (!p) break; this.pop(p, 'はずれ', 'st'); await this.wait(200); break;
        case 'say': if (!p) break; this.cut(p, e.text, 'say', 1400); await this.wait(1000); break;
      }
    }
    this.back(); await this.wait(140);
  }

  /* ───── 毎コマ ───── */
  resize(w: number, h: number) {
    this.w = w; this.h = h; const tall = Math.max(1.3, ...[...this.pieces.values()].filter((p) => p.f.side === 'foe').map((p) => p.size * 1.85));
    this.dist = fit(this.camera, w, h, [...FRAME, [-1.2, tall, -1.6], [1.2, tall, -1.6]], { top: this.inTop, bottom: this.inBottom, side: 0 }, (d) => this.aim(d, 0, 0)); const f = this.scene.fog as THREE.Fog; f.near = this.dist + 4; f.far = this.dist + 20;
  }
  private aim(d: number, x: number, z: number) { this.camera.position.set(x, Math.sin(TILT) * d, z + Math.cos(TILT) * d); this.camera.lookAt(x, 0.4, z); }
  frame(dt: number, t: number) {
    const sp = dt * this.speed; this.quake = Math.max(0, this.quake - dt * 2.6); this.wash = Math.max(0, this.wash - sp * 0.9); this.zoom = damp(this.zoom, this.zoomTo, 6 * this.speed, dt); this.look.lerp(this.lookTo, 1 - Math.exp(-5 * this.speed * dt)); const d = this.dist / this.zoom; const q = this.quake * 0.12;
    this.camera.position.set(this.look.x + Math.sin(t * 0.15) * 0.2 + Math.sin(t * 60) * q, Math.sin(TILT) * d + Math.cos(t * 51) * q, this.look.z + Math.cos(TILT) * d); this.camera.lookAt(this.look.x, 0.4, this.look.z); this.camera.updateMatrixWorld(); this.hemi.intensity = 0.45 - this.wash * 0.3; this.sun.intensity = 3.3 + this.wash * 0.9;
    for (const [id, p] of this.pieces) {
      p.pos.lerp(p.goal, 1 - Math.exp(-11 * sp)); p.shown = damp(p.shown, p.hp, 7, dt); p.flash = Math.max(0, p.flash - sp * 5); p.jolt = Math.max(0, p.jolt - sp * 4); p.lunge = Math.max(0, p.lunge - sp * 2.7); p.hop = Math.max(0, p.hop - sp * 3.4); p.out = p.gone ? Math.min(1, p.out + sp * 1.7) : Math.max(0, p.out - sp * 3); const act = id === this.active;
      p.root.position.set(p.pos.x + Math.sin(t * 55) * p.jolt * 0.07, Math.sin(p.hop * Math.PI) * 0.55, p.pos.z); p.root.rotation.y = damp(p.root.rotation.y, facing(p.f.side), 7, dt); p.man.position.y = 0.09 * p.size - p.out * 0.3 + (act ? Math.abs(Math.sin(t * 4.2)) * 0.07 : 0); p.man.rotation.x = Math.sin(p.lunge * Math.PI) * 0.1 - p.jolt * 0.08 - p.out * 1.35; if (p.jolt > 0.15 || p.out > 0) play(p.man, 'hit'); else if (p.lunge > 0) play(p.man, 'attack', p.lunge > 0.55 ? 0.3 : p.lunge > 0.25 ? 0.6 : 0.85); else if (p.hop > 0) play(p.man, 'attack', 0); else play(p.man, p.pos.distanceToSquared(p.goal) > 0.02 ? 'walk' : 'idle'); const sc = p.size * (1 - Math.max(0, p.out - 0.55) * 2.2); p.man.scale.set(Math.max(0.001, sc), Math.max(0.001, sc), Math.max(0.001, sc)); for (const m of p.mats) m.emissiveIntensity = p.flash * 0.65; p.root.visible = p.out < 1;
      if (p.ail.has('poison') && Math.random() < dt * 2.4) this.puffs.emit(p.pos.x, 0.5, p.pos.z, FX.poison!, 1, { spread: 0.8, speed: 0.1, up: 0.5, g: 0, r: 0.05, life: 1 });
      const w = `${Math.max(0, Math.min(100, (p.shown / Math.max(1, p.f.max)) * 100)).toFixed(0)}%`; if (p.bar.style.width !== w) p.bar.style.width = w; const n = `${Math.round(p.shown)}`; if (p.num.textContent !== n) p.num.textContent = n; p.el.style.opacity = `${1 - p.out}`; p.el.disabled = p.gone; pin(p.el, p.home.x, 0, p.home.z + 0.5, this.camera, this.w, this.h, 36);
    }
    const put = (m: THREE.Mesh, uid: string | null) => { const p = uid ? this.pieces.get(uid) : undefined; m.visible = !!p && !p.gone; if (p) { m.position.set(p.pos.x, 0.02, p.pos.z); m.scale.setScalar(p.size / SIZE * (1 + Math.sin(t * 5) * 0.03)); } }; put(this.disc, this.active); put(this.aimRing, this.focus);
    this.shots = this.shots.filter((s) => { if (s.delay > 0) { s.delay -= sp; return true; } s.t += sp / s.life; if (s.t >= 1) { this.scene.remove(s.mesh); (s.mesh.material as THREE.Material).dispose(); return false; } s.mesh.visible = true; const at = (u: number) => s.a.clone().lerp(s.b, u).setY(s.a.y + (s.b.y - s.a.y) * u + Math.sin(u * Math.PI) * s.arc); s.mesh.position.copy(at(s.t)); s.mesh.lookAt(at(Math.min(1, s.t + 0.05))); if (s.trail) this.puffs.emit(s.mesh.position.x, s.mesh.position.y, s.mesh.position.z, s.trail, 1, { spread: 0.08, speed: 0.1, up: 0.1, g: 0, r: 0.06, life: 0.3 }); return true; });
    this.rings = this.rings.filter((r) => { r.t += sp / r.life; if (r.t >= 1) { this.scene.remove(r.mesh); r.mesh.material.dispose(); return false; } r.mesh.material.opacity = 1 - r.t ** 2; if (r.slash) { r.mesh.rotateZ(-sp * 9); r.mesh.scale.setScalar(r.r * (0.9 + r.t * 0.25)); } else r.mesh.scale.setScalar(r.r * (0.15 + 0.85 * (1 - (1 - r.t) ** 3))); return true; }); this.puffs.step(sp);
  }
  dispose() { this.alive = false; for (const p of this.pieces.values()) { p.mats.forEach((m) => m.dispose()); p.el.remove(); } this.pieces.clear(); this.land?.dispose(); freeSheet(this.sheet); this.puffs.dispose(); this.sun.dispose(); for (const g of [this.arrow, this.orb, this.torus, this.arcGeo, this.disc.geometry, this.aimRing.geometry]) g.dispose(); this.ui.replaceChildren(); }
}

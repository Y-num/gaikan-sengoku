/** 戦場：手前が味方、奥が敵。ルール側から届く出来事を、駒の動きとして見せる */
import * as THREE from 'three';
import { BASE } from '../data/bases';
import { factionInfo } from '../core/state';
import type { BattleEvent, BattleState, BattleUnit, ClassId, FxKind, Side, StatusKey } from '../core/types';
import { sfx } from '../audio/sfx';
import { figure } from './figures';
import { ball, mixColor, rod } from './kit';
import { keyLight } from './light';
import { RANK, pawnGeometry } from './pawn';
import { portrait } from './portrait';
import { damp, fit, pin, type View } from './stage';
import { LAND, Puffs, SITES, freeGroup, solid } from './world';
import { TRAY, arena, table } from './terrarium';

export const STATUS_ICON: Record<StatusKey, { ch: string; tone: string; label: string }> = {
  poison: { ch: '毒', tone: 'bad', label: '毒' }, burn: { ch: '炎', tone: 'bad', label: '炎上' }, confuse: { ch: '乱', tone: 'bad', label: '混乱' }, stun: { ch: '止', tone: 'bad', label: '行動不能' }, taunt: { ch: '挑', tone: 'info', label: '挑発' }, guard: { ch: '守', tone: 'good', label: '防御' },
  atkUp: { ch: '攻', tone: 'good', label: '攻撃上昇' }, defUp: { ch: '防', tone: 'good', label: '防御上昇' }, atkDown: { ch: '攻', tone: 'bad', label: '攻撃低下' }, defDown: { ch: '防', tone: 'bad', label: '防御低下' },
};
const FX: Record<FxKind, string[]> = {
  slash: ['#ffffff', '#dfe8ee'], pierce: ['#ffffff', '#ffe6a0'], arrow: ['#f4f0e6', '#c9a880'], fire: ['#ffd36a', '#ff8a3c', '#e2452a'], ice: ['#e6f8ff', '#8fd0ea'], dark: ['#d9b4ff', '#8a5ad0', '#4a2f80'], holy: ['#fffbe6', '#ffe08a'], poison: ['#c6e06a', '#7da83c', '#8a6fbf'], claw: ['#ffffff', '#ffb09a'],
  shot: ['#ffe07a', '#8b8a90', '#5f5e66'], heal: ['#e6ffd8', '#8fdc8a'], smoke: ['#e6e4e2', '#b9b6b4', '#928f90'], charm: ['#ffd6ea', '#ff8ac0'],
};
/** 上の見出しが重なる高さ(px) */
const TOP = 66;
/** 見下ろす角度 */
const TILT = 0.78;
const COL = 1.75; const SCALE = 0.7;
const spot = (side: Side, slot: number) => { const s = side === 'ally' ? 1 : -1; return new THREE.Vector3((slot % 3 - 1) * COL, 0, s * (slot < 3 ? 1.12 : 3.14)); };
const facing = (side: Side) => (side === 'ally' ? Math.PI - 0.5 : 0.3);

interface Piece {
  uid: string; name: string; sprite: string; side: Side; slot: number; general: boolean; root: THREE.Group; man: THREE.Group; mats: THREE.MeshStandardMaterial[]; pawns: THREE.InstancedMesh; fall: number[]; home: THREE.Vector3; goal: THREE.Vector3; pos: THREE.Vector3;
  troops: number; max: number; shown: number; flash: number; jolt: number; lunge: number; hop: number; gone: boolean; out: number; status: Set<StatusKey>; el: HTMLButtonElement; bar: HTMLElement; num: HTMLElement; marks: HTMLElement;
}
interface Shot { mesh: THREE.Mesh; a: THREE.Vector3; b: THREE.Vector3; t: number; life: number; arc: number; delay: number; trail: string[] | null }
interface Ring { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; t: number; life: number; r: number; slash: boolean }

const el = (cls: string, text = '') => { const e = document.createElement('div'); e.className = cls; e.textContent = text; return e; };

export class BattleView implements View {
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(25, 1, 0.1, 80); speed = 1; onPick: (uid: string) => void = () => {};
  private pieces = new Map<string, Piece>(); private puffs = new Puffs(300); private shots: Shot[] = []; private rings: Ring[] = []; private desk: THREE.Mesh | null = null; private sets: THREE.Group[] = []; private disc: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; private marks: THREE.Mesh[] = [];
  private hemi = new THREE.HemisphereLight('#ffffff', '#8f8790', 1); private sun: THREE.DirectionalLight | null = null; private sky = new THREE.Color(); private wash: { c: THREE.Color; t: number } | null = null;
  private alive = true; private active: string | null = null; private targets = new Set<string>(); private quake = 0; private dist = 18; private zoom = 1; private zoomTo = 1; private look = new THREE.Vector3(0, 0, 0.1); private lookTo = new THREE.Vector3(0, 0, 0.1); private w = 1; private h = 1; private ready = false; private foe = 'coffin'; private arrow = rod(0.018, 0.018, 0.4, 5).rotateX(Math.PI / 2); private orb = ball(0.12, 12); private mark = new THREE.ConeGeometry(0.16, 0.3, 4).rotateX(Math.PI); private torus = new THREE.TorusGeometry(1, 0.05, 6, 40); private arcGeo = new THREE.TorusGeometry(0.62, 0.05, 5, 24, Math.PI * 1.1);

  constructor(private ui: HTMLElement) {
    this.disc = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.8, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, toneMapped: false })); this.disc.visible = false; this.disc.renderOrder = 1;
    this.scene.add(this.hemi, this.disc, this.puffs.mesh);
  }
  private build(b: BattleState, grown: number) {
    const t = BASE[b.baseId]!.terrain; const l = LAND[t]; this.foe = b.faction; this.sky.set(l.sky); this.scene.background = this.sky.clone(); this.scene.fog = new THREE.Fog(l.sky, 21, 38); this.scene.environmentIntensity = 0.3;
    this.hemi.color.set(l.fill); this.hemi.groundColor.set(l.rock); this.hemi.intensity = l.fillK * 1.15; this.sun = keyLight(l.sun, l.sunK, l.from, 6, 2048); this.scene.add(this.sun, this.sun.target);
    const ground = solid((q) => arena(q, t, 3.85, 5.6, -0.35, grown)); const site = solid((q) => SITES[t](q)); site.scale.setScalar(2.1); site.position.set(0, 0, -5.0); this.desk = table(mixColor('#a89c8b', l.sky, 0.25), 90, 13, TRAY); this.sets.push(ground, site); this.scene.add(ground, site, this.desk); this.ready = true;
  }
  private add(u: BattleUnit, enter = false) {
    const wolf = u.sprite.startsWith('mob:') ? u.sprite.split(':')[1]! : u.side === 'ally' ? 'wolf' : this.foe; const color = factionInfo(null, wolf).color; const root = new THREE.Group(); const man = figure(u.sprite, color); man.scale.setScalar(u.charId ? SCALE : SCALE * 0.92); const mats: THREE.MeshStandardMaterial[] = [];
    man.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && (m.material as THREE.MeshStandardMaterial).isMeshStandardMaterial) { const c = (m.material as THREE.MeshStandardMaterial).clone(); c.emissive.set('#ffffff'); c.emissiveIntensity = 0; m.material = c; mats.push(c); } });
    const pawns = new THREE.InstancedMesh(pawnGeometry(wolf, u.cls as ClassId, color), PAWN, RANK.length); pawns.castShadow = true; pawns.receiveShadow = true; pawns.frustumCulled = false; root.add(man, pawns); this.scene.add(root);
    const home = spot(u.side, u.slot); const pos = home.clone(); if (enter) pos.z += u.side === 'ally' ? 4 : -4;
    const e = document.createElement('button'); e.type = 'button'; e.className = `unit ${u.side}`; e.disabled = true; const nm = el('unit-name', `${u.lord ? '★' : ''}${u.name}`); const bar = el('unit-bar'); const fill = document.createElement('i'); bar.append(fill); const num = el('unit-num'); const marks = el('unit-marks'); e.append(marks, nm, bar, num); e.onclick = () => this.onPick(u.uid); this.ui.append(e);
    this.pieces.set(u.uid, { uid: u.uid, name: u.name, sprite: u.sprite, side: u.side, slot: u.slot, general: !!u.charId, root, man, mats, pawns, fall: RANK.map(() => 0), home, goal: home.clone(), pos, troops: u.troops, max: u.maxTroops, shown: u.troops, flash: 0, jolt: 0, lunge: 0, hop: 0, gone: false, out: 0, status: new Set(Object.keys(u.status) as StatusKey[]), el: e, bar: fill, num, marks }); root.rotation.y = facing(u.side); this.paint(this.pieces.get(u.uid)!);
  }
  private paint(p: Piece) { p.marks.replaceChildren(...[...p.status].slice(0, 4).map((s) => { const i = el(`mk ${STATUS_ICON[s].tone}`, STATUS_ICON[s].ch); i.title = STATUS_ICON[s].label; return i; })); }

  sync(b: BattleState, growth = 40) {
    if (!this.ready) this.build(b, growth / 100); const seen = new Set<string>();
    for (const u of b.units) { if (u.out) continue; seen.add(u.uid); const p = this.pieces.get(u.uid); if (!p) this.add(u); else { p.side = u.side; p.slot = u.slot; p.home = spot(u.side, u.slot); p.goal.copy(p.home); p.troops = u.troops; p.max = u.maxTroops; p.gone = false; p.status = new Set(Object.keys(u.status) as StatusKey[]); p.el.className = `unit ${u.side}`; this.paint(p); } }
    for (const [id, p] of this.pieces) if (!seen.has(id)) p.gone = true;
  }
  highlight(active: string | null, targets: string[]) {
    this.active = active; this.targets = new Set(targets); for (const p of this.pieces.values()) { const on = this.targets.has(p.uid); p.el.disabled = !on; p.el.classList.toggle('aim', on); p.el.classList.toggle('now', p.uid === active); p.el.tabIndex = on ? 0 : -1; if (on) p.el.setAttribute('aria-label', `${p.name}を狙う`); else p.el.removeAttribute('aria-label'); }
  }

  /* ───── 再生 ───── */
  private wait(ms: number) { return new Promise<void>((r) => setTimeout(r, this.alive ? ms / this.speed : 0)); }
  private float(cls: string, node: HTMLElement, ms: number) { node.className = cls; node.style.animationDuration = `${ms / this.speed}ms`; this.ui.append(node); setTimeout(() => node.remove(), ms / this.speed); }
  private pop(p: Piece, text: string, cls = '') { const n = document.createElement('div'); const i = document.createElement('span'); i.textContent = text; i.className = cls; i.style.animationDuration = `${900 / this.speed}ms`; n.className = 'pop'; n.append(i); this.ui.append(n); pin(n, p.pos.x + (Math.random() - 0.5) * 0.3, 0.95, p.pos.z, this.camera, this.w, this.h, 26); setTimeout(() => n.remove(), 900 / this.speed); }
  private cut(sprite: string, name: string, text: string, side: Side, ms: number) {
    this.ui.querySelector('.cut')?.remove(); const n = el(''); const band = el('cut-band'); const src = portrait(sprite, 'body'); const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d')!.drawImage(src, 0, 0); const t = el('cut-text'); const s = document.createElement('small'); s.textContent = name; const b = document.createElement('b'); b.textContent = text; if ([...text].length > 8) b.className = 'long'; t.append(s, b); n.append(band, c, t); this.float(`cut ${side}`, n, ms);
  }
  private burst(p: Piece, fx: FxKind, n: number, power = 1) { this.puffs.emit(p.pos.x, 0.55, p.pos.z, FX[fx], n, { spread: 0.45, speed: 1.5 * power, up: fx === 'fire' || fx === 'heal' || fx === 'poison' ? 1.5 : 1.9 * power, g: fx === 'fire' || fx === 'heal' || fx === 'poison' || fx === 'smoke' ? 0.4 : 5, r: fx === 'smoke' ? 0.13 : 0.075, life: 0.65, grow: fx === 'smoke' ? 0.9 : 0.2 }); }
  private ring(p: { x: number; z: number }, color: string, r = 1, y = 0.06) { const m = new THREE.Mesh(this.torus, new THREE.MeshBasicMaterial({ color, transparent: true, toneMapped: false, depthWrite: false })); m.rotation.x = Math.PI / 2; m.position.set(p.x, y, p.z); m.scale.setScalar(0.01); this.scene.add(m); this.rings.push({ mesh: m, t: 0, life: 0.45, r, slash: false }); }
  private slash(p: Piece, color: string, tilt: number, big: number) { const m = new THREE.Mesh(this.arcGeo, new THREE.MeshBasicMaterial({ color, transparent: true, toneMapped: false, depthWrite: false, depthTest: false })); m.position.set(p.pos.x, 0.62, p.pos.z + 0.3); m.quaternion.copy(this.camera.quaternion); m.rotateZ(tilt); m.scale.setScalar(big); m.renderOrder = 5; this.scene.add(m); this.rings.push({ mesh: m, t: 0, life: 0.24, r: big, slash: true }); }
  private throwAt(a: Piece, t: Piece, kind: 'arrow' | 'orb', color: string, delay = 0) { const m = new THREE.Mesh(kind === 'arrow' ? this.arrow : this.orb, new THREE.MeshBasicMaterial({ color, toneMapped: false })); m.visible = false; this.scene.add(m); this.shots.push({ mesh: m, a: new THREE.Vector3(a.pos.x, 0.75, a.pos.z), b: new THREE.Vector3(t.pos.x, 0.6, t.pos.z), t: 0, life: kind === 'arrow' ? 0.22 : 0.26, arc: kind === 'arrow' ? 0.7 : 0.35, delay, trail: kind === 'orb' ? [color, '#ffffff'] : null }); }
  private back() { for (const p of this.pieces.values()) p.goal.copy(p.home); this.zoomTo = 1; this.lookTo.set(0, 0, 0.1); }

  async play(events: BattleEvent[], onLog: (t: string) => void) {
    for (let i = 0; i < events.length; i++) {
      if (!this.alive) return; const e = events[i]!;
      switch (e.t) {
        case 'banner': { const n = el('', e.text); this.float(`banner ${e.tone}`, n, 1150); onLog(`【${e.text}】`); sfx(e.tone === 'bad' ? 'fail' : e.tone === 'good' ? 'scheme' : 'gong'); await this.wait(e.tone === 'info' ? 950 : 700); break; }
        case 'cutin': this.cut(e.sprite, e.name, e.text, e.side, 1200); sfx('scheme'); await this.wait(800); break;
        case 'log': onLog(e.text); await this.wait(420); break;
        case 'scene': await this.stageFx(e.fx); break;
        case 'act': {
          const p = this.pieces.get(e.uid); if (!p) break; const names = e.targets.map((t) => this.pieces.get(t)?.name).filter(Boolean); onLog(`${p.name}の${e.name}！${names.length === 1 && e.targets[0] !== e.uid ? ` → ${names[0]}` : ''}`);
          if (e.name !== '攻撃') { if (p.general) { this.zoomTo = 1.22; this.lookTo.set(p.pos.x * 0.6, 0, p.pos.z * 0.6); this.cut(p.sprite, p.name, e.name, p.side, 950); await this.wait(820); } else this.pop(p, e.name, 'skill'); }
          const t = this.pieces.get(e.targets[0] ?? '');
          if (e.style === 'melee' && t && t !== p) { const d = t.home.clone().sub(p.home).normalize().multiplyScalar(1.0); p.goal.copy(t.home).sub(d); p.hop = 1; await this.wait(250); p.lunge = 1; await this.wait(50); }
          else { p.lunge = 0.7; if (e.style === 'ranged') { sfx('shoot'); e.targets.slice(0, 6).forEach((id) => { const d = this.pieces.get(id); if (d) for (let k = 0; k < 3; k++) this.throwAt(p, d, 'arrow', '#5a4636', k * 0.05); }); } if (e.style === 'magic') { sfx('magic'); this.ring(p.pos, '#ffffff', 1); const next = events.slice(i + 1).find((q) => q.t === 'hit'); const c = next?.t === 'hit' ? FX[next.fx][1] ?? '#ffffff' : '#ffe08a'; e.targets.slice(0, 6).forEach((id) => { const d = this.pieces.get(id); if (d && d !== p) this.throwAt(p, d, 'orb', c); }); } if (e.style === 'self') { sfx('buff'); this.ring(p.pos, '#ffe08a', 1.1); this.burst(p, 'holy', 14, 0.8); } await this.wait(290); }
          break;
        }
        case 'hit': {
          const p = this.pieces.get(e.uid); if (!p) break; p.troops = e.troops; p.flash = 1; p.jolt = e.crit ? 1.6 : 1; const c = FX[e.fx][0]!;
          if (e.fx === 'slash' || e.fx === 'claw' || e.fx === 'pierce') { this.slash(p, c, -0.5, e.crit ? 1.3 : 1); if (e.crit || e.fx === 'claw') this.slash(p, c, 0.9, 1.05); } else this.ring(p.pos, FX[e.fx][1] ?? c, 1.05, 0.3);
          this.burst(p, e.fx, e.crit ? 26 : 13, e.crit ? 1.35 : 1); this.pop(p, `${e.dmg}`, e.crit ? 'crit' : p.side === 'ally' ? 'hurt' : ''); if (e.crit) this.quake = 1;
          sfx(e.crit ? 'crit' : e.fx === 'fire' ? 'fire' : e.fx === 'poison' ? 'poison' : 'hit'); await this.wait(events[i + 1]?.t === 'hit' ? 100 : 290); if (events[i + 1]?.t !== 'hit') this.back(); break;
        }
        case 'heal': { const p = this.pieces.get(e.uid); if (!p) break; p.troops = e.troops; this.ring(p.pos, '#9fe39a', 1); this.burst(p, 'heal', 14, 0.7); sfx('heal'); this.pop(p, `+${e.amount}`, 'heal'); await this.wait(170); this.back(); break; }
        case 'status': { const p = this.pieces.get(e.uid); if (!p) break; if (e.on) { p.status.add(e.status); this.pop(p, STATUS_ICON[e.status].label, `st ${STATUS_ICON[e.status].tone}`); } else p.status.delete(e.status); this.paint(p); if (e.on) await this.wait(80); break; }
        case 'down': { const p = this.pieces.get(e.uid); if (!p) break; p.gone = true; if (e.how === 'retreat') p.troops = 0; this.burst(p, 'smoke', 20, 1); onLog(e.how === 'surrender' ? `${p.name}は武器を捨てた！` : e.how === 'fled' ? `${p.name}は戦線を離れた` : `${p.name}、撤退！`); this.pop(p, e.how === 'surrender' ? '投降' : e.how === 'fled' ? '離脱' : '撤退', 'skill'); sfx('down'); await this.wait(420); break; }
        case 'turncoat': { const p = this.pieces.get(e.uid); if (!p) break; onLog(`${p.name}が寝返った！`); this.cut(p.sprite, p.name, '寝返り参戦', 'ally', 1200); this.burst(p, 'charm', 24, 1.2); sfx('capture'); p.side = 'ally'; p.slot = e.slot; p.home = spot('ally', e.slot); p.goal.copy(p.home); p.hop = 1; p.status.clear(); p.el.className = 'unit ally'; this.paint(p); await this.wait(900); break; }
        case 'spawn': this.add(e.unit, true); onLog(`${e.unit.name}が駆けつけた！`); sfx('buff'); await this.wait(560); break;
      }
    }
    this.back(); await this.wait(130);
  }
  private async stageFx(fx: 'poison' | 'fire' | 'ambush' | 'gate' | 'chaos' | 'dark') {
    const foes = [...this.pieces.values()].filter((p) => p.side === 'enemy' && !p.gone); this.wash = { c: new THREE.Color({ poison: '#7fa04a', fire: '#d8622c', ambush: '#2c2f4a', gate: '#cfc8bc', chaos: '#a86ab0', dark: '#35224f' }[fx]), t: 1 }; sfx(fx === 'fire' ? 'fire' : fx === 'poison' ? 'poison' : fx === 'gate' ? 'crit' : 'scheme'); if (fx === 'gate') this.quake = 1.5;
    const kind: FxKind = fx === 'poison' ? 'poison' : fx === 'fire' ? 'fire' : fx === 'gate' ? 'smoke' : fx === 'chaos' ? 'charm' : fx === 'dark' ? 'dark' : 'arrow'; for (let k = 0; k < 4; k++) { for (const p of foes) this.burst(p, kind, 6, 0.9); await this.wait(130); }
  }

  /* ───── 毎フレーム ───── */
  resize(w: number, h: number) {
    this.w = w; this.h = h; const x = COL + 0.62;
    this.dist = fit(this.camera, w, h, [[-COL, 1.25, -3.14], [COL, 1.25, -3.14], [-x, 0, 1.12], [x, 0, 1.12], [-x, 0, 3.76], [x, 0, 3.76]], { top: TOP + 14, bottom: 38, side: 6 }, (d) => this.aim(d, 0, 0.1));
    const f = this.scene.fog as THREE.Fog | null; if (f) { f.near = this.dist + 3.5; f.far = this.dist + 18; }
  }
  private aim(d: number, x: number, z: number) { this.camera.position.set(x, Math.sin(TILT) * d, z + Math.cos(TILT) * d); this.camera.lookAt(x, 0.35, z); }
  frame(dt: number, t: number) {
    const sp = dt * this.speed; this.quake = Math.max(0, this.quake - dt * 2.6); this.zoom = damp(this.zoom, this.zoomTo, 6 * this.speed, dt); this.look.lerp(this.lookTo, 1 - Math.exp(-5 * this.speed * dt)); const d = this.dist / this.zoom; const q = this.quake * 0.12;
    this.camera.position.set(this.look.x + Math.sin(t * 0.15) * 0.25 + Math.sin(t * 60) * q, Math.sin(TILT) * d + Math.cos(t * 51) * q, this.look.z + Math.cos(TILT) * d); this.camera.lookAt(this.look.x, 0.35, this.look.z); this.camera.updateMatrixWorld();
        const bg = this.scene.background as THREE.Color | null; if (bg && this.ready) { bg.copy(this.sky); if (this.wash) { this.wash.t -= sp * 1.3; if (this.wash.t <= 0) this.wash = null; else bg.lerp(this.wash.c, Math.sin(this.wash.t * Math.PI) * 0.7); } this.scene.fog!.color.copy(bg); }
    const m = new THREE.Matrix4(); const qt = new THREE.Quaternion(); const eu = new THREE.Euler(); const one = new THREE.Vector3(0.78, 0.78, 0.78);
    for (const [id, p] of this.pieces) {
      p.pos.lerp(p.goal, 1 - Math.exp(-11 * sp)); p.shown = damp(p.shown, p.troops, 7, dt); p.flash = Math.max(0, p.flash - sp * 5); p.jolt = Math.max(0, p.jolt - sp * 4); p.lunge = Math.max(0, p.lunge - sp * 3.6); p.hop = Math.max(0, p.hop - sp * 3.4); if (p.gone) p.out = Math.min(1, p.out + sp * 1.7); else p.out = Math.max(0, p.out - sp * 3);
      const act = p.uid === this.active; p.root.position.set(p.pos.x + Math.sin(t * 55) * p.jolt * 0.07, Math.sin(p.hop * Math.PI) * 0.5, p.pos.z); p.root.rotation.y = damp(p.root.rotation.y, facing(p.side), 7, dt);
      p.man.position.y = -p.out * 0.35 + (act ? Math.abs(Math.sin(t * 4.2)) * 0.08 : Math.sin(t * 2.1 + p.slot * 1.3) * 0.008); p.man.rotation.x = Math.sin(p.lunge * Math.PI) * 0.42 - p.jolt * 0.16 - p.out * 1.35; const sc = (p.general ? SCALE : SCALE * 0.92) * (1 - Math.max(0, p.out - 0.55) * 2.2); p.man.scale.setScalar(Math.max(0.001, sc)); for (const mt of p.mats) mt.emissiveIntensity = p.flash * 0.65;
      const need = p.gone ? 0 : Math.ceil((p.troops / Math.max(1, p.max)) * RANK.length - 0.001);
      RANK.forEach(([x, z], i) => { const f = (p.fall[i] = Math.max(0, Math.min(1, p.fall[i]! + sp * (i >= need ? 2.6 : -4)))); const bob = Math.abs(Math.sin(t * 2.6 + i * 1.9 + p.slot)) * 0.018 + (act ? Math.abs(Math.sin(t * 4.2 + i)) * 0.04 : 0) + Math.sin(p.lunge * Math.PI) * 0.1; eu.set(-f * 1.5, (i % 3 - 1) * 0.12, (i % 2 ? 1 : -1) * f * 0.4); one.setScalar(0.8 * (1 - Math.max(0, f - 0.6) * 2.5) + 0.0001); m.compose(new THREE.Vector3(x, bob * (1 - f) - f * 0.04, z), qt.setFromEuler(eu), one); p.pawns.setMatrixAt(i, m); }); p.pawns.instanceMatrix.needsUpdate = true;
      if (p.status.has('poison') && Math.random() < dt * 2.4) this.puffs.emit(p.pos.x, 0.5, p.pos.z, FX.poison, 1, { spread: 0.8, speed: 0.1, up: 0.5, g: 0, r: 0.06, life: 1 }); if (p.status.has('burn') && Math.random() < dt * 7) this.puffs.emit(p.pos.x, 0.3, p.pos.z, FX.fire, 1, { spread: 0.9, speed: 0.1, up: 1.1, g: 0, r: 0.07, life: 0.7 });
      const w = `${Math.max(0, Math.min(100, (p.shown / Math.max(1, p.max)) * 100)).toFixed(0)}%`; if (p.bar.style.width !== w) p.bar.style.width = w; const n = `${Math.round(p.shown)}`; if (p.num.textContent !== n) p.num.textContent = n; p.el.style.opacity = `${1 - p.out}`; pin(p.el, p.home.x, 0, p.home.z + 0.62, this.camera, this.w, this.h);
      if (p.gone && p.out >= 1) { this.drop(p); this.pieces.delete(id); }
    }
    const a = this.active ? this.pieces.get(this.active) : null; this.disc.visible = !!a; if (a) { this.disc.position.set(a.pos.x, 0.02, a.pos.z); this.disc.scale.setScalar(1 + Math.sin(t * 5) * 0.03); }
    let k = 0; for (const uid of this.targets) { const p = this.pieces.get(uid); if (!p) continue; let c = this.marks[k]; if (!c) { c = new THREE.Mesh(this.mark, new THREE.MeshBasicMaterial({ color: '#d8452a', toneMapped: false })); this.marks.push(c); this.scene.add(c); } c.visible = true; c.position.set(p.pos.x, 1.62 + Math.sin(t * 6) * 0.07, p.pos.z); c.rotation.y = t * 2; k++; } for (; k < this.marks.length; k++) this.marks[k]!.visible = false;
    this.shots = this.shots.filter((s) => { if (s.delay > 0) { s.delay -= sp; return true; } s.t += sp / s.life; if (s.t >= 1) { this.scene.remove(s.mesh); (s.mesh.material as THREE.Material).dispose(); return false; } s.mesh.visible = true; const at = (u: number) => s.a.clone().lerp(s.b, u).setY(s.a.y + (s.b.y - s.a.y) * u + Math.sin(u * Math.PI) * s.arc); s.mesh.position.copy(at(s.t)); s.mesh.lookAt(at(Math.min(1, s.t + 0.05))); if (s.trail) this.puffs.emit(s.mesh.position.x, s.mesh.position.y, s.mesh.position.z, s.trail, 1, { spread: 0.08, speed: 0.1, up: 0.1, g: 0, r: 0.06, life: 0.3 }); return true; });
    this.rings = this.rings.filter((r) => { r.t += sp / r.life; if (r.t >= 1) { this.scene.remove(r.mesh); r.mesh.material.dispose(); return false; } r.mesh.material.opacity = 1 - r.t ** 2; if (r.slash) { r.mesh.rotateZ(-sp * 9); r.mesh.scale.setScalar(r.r * (0.9 + r.t * 0.25)); } else r.mesh.scale.setScalar(r.r * (0.15 + 0.85 * (1 - (1 - r.t) ** 3))); return true; });
    this.puffs.step(sp);
  }
  private drop(p: Piece) { this.scene.remove(p.root); p.mats.forEach((m) => m.dispose()); p.pawns.dispose(); p.el.remove(); }
  dispose() { this.alive = false; for (const p of this.pieces.values()) this.drop(p); this.pieces.clear(); this.sets.forEach(freeGroup); if (this.desk) { this.desk.geometry.dispose(); (this.desk.material as THREE.Material).dispose(); } this.puffs.dispose(); this.sun?.dispose(); for (const g of [this.arrow, this.orb, this.mark, this.torus, this.arcGeo, this.disc.geometry]) g.dispose(); this.ui.replaceChildren(); }
}
const PAWN = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });

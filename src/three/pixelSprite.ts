/**
 * HD-2D ドット絵キャラ駒。
 * 名のある人物と自作の仲間は手描きの絵、街の人はその絵の組みかえ、敵と獣は3Dの型から焼いた絵（pixelBake.ts）を使う。
 * 3Dの台座・六角マスの上にニアレストネイバー（くっきりしたドット）の立ち姿スプライトを立て、
 * カメラへ正対させつつ進行方向・向きに合わせて左右反転し、足元にドット輪郭の影を落とす。
 */
import * as THREE from 'three';
import { DYES, PAINTS, TINTS } from '../saga/make';
import type { Look } from '../saga/types';
import type { BakeOpt, Baked } from './pixelBake';
import { ACT_FRAMES, cutBack, cutUp, drawPose, FOLK_INFO, rigOf, type Act } from './pixelRig';

import noaPng from '../assets/sprites/noa.png';
import garmPng from '../assets/sprites/garm.png';
import tsubamePng from '../assets/sprites/tsubame.png';
import melchiPng from '../assets/sprites/melchi.png';
import brunnaPng from '../assets/sprites/brunna.png';
import mireillePng from '../assets/sprites/mireille.png';
import kohakuPng from '../assets/sprites/kohaku.png';
import shigurePng from '../assets/sprites/shigure.png';
import crowPng from '../assets/sprites/crow.png';
import zangaPng from '../assets/sprites/zanga.png';
import oswaldPng from '../assets/sprites/oswald.png';
import gardrikPng from '../assets/sprites/gardrik.png';
import ignaciaPng from '../assets/sprites/ignacia.png';
import balthazarPng from '../assets/sprites/balthazar.png';
import violettaPng from '../assets/sprites/violetta.png';
import brunoPng from '../assets/sprites/bruno.png';
import madePng from '../assets/sprites/made.png';

export interface SpriteSpec {
  url: string;
  /** ドット画像のピクセル幅・高さ（縦横比を正確に保って1:1の正方形ドットで描画する） */
  w: number;
  h: number;
  /** 原画が向いている左右の向き（+1=右向き、-1=左向き） */
  dir: 1 | -1;
  /** 盤面での背の高さ（標準の人物 1.75〜2.0 に合わせる） */
  height: number;
}

export const PIXEL_SPRITES: Record<string, SpriteSpec> = {
  noa:       { url: noaPng,       w: 87,  h: 146, dir: 1,  height: 1.96 },
  garm:      { url: garmPng,      w: 87,  h: 121, dir: 1,  height: 1.84 },
  tsubame:   { url: tsubamePng,   w: 87,  h: 146, dir: 1,  height: 1.9  },
  melchi:    { url: melchiPng,    w: 87,  h: 146, dir: -1, height: 2.0  },
  brunna:    { url: brunnaPng,    w: 75,  h: 115, dir: 1,  height: 1.78 },
  mireille:  { url: mireillePng,  w: 79,  h: 135, dir: -1, height: 1.98 },
  kohaku:    { url: kohakuPng,    w: 85,  h: 114, dir: -1, height: 1.76 },
  shigure:   { url: shigurePng,   w: 78,  h: 124, dir: 1,  height: 1.82 },
  crow:      { url: crowPng,      w: 81,  h: 123, dir: 1,  height: 1.8  },
  zanga:     { url: zangaPng,     w: 86,  h: 131, dir: -1, height: 1.98 },
  oswald:    { url: oswaldPng,    w: 81,  h: 128, dir: -1, height: 1.84 },
  gardrik:   { url: gardrikPng,   w: 104, h: 123, dir: 1,  height: 1.92 },
  ignacia:   { url: ignaciaPng,   w: 64,  h: 120, dir: 1,  height: 1.82 },
  balthazar: { url: balthazarPng, w: 82,  h: 121, dir: -1, height: 1.86 },
  violetta:  { url: violettaPng,  w: 118, h: 137, dir: 1,  height: 1.92 },
  bruno:     { url: brunoPng,     w: 101, h: 131, dir: -1, height: 1.84 },
};

const MADE_KEY = '__made_sprite__';
export const MADE_SPRITE: SpriteSpec = { url: madePng, w: 87, h: 146, dir: 1, height: 1.94 };

/** 街の人。人物の絵の頭と服を組みかえて作る（scripts/folk.py） */
const FOLK_URL = import.meta.glob<string>('../assets/folk/*.png', { eager: true, query: '?url', import: 'default' });
export const FOLK_SPRITES: Record<string, SpriteSpec> = Object.fromEntries(
  FOLK_INFO.map((q, i) => [`folk:${i}`, { url: FOLK_URL[`../assets/folk/folk${String(i).padStart(2, '0')}.png`]!, w: q.w, h: q.h, dir: q.dir as 1 | -1, height: q.tall }]),
);
/** 人物と自作の仲間の後ろ姿（scripts/back.py） */
const BACK_URL = import.meta.glob<string>('../assets/backs/*.png', { eager: true, query: '?url', import: 'default' });
const backUrl = (key: string) => BACK_URL[`../assets/backs/${key.startsWith('look:') ? 'made' : key}.png`];
const specOf = (key: string): SpriteSpec | undefined => PIXEL_SPRITES[key] ?? FOLK_SPRITES[key];

/** 駒にする1枚の絵。足元の中心が、いつも絵の横の中央に来る */
export interface Src {
  tex: THREE.CanvasTexture;
  w: number;
  h: number;
  /** 下の余白（ドット） */
  foot: number;
  /** 1の長さが何ドットか */
  unit: number;
  dir: 1 | -1;
  /** 動作ごとのコマ。できたものから使う */
  acts: Acts;
  /** 奥へ向かうときの後ろ姿 */
  rear?: Acts;
}
/** 1コマ。寸法は動作で変わる */
interface Frame { tex: THREE.CanvasTexture; w: number; h: number; foot: number }
type Acts = Partial<Record<Act, (Frame | undefined)[]>>;
/** 3Dの型。act を省くと、立ち姿 */
export interface Model { shot: (act: Act | null, i: number, o?: Partial<BakeOpt>) => Baked | null; free: () => void }

/* ───── コマは、画面が止まらないように少しずつ作る ───── */
const jobs: (() => void)[] = [];
let busy = false;
function work() {
  const t = performance.now();
  while (jobs.length && performance.now() - t < 5) jobs.shift()!();
  busy = jobs.length > 0;
  if (busy) setTimeout(work, 24);
}
function later(f: () => void) {
  jobs.push(f);
  if (!busy) { busy = true; setTimeout(work, 24); }
}
/** 待つ絵が先にできるように、よく見る動作から順に作る */
const ORDER: readonly Act[] = ['idle', 'attack', 'hit', 'walk'];
function film(acts: Acts, only: readonly Act[], make: (act: Act, i: number) => Frame | null, done?: () => void) {
  for (const act of ORDER) if (only.includes(act)) for (let i = 0; i < ACT_FRAMES[act]; i++) later(() => { const f = make(act, i); if (f) (acts[act] ??= [])[i] = f; });
  if (done) later(done);
}
const dropActs = (a: Acts) => { for (const k of ORDER) a[k]?.forEach((f) => f?.tex.dispose()); };

/** 1x1 の単位板 */
function makePlane(flipX: boolean): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1, 1, 1, 1);
  g.translate(0, 0.5, 0);
  const n = g.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 0.76, 0.65);
  if (flipX) {
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
  }
  return g;
}

const PLANE_NORM = makePlane(false);
const PLANE_FLIP = makePlane(true);

const rawImages = new Map<string, HTMLImageElement>();
const baseTextures = new Map<string, THREE.CanvasTexture>();
const tintedTextures = new Map<string, THREE.CanvasTexture>();
const waiting = new Map<string, Set<(img: HTMLImageElement) => void>>();

function pixelCanvasTexture(cvs: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(cvs);
  t.magFilter = THREE.NearestFilter;
  // 小さく映る所でドットがちらつかないよう、縮めるときだけならす
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function loadRaw(key: string, url: string, onReady: (img: HTMLImageElement) => void) {
  if (typeof Image === 'undefined') return;
  const hit = rawImages.get(key);
  if (hit) {
    if (hit.complete && hit.naturalWidth > 0) onReady(hit);
    else waiting.get(key)?.add(onReady);
    return;
  }
  const img = new Image();
  img.decoding = 'async';
  const set = new Set<(i: HTMLImageElement) => void>([onReady]);
  waiting.set(key, set);
  img.onload = () => {
    set.forEach((fn) => fn(img));
    set.clear();
  };
  img.src = url;
  rawImages.set(key, img);
}

function rgbToHls(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, l, 0];
  const d = max - min;
  const s = l <= 0.5 ? d / (max + min) : d / (2 - max - min);
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
  else if (max === g) h = ((b - r) / d + 2) / 6;
  else h = ((r - g) / d + 4) / 6;
  return [h, l, s];
}

function hlsToRgb(h: number, l: number, s: number): [number, number, number] {
  if (s === 0) return [l, l, l];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue = (t: number) => {
    const u = t < 0 ? t + 1 : t > 1 ? t - 1 : t;
    if (u < 1 / 6) return p + (q - p) * 6 * u;
    if (u < 1 / 2) return q;
    if (u < 2 / 3) return p + (q - p) * (2 / 3 - u) * 6;
    return p;
  };
  return [hue(h + 1 / 3), hue(h), hue(h - 1 / 3)];
}

function parseHex(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16) / 255,
    parseInt(hex.slice(3, 5), 16) / 255,
    parseInt(hex.slice(5, 7), 16) / 255,
  ];
}

function paintTintedSprite(cvs: HTMLCanvasElement, img: HTMLImageElement, look: Look) {
  const w = img.naturalWidth || MADE_SPRITE.w;
  const h = img.naturalHeight || MADE_SPRITE.h;
  cvs.width = w;
  cvs.height = h;
  const g = cvs.getContext('2d');
  if (!g) return;
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, w, h);
  g.drawImage(img, 0, 0, w, h);

  const c1 = TINTS[look.c1] ?? TINTS[0]!;
  const c2 = DYES[look.c2] ?? DYES[0]!;
  const c3 = PAINTS[look.c3] ?? PAINTS[0]!;
  const [ch, cl, cs] = rgbToHls(...parseHex(c1));
  const [ph, pl, ps] = rgbToHls(...parseHex(c2));
  const [hr, hg, hb] = parseHex(c3);

  const data = g.getImageData(0, 0, w, h);
  const d = data.data;
  const helmMaxY = Math.round(h * 0.44);

  for (let y = 0; y < h; y++) {
    const row = y * w * 4;
    for (let x = 0; x < w; x++) {
      const i = row + x * 4;
      if (d[i + 3]! < 128) continue;
      const r = d[i]!, gr = d[i + 1]!, b = d[i + 2]!;
      const rf = r / 255, gf = gr / 255, bf = b / 255;
      const [hue, lum, sat] = rgbToHls(rf, gf, bf);
      const deg = hue * 360;

      if (deg >= 190 && deg <= 255 && sat > 0.2 && b - r > 14) {
        const k = Math.min(1, (sat - 0.2) / 0.18);
        const nl = Math.max(0.05, Math.min(0.92, lum * (0.74 + 0.56 * cl)));
        const ns = Math.min(0.95, sat * (0.35 + 0.85 * cs));
        const [tr, tg, tb] = hlsToRgb(ch, nl, ns);
        d[i] = Math.round((rf * (1 - k) + tr * k) * 255);
        d[i + 1] = Math.round((gf * (1 - k) + tg * k) * 255);
        d[i + 2] = Math.round((bf * (1 - k) + tb * k) * 255);
      } else if (y < helmMaxY && (deg >= 330 || deg <= 22) && sat > 0.3 && r - b > 24) {
        const k = Math.min(1, (sat - 0.3) / 0.18);
        const nl = Math.max(0.06, Math.min(0.95, lum * (0.55 + 0.85 * pl)));
        const ns = Math.min(0.95, ps * 0.92);
        const [tr, tg, tb] = hlsToRgb(ph, nl, ns);
        d[i] = Math.round((rf * (1 - k) + tr * k) * 255);
        d[i + 1] = Math.round((gf * (1 - k) + tg * k) * 255);
        d[i + 2] = Math.round((bf * (1 - k) + tb * k) * 255);
      } else if (y < helmMaxY && sat < 0.18 && lum > 0.2) {
        const ls = lum / 0.58;
        const k = 0.28;
        d[i] = Math.round((rf * (1 - k) + Math.min(1, hr * ls) * k) * 255);
        d[i + 1] = Math.round((gf * (1 - k) + Math.min(1, hg * ls) * k) * 255);
        d[i + 2] = Math.round((bf * (1 - k) + Math.min(1, hb * ls) * k) * 255);
      }
    }
  }
  g.putImageData(data, 0, 0);
}

function namedTexture(id: string, spec: SpriteSpec): THREE.CanvasTexture {
  let tex = baseTextures.get(id);
  if (tex) return tex;
  const cvs = typeof document !== 'undefined' ? document.createElement('canvas') : ({ width: spec.w, height: spec.h } as HTMLCanvasElement);
  cvs.width = spec.w;
  cvs.height = spec.h;
  tex = pixelCanvasTexture(cvs);
  baseTextures.set(id, tex);
  loadRaw(id, spec.url, (img) => {
    const folk = id.startsWith('folk:');
    cvs.width = folk ? spec.w : img.naturalWidth;
    cvs.height = img.naturalHeight;
    const g = cvs.getContext('2d');
    if (g) {
      g.imageSmoothingEnabled = false;
      g.clearRect(0, 0, cvs.width, cvs.height);
      g.drawImage(img, 0, 0);
      if (folk) g.drawImage(img, -spec.w, 0);
    }
    tex!.needsUpdate = true;
  });
  return tex;
}

function madeTexture(look: Look): THREE.CanvasTexture {
  const c1 = TINTS[look.c1] ?? TINTS[0]!;
  const c2 = DYES[look.c2] ?? DYES[0]!;
  const c3 = PAINTS[look.c3] ?? PAINTS[0]!;
  const tag = `${c1}:${c2}:${c3}`;
  let tex = tintedTextures.get(tag);
  if (tex) return tex;
  const cvs = typeof document !== 'undefined' ? document.createElement('canvas') : ({ width: MADE_SPRITE.w, height: MADE_SPRITE.h } as HTMLCanvasElement);
  cvs.width = MADE_SPRITE.w;
  cvs.height = MADE_SPRITE.h;
  tex = pixelCanvasTexture(cvs);
  tintedTextures.set(tag, tex);
  if (tintedTextures.size > 32) {
    const old = tintedTextures.keys().next().value!;
    tintedTextures.get(old)?.dispose();
    tintedTextures.delete(old);
  }
  loadRaw(MADE_KEY, MADE_SPRITE.url, (img) => {
    paintTintedSprite(cvs, img, look);
    tex!.needsUpdate = true;
  });
  return tex;
}

function readLook(key: string): Look | null {
  if (!key.startsWith('look:')) return null;
  try { return JSON.parse(key.slice(5)) as Look; } catch {
    return { wear: 'coat', mask: 'visor', hair: 'short', arms: 'sword', c1: 0, c2: 0, c3: 0 };
  }
}

/** 手描きの絵がある姿か */
export function hasPixelSprite(key: string): boolean {
  return !!specOf(key) || key.startsWith('look:');
}

const handActs = new WeakMap<THREE.Texture, Acts>();
const rears = new WeakMap<THREE.Texture, Acts>();
/** 街の人の絵から、体・腕・後ろ姿の1つを切り出す */
function folkCell(img: HTMLImageElement, w: number, n: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = img.naturalHeight;
  c.getContext('2d', { willReadFrequently: true })!.drawImage(img, -w * n, 0);
  return c;
}
/** 人物や自作の仲間の、手描きの絵 */
function handSrc(key: string): Src {
  const named = specOf(key);
  const spec = named ?? MADE_SPRITE;
  const tex = named ? namedTexture(key, spec) : madeTexture(readLook(key)!);
  let acts = handActs.get(tex);
  if (!acts) {
    const a: Acts = acts = {};
    handActs.set(tex, a);
    const r: Acts = {};
    tex.addEventListener('dispose', () => { dropActs(a); dropActs(r); handActs.delete(tex); rears.delete(tex); });
    const folk = key.startsWith('folk:');
    const back = backUrl(key);
    if (folk || back) rears.set(tex, r);
    loadRaw(named ? key : MADE_KEY, spec.url, (img) => {
      let cut: ReturnType<typeof cutUp> | null = null;
      const rig = rigOf(key);
      const frame = (c: HTMLCanvasElement): Frame => ({ tex: pixelCanvasTexture(c), w: c.width, h: c.height, foot: 2 });
      if (rig && folk) for (const [to, n] of [[a, 0], [r, 2]] as const) {
        let q: ReturnType<typeof cutUp> | null = null;
        // 後ろ姿では、腕は体の向こうに見える
        const as = n && rig.arm ? { ...rig, arm: { ...rig.arm, under: true } } : rig;
        film(to, ['idle', 'walk'], (act, i) => { q ??= cutUp(folkCell(img, spec.w, n), as, folkCell(img, spec.w, 1)); return frame(drawPose(q, act, i)); }, () => { q = null; });
      } else if (rig) film(a, ORDER, (act, i) => {
        cut ??= cutUp(tex.image as HTMLCanvasElement, rig);
        return frame(drawPose(cut, act, i));
      }, () => { cut = null; });
      if (rig && !folk && back) loadRaw(`back:${named ? key : 'made'}`, back, (q) => {
        const sheet = document.createElement('canvas');
        if (named) { sheet.width = q.naturalWidth; sheet.height = q.naturalHeight; sheet.getContext('2d', { willReadFrequently: true })!.drawImage(q, 0, 0); } else paintTintedSprite(sheet, q, readLook(key)!);
        let b: ReturnType<typeof cutUp> | null = null;
        film(r, ORDER, (act, i) => { b ??= cutBack(tex.image as HTMLCanvasElement, sheet, key, rig); return frame(drawPose(b, act, i)); }, () => { b = null; });
      });
    });
  }
  return { tex, w: spec.w, h: spec.h, foot: 2, unit: spec.h / spec.height, dir: spec.dir, acts, ...(rears.has(tex) ? { rear: rears.get(tex)! } : {}) };
}

const baked = new Map<string, Src>();
/** 3Dの型から焼いた絵。1度焼いたら使い回す */
function bakedSrc(id: string, make: () => Model): Src | null {
  const hit = baked.get(id);
  if (hit) return hit;
  const m = make();
  const b = m.shot(null, 0);
  if (!b) return null;
  const frame = (q: Baked): Frame => ({ tex: pixelCanvasTexture(centred(q.cvs, q.cx)), w: 2 * Math.max(q.cx, q.w - q.cx), h: q.h, foot: q.foot - b.foot + 3 });
  const acts: Acts = {};
  const s: Src = { ...frame(b), unit: b.unit, dir: 1, acts };
  baked.set(id, s);
  film(acts, ORDER, (act, i) => { const q = m.shot(act, i, { pal: b.pal }); return q && frame(q); }, m.free);
  return s;
}
/** 足元の中心が横の中央に来るように、余白を足す */
function centred(cvs: HTMLCanvasElement, cx: number): HTMLCanvasElement {
  const half = Math.max(cx, cvs.width - cx);
  const c = document.createElement('canvas');
  c.width = half * 2;
  c.height = cvs.height;
  c.getContext('2d')!.drawImage(cvs, half - cx, 0);
  return c;
}

/* ───── またがった姿 ───── */
type Poly = readonly (readonly [number, number])[];
/** seat は腰を下ろす点。far は獣の向こう側へ回る脚の範囲で描かない。keep はその範囲でも残す得物 */
interface Seat { seat: readonly [number, number]; far?: Poly; keep?: Poly }
const right = (x: number, y: number): Poly => [[x, y], [400, y], [400, 400], [x, 400]];
const left = (x: number, y: number, from = 0): Poly => [[from, y], [x, y], [x, 400], [from, 400]];
export const SEATS: Record<string, Seat> = {
  noa: { seat: [44, 106], far: right(42, 104), keep: [[20, 92], [33, 95], [81, 128], [79, 133], [36, 107], [20, 112]] },
  garm: { seat: [42, 88], far: right(37, 87) },
  tsubame: { seat: [42, 104], far: right(41, 103), keep: [[47, 114], [47, 110], [67, 92], [84, 88], [84, 98], [70, 106]] },
  melchi: { seat: [42, 110] },
  brunna: { seat: [38, 84], far: right(34, 83) },
  mireille: { seat: [43, 99], far: left(44, 99, 22) },
  kohaku: { seat: [43, 84] },
  shigure: { seat: [37, 89], far: right(37, 88), keep: [[69, 75], [80, 75], [73, 98], [60, 112], [55, 110], [66, 92]] },
  crow: { seat: [38, 92], far: right(38, 93) },
  zanga: { seat: [45, 92], far: left(45, 94, 14) },
  oswald: { seat: [42, 88], far: left(43, 88) },
  gardrik: { seat: [57, 88], far: right(58, 92) },
  ignacia: { seat: [32, 86] },
  balthazar: { seat: [43, 88], far: left(28, 92, 26) },
  violetta: { seat: [70, 94] },
  bruno: { seat: [53, 96], far: left(54, 96) },
};
const MADE_SEAT: Seat = { seat: [44, 108], far: right(42, 107), keep: [[20, 92], [34, 94], [81, 128], [79, 134], [36, 107], [20, 112]] };
/** 獣ごとに、脚を腰からどこまで見せるか。背の広い獣では、足先が毛や甲羅にかくれる */
export const DRAPE: Record<string, number> = { horse: 1, bonehorse: 1, deer: 1, boar: 0.62, wolf: 0.72, snowwolf: 0.72, bear: 0.66, turtle: 0.3, crab: 0.34, lizard: 0.5, eagle: 0.5, moth: 0.5, drake: 0.8 };
/** 獣は少し手前を向いた横向きで焼く */
export const MOUNT_YAW = 1.02;
const RIDER = 0.84;
const inside = (p: Poly | undefined, x: number, y: number) => {
  if (!p) return false;
  let on = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [ax, ay] = p[i]!;
    const [bx, by] = p[j]!;
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) on = !on;
  }
  return on;
};

const mounted = new Map<string, Src>();
/** 乗り手と獣を、重なりを正しく1枚にまとめる。seat は獣の背の位置（高さ, 前後） */
function mountSrc(key: string, fig: string, seat: readonly [number, number], make: () => Model): Src | null {
  const id = `${key}|${fig}`;
  const hit = mounted.get(id);
  if (hit) return hit;
  const rider = handSrc(key);
  const kind = fig.slice(4);
  const world = rider.unit / RIDER;
  const m = make();
  const whole = { yaw: MOUNT_YAW, unit: world * 1.06 };
  const near = { ...whole, front: seat[1] + 0.2 };
  const beast = m.shot(null, 0, whole);
  const front = m.shot(null, 0, near);
  if (!beast || !front) return null;
  const how = SEATS[key] ?? MADE_SEAT;
  const up = Math.ceil(how.seat[1] + 4);
  const side = Math.ceil(Math.max(beast.cx, beast.w - beast.cx, rider.w));
  const pitch = 0.2;
  const sx = Math.round(seat[1] * Math.sin(MOUNT_YAW) * beast.unit);
  const sy = Math.round((seat[0] * Math.cos(pitch) - seat[1] * Math.cos(MOUNT_YAW) * Math.sin(pitch)) * beast.unit);
  const ground = Math.max(beast.h - beast.foot, sy + up);
  const blank = () => { const c = document.createElement('canvas'); c.width = side * 2 + 24; c.height = ground + beast.foot; return c; };
  const cvs = blank();
  const tex = pixelCanvasTexture(cvs);
  const acts: Acts = {};
  const out: Src = { tex, w: cvs.width, h: cvs.height, foot: 3, unit: world, dir: 1, acts };
  let cut: HTMLCanvasElement | null = null;
  /** 獣の背に隠れる所を落とした乗り手 */
  const trim = () => {
    const img = rider.tex.image as HTMLCanvasElement;
    cut = document.createElement('canvas');
    cut.width = img.width;
    cut.height = img.height;
    const q = cut.getContext('2d', { willReadFrequently: true })!;
    q.drawImage(img, 0, 0);
    const data = q.getImageData(0, 0, cut.width, cut.height);
    const d = data.data;
    const low = how.seat[1] + (cut.height - how.seat[1]) * (DRAPE[kind] ?? 0.8);
    for (let y = Math.floor(how.seat[1]) - 8; y < cut.height; y++) for (let x = 0; x < cut.width; x++) {
      if (inside(how.keep, x + 0.5, y + 0.5)) continue;
      if (y > low || inside(how.far, x + 0.5, y + 0.5)) d[(y * cut.width + x) * 4 + 3] = 0;
    }
    q.putImageData(data, 0, 0);
  };
  const draw = (to: HTMLCanvasElement, back: Baked, fore: Baked, up: number) => {
    const g = to.getContext('2d')!;
    const mid = to.width / 2;
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, to.width, to.height);
    g.drawImage(back.cvs, mid - back.cx, ground + back.foot - back.h);
    g.save();
    g.translate(mid + sx, ground - sy + 5 - up);
    if (rider.dir < 0) g.scale(-1, 1);
    if (cut) g.drawImage(cut, -how.seat[0], -how.seat[1]);
    g.restore();
    g.drawImage(fore.cvs, mid - fore.cx, ground + fore.foot - fore.h);
  };
  const named = PIXEL_SPRITES[key];
  draw(cvs, beast, front, 0);
  loadRaw(named ? key : MADE_KEY, (named ?? MADE_SPRITE).url, () => {
    trim();
    draw(cvs, beast, front, 0);
    tex.needsUpdate = true;
    film(acts, ['idle', 'walk'], (act, i) => {
      const a = m.shot(act, i, { ...whole, pal: beast.pal });
      const b = m.shot(act, i, { ...near, pal: beast.pal });
      if (!a || !b) return null;
      const c = blank();
      draw(c, a, b, act === 'walk' ? Math.round(Math.sin((i / ACT_FRAMES.walk) * Math.PI * 4) * 1.6) : i === 1 ? 1 : 0);
      return { tex: pixelCanvasTexture(c), w: c.width, h: c.height, foot: 3 };
    }, m.free);
  });
  if (mounted.size > 24) {
    const old = mounted.keys().next().value!;
    dropActs(mounted.get(old)!.acts);
    mounted.get(old)!.tex.dispose();
    mounted.delete(old);
  }
  mounted.set(id, out);
  return out;
}

const _cam = new THREE.Vector3();
const _obj = new THREE.Vector3();

/** いま見せる動作。u があれば、その進み具合（0〜1）のコマで止める */
interface Show { act: Act; u: number | null }
const FPS: Record<Act, number> = { idle: 3.6, walk: 11, attack: 12, hit: 1 };
/** 駒に動作をつける。g は figure() が返した駒 */
export function play(g: THREE.Object3D, act: Act, u: number | null = null) {
  let s = g.userData.show as Show | undefined;
  if (!s) { g.traverse((o) => { s ??= o.userData.show as Show | undefined; }); if (!s) return; if (!(g as THREE.Mesh).isMesh && g.children.length) g.userData.show = s; }
  s.act = act;
  s.u = u;
}

/** 絵を1枚、カメラへ正対する板として立てる */
function stand(src: Src): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({ map: src.tex, emissive: '#ffffff', emissiveMap: src.tex, emissiveIntensity: 0.16, alphaTest: 0.5, roughness: 0.94, metalness: 0, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(PLANE_NORM, mat);
  mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: src.tex, alphaTest: 0.5 });
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  const show: Show = { act: 'idle', u: null };
  mesh.userData.show = show;
  const depth = mesh.customDepthMaterial as THREE.MeshDepthMaterial;
  const late = mesh.id * 0.37;
  let now: Frame = src;
  let away = false;
  const pick = (): Frame => {
    const list = (away && src.rear?.[show.act]) || src.acts[show.act];
    const n = ACT_FRAMES[show.act];
    const at = show.u === null ? Math.floor(performance.now() / 1000 * FPS[show.act] + late) % n : Math.min(n - 1, Math.floor(show.u * n));
    return list?.[at] ?? src.acts.idle?.[0] ?? src;
  };
  const wear = (f: Frame) => {
    now = f;
    const m = mesh.material as THREE.MeshStandardMaterial;
    if (m.map === f.tex) return;
    m.map = f.tex;
    if (m.emissiveMap) m.emissiveMap = f.tex;
    depth.map = f.tex;
  };
  mesh.scale.set(src.w / src.unit, src.h / src.unit, 1);

  /** 描く直前に向きを決める。見下ろす分だけ縦にのばして、絵がつぶれて見えないようにする */
  const turn = (camera: THREE.Camera, flat: boolean) => {
    const parent = mesh.parent;
    if (!parent || !(camera as THREE.PerspectiveCamera).isPerspectiveCamera) return;
    if (src.rear) {
      const f = parent.matrixWorld.elements;
      const c = camera.matrixWorld.elements;
      const to = (f[8]! * c[8]! + f[10]! * c[10]!) / (Math.hypot(f[8]!, f[10]!) * Math.hypot(c[8]!, c[10]!) || 1);
      away = to < (away ? -0.2 : -0.45);
    }
    wear(pick());
    const tall = now.h / src.unit;
    mesh.scale.x = now.w / src.unit;
    _cam.setFromMatrixPosition(camera.matrixWorld);
    _obj.setFromMatrixPosition(parent.matrixWorld);
    const e = parent.matrixWorld.elements;
    const ce = camera.matrixWorld.elements;
    mesh.rotation.y = Math.atan2(_cam.x - _obj.x, _cam.z - _obj.z) - Math.atan2(e[8]!, e[10]!);
    const k = flat ? 1 : Math.min(1.75, 1 / Math.sqrt(Math.max(0.05, 1 - ce[9]! * ce[9]!)));
    mesh.scale.y = tall * k;
    mesh.position.y = 0.005 - (now.foot / src.unit) * k;
    // 横へはっきり向いたときだけ左右を変え、まっすぐ動く間は、そのままの向きを保つ
    const len = Math.hypot(e[8]!, e[9]!, e[10]!) || 1;
    const sx = (e[8]! * ce[0]! + e[9]! * ce[1]! + e[10]! * ce[2]!) / len;
    if (Math.abs(sx) > 0.2) mesh.geometry = sx > 0 === src.dir > 0 ? PLANE_NORM : PLANE_FLIP;
    mesh.updateWorldMatrix(false, false);
  };
  mesh.onBeforeRender = (_r, _s, camera) => turn(camera, false);
  mesh.onBeforeShadow = (_r, _o, camera) => turn(camera, true);
  return mesh;
}

/** 手描きの絵の駒 */
export const buildPixelSpriteMesh = (key: string): THREE.Mesh => stand(handSrc(key));
/** 3Dの型から焼いた絵の駒 */
export function bakedMesh(id: string, make: () => Model): THREE.Mesh | null { const s = bakedSrc(id, make); return s && stand(s); }
/** 獣にまたがった駒 */
export function mountedMesh(key: string, fig: string, seat: readonly [number, number], make: () => Model): THREE.Mesh | null { const s = mountSrc(key, fig, seat, make); return s && stand(s); }
/** 起動時にドット絵スプライト全種を先読みする */
export function preloadPixelSprites(): void {
  if (typeof Image === 'undefined') return;
  for (const [id, spec] of Object.entries({ ...PIXEL_SPRITES, ...FOLK_SPRITES })) loadRaw(id, spec.url, () => {});
  loadRaw(MADE_KEY, MADE_SPRITE.url, () => {});
}
preloadPixelSprites();

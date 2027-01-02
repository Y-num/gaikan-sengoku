/** 会話や一覧に出す肖像。名前つきの主要人物と自作の仲間は描き下ろし2D立ち絵・顔グラを使い、魔物や兵は3Dの型を撮って、線と塗りを立ち絵に寄せる */
import * as THREE from 'three';
import { FOES } from '../saga/foes';
import { DYES, PAINTS, TINTS } from '../saga/make';
import { figOf } from '../saga/people';
import type { Look } from '../saga/types';
import { sculpt } from './figures';
import { keyLight, makeRenderer, skyMap } from './light';

import noaUrl from '../assets/portraits/noa.webp';
import garmUrl from '../assets/portraits/garm.webp';
import tsubameUrl from '../assets/portraits/tsubame.webp';
import melchiUrl from '../assets/portraits/melchi.webp';
import brunnaUrl from '../assets/portraits/brunna.webp';
import mireilleUrl from '../assets/portraits/mireille.webp';
import kohakuUrl from '../assets/portraits/kohaku.webp';
import shigureUrl from '../assets/portraits/shigure.webp';
import crowUrl from '../assets/portraits/crow.webp';
import zangaUrl from '../assets/portraits/zanga.webp';
import oswaldUrl from '../assets/portraits/oswald.webp';
import gardrikUrl from '../assets/portraits/gardrik.webp';
import ignaciaUrl from '../assets/portraits/ignacia.webp';
import balthazarUrl from '../assets/portraits/balthazar.webp';
import violettaUrl from '../assets/portraits/violetta.webp';
import brunoUrl from '../assets/portraits/bruno.webp';
import madeUrl from '../assets/portraits/made.webp';

export type Shot = 'face' | 'body';
const SIZE: Record<Shot, readonly [number, number]> = { face: [240, 240], body: [600, 760] };

export interface ArtSpec {
  url: string;
  /** 480x608 原画上の顔グラ切り出し中心(cx, cy)と正方形サイズ(sz) */
  face: readonly [cx: number, cy: number, sz: number];
}

export const CHARACTER_ART: Record<string, ArtSpec> = {
  noa:       { url: noaUrl,       face: [216, 118, 198] },
  garm:      { url: garmUrl,      face: [236, 116, 214] },
  tsubame:   { url: tsubameUrl,   face: [250, 146, 214] },
  melchi:    { url: melchiUrl,    face: [228, 182, 236] },
  brunna:    { url: brunnaUrl,    face: [244, 140, 206] },
  mireille:  { url: mireilleUrl,  face: [242, 200, 206] },
  kohaku:    { url: kohakuUrl,    face: [234, 148, 244] },
  shigure:   { url: shigureUrl,   face: [228, 146, 216] },
  crow:      { url: crowUrl,      face: [240, 122, 198] },
  zanga:     { url: zangaUrl,     face: [250, 224, 216] },
  oswald:    { url: oswaldUrl,    face: [272, 182, 236] },
  gardrik:   { url: gardrikUrl,   face: [232, 166, 232] },
  ignacia:   { url: ignaciaUrl,   face: [240, 206, 212] },
  balthazar: { url: balthazarUrl, face: [252, 166, 240] },
  violetta:  { url: violettaUrl,  face: [246, 174, 210] },
  bruno:     { url: brunoUrl,     face: [258, 164, 236] },
};

const MADE_KEY = '__made__';
export const MADE_ART: ArtSpec = { url: madeUrl, face: [250, 128, 206] };

const cache = new Map<string, HTMLCanvasElement>();
const images = new Map<string, HTMLImageElement>();
const tintedMade = new Map<string, HTMLCanvasElement>();
const listeners = new Map<string, Set<() => void>>();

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

function readLook(key: string): Look {
  try { return JSON.parse(key.slice(5)) as Look; } catch {
    return { wear: 'coat', mask: 'visor', hair: 'short', arms: 'sword', c1: 0, c2: 0, c3: 0 };
  }
}

/** 自作キャラ用ヘルメット原画を、選んだ衣(c1)・羽根飾り(c2)・兜(c3)の色に染め分ける */
function buildTintedMade(img: HTMLImageElement, look: Look): HTMLCanvasElement {
  const c1 = TINTS[look.c1] ?? TINTS[0]!;
  const c2 = DYES[look.c2] ?? DYES[0]!;
  const c3 = PAINTS[look.c3] ?? PAINTS[0]!;
  const tag = `${c1}:${c2}:${c3}`;
  const hit = tintedMade.get(tag);
  if (hit) return hit;

  const w = img.naturalWidth || 480;
  const h = img.naturalHeight || 608;
  const cvs = document.createElement('canvas');
  cvs.width = w;
  cvs.height = h;
  const g = cvs.getContext('2d');
  if (!g) return cvs;
  g.drawImage(img, 0, 0, w, h);

  const data = g.getImageData(0, 0, w, h);
  const d = data.data;
  const [ch, cl, cs] = rgbToHls(...parseHex(c1));
  const [ph, pl, ps] = rgbToHls(...parseHex(c2));
  const [hr, hg, hb] = parseHex(c3);
  const helmTop = Math.round(h * 0.338);

  for (let y = 0; y < h; y++) {
    const row = y * w * 4;
    for (let x = 0; x < w; x++) {
      const i = row + x * 4;
      const a = d[i + 3]!;
      if (a < 10) continue;
      const r = d[i]!, gr = d[i + 1]!, b = d[i + 2]!;
      const rf = r / 255, gf = gr / 255, bf = b / 255;
      const [hue, lum, sat] = rgbToHls(rf, gf, bf);
      const deg = hue * 360;

      if (deg >= 195 && deg <= 250 && sat > 0.24 && b - r > 18) {
        const k = Math.min(1, (sat - 0.24) / 0.2);
        const nl = Math.max(0.04, Math.min(0.92, lum * (0.75 + 0.55 * cl)));
        const ns = Math.min(0.95, sat * (0.35 + 0.85 * cs));
        const [tr, tg, tb] = hlsToRgb(ch, nl, ns);
        d[i] = Math.round((rf * (1 - k) + tr * k) * 255);
        d[i + 1] = Math.round((gf * (1 - k) + tg * k) * 255);
        d[i + 2] = Math.round((bf * (1 - k) + tb * k) * 255);
      } else if (y < helmTop && (deg >= 330 || deg <= 16) && sat > 0.35 && r - b > 30) {
        const k = Math.min(1, (sat - 0.35) / 0.2);
        const nl = Math.max(0.05, Math.min(0.95, lum * (0.55 + 0.85 * pl)));
        const ns = Math.min(0.95, ps * 0.92);
        const [tr, tg, tb] = hlsToRgb(ph, nl, ns);
        d[i] = Math.round((rf * (1 - k) + tr * k) * 255);
        d[i + 1] = Math.round((gf * (1 - k) + tg * k) * 255);
        d[i + 2] = Math.round((bf * (1 - k) + tb * k) * 255);
      } else if (y < helmTop && sat < 0.16 && lum > 0.2) {
        const ls = lum / 0.58;
        const mr = Math.min(1, hr * ls);
        const mg = Math.min(1, hg * ls);
        const mb = Math.min(1, hb * ls);
        const k = 0.28;
        d[i] = Math.round((rf * (1 - k) + mr * k) * 255);
        d[i + 1] = Math.round((gf * (1 - k) + mg * k) * 255);
        d[i + 2] = Math.round((bf * (1 - k) + mb * k) * 255);
      }
    }
  }
  g.putImageData(data, 0, 0);
  tintedMade.set(tag, cvs);
  if (tintedMade.size > 24) tintedMade.delete(tintedMade.keys().next().value!);
  return cvs;
}

function paint2D(
  out: HTMLCanvasElement,
  src: HTMLImageElement | HTMLCanvasElement,
  srcW: number,
  srcH: number,
  spec: ArtSpec,
  shot: Shot,
) {
  const [w, h] = SIZE[shot];
  const g = out.getContext('2d');
  if (!g) return;
  g.clearRect(0, 0, w, h);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  if (shot === 'body') {
    g.drawImage(src, 0, 0, w, h);
  } else {
    const [cx, cy, sz] = spec.face;
    const scale = w / sz;
    const dx = Math.round((sz / 2 - cx) * scale);
    const dy = Math.round((sz / 2 - cy) * scale);
    g.drawImage(
      src,
      0, 0, srcW, srcH,
      dx, dy, Math.round(srcW * scale), Math.round(srcH * scale),
    );
  }
}

function ensureImage(key: string): HTMLImageElement | null {
  const spec = key === MADE_KEY ? MADE_ART : CHARACTER_ART[key];
  if (!spec || typeof Image === 'undefined') return null;
  let img = images.get(key);
  if (img) return img;
  img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    if (key === MADE_KEY) {
      for (const [cid, cvs] of cache.entries()) {
        if (!cid.includes(':look:')) continue;
        const shot = cid.startsWith('face:') ? 'face' : 'body';
        const lookKey = cid.slice(shot.length + 1);
        const tinted = buildTintedMade(img!, readLook(lookKey));
        paint2D(cvs, tinted, tinted.width, tinted.height, MADE_ART, shot);
      }
    } else {
      for (const shot of ['face', 'body'] as const) {
        const hit = cache.get(`${shot}:${key}`);
        if (hit) paint2D(hit, img!, img!.naturalWidth, img!.naturalHeight, spec, shot);
      }
    }
    listeners.get(key)?.forEach((fn) => fn());
  };
  img.src = spec.url;
  images.set(key, img);
  return img;
}

/** 2D立ち絵の読み込み完了を購読する（読み込み前に描画されたキャンバスの再転写用） */
export function onPortraitReady(who: string, fn: () => void): () => void {
  const raw = FOES[who]?.fig ?? figOf(who);
  const isMade = raw.startsWith('look:');
  const key = isMade ? MADE_KEY : raw;
  if (key !== MADE_KEY && !Object.hasOwn(CHARACTER_ART, key)) return () => {};
  const img = ensureImage(key);
  if (img?.complete && img.naturalWidth > 0) return () => {};
  let set = listeners.get(key);
  if (!set) { set = new Set(); listeners.set(key, set); }
  set.add(fn);
  return () => { set?.delete(fn); };
}

/** 起動直後に主要16名＋自作ヘルメット原画の2D立ち絵をバックグラウンドで先読みする */
export function preloadPortraits(): void {
  if (typeof Image === 'undefined') return;
  for (const key of Object.keys(CHARACTER_ART)) ensureImage(key);
  ensureImage(MADE_KEY);
}
preloadPortraits();

let studio: { r: THREE.WebGLRenderer; s: THREE.Scene; c: THREE.PerspectiveCamera } | null | undefined;
function setup() {
  if (studio !== undefined) return studio;
  try {
    const r = makeRenderer(true); r.setPixelRatio(1); r.toneMappingExposure = 1.1; const s = new THREE.Scene(); s.environment = skyMap(r); s.environmentIntensity = 0.62; s.add(new THREE.HemisphereLight('#cfd8e4', '#4a3c30', 0.5)); const k = keyLight('#ffe6c4', 3.1, [-3, 4.6, 4], 1.6, 2048); k.target.position.set(0, 0.9, 0); const rim = new THREE.DirectionalLight('#d6def2', 1.7); rim.position.set(3.5, 3, -3.5); const fill = new THREE.DirectionalLight('#fff0e2', 0.7); fill.position.set(2.4, 1.6, 5); s.add(k, k.target, rim, fill);
    studio = { r, s, c: new THREE.PerspectiveCamera(18, 1, 0.1, 40) };
  } catch { studio = null; }
  return studio;
}

/** 人物の立ち絵に合わせて、塗りを段に分け、色を強め、外まわりに墨の線を引く */
function ink(g: CanvasRenderingContext2D, w: number, h: number, line: number) {
  const img = g.getImageData(0, 0, w, h); const d = img.data; const solid = new Uint8Array(w * h); const STEP = 9;
  for (let i = 0; i < w * h; i++) {
    const k = i * 4; if (d[k + 3]! > 110) solid[i] = 1; if (!d[k + 3]) continue;
    const r = d[k]!; const e = d[k + 1]!; const b = d[k + 2]!; const l = (r * 0.3 + e * 0.59 + b * 0.11) / 255; const up = Math.pow(l, 0.72) * STEP; const f = up - Math.floor(up); const s = Math.max(0, Math.min(1, (f - 0.35) / 0.3)); const to = ((Math.floor(up) + s * s * (3 - 2 * s)) / STEP) * 255; const m = to / Math.max(6, l * 255);
    for (let c = 0; c < 3; c++) d[k + c] = Math.max(0, Math.min(255, to + (d[k + c]! - l * 255) * m * 1.16));
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (solid[i]) continue; let near = false;
    for (let j = -line; j <= line && !near; j++) for (let n = -line; n <= line; n++) { const X = x + n; const Y = y + j; if (n * n + j * j <= line * line + 1 && X >= 0 && Y >= 0 && X < w && Y < h && solid[Y * w + X]) { near = true; break; } }
    if (near) { const k = i * 4; d[k] = 24; d[k + 1] = 20; d[k + 2] = 22; d[k + 3] = 255; }
  }
  g.putImageData(img, 0, 0);
}

export function portrait(who: string, shot: Shot): HTMLCanvasElement {
  const key = FOES[who]?.fig ?? figOf(who);
  const id = `${shot}:${key}`; const hit = cache.get(id); if (hit) return hit;
  const [w, h] = SIZE[shot]; const out = document.createElement('canvas'); out.width = w; out.height = h;

  if (Object.hasOwn(CHARACTER_ART, key)) {
    const spec = CHARACTER_ART[key]!;
    const img = ensureImage(key);
    if (img?.complete && img.naturalWidth > 0) paint2D(out, img, img.naturalWidth, img.naturalHeight, spec, shot);
    cache.set(id, out);
    return out;
  }

  if (key.startsWith('look:')) {
    const img = ensureImage(MADE_KEY);
    if (img?.complete && img.naturalWidth > 0) {
      const tinted = buildTintedMade(img, readLook(key));
      paint2D(out, tinted, tinted.width, tinted.height, MADE_ART, shot);
    }
    cache.set(id, out);
    const o = [...cache.keys()].filter((k) => k.includes(':look:'));
    if (o.length > 40) cache.delete(o[0]!);
    return out;
  }

  const st = setup();
  if (st) {
    const f = sculpt(key, '#5a5470', { fine: true }); f.rotation.y = key.startsWith('mon:') ? 0.6 : 0.34; st.s.add(f); st.c.aspect = w / h;
    const mon = key.startsWith('mon:'); if (shot === 'face') { const q = new THREE.Box3().setFromObject(f); const y = mon ? (q.min.y + q.max.y) / 2 + (q.max.y - q.min.y) * 0.08 : 1.56; st.c.position.set(0, y + (mon ? 0.55 : 0.12), 4.5); st.c.lookAt(0, y, 0); st.c.zoom = mon ? Math.max(0.5, Math.min(1.9, 0.78 / Math.max((q.max.y - q.min.y) / 2, Math.max(q.max.x, -q.min.x) * 0.86))) : 2.0; } else {
      // 背の高い帽子や冠も切れないように、高さに合わせて引く
      const box = new THREE.Box3().setFromObject(f); const top = box.max.y; const wide = mon ? (Math.max(box.max.x, -box.min.x) * 1.05) / (w / h) : 0; const mid = Math.max(0.98, top / 2); const d = Math.max(7.1, Math.max((top / 2) * 1.05, wide) / Math.tan((9 * Math.PI) / 180) + 0.5); st.c.position.set(0, mid + 0.47, d); st.c.lookAt(0, mid, 0); st.c.zoom = 1;
    }
    st.c.updateProjectionMatrix(); st.r.setSize(w, h, false); st.r.render(st.s, st.c); const q = out.getContext('2d', { willReadFrequently: true })!; q.drawImage(st.r.domElement, 0, 0); ink(q, w, h, shot === 'face' ? 2 : 3); st.s.remove(f);
  }
  cache.set(id, out); return out;
}

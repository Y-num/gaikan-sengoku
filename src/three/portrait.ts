/** 会話や一覧に出す肖像。名前つきの主要人物は描き下ろし2D立ち絵・顔グラを使い、魔物や自作の仲間は撮影台で撮る */
import * as THREE from 'three';
import { FOES } from '../saga/foes';
import { figOf } from '../saga/people';
import { figure } from './figures';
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

const cache = new Map<string, HTMLCanvasElement>();
const images = new Map<string, HTMLImageElement>();
const listeners = new Map<string, Set<() => void>>();

function paint2D(out: HTMLCanvasElement, img: HTMLImageElement, spec: ArtSpec, shot: Shot) {
  const [w, h] = SIZE[shot];
  const g = out.getContext('2d');
  if (!g) return;
  g.clearRect(0, 0, w, h);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  if (shot === 'body') {
    g.drawImage(img, 0, 0, w, h);
  } else {
    const [cx, cy, sz] = spec.face;
    const scale = w / sz;
    const dx = Math.round((sz / 2 - cx) * scale);
    const dy = Math.round((sz / 2 - cy) * scale);
    g.drawImage(
      img,
      0, 0, img.naturalWidth, img.naturalHeight,
      dx, dy, Math.round(img.naturalWidth * scale), Math.round(img.naturalHeight * scale),
    );
  }
}

function ensureImage(key: string): HTMLImageElement | null {
  const spec = CHARACTER_ART[key];
  if (!spec || typeof Image === 'undefined') return null;
  let img = images.get(key);
  if (img) return img;
  img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    for (const shot of ['face', 'body'] as const) {
      const hit = cache.get(`${shot}:${key}`);
      if (hit) paint2D(hit, img!, spec, shot);
    }
    listeners.get(key)?.forEach((fn) => fn());
  };
  img.src = spec.url;
  images.set(key, img);
  return img;
}

/** 2D立ち絵の読み込み完了を購読する（読み込み前に描画されたキャンバスの再転写用） */
export function onPortraitReady(who: string, fn: () => void): () => void {
  const key = FOES[who]?.fig ?? figOf(who);
  if (!Object.hasOwn(CHARACTER_ART, key)) return () => {};
  const img = ensureImage(key);
  if (img?.complete && img.naturalWidth > 0) return () => {};
  let set = listeners.get(key);
  if (!set) { set = new Set(); listeners.set(key, set); }
  set.add(fn);
  return () => { set?.delete(fn); };
}

/** 起動直後に主要16名の2D立ち絵をバックグラウンドで先読みする */
export function preloadPortraits(): void {
  if (typeof Image === 'undefined') return;
  for (const key of Object.keys(CHARACTER_ART)) ensureImage(key);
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

export function portrait(who: string, shot: Shot): HTMLCanvasElement {
  const key = FOES[who]?.fig ?? figOf(who);
  const id = `${shot}:${key}`; const hit = cache.get(id); if (hit) return hit;
  const [w, h] = SIZE[shot]; const out = document.createElement('canvas'); out.width = w; out.height = h;

  if (Object.hasOwn(CHARACTER_ART, key)) {
    const spec = CHARACTER_ART[key]!;
    const img = ensureImage(key);
    if (img?.complete && img.naturalWidth > 0) paint2D(out, img, spec, shot);
    cache.set(id, out);
    return out;
  }

  const st = setup();
  if (st) {
    const f = figure(key, '#5a5470', { fine: true }); f.rotation.y = 0.28; st.s.add(f); st.c.aspect = w / h;
    const mon = key.startsWith('mon:'); if (shot === 'face') { const q = new THREE.Box3().setFromObject(f); const y = mon ? (q.min.y + q.max.y) / 2 + (q.max.y - q.min.y) * 0.08 : 1.56; st.c.position.set(0, y + (mon ? 0.55 : 0.12), 4.5); st.c.lookAt(0, y, 0); st.c.zoom = mon ? Math.max(0.5, Math.min(1.9, 0.78 / Math.max((q.max.y - q.min.y) / 2, Math.max(q.max.x, -q.min.x) * 0.86))) : 2.0; } else {
      // 背の高い帽子や冠も切れないように、高さに合わせて引く
      const box = new THREE.Box3().setFromObject(f); const top = box.max.y; const wide = mon ? (Math.max(box.max.x, -box.min.x) * 1.05) / (w / h) : 0; const mid = Math.max(0.98, top / 2); const d = Math.max(7.1, Math.max((top / 2) * 1.05, wide) / Math.tan((9 * Math.PI) / 180) + 0.5); st.c.position.set(0, mid + 0.47, d); st.c.lookAt(0, mid, 0); st.c.zoom = 1;
    }
    st.c.updateProjectionMatrix(); st.r.setSize(w, h, false); st.r.render(st.s, st.c); out.getContext('2d')!.drawImage(st.r.domElement, 0, 0); st.s.remove(f);
  }
  cache.set(id, out); const o = [...cache.keys()].filter((k) => k.includes(':look:')); if (o.length > 40) cache.delete(o[0]!); return out;
}

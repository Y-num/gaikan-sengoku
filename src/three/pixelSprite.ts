/**
 * HD-2D ドット絵キャラ駒。
 * 3Dの台座・六角マスの上にニアレストネイバー（くっきりしたドット）の立ち姿スプライトを立て、
 * カメラへ正対させつつ進行方向・向きに合わせて左右反転し、足元にドット輪郭の影を落とす。
 */
import * as THREE from 'three';
import { DYES, PAINTS, TINTS } from '../saga/make';
import type { Look } from '../saga/types';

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

/** 1x1 の単位板。各キャラの実ピクセル縦横比 (w/h * height, height) でスケールする */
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
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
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
    cvs.width = img.naturalWidth;
    cvs.height = img.naturalHeight;
    const g = cvs.getContext('2d');
    if (g) {
      g.imageSmoothingEnabled = false;
      g.clearRect(0, 0, cvs.width, cvs.height);
      g.drawImage(img, 0, 0);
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

/** ドット絵スプライト駒に対応するキーか判定する（街の背景住民 mask==='human' は除く） */
export function hasPixelSprite(key: string): boolean {
  if (Object.hasOwn(PIXEL_SPRITES, key)) return true;
  const look = readLook(key);
  return !!look && look.mask !== 'human';
}

const _camPos = new THREE.Vector3();
const _objPos = new THREE.Vector3();

/** ドット絵の立ち駒メッシュを生成する（3D台座グループへそのまま追加できる） */
export function buildPixelSpriteMesh(key: string): THREE.Mesh {
  const isNamed = Object.hasOwn(PIXEL_SPRITES, key);
  const spec = isNamed ? PIXEL_SPRITES[key]! : MADE_SPRITE;
  const tex = isNamed ? namedTexture(key, spec) : madeTexture(readLook(key)!);

  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    alphaTest: 0.5,
    roughness: 0.94,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  const depthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: tex,
    alphaTest: 0.5,
  });

  const mesh = new THREE.Mesh(PLANE_NORM, mat);
  mesh.customDepthMaterial = depthMat;
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  mesh.scale.set(spec.height * (spec.w / spec.h), spec.height, 1);
  mesh.position.y = 0.005;

  mesh.onBeforeRender = (_renderer, _scene, camera) => {
    if (!(camera as THREE.PerspectiveCamera).isPerspectiveCamera) return;
    const parent = mesh.parent;
    if (!parent) return;
    _camPos.setFromMatrixPosition(camera.matrixWorld);
    _objPos.setFromMatrixPosition(parent.matrixWorld);

    const e = parent.matrixWorld.elements;
    const parentYaw = Math.atan2(e[8]!, e[10]!);
    const yawToCam = Math.atan2(_camPos.x - _objPos.x, _camPos.z - _objPos.z);
    mesh.rotation.y = yawToCam - parentYaw;

    const ce = camera.matrixWorld.elements;
    const screenX = e[8]! * ce[0]! + e[9]! * ce[1]! + e[10]! * ce[2]!;
    if (Math.abs(screenX) > 0.24) {
      const wantDir = screenX > 0 ? 1 : -1;
      mesh.geometry = wantDir !== spec.dir ? PLANE_FLIP : PLANE_NORM;
    } else {
      mesh.geometry = PLANE_NORM;
    }
  };

  return mesh;
}

/** 起動時にドット絵スプライト全種を先読みする */
export function preloadPixelSprites(): void {
  if (typeof Image === 'undefined') return;
  for (const [id, spec] of Object.entries(PIXEL_SPRITES)) loadRaw(id, spec.url, () => {});
  loadRaw(MADE_KEY, MADE_SPRITE.url, () => {});
}
preloadPixelSprites();

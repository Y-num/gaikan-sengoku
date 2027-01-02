/**
 * 頭のかぶり物。人の目鼻は作らない。兜の面頬、深い頭巾、襟巻き、前髪で顔をおおい、形と素材だけで人物を見分ける。
 * 大きな原型（中心は y=HY）で組み、figures.ts の head が体に合う大きさへ縮める。
 */
import * as THREE from 'three';
import { Builder, ball, box, horn, mixColor, ring, rnd, type Finish, type V3 } from './kit';

export const HY = 1.33;
type B = Builder;

export interface AnimeFaceOpt {
  skin?: string;
  eye: string;
  brow?: string;
  /** 瞳の形：sharp=鋭い釣り目(ノア)、lively=ぱっちりアーチ目(スワロー)、cool=知的な細目(メルキオラ) */
  style?: 'sharp' | 'lively' | 'cool';
  fem?: boolean;
  blush?: boolean;
  mouth?: 'grin' | 'open' | 'smirk' | 'firm';
  scar?: boolean;
  glasses?: string;
}

/** 滑らかなアニメ頭部の曲面メッシュ。頬から顎先へシャープに絞ったV字輪郭と控えめな鼻筋を作る */
function animeHeadGeo(fem: boolean, skinHex: string, blush: boolean): THREE.BufferGeometry {
  const n = 64;
  const m = 40;
  const w = fem ? 0.94 : 0.98;
  const chinY = fem ? -0.245 : -0.262;
  const topY = 0.31;
  const pos: number[] = [];
  const col: number[] = [];
  const sh: number[] = [];
  const idx: number[] = [];
  const base = new THREE.Color(skinHex);
  const shadow = new THREE.Color(mixColor(skinHex, '#b8765c', 0.28));
  const cheek = new THREE.Color('#f08b84');
  const tmp = new THREE.Color();

  const surface = (a: number, t: number): V3 => {
    const y = chinY + (topY - chinY) * t;
    // 上半分は丸い頭蓋、下半分はアニメ調に頬から顎先へすっと細く絞る
    let rx: number;
    let rz: number;
    let zShift = 0;
    if (y >= 0.04) {
      const u = Math.min(1, (y - 0.04) / (topY - 0.04));
      const dome = Math.sqrt(Math.max(0.001, 1 - u * u));
      rx = 0.252 * w * dome;
      rz = 0.262 * dome;
      zShift = -0.012 * u;
    } else {
      // y: 0.04 -> chinY (v: 0 -> 1)
      const v = Math.min(1, (0.04 - y) / (0.04 - chinY));
      // 横幅は頬から顎先へシャープにV字収束
      const jawTaper = 1 - 0.84 * Math.pow(v, fem ? 1.52 : 1.62);
      const backTaper = 1 - 0.72 * Math.pow(v, 1.45);
      const front = Math.max(0, Math.cos(a));
      rx = 0.252 * w * jawTaper;
      rz = 0.262 * (front > 0 ? 1 - 0.42 * Math.pow(v, 1.85) : backTaper);
      // 顎先を正面側(+z)へ出して美しい横顔ラインを作る
      zShift = 0.055 * Math.pow(v, 1.25) * (0.4 + 0.6 * front);
    }
    // 顔正面は球面より少しフラットにしてアニメ顔の瞳・口が歪まず乗るようにする
    const frontFlat = Math.cos(a) > 0 ? 1 - 0.075 * Math.pow(Math.cos(a), 2) : 1;
    let x = Math.sin(a) * rx;
    let z = Math.cos(a) * rz * frontFlat + zShift;
    // 控えめでシャープなアニメ鼻筋
    const nose = Math.exp(-((a / 0.11) ** 2) - (((y + 0.068) / 0.048) ** 2)) * (fem ? 0.021 : 0.026);
    const bridge = Math.exp(-((a / 0.09) ** 2) - (((y + 0.035) / 0.055) ** 2)) * 0.012;
    if (Math.abs(a) < 0.4) z += nose + bridge;
    return [x, HY + y, z];
  };

  for (let j = 0; j <= m; j++) {
    const t = j / m;
    const y = chinY + (topY - chinY) * t;
    for (let i = 0; i <= n; i++) {
      const a = ((i / n) - 0.5) * Math.PI * 2;
      const p = surface(a, t);
      pos.push(p[0], p[1], p[2]);

      tmp.copy(base);
      // 首元・顎下の自然なアニメ影
      const under = Math.max(0, Math.min(1, (-0.15 - y) / 0.12));
      if (under > 0) tmp.lerp(shadow, under * 0.55);
      // 頬の血色・チーク
      if (blush && Math.cos(a) > 0.4) {
        const bx = Math.abs(Math.abs(a) - 0.52) / 0.24;
        const by = Math.abs(y + 0.072) / 0.045;
        const bk = Math.max(0, 1 - Math.hypot(bx, by));
        if (bk > 0) tmp.lerp(cheek, bk * 0.36);
      }
      col.push(tmp.r, tmp.g, tmp.b);
      sh.push(0.95 - under * 0.1);
    }
  }
  for (let j = 0; j < m; j++) {
    for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i;
      idx.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('shade', new THREE.Float32BufferAttribute(sh, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** 顔面に密着する薄い押し出しポリゴン（アニメ調のアイライン・白目・口元デカール） */
function decal(pts: readonly (readonly [number, number])[], depth = 0.008) {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -depth / 2);
}

/** 2D立ち絵に合わせたアニメ調の立体顔 */
export function animeFace(b: B, o: AnimeFaceOpt) {
  const skin = o.skin ?? '#f0c4a2';
  const fem = !!o.fem;
  const style = o.style ?? (fem ? 'lively' : 'sharp');
  const w = fem ? 0.94 : 0.98;
  const ink = '#19141c';
  const browCol = o.brow ?? ink;

  // 1. なめらかなV字輪郭の頭部＋両耳
  b.add(animeHeadGeo(fem, skin, o.blush ?? fem), '', {}, 'skin');
  b.pair(ball(1, 14), mixColor(skin, '#d89b7c', 0.16), { at: [0.246 * w, HY - 0.032, -0.005], size: [0.032, 0.062, 0.04], rot: [0, -0.22, -0.08] }, 'skin');

  // 2. 立ち絵の画風に合わせた横長アニメ瞳（上まぶたで虹彩上部を少し切り取り、びっくり目を防ぐ）
  const ey = HY - (fem ? 0.024 : 0.018);
  const ex = (fem ? 0.106 : 0.108) * w;
  const ew = style === 'lively' ? 0.058 : style === 'cool' ? 0.056 : 0.058;
  const eh = style === 'lively' ? 0.041 : style === 'cool' ? 0.025 : 0.028;
  const slant = style === 'sharp' ? 0.13 : style === 'cool' ? 0.04 : 0.05;
  const irisHi = mixColor(o.eye, '#ffffff', 0.48);

  // 顔表面のZ位置（y=-0.02付近では z≒0.246 at center, z≒0.226 at x=0.108）
  const ez = 0.229;
  const ry = 0.31;
  const putPair = (geo: THREE.BufferGeometry, col: string, dz: number, fin: Finish, dx = 0, dy = 0) => {
    b.pair(geo, col, { at: [ex + dx + Math.sin(ry) * dz, ey + dy, ez + Math.cos(ry) * dz], rot: [0, ry, 0] }, fin);
  };

  // 白目（b.pair で左右完全対称に配置：内目頭 x<0 が低く、外目尻 x>0 が高いシャープなアニメ目）
  const sl = slant * eh;
  putPair(
    decal([
      [-ew, -eh * 0.32 - sl * 0.45],
      [-ew * 0.45, eh * 0.8 - sl * 0.3],
      [ew * 0.45, eh * 0.9 + sl * 0.5],
      [ew, eh * 0.2 + sl],
      [ew * 0.52, -eh * 0.84 + sl * 0.3],
      [-ew * 0.5, -eh * 0.8 - sl * 0.2],
    ], 0.012),
    '#faf8f5',
    0.002,
    'skin',
  );

  // 虹彩・下部ハイライト・瞳孔（左右対称）
  const iw = ew * (fem ? 0.68 : 0.58);
  const ih = eh * 0.88;
  b.pair(
    ball(1, 18),
    o.eye,
    { at: [ex - 0.004 + Math.sin(ry) * 0.007, ey - eh * 0.04, ez + Math.cos(ry) * 0.007], size: [iw, ih, 0.01], rot: [0, ry, 0] },
    'gloss',
  );
  b.pair(
    ball(1, 14),
    irisHi,
    { at: [ex - 0.004 + Math.sin(ry) * 0.01, ey - eh * 0.32, ez + Math.cos(ry) * 0.01], size: [iw * 0.72, ih * 0.44, 0.008], rot: [0, ry, 0] },
    'gloss',
  );
  b.pair(
    ball(1, 14),
    '#15111b',
    { at: [ex - 0.004 + Math.sin(ry) * 0.012, ey - eh * 0.02, ez + Math.cos(ry) * 0.012], size: [iw * 0.44, ih * 0.54, 0.008], rot: [0, ry, 0] },
    'matte',
  );

  // キャッチライトは左右とも左上(+x, +y)に入れて視線を一致させる
  for (const s of [1, -1] as const) {
    const rSide = s * ry;
    b.add(
      ball(fem ? 0.011 : 0.0085, 10),
      '#ffffff',
      { at: [s * (ex - 0.004) + 0.013 + Math.sin(rSide) * 0.017, ey + eh * 0.26, ez + Math.cos(rSide) * 0.017] },
      'glow',
    );
    if (fem) {
      b.add(
        ball(0.0055, 8),
        '#ffffff',
        { at: [s * (ex - 0.004) - 0.012 + Math.sin(rSide) * 0.017, ey - eh * 0.34, ez + Math.cos(rSide) * 0.017] },
        'glow',
      );
    }
  }

  // 太主線の上まつ毛（左右対称のキリッとしたGペン黒アイライン）
  putPair(
    decal([
      [-ew * 1.04, -eh * 0.1 - sl * 0.4],
      [-ew * 0.5, eh * 0.96 - sl * 0.3],
      [ew * 0.52, eh * 1.06 + sl * 0.5],
      [ew * (fem ? 1.18 : 1.12), eh * (fem ? 0.48 : 0.36) + sl * 1.1],
      [ew * 0.96, eh * 0.06 + sl * 0.8],
      [ew * 0.45, eh * 0.68 + sl * 0.4],
      [-ew * 0.48, eh * 0.62 - sl * 0.25],
    ], 0.014),
    ink,
    0.01,
    'matte',
  );

  // 眉（左右対称：眉頭が低く眉尻がきりっと上がる）
  const browInnerY = style === 'sharp' ? eh * 1.1 : style === 'cool' ? eh * 1.48 : eh * 1.42;
  const browMidY = style === 'sharp' ? eh * 1.72 : style === 'cool' ? eh * 1.85 : eh * 1.92;
  const browOuterY = style === 'sharp' ? eh * 2.08 : style === 'cool' ? eh * 1.56 : eh * 1.5;
  putPair(
    decal([
      [-ew * 0.98, browInnerY],
      [-ew * 0.08, browMidY + 0.008],
      [ew * 1.08, browOuterY + 0.005],
      [ew * 1.02, browOuterY - 0.007],
      [-ew * 0.08, browMidY - 0.006],
      [-ew * 0.95, browInnerY - 0.011],
    ], 0.012),
    browCol,
    0.012,
    'matte',
  );

  // 3. 左頬の傷跡（ノア）— フラットな細い傷線
  if (o.scar) {
    b.add(
      decal([[-0.004, 0.038], [0.004, 0.038], [0.018, -0.038], [0.011, -0.038]], 0.008),
      '#9e5544',
      { at: [-0.135, HY - 0.112, 0.214], rot: [0.12, -0.46, 0.28] },
      'matte',
    );
  }

  // 4. 口元（顔表面にフラットに密着させ、飛び出しを防ぐ！）
  // y = HY - 0.155 付近の顔正面中央 z は約 0.242
  const my = HY - (fem ? 0.148 : 0.154);
  const mz = 0.241;
  if (o.mouth === 'grin') {
    // ニヤリと片頬を上げたシャープな白い歯の笑み（ノア）
    const outer = decal([
      [0.048, -0.002], [0.005, -0.014], [-0.048, -0.006], [-0.068, 0.02], [-0.01, 0.007],
    ], 0.01);
    const teeth = decal([
      [0.038, -0.001], [0.004, -0.01], [-0.043, -0.003], [-0.059, 0.015], [-0.008, 0.004],
    ], 0.011);
    b.add(outer, ink, { at: [0, my, mz], rot: [0.18, 0, 0] }, 'matte');
    b.add(teeth, '#faf8f4', { at: [0, my, mz + 0.002], rot: [0.18, 0, 0] }, 'gloss');
  } else if (o.mouth === 'open') {
    // 明るく可愛いアニメ開口スマイル（スワロー）
    const rim = decal([
      [-0.042, 0.014], [0, 0.011], [0.042, 0.014], [0.032, -0.016], [0, -0.025], [-0.032, -0.016],
    ], 0.009);
    const inside = decal([
      [-0.035, 0.009], [0, 0.007], [0.035, 0.009], [0.026, -0.013], [0, -0.02], [-0.026, -0.013],
    ], 0.01);
    const fang = decal([
      [-0.032, 0.01], [0.032, 0.01], [0.024, 0.004], [-0.024, 0.004],
    ], 0.011);
    b.add(rim, ink, { at: [0, my, mz - 0.003], rot: [0.2, 0, 0] }, 'matte');
    b.add(inside, '#dc5b66', { at: [0, my, mz - 0.001], rot: [0.2, 0, 0] }, 'skin');
    b.add(fang, '#faf8f5', { at: [0, my, mz], rot: [0.2, 0, 0] }, 'gloss');
  } else if (o.mouth === 'smirk') {
    // 繊細な皮肉笑みライン（メルキオラ）
    b.add(
      decal([[0.042, -0.001], [0.0, -0.008], [-0.052, 0.008], [-0.048, 0.014], [0.0, -0.002], [0.044, 0.005]], 0.008),
      '#4a2a30',
      { at: [0, my, mz], rot: [0.16, 0, 0] },
      'matte',
    );
  } else {
    b.add(
      decal([[-0.038, 0.002], [0, -0.003], [0.038, 0.002], [0.038, -0.004], [0, -0.009], [-0.038, -0.004]], 0.008),
      '#4a2a30',
      { at: [0, my, mz], rot: [0.16, 0, 0] },
      'matte',
    );
  }

  // 5. 繊細な細フレーム丸眼鏡（メルキオラ：曇りガラスを入れず瞳をクリアに見せ、斜めのレンズ反射ハイライトを添える）
  if (o.glasses) {
    for (const s of [1, -1] as const) {
      const gx = s * 0.104;
      const gy = ey - 0.006;
      const gz = ez + 0.042;
      b.add(ring(0.074, 0.0048, Math.PI * 2, 30), o.glasses, { at: [gx, gy, gz], rot: [0, s * 0.18, 0] }, 'metal');
      // レンズ表面のシャープな白い斜め反射ライン
      b.add(box(0.038, 0.005, 0.002, 0.001), '#ffffff', { at: [gx + 0.02, gy + 0.024, gz + 0.002], rot: [0, s * 0.18, 0.65] }, 'glow');
      b.add(horn([[gx + s * 0.072, gy + 0.006, gz - 0.008], [s * 0.245, gy + 0.012, 0.02]], 0.0042, { tip: 0.85, seg: 6 }), o.glasses, {}, 'metal');
    }
    b.add(horn([[-0.032, ey - 0.002, ez + 0.048], [0, ey + 0.008, ez + 0.053], [0.032, ey - 0.002, ez + 0.048]], 0.0045, { tip: 1, seg: 6 }), o.glasses, {}, 'metal');
  }
}
const BRASS = '#c8994a';
/** 顔のあるはずの所の影。真っ黒な穴に見えないよう、暗い茶にする */
const SHADE = '#211a18';

/** 頭を包む面の上の1点。a は正面からの角度、y は中心からの高さ。snout は口元の突き出し */
export interface Form { snout: number; /** 突き出しの高さと、縦・横の広がり */ at: number; tall: number; wide: number; k: number }
export const form = (o: Partial<Form> = {}): Form => ({ snout: 0.05, at: -0.08, tall: 0.22, wide: 0.3, k: 1, ...o });
const point = (f: Form, a: number, y: number, lift: number): V3 => {
  const r = (y > 0.05 ? 0.31 * Math.sqrt(Math.max(0, 1 - ((y - 0.05) / 0.33) ** 2)) : 0.31 - 0.055 * ((0.05 - y) / 0.41) ** 2) * f.k + lift;
  return [Math.sin(a) * r, HY + y * f.k, Math.cos(a) * r * 1.05 + f.snout * Math.exp(-((a / f.wide) ** 2) - ((y - f.at) / f.tall) ** 2)];
};
/** 面に沿った布や板。map は 0..1 の2つの値から、角度・高さ・浮かせる量を返す */
function wrap(f: Form, n: number, m: number, map: (s: number, t: number) => readonly [number, number, number]) {
  const pos: number[] = []; const idx: number[] = [];
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) pos.push(...point(f, ...map(i / n, j / m)));
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; idx.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** ふちへ向けて薄くなる厚み */
const edge = (s: number, t: number, k: number) => Math.min(1, k * Math.min(s, 1 - s, t, 1 - t));
/** 面に沿った帯。点は [角度, 高さ] */
function band(b: B, f: Form, pts: readonly (readonly [number, number])[], w: number, c: string, fin: Finish, lift: number, both = false, taper = false) {
  const c2 = new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x * 0.31, y)));
  for (const q of both ? [1, -1] : [1]) b.add(wrap(f, 24, 6, (s, t) => { const p = c2.getPoint(s); const d = c2.getTangent(s); const k = w * (t - 0.5) * (taper ? Math.sin(Math.PI * Math.min(1, s * 0.94 + 0.03)) ** 0.6 : 1); return [(q * (p.x - d.y * k)) / 0.31, p.y + d.x * k, lift * (0.35 + 0.65 * Math.sin(Math.PI * t))]; }), c, {}, fin);
}

export interface Helm { steel: string; trim?: string; form?: Partial<Form>; /** のぞき穴。角度と高さの並び */ slit?: readonly (readonly [number, number])[]; gap?: number; /** 縦の割れ目 */ split?: boolean; /** 正面の飾り筋 */ ridge?: boolean; /** 息抜きの穴 */ holes?: boolean }
/** 面頬の下りた兜 */
export function helm(b: B, o: Helm): Form {
  const f = form(o.form); const trim = o.trim ?? BRASS; const slit = o.slit ?? [[0.07, 0.028], [0.36, 0.034], [0.72, 0.03]]; const gap = o.gap ?? 0.034; const deep = mixColor(o.steel, '#15161d', 0.25);
  b.add(wrap(f, 64, 40, (s, t) => [(s - 0.5) * Math.PI * 2, t < 0.5 ? -0.35 + 0.8 * t : 0.05 + 0.33 * Math.sin((t - 0.5) * Math.PI), 0]), deep, {}, 'metal');
  b.add(wrap(f, 44, 26, (s, t) => { const a = (s - 0.5) * 2.5; return [a, -0.33 + 0.05 * (a / 1.25) ** 2 + (0.47 - 0.07 * (a / 1.25) ** 2) * t, 0.016 * edge(s, t, 16)]; }), o.steel, {}, 'metal');
  band(b, f, [[-1.25, 0.1], [-0.6, 0.145], [0, 0.16], [0.6, 0.145], [1.25, 0.1]], 0.026, trim, 'metal', 0.026); band(b, f, [[-3.14, -0.335], [-1.3, -0.33], [0, -0.335], [1.3, -0.33], [3.14, -0.335]], 0.034, trim, 'metal', 0.022);
  if (o.ridge ?? true) band(b, f, [[0, 0.37], [0.0001, 0.2], [0, 0.07]], 0.03, trim, 'metal', 0.03);
  band(b, f, slit, gap + 0.026, trim, 'metal', 0.019, true, true); band(b, f, slit, gap, '#0b0a0d', 'matte', 0.027, true, true);
  if (o.split) { band(b, f, [[0, 0.03], [0.0001, -0.12], [0, -0.3]], 0.05, trim, 'metal', 0.019); band(b, f, [[0, 0.035], [0.0001, -0.12], [0, -0.3]], 0.026, '#0b0a0d', 'matte', 0.028); }
  if (o.holes ?? !o.split) for (const s of [1, -1]) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) b.add(ball(0.0095, 8), '#0b0a0d', { at: point(f, s * (0.26 + i * 0.13 + (j % 2) * 0.06), -0.1 - j * 0.05, 0.015) }, 'matte');
  for (const s of [1, -1]) { b.add(ball(0.034, 14), trim, { at: point(f, s * 1.3, 0.05, 0.012), size: [0.6, 1, 1] }, 'metal'); for (let i = 0; i < 4; i++) b.add(ball(0.0095, 8), trim, { at: point(f, s * (0.3 + i * 0.28), 0.105 - i * 0.004, 0.018) }, 'metal'); }
  return f;
}
/** 顔の影。頭巾や帽子の奥に置く */
export const shade = (b: B) => b.add(ball(1, 28), SHADE, { at: [0, HY - 0.01, -0.02], size: [0.265, 0.32, 0.27] }, 'cloth');
/** 鼻の上まで引き上げた襟巻き */
export function scarf(b: B, c: string, o: { top?: number; k?: number; tail?: boolean } = {}) {
  const f = form({ snout: 0.045, at: -0.1, tall: 0.12, wide: 0.34, k: 0.97 }); const top = (o.top ?? 0) + 0.035;
  b.add(wrap(f, 60, 34, (s, t) => { const a = (s - 0.5) * Math.PI * 2; const e = Math.abs(a) / Math.PI; const y = -0.4 + (0.4 + top - 0.05 * e - 0.012 * Math.cos(a * 2)) * t; const fold = Math.sin(t * 20 - Math.abs(a) * 1.5 + Math.sin(a * 2 + 1) * 0.7); return [a, y, 0.01 + 0.017 * fold * (1 - 0.5 * t) - 0.036 * (1 - t) ** 1.2]; }), c, {}, 'cloth');
  for (let i = 0; i < 2; i++) b.add(ring(0.215 + i * 0.075, 0.066 - i * 0.004, Math.PI * 2, 40), i ? mixColor(c, '#15161d', 0.14) : c, { at: [0, HY - 0.38 - i * 0.07, 0.0], rot: [Math.PI / 2 - 0.16 + i * 0.1, 0.07 - i * 0.12, 0], size: [1, 0.98, 1] }, 'cloth');
  if (o.tail) b.add(horn([[0.2, HY - 0.36, -0.2], [0.34, HY - 0.5, -0.42], [0.36, HY - 0.85, -0.5]], 0.1, { flat: 0.25, tip: 0.6, seg: 14 }), c, {}, 'cloth');
}
/** 深い頭巾。ふちを前へ張り出して、顔を影に沈める */
export function cowl(b: B, c: string, o: { trim?: string; lining?: string; k?: number; peak?: number } = {}) {
  const n = 56; const m = 24; const r = 0.345 * (o.k ?? 1); const peak = o.peak ?? 0.09;
  const at = (i: number, t: number, lift: number): V3 => { const a = (i / n) * Math.PI * 2; const u = Math.sin(a); const q0 = u > 0 ? 0.86 - 0.1 * u : 0.86 + 0.34 * -u; const q = q0 + (Math.PI - q0) * t; const out = Math.max(0, 1 - t * 3.2); const R = (r + lift) * (1 + 0.012 * Math.sin(a * 7 + t * 5) * (1 - t)); return [Math.cos(a) * Math.sin(q) * R * 1.02, HY + 0.02 + u * Math.sin(q) * R * 1.12 + Math.max(0, u) ** 3 * peak * (1 - Math.abs(t - 0.3)) * 0.6, Math.cos(q) * R * 1.05 - 0.02 + out * (0.075 + 0.05 * Math.max(0, u))]; };
  const make = (t0: number, t1: number, rows: number, lift: (t: number) => number) => { const pos: number[] = []; const idx: number[] = []; for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) pos.push(...at(i, t0 + ((t1 - t0) * j) / rows, lift(j / rows))); for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; idx.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  b.add(make(0, 1, m, () => 0), c, {}, 'cloth'); b.add(make(0.005, 0.5, 10, () => -0.014), o.lining ?? mixColor(c, '#15161d', 0.55), {}, 'cloth'); b.add(make(-0.012, 0.055, 5, (t) => 0.012 * Math.sin(Math.PI * t)), o.trim ?? mixColor(c, '#15161d', 0.2), {}, o.trim ? 'silk' : 'cloth');
  b.add(horn([[0, HY + 0.3, -0.16], [0, HY + 0.28, -0.36], [0.02, HY + 0.08, -0.5]], 0.13, { tip: 0.2, seg: 14 }), c, {}, 'cloth');
}
/** 目の上までかかる前髪。from は生えぎわの高さで、帽子の下では低くする */
export function bangs(b: B, c: string, o: { to?: number; from?: number; n?: number; tip?: string } = {}) {
  const n = o.n ?? 19; const top = o.from ?? 0.34; const under = top < 0.2; const f = form({ snout: 0.01 }); const to = (o.to ?? -0.03) - 0.012; b.add(wrap(f, 40, 14, (s, t) => { const a = (s - 0.5) * 2.5; return [a, to - 0.03 + 0.008 * Math.sin(a * 11) + (top - to + 0.03) * t, 0.006 + 0.022 * (1 - t)]; }), mixColor(c, '#15161d', 0.22), {}, 'hair');
  for (let i = 0; i < n; i++) { const a = (i / (n - 1) - 0.5) * 2.5; const e = (rnd(i, 3) - 0.5) * 0.3 + 0.1; const y = to - 0.02 - 0.055 * rnd(i, 7) - 0.1 * Math.abs(a / 1.25) ** 2; b.add(horn([point(f, a * (under ? 0.95 : 0.35), top, 0.01), point(f, a * (under ? 1 : 0.8) + e * 0.4, under ? top * 0.7 + y * 0.3 : 0.2, 0.028), point(f, a + e, under ? top * 0.3 + y * 0.7 : 0.07, 0.04), point(f, a + e * 1.7, y, 0.038)], 0.04 + 0.018 * rnd(i, 5), { flat: 0.5, tip: 0.03, seg: 12 }), i % 3 ? c : mixColor(c, '#15161d', 0.12), {}, 'hair', i % 2 ? o.tip : undefined); }
}

/** Look（見た目設計）→ ドット絵。顔グラ64x64と戦闘用SD 52x56を同じ部品から描く */
import type { EyeId, HairId, Look, MouthId } from '../data/looks';
import { Art, arc, mirror, ramp, rotate, smooth, type Pt, type Ramp } from './artist';

export const PORTRAIT = 64;
export const SD_W = 52;
export const SD_H = 56;
const SD_S = 0.58;
const INK = '#1c1226';
const METAL = ramp('#b9c4d6'); const DARKMETAL = ramp('#5d6780'); const WOOD = ramp('#8a5a34'); const GOLD = ramp('#efb844'); const WHITE = ramp('#f6f2ea'); const RED = ramp('#d8343f');

/* ───── 顔の部品（64x64座標・顔の中心x=32） ───── */
const both = (p: Pt[]): Pt[][] => [p, mirror(p)];
const cap = (rx = 19, top = 7, y = 29): Pt[] => arc(32, y, rx, y - top, 180, 360, 18);

interface Hair { back?: Pt[][]; front?: Pt[][]; shine?: boolean }
const HAIR: Record<HairId, Hair> = {
  none: {},
  bald: { front: both([[13, 25], [16.5, 22], [18, 30], [17, 38], [13.5, 35]]) },
  wild: {
    back: [[[14, 46], [6, 42], [10, 36], [2, 29], [10, 26], [4, 15], [14, 16], [14, 5], [24, 9], [31, 0], [36, 8], [48, 3], [48, 13], [60, 13], [54, 22], [62, 28], [54, 34], [58, 42], [50, 46]]],
    front: [[...cap(20, 7), [53, 42], [48, 35], [47, 26], [43, 35], [40, 24], [36, 33], [32, 21], [28, 34], [25, 24], [21, 36], [17, 27], [16, 35], [11, 42]]], shine: true,
  },
  spiky: {
    back: [[[14, 40], [7, 36], [11, 30], [3, 22], [12, 20], [7, 8], [18, 11], [20, 0], [28, 7], [37, -1], [40, 8], [52, 3], [51, 14], [61, 17], [53, 25], [58, 33], [50, 40]]],
    front: [[...cap(19.5, 8), [51, 36], [47, 25], [43, 28], [41, 19], [36, 25], [33, 17], [28, 26], [25, 18], [21, 28], [18, 23], [13, 36]]], shine: true,
  },
  short: {
    back: [smooth([[12, 40], [11, 22], [20, 7], [32, 4], [44, 7], [53, 22], [52, 40], [44, 46], [20, 46]])],
    front: [[...cap(20, 6), [52, 39], [48, 33], [47, 24], [42, 31], [37, 24], [31, 31], [24, 23], [20, 32], [17, 25], [16, 34], [12, 39]]], shine: true,
  },
  shaggy: {
    back: [[[13, 48], [6, 44], [10, 36], [6, 24], [12, 12], [22, 5], [32, 3], [43, 5], [53, 12], [58, 25], [54, 36], [58, 45], [50, 48]]],
    front: [[...cap(20.5, 6), [53, 43], [49, 35], [46, 40], [44, 29], [38, 34], [35, 25], [30, 40], [26, 31], [22, 42], [19, 32], [16, 41], [11, 45]]], shine: true,
  },
  sweep: {
    back: [smooth([[12, 52], [9, 34], [12, 15], [24, 5], [40, 5], [52, 15], [55, 34], [54, 54], [44, 58], [20, 57]])],
    front: [[...cap(20, 6), [54, 50], [48, 46], [47, 30], [43, 21], [34, 16], [31, 26], [24, 32], [19, 34], [17, 44], [12, 50]]], shine: true,
  },
  ponytail: {
    back: [smooth([[42, 8], [54, 4], [63, 14], [63, 34], [58, 54], [56, 40], [55, 26], [46, 18]]), smooth([[12, 40], [11, 22], [20, 7], [32, 4], [44, 7], [53, 22], [52, 40], [44, 44], [20, 44]])],
    front: [[...cap(19.5, 6), [52, 50], [48, 44], [47, 27], [42, 30], [39, 22], [34, 29], [30, 20], [26, 30], [22, 23], [18, 30], [16, 45], [12, 51]]], shine: true,
  },
  long: {
    back: [smooth([[7, 64], [6, 46], [9, 20], [20, 6], [32, 3], [44, 6], [55, 20], [58, 46], [58, 66], [32, 68]])],
    front: [[...cap(20, 6), [54, 52], [49, 48], [47, 32], [43, 22], [35, 15], [32, 25], [28, 16], [21, 23], [17, 33], [15, 48], [10, 52]]], shine: true,
  },
  hime: {
    back: [smooth([[7, 66], [8, 40], [9, 20], [20, 6], [32, 3], [44, 6], [55, 20], [56, 40], [57, 66], [32, 68]])],
    front: [[...cap(20, 6), [53, 50], [47, 50], [46, 28], [41, 27.5], [40, 29], [36, 27.5], [33, 29], [29, 27.5], [25, 29], [22, 27.5], [18, 28.5], [17, 50], [11, 50]]], shine: true,
  },
  side: {
    back: [smooth([[12, 14], [2, 12], [-2, 28], [3, 52], [9, 58], [8, 40], [13, 26]]), smooth([[12, 42], [11, 22], [20, 7], [32, 4], [44, 7], [53, 22], [53, 44], [44, 48], [20, 46]])],
    front: [[...cap(20, 6), [53, 48], [48, 42], [47, 29], [42, 32], [38, 21], [33, 17], [27, 28], [21, 32], [17, 28], [15, 42], [11, 40]]], shine: true,
  },
  updo: {
    back: [smooth([[22, 9], [20, 0], [28, -5], [40, -4], [45, 2], [42, 9]]), smooth([[11, 36], [10, 21], [20, 7], [32, 4], [44, 7], [54, 21], [53, 36], [44, 43], [20, 43]])],
    front: [[...cap(20, 6), [53, 34], [51, 50], [48, 40], [47, 28], [42, 21], [33, 14], [29, 24], [22, 28], [18, 27], [16, 40], [13, 51], [11, 34]]], shine: true,
  },
  veil: {
    front: [[...cap(18, 10), [50, 48], [46, 42], [46, 29], [40, 27], [32, 17], [24, 27], [18, 29], [18, 42], [14, 48]]], shine: false,
  },
  mane: {
    back: [[[10, 62], [2, 56], [6, 48], [-2, 38], [5, 34], [-3, 22], [7, 20], [3, 7], [15, 9], [17, -2], [27, 5], [34, -4], [40, 4], [50, -1], [51, 9], [62, 8], [57, 20], [67, 24], [59, 34], [66, 40], [58, 48], [62, 57], [54, 62]]],
    front: [[...cap(20, 6), [55, 50], [49, 42], [47, 27], [44, 20], [39, 24], [36, 15], [31, 22], [26, 14], [23, 23], [19, 21], [16, 28], [15, 42], [9, 50]]], shine: true,
  },
  slick: {
    back: [smooth([[12, 38], [11, 20], [20, 6], [32, 3], [44, 6], [53, 20], [52, 38], [44, 42], [20, 42]])],
    front: [[...cap(20, 6), [52, 36], [48, 33], [46, 22], [40, 17], [33, 15], [25, 17], [18, 22], [16, 33], [12, 36]]], shine: true,
  },
};

const FACE: Record<Look['build'], Pt[]> = {
  f: smooth([[16.5, 26], [17, 36], [21, 43], [28, 48.5], [32, 50], [36, 48.5], [43, 43], [47, 36], [47.5, 26], [43, 15], [32, 11], [21, 15]]),
  m: smooth([[16.5, 26], [17, 37], [20.5, 44], [27, 50], [32, 51.5], [37, 50], [43.5, 44], [47, 37], [47.5, 26], [43, 14], [32, 10], [21, 14]]),
  big: smooth([[15.5, 26], [16, 38], [18, 46], [25, 52], [32, 53], [39, 52], [46, 46], [48, 38], [48.5, 26], [44, 14], [32, 9], [20, 14]]),
};

/* 目（左目。右目は反転）: k線 w白目 E濃い瞳 e瞳 l明るい瞳 P瞳孔 s肌影 */
const EYES: Record<EyeId, string[]> = {
  big: ['...kkkkkkk..', '.kkkkkkkkkk.', 'kkkEEEEEEkkk', 'k.wEEEEEEwkk', '..wEEPPEEww.', '..wEPPPPEww.', '..wEPPPPEww.', '..weePPeeww.', '..weeeeeeww.', '...ellllew..', '...sllllss..', '....ssss....'],
  soft: ['...kkkkkkk..', '.kkkkkkkkkk.', 'kksEEEEEEskk', 'k.wEEPPEEwk.', '..wEPPPPEww.', '..weePPeeww.', '..weeeeeew..', '...ellllew..', '...ssssss...'],
  sharp: ['k..........', 'kkkkkk.....', '.kkkkkkkkk.', '..kwEEEEwkk', '...wEPPEwwk', '...weePew..', '....llls...', '...........'],
  fierce: ['kk.........', 'kkkkkk.....', '.kkkkkkkkk.', '..wwEEEwwkk', '..wwePewww.', '...wlelww..', '...ksssk...', '...........'],
  narrow: ['...........', '...........', '.kkkkkkkk..', 'kkkkkkkkkk.', '..wEPPEwwkk', '..weePeew..', '...ellew...', '...sssss...'],
  stern: ['...........', 'kkkkkkk....', '.skkkkkkkk.', '..wwEEEwwk.', '..swePews..', '...sssss...', '...........', '...........'],
  glow: ['...........'],
};
const EYE_SD: Record<EyeId, string[]> = {
  big: ['.kkkk.', 'kkkkkk', 'kEPPEw', '.EPPEw', '.eeeew', '.elle.'],
  soft: ['......', '.kkkkk', 'kkEEEk', '.EPPEw', '.eeeew', '.elle.'],
  sharp: ['k.....', 'kkkk..', '.kkkkk', '.EPPwk', '.eeew.', '......'],
  fierce: ['k.....', 'kkkk..', '.kkkkk', '.wEPwk', '.wwew.', '......'],
  narrow: ['......', '......', 'kkkkkk', '.EPPEk', '.eele.', '......'],
  stern: ['......', '.kkkk.', 'kkkkkk', '.wEPw.', '.seew.', '......'],
  glow: ['......'],
};
const MOUTHS: Record<MouthId, string[]> = {
  none: ['.'], flat: ['.kkkkk.'], smile: ['k.....k', '.kkkkk.', '..sss..'], smirk: ['......kk', '.kkkkkk.', '...sss..'],
  frown: ['.kkkkkk.', 'k......k'], grin: ['kkkkkkkkk', '.kwwwwwk.', '..kwwwk..', '...kkk...'], open: ['.kkkkkkk.', '.kwwwwwk.', '..krrrk..', '...krk...', '....k....'],
  fang: ['kkkkkkkkkk', '.kwrrrrwk.', '..krrrrk..', '...kkkk...'], lips: ['..rr.rr..', '.rrkkkrr.', '..rrlrr..'],
};

/** 首から上。sd=true なら小さい版の目鼻を使う */
function headBack(a: Art, L: Look) {
  const h = ramp(L.hairC);
  if (L.extra.includes('moth')) for (const p of both(smooth([[14, 24], [2, 2], [-8, 6], [-6, 26], [2, 34], [-2, 46], [10, 46]]))) { a.fill(a.poly(p), ramp('#c98adf'), { shade: 3 }); }
  if (L.hair === 'veil') a.fill(a.poly(smooth([[4, 68], [7, 40], [9, 18], [20, 3], [32, 0], [44, 3], [55, 18], [57, 40], [60, 68]])), WHITE, { shade: 5 });
  for (const p of HAIR[L.hair].back ?? []) a.fill(a.poly(p), [h[1], h[2], h[2], h[3]], { shade: 0 });
}

function headFront(a: Art, L: Look, sd: boolean) {
  const sk = ramp(L.skin); const h = ramp(L.hairC); const has = (x: Look['extra'][number]) => L.extra.includes(x);
  const shadow = sk[2];
  // 耳
  if (!L.skull && !['hime', 'veil', 'long'].includes(L.hair)) for (const p of both(smooth([[17, 29], [13, 28], [12.5, 34], [15, 39], [18, 39]]))) a.fill(a.poly(p), sk, { shade: 1 });
  const face = a.fill(a.poly(L.skull ? smooth([[14, 26], [16, 36], [21, 40], [22, 49], [32, 52], [42, 49], [43, 40], [48, 36], [50, 26], [44, 12], [32, 8], [20, 12]]) : FACE[L.build]), sk, { shade: sd ? 1 : 3, light: 0 });

  if (L.skull) skullFace(a, L, sd);
  else {
    const hair = HAIR[L.hair].front ?? [];
    // 前髪が額に落とす影
    for (const p of hair) a.flat(a.poly(p.map(([x, y]) => [x + 0.5, y + (sd ? 2 : 3)] as Pt)), shadow, face);
    const brow = L.hair === 'bald' ? ramp('#cfcac4')[2] : L.hairC === '#f4efe6' ? '#b8a488' : h[2];
    const ey = (L.build === 'f' ? 35 : 34) + (sd ? 2 : 0); const ex = L.build === 'f' ? 8 : 7.8;
    const er = ramp(L.eyeC); const lash = L.build === 'f' ? '#2a1420' : INK;
    const pal: Record<string, string> = { k: lash, w: '#ffffff', E: er[2], e: er[1], l: er[0], P: er[3], s: shadow };
    const rows = (sd ? EYE_SD : EYES)[L.eyes];
    if (sd) { a.stamp(rows, 32 - 8.6, ey, pal); a.stamp(rows, 32 + 8.6, ey, pal, true); for (const x of [-8.6, 8.6]) if (L.eyes === 'big' || L.eyes === 'soft') a.dot(Math.round(a.tx(32 + x) - 3) + 2, Math.round(a.ty(ey) - 3) + (L.eyes === 'big' ? 2 : 3), '#ffffff'); }
    else {
      a.stamp(rows, 32 - ex, ey, pal); a.stamp(rows, 32 + ex, ey, pal, true);
      if (L.eyes === 'big' || L.eyes === 'soft') for (const x of [-ex, ex]) { const px = Math.round(32 + x) - 2; const py = Math.round(ey) - (L.eyes === 'big' ? 3 : 2); for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1], [3, 3]] as const) a.dot(px + dx, py + dy, '#ffffff'); }
      else for (const x of [-ex, ex]) a.dot(Math.round(32 + x) - 1, Math.round(ey), '#ffffff');
    }
    // 眉
    const angry = ['sharp', 'fierce', 'stern'].includes(L.eyes); const by = ey - (sd ? 8 : L.build === 'f' ? 8 : 6.5); const thick = !sd && (L.build !== 'f') ? 2 : 1;
    if (!sd || L.build !== 'f') for (const p of both(angry ? [[19, by - 1.5], [24, by - 0.5], [28.5, by + 2]] : [[19.5, by + 1], [23, by - 0.5], [28, by]])) a.line(p, brow, face, thick);
    if (!sd) {
      // 鼻・口・頬
      a.dot(32, 41, sk[2]); a.dot(31, 42, sk[2]); if (L.build !== 'f') { a.dot(33, 39, sk[2]); a.dot(33, 40, sk[2]); a.dot(32, 42, sk[2]); }
      if (has('blush')) for (const x of [18, 41]) for (let i = 0; i < 5; i++) { a.dot(x + i, 41, '#f59a8c', face); if (i % 2) a.dot(x + i, 42, '#f59a8c', face); }
      a.stamp(MOUTHS[L.mouth], 32, L.build === 'big' ? 46.5 : 45.5, { k: '#7a2c34', w: '#ffffff', r: L.mouth === 'lips' ? '#c22858' : '#d8545c', s: shadow, l: '#f07a9c' });
    } else {
      if (has('blush') || L.build === 'f') for (const x of [18.5, 44]) { a.dot(Math.round(a.tx(x)), Math.round(a.ty(41.5)), '#f59a8c', face); a.dot(Math.round(a.tx(x)) + 1, Math.round(a.ty(41.5)), '#f59a8c', face); }
      const mx = Math.floor(a.tx(32)); const my = Math.round(a.ty(45)); if (L.mouth !== 'none') { a.dot(mx - 1, my, '#8a3a40'); a.dot(mx, my, '#8a3a40'); if (['grin', 'fang', 'open'].includes(L.mouth)) { a.dot(mx + 1, my, '#8a3a40'); a.dot(mx - 1, my + 1, '#ffffff'); a.dot(mx, my + 1, '#d8545c'); a.dot(mx + 1, my + 1, '#ffffff'); } }
    }
    faceMarks(a, L, sd, face, sk);
    for (const p of hair) {
      const m = a.fill(a.poly(p), h, { shade: sd ? 2 : 3, light: 1 });
      if (HAIR[L.hair].shine) { // 天使の輪
        const band = a.cut(a.ell(32, 20, 17, 9), a.ell(32, sd ? 23 : 22, 18, 9)); const lit = a.poly([[14, 6], [44, 6], [40, 22], [14, 22]]);
        for (let i = 0; i < band.length; i++) if (band[i] && m[i] && lit[i] && a.px[i] === h[1] && ((i % a.w) % 5 !== 0)) a.px[i] = h[0];
      }
      if (!sd) for (const [x, y] of p) if (y > 14 && y < 27 && x > 17 && x < 47) a.line([[x, y], [x + (x - 32) * -0.12, y - 6]], h[2], m); // 毛束の線
    }
  }
  headGear(a, L, sd, face);
}

function skullFace(a: Art, L: Look, sd: boolean) {
  const b = ramp(L.skin); const g = ramp(L.eyeC);
  for (const p of both(smooth([[18, 28], [23, 25], [29, 29], [29, 35], [24, 38], [18, 35]]))) a.flat(a.poly(p), '#241630');
  for (const x of [24.5, 39.5]) {
    if (sd) { const X = Math.floor(a.tx(x)); const Y = Math.floor(a.ty(31.5)); a.dot(X, Y, g[0]); a.dot(X - 1, Y, g[1]); a.dot(X, Y + 1, g[1]); a.dot(X - 1, Y + 1, g[1]); }
    else { a.flat(a.ell(x, 32, 3.2, 3.2), g[2]); a.flat(a.ell(x, 32, 2.2, 2.2), g[1]); a.flat(a.ell(x - 0.5, 31.5, 1.1, 1.1), '#ffffff'); }
  }
  a.flat(a.poly([[32, 36], [29.5, 41], [34.5, 41]]), '#241630');
  a.flat(a.poly([[23, 44], [41, 44], [40, 48], [24, 48]]), '#fffaf0');
  a.line([[23, 46], [41, 46]], b[3]); for (let x = 25; x <= 40; x += sd ? 5 : 3) a.line([[x, 44], [x, 48]], b[3]);
  if (!sd) { a.line([[40, 12], [37, 17], [40, 20], [38, 24]], b[2]); a.line([[20, 40], [23, 42]], b[2]); a.line([[44, 40], [41, 42]], b[2]); }
}

function faceMarks(a: Art, L: Look, sd: boolean, face: Uint8Array, sk: Ramp) {
  for (const e of L.extra) switch (e) {
    case 'wrinkles': if (!sd) { a.line([[22, 40], [26, 43]], sk[2], face); a.line([[42, 40], [38, 43]], sk[2], face); a.line([[27, 21], [37, 21]], sk[2], face); a.line([[28, 18], [36, 18]], sk[2], face); } break;
    case 'scar': case 'browscar': a.line([[21, 24], [24, 30]], '#b0584c', face); a.line([[24, 38], [26, 43]], '#b0584c', face); break;
    case 'warpaint': for (const p of both([[18, 41], [26, 43]])) { a.line(p, '#e2453a', face, sd ? 1 : 2); } if (!sd) a.line([[32, 13], [32, 20]], '#e2453a', face, 2); break;
    case 'foxmarks': for (const p of both([[18.5, 40], [23, 41]])) a.line(p, '#e2453a', face); if (!sd) for (const p of both([[19, 43], [23, 43]])) a.line(p, '#e2453a', face); a.flat(a.ell(32, 25, 1.6, 2), '#e2453a', face); break;
    case 'mole': if (!sd) { a.dot(39, 45, '#5a2030'); a.dot(40, 45, '#5a2030'); } break;
    case 'stubble': if (!sd) for (let x = 24; x < 41; x += 2) for (let y = 47; y < 51; y += 2) a.dot(x + (y % 4 ? 1 : 0), y, sk[2], face); break;
    case 'beard': { const w = ramp('#e9e5de'); a.fill(a.poly(smooth([[15.5, 35], [18, 41], [25, 42], [32, 40], [39, 42], [46, 41], [48.5, 35], [49, 48], [42, 58], [32, 64], [22, 58], [15, 48]])), w, { shade: sd ? 2 : 4 }); if (!sd) { a.line([[27, 47], [32, 46], [37, 47]], '#7a4038'); a.line([[25, 51], [27, 58]], w[2]); a.line([[32, 51], [32, 60]], w[2]); a.line([[39, 51], [37, 58]], w[2]); } break; }
    case 'mustache': { const h = ramp(L.hairC); a.fill(a.poly(smooth([[32, 42], [38, 41.5], [45, 45], [47, 41], [44, 47.5], [37, 46.5], [32, 45], [27, 46.5], [20, 47.5], [17, 41], [19, 45], [26, 41.5]])), h, { shade: 1 }); break; }
    case 'mask': { const m = ramp(L.extra.includes('hood') ? L.main : L.sub); a.fill(a.poly([[15.5, 38], [24, 40.5], [32, 39], [40, 40.5], [48.5, 38], [47, 47], [38, 53], [32, 54], [26, 53], [17, 47]]), m, { shade: sd ? 1 : 3 }); if (!sd) { a.line([[22, 45], [30, 47]], m[2]); a.line([[42, 45], [34, 47]], m[2]); } break; }
    case 'glasses': for (const x of [24.2, 39.8]) { if (sd) continue; const ring = a.cut(a.ell(x, 35, 7.2, 6), a.ell(x, 35, 6.1, 4.9)); a.flat(ring, '#4a3a6a'); a.line([[x - 4, 33], [x - 2, 31]], '#ffffff'); } if (!sd) a.line([[31, 34], [33, 34]], '#4a3a6a'); else { a.line([[17, 38], [29, 38]], '#e8d8ff', face); a.line([[35, 38], [47, 38]], '#e8d8ff', face); } break;
    case 'eyepatch': a.fill(a.poly([[33, 29], [47, 28], [46, 38], [40, 41], [34, 37]]), ramp('#2c2430'), { shade: 1 }); break;
  }
}

function headGear(a: Art, L: Look, sd: boolean, face: Uint8Array) {
  const t = ramp(L.trim); const m = ramp(L.main); const s = ramp(L.sub); const h = ramp(L.hairC); const sh = sd ? 1 : 3;
  const ears = (p: Pt[], q: Pt[], inner: string) => { for (const e of both(p)) a.fill(a.poly(e), h, { shade: sh }); for (const e of both(q)) a.flat(a.poly(e), inner); };
  for (const e of L.extra) switch (e) {
    case 'headband': { const c = L.outfit === 'plain' ? m : s; a.fill(a.poly([[13, 21], [22, 18], [32, 17], [42, 18], [51, 21], [51, 26], [42, 23], [32, 22], [22, 23], [13, 26]]), c, { shade: 1 }); a.fill(a.poly([[24, 16], [40, 16], [39, 23.5], [25, 23.5]]), METAL, { shade: 1 }); if (!sd) a.fill(a.ell(32, 19.8, 1.8, 1.8), t, { shade: 0, line: false }); break; }
    case 'goggles': a.fill(a.poly([[13, 17], [51, 17], [51, 22], [13, 22]]), ramp('#5a4030'), { shade: 1 }); for (const x of [23.5, 40.5]) { a.fill(a.ell(x, 18.5, 7.5, 6.5), t, { shade: sd ? 1 : 2 }); a.fill(a.ell(x, 18.5, 5, 4.2), ramp('#58c8d8'), { shade: 1, line: !sd }); a.line([[x - 3, 18], [x, 15.5]], '#ffffff'); } break;
    case 'crown': a.fill(a.poly([[12, 20], [8, 1], [18, 9], [22, -3], [28, 7], [32, -6], [36, 7], [42, -3], [46, 9], [56, 1], [52, 20], [42, 17], [32, 16], [22, 17]]), t, { shade: sd ? 2 : 4 }); for (const [x, y] of [[32, 11], [21, 13], [43, 13]] as const) a.fill(a.ell(x, y, 2.6, 3), RED, { shade: 1, line: !sd }); break;
    case 'halo': { const r = a.cut(a.ell(32, 2, 19, 6.5), a.ell(32, 2, 15, 3.6)); a.fill(r, t, { shade: 0, line: false }); a.fill(a.poly([[13, 14], [22, 9], [32, 7.5], [42, 9], [51, 14], [50, 20], [42, 15], [32, 13], [22, 15], [14, 20]]), WHITE, { shade: 1 }); a.fill(a.poly([[32, 7], [35, 12], [32, 17], [29, 12]]), RED, { shade: 1 }); break; }
    case 'mitre': a.fill(a.poly(smooth([[14, 22], [12, 8], [20, -6], [32, -14], [44, -6], [52, 8], [50, 22], [32, 18]], true, 4)), s, { shade: sh }); a.fill(a.poly([[13, 16], [32, 12], [51, 16], [51, 22], [32, 18], [13, 22]]), t, { shade: 1 }); a.fill(a.poly([[30, -12], [34, -12], [34, 12], [30, 12]]), m, { shade: 1, line: !sd }); a.fill(a.poly([[24, 1], [40, 1], [40, 5], [24, 5]]), m, { shade: 1, line: !sd }); break;
    case 'cap': a.fill(a.poly([[13, 20], [15, 8], [24, 3], [40, 3], [49, 8], [51, 20], [32, 16]]), m, { shade: sh }); a.fill(a.poly([[13, 16], [32, 12], [51, 16], [51, 21], [32, 17], [13, 21]]), t, { shade: 1 }); break;
    case 'fedora': a.fill(a.poly(smooth([[17, 15], [18, 2], [26, -3], [32, 0], [38, -3], [46, 2], [47, 15]])), m, { shade: sh }); a.fill(a.poly([[16, 11], [48, 11], [48, 16], [16, 16]]), ramp('#2e2026'), { shade: 0 }); a.fill(a.poly(smooth([[3, 17], [16, 14], [32, 15], [48, 14], [61, 17], [52, 23], [32, 21], [12, 23]])), m, { shade: sd ? 1 : 2 }); a.fill(a.poly([[42, 12], [52, -2], [54, 4], [47, 14]]), t, { shade: 1 }); break;
    case 'cigar': a.fill(a.poly([[35, 46], [47, 49], [46.5, 52], [35, 48.5]]), WOOD, { shade: 0, line: !sd }); a.line([[47, 50], [48, 50.5]], '#ff7a3c', undefined, sd ? 1 : 2); if (!sd) for (const [x, y] of [[50, 46], [51, 43], [50, 40], [52, 37]] as const) { a.dot(x, y, '#e8e2ee'); a.dot(x + 1, y, '#e8e2ee'); a.dot(x, y - 1, '#cfc6d8'); } break;
    case 'witchhat': a.fill(a.poly(smooth([[17, 16], [21, 2], [30, -10], [46, -15], [53, -9], [44, -6], [44, 4], [47, 16]], true, 4)), m, { shade: sh }); a.fill(a.poly([[17, 9], [47, 9], [48, 16], [16, 16]]), s, { shade: 1 }); a.fill(a.poly([[28, 8], [36, 8], [36, 17], [28, 17]]), t, { shade: 1 }); a.fill(a.poly(smooth([[0, 19], [15, 13], [32, 14], [49, 13], [64, 19], [52, 24], [32, 20], [12, 24]])), m, { shade: sd ? 1 : 2 }); break;
    case 'wolfears': ears([[14, 20], [10, 0], [16, -1], [27, 9]], [[16, 15], [13, 3], [17, 4], [22, 10]], '#f2b8a8'); break;
    case 'foxears': ears([[13, 20], [6, -4], [12, -5], [28, 9]], [[15, 14], [10, 0], [14, 0], [22, 9]], '#f08a7c'); break;
    case 'beastears': ears(smooth([[12, 19], [5, 11], [9, 3], [18, 4], [23, 11]]), smooth([[13, 15], [9, 10], [12, 7], [17, 9]]), '#d98a6a'); break;
    case 'moth': for (const p of both([[27, 9], [22, -2], [13, -6]])) { a.line(p, t[1], undefined, sd ? 1 : 2); a.fill(a.ell(p[2]![0], p[2]![1] + 1, 2.5, 2.5), GOLD, { shade: 1 }); } a.fill(a.poly([[24, 11], [32, 4], [40, 11], [32, 15]]), GOLD, { shade: 1 }); a.fill(a.ell(32, 10, 2, 2.4), ramp('#c558f0'), { shade: 0, line: false }); break;
    case 'winghelm': a.fill(a.poly([[12, 24], [13, 12], [22, 4], [32, 2], [42, 4], [51, 12], [52, 24], [44, 19], [32, 22], [20, 19]]), METAL, { shade: sh }); a.fill(a.poly([[30, 1], [34, 1], [35, 22], [32, 25], [29, 22]]), t, { shade: 1 }); for (const p of both([[14, 20], [1, 14], [-6, -4], [3, 2], [7, -5], [12, 4], [17, 12]])) a.fill(a.poly(p), WHITE, { shade: sd ? 1 : 2 }); break;
    case 'feather': a.fill(a.poly(smooth([[45, 14], [48, 0], [58, -8], [62, 2], [55, 12]])), WHITE, { shade: sd ? 1 : 2 }); a.line([[47, 13], [58, -4]], WHITE[2]); a.fill(a.poly([[13, 17], [32, 11], [51, 17], [51, 21], [32, 15.5], [13, 21]]), t, { shade: 1 }); a.fill(a.ell(45, 14, 3, 3), RED, { shade: 1 }); break;
    case 'earring': if (!sd) for (const x of [15, 49]) { a.fill(a.ell(x, 43, 2.2, 2.8), GOLD, { shade: 1 }); } break;
    case 'helm': { const c = a.fill(a.poly([[11, 33], [11, 18], [19, 5], [32, 1], [45, 5], [53, 18], [53, 33], [49, 40], [47, 25], [32, 21], [17, 25], [15, 40]]), METAL, { shade: sh }); a.fill(a.poly([[13, 18], [32, 13], [51, 18], [51, 24], [32, 19.5], [13, 24]]), m, { shade: 1, clip: c }); a.fill(a.poly([[22, 10], [15, -5], [20, -4], [30, 7], [32, 5], [34, 7], [44, -4], [49, -5], [42, 10], [32, 14]]), GOLD, { shade: 1 }); break; }
    case 'kettle': a.fill(a.poly([[14, 17], [32, 0], [50, 17]]), m, { shade: sh }); a.fill(a.poly([[6, 21], [32, 4], [58, 21], [46, 24], [32, 20], [18, 24]]), m, { shade: sd ? 1 : 2 }); a.fill(a.ell(32, 14, 3, 3), GOLD, { shade: 1 }); break;
    case 'hood': { const o = a.cut(a.poly(smooth([[9, 48], [9, 22], [18, 5], [32, 0], [46, 5], [55, 22], [55, 48], [48, 58], [16, 58]])), a.poly(smooth([[16, 46], [16, 28], [22, 18], [32, 15], [42, 18], [48, 28], [48, 46], [42, 52], [32, 54], [22, 52]]))); a.fill(o, m, { shade: sh }); break; }
    case 'bandana': a.fill(a.poly([[12, 24], [14, 10], [23, 3], [41, 3], [50, 10], [52, 24], [32, 18]]), m, { shade: sh }); for (const [x, y] of [[22, 11], [32, 8], [42, 11], [27, 15], [37, 15]] as const) a.dot(Math.round(a.tx(x)), Math.round(a.ty(y)), m[0], face.length ? undefined : undefined); a.fill(a.poly([[50, 17], [59, 13], [57, 20], [61, 25], [51, 22]]), m, { shade: 1 }); break;
  }
}

/* ───── 顔グラの胸から上 ───── */
function bust(a: Art, L: Look) {
  const m = ramp(L.main); const s = ramp(L.sub); const t = ramp(L.trim); const sk = ramp(L.skin); const W = L.build === 'big' ? 4 : L.build === 'm' ? 1 : -2;
  if (!L.skull) { const n = L.build === 'f' ? 4.5 : L.build === 'm' ? 6 : 8; const neck = a.fill(a.poly([[32 - n, 42], [32 + n, 42], [33 + n, 60], [31 - n, 60]]), sk, { shade: 2 }); a.flat(a.poly([[20, 44], [44, 44], [41, 51], [32, 54.5], [23, 51]]), sk[2], neck); }
  const body = a.fill(a.poly([[2 - W, 68], [4 - W, 59], [13 - W / 2, 54.5], [25, 52], [32, 58], [39, 52], [51 + W / 2, 54.5], [60 + W, 59], [62 + W, 68]]), m, { shade: 4 });
  const lapel = (r: Ramp, w = 6) => { for (const p of both([[26, 50], [22, 52], [30, 68], [32, 68], [32, 62], [27 + w / 6, 54]])) a.fill(a.poly(p), r, { shade: 1 }); };
  switch (L.outfit) {
    case 'coat': lapel(t); for (const p of both([[25, 48], [16, 50], [14, 56], [27, 64], [31, 62], [27, 55]])) a.fill(a.poly(p), s, { shade: 2 }); a.fill(a.poly(smooth([[13, 52], [22, 50], [32, 57], [42, 50], [51, 52], [54, 58], [44, 62], [32, 65], [20, 62], [10, 58]])), s, { shade: 3 }); for (let x = 14; x < 52; x += 5) a.line([[x, 57], [x + 1, 61]], s[2]); break;
    case 'armor': a.fill(a.poly([[22, 51], [32, 57], [42, 51], [45, 58], [32, 66], [19, 58]]), s, { shade: 2 }); for (const p of both(smooth([[-2, 60], [2, 53], [11, 51], [18, 55], [19, 66], [-4, 68]]))) a.fill(a.poly(p), L.main === '#e6b25a' ? m : METAL, { shade: 3 }); for (const p of both([[0, 62], [18, 60], [18, 63], [0, 65]])) a.fill(a.poly(p), t, { shade: 0 }); a.fill(a.ell(32, 61, 3, 3), t, { shade: 1 }); break;
    case 'ninja': lapel(s); a.fill(a.poly(smooth([[18, 50], [25, 50], [32, 54], [39, 50], [46, 50], [47, 57], [32, 62], [17, 57]])), s, { shade: 3 }); a.fill(a.poly([[42, 56], [52, 60], [55, 68], [45, 66]]), s, { shade: 2 }); break;
    case 'robe': for (const p of both([[25, 46], [17, 47], [13, 55], [25, 60], [32, 66], [32, 60], [27, 54]])) a.fill(a.poly(p), m, { shade: 2 }); for (const p of both([[25, 46], [23, 47], [26, 56], [32, 64], [32, 60], [28, 54]])) a.fill(a.poly(p), t, { shade: 0 }); a.fill(a.poly([[29, 60], [35, 60], [36, 68], [28, 68]]), s, { shade: 1 }); a.fill(a.ell(32, 60, 3, 3), t, { shade: 1 }); break;
    case 'dress': a.fill(a.poly([[26, 50], [38, 50], [40, 58], [32, 62], [24, 58]]), m, { shade: 2 }); a.fill(a.poly([[26, 49], [38, 49], [38, 52], [26, 52]]), t, { shade: 0 }); a.fill(a.ell(32, 53, 2.4, 3), GOLD, { shade: 1 }); for (const p of both(smooth([[0, 60], [8, 54], [18, 54], [28, 61], [30, 67], [18, 66], [4, 68]]))) a.fill(a.poly(p), t, { shade: 3 }); break;
    case 'miko': a.fill(a.poly([[24, 51], [32, 62], [40, 51], [42, 53], [32, 68], [22, 53]]), s, { shade: 1 }); for (const p of both([[24, 50], [19, 53], [29, 68], [32, 68], [32, 64]])) a.fill(a.poly(p), m, { shade: 2 }); a.fill(a.ell(14, 60, 2.2, 2.2), s, { shade: 0 }); a.fill(a.ell(50, 60, 2.2, 2.2), s, { shade: 0 }); break;
    case 'fur': { const p: Pt[] = []; for (let i = 0; i <= 12; i++) { const x = 4 + i * 4.7; const y = 52 + Math.abs(i - 6) * 0.7; p.push([x, y - 2.5 + (i % 2) * 2.5]); } for (let i = 12; i >= 0; i--) { const x = 4 + i * 4.7; const y = 63 - Math.abs(i - 6) * 0.5; p.push([x, y + (i % 2) * 4]); } a.fill(a.poly(p), s, { shade: 3 }); for (const q of [[24, 63], [32, 65], [40, 63]] as const) a.fill(a.poly([[q[0] - 2, q[1] - 2], [q[0] + 2, q[1] - 2], [q[0], q[1] + 4]]), WHITE, { shade: 0 }); break; }
    case 'labcoat': a.fill(a.poly([[25, 51], [39, 51], [38, 68], [26, 68]]), s, { shade: 2 }); for (const p of both([[25, 49], [18, 52], [15, 59], [21, 60], [20, 63], [28, 68], [30, 68], [27, 57]])) a.fill(a.poly(p), m, { shade: 2 }); a.fill(a.poly([[29, 53], [35, 53], [34, 57], [36, 66], [32, 68], [28, 66], [30, 57]]), t, { shade: 1 }); break;
    case 'suit': a.fill(a.poly([[24, 50], [40, 50], [36, 68], [28, 68]]), s, { shade: 2 }); a.fill(a.poly([[29.5, 53], [34.5, 53], [33.5, 57], [35.5, 68], [28.5, 68], [30.5, 57]]), t, { shade: 1 }); for (const p of both([[24, 48], [16, 52], [13, 59], [19, 60], [18, 63], [27, 68], [29, 68], [26, 57]])) a.fill(a.poly(p), m, { shade: 2 }); break;
    case 'saint': a.fill(a.poly(smooth([[18, 50], [25, 49], [32, 54], [39, 49], [46, 50], [50, 58], [32, 64], [14, 58]])), m, { shade: 3 }); for (const p of both([[20, 56], [14, 57], [17, 68], [24, 68]])) a.fill(a.poly(p), s, { shade: 2 }); a.fill(a.poly([[30.5, 57], [33.5, 57], [33.5, 60], [36, 60], [36, 63], [33.5, 63], [33.5, 68], [30.5, 68], [30.5, 63], [28, 63], [28, 60], [30.5, 60]]), t, { shade: 0 }); break;
    case 'plain': lapel(s); for (const p of both([[2, 60], [12, 55], [14, 58], [4, 64]])) a.fill(a.poly(p), t, { shade: 0, clip: body }); break;
  }
}

/** 顔グラ。bg=false なら背景透過（カットイン用） */
export function drawPortrait(L: Look, bg = true): Art {
  const a = new Art(PORTRAIT, PORTRAIT);
  a.at(1, 0, 3); headBack(a, L); bust(a, L); headFront(a, L, false);
  if (bg) {
    const b = ramp(L.bg);
    for (let y = 0; y < PORTRAIT; y++) for (let x = 0; x < PORTRAIT; x++) {
      const i = y * PORTRAIT + x; if (a.px[i]) continue;
      const ang = Math.atan2(y - 34, x - 32); const ray = Math.floor((ang + Math.PI) / (Math.PI / 9)) % 2;
      a.px[i] = y > 46 + ((x + y) % 2) * 3 ? b[2] : ray ? b[1] : (x + y) % 2 && Math.hypot(x - 32, y - 34) < 34 ? b[1] : b[2];
    }
  } else a.outline(INK);
  return a;
}

/* ───── SDの体と武器 ───── */
function weapon(a: Art, L: Look, hx: number, hy: number) {
  const m = ramp(L.main); const t = ramp(L.trim); const O = { shade: 1, line: false } as const;
  const rod = (len: number, up: number, deg: number, r: Ramp, w = 1) => a.fill(a.poly(rotate([[-w, -up], [w, -up], [w, len - up], [-w, len - up]], deg, hx, hy)), r, O);
  const at = (pts: Pt[], deg: number) => a.poly(rotate(pts, deg, hx, hy));
  switch (L.weapon) {
    case 'katana': case 'sword': { const d = 28; a.fill(at([[-1.5, -4], [-1.5, -24], [0.5, -28], [1.5, -24], [1.5, -4]], d), METAL, { shade: 1, line: false }); a.fill(at([[-3.5, -4], [3.5, -4], [3.5, -2], [-3.5, -2]], d), t, O); rod(6, 2, d, L.weapon === 'katana' ? RED : WOOD); break; }
    case 'shield': a.fill(at([[-1, -18], [1, -20], [2, -3], [-1, -3]], 25), METAL, O); a.fill(a.poly(smooth([[7, 35], [14, 33], [21, 35], [21, 45], [14, 53], [7, 45]], true, 4)), L.build === 'f' ? ramp(L.sub) : m, { shade: 2, line: true }); a.fill(a.poly([[13, 36], [15, 36], [15, 41], [19, 41], [19, 43], [15, 43], [15, 49], [13, 49], [13, 43], [9, 43], [9, 41], [13, 41]]), t, O); break;
    case 'kunai': a.fill(at([[0, -12], [2, -6], [1, -2], [-1, -2], [-2, -6]], 40), METAL, O); rod(4, 1, 40, DARKMETAL); a.fill(a.poly(rotate([[0, -11], [2, -6], [1, -2], [-1, -2], [-2, -6]], -120, 14, 45)), METAL, O); break;
    case 'staff': hx += 2; rod(34, 20, 8, L.skull ? DARKMETAL : WOOD); a.fill(a.ell(hx + 3, hy - 22, 4.5, 4.5), t, { shade: 1, line: true }); a.fill(a.ell(hx + 2.5, hy - 22.5, 2, 2), WHITE, { shade: 0, line: false }); break;
    case 'scythe': rod(40, 27, 6, DARKMETAL); a.fill(a.poly(smooth([[hx + 5, hy - 28], [hx - 6, hy - 32], [hx - 18, hy - 27], [hx - 24, hy - 18], [hx - 15, hy - 23], [hx - 4, hy - 24], [hx + 4, hy - 23]], true, 4)), METAL, { shade: 1, line: true }); break;
    case 'cannon': a.fill(a.poly([[14, 40], [38, 36], [38, 43], [15, 46]]), DARKMETAL, { shade: 2, line: true }); a.fill(a.poly([[37, 34], [42, 33], [42, 45], [37, 44]]), t, { shade: 1, line: true }); a.fill(a.poly([[10, 42], [16, 40], [17, 46], [12, 49]]), WOOD, O); break;
    case 'pistol': a.fill(a.poly([[hx - 1, hy - 4], [hx + 11, hy - 5], [hx + 11, hy - 2], [hx + 3, hy - 1], [hx + 2, hy + 3], [hx - 1, hy + 3]]), DARKMETAL, { shade: 1, line: true }); a.fill(a.poly([[hx + 9, hy - 6], [hx + 12, hy - 6], [hx + 12, hy - 1], [hx + 9, hy - 1]]), GOLD, O); break;
    case 'book': a.fill(a.poly([[hx - 4, hy - 7], [hx + 7, hy - 8], [hx + 7, hy + 3], [hx - 4, hy + 4]]), RED, { shade: 1, line: true }); a.fill(a.poly([[hx + 1, hy - 6], [hx + 3, hy - 6], [hx + 3, hy + 2], [hx + 1, hy + 2]]), GOLD, O); break;
    case 'spear': rod(44, 31, 12, WOOD); a.fill(at([[0, -40], [3, -33], [1, -29], [-1, -29], [-3, -33]], 12), METAL, O); a.fill(at([[-2, -29], [2, -29], [3, -24], [-3, -24]], 12), RED, O); break;
    case 'fan': a.fill(a.poly([[hx, hy], [hx - 5, hy - 11], [hx, hy - 14], [hx + 6, hy - 13], [hx + 11, hy - 8]]), t, { shade: 2, line: true }); a.line([[hx, hy], [hx + 1, hy - 12]], m[1]); a.line([[hx, hy], [hx + 7, hy - 10]], m[1]); break;
    case 'claw': for (const [x, f] of [[hx, 1], [52 - hx, -1]] as const) for (let i = -1; i <= 1; i++) a.fill(a.poly([[x + i * 2.2 - 1, hy], [x + i * 2.2 + 1, hy], [x + i * 2.2 + f * 2.5, hy + 7]]), WHITE, { shade: 0, line: false }); break;
    case 'charm': for (const [x, y, d] of [[hx + 3, hy - 7, 12], [hx + 8, hy - 14, -10], [hx + 7, hy - 1, 24]] as const) { a.fill(a.poly(rotate([[-2, -4], [2, -4], [2, 4], [-2, 4]], d, x, y)), WHITE, { shade: 0, line: false }); a.line([[x, y - 2], [x, y + 2]], '#dc3340'); } break;
    case 'bow': { const c = arc(hx - 4, hy - 3, 9, 16, -80, 80, 18); a.line(c, WOOD[1], undefined, 2); a.line([c[0]!, c[c.length - 1]!], '#f4f0e6'); a.line([[hx - 9, hy - 3], [hx + 9, hy - 3]], WOOD[2]); a.fill(a.poly([[hx + 8, hy - 6], [hx + 13, hy - 2.5], [hx + 8, hy]]), METAL, O); break; }
    case 'none': break;
  }
}

function sdBody(a: Art, L: Look) {
  const m = ramp(L.main); const s = ramp(L.sub); const t = ramp(L.trim); const sk = ramp(L.skin); const w = L.build === 'big' ? 3 : L.build === 'm' ? 0.6 : -0.4; const c = 26;
  const O = { shade: 2, line: false } as const; const boot = ramp(L.outfit === 'miko' ? '#f0e6d8' : L.outfit === 'fur' ? '#6a4630' : '#3a2e40');
  const gown = ['robe', 'dress', 'miko', 'saint'].includes(L.outfit);
  const bi = (p: Pt[]) => both(p.map(([x, y]) => [x + 32 - c, y] as Pt)).map((q) => q.map(([x, y]) => [x - 32 + c, y] as Pt));
  if (L.outfit === 'coat' || L.outfit === 'armor' || L.skull) a.fill(a.poly([[c - 8 - w, 36], [c + 8 + w, 36], [c + 12 + w, 52], [c - 12 - w, 52]]), [m[1], m[2], m[3], m[3]], O); // マント
  if (!gown) for (const p of bi([[c - 6 - w / 2, 44], [c - 0.6, 44], [c - 1, 54], [c - 7 - w / 2, 54]])) { a.fill(a.poly(p), ramp(L.outfit === 'labcoat' || L.outfit === 'coat' ? '#4a4258' : L.outfit === 'armor' ? '#7e889c' : L.main), { shade: 1, line: false }); }
  if (!gown) for (const p of bi([[c - 7 - w / 2, 50], [c - 0.6, 50], [c - 0.6, 54.4], [c - 8 - w / 2, 54.4]])) a.fill(a.poly(p), boot, { shade: 1, line: false });
  if (gown) { a.fill(a.poly([[c - 5 - w, 42], [c + 5 + w, 42], [c + 10 + w, 54], [c - 10 - w, 54]]), L.outfit === 'miko' ? s : m, { shade: 3, line: false }); a.line([[c - 9 - w, 53], [c + 9 + w, 53]], L.outfit === 'miko' ? s[2] : t[1]); if (L.outfit === 'saint') a.fill(a.poly([[c - 2, 42], [c + 2, 42], [c + 3, 54], [c - 3, 54]]), s, O); }
  // 腕
  for (const p of bi([[c - 5 - w, 36.5], [c - 9 - w, 38], [c - 11 - w, 45], [c - 7 - w, 46.5], [c - 5, 41]])) a.fill(a.poly(p), ['armor'].includes(L.outfit) ? (L.main === '#e6b25a' ? m : METAL) : L.outfit === 'fur' ? sk : m, { shade: 1, line: false });
  for (const x of [c - 9.5 - w, c + 9.5 + w]) a.fill(a.ell(x, 46, 2.3, 2.3), L.skull ? ramp(L.skin) : sk, { shade: 1, line: false });
  // 胴
  const torso = a.fill(a.poly([[c - 5.5 - w, 35], [c + 5.5 + w, 35], [c + 6 + w, 46], [c - 6 - w, 46]]), L.outfit === 'armor' && L.main !== '#e6b25a' ? METAL : m, O);
  const V = (r: Ramp) => a.fill(a.poly([[c - 4, 35], [c + 4, 35], [c + 0.5, 43], [c - 0.5, 43]]), r, { shade: 0, line: false, clip: torso });
  const belt = (r: Ramp, y = 44) => a.fill(a.poly([[c - 6 - w, y], [c + 6 + w, y], [c + 6 + w, y + 2], [c - 6 - w, y + 2]]), r, { shade: 0, line: false });
  switch (L.outfit) {
    case 'coat': V(s); belt(t); a.fill(a.poly([[c - 8 - w, 35], [c + 8 + w, 35], [c + 7 + w, 39], [c - 7 - w, 39]]), s, { shade: 1, line: false }); break;
    case 'armor': a.fill(a.ell(c, 40, 2, 2), t, { shade: 0, line: false }); belt(s); for (const p of bi([[c - 5 - w, 35], [c - 11 - w, 36], [c - 12 - w, 41], [c - 6 - w, 41]])) a.fill(a.poly(p), L.main === '#e6b25a' ? m : METAL, { shade: 1, line: false }); break;
    case 'ninja': V(s); belt(s); a.fill(a.poly([[c - 7, 35], [c + 7, 35], [c + 6, 38.5], [c - 6, 38.5]]), s, { shade: 1, line: false }); a.fill(a.poly([[c - 6, 35], [c - 16, 38], [c - 18, 44], [c - 8, 39]]), s, { shade: 1, line: false }); break;
    case 'robe': V(s); belt(t); break;
    case 'dress': belt(t, 42); a.fill(a.poly([[c - 9, 35], [c + 9, 35], [c + 8, 38.5], [c - 8, 38.5]]), t, { shade: 1, line: false }); break;
    case 'miko': a.line([[c - 3, 35], [c, 40]], s[1]); a.line([[c + 2, 35], [c, 40]], s[1]); belt(s, 43); break;
    case 'saint': V(s); belt(t); break;
    case 'fur': belt(t); a.fill(a.poly([[c - 9 - w, 35], [c + 9 + w, 35], [c + 10 + w, 39], [c + 6 + w, 41], [c + 3, 39], [c, 42], [c - 3, 39], [c - 6 - w, 41], [c - 10 - w, 39]]), s, { shade: 1, line: false }); break;
    case 'labcoat': V(s); a.line([[c, 40], [c, 46]], m[2]); break;
    case 'suit': V(s); a.line([[c - 0.5, 35], [c - 0.5, 42]], t[1]); belt(t); break;
    case 'plain': V(s); belt(t); break;
  }
}

/** 戦闘・編成用の約2頭身キャラ（右向き） */
export function drawSD(L: Look): Art {
  const a = new Art(SD_W, SD_H); const head = () => a.at(SD_S, 26 - 32 * SD_S, 8.5);
  const front = ['cannon', 'shield', 'fan', 'charm', 'book', 'pistol', 'claw', 'kunai'].includes(L.weapon); const hx = 26 + 9.5 + (L.build === 'big' ? 3 : 0.6);
  head(); headBack(a, L);
  a.at(1, 0, 0); if (!front) weapon(a, L, hx, 46);
  a.at(1, 0, 0); sdBody(a, L); if (!front) a.fill(a.ell(hx, 46, 2.3, 2.3), ramp(L.skin), { shade: 1, line: false });
  head(); headFront(a, L, true);
  a.at(1, 0, 0); if (front) weapon(a, L, hx, 45);
  a.outline(INK);
  return a;
}

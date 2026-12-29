/** パレット方式のドット絵・顔グラを合成・着色し、オフスクリーンCanvasにキャッシュする */
import { BASE_ICONS, BASE_PALETTE, BODIES, BOSSES, CHARACTER_SPRITES, CLASS_SPRITES, FACTION_HEADS, HEADS, WEAPONS, type SpriteSpec } from '../data/sprites';
import { PORTRAITS } from '../data/portraits';
import { factionInfo } from '../core/state';

type Grid = (string | null)[][];
export interface Sprite { canvas: HTMLCanvasElement; white: HTMLCanvasElement; w: number; h: number }
const cache = new Map<string, Sprite>();
const portraitCache = new Map<string, Sprite>();

const grid = (w: number, h: number): Grid => Array.from({ length: h }, () => Array<string | null>(w).fill(null));

function stamp(g: Grid, rows: string[], x: number, y: number, mirror: boolean) {
  rows.forEach((row, dy) => {
    const line = mirror ? row + [...row].reverse().join('') : row;
    [...line].forEach((ch, dx) => {
      if (ch !== '.' && ch !== ' ' && g[y + dy] && x + dx >= 0 && x + dx < g[0]!.length) g[y + dy]![x + dx] = ch;
    });
  });
}

/** 不透明部分の周囲1pxに輪郭線を足す */
function outline(g: Grid) {
  const h = g.length; const w = g[0]!.length;
  const edge: [number, number][] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (g[y]![x]) continue;
    if (g[y - 1]?.[x] || g[y + 1]?.[x] || g[y]![x - 1] || g[y]![x + 1]) edge.push([x, y]);
  }
  for (const [x, y] of edge) g[y]![x] = 'k';
}

function paint(g: Grid, pal: Record<string, string>): Sprite {
  const h = g.length; const w = g[0]!.length;
  const make = (color: (ch: string) => string) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d')!;
    g.forEach((row, y) => row.forEach((ch, x) => { if (ch) { ctx.fillStyle = color(ch); ctx.fillRect(x, y, 1, 1); } }));
    return c;
  };
  return { canvas: make((ch) => pal[ch] ?? '#ff00ff'), white: make(() => '#ffffff'), w, h };
}

function build(spec: SpriteSpec): Sprite {
  const pal = { ...BASE_PALETTE, ...spec.pal };
  if (spec.boss) {
    const g = grid(28, 28);
    stamp(g, BOSSES[spec.boss]!, 1, 1, false);
    outline(g);
    return paint(g, pal);
  }
  const g = grid(24, 28);
  stamp(g, BODIES[spec.body ?? 'light']!, 3, 14, false);
  stamp(g, HEADS[spec.head ?? 'short']!, 3, 2, false);
  for (const o of WEAPONS[spec.weapon ?? 'none'] ?? []) stamp(g, o.rows, o.x, o.y, false);
  outline(g);
  return paint(g, pal);
}

function lightenHex(hex: string): string {
  const m = hex.replace('#', '');
  if (m.length !== 6) return hex;
  const c = (i: number) => Math.min(255, parseInt(m.slice(i, i + 2), 16) + 38);
  return `#${[c(0), c(2), c(4)].map((n) => n.toString(16).padStart(2, '0')).join('')}`;
}

/** key: 武将ID / class:兵種 / mob:勢力:兵種 / icon:拠点アイコン:勢力 */
export function getSprite(key: string): Sprite {
  const fMeta = key.startsWith('icon:') || key.startsWith('mob:') ? factionInfo(null, key.split(':')[key.startsWith('icon:') ? 2 : 1] ?? 'wolf') : null;
  const cacheKey = fMeta ? `${key}@${fMeta.color}` : key;
  const hit = cache.get(cacheKey);
  if (hit) return hit;
  const [kind, a, b] = key.split(':');
  let sp: Sprite;
  if (kind === 'icon') {
    const g = grid(18, 14);
    const f = fMeta!;
    stamp(g, BASE_ICONS[a!] ?? BASE_ICONS.fort!, 1, 1, false);
    outline(g);
    sp = paint(g, { ...BASE_PALETTE, u: lightenHex(f.color), a: f.color, A: f.dark, t: '#96633e', '~': '#4a72a0' });
  } else if (kind === 'mob' || kind === 'class') {
    const faction = kind === 'mob' ? a! : 'wolf';
    const cls = kind === 'mob' ? b! : a!;
    const f = factionInfo(null, faction);
    const base = CLASS_SPRITES[cls] ?? CLASS_SPRITES.sword!;
    sp = build({ ...base, head: FACTION_HEADS[faction]?.[cls] ?? base.head, pal: { u: lightenHex(f.color), a: f.color, A: f.dark, b: '#d8d0c0', B: '#665c50', r: f.color } });
  } else sp = build(CHARACTER_SPRITES[key] ?? { ...CLASS_SPRITES.sword!, pal: {} });
  cache.set(cacheKey, sp);
  return sp;
}

/** 戦国ランス・大悪司風の32x32アニメ調バストアップ顔グラを取得する */
export function getPortrait(key: string): Sprite {
  const [kind, a, b] = key.split(':');
  const fMeta = kind === 'mob' ? factionInfo(null, a ?? 'wolf') : null;
  const cacheKey = fMeta ? `p:${key}@${fMeta.color}` : `p:${key}`;
  const hit = portraitCache.get(cacheKey);
  if (hit) return hit;

  let rows: string[];
  let specPal: Record<string, string>;
  let accent = '#3a2b52';
  let accentDark = '#161022';

  if (PORTRAITS[key]) {
    rows = PORTRAITS[key]!;
    specPal = CHARACTER_SPRITES[key]?.pal ?? {};
    accent = specPal.a ?? '#3a4a68';
    accentDark = specPal.A ?? '#181c2c';
  } else if (kind === 'class' || kind === 'mob') {
    const faction = kind === 'mob' ? a! : 'wolf';
    const cls = kind === 'mob' ? b! : a!;
    const f = factionInfo(null, faction);
    rows = PORTRAITS[`class:${cls}`] ?? PORTRAITS['class:sword']!;
    specPal = { u: lightenHex(f.color), a: f.color, A: f.dark, b: '#d8d0c0', B: '#665c50', r: f.color };
    accent = f.color;
    accentDark = f.dark;
  } else {
    rows = PORTRAITS['class:sword']!;
    specPal = CHARACTER_SPRITES[key]?.pal ?? {};
  }

  const pal = { ...BASE_PALETTE, ...specPal };
  const g = grid(32, 32);
  stamp(g, rows, 0, 0, false);

  // 背景に和風漆×勢力色のディザ屏風地とキャラ輪郭の落ち影を描き込む
  const c = document.createElement('canvas');
  c.width = 32; c.height = 32;
  const ctx = c.getContext('2d')!;
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const dither = ((x + y) % 2 === 0) && y > 18;
    const goldLeaf = (x * 7 + y * 13) % 29 === 0 && y < 20;
    ctx.fillStyle = goldLeaf ? 'rgba(248,204,84,0.28)' : y < 10 ? '#151020' : dither ? accent : accentDark;
    if (ctx.fillStyle.startsWith('rgba')) {
      ctx.fillStyle = '#151020';
      ctx.fillRect(x, y, 1, 1);
      ctx.fillStyle = '#705828';
    }
    ctx.fillRect(x, y, 1, 1);
  }
  // 人物周囲1pxに濃い輪郭を落として背景から際立たせる
  ctx.fillStyle = '#0e0916';
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    if (g[y]![x]) continue;
    if (g[y - 1]?.[x] || g[y + 1]?.[x] || g[y]![x - 1] || g[y]![x + 1]) ctx.fillRect(x, y, 1, 1);
  }
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const ch = g[y]![x];
    if (ch) { ctx.fillStyle = pal[ch] ?? '#ff00ff'; ctx.fillRect(x, y, 1, 1); }
  }

  const white = document.createElement('canvas');
  white.width = 32; white.height = 32;
  const wctx = white.getContext('2d')!;
  wctx.fillStyle = '#ffffff';
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (g[y]![x]) wctx.fillRect(x, y, 1, 1);

  const sp: Sprite = { canvas: c, white, w: 32, h: 32 };
  portraitCache.set(cacheKey, sp);
  return sp;
}

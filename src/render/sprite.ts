/** ドット絵・96x96大悪司調アニメ顔グラ・背景透過胸像・高密度SD戦闘ドットを合成・キャッシュする */
import { BASE_ICONS, BASE_PALETTE } from '../data/sprites';
import { PORTRAIT_SIZE, renderPortraitBuf } from '../data/portraits';
import { renderBattleUnitBuf, resolveUnitVisual } from './battleSprite';
import { mixHex } from './pixelArt';
import { factionInfo } from '../core/state';

type Grid = (string | null)[][];
export interface Sprite { canvas: HTMLCanvasElement; white: HTMLCanvasElement; w: number; h: number }
const cache = new Map<string, Sprite>();
const portraitCache = new Map<string, Sprite>();
const bustCache = new Map<string, Sprite>();

const grid = (w: number, h: number): Grid => Array.from({ length: h }, () => Array<string | null>(w).fill(null));

function stamp(g: Grid, rows: string[], x: number, y: number) {
  rows.forEach((row, dy) => {
    [...row].forEach((ch, dx) => {
      if (ch !== '.' && ch !== ' ' && g[y + dy] && x + dx >= 0 && x + dx < g[0]!.length) g[y + dy]![x + dx] = ch;
    });
  });
}

function outline(g: Grid) {
  const h = g.length; const w = g[0]!.length;
  const edge: [number, number][] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (g[y]![x]) continue;
    if (g[y - 1]?.[x] || g[y + 1]?.[x] || g[y]![x - 1] || g[y]![x + 1]) edge.push([x, y]);
  }
  for (const [x, y] of edge) g[y]![x] = 'k';
}

function paintGrid(g: Grid, pal: Record<string, string>): Sprite {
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

function mobOverrides(key: string) {
  const [kind, a, b] = key.split(':');
  if (kind !== 'mob') return { specKey: key, fMeta: null, skullMob: false };
  const faction = a ?? 'wolf';
  const cls = b ?? 'sword';
  const fMeta = factionInfo(null, faction);
  const skullMob = faction === 'coffin' && cls !== 'guard' && cls !== 'mage' && cls !== 'priest';
  return { specKey: `class:${cls}`, fMeta, skullMob };
}

/** key: 武将ID / class:兵種 / mob:勢力:兵種 / icon:拠点アイコン:勢力 */
export function getSprite(key: string): Sprite {
  const fMeta = key.startsWith('icon:') || key.startsWith('mob:')
    ? factionInfo(null, key.split(':')[key.startsWith('icon:') ? 2 : 1] ?? 'wolf')
    : null;
  const cacheKey = fMeta ? `${key}@${fMeta.color}` : key;
  const hit = cache.get(cacheKey);
  if (hit) return hit;

  const [kind, a] = key.split(':');
  let sp: Sprite;
  if (kind === 'icon') {
    const g = grid(18, 14);
    const f = fMeta!;
    stamp(g, BASE_ICONS[a!] ?? BASE_ICONS.fort!, 1, 1);
    outline(g);
    sp = paintGrid(g, { ...BASE_PALETTE, u: mixHex(f.color, '#ffffff', 0.28), a: f.color, A: f.dark, t: '#96633e', '~': '#4a72a0' });
  } else {
    const { specKey, weapon, isBoss } = resolveUnitVisual(key);
    const { fMeta: mf, skullMob } = mobOverrides(key);
    const buf = renderBattleUnitBuf(
      specKey,
      weapon,
      isBoss,
      mf ? { color: mf.color, dark: mf.dark, light: mixHex(mf.color, '#ffffff', 0.28) } : undefined,
      skullMob,
    );
    const { canvas, white } = buf.toCanvas();
    sp = { canvas, white, w: buf.w, h: buf.h };
  }
  cache.set(cacheKey, sp);
  return sp;
}

/** 96x96 PC-98／大悪司（織音調）アニメ顔グラ（背景・金角枠つき）を取得する */
export function getPortrait(key: string): Sprite {
  const { specKey, fMeta, skullMob } = mobOverrides(key);
  const cacheKey = fMeta ? `p96:${key}@${fMeta.color}` : `p96:${key}`;
  const hit = portraitCache.get(cacheKey);
  if (hit) return hit;

  const buf = renderPortraitBuf(
    specKey,
    fMeta ? { color: fMeta.color, dark: fMeta.dark, light: mixHex(fMeta.color, '#ffffff', 0.28) } : undefined,
    skullMob,
    true,
  );
  const { canvas, white } = buf.toCanvas();
  const sp: Sprite = { canvas, white, w: PORTRAIT_SIZE, h: PORTRAIT_SIZE };
  portraitCache.set(cacheKey, sp);
  return sp;
}

/** 96x96 背景透過の立ち胸像（会話場面・合戦スキルカットイン用、右向き基準）を取得する */
export function getBust(key: string): Sprite {
  const { specKey, fMeta, skullMob } = mobOverrides(key);
  const cacheKey = fMeta ? `b96:${key}@${fMeta.color}` : `b96:${key}`;
  const hit = bustCache.get(cacheKey);
  if (hit) return hit;

  const buf = renderPortraitBuf(
    specKey,
    fMeta ? { color: fMeta.color, dark: fMeta.dark, light: mixHex(fMeta.color, '#ffffff', 0.28) } : undefined,
    skullMob,
    false,
  );
  const { canvas, white } = buf.toCanvas();
  const sp: Sprite = { canvas, white, w: PORTRAIT_SIZE, h: PORTRAIT_SIZE };
  bustCache.set(cacheKey, sp);
  return sp;
}

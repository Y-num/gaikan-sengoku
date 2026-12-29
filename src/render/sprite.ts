/** パレット方式のドット絵を合成・着色し、オフスクリーンCanvasにキャッシュする */
import { BASE_ICONS, BASE_PALETTE, BODIES, BOSSES, CHARACTER_SPRITES, CLASS_SPRITES, FACTION_HEADS, HEADS, WEAPONS, type SpriteSpec } from '../data/sprites';
import { FACTION } from '../data/world';

type Grid = (string | null)[][];
export interface Sprite { canvas: HTMLCanvasElement; white: HTMLCanvasElement; w: number; h: number }
const cache = new Map<string, Sprite>();

const grid = (w: number, h: number): Grid => Array.from({ length: h }, () => Array<string | null>(w).fill(null));

function stamp(g: Grid, rows: string[], x: number, y: number, mirror: boolean) {
  rows.forEach((row, dy) => {
    const line = mirror ? row + [...row].reverse().join('') : row;
    [...line].forEach((ch, dx) => {
      if (ch !== '.' && g[y + dy] && x + dx >= 0 && x + dx < g[0]!.length) g[y + dy]![x + dx] = ch;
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
    const g = grid(26, 26);
    stamp(g, BOSSES[spec.boss]!, 1, 1, true);
    outline(g);
    return paint(g, pal);
  }
  const g = grid(22, 22);
  stamp(g, BODIES[spec.body ?? 'light']!, 4, 12, true);
  stamp(g, HEADS[spec.head ?? 'short']!, 4, 2, true);
  for (const o of WEAPONS[spec.weapon ?? 'none'] ?? []) stamp(g, o.rows, o.x + 1, o.y + 1, false);
  outline(g);
  return paint(g, pal);
}

/** key: 武将ID / class:兵種 / mob:勢力:兵種 / icon:拠点アイコン:勢力 */
export function getSprite(key: string): Sprite {
  const hit = cache.get(key);
  if (hit) return hit;
  const [kind, a, b] = key.split(':');
  let sp: Sprite;
  if (kind === 'icon') {
    const g = grid(18, 10);
    const f = FACTION[b ?? 'wolf'] ?? FACTION.wolf!;
    stamp(g, BASE_ICONS[a!] ?? BASE_ICONS.fort!, 1, 1, true);
    outline(g);
    sp = paint(g, { ...BASE_PALETTE, a: f.color, A: f.dark, t: '#8b5e3c' });
  } else if (kind === 'mob' || kind === 'class') {
    const faction = kind === 'mob' ? a! : 'wolf';
    const cls = kind === 'mob' ? b! : a!;
    const f = FACTION[faction] ?? FACTION.wolf!;
    const base = CLASS_SPRITES[cls] ?? CLASS_SPRITES.sword!;
    sp = build({ ...base, head: FACTION_HEADS[faction]?.[cls] ?? base.head, pal: { a: f.color, A: f.dark, b: '#cfc7b6', B: '#5b5348', r: f.color } });
  } else sp = build(CHARACTER_SPRITES[key] ?? { ...CLASS_SPRITES.sword!, pal: {} });
  cache.set(key, sp);
  return sp;
}

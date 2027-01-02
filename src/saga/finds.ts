/** 街の落とし物。日ごとに3つ、通りのどこかに落ちている */
import { MATS, ITEMS } from './goods';
import { PARTS } from './parts';
import { hashStr } from './rng';
import type { Game } from './types';
import { TOWN } from './wares';

export const FINDS = 3; const key = (at: string, i: number) => `find:${at}:${i}`; export const isFindKey = (k: string) => /^find:[a-z]+:[0-2]$/.test(k) && !!TOWN[k.split(':')[1]!];
/** きょう、まだ落ちている物の番号 */
export const findsOf = (g: Game): number[] => (g.run ? [] : Array.from({ length: FINDS }, (_, i) => i).filter((i) => g.spoke[key(g.at, i)] !== g.day));
/** 拾う。お金・素材・鍛える素材のどれか。同じ日に2度は拾えない */
export function pickUp(g: Game, i: number): string | null {
  if (!findsOf(g).includes(i)) return null; g.spoke[key(g.at, i)] = g.day; const n = hashStr(`${g.seed}:${g.day}:${g.at}:find:${i}`); const lv = TOWN[g.at]!.level; const kind = (n >>> 4) % 10;
  if (kind < 5) { const gold = 8 + lv * 5 + ((n >>> 9) % (8 + lv * 4)); g.gold += gold; return `お金を${gold}拾った`; }
  if (kind < 9) { const m = MATS[(n >>> 9) % MATS.length]!; g.bag[m] += 1; return `${ITEMS[m].name}を拾った`; }
  const list = PARTS.filter((p) => p.store === 'parts' && p.tier <= Math.min(3, Math.ceil(lv / 2))); const p = list[(n >>> 9) % list.length]!; g.parts[p.id] = (g.parts[p.id] ?? 0) + 1; return `${p.name}を拾った`;
}

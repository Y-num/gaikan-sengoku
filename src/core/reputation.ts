import type { GameState, RepKey } from './types';
import { clamp } from './rng';

export const REP_LABEL: Record<RepKey, string> = { hero: '英雄', tyrant: '暴君', schemer: '策士', villain: '悪党' };

const TITLES: Record<RepKey, [number, string][]> = {
  hero: [[15, '義に厚き牙'], [35, '灰原の英雄'], [60, '冥州の希望'], [85, '救世の狼王']],
  tyrant: [[15, '血濡れの牙'], [35, '灰原の暴君'], [60, '鉄血の恐怖王'], [85, '第二の魔王']],
  schemer: [[15, '口八丁の狼'], [35, '灰原の策士'], [60, '千の舌を持つ狼'], [85, '冥州を盤上に置く者']],
  villain: [[15, 'ならず者の頭'], [35, '灰原の大悪党'], [60, '夜より黒き狼'], [85, '悪名そのもの']],
};

export function dominantRep(s: GameState): RepKey | null {
  const [k, v] = (Object.entries(s.rep) as [RepKey, number][]).sort((a, b) => b[1] - a[1])[0]!;
  return v >= 15 ? k : null;
}

/** 評判から通り名を決める。GMが命名した直後はしばらく固定する */
export function refreshTitle(s: GameState): string | null {
  if (s.titleLocked > 0) return null;
  const k = dominantRep(s);
  const next = k ? [...TITLES[k]].reverse().find(([n]) => s.rep[k] >= n)![1] : '名もなき牙';
  if (next === s.title) return null;
  s.title = next;
  return next;
}

export function addRep(s: GameState, k: RepKey, v: number) {
  s.rep[k] = clamp(Math.round(s.rep[k] + v), 0, 100);
}

export function karmaLabel(k: number) {
  if (k >= 60) return '聖君';
  if (k >= 25) return '善';
  if (k > -25) return '中庸';
  if (k > -60) return '悪';
  return '外道';
}

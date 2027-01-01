/** リール。12の目が回り、止めた所の目が結果になる。冒険のリールは半分の確率で1目すべる */
import type { Eye, Grade } from './types';
import { clamp, hashStr, mulberry32 } from './rng';

export const EYES = 12;
/** 冒険の目の並び。腕前が上がるほど成功が増え、難しいほど大失敗が増える */
export function fieldEyes(skill: number, stat: number, diff: number, seed: string, raw = false): Eye[] {
  // スキルのない者の見よう見まね。成功の目は1つだけ
  if (raw) return spread([2, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1], seed);
  const edge = skill * 1.4 + (stat - 10) / 4 - diff;
  const ok = clamp(Math.round(6 + edge), 2, 10);
  const bomb = clamp(Math.round(1.6 - edge * 0.45), 0, Math.min(4, EYES - ok));
  const great = skill >= 4 ? 2 : skill >= 1 || edge > 1 ? 1 : 0;
  const bag: Eye[] = [...Array<Eye>(Math.min(great, ok)).fill(3), ...Array<Eye>(Math.max(0, ok - great)).fill(2), ...Array<Eye>(bomb).fill(0)];
  while (bag.length < EYES) bag.push(1);
  return spread(bag, seed);
}
const COUNT = [[7, 3, 2, 0, 0], [6, 3, 2, 1, 0], [5, 3, 2, 1, 1], [4, 3, 3, 1, 1], [3, 3, 3, 2, 1], [2, 3, 3, 2, 2], [1, 3, 3, 3, 2]] as const;
/** 戦いの目の並び。1〜5は技のレベル */
export function battleEyes(skill: number, seed: string): Eye[] {
  const c = COUNT[clamp(Math.round(skill), 0, 6)]!;
  return spread(c.flatMap((n, i) => Array<Eye>(n).fill((i + 1) as Eye)), seed);
}
/** 同じ目が固まらないように散らす。種が同じなら並びも同じなので、覚えてねらえる */
function spread(bag: Eye[], seed: string): Eye[] {
  const r = mulberry32(hashStr(seed)); let best = bag; let score = -Infinity;
  for (let k = 0; k < 24; k++) {
    const a = [...bag]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
    let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i]! - a[(i + 1) % a.length]!); if (s > score) { score = s; best = a; }
  }
  return best;
}
export const gradeOf = (e: Eye): Grade => (e === 3 ? 'great' : e === 2 ? 'good' : e === 1 ? 'miss' : 'bomb');
export const isOk = (g: Grade) => g === 'great' || g === 'good';
/** ねらわずに止めたときの成功率(%) */
export const okRate = (eyes: Eye[]) => Math.round((eyes.filter((e) => e >= 2).length / eyes.length) * 100);
export const LV_RATE = [0, 1, 1.3, 1.65, 2.1, 2.7];

import type { DiceInfo, Outcome, StatKey } from './types';
import { irand } from './rng';

export const STAT_LABEL: Record<StatKey, string> = { might: '武勇', wit: '知略', charm: '魅力', stealth: '隠密' };
export const OUTCOME_LABEL: Record<Outcome, string> = {
  critical: '大成功', success: '成功', partial: 'ぎりぎり成功', failure: '失敗', fumble: '大失敗',
};

export const statMod = (v: number) => Math.floor(v / 2);

/** 2d6 + 修正 ≧ 目標値。6ゾロは必ず大成功、1ゾロは必ず大失敗。1足りないだけなら「ぎりぎり成功」 */
export function judgeRoll(d1: number, d2: number, mod: number, dc: number): Outcome {
  if (d1 === 6 && d2 === 6) return 'critical';
  if (d1 === 1 && d2 === 1) return 'fumble';
  const total = d1 + d2 + mod;
  if (total >= dc) return 'success';
  if (total === dc - 1) return 'partial';
  return 'failure';
}

export function rollDice(p: { stat: StatKey; statValue: number; bonus: number; dc: number; actor: string; reason: string }): DiceInfo {
  const d1 = irand(1, 6);
  const d2 = irand(1, 6);
  const mod = statMod(p.statValue);
  return {
    d1, d2, stat: p.stat, mod, bonus: p.bonus, dc: p.dc, actor: p.actor, reason: p.reason,
    total: d1 + d2 + mod + p.bonus,
    outcome: judgeRoll(d1, d2, mod + p.bonus, p.dc),
  };
}

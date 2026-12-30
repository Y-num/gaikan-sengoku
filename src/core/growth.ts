/** 国の育ち。島ごとに 0〜100 で持ち、5段階で見た目と収入が変わる */
import { PLAYER, baseName, hasTag } from './state';
import { clamp } from './rng';
import type { Badge, BaseState, GameState } from './types';

export const STAGES = ['荒れ地', '芽ぶき', '若葉', '実り', '花ざかり'] as const;
export const stageOf = (growth: number) => Math.min(STAGES.length - 1, Math.max(0, Math.floor(growth / 20)));
export const stageName = (growth: number) => STAGES[stageOf(growth)]!;
/** 収入の上乗せ(%)。花ざかりで +32% */
export const growthBonus = (growth: number) => stageOf(growth) * 8;
/** 次の段階まであといくつか。最後まで育っていれば 0 */
export const toNext = (growth: number) => (stageOf(growth) >= STAGES.length - 1 ? 0 : (stageOf(growth) + 1) * 20 - growth);

/** この状態の間は、育つどころか枯れていく */
export const WITHER = ['炎上', '毒汚染', '暴動', '疫病', '飢餓'] as const;
export const isWithering = (b: BaseState) => WITHER.some((t) => hasTag(b, t));

export function addGrowth(b: BaseState, n: number): number {
  const before = b.growth;
  b.growth = clamp(Math.round(before + n), 0, 100);
  return b.growth - before;
}
/** 明日の朝、どれだけ育つか */
export function dailyGrowth(s: GameState, b: BaseState): number {
  const bad = WITHER.filter((t) => hasTag(b, t)).length;
  if (bad) return -Math.min(12, bad * 7);
  const happy = hasTag(b, '祝福') || hasTag(b, '民心掌握') ? 2 : 0;
  if (b.owner === PLAYER) return 3 + happy;
  return s.factions[b.owner]?.stance === 'vassal' || s.factions[b.owner]?.stance === 'alliance' ? 2 : happy;
}
/** 朝の育ち。段階が変わった自分の島だけを知らせる */
export function tickGrowth(s: GameState, notes: string[], badges: Badge[]) {
  for (const b of Object.values(s.bases)) {
    const was = stageOf(b.growth);
    addGrowth(b, dailyGrowth(s, b));
    const now = stageOf(b.growth);
    if (b.owner !== PLAYER || was === now) continue;
    if (now > was) { notes.push(`${baseName(b.id)}が「${STAGES[now]!}」に育った。${GROWN[now]!}`); badges.push({ text: `${baseName(b.id)} ${STAGES[now]!}`, tone: 'good' }); }
    else { notes.push(`${baseName(b.id)}の緑が枯れ、「${STAGES[now]!}」に戻ってしまった。`); badges.push({ text: `${baseName(b.id)} ${STAGES[now]!}`, tone: 'bad' }); }
  }
}
const GROWN = ['', '灰の下から、最初の芽が顔を出している。', '苔が石垣を覆い、鳥が戻ってきた。', '畑に麦が揺れ、新しい家から煙が上がる。', '島じゅうに花が咲き、夜は窓の灯りが絶えない。'];

/** 島の気配。善政なら花が咲き、悪政や鉄棺帝国の土地ではいばらと茸が茂る */
export const moodOf = (s: GameState, b: BaseState): 'bloom' | 'thorn' => (b.owner === PLAYER ? (s.karma <= -25 ? 'thorn' : 'bloom') : b.owner === 'coffin' ? 'thorn' : 'bloom');

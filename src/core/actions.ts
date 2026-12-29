/** 行動1回分の状態遷移（UIとテストの両方から使う純粋関数） */
import type { DiceInfo, GameState, Suggestion } from './types';
import type { Judgement, Resolution } from '../gm/types';
import { repeatKey, suggest } from '../gm/localGM';
import { applyStatePatch } from './patch';
import { pushLog } from './state';
import { remember } from './memory';
import { rollDice } from './dice';

export function rollFor(s: GameState, j: Judgement): DiceInfo {
  const actor = s.chars[j.actorId] ?? s.chars.noa!;
  return rollDice({ stat: j.stat, statValue: actor.stats[j.stat], bonus: j.bonus, dc: j.dc, actor: actor.name, reason: j.reason });
}

export function applyResolution(prev: GameState, text: string, j: Judgement, dice: DiceInfo | null, r: Resolution, selected?: string | null): GameState {
  const { state: s, badges } = applyStatePatch(prev, r.patch);
  if (dice) {
    s.ap = Math.max(0, s.ap - 1);
    s.stats.schemes += 1;
    if (dice.outcome === 'critical') s.stats.crits += 1;
    if (dice.outcome === 'fumble') s.stats.fumbles += 1;
    const k = repeatKey(j.intent, j.baseId, j.charId);
    s.flags[k] = (s.flags[k] ?? 0) + 1;
    remember(s, text, r.narration);
  } else if (j.intent !== 'ask') {
    remember(s, text, r.narration);
  }
  pushLog(s, { kind: 'gm', title: r.title, text: r.narration, badges, ...(dice ? { dice } : {}) });
  s.suggestions = mergeSuggestions(r.suggestions, suggest(s, selected));
  return s;
}

const mergeSuggestions = (ai: Suggestion[] | undefined, local: Suggestion[]) => (ai?.length ? ai : local).slice(0, 4);

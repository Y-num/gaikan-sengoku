import type { BattleEffect, BattleState, DiceInfo, GameState, StatKey, Suggestion } from '../core/types';

export interface GMContext {
  state: GameState;
  text: string;
  /** 行動アプローチのショートカット（intents.ts の id） */
  tag?: string | null;
  /** マップで選択中の拠点 */
  selectedBase?: string | null;
  /** 捕虜パネルなどから明示的に指定された相手 */
  charId?: string | null;
}

export interface Judgement {
  intent: string;
  secondary?: string | null;
  /** 判定不要（軍議・質問など） */
  noRoll?: boolean;
  stat: StatKey;
  dc: number;
  bonus: number;
  notes: string[];
  actorId: string;
  reason: string;
  baseId: string | null;
  charId: string | null;
  factionId: string | null;
  usedItem?: string | null;
}

export interface Resolution {
  title?: string;
  narration: string;
  patch: unknown;
  suggestions?: Suggestion[];
}

export interface BattleTrickContext { state: GameState; battle: BattleState; actorUid: string; text: string; trick: string }
export interface BattleJudgement { stat: StatKey; dc: number; bonus: number; reason: string; intent: string; targetUid: string | null }
export interface BattleResolution { narration: string; effects: BattleEffect[]; patch?: unknown }

export interface GameMaster {
  judge(ctx: GMContext): Promise<Judgement>;
  resolve(ctx: GMContext, j: Judgement, dice: DiceInfo | null): Promise<Resolution>;
  judgeBattle(ctx: BattleTrickContext): Promise<BattleJudgement>;
  resolveBattle(ctx: BattleTrickContext, j: BattleJudgement, dice: DiceInfo): Promise<BattleResolution>;
}

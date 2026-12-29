/** LLM を GM として使う実装。どの段階で失敗しても擬似GMの裁定に落ちるので、ゲームは止まらない */
import type { BattleEffect, GameState, StatKey } from '../core/types';
import { clamp } from '../core/rng';
import { resolveBase, resolveChar, resolveFaction } from '../core/patch';
import { foldTargets } from '../core/memory';
import type { BattleJudgement, GameMaster, Judgement } from './types';
import { interpret, judgeBattleLocal, resolveBattleLocal, resolveLocal } from './localGM';
import { chat, extractJson, type LLMSettings } from './providers';
import {
  BATTLE_JUDGE_SYSTEM, BATTLE_RESOLVE_SYSTEM, JUDGE_SYSTEM, RESOLVE_SYSTEM, SUMMARY_SYSTEM, describeBattle, describeDice, describeState,
} from './prompt';

const STATS: StatKey[] = ['might', 'wit', 'charm', 'stealth'];
const text = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? [...v.trim()].slice(0, max).join('') : null);
const int = (v: unknown, lo: number, hi: number, d: number) => { const n = Number(v); return v !== null && v !== '' && Number.isFinite(n) ? clamp(Math.round(n), lo, hi) : d; };
const statOf = (v: unknown, d: StatKey) => (STATS.includes(v as StatKey) ? (v as StatKey) : d);

export function createAIGM(settings: () => LLMSettings, onFallback: (reason: string) => void): GameMaster {
  const ask = async (system: string, user: string) => {
    const j = extractJson(await chat(settings(), { system, user, json: true }));
    if (!j) throw new Error('応答をJSONとして読めませんでした');
    return j;
  };
  const fail = (e: unknown) => onFallback(e instanceof Error ? e.message : String(e));

  return {
    async judge(ctx) {
      const local = interpret(ctx);
      try {
        const r = await ask(JUDGE_SYSTEM, `# 現在の状態\n${describeState(ctx.state, ctx.selectedBase)}\n\n# プレイヤーの行動宣言${ctx.tag ? `（アプローチ: ${ctx.tag}）` : ''}${ctx.charId ? `（相手: ${ctx.charId}）` : ''}\n${ctx.text}`);
        const actor = resolveChar(ctx.state, r.actorId);
        const char = resolveChar(ctx.state, r.charId);
        const j: Judgement = {
          ...local,
          noRoll: r.noRoll === true,
          stat: statOf(r.stat, local.stat),
          // 所持品と具体策の有利は local の bonus に残す
          dc: int(r.dc, 5, 16, local.dc),
          notes: [text(r.reason, 30), ...local.notes.filter((n) => n.startsWith('具体策') || (!!local.usedItem && n.startsWith(local.usedItem)))].filter((x): x is string => !!x),
          actorId: actor?.status === 'ally' ? actor.id : local.actorId,
          baseId: resolveBase(r.baseId) ?? local.baseId,
          charId: ctx.charId ?? (char && char.id !== 'noa' ? char.id : local.charId),
          factionId: resolveFaction(r.factionId, ctx.state) ?? local.factionId,
          reason: text(r.label, 16) ?? local.reason,
        };
        return j;
      } catch (e) { fail(e); return local; }
    },

    async resolve(ctx, j, dice) {
      try {
        const r = await ask(RESOLVE_SYSTEM, [
          `# 現在の状態\n${describeState(ctx.state, ctx.selectedBase)}`,
          `# プレイヤーの行動宣言\n${ctx.text}`,
          `# 対象\n拠点:${j.baseId ?? 'なし'} 武将:${j.charId ?? 'なし'} 勢力:${j.factionId ?? 'なし'}${j.usedItem ? ` 使用した品:${j.usedItem}(消費するなら items.remove に)` : ''}`,
          dice ? `# 判定結果\n${describeDice(dice)}` : '# 判定なし（質問・会話）。patch は空にし、配下の口調で助言する。',
        ].join('\n\n'));
        const narration = text(r.narration, 700);
        if (!narration) throw new Error('ナレーションがありませんでした');
        const suggestions = Array.isArray(r.suggestions) ? r.suggestions.map((x) => text(x, 40)).filter((x): x is string => !!x).slice(0, 4).map((t) => ({ text: t, tag: '' })) : undefined;
        return { title: `🕯 ${j.reason}`, narration, patch: r.patch ?? {}, suggestions: suggestions?.length ? suggestions : undefined };
      } catch (e) {
        fail(e);
        const local = j.noRoll ? { ...interpret(ctx), noRoll: true, intent: 'ask' } : j;
        return resolveLocal(ctx, local, dice);
      }
    },

    async judgeBattle(ctx) {
      const local = judgeBattleLocal(ctx);
      // 定型の奇策はテンポ優先でローカル判定のまま
      if (ctx.trick !== 'free') return local;
      try {
        const r = await ask(BATTLE_JUDGE_SYSTEM, `${describeBattle(ctx.battle)}\n\n# 行動宣言（実行者: ${unitName(ctx.battle, ctx.actorUid)}）\n${ctx.text}`);
        const target = ctx.battle.units.find((u) => !u.out && u.name === r.target);
        const j: BattleJudgement = { ...local, stat: statOf(r.stat, local.stat), dc: int(r.dc, 6, 16, local.dc), reason: text(r.label, 16) ?? local.reason, targetUid: target?.uid ?? local.targetUid };
        return j;
      } catch (e) { fail(e); return local; }
    },

    async resolveBattle(ctx, j, dice) {
      if (ctx.trick !== 'free') return resolveBattleLocal(ctx, j, dice);
      try {
        const r = await ask(BATTLE_RESOLVE_SYSTEM, `${describeBattle(ctx.battle)}\n\n# 行動宣言（実行者: ${unitName(ctx.battle, ctx.actorUid)}）\n${ctx.text}\n\n# 判定結果\n${describeDice(dice)}`);
        const narration = text(r.narration, 400);
        if (!narration) throw new Error('ナレーションがありませんでした');
        return { narration, effects: (Array.isArray(r.effects) ? r.effects : []) as BattleEffect[] };
      } catch (e) { fail(e); return resolveBattleLocal(ctx, j, dice); }
    },
  };
}
const unitName = (b: { units: { uid: string; name: string }[] }, uid: string) => b.units.find((u) => u.uid === uid)?.name ?? 'ノア';

/** 古い履歴をLLMに要約させる。失敗したら null（呼び出し側でローカル要約） */
export async function summarizeWithAI(settings: LLMSettings, s: GameState): Promise<string | null> {
  try {
    const old = foldTargets(s).map((m) => `${m.turn}日目「${m.action}」→${m.result}`).join('\n');
    return (await chat(settings, { system: SUMMARY_SYSTEM, user: `# これまでの要約\n${s.memory.summary || 'なし'}\n\n# 新しい出来事\n${old}`, json: false })).trim() || null;
  } catch { return null; }
}

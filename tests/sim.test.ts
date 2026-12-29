import { afterEach, describe, expect, it } from 'vitest';
import { mulberry32, setRandom, pick, chance } from '../src/core/rng';
import { newGame, basesOf, captives, isReachable, foodUpkeep, allies } from '../src/core/state';
import { answerAttack, COMMANDS, endTurn, finishBattle, refillTroops, treatCaptive } from '../src/core/strategy';
import { applyStatePatch } from '../src/core/patch';
import { act, applyIntro, chooseAction, createBattle, forceRatio } from '../src/core/battle';
import { applyResolution, rollFor } from '../src/core/actions';
import { interpret, resolveLocal } from '../src/gm/localGM';
import { EVENT } from '../src/data/events';
import type { GameState } from '../src/core/types';

afterEach(() => setRandom(null));

function fight(s0: GameState, baseId: string, kind: 'attack' | 'defense', f?: string) {
  const s = structuredClone(s0);
  s.pendingAttack = null;
  const b = createBattle(s, baseId, kind, f); s.battle = b;
  applyIntro(b);
  let i = 0; while (!b.result && i++ < 900) act(b, chooseAction(b));
  return finishBattle(s);
}
function scheme(s: GameState, text: string, tag: string, base: string, charId?: string) {
  const ctx = { state: s, text, tag, selectedBase: base, charId };
  const j = interpret(ctx); const d = rollFor(s, j);
  return applyResolution(s, text, j, d, resolveLocal(ctx, j, d));
}
const STYLES = {
  hero: ['negotiate', 'charity', 'infiltrate', 'persuade', 'raid', 'rescue'],
  villain: ['poison', 'arson', 'threaten', 'pillage', 'assassinate', 'sabotage'],
  schemer: ['disinfo', 'bribe', 'rumor', 'seduce', 'infiltrate', 'sabotage'],
};
function play(style: keyof typeof STYLES, seed: number) {
  setRandom(mulberry32(seed));
  let s = newGame(); let lost = 0; let guard = 0; let wins = 0;
  while (!s.ending && guard++ < 60) {
    if (s.pendingEvent) {
      const e = EVENT[s.pendingEvent]!; const c = pick(e.choices);
      s = applyStatePatch(s, c.check && chance(0.4) ? c.failPatch : c.patch).state; s.pendingEvent = null;
    }
    if (s.pendingAttack) {
      if (allies(s).some((c) => c.troops > 40)) { const r = fight(s, s.pendingAttack.baseId, 'defense', s.pendingAttack.faction); s = r.state; if (r.report.result !== 'win') lost++; }
      else s = answerAttack(s, 'tribute');
      if (s.ending) break;
    }
    let n = 0;
    while (s.ap > 0 && n++ < 14 && !s.ending) {
      const cap = captives(s)[0];
      if (cap && s.ap > 1) { s = style === 'hero' ? scheme(s, '登用', 'persuade', 'fort', cap.id) : style === 'villain' ? scheme(s, '脅す', 'threaten', 'fort', cap.id) : applyStatePatch(s, treatCaptive(s, cap.id, 'ransom')!.patch).state; continue; }
      if (s.food < foodUpkeep(s) * 1.5 && s.gold >= 50) { s = applyStatePatch(s, COMMANDS[1]!.run(s).patch).state; s.ap--; continue; }
      if (s.gold < 60) { s = applyStatePatch(s, COMMANDS[0]!.run(s).patch).state; s.ap--; continue; }
      const t = Object.values(s.bases).filter((b) => b.owner !== 'wolf' && isReachable(s, b.id) && !['alliance', 'vassal', 'truce'].includes(s.factions[b.owner]!.stance)).sort((a, b) => forceRatio(s, b.id) - forceRatio(s, a.id))[0];
      if (!t) { s = scheme(s, '話し合う', 'negotiate', pick(Object.values(s.bases)).id); continue; }
      const c = structuredClone(s); refillTroops(c); s = c;
      if (s.ap >= 2 && forceRatio(s, t.id) > 1.0) { s.ap -= 2; const r = fight(s, t.id, 'attack'); s = r.state; if (r.report.result === 'win') wins++; else lost++; continue; }
      if (s.troops < 60 && s.gold >= 100) { s = applyStatePatch(s, COMMANDS[2]!.run(s).patch).state; s.ap--; continue; }
      s = scheme(s, '策を巡らせ、周到に準備して実行に移す作戦を行う', pick(STYLES[style]), t.id);
    }
    if (!s.ending) s = endTurn(s);
  }
  return { s, lost, wins };
}
describe('全編シミュレーション', () => {
  it.each(Object.keys(STYLES) as (keyof typeof STYLES)[])('%s プレイで完走できる', (style) => {
    const ends: Record<string, number> = {}; let turns = 0; let won = 0; let lost = 0; let wins = 0; let coalition = 0; const N = 60; const by10: number[] = [];
    for (let i = 0; i < N; i++) {
      const r = play(style, i * 31 + 5);
      ends[r.s.ending ?? 'none'] = (ends[r.s.ending ?? 'none'] ?? 0) + 1; lost += r.lost; wins += r.wins;
      if (r.s.ending && !['fallen', 'deadline'].includes(r.s.ending)) { won++; turns += r.s.turn; }
      if (r.s.flags.coalitionCd || r.s.coalition) coalition++;
      by10.push(basesOf(r.s, 'wolf').length);
      expect(r.s.ending).toBeTruthy(); JSON.parse(JSON.stringify(r.s));
    }
    console.log(style, ends, 'win', won, 'avgTurn', (turns / Math.max(1, won)).toFixed(1), 'battles W/L', (wins / N).toFixed(1), (lost / N).toFixed(1), 'coal', coalition);
  }, 60000);
});

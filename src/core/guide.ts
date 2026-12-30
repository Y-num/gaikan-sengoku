/** 「いま何をすればいいか」「どれくらい勝てそうか」をプレイヤーに伝えるための計算 */
import { BASES } from '../data/bases';
import { PLAYER } from '../data/world';
import { EFFECT_HINT } from '../data/hints';
import { INTENT } from '../data/intents';
import { interpret } from '../gm/localGM';
import { forceRatio } from './battle';
import { judgeRoll, statMod } from './dice';
import { allies, baseName, basesOf, captives, foodUpkeep, isPacified, isReachable } from './state';
import type { GameState, StatKey } from './types';
import { stageName } from './growth';

/** 2d6判定が成功以上（ぎりぎり成功を含む）になる確率 0-100 */
export function successRate(mod: number, dc: number): number {
  let n = 0;
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (!['failure', 'fumble'].includes(judgeRoll(a, b, mod, dc))) n++;
  return Math.round((n / 36) * 100);
}
export const rateTone = (p: number) => (p >= 65 ? 'good' : p >= 40 ? 'warn' : 'bad');

export interface Preview { icon: string; label: string; actor: string; stat: StatKey; rate: number; effect: string }
/** その行動を今やったらどうなるかの見込み（内蔵GMの判定基準で計算） */
export function preview(s: GameState, text: string, tag: string | null | undefined, selected: string | null, charId?: string | null): Preview | null {
  const j = interpret({ state: s, text, tag, selectedBase: selected, charId });
  if (j.noRoll) return null;
  const a = s.chars[j.actorId] ?? s.chars.noa!; const d = INTENT[j.intent];
  const captive = j.charId && s.chars[j.charId]?.status === 'captive';
  return { icon: d?.icon ?? '✦', label: d?.label ?? 'ひらめき', actor: a.name, stat: j.stat, rate: successRate(statMod(a.stats[j.stat]) + j.bonus, j.dc), effect: captive ? '捕虜が仲間になる、または心を開く' : EFFECT_HINT[j.intent] ?? EFFECT_HINT.other! };
}

export interface Odds { mark: string; label: string; tone: 'good' | 'warn' | 'bad' }
/** しきい値は自動戦闘6000回の実測に合わせてある（1.3以上でほぼ全勝、0.98以上で8割強、0.82前後で五分） */
export function odds(ratio: number): Odds {
  if (ratio >= 1.3) return { mark: '◎', label: '楽勝', tone: 'good' };
  if (ratio >= 0.98) return { mark: '○', label: '勝てそう', tone: 'good' };
  if (ratio >= 0.82) return { mark: '△', label: '五分五分', tone: 'warn' };
  if (ratio >= 0.6) return { mark: '×', label: 'きつい', tone: 'bad' };
  return { mark: '×', label: '勝てない', tone: 'bad' };
}

/** いま攻め込める拠点（道がつながっていて、まだ味方でない） */
export const attackable = (s: GameState) => BASES.filter((b) => s.bases[b.id]!.owner !== PLAYER && !isPacified(s, s.bases[b.id]!) && isReachable(s, b.id)).map((b) => b.id);

export type GuideTab = 'act' | 'march' | 'home' | 'officers';
export interface Step { text: string; why: string; button: string; go: { tab: GuideTab; base?: string } | 'refill' | 'next' }

/** 次の一手のおすすめ */
export function nextStep(s: GameState): Step {
  if (s.ap <= 0) return { text: '今日の行動はおしまい', why: '次の日になると、また行動できます', button: '次の日へ', go: 'next' };
  const cap = captives(s)[0];
  if (cap) return { text: `捕虜の${cap.name}を仲間にしよう`, why: '仲間が増えるほど戦いが楽になります', button: '会いに行く', go: { tab: 'officers' } };
  const starving = s.food < foodUpkeep(s) * 2;
  if (starving && s.gold >= 50) return { text: '食料が足りない！買い足そう', why: 'なくなると兵が逃げ出します', button: '食料を買う', go: { tab: 'home' } };
  const team = s.formation.flatMap((id) => (id && s.chars[id] ? [s.chars[id]!] : []));
  const lost = team.reduce((a, c) => a + c.maxTroops - c.troops, 0);
  if (lost >= 30 && s.troops >= 20) return { text: '減った兵を補充しよう', why: '控えの兵を部隊に入れます。行動は減りません', button: '補充する', go: 'refill' };
  const idleAlly = allies(s).find((c) => !s.formation.includes(c.id));
  if (idleAlly && s.formation.some((x) => !x)) return { text: `${idleAlly.name}を部隊に入れよう`, why: '空いている枠に置くと一緒に戦えます', button: '編成する', go: { tab: 'march' } };

  const targets = attackable(s).filter((id) => !['alliance', 'truce', 'vassal'].includes(s.factions[s.bases[id]!.owner]?.stance ?? 'war'));
  const best = targets.map((id) => [id, forceRatio(s, id)] as const).sort((a, b) => b[1] - a[1])[0];
  if (!best) return { text: '残りの勢力と話をつけよう', why: '同盟相手と仲良くなる（友好80以上）と、その拠点も味方に数えます', button: '交渉する', go: { tab: 'act' } };
  const [id, r] = best; const n = baseName(id);
  if (r >= 0.98 && s.ap >= 2) return { text: `${n}に攻め込もう`, why: `今なら${odds(r).label}。勝てば拠点が手に入ります`, button: '攻める準備', go: { tab: 'march', base: id } };
  if (r < 0.7 && s.troops < 80 && s.gold >= 60) return { text: '兵が足りない。兵を雇おう', why: '控えの兵は、部隊の空いた枠にも入ります', button: '兵を雇う', go: { tab: 'home' } };
  const bare = basesOf(s, PLAYER).filter((b) => b.growth < 60).sort((a, b) => a.growth - b.growth)[0];
  if (r >= 0.98 && s.ap === 1 && bare && s.gold >= 100) return { text: `残り1回で${baseName(bare.id)}を育てよう`, why: `今は「${stageName(bare.growth)}」。育つほど毎朝の収入が増えます`, button: '島を育てる', go: { tab: 'home', base: bare.id } };
  return { text: `${n}を作戦で弱らせよう`, why: r >= 0.98 ? '攻めるには行動が2回必要。残り1回は作戦に使えます' : `今は${odds(r).label}。敵を減らしてから攻めましょう`, button: '作戦を選ぶ', go: { tab: 'act', base: id } };
}

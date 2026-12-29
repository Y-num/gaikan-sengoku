/** GMに渡す会話履歴の要約メモリ。直近は原文、古いものは要約に畳み込む */
import type { GameState } from './types';

const RECENT_MAX = 10;
const FOLD = 5;
const SUMMARY_MAX = 1400;

export function remember(s: GameState, action: string, result: string) {
  s.memory.recent.push({ turn: s.turn, action: clip(action, 80), result: clip(result.replace(/\s+/g, ' '), 140) });
}
const clip = (t: string, n: number) => ([...t].length > n ? [...t].slice(0, n - 1).join('') + '…' : t);

export const needsFold = (s: GameState) => s.memory.recent.length > RECENT_MAX;
export const foldTargets = (s: GameState) => s.memory.recent.slice(0, FOLD);

/** ローカル要約：古い行動を1行ずつの年表に圧縮する */
export function foldLocally(s: GameState) {
  const lines = s.memory.recent.splice(0, FOLD).map((m) => `${m.turn}日目:${clip(m.action, 30)}→${clip(m.result, 40)}`);
  const all = [...(s.memory.summary ? s.memory.summary.split('\n') : []), ...lines];
  while (all.join('\n').length > SUMMARY_MAX && all.length > 1) all.shift();
  s.memory.summary = all.join('\n');
}
/** LLM が書いた要約で置き換える */
export function foldWith(s: GameState, summary: string, count: number) {
  s.memory.recent.splice(0, count);
  s.memory.summary = clip(summary.trim(), SUMMARY_MAX);
}

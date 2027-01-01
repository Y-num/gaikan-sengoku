/** 名声の記録。遊びのあちこちから数え、届いた実績を知らせる */
import type { Battle } from '../saga/types';
import { FOES } from '../saga/foes';
import { starsOf } from '../saga/fight';
import { bless, winners } from '../saga/game';
import { backfill, count, META_KEY, peak, perksOf, saveMeta, settleHonors, type Meta } from '../saga/meta';
import { bump, toast, ui } from './store';
import { sfx } from '../audio/sfx';

export const jot = (f: (m: Meta) => void) => { f(ui.meta); saveMeta(ui.meta); };
export const tally = (k: string, n = 1) => { if (n > 0) jot((m) => count(m, k, n)); };
/** 届いた実績を認める。quiet なら、知らせずに返す */
export function honors(quiet = false) { const g = ui.game; if (g) { peak(ui.meta, 'feats', g.feats.length); peak(ui.meta, 'crew', Object.keys(g.members).length); } const got = settleHonors(ui.meta); if (!got.length) return got; saveMeta(ui.meta); if (!quiet) { sfx('capture'); toast([ui.toast?.text, ...got.map((x) => `実績「${x.name}」　名声+${x.fame}`)].filter(Boolean).join('\n')); } return got; }
/** 勝った戦いを数える。新しく見つけた型の名を返す */
export function wonBattle(b: Battle, arts: number): string[] {
  const m = ui.meta; const s = starsOf(b); const foes = b.fighters.filter((f) => f.side === 'foe'); const fresh = [...new Set(b.kata)].filter((k) => !m.kata.includes(k)); m.kata.push(...fresh);
  count(m, 'wins'); if (arts > 0) count(m, 'arts', arts); if (b.cracks) count(m, 'crack', b.cracks); if (b.fives) count(m, 'five', b.fives); if (s.safe && s.chain && s.swift) count(m, 'fine'); const boss = foes.filter((f) => f.boss).length; if (boss) count(m, 'boss', boss); const elite = foes.filter((f) => f.elite).length; if (elite) count(m, 'elite', elite);
  for (const f of foes) if (FOES[f.ref]) m.foes[f.ref] = (m.foes[f.ref] ?? 0) + 1; saveMeta(m); return fresh;
}
/** 石碑・レリック・図鑑の力を、いまの隊に写し直す */
export const empower = () => { if (ui.game) bless(ui.game, perksOf(ui.meta)); bump(); };
/** はじめて開いたとき、これまでのセーブの歩みを写す */
export function firstLook() { try { if (localStorage.getItem(META_KEY) !== null) return; } catch { return; } const won = winners(); if (ui.saved) backfill(ui.meta, ui.saved, won); else if (won.length) peak(ui.meta, 'ends', won.length); settleHonors(ui.meta); saveMeta(ui.meta); }

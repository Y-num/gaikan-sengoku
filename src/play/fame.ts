/** 名声の記録。遊びのあちこちから数え、届いた実績を知らせる */
import type { Battle } from '../saga/types';
import { FOES } from '../saga/foes';
import { starsOf } from '../saga/fight';
import { AIM } from '../saga/tactics';
import { bless, rankNow, winners } from '../saga/game';
import { backfill, count, META_KEY, peak, perksOf, saveMeta, settleHonors, type Meta } from '../saga/meta';
import { lvOf } from '../saga/towns';
import { TOWN, TOWN_IDS } from '../saga/wares';
import { REGION, SITE, extent, farHeld, farName, regionOpen } from '../saga/sites';
import { arrive, findBy, nameOfPlace, nextTrail, notice } from '../saga/trails';
import { meeting } from '../saga/trip';
import { questStep } from '../saga/quests';
import { LEVELS } from '../saga/weave';
import { bump, keep, talk, toast, ui } from './store';
import { sfx } from '../audio/sfx';

export const jot = (f: (m: Meta) => void) => { f(ui.meta); saveMeta(ui.meta); };
export const tally = (k: string, n = 1) => { if (n <= 0) return; jot((m) => count(m, k, n)); const t = ui.game?.trip; if (t && !OWN.includes(k)) (t.did ??= {})[k] = (t.did[k] ?? 0) + n; pursue(k, n); };
/** 盤の決まりの側で数えているもの。二度は数えない */
const OWN = ['cast', 'lamp', 'pry'];
/** 引き受けたクエストを進める。果たしたら知らせる */
export function pursue(k: string, n = 1) { const g = ui.game; if (!g) return; /* 迷宮の中のことは控えておき、地上へもどってから数える */ if (g.run) { g.run.log[k] = (g.run.log[k] ?? 0) + n; return; } if (notice(g, k, rankNow(g))) setTimeout(() => void trace(), 900); const done = questStep(g, k, n); if (done.length) { sfx('capture'); toast(done.map((q) => `クエスト「${q.title}」を果たした。街で報告しよう`).join('\n')); } }
/** 見つけたものがあれば、その場面を見せて、地図に書きこむ。街でも盤でも、手のあいたときに1つずつ */
export async function trace(): Promise<boolean> {
  const g = ui.game; if (!g || g.run || ui.busy || ui.talk || ui.fin || ui.over || ui.battle || ui.event || ui.propose || ui.river || ui.squad || ui.parley || ui.brace || ui.rite || !(ui.screen === 'town' || ui.screen === 'field') || (g.trip && (!!g.trip.draft || meeting(g.trip)))) return false;
  arrive(g, rankNow(g)); const x = nextTrail(g); if (!x) return false; const town = TOWN[x.to]; const land = town && !regionOpen(g, town.land) ? REGION[town.land]! : null; const name = nameOfPlace(x.to) || farName(g, 1);
  findBy(g, x); keep(); sfx('page'); await talk([[null, x.text], ...(land ? [[null, land.say] as [null, string]] : [])], name); if (ui.game !== g) return true; sfx(town ? 'victory' : 'capture'); toast(`地図に「${name}」を書きこんだ`); tally('found'); keep(); bump(); return true;
}
/** 届いた実績を認める。quiet なら、知らせずに返す */
export function honors(quiet = false) { const g = ui.game; if (g) peak(ui.meta, 'feats', g.feats.length); /* 迷宮の隊の育ちは、その場かぎりなので数えない */ if (g && !g.run) { peak(ui.meta, 'crew', Object.keys(g.members).length); const ms = Object.values(g.members); peak(ui.meta, 'rank', Math.max(0, ...ms.map((x) => x.rank))); peak(ui.meta, 'plus', Math.max(0, ...[...g.weapons, ...g.wears].map((w) => w.plus))); peak(ui.meta, 'rune', Math.max(0, ...[...g.weapons, ...g.wears].flatMap((w) => (w.runes ?? []).map((r) => r.lv)))); peak(ui.meta, 'bonds', g.bonds.length); const made = Object.values(g.lab.made); peak(ui.meta, 'seat', Math.max(0, ...ms.map((x) => x.tower?.rank ?? 0))); peak(ui.meta, 'towers', new Set(ms.flatMap((x) => (x.tower ? [x.tower.id] : []))).size); peak(ui.meta, 'weave', made.length); peak(ui.meta, 'mastered', made.filter((n) => n >= LEVELS).length); peak(ui.meta, 'schools', Object.values(g.lab.school).reduce((a, n) => a + n, 0)); for (const b of g.bonds) peak(ui.meta, `bo:${b}`, 1); for (const t of TOWN_IDS) { const lv = lvOf(g, t); if (lv > 1) peak(ui.meta, `town:${t}`, lv); if (g.sagas[t]) peak(ui.meta, `saga:${t}`, g.sagas[t]!); } peak(ui.meta, `visit:${g.at}`, 1); for (const [id, s] of Object.entries(g.sites)) if (SITE[id]) peak(ui.meta, `site:${id}`, s.lv); const wide = extent(g); peak(ui.meta, 'found', wide.wild); peak(ui.meta, 'known1', g.heard.filter((id) => TOWN_IDS.includes(id)).length); peak(ui.meta, 'deep1', g.heard.filter((id) => id.startsWith('deep:')).length); peak(ui.meta, 'wilds', Object.entries(g.sites).filter(([id, s]) => id.startsWith('wild:') && s.lv > 0).length); peak(ui.meta, 'lands', wide.regions.length - 1); peak(ui.meta, 'far', wide.far); peak(ui.meta, 'held', farHeld(g)); } const got = settleHonors(ui.meta); if (!got.length) return got; saveMeta(ui.meta); if (!quiet) { sfx('capture'); toast([ui.toast?.text, ...got.map((x) => `実績「${x.name}」　名声+${x.fame}`)].filter(Boolean).join('\n')); } return got; }
/** 勝った戦いを数える。新しく見つけた型の名を返す */
export function wonBattle(b: Battle, arts: number): string[] {
  const m = ui.meta; const s = starsOf(b); const foes = b.fighters.filter((f) => f.side === 'foe'); const fresh = [...new Set(b.kata)].filter((k) => !m.kata.includes(k)); m.kata.push(...fresh);
  count(m, 'wins'); if (arts > 0) count(m, 'arts', arts); if (b.cracks) count(m, 'crack', b.cracks); if (b.fives) count(m, 'five', b.fives); if (s.safe && s.chain && s.swift) count(m, 'fine'); const boss = foes.filter((f) => f.boss).length; if (boss) count(m, 'boss', boss); const elite = foes.filter((f) => f.elite).length; if (elite) count(m, 'elite', elite);
  if (foes.length >= 4) count(m, 'mob'); if (b.round <= 1) count(m, 'swift'); for (const f of foes) if (FOES[f.ref]) m.foes[f.ref] = (m.foes[f.ref] ?? 0) + 1; for (const k of ['react', 'down', 'ult', 'duo', 'prop', 'stole', 'whim'] as const) if (b.tal[k]) count(m, `w:${k}`, b.tal[k]); if (AIM[b.aim]?.test(b)) count(m, 'w:aim'); saveMeta(m);
  pursue('wins'); if (boss) pursue('boss', boss); if (elite) pursue('elite', elite); if (b.cracks) pursue('crack', b.cracks); for (const f of foes) pursue(`slay:${f.ref}`); return fresh;
}
/** 石碑・レリック・図鑑の力を、いまの隊に写し直す */
export const empower = () => { if (ui.game) bless(ui.game, perksOf(ui.meta)); bump(); };
/** はじめて開いたとき、これまでのセーブの歩みを写す */
export function firstLook() { try { if (localStorage.getItem(META_KEY) !== null) return; } catch { return; } const won = winners(); if (ui.saved) backfill(ui.meta, ui.saved, won); else if (won.length) peak(ui.meta, 'ends', won.length); settleHonors(ui.meta); saveMeta(ui.meta); }

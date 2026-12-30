/** UI と純粋ロジックをつなぐ唯一の可変ストア */
import { useSyncExternalStore } from 'react';
import type { BattleState, DiceInfo, GameState, StatKey } from '../core/types';
import { PLAYER, allies, newGame, pushLog, baseName } from '../core/state';
import { applyStatePatch } from '../core/patch';
import { applyResolution, rollFor } from '../core/actions';
import { rollDice } from '../core/dice';
import { COMMANDS, answerAttack, checkEnding, endTurn, finishBattle, refillTroops, treatCaptive, type BattleReport, type Treatment } from '../core/strategy';
import { createBattle } from '../core/battle';
import { attackable } from '../core/guide';
import { clearLocal, loadLocal, saveLocal } from '../core/save';
import { foldLocally, foldWith, needsFold, remember } from '../core/memory';
import { EVENT } from '../data/events';
import { localGM, suggest } from '../gm/localGM';
import { createAIGM, summarizeWithAI } from '../gm/aiGM';
import { defaultLLMSettings, isConfigured, type LLMSettings } from '../gm/providers';
import type { GameMaster } from '../gm/types';
import { sfx } from '../audio/sfx';

export interface UIState {
  game: GameState | null;
  hasSave: boolean;
  busy: null | 'judge' | 'resolve';
  dice: DiceInfo | null;
  selected: string | null;
  report: BattleReport | null;
  toast: { text: string; id: number } | null;
  /** 結果の場面。log の id と、左右に立つ人物の絵 */
  scene: { log: number; left?: string; right?: string } | null;
  /** あそびかたの表示 */
  help: boolean;
  llm: LLMSettings;
}

const LLM_KEY = 'gaikan.llm';
function loadLLM(): LLMSettings {
  const d = defaultLLMSettings();
  try {
    const v = JSON.parse(localStorage.getItem(LLM_KEY) ?? 'null') as Partial<LLMSettings> | null;
    if (!v) return d;
    for (const k of ['gemini', 'openai', 'claude'] as const) {
      const c = v.configs?.[k];
      for (const f of ['endpoint', 'key', 'model'] as const) if (typeof c?.[f] === 'string') d.configs[k][f] = c[f];
    }
    if (v.provider && ['local', 'gemini', 'openai', 'claude'].includes(v.provider)) d.provider = v.provider;
  } catch { /* 壊れた設定は既定値に戻す */ }
  return d;
}

let ui: UIState = { game: null, hasSave: !!loadLocal(), busy: null, dice: null, selected: null, report: null, toast: null, scene: null, help: false, llm: loadLLM() };
const subs = new Set<() => void>();
/** やり直しやロード後に、古い非同期処理の結果を捨てるための世代番号 */
let session = 0;

export const getUI = () => ui;
export function setUI(p: Partial<UIState>) { ui = { ...ui, ...p }; subs.forEach((f) => f()); }
export const useUI = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, getUI);

function commit(game: GameState, p: Partial<UIState> = {}) {
  if (!saveLocal(game) && !ui.toast) toast('保存領域が使えないため、セーブされません');
  setUI({ game, hasSave: true, ...p });
}
let toastSeq = 0;
export function toast(text: string) {
  const id = ++toastSeq;
  setUI({ toast: { text, id } });
  setTimeout(() => { if (ui.toast?.id === id) setUI({ toast: null }); }, 2800);
}

const aiGM = createAIGM(() => ui.llm, (why) => toast(`AI-GM応答なし→擬似GMが代行（${why.slice(0, 46)}）`));
const gm = (): GameMaster => (isConfigured(ui.llm) ? aiGM : localGM);

/* ───── ダイス演出 ───── */
let diceDone: (() => void) | null = null;
export function showDice(info: DiceInfo) { return new Promise<void>((r) => { diceDone = r; setUI({ dice: info }); }); }
export function finishDice() { const f = diceDone; diceDone = null; setUI({ dice: null }); f?.(); }

/* ───── ゲームの開始と終了 ───── */
export function startNew() {
  session++;
  const g = newGame();
  g.suggestions = suggest(g, 'ferry');
  commit(g, { busy: null, dice: null, report: null, scene: null, selected: 'ferry', help: true });
}
export function continueSave() {
  const g = loadLocal();
  if (g) loadGame(g); else toast('セーブデータを読み込めませんでした');
}
export function loadGame(g: GameState) {
  session++;
  if (!g.suggestions.length) g.suggestions = suggest(g);
  commit(g, { busy: null, dice: null, report: null, scene: null, selected: attackable(g)[0] ?? null });
}
export function backToTitle() { session++; setUI({ game: null, busy: null, dice: null, report: null, scene: null }); }
export function resetAll() { clearLocal(); startNew(); }

/* ───── TRPG 行動 ───── */
export async function performAction(text: string, opt: { tag?: string | null; charId?: string | null } = {}) {
  const g0 = ui.game;
  if (!g0 || ui.busy || g0.battle || g0.pendingEvent || g0.pendingAttack || g0.ending) return;
  const clean = [...text.trim()].slice(0, 300).join('');
  if (!clean) return;
  if (g0.ap <= 0) { toast('今日はもう行動できません。「次の日へ」を押してください'); sfx('cancel'); return; }
  const my = session;
  sfx('confirm');
  const g1 = structuredClone(g0);
  pushLog(g1, { kind: 'player', text: clean });
  setUI({ game: g1, busy: 'judge' });
  const master = gm();
  const ctx = { state: g1, text: clean, tag: opt.tag || null, selectedBase: ui.selected, charId: opt.charId ?? null };
  try {
    const j = await master.judge(ctx);
    if (my !== session) return;
    let dice: DiceInfo | null = null;
    if (!j.noRoll) { dice = rollFor(g1, j); if (j.notes.length) dice.reason = `${j.reason}（${j.notes.slice(0, 4).join('・')}）`; }
    setUI({ busy: 'resolve' });
    // 裁定とダイス演出は並行させ、AI の待ち時間を演出で隠す
    const [r] = await Promise.all([master.resolve(ctx, j, dice), dice ? showDice(dice) : Promise.resolve()]);
    if (my !== session) return;
    const g2 = applyResolution(g1, clean, j, dice, r, ui.selected);
    checkEnding(g2);
    const face = (id: string | null) => (id ? (g2.chars[id] ?? g1.chars[id])?.sprite : undefined);
    const right = j.charId && j.charId !== j.actorId ? face(j.charId) : undefined;
    commit(g2, { busy: null, scene: { log: g2.logSeq, left: face(j.actorId), right } });
    void foldMemory();
  } catch (e) {
    if (my !== session) return;
    setUI({ game: g0, busy: null, dice: null });
    toast(`行動を処理できませんでした：${e instanceof Error ? e.message : e}`);
  }
}

async function foldMemory() {
  const g = ui.game;
  if (!g || !needsFold(g)) return;
  const my = session;
  const summary = isConfigured(ui.llm) ? await summarizeWithAI(ui.llm, g) : null;
  if (my !== session || !ui.game || !needsFold(ui.game)) return;
  const s = structuredClone(ui.game);
  if (summary) foldWith(s, summary, 5); else foldLocally(s);
  commit(s);
}

/* ───── 内政・捕虜・ターン ───── */
const idle = () => { const g = ui.game; return g && !ui.busy && !g.battle && !g.pendingEvent && !g.pendingAttack && !g.ending ? g : null; };

export function runCommand(id: string) {
  const g = idle(); const c = COMMANDS.find((x) => x.id === id);
  if (!g || !c) return;
  const no = g.ap < c.ap ? '行動回数が足りません' : c.can(g);
  if (no) { toast(no); sfx('cancel'); return; }
  const r = c.run(g, ui.selected);
  const { state, badges } = applyStatePatch(g, r.patch);
  state.ap -= c.ap;
  pushLog(state, { kind: 'gm', title: `${c.icon} ${c.label}`, text: r.text, badges });
  sfx('confirm'); commit(state); toast(`${c.label}：${badges.map((b) => b.text).join('　')}`);
}
export function refill() {
  const g = idle(); if (!g) return;
  const s = structuredClone(g); const n = refillTroops(s);
  if (!n) { toast(g.troops ? 'どの部隊も満員です' : '控えの兵がいません'); sfx('cancel'); return; }
  toast(`控えの兵${n}人を部隊に補充しました`); sfx('buff'); commit(s);
}
export function treat(id: string, how: Treatment) {
  const g = idle(); if (!g) return;
  const name = g.chars[id]?.name ?? '';
  const r = treatCaptive(g, id, how); if (!r) return;
  const { state, badges } = applyStatePatch(g, r.patch);
  const label = { ransom: '💰 身代金', release: '🕊 解放', execute: '⚰ 処刑' }[how];
  pushLog(state, { kind: 'gm', title: `${label}：${name}`, text: r.text, badges });
  remember(state, `捕虜${name}を${label.slice(2).trim()}`, r.text);
  sfx(how === 'execute' ? 'down' : how === 'release' ? 'success' : 'confirm'); commit(state, { scene: { log: state.logSeq, left: 'noa', right: state.chars[id]?.sprite } });
}
export function setFormation(f: (string | null)[]) { const g = ui.game; if (!g || g.battle) return; const s = structuredClone(g); s.formation = f; sfx('tap'); commit(s); }
export function nextTurn() {
  const g = idle(); if (!g) return;
  const s = endTurn(g);
  s.suggestions = suggest(s, ui.selected);
  sfx(s.pendingAttack ? 'gong' : 'turn'); commit(s, { scene: { log: s.log.findLast((l) => l.kind === 'system')?.id ?? s.logSeq } });
}
export function selectBase(id: string) {
  sfx('tap');
  const g = ui.game;
  // 選択に合わせて提案も切り替える（AIの提案が出ている間はそれを残す）
  if (g && !ui.busy && id !== ui.selected && g.suggestions.every((x) => x.tag)) { const s = { ...g, suggestions: suggest(g, id) }; setUI({ selected: id, game: s }); } else setUI({ selected: id });
}

/* ───── イベント ───── */
export async function chooseEvent(i: number) {
  const g = ui.game; const e = g?.pendingEvent ? EVENT[g.pendingEvent] : null; const c = e?.choices[i];
  if (!g || !e || !c || ui.busy) return;
  const my = session;
  sfx('confirm');
  let ok = true; let dice: DiceInfo | undefined;
  if (c.check) {
    const { stat, dc } = c.check;
    const best = bestAlly(g, stat);
    dice = rollDice({ stat, statValue: best.stats[stat], bonus: 0, dc, actor: best.name, reason: c.label });
    setUI({ busy: 'resolve' });
    await showDice(dice);
    if (my !== session) return;
    ok = ['critical', 'success', 'partial'].includes(dice.outcome);
  }
  const { state, badges } = applyStatePatch(g, ok ? c.patch : c.failPatch);
  state.pendingEvent = null;
  const text = ok ? c.text : c.failText ?? c.text;
  pushLog(state, { kind: 'event', title: `${e.title} ─ ${c.label.replace(/（.*）$/, '')}`, text, badges, ...(dice ? { dice } : {}) });
  remember(state, `${e.title}:${c.label}`, text);
  checkEnding(state);
  commit(state, { busy: null, scene: { log: state.logSeq, left: dice ? bestAlly(g, c.check!.stat).sprite : 'noa' } });
}
export const bestAlly = (g: GameState, stat: StatKey) => [...allies(g)].sort((a, b) => b.stats[stat] - a.stats[stat])[0]!;

/* ───── 戦闘 ───── */
export function startAttack(baseId: string) {
  const g = idle(); if (!g) return;
  if (g.ap < 2) { toast('攻めるには行動が2回必要です'); sfx('cancel'); return; }
  if (!g.formation.some((id) => id && g.chars[id]!.troops > 0)) { toast('戦える仲間がいません。兵を補充してください'); sfx('cancel'); return; }
  const owner = g.bases[baseId]!.owner; const st = g.factions[owner]!.stance;
  let s = structuredClone(g);
  if (owner === PLAYER) return;
  if (s.suzerain === owner) {
    const r = applyStatePatch(s, { suzerain: null, reputation: { schemer: 3, tyrant: 2 } });
    s = r.state; pushLog(s, { kind: 'event', title: '反旗・独立', text: `宗主《${s.factions[owner]?.name ?? owner}》の鎖を断ち切り、独立の軍を進めた！`, badges: r.badges });
  } else if (st === 'alliance' || st === 'vassal' || st === 'truce') {
    const r = applyStatePatch(s, { resources: { karma: -15 }, reputation: { villain: 8, schemer: 3 }, factions: [{ id: owner, relation: -40, stance: 'war' }] });
    s = r.state; pushLog(s, { kind: 'event', title: '背信', text: '盟約の書面が、まだ乾いてもいないうちに。灰狼の旗が、友の城へ向かって進み始めた。', badges: r.badges });
  } else if (st === 'neutral') {
    const r = applyStatePatch(s, { resources: { karma: -3 }, factions: [{ id: owner, relation: -15, stance: 'war' }] });
    s = r.state; pushLog(s, { kind: 'event', title: '宣戦布告', text: `灰狼衆、${baseName(baseId)}へ進軍。`, badges: r.badges });
  }
  s.ap -= 2;
  s.battle = createBattle(s, baseId, 'attack');
  sfx('gong'); commit(s);
}
export function respondAttack(how: 'fight' | 'tribute' | 'abandon') {
  const g = ui.game; if (!g?.pendingAttack || ui.busy) return;
  if (how !== 'fight') { sfx('confirm'); commit(answerAttack(g, how)); return; }
  const s = structuredClone(g); const at = s.pendingAttack!;
  s.pendingAttack = null;
  if (!s.formation.some((id) => id && s.chars[id]!.troops > 0)) refillTroops(s);
  s.battle = createBattle(s, at.baseId, 'defense', at.faction);
  sfx('gong'); commit(s);
}
export function commitBattle(b: BattleState, patch?: unknown) {
  const g = ui.game; if (!g) return;
  const s = patch ? applyStatePatch(g, patch).state : { ...g };
  s.battle = b; commit(s);
}
export function concludeBattle() {
  const g = ui.game; if (!g?.battle?.result) return;
  const { state, report } = finishBattle(g);
  remember(state, `${report.title}（${baseName(g.battle.baseId)}）`, report.lines.join(' '));
  state.suggestions = suggest(state, ui.selected);
  sfx(report.result === 'win' ? 'victory' : 'defeat');
  commit(state, { report });
}
export const battleGM = gm;
export function goEndless() { const g = ui.game; if (!g) return; const s = structuredClone(g); s.ending = null; s.endless = true; commit(s); }

/* ───── 設定 ───── */
export function setLLM(llm: LLMSettings) {
  try { localStorage.setItem(LLM_KEY, JSON.stringify(llm)); } catch { toast('設定を保存できませんでした'); }
  setUI({ llm });
}

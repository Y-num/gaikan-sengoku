/** 画面の状態。Game はその場で書きかえ、bump() で描き直す */
import type { Got } from '../saga/gift';
import { useSyncExternalStore } from 'react';
import type { Battle, Choice, Elem, Eye, Game, Happening, Kind, JobId, Line, Plan, Trap, WayId, Weapon } from '../saga/types';
import type { Check, Note } from '../saga/trip';
import type { Recipe } from '../saga/weave';
import type { Way } from '../saga/ways';
import type { Guard } from '../saga/hands';
import { bless, crown, load, newGame, revive, save, settleOld, wipe } from '../saga/game';
import { earn, loadMeta, perksOf, readMeta, saveMeta, type Meta } from '../saga/meta';
import { register } from '../saga/make';
import { weave } from '../saga/legacy';
import { defaultLLMSettings, type LLMSettings, type ProviderId } from '../gm/providers';
import type { BoardView } from '../three/boardView';
import type { BattleView } from '../three/battleView';

export type Screen = 'title' | 'pick' | 'town' | 'field' | 'battle' | 'growth' | 'ending' | 'dive';
/** 冒険を果たした、または引き返したときの報せ */
export interface Fin { title: string; sub: string; /** 進んだ仲間の物語 */ path?: { who: string; ch: number }; stars?: { on: boolean; text: string }[]; /** 潜行で持っていた遺物 */ curios?: string[]; rows: [string, string][]; /** 追加の目標と、果たしたか */ medals?: { text: string; on: boolean; fresh: boolean }[]; relic?: { id: string; stars: number; fresh: boolean; up: number }; /** この場所を果たして、手に入ったもの */ gots?: Got[]; /** 新しくひらけた土地 */ lands?: { name: string; say: string }[]; honors: { name: string; text: string; fame: number }[] }
export interface ReelAsk { key: number; mode: 'field' | 'battle'; eyes: Eye[]; title: string; who: string; kind: Kind; rate: number; next: string | null; danger: number; held: number }
/** cell が null のものは、自由な行動から続いた出来事 */
export interface EventUI { cell: number | null; it: Happening; result: (Note & { next?: string | null }) | null }
export type ReelSpeed = 'slow' | 'normal' | 'fast';
export interface Opt { reel: ReelSpeed; quick: boolean }
export interface Guarding { d: Guard; check: Check }
export interface UI {
  screen: Screen; game: Game | null; saved: Game | null; busy: boolean; opt: Opt; llm: LLMSettings;
  talk: { lines: Line[]; title: string } | null; reel: ReelAsk | null; note: (Note & { key: number }) | null; event: EventUI | null;
  /** 自由な行動の見立て。やってみるか、書き直すかを選ぶ */
  propose: { text: string; choice: Choice; check: Check; ai: boolean; read: string; sure: boolean; options: { id: string; name: string }[] } | null; thinking: boolean;
  battle: Battle | null; plan: Plan[]; phase: 'plan' | 'run'; at: number; focus: string | null; ticker: string;
  /** 障害の越え方を選ぶ画面。own は、書いた人が考えた手 */
  river: { cell: number; way: WayId | null; own?: Way } | null;
  /** 隊を分ける画面 */
  squad: { job: JobId | 'march' | null; team: string[] } | null;
  /** 敵を仲間に誘う画面 */
  parley: { foe: string; gift: boolean } | null;
  /** 石を投げるマスを選んでいるところ */
  toss: boolean; /** 遠くから撃つ相手を選んでいる */ snipe: boolean;
  /** 盤で使う魔法の、属性とねらうマスを選んでいるところ。only は、書いた文からしぼった使い道 */
  cast: { el: Elem; only?: string[] } | null;
  /** 魔法陣の研究。r が無ければ盤の魔法 */
  rite: { el: Elem; r: Recipe | null } | null;
  /** 罠が働いた瞬間 */
  brace: { trap: Trap; end: (r: Guarding) => void } | null;
  /** スキルブックを、誰が身につけるかを選ぶ画面 */
  lesson: Kind | null;
  /** 手に入れた品のお披露目 */
  loot: Weapon[];
  spoils: { gold: number; item: string | null; gear: Weapon | null; grew: string[]; book: Kind | null; best: number; stars: { on: boolean; text: string }[]; kata: string[]; aim: { on: boolean; text: string }; /** 新しくできるようになったこと */ news: string[]; mote: { el: Elem; n: number }; haul: Record<string, number> } | null; over: 'lose' | 'time' | null; /** 主人公をまたいで残る記録 */ meta: Meta; fin: Fin | null; toast: { id: number; text: string } | null; joined: string[];
}
const OPT = 'gaikan.saga.opt'; const LLM = 'gaikan.llm';
const read = (k: string): unknown => { try { return JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { return null; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 保存できない環境でも遊べる */ } };
function readLLM(): LLMSettings { const d = defaultLLMSettings(); const x = read(LLM) as Partial<LLMSettings> | null; if (!x || typeof x !== 'object') return d; const c = (x.configs ?? {}) as Partial<LLMSettings['configs']>; for (const k of ['gemini', 'openai', 'claude'] as const) d.configs[k] = { ...d.configs[k], ...c[k] }; if ((['local', 'gemini', 'openai', 'claude'] as unknown[]).includes(x.provider)) d.provider = x.provider as ProviderId; return d; }
const o = read(OPT) as Partial<Opt> | null;

export let ui: UI = { screen: 'title', game: null, saved: load(), busy: false, opt: { reel: (['slow', 'normal', 'fast'] as unknown[]).includes(o?.reel) ? o!.reel! : 'normal', quick: !!o?.quick }, llm: readLLM(), talk: null, reel: null, note: null, event: null, propose: null, thinking: false, battle: null, plan: [], phase: 'plan', at: 0, focus: null, ticker: '', river: null, squad: null, parley: null, toss: false, snipe: false, cast: null, rite: null, brace: null, loot: [], lesson: null, spoils: null, over: null, meta: loadMeta(), fin: null, toast: null, joined: [] };
const subs = new Set<() => void>();
export function set(p: Partial<UI>) { ui = { ...ui, ...p }; subs.forEach((f) => f()); }
export const bump = () => set({});
export const useUI = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => ui);
/** いま画面に出ている3D。進行役から動きを頼むときに使う */
export const views: { board: BoardView | null; battle: BattleView | null } = { board: null, battle: null };

let seq = 1; let bye = 0;
export function toast(text: string) { const id = ++seq; set({ toast: { id, text } }); window.clearTimeout(bye); bye = window.setTimeout(() => { if (ui.toast?.id === id) set({ toast: null }); }, 2600); }
export const say = (n: Note) => set({ note: { ...n, key: ++seq } });
export const setOpt = (p: Partial<Opt>) => { const opt = { ...ui.opt, ...p }; write(OPT, opt); set({ opt }); };
export const setLLM = (llm: LLMSettings) => { write(LLM, llm); set({ llm }); };
/** 仲間の物語と、自作の仲間の名簿を、周回をまたぐ記録とそろえる */
const carry = (g: Game) => { /* 迷宮の隊は、名簿に写さない */ if (g.run) return false; const r = weave(ui.meta.crew, g); if (r.saved) saveMeta(ui.meta); return r.lifted; };
export const keep = () => { if (ui.game && carry(ui.game)) bless(ui.game, perksOf(ui.meta)); if (ui.game && !save(ui.game)) toast('この端末では保存できません'); };
export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** 結びのあとも旅を続ける */
export const goOn = () => { const g = ui.game; if (!g) return; g.after = true; keep(); set({ screen: screenOf(g) }); };
/** 同時に2つの行動が走らないようにする */
export async function act(fn: () => Promise<void> | void) { if (ui.busy) return; set({ busy: true }); try { await fn(); } catch (e) { console.error(e); toast('うまく進めませんでした。もう一度ためしてください'); } finally { set({ busy: false }); } }

/* ───── 待つもの ───── */
let endTalk: (() => void) | null = null; let endReel: ((r: { eye: Eye; link: boolean }) => void) | null = null;
export const talk = (lines: Line[], title = '') => (lines.length ? new Promise<void>((r) => { endTalk = r; set({ talk: { lines, title } }); }) : Promise.resolve());
export function closeTalk() { const f = endTalk; endTalk = null; set({ talk: null }); f?.(); }
export const askReel = (a: Omit<ReelAsk, 'key' | 'next' | 'danger' | 'held'> & Partial<ReelAsk>) => new Promise<{ eye: Eye; link: boolean }>((r) => { endReel = r; set({ reel: { next: null, danger: 0, held: 0, ...a, key: ++seq } }); });
export function closeReel(eye: Eye, link: boolean) { const f = endReel; endReel = null; set({ reel: null }); f?.({ eye, link }); }
export const askBrace = (trap: Trap) => new Promise<Guarding>((r) => { set({ brace: { trap, end: (x) => { set({ brace: null }); r(x); } } }); });
const drop = () => { endTalk = endReel = null; };

/* ───── 画面の行き来 ───── */
const clean = { talk: null, reel: null, note: null, event: null, propose: null, thinking: false, battle: null, plan: [], phase: 'plan' as const, focus: null, ticker: '', spoils: null, over: null, busy: false, joined: [], river: null, squad: null, parley: null, toss: false, snipe: false, cast: null, rite: null, brace: null, loot: [], lesson: null, fin: null };
export const screenOf = (g: Game): Screen => (g.reward ? 'growth' : g.ended && !g.after ? 'ending' : g.trip ? 'field' : g.dive ? 'dive' : 'town');
export function open(g: Game) { drop(); register(g); const old = settleOld(g); if (old) { earn(ui.meta, old); saveMeta(ui.meta); } carry(g); bless(g, perksOf(ui.meta)); set({ ...clean, game: g, screen: screenOf(g), ...(g.run?.dead && g.trip ? { over: 'lose' as const } : {}) }); }
export function start(hero: string) { const g = newGame(hero); wipe(); save(g); open(g); }
export function toTitle() { drop(); if (ui.game) keep(); set({ ...clean, game: null, saved: load(), screen: 'title' }); }
export function erase() { drop(); wipe(); set({ ...clean, game: null, saved: null, screen: 'title' }); }
export const exportText = () => (ui.game ? JSON.stringify({ ...ui.game, meta: ui.meta }) : '');
export function importText(t: string): boolean { try { const x = JSON.parse(t) as { meta?: unknown } | null; const m = readMeta(x?.meta); if (x) delete x.meta; const g = revive(x); if (!g) return false; if (m.total > ui.meta.total) { saveMeta(m); set({ meta: m }); } save(g); open(g); return true; } catch { return false; } }
export const markWon = (id: string) => crown(id);

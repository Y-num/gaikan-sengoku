/** 冒険の進行。1つの行動 → リール → 結果 → ターンが進む、の順に流す */
import type { Choice, Game, Grade, Tale } from '../saga/types';
import * as T from '../saga/trip';
import { neighbors, steps } from '../saga/board';
import { gradeOf } from '../saga/reel';
import { depart, finish, heroOf, retreat, rewind } from '../saga/game';
import { PERSON } from '../saga/people';
import { TRAP_NAME } from '../saga/kinds';
import { interpret } from '../gm/gm';
import { sfx } from '../audio/sfx';
import { act, askReel, bump, keep, markWon, open, say, screenOf, set, sleep, talk, toast, ui, views } from './store';
import { beginBattle } from './battle';

const G = () => ui.game!; const trip = () => ui.game!.trip!;
export const refresh = () => { const g = ui.game; if (g?.trip) views.board?.sync(g.trip, g.hero); bump(); };

async function roll(c: T.Check): Promise<Grade> {
  const r = await askReel({ mode: 'field', eyes: c.eyes, title: c.title, who: c.who, kind: c.kind, rate: c.rate }); const g = gradeOf(r.eye);
  sfx(g === 'great' ? 'critical' : g === 'good' ? 'success' : g === 'miss' ? 'fail' : 'fumble'); if (g === 'bomb') views.board?.shake(0.5); if (g === 'great') views.board?.burst(['#ffe08a', '#fff6d0', '#c9a45c']); return g;
}
/** ターンを進めて、敵のコマを動かす */
async function pass(n = 1) { const t = trip(); if (t.meet !== null) return; const k = T.tick(G(), n); refresh(); await views.board?.march(k.moves); refresh(); }

/** いま立っている所で起きることを確かめる */
export async function look() {
  const g = G(); const t = g.trip; if (!t) return; refresh(); keep();
  if (t.meet !== null) { const k = T.meeting(t)!; sfx('scheme'); if (k.boss && t.tale.goal.lines && !g.told[`goal:${t.tale.id}`]) { await talk(t.tale.goal.lines); g.told[`goal:${t.tale.id}`] = true; keep(); } bump(); return; }
  if (T.reached(t)) { await win(); return; }
  if (T.left(t) <= 0) { sfx('defeat'); set({ over: 'time' }); return; }
  const c = T.here(t); if (c.kind === 'event' && !c.done && c.event !== undefined) { sfx('page'); set({ event: { cell: c.id, it: t.tale.events[c.event]!, result: null } }); }
}

/** 冒険の画面を開いたとき。途中から再開した場合も、その場の出来事から続ける */
export async function resume() { while (ui.busy) await sleep(40); if (!ui.game?.trip || ui.screen !== 'field' || ui.event || ui.over) return; await act(look); }

/* ───── 旅立ち ───── */
export const setOut = (tale: Tale) => act(async () => { const g = G(); await talk(tale.open, tale.title); for (const k of Object.keys(g.told)) if (k.startsWith('goal:')) delete g.told[k]; depart(g, tale); keep(); sfx('gong'); set({ screen: 'field', note: null }); });

/* ───── 移動 ───── */
/** めくれた札だけを通る道順 */
function route(id: number): number[] { const t = trip(); const open = t.cells.filter((c) => c.seen && (!c.block || c.block.open)); const back = steps(t.cells, id); if (!open.some((c) => c.id === id)) return []; const path: number[] = []; let at = T.here(t); for (let i = 0; i < 40 && at.id !== id; i++) { const n = neighbors(t.cells, at).filter((c) => open.includes(c)).sort((a, b) => (back.get(a.id) ?? 99) - (back.get(b.id) ?? 99))[0]; if (!n || (back.get(n.id) ?? 99) >= (back.get(at.id) ?? 99)) return []; path.push(n.id); at = n; } return path; }
export function tapCell(id: number) {
  const t = ui.game?.trip; if (!t || ui.busy || ui.event || ui.over || ui.propose || t.meet !== null) return; const c = t.cells[id]!; if (id === t.at) return;
  if (c.block && !c.block.open && c.seen) { if (neighbors(t.cells, T.here(t)).includes(c)) void breach(id); else toast('となりの札まで進むと、挑めます'); return; }
  if (T.canStep(t, id)) { void walk([id]); return; } const p = c.seen ? route(id) : []; if (p.length) void walk(p); else toast(c.seen ? 'そこへ続く道が、まだ見つかっていません' : '伏せた札には、となりから入ります');
}
const walk = (path: number[]) => act(async () => {
  for (const [i, id] of path.entries()) {
    const g = G(); const t = trip(); if (!T.canStep(t, id)) break; const s = T.step(g, id); set({ note: null }); refresh(); await views.board?.hop(id); refresh(); await views.board?.flip(s.flips.length);
    if (s.trap) { views.board?.shake(0.3); sfx('crit'); const c = T.trapCheck(g, s.trap); const r = await roll(c); say(T.trapHit(g, s.trap, r, c.who)); refresh(); }
    if (!s.met) await pass(); const d = steps(t.cells, t.at, true); const close = t.tokens.some((k) => t.cells[k.at]!.seen && T.shown(t, k) && (d.get(k.at) ?? 99) <= 2); const cell = T.here(t);
    if (s.trap || s.met || t.meet !== null || T.left(t) <= 0 || (i < path.length - 1 && (s.flips.length || close || (cell.kind === 'event' && !cell.done)))) break;
  }
  await look();
});

/* ───── その場の行動 ───── */
const spend = (fn: () => Promise<number | void>) => act(async () => { set({ note: null }); const n = await fn(); refresh(); if (n !== 0) await pass(n ?? 1); await look(); });
export const doRest = () => spend(async () => { say(T.rest(G())); sfx('heal'); views.board?.burst(['#e6ffd8', '#8fdc8a']); });
export const doScout = () => spend(async () => { const c = T.scoutCheck(G()); const n = T.scout(G(), await roll(c), c.who); say(n); refresh(); await views.board?.flip(n.flips.length); });
export const doAid = () => spend(async () => { const c = T.aidCheck(G()); say(T.aid(G(), await roll(c), c)); });
export const doChest = (how: T.ChestHow) => spend(async () => { const g = G(); if (how === 'open') { say(T.chest(g, 'open', 'good', g.hero)); sfx('capture'); return; } const c = T.chestCheck(g, how); say(T.chest(g, how, await roll(c), c.who)); });
export const breach = (id: number) => spend(async () => { const g = G(); const cell = trip().cells[id]!; const c = T.blockCheck(g, cell); say(T.clear(g, cell, await roll(c), c)); });
export const doDisarm = (id: number) => spend(async () => { const g = G(); const trap = trip().cells[id]!.trap!; const c = T.disarmCheck(g, trap); say(T.disarm(g, trap, await roll(c), c.who)); });
/** 手の届く所にある、見つけた罠 */
export const nearTrap = (g: Game) => { const t = g.trip!; const c = [T.here(t), ...neighbors(t.cells, T.here(t))].find((x) => x.seen && x.trap?.known && x.trap.live); return c ? { id: c.id, name: TRAP_NAME[c.trap!.type] } : null; };
export const nearBlocks = (g: Game) => { const t = g.trip!; return neighbors(t.cells, T.here(t)).filter((c) => c.seen && c.block && !c.block.open); };

/* ───── 出会い ───── */
export const slip = (how: 'sneak' | 'talk') => act(async () => { const g = G(); const t = trip(); const k = T.meeting(t)!; const c = T.check(g, how, T.meetDiff(g, k), how === 'sneak' ? '息をひそめてやりすごす' : '話をつける'); const r = T.slip(g, how, await roll(c), c.who); say(r); refresh(); if (r.gone) { await pass(); await look(); } else { await sleep(900); beginBattle(); } });
export const smoke = () => act(async () => { const n = T.useItem(G(), 'smoke', G().hero); if (!n) { toast('この相手には効きません'); return; } say(n); sfx('shoot'); refresh(); await pass(); await look(); });
export const fight = () => act(() => { beginBattle(); });

/* ───── 出来事と自由な行動 ───── */
export const chooseEvent = (c: Choice) => act(async () => { const ck = T.choiceCheck(G(), c); await settle(c, ck, false); });
export const passEvent = () => act(async () => { const e = ui.event; if (e) trip().cells[e.cell]!.done = true; set({ event: null }); refresh(); await look(); });
export const closeEvent = () => act(async () => { set({ event: null }); refresh(); await pass(); await look(); });
async function settle(c: Choice, ck: T.Check, gentle: boolean) {
  const g = G(); const t = trip(); const r = T.choose(g, c, await roll(ck), ck, gentle); const e = ui.event; if (e) t.cells[e.cell]!.done = true; T.log(t, r.text.split('\n')[0]!); refresh();
  if (e) { set({ event: { ...e, result: r } }); keep(); await views.board?.flip(r.flips.length); return; }
  const met = t.meet !== null; say(r); await views.board?.flip(r.flips.length); if (met) { await sleep(1500); beginBattle(); return; } await pass(); await look();
}
export const ponder = (text: string) => act(async () => {
  const words = text.trim().slice(0, 120); if (!words) return; set({ thinking: true }); try { const r = await interpret(G(), words, ui.event?.it ?? null, ui.llm); if (r.trouble) toast(r.trouble); sfx('page'); set({ propose: { text: words, choice: r.choice, check: T.choiceCheck(G(), r.choice, r.who), ai: r.ai } }); } finally { set({ thinking: false }); }
});
export const unpropose = () => set({ propose: null });
export const tryIt = () => act(async () => { const p = ui.propose; if (!p) return; set({ propose: null }); await settle(p.choice, p.check, true); });

/* ───── 終わり方 ───── */
async function win() {
  const g = G(); const t = trip(); const hero = heroOf(g); sfx('victory'); views.board?.burst(['#ffe08a', '#c9a45c', '#ffffff']); await talk(t.tale.close, t.tale.title); const r = finish(g); if (r.last) markWon(hero.id); keep(); set({ screen: 'growth', note: null, joined: r.joined });
}
/** 成長をすべて選び終えたら、町か結びへ */
export const afterGrowth = () => act(async () => { const j = ui.joined; const g = G(); set({ joined: [], screen: screenOf(g) }); if (j.length && !g.ended) await talk(j.map((id) => [id, PERSON[id]!.say.join] as const), '仲間が加わった'); });
export const goHome = () => { const g = G(); retreat(g); keep(); open(g); };
export const restart = () => { const g = rewind(G()); keep(); open(g); keep(); };

/** 冒険の進行。1つの行動 → リール → 結果 → ターンが進む、の順に流す */
import type { CellKind, Choice, Elem, Game, Grade, ItemId, JobId, Tale, WayId, Weapon } from '../saga/types';
import * as T from '../saga/trip';
import * as R from '../saga/ways';
import * as Q from '../saga/squad';
import * as H from '../saga/hands';
import * as Z from '../saga/snipe';
import { fallBack } from '../saga/edge';
import * as L from '../saga/parley';
import * as N from '../saga/noise';
import * as B from '../saga/band';
import * as M from '../saga/spells';
import { medalsOf, seenRate } from '../saga/medals';
import { SITE, SITE_TOP, siteOf, townName } from '../saga/towns';
import { WARE } from '../saga/wares';
import { GIFT, MARCH, NOT_WOO, TOSS, WOO } from '../saga/orders';
import { grasped, saidKind, taught } from '../saga/learn';
import { openDraft, redeal, ripe, takeCard } from '../saga/gifts';
import { RARITY, weaponName } from '../saga/gear';
import { neighbors, steps } from '../saga/board';
import { gradeOf } from '../saga/reel';
import { buy, buyGear, depart, finish, heroOf, retreat, rewind } from '../saga/game';
import { PERSON, nameOf } from '../saga/people';
import { ELEM, BLOCK, TRAP_NAME } from '../saga/kinds';
import { interpret, ruleLocal, type Ruling } from '../gm/gm';
import { BEAST, CELL } from '../saga/cells';
import { SEQUELS } from '../saga/happenings';
import { confide } from '../saga/heart';
import { knownAll, learned, meet } from './unveil';
import { sfx } from '../audio/sfx';
import { act, askBrace, askReel, bump, keep, markWon, open, say, screenOf, set, sleep, talk, toast, ui, views, type Fin } from './store';
import { beginBattle } from './battle';
import { empower, honors, jot, pursue, tally } from './fame';
import { count, earn, keepRelic, peak } from '../saga/meta';
import { starCount, taleStars, winners } from '../saga/game';
import { clearFloor, descend, emerge, plunge, rise, takeCurio, takeKit, takeMate } from '../saga/run';
import { eatBento, fresh as uneaten, giveNote, meansBento } from '../saga/bento';
import { CURIO } from '../saga/curios';
import { isLord, slabAt } from '../saga/depths';

const G = () => ui.game!; const trip = () => ui.game!.trip!;
/** それぞれの隊の先頭に立つ者 */
export const leads = (g: Game): [string, string | null] => { const t = g.trip!; const top = (ids: string[]) => (ids.includes(g.hero) ? g.hero : ids.find((id) => g.members[id]!.lp > 0) ?? ids[0]!); return [t.split?.[0] ?? top(B.crewNow(g)), t.band ? top(t.band.who) : null]; };
export const refresh = () => { const g = ui.game; if (g?.trip) views.board?.sync(g.trip, ...leads(g)); bump(); };
/** 手に入れた品を、画面で見せる */
const reveal = () => { const got = T.found.splice(0); if (got.length) { tally('legend', got.filter((w) => w.rar === 4).length); sfx('capture'); set({ loot: [...ui.loot, ...got] }); } const book = taught.splice(0)[0]; if (book) { sfx('scheme'); set({ lesson: book }); } const hint = grasped.splice(0); if (hint.length) toast([ui.toast?.text, ...hint].filter(Boolean).join('\n')); };
export const closeLoot = () => set({ loot: ui.loot.slice(1) });

export async function roll(c: T.Check): Promise<Grade> {
  const r = await askReel({ mode: 'field', eyes: c.eyes, title: c.title, who: c.who, kind: c.kind, rate: c.rate }); const g = gradeOf(r.eye); if (g === 'great') tally('great');
  sfx(g === 'great' ? 'critical' : g === 'good' ? 'success' : g === 'miss' ? 'fail' : 'fumble'); if (g === 'bomb') views.board?.shake(0.5); if (g === 'great') views.board?.burst(['#ffe08a', '#fff6d0', '#c9a45c']); return g;
}
/** ターンを進めて、敵のコマを動かす */
async function pass(n = 1) { const t = trip(); if (t.meet !== null || n <= 0) return; const out = !!t.away; const was = t.at; const k = B.lapse(G(), n); if (out && !t.away) { const b = k.news[k.news.length - 1]!; say({ text: `${ui.note ? `${ui.note.text}\n` : ''}${b.text}`, tone: b.bad ? 'bad' : 'good' }); } refresh(); if (k.news.length) { toast(k.news.map((x) => x.text).join('\n')); sfx(k.news.some((x) => x.bad) ? 'crit' : 'capture'); for (const x of k.news) views.board?.burst(x.bad ? ['#6a6472', '#8a7660'] : ['#ffe08a', '#fff6d0', '#c9a45c'], x.at); } await views.board?.march(k.moves); if (t.at !== was && !k.turned && t.meet === null) { await views.board?.hop(t.at); sfx('slip'); } refresh(); if (t.rally && t.meet !== null) { sfx('scheme'); tally('rally'); } }

/** いま立っている所で起きることを確かめる */
export async function look() {
  const g = G(); const t = g.trip; if (!t) return; refresh(); reveal(); keep(); honors();
  if (t.meet !== null) { const k = T.meeting(t)!; sfx('scheme'); if (k.boss && t.tale.goal.lines && !g.told[`goal:${t.tale.id}`]) { await talk(t.tale.goal.lines); g.told[`goal:${t.tale.id}`] = true; keep(); } bump(); return; }
  // 経験がたまったら、タレントを選ぶまで先へ進まない
  if (!t.draft && ripe(t)) { openDraft(g); keep(); sfx('scheme'); } if (t.draft) { bump(); return; }
  if (T.reached(t)) { await win(); return; }
  if (g.run && g.members[g.hero]!.lp <= 0) { if (rise(g)) { sfx('victory'); toast('不死鳥の羽が燃えつき、全員が入口で立ち上がった'); keep(); refresh(); return; } g.run.dead = true; keep(); sfx('defeat'); set({ over: 'lose' }); return; }
  if (T.left(t) <= 0 && !g.run) { sfx('defeat'); set({ over: 'time' }); return; }
  const c = T.here(t); if (c.kind === 'event' && !c.done && c.event !== undefined) { sfx('page'); set({ event: { cell: c.id, it: t.tale.events[c.event]!, result: null } }); }
}

/** 冒険の画面を開いたとき。途中から再開した場合も、その場の出来事から続ける */
export async function resume() { while (ui.busy) await sleep(40); if (!ui.game?.trip || ui.screen !== 'field' || ui.event || ui.over) return; await act(look); }

/* ───── 旅立ち ───── */
export const setOut = (tale: Tale) => act(async () => { const g = G(); T.found.length = taught.length = grasped.length = 0; await talk(tale.open, tale.title); for (const k of Object.keys(g.told)) if (k.startsWith('goal:')) delete g.told[k]; depart(g, tale); keep(); sfx('gong'); set({ screen: 'field', note: null }); if (g.bento) say(giveNote(g.bento)); });

/* ───── 移動 ───── */
/** めくれたマスだけを通る道順 */
/** 見えているマスだけを通り、危ないマスはなるべくさける道順 */
function route(id: number): number[] {
  const t = trip(); const from = T.here(t).id; const cost = new Map([[from, 0]]); const prev = new Map<number, number>(); const left = new Set(t.cells.filter((c) => c.id === from || (c.seen && (!c.block || c.block.open))).map((c) => c.id));
  while (left.size) { let at = -1; let v = Infinity; for (const c of left) { const d = cost.get(c) ?? Infinity; if (d < v) { v = d; at = c; } } if (at < 0 || at === id) break; left.delete(at); for (const n of neighbors(t.cells, t.cells[at]!)) { if (!left.has(n.id)) continue; const d = v + 1 + (n.id !== id && ((CELL[n.kind].tone === 'bad' && !n.done) || n.trap?.known || t.tokens.some((k) => k.at === n.id)) ? 4 : 0); if (d < (cost.get(n.id) ?? Infinity)) { cost.set(n.id, d); prev.set(n.id, at); } } }
  if (!prev.has(id)) return []; const path = [id]; while (prev.get(path[0]!) !== from) path.unshift(prev.get(path[0]!)!); return path;
}
export function tapCell(id: number) {
  const t = ui.game?.trip; if (!t || ui.busy || ui.event || ui.over || ui.propose || ui.river || ui.squad || ui.parley || t.draft || t.meet !== null) return; if (ui.snipe) { void snipeAt(id); return; } if (ui.toss) { void tossAt(id); return; } if (ui.cast) { void castAt(id); return; } const c = t.cells[id]!; if (id === t.at) return; if (t.band?.at === id && !T.canStep(t, id)) { switchBand(); return; }
  if (c.block && !c.block.open && c.seen) { if (neighbors(t.cells, T.here(t)).includes(c)) { if (T.canStep(t, id)) void walk([id]); else if (T.rideOver(t, c)) void leapOver(id); else if (c.block.type === 'water' && R.boatReady(ui.game!)) void rowOver(id); else openRiver(id); } else toast('となりのマスまで進むと、挑めます'); return; }
  if (c.kind === 'goal' && T.shutDoor(t)) { sfx('cancel'); toast(`奥の扉は閉じています。消えた灯を、あと${T.shutDoor(t)}つともすとひらきます`); return; } if (T.canStep(t, id)) { void walk([id]); return; } const p = c.seen ? route(id) : []; if (p.length) void walk(p); else toast(c.seen ? 'そこへ続く道が、まだ見つかっていません' : '伏せたマスには、となりから入ります');
}
/** 1つ進み、マスで起きることを受ける。氷ならそのまますべっていく */
async function tread(id: number, note: T.Note | null = null) {
  const g = G(); if (!note) set({ note: null }); let to: number | null = id; let slid = false; let s: T.Step; const words: T.Note[] = [];
  do {
    s = T.step(g, to); refresh(); await views.board?.hop(to); refresh(); await views.board?.flip(s.flips.length);
    if (s.notes.length) { words.push(...s.notes); const bad = s.notes.some((n) => n.tone === 'bad'); say({ text: words.map((n) => n.text).join('\n'), tone: bad ? 'bad' : s.notes[0]!.tone }); const kind = trip().cells[to]!.kind; const col = FLASH[kind]; if (col) views.board?.burst(col); if (bad) views.board?.shake(0.2); sfx(s.warped ? 'scheme' : bad ? 'crit' : 'success'); }
    if (s.trap) { views.board?.shake(0.3); sfx('crit'); const base = H.guardsFor(g, s.trap); const x = base.length > 1 ? await askBrace(s.trap) : base[0]!; const r = await roll({ ...x.check, title: `${H.trapTitle(s.trap)}だ！ ${x.d.name}` }); if (r === 'good' || r === 'great') tally('guard'); say(H.brace(g, s.trap, x.d, r, x.check.who, x.check.kind)); refresh(); break; }
    to = s.met || s.warped ? null : s.slide; if (to !== null) { slid = true; words.push({ text: '氷ですべった。', tone: 'info' }); say(words[words.length - 1]!); sfx('slip'); }
  } while (to !== null);
  return { ...s, slid };
}
const FLASH: Partial<Record<CellKind, string[]>> = { wood: ['#5a7040', '#7d8f58'], burn: ['#ff7a2c', '#ffd36a', '#f2542a'], miasma: ['#8a5ab0', '#a8c04a'], mire: ['#74624c', '#8a765c'], warp: ['#b99aff', '#e8dcff'], nest: ['#8a7660', '#ff6a4a'] };
/** 乗っている獣の力で、障害を越える */
const leapOver = (id: number) => act(async () => { const t = trip(); const c = t.cells[id]!; const name = T.riding(t)!.name; c.block!.open = true; refresh(); const s = await tread(id); if (!s.notes.length && !s.trap) say({ text: `${name}の背に乗って、${BLOCK[c.block!.type].name}を越えた。`, tone: 'good' }); if (!s.met) await pass(T.stepCost(t)); await look(); });
/** かついできた舟で渡る */
export const rowOver = (id: number) => act(async () => { if (!R.launch(G(), trip().cells[id]!)) return; refresh(); const s = await tread(id); if (!s.notes.length && !s.trap) say({ text: '舟をおろし、こぎ出した。判定はいらない。', tone: 'good' }); if (!s.met) await pass(T.stepCost(trip())); await look(); });
export const openRiver = (cell: number, way: WayId | null = null, own?: R.Way) => { sfx('page'); set({ river: { cell, way: own ? own.id : way, ...(own ? { own } : {}) }, note: null }); };
/** 越え方の画面で書いた手。並んだ手に近ければその手、川ならぶっつけの手、ほかはGMが裁く */
export const writeWay = (cell: number, text: string) => { const s = text.trim().slice(0, 60); const on = trip().cells[cell]!.block!.type; const way = R.wayOf(on === 'water' ? s : `${BLOCK[on].name}：${s}`, on); if (way && way !== 'any') { openRiver(cell, way); return; } if (on === 'water') { openRiver(cell, null, R.ownWay(s, saidKind(s) ?? ruleLocal(G(), s, null).choice.kind)); return; } set({ river: null }); const r = ruleLocal(G(), s, null, 'block'); set({ propose: proposal(s, { ...r, choice: { ...r.choice, good: { block: 'open' } } }) }); };
export const closeRiver = () => { sfx('cancel'); set({ river: null }); };
/** 選んだ手で障害を越える。team は先に行く者 */
export const crossBy = (id: number, way: R.WayRef, team?: string[]) => act(async () => {
  const g = G(); const t = trip(); const c = t.cells[id]!; const ck = R.lock(g, way, team) ? null : R.wayCheck(g, c, way, team); if (!ck) return; set({ river: null, note: null }); const r = R.cross(g, c, way, await roll(ck), ck, team); say(r); refresh();
  if (!r.over) { await pass(r.turns); await look(); return; }
  tally('cross');
  views.board?.burst(c.block!.type === 'water' ? ['#a9d6e8', '#ffffff', '#5b98d8'] : ['#e8cd8f', '#fff6d0', '#8a7660'], id); await sleep(420); if (r.ambush) { t.split = [...team!]; refresh(); } const s = await tread(id, r); if (r.ambush) { T.ambush(t, team!); sfx('crit'); refresh(); say(r); await sleep(900); } else if (!s.met) await pass(r.turns); await look();
});
const walk = (path: number[]) => act(async () => {
  for (const [i, id] of path.entries()) {
    const t = trip(); if (!T.canStep(t, id)) break; const s = await tread(id); if (!s.met) await pass(T.stepCost(t)); if (t.at !== id) break; const d = steps(t.cells, t.at, true); const close = t.tokens.some((k) => t.cells[k.at]!.seen && T.shown(t, k) && (d.get(k.at) ?? 99) <= 2); const cell = T.here(t);
    if (s.trap || s.met || s.warped || s.slid || s.notes.length || t.meet !== null || T.left(t) <= 0 || (i < path.length - 1 && (s.flips.length || close || (cell.kind === 'event' && !cell.done)))) break;
  }
  await look();
});

/* ───── その場の行動 ───── */
const spend = (fn: () => Promise<number | void>) => act(async () => { set({ note: null }); const n = await fn(); refresh(); if (n !== 0) await pass(n ?? 1); await look(); });
export const doRest = () => spend(async () => { say(T.rest(G())); sfx('heal'); views.board?.burst(['#e6ffd8', '#8fdc8a']); });
export const doScout = () => spend(async () => { const c = T.scoutCheck(G()); const n = T.scout(G(), await roll(c), c.who); say(n); refresh(); await views.board?.flip(n.flips.length); });
export const doAid = () => spend(async () => { const c = T.aidCheck(G()); say(T.aid(G(), await roll(c), c)); });
const opened = () => { if (T.here(trip()).chest?.open) tally('chest'); };
export const doChest = (how: T.ChestHow) => spend(async () => { const g = G(); if (how === 'open') { say(T.chest(g, 'open', 'good', g.hero)); opened(); sfx('capture'); return; } const c = T.chestCheck(g, how); say(T.chest(g, how, await roll(c), c.who)); opened(); });
export const doBuyBox = () => spend(async () => { const n = T.buyBox(G()); if (!n) { sfx('cancel'); toast('お金が足りません'); return 0; } say(n); opened(); sfx('capture'); return 1; });
export const doNabBox = () => spend(async () => { const g = G(); const c = T.nabCheck(g); say(T.nabBox(g, await roll(c), c.who)); if (T.here(trip()).chest?.open) opened(); });
export const doChestHand = (h: H.Hand & { id: H.ChestHand }) => spend(async () => { say(H.chestBy(G(), h.id, await roll(h.check), h.check)); opened(); });
/** とっさに書いた手で、罠に挑む */
export const braceBy = (text: string) => { const b = ui.brace; const s = text.trim(); if (!b || !s) return; const x = H.guardOf(G(), b.trap, s, saidKind(s) ?? ruleLocal(G(), s, null).choice.kind); if (typeof x === 'string') { sfx('cancel'); toast(x); return; } sfx('confirm'); b.end(x); };

/* ───── 隊を分ける ───── */
export const openSquad = (job: JobId | 'march' | null = null, team: string[] = []) => { meet('part'); sfx('page'); set({ squad: { job, team }, note: null }); };
export const closeSquad = () => { sfx('cancel'); set({ squad: null }); };
export const sendSquad = (job: JobId, team: string[]) => act(async () => {
  const g = G(); const t = trip(); if (Q.jobLock(g, job, team)) return; const ck = Q.jobCheck(g, job, team); set({ squad: null, note: null }); const grade = await roll(ck); tally('part');
  if (job !== 'pincer' && job !== 'decoy') { say(Q.send(g, job, team, grade, ck)); refresh(); await pass(); await look(); return; }
  const r = Q.strike(g, job, team, grade, ck); say(r); T.log(t, r.text.split('\n')[0]!); refresh(); if (r.gone) { await pass(); await look(); return; } keep(); await sleep(1400); beginBattle();
});
/** 隊を2つに分け、どちらも盤の上で動かす */
export const march = (team: string[]) => act(async () => { set({ squad: null }); const r = B.part(G(), team); say(r); if (r.tone === 'good') { tally('part'); sfx('march'); } refresh(); keep(); });
export const switchBand = () => { if (ui.busy) return; const why = B.turnTo(G()); if (why) { sfx('cancel'); toast(why); return; } sfx('page'); set({ note: null, toss: false, cast: null }); refresh(); void act(look); };
export const holdBand = () => { const on = B.hold(G()); sfx('tap'); toast(on ? 'もう一方の隊は、その場で待っている' : '両方の隊を、かわるがわる動かす'); keep(); bump(); };

/* ───── 石を投げる ───── */
export const startToss = () => { meet('toss'); const n = N.targets(G()).length; if (!n) { sfx('cancel'); toast(N.farthest(G()) ? '投げこめるマスが見えていません' : `石を投げて気をそらすには、${N.tossNames}のどれかのスキルがいります`); return; } sfx('page'); set({ toss: true, snipe: false, note: null }); };
export const stopToss = () => { sfx('cancel'); set({ toss: false }); };
const tossAt = (id: number) => act(async () => { const g = G(); if (!N.targets(g).includes(id)) { toast('そこまではとどきません。光っているマスを選んでください'); return; } const ck = N.tossCheck(g, id); if (!ck) return; set({ toss: false, note: null }); const r = await roll(ck); const ok = r === 'good' || r === 'great'; await views.board?.fling(r === 'bomb' ? trip().at : id, ck.kind === 'bow'); sfx(ok ? 'land' : 'slip'); if (ok) tally('toss'); say(N.toss(g, id, r, ck)); refresh(); await pass(); await look(); });

/* ───── 遠くから撃つ ───── */
export const startSnipe = () => { meet('snipe'); sfx('page'); set({ snipe: true, toss: false, cast: null, note: null }); };
export const stopSnipe = () => { sfx('cancel'); set({ snipe: false }); };
export const snipeAt = (id: number) => act(async () => { const g = G(); const k = Z.marks(g).find((x) => x.at === id); const ck = k && Z.shotCheck(g, k); if (!k || !ck) { toast('そこには、ねらえる敵がいません'); return; } set({ snipe: false, note: null }); const r = await roll(ck); const ok = r === 'good' || r === 'great'; await views.board?.fling(r === 'bomb' ? trip().at : id, true); sfx(ok ? 'hit' : 'slip'); if (ok) { tally('snipe'); views.board?.burst(['#ffffff', '#ffb09a', '#d8483c'], id); } say(Z.shoot(g, k, r, ck)); refresh(); await pass(); await look(); });
/** 主の前から、戦わずに下がる */
export const stepBack = () => act(async () => { const g = G(); const k = T.meeting(trip()); if (!k || !fallBack(g, k)) { toast('下がれるマスがありません'); return; } sfx('page'); say({ text: '気づかれる前に、そっと下がった。', tone: 'info' }); refresh(); await views.board?.hop(trip().at); await pass(); await look(); });

/* ───── 盤で使う魔法 ───── */
export const startCast = (el?: Elem, only?: string[]) => { const g = G(); const own = M.schools(g); if (!own.length) { sfx('cancel'); toast('魔法のスキル（火・雷・水・風・土）をもつ者がいません'); return; } const first = el ?? own.find((x) => M.aims(g, x).length) ?? own[0]!; sfx('page'); set({ cast: { el: first, ...(only?.length ? { only } : {}) }, toss: false, snipe: false, note: null }); };
export const stopCast = () => { sfx('cancel'); set({ cast: null }); };
export const castAt = (id: number) => act(async () => {
  const g = G(); const t = trip(); const c = ui.cast; if (!c) return; const a = M.aims(g, c.el, c.only).find((x) => x.cell === id); if (!a) { toast('その魔法は、そこには使えません。光っているマスを選んでください'); return; } set({ cast: null, note: null }); const r = await roll(a.check); const ok = r === 'good' || r === 'great'; const door = T.shutDoor(t);
  await views.board?.spell(r === 'bomb' ? t.at : id, c.el, r !== 'miss'); const n = M.cast(g, a, r); if (ok) { tally('cast'); tally(`cast:${c.el}`); tally(`use:${a.use.id}`); } say(n); T.log(t, n.text.split('\n')[0]!); refresh(); if (ok) for (const x of n.cells.slice(0, 8)) views.board?.burst(M.SPELL_COLOR[c.el], x); if (!ok) sfx(r === 'bomb' ? 'crit' : 'slip'); await views.board?.flip(n.flips.length); if (ok) lit(door, a.use.id === 'power' || a.use.id === 'torch' || a.use.id === 'bulb'); await pass(); await look();
});
/** 灯がともったことを数え、扉がひらいたら知らせる */
const lit = (was: number, lamp: boolean) => { if (lamp) tally('lamp'); if (was && !T.shutDoor(trip())) { sfx('gong'); tally('door'); toast('奥の扉がひらいた。光の差すほうへ進もう'); const e = trip().cells.find((c) => c.kind === 'goal')!; views.board?.burst(['#ffe08a', '#fff6d0', '#c9a45c'], e.id); } };
export const doLight = () => spend(async () => { const t = trip(); const was = T.shutDoor(t); const r = T.kindle(G(), t.at); say({ text: r.text, tone: 'good' }); sfx('fire'); views.board?.burst(M.SPELL_COLOR.fire); refresh(); await views.board?.flip(r.flips.length); lit(was, true); });
export const doFix = () => spend(async () => { const g = G(); const was = T.shutDoor(trip()); const c = T.engineCheck(g); const r = T.fixEngine(g, await roll(c), c); say(r); refresh(); await views.board?.flip(r.flips.length); if (r.tone === 'good') { views.board?.burst(M.SPELL_COLOR.metal); lit(was, true); } });
export const doPry = () => spend(async () => { const g = G(); const was = T.shutDoor(trip()); const c = T.doorCheck(g); say(T.pryDoor(g, await roll(c), c)); if (was && !T.shutDoor(trip())) tally('pry'); lit(was, false); return 2; });
export const callBack = () => spend(async () => { say(Q.recall(G())); sfx('page'); });
export const doDisarm = (id: number) => spend(async () => { const g = G(); const trap = trip().cells[id]!.trap!; const c = T.disarmCheck(g, trap); say(T.disarm(g, trap, await roll(c), c.who)); });
/** 手の届く所にある、見つけた罠 */
export const nearTrap = (g: Game) => { const t = g.trip!; const c = [T.here(t), ...neighbors(t.cells, T.here(t))].find((x) => x.seen && x.trap?.known && x.trap.live); return c ? { id: c.id, name: TRAP_NAME[c.trap!.type] } : null; };
export const nearBlocks = R.shutNear;

/* ───── 出会い ───── */
export const slip = (how: 'sneak' | 'talk') => act(async () => { const g = G(); const t = trip(); const k = T.meeting(t)!; const c = how === 'sneak' ? T.check(g, how, T.meetDiff(g, k), '息をひそめてやりすごす') : L.talkCheck(g, k, T.meetDiff(g, k), '話をつける'); const r = T.slip(g, how, await roll(c), c.who); say(r); refresh(); if (r.gone) { await pass(); await look(); } else { await sleep(900); beginBattle(); } });
/** 敵を仲間に誘う */
export const openParley = (said = '') => { const g = G(); const k = T.meeting(trip()); if (!k) return; meet('sway'); sfx('page'); const foe = L.mark1(g, k); set({ parley: { foe, gift: GIFT.test(said) && L.canOffer(g, foe) }, note: null }); };
export const closeParley = () => { sfx('cancel'); set({ parley: null }); };
export const persuade = (foe: string, p: L.Pitch, offer: boolean) => act(async () => {
  const g = G(); const t = trip(); const k = T.meeting(t); if (!k || L.deaf(g, k, foe)) return; set({ parley: null, note: null }); const r = L.plead(g, k, foe, offer, await roll(p.check), p.check); say(r); T.log(t, r.text.split('\n')[0]!); refresh();
  if (r.tone === 'good') { tally('sway'); views.board?.burst(['#ffe08a', '#96d192', '#fff6d0']); sfx('victory'); if (r.joined) { await sleep(700); await talk([[r.joined, PERSON[r.joined]!.say.join]], g.party.includes(r.joined) ? '仲間が加わった' : '仲間が街で待っている'); } keep(); if (r.gone) { await pass(); await look(); } else bump(); return; }
  await sleep(1500); beginBattle();
});
/** スキルや素材を使った手で、出会った敵に挑む */
export const doTrick = (c: Choice, ck: T.Check) => act(async () => { await settle(c, ck, true); });
export const smoke = () => act(async () => { const n = T.useItem(G(), 'smoke', G().hero); if (!n) { toast('この相手には効きません'); return; } say(n); sfx('shoot'); refresh(); await pass(); await look(); });
export const fight = () => act(() => { beginBattle(); });

/* ───── 出来事と自由な行動 ───── */
export const chooseEvent = (c: Choice) => act(async () => { const ck = T.eventCheck(G(), c); await settle(c, ck, false); });
export const passEvent = () => act(async () => { const e = ui.event; if (e && e.cell !== null) trip().cells[e.cell]!.done = true; set({ event: null }); refresh(); await look(); });
/** 結果を読み終えたら、続きがあれば続ける */
export const closeEvent = () => act(async () => { const next = ui.event?.result?.next; const it = next && trip().meet === null ? SEQUELS[next] : undefined; if (it) { sfx('page'); set({ event: { cell: null, it, result: null } }); return; } set({ event: null }); refresh(); await pass(); await look(); });
async function settle(c: Choice, ck: T.Check, gentle: boolean) {
  const g = G(); const t = trip(); const foe = t.meet; const r = T.choose(g, c, await roll(ck), ck, gentle); const e = ui.event; if (e && e.cell !== null) t.cells[e.cell]!.done = true; T.log(t, r.text.split('\n')[0]!); if (r.tone === 'good' && c.deed) tally('feat'); if (c.deed === 'love' && !g.run) { const close = confide(g, c.label, r.tone === 'good'); if (close) r.bits.push(close); } refresh();
  const hail = async () => { if (!r.joined) return; sfx('victory'); await sleep(700); await talk([[r.joined, PERSON[r.joined]!.say.join]], g.party.includes(r.joined) ? '仲間が加わった' : '仲間が街で待っている'); };
  if (e) { set({ event: { ...e, result: r } }); keep(); await views.board?.flip(r.flips.length); await hail(); return; }
  if (t.works?.some((w) => w.at === t.at && w.n === 0) && c.good?.work && r.tone === 'good') sfx('gong');
  if (r.tone === 'good' && foe === null) views.board?.burst(['#fff6d0', '#e8cd8f', '#96d192']);
  // 続きのある行いは、その場で出来事になる
  if (r.next && t.meet === null) { set({ event: { cell: null, it: { title: c.label, lines: [], choices: [] }, result: r } }); keep(); await views.board?.flip(r.flips.length); return; }
  say(r); await views.board?.flip(r.flips.length); await hail(); if (foe !== null && t.meet === foe) { await sleep(1500); beginBattle(); return; } await pass(); await look();
}
const proposal = (text: string, r: Ruling) => ({ text, choice: r.choice, check: T.choiceCheck(G(), r.choice, r.who), ai: r.ai, read: r.read, sure: r.sure, options: r.options });
/** GMの受け取り方がちがうとき、書いた人がねらいを選び直す */
export const reread = (id: string) => { const p = ui.propose; if (!p || ui.busy) return; if (id === 'aim:m-join') { set({ propose: null }); openParley(); return; } sfx('page'); set({ propose: proposal(p.text, ruleLocal(G(), p.text, ui.event?.it ?? null, id)) }); };
/** 障害を越える話と、隊を分ける話は、それぞれの画面へ。そこでスキルと素材を見ながら決められる */
function steer(s: string): boolean {
  const g = G(); const t = trip(); if (t.meet !== null && WOO.test(s) && !NOT_WOO.test(s)) { openParley(s); return true; } if (t.meet === null && TOSS.test(s)) { startToss(); return true; } if (t.meet === null && MARCH.test(s)) { if (B.partLock(g)) { sfx('cancel'); toast(B.partLock(g)!); return true; } const team = T.alive(g).map((m) => m.id).filter((id) => s.includes(PERSON[id]!.name)); openSquad('march', team.length < T.alive(g).length ? team : []); return true; }
  const cut = R.parting(s); const o = Q.orderOf(g, s, cut);
  if (t.meet === null) for (const c of R.shutNear(g)) {
    const on = c.block!.type; const way = R.wayOf(s, on); if (way === 'rope' && cut && !/縄|なわ|ロープ|綱|川|渡|岸/.test(s) && (o?.job || R.lock(g, 'rope'))) continue;
    if (way && way !== 'any') { if (on === 'water' || !R.lock(g, way)) { openRiver(c.id, way); return true; } continue; }
    if (way === 'any') { if (cut) { const w = R.openWays(g, on).find((x) => R.WAYS[x]!.split); if (w) { openRiver(c.id, w); return true; } } if (on !== 'water') { if (/^.{0,8}(越え|こえ|通|抜け|開け|あけ|どうにか)[ぁ-ん]*$/.test(s)) { openRiver(c.id); return true; } continue; } if (R.plainly(s)) openRiver(c.id); else openRiver(c.id, null, R.ownWay(s, saidKind(s) ?? ruleLocal(g, s, null).choice.kind)); return true; }
  }
  if (!o) return false; if (T.alive(g).length < 2) { sfx('cancel'); toast('分けるには、2人以上いります'); return true; } openSquad(o.job, o.team); return true;
}
/** 書いた文が盤の魔法なら、ねらえるマスを光らせて選んでもらう */
function chant(s: string): boolean { const g = G(); if (trip().meet !== null) { if (!T.meeting(trip())?.boss || !/引き返|下がる|退く|退こう|戻ろう|出直/.test(s)) return false; void stepBack(); return true; } if (/狙い撃|ねらい撃|射る|射ぬ|射抜|矢を(放|撃|は)|(弓|矢|短剣|槍).{0,6}(撃|投げ|ねら|狙)/.test(s) && Z.marks(g).length) { startSnipe(); return true; } const m = M.spoken(g, s); if (!m) return false; startCast(m.el, m.only); return true; }
export const ponder = (text: string) => act(async () => {
  const words = text.trim().slice(0, 120); if (!words) return;
  if (!ui.event && uneaten(G()) && meansBento(words)) { const n = eatBento(G())!; sfx('heal'); tally('bento'); honors(); say(n); keep(); bump(); return; } if (!ui.event && (chant(words) || steer(words))) return; set({ thinking: true }); try { const r = await interpret(G(), words, ui.event?.it ?? null, ui.llm); if (r.trouble) toast(r.trouble); sfx('page'); set({ propose: proposal(words, r) }); } finally { set({ thinking: false }); }
});
/** マスにちなんだ行動。書かなくても、押すだけで内蔵GMが裁く */
export interface Quick { name: string; choice: Choice; check: T.Check }
export function quicks(g: Game): Quick[] {
  const t = g.trip!; const c = T.here(t); if (c.done) return []; const b = c.beast ? BEAST[c.beast] : null;
  const list: [string, string][] = c.kind === 'beast' && b ? [[`${b.name}に乗る`, `${b.name}の背に乗る`], ['手なずける', `${b.name}に干し肉をやって手なずける`]] : c.kind === 'herb' ? [['薬草を摘む', '薬草を摘んで薬にする']] : c.kind === 'pool' ? [['魚を釣る', '糸をたらして魚を釣る'], ['もぐる', '水の底までもぐってみる']] : c.kind === 'ore' ? [['鉱脈を掘る', '鉱脈を掘る']] : c.kind === 'shrine' ? [['祈る', '聖堂に手を合わせて祈る']] : c.kind === 'shop' ? [['値切ってみる', '行商人を相手に値切る']] : c.kind === 'cover' ? [['木を切る', '木を切って木材にする']] : [];
  return list.flatMap(([name, text]) => { const { choice } = ruleLocal(g, text, null); return choice.deed && c.did?.includes(choice.deed) ? [] : [{ name, choice, check: T.choiceCheck(g, choice) }]; });
}
export const doQuick = (q: Quick) => act(async () => { set({ note: null }); await settle(q.choice, q.check, true); });
/** 行商人から買う。ターンはすぎない */
export const shopBuy = (id: ItemId, name: string) => { if (buy(G(), id)) { sfx('capture'); keep(); bump(); toast(`${name}を買った`); } else { sfx('cancel'); toast('お金が足りません'); } };
export const shopGear = (w: Weapon) => { const it = buyGear(G(), w); if (it) { sfx('capture'); keep(); bump(); toast(`${weaponName(it)}を買った`); } else { sfx('cancel'); toast('お金が足りません'); } };

/* ───── タレント ───── */
export const takeGift = (i: number) => act(async () => { takeCard(G(), i); sfx('panel'); views.board?.burst(['#ffe08a', '#e8dcff', '#b98af0']); keep(); await look(); });
export const redraw = () => { if (redeal(G())) { sfx('flip'); keep(); bump(); } };
export const unpropose = () => set({ propose: null });
export const tryIt = () => act(async () => { const p = ui.propose; if (!p) return; set({ propose: null }); await settle(p.choice, p.check, true); });

/* ───── 終わり方 ───── */
/** 冒険地は、果たした段の最大を記録し、クエストにも知らせる */
const tally2 = (k: string, lv: number) => { jot((m) => peak(m, k, lv)); pursue(k); };
async function win() {
  const g = G(); const t = trip(); const tale = t.tale; const hero = heroOf(g); sfx('victory'); views.board?.burst(['#ffe08a', '#c9a45c', '#ffffff']); await talk(tale.close, tale.title); if (tale.after && !(g.sites[tale.site!]?.lv ?? 0)) await talk([[null, tale.after]], tale.title); reveal();
  // 百層では、帰るか下りるかを選ぶ踊り場へ
  if (tale.floor && g.run) { const r = clearFloor(g); const n = tale.floor; const lv = tale.trial ?? 0; jot((m) => { count(m, 'tales'); count(m, 'floors'); peak(m, 'deep', n); peak(m, 'dive', g.dive!.n); if (n === 100 && g.run!.from === 1) count(m, 'straight'); count(m, `zone:${Math.floor((n - 1) / 10)}`); count(m, 'skills', g.reward?.mastery?.got.length ?? 0); if (slabAt(n)) peak(m, 'slab', n / 5); if (isLord(n)) { peak(m, 'trial', lv); if (lv >= m.trial && m.trial < 10) { m.trial = lv + 1; toast(`試練${lv + 1}段がひらいた`); } } }); pursue('floors'); if (r.prize) { sfx('capture'); await talk([[null, `主の宝の中に、名のある武器があった。「${r.prize}」を手に入れた。`]], tale.title); } if (r.fell.length) { sfx('defeat'); await talk([[null, `${r.fell.map(nameOf).join('と')}は、もう立ち上がれなかった。`]], tale.title); } keep(); honors(); set({ screen: 'growth', note: null }); return; }
  const s = taleStars(g); const told = !!(tale.main || tale.echo); const solo = tale.path; if (solo) { jot((m) => { peak(m, `pa:${solo.who}`, solo.ch + 1); if (solo.ch === 2) count(m, 'solo'); }); tally('path'); } const wide = seenRate(t) >= 0.8; const all = medalsOf(tale); const had = knownAll(g); const r = finish(g); const news = learned(g, had); const three = (told || tale.site || solo) && starCount(s) === 3; if (tale.site) { if (SITE[tale.site]) tally2(`site:${tale.site}`, tale.lv!); else pursue(`site:${tale.site}`); } if (r.found) pursue('found'); for (const x of r.gots) if (x.show && x.tag !== '下調べ') pursue('found'); if (tale.law) tally(`law:${tale.law.id}`); if (r.gots.some((x) => x.tag === '特産品')) meet('wares'); if (r.spoil) { tally({ hunt: 'hunted', lair: 'lairs', myth: 'myths' }[siteOf(tale.site!)!.inn!]); if (r.spoil.gear?.rar === 4) tally('legend'); } if (wide) tally('survey'); if (three) pursue('perfect'); tally('medal', r.medals.fresh.length); if (r.last) markWon(hero.id); let fame = solo ? 2 + solo.ch * 2 : told ? 1 : 1 + Math.floor(tale.rank / 2); let relic: Fin['relic']; jot((m) => { count(m, 'tales'); count(m, 'skills', g.reward?.mastery?.got.length ?? 0); peak(m, 'ends', winners().length); earn(m, fame); const k = told ? keepRelic(m, tale.id, starCount(s)) : null; if (k) { fame += k.fame; relic = { id: tale.id, stars: m.relics[tale.id]!, fresh: k.fresh, up: k.up }; } });
  const got = honors(true); empower(); keep(); set({ screen: 'growth', note: null, joined: r.joined, fin: { ...(r.path ? { path: r.path } : {}), title: '冒険を果たした', sub: tale.title + (r.site?.fresh && tale.lv! < SITE_TOP ? `　次は${tale.lv! + 1}段に挑める` : ''), stars: told || tale.site || solo ? [{ on: s.done, text: '目的を果たす' }, { on: s.early, text: '期限を3割残す' }, { on: s.whole, text: 'だれも倒れない' }] : undefined, rows: [['お礼', `${tale.gold}`], ['名声', `+${fame}`], ...(news.length ? [['できるようになった', news.join('、')] as [string, string]] : []), ...(r.site ? [[WARE[r.site.ware]!.name, `×${r.site.n}`] as [string, string]] : []), ...(r.mote ? [[`${ELEM[r.mote.el].name}の魔素`, `×${r.mote.n}`] as [string, string]] : []), ...(r.path?.up ? [[`${townName(tale.place)}の店`, `${r.path.up}段になった`] as [string, string]] : []), ...(r.site?.up ? [[`${townName(g.at)}の店`, `${r.site.up}段になった`] as [string, string]] : []), ...(r.spoil?.gold ? [['賞金', `${r.spoil.gold}`] as [string, string]] : []), ...(r.spoil?.gear ? [['見つけた品', `${RARITY[r.spoil.gear.rar]!.name}「${weaponName(r.spoil.gear)}」`] as [string, string]] : []), ...(r.spoil?.orb ? [['拡張の宝珠', '×1'] as [string, string]] : []), ...(r.found ? [[r.found.t === 'town' ? '道で見つけた街' : '道で見つけた場所', r.found.name] as [string, string]] : [])], lands: [...(r.found?.land ? [r.found.land] : []), ...r.gots.flatMap((x) => (x.land ? [x.land] : []))].filter((x, i, a) => a.findIndex((y) => y.name === x.name) === i), gots: r.gots, medals: all.map((m) => ({ text: m.text, on: r.medals.all.includes(m), fresh: r.medals.fresh.includes(m) })), relic, honors: got } });
}
/* ───── 迷宮の潜行 ───── */
const fresh = (g: Game) => { T.found.length = taught.length = grasped.length = 0; for (const k of Object.keys(g.told)) if (k.startsWith('goal:')) delete g.told[k]; };
const found = (id: string) => { jot((m) => count(m, `cu:${id}`)); toast(`「${CURIO[id]!.name}」を手に入れた`); };
/** 物語の隊をしまって、迷宮へ */
export const plungeIn = (who: string[], from: number, trial: number) => act(() => { const g = plunge(G(), who, from, trial); fresh(g); jot((m) => count(m, 'plunge')); open(g); keep(); sfx('gong'); });
export const chooseKit = (i: number) => act(() => { const g = G(); const id = g.run?.kits?.[i]?.curio; if (!id || !takeKit(g, i)) return; found(id); honors(); keep(); sfx('gong'); set({ screen: 'field', note: null }); if (g.bento) say(giveNote(g.bento)); });
/** 伴侶のお弁当を食べる。ターンは進まない */
export const eatMeal = () => act(() => { const n = eatBento(G()); if (!n) return; sfx('heal'); tally('bento'); honors(); say(n); keep(); bump(); });
export const chooseCurio = (i: number) => act(() => { const id = takeCurio(G(), i); if (!id) return; sfx('spark'); found(id); honors(); keep(); bump(); });
export const chooseMate = (i: number | null) => act(async () => { const id = takeMate(G(), i); keep(); bump(); if (!id) return; sfx('victory'); await talk([[id, PERSON[id]!.say.join]], '仲間が加わった'); });
export const descendBy = (i: number) => act(() => { const g = G(); const door = g.run?.ways?.[i]?.door; fresh(g); if (!door || !descend(g, i)) return; tally(`go:${door}`); if (g.dive?.word) { toast(g.dive.word); delete g.dive.word; } keep(); sfx('gong'); set({ screen: 'field', note: null }); });
/** 潜行を終える。地上へ帰るか、倒れて運ばれる */
function finishRun(up: boolean) {
  const r = emerge(G(), up); const names = r.joined.map(nameOf); open(r.g); jot((m) => earn(m, r.fame)); for (const [k, n] of Object.entries(r.log)) pursue(k, n); empower(); const got = honors(true); keep(); sfx(up ? 'victory' : 'defeat');
  set({ fin: { title: up ? '地上へ帰った' : '迷宮に倒れた', sub: r.n ? `第${r.floor}層まで、つづけて${r.n}層` : '1層も抜けられなかった', curios: r.curios, rows: [['お金', `+${r.gold}`], ['名声', `+${r.fame}`], ...r.prizes.map((p): [string, string] => ['主の宝', p]), ...(names.length ? [['いっしょに帰った者', names.join('、')] as [string, string]] : [])], honors: got } });
}
export const goUp = () => act(() => finishRun(true));
/** 成長をすべて選び終えたら、街か結びへ */
export const afterGrowth = () => act(async () => { const j = ui.joined; const g = G(); set({ joined: [], screen: screenOf(g) }); if (j.length) await talk(j.map((id) => [id, PERSON[id]!.say.join] as const), '仲間が加わった'); });
export const goHome = () => { const g = G(); if (g.run) { finishRun(false); return; } retreat(g); keep(); open(g); };
export const restart = () => { const g = rewind(G()); keep(); open(g); keep(); };

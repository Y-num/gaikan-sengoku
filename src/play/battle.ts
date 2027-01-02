/** 戦いの進行。5つまで行動を決め、1つずつリールを止める */
import type { Game, Link, Plan } from '../saga/types';
import * as F from '../saga/fight';
import * as T from '../saga/trip';
import { rise } from '../saga/run';
import { rout } from '../saga/band';
import { ARTS } from '../saga/arts';
import { ITEMS } from '../saga/goods';
import { artsFor, sheetOf } from '../saga/grow';
import { hurtText } from '../saga/edge';
import { advise, aimOf, bestForm, breakOff, deed, heatOf, nameOfAct } from '../saga/ploy';
import { AIM, FORM, isMove } from '../saga/tactics';
import { readOrders } from '../saga/fray';
import { battleEyes } from '../saga/reel';
import { revive } from '../saga/game';
import { nameOf } from '../saga/people';
import { sfx } from '../audio/sfx';
import { KATA_OF } from '../saga/kata';
import { honors, tally, wonBattle } from './fame';
import { known, knownAll, learned, meet } from './unveil';
import { act, askReel, bump, keep, open, say, set, sleep, toast, ui, views } from './store';

let before: string | null = null; let arts0 = 0;
const G = () => ui.game!; const B = () => ui.battle!;
export function beginBattle() {
  const g = G(); const k = T.meeting(g.trip!); if (!k) return; keep(); before = JSON.stringify(g); arts0 = g.record.arts; const b = F.startBattle(g, k); sfx('gong'); set({ battle: b, plan: [], phase: 'plan', at: 0, focus: first(b), ticker: '', note: null, screen: 'battle' });
}
const first = (b: ReturnType<typeof F.startBattle>) => [...F.side(b, 'foe')].sort((x, y) => Number(x.boss) - Number(y.boss) || x.hp - y.hp)[0]?.uid ?? null;

/* ───── 行動を決める ───── */
export const ready = (uid: string) => { const f = F.find(B(), uid); return !f.out && !f.ail.stun; };
export function addPlan(who: string, art: string, weapon: number | null, target?: string, mate?: string) {
  if (ui.phase !== 'plan' || ui.plan.length >= F.ACTS) return; const a = ARTS[art]; if (a?.heat && heatOf(ui.plan) + a.heat > B().heat) { toast('闘志が足りません'); return; } if (a?.solo && ui.plan.some((p) => p.who === who && p.art === art)) return; const to = target ?? (a?.aid ? who : ui.focus ?? first(B())); if (!to) return; sfx('tap'); set({ plan: [...ui.plan, { who, art, weapon, target: to, ...(mate ? { mate } : {}) }] });
}
/** 陣形を変える。何度でも変えられる */
export const array = (id: string) => { if (ui.phase !== 'plan' || !FORM[id]) return; sfx('tap'); B().form = id; views.battle?.sync(B()); bump(); };
/** 自由に書いた作戦を、行動に直す。読みとれた分だけ並べる */
export function command(text: string, cur: string | null): string { const b = B(); const r = readOrders(G(), b, text, ui.plan, ui.focus, cur); if (r.ok) { sfx('confirm'); tally('order'); set({ plan: r.plan }); if (r.form) { meet('forms'); array(r.form); } if (r.plan.some((p) => isMove(p.art))) meet('moves'); } else sfx('cancel'); return r.said; }
export const undo = () => { sfx('cancel'); set({ plan: ui.plan.slice(0, -1) }); };
export const cutPlan = (i: number) => { if (ui.phase !== 'plan') return; sfx('cancel'); set({ plan: ui.plan.filter((_, k) => k !== i) }); };
export const auto = () => { sfx('confirm'); const b = B(); const have = ui.plan; const full = advise(G(), b, have); const f = ui.focus; if (b.form === 'line' && known(G(), 'forms')) { b.form = bestForm(b, full); views.battle?.sync(b); } set({ plan: full.map((p, i) => (i < have.length || !ARTS[p.art] || ARTS[p.art]!.aid || !f || F.find(b, f).out ? p : { ...p, target: f })) }); };
export const aim = (uid: string) => { if (ui.phase !== 'plan') return; const f = F.find(B(), uid); if (f.side !== 'foe' || f.out) return; sfx('tap'); set({ focus: uid }); };
export const artsOfUid = (g: Game, uid: string) => { const f = F.find(ui.battle!, uid); return artsFor(g, g.members[f.ref]!); };

/* ───── 放つ ───── */
export const go = () => act(async () => {
  const g = G(); const b = B(); const plan: Plan[] = [...ui.plan]; if (!plan.length) { toast('行動を1つ以上決めてください'); return; } const v = views.battle; const tell = (ticker: string) => set({ ticker }); const show = async (ev: ReturnType<typeof F.unleash>) => { await v?.play(ev, tell); bump(); };
  const acted = [...new Set(plan.flatMap((p) => (p.mate ? [p.who, p.mate] : [p.who])))]; b.lead = plan[0]!.who; const swift = Math.max(0, ...acted.map((u) => sheetOf(g.members[F.find(b, u).ref]!).skills.swift ?? 0)); set({ phase: 'run', at: 0, ticker: '' }); F.dealCuts(b, plan.length, g.trip!.edge, swift); if (g.trip!.edge && b.round === 1) tell(g.trip!.edge === 'ally' ? 'こちらが先に動く' : '不意をつかれた'); let held: Link[] = [];
  for (let i = 0; i < plan.length && !b.result; i++) {
    const p = plan[i]!; const f = F.find(b, p.who); set({ at: i });
    if (f.out || f.ail.stun) { if (held.length) { const h = held; held = []; await show(F.unleash(g, b, h)); } if (!b.result) tell(f.out ? `${f.name}は倒れている` : `${f.name}は動けない`); }
    else if (isMove(p.art)) { if (held.length) { const h = held; held = []; v?.mark(null, null); await show(F.unleash(g, b, h)); } if (!b.result) { v?.mark(p.who, p.target); tell(`${f.name}：${nameOfAct(p.art)}`); const had = g.dark?.n.gem ?? 0; const kings = g.dark?.n.king ?? 0; await show(deed(g, b, p)); tally('gem', (g.dark?.n.gem ?? 0) - had); tally('gemking', (g.dark?.n.king ?? 0) - kings); } }
    else {
      const a = ARTS[p.art]!; const nx = plan[i + 1]; const link = F.canLink(p, nx) && ready(nx!.who); v?.mark(p.who, p.target);
      const r = await askReel({ mode: 'battle', eyes: battleEyes(aimOf(g, b, p), p.art), title: a.name, who: f.ref, kind: a.kind, rate: 0, next: link ? `${nameOf(F.find(b, nx!.who).ref)}の${ARTS[nx!.art]!.name}` : null, danger: link ? F.danger(b, i, plan.length) : 0, held: held.length });
      held.push({ plan: p, lv: r.eye }); if (link && r.link) sfx('hold'); else { const h = held; held = []; v?.mark(null, null); await show(F.unleash(g, b, h)); }
    }
    for (const c of b.cuts.filter((x) => x.gap === i)) { if (b.result) break; const h = held; if (h.length) { held = []; v?.mark(null, null); await show(F.unleash(g, b, h, true)); } if (!b.result) await show(F.foeAct(g, b, c.uid, acted, h.length)); }
  }
  if (held.length && !b.result) await show(F.unleash(g, b, held)); if (!b.result) await show(F.endRound(g, b, acted)); v?.mark(null, null); v?.sync(b);
  if (b.result === 'flee') { const t = g.trip!; if (b.back && breakOff(g, b)) { const k = t.tokens.find((x) => x.id === b.token)!; t.turn += 1; before = null; tally('fallback'); keep(); set({ battle: null, plan: [], screen: 'field' }); toast(`退いた。${hurtText(k)}`); return; } T.drop(t, b.token); t.edge = null; before = null; keep(); set({ battle: null, plan: [], screen: 'field' }); toast('戦いから離れた'); return; }
  if (b.result === 'win') { const had = knownAll(g); const s = F.spoils(g, b); const st = F.starsOf(b); const fresh = wonBattle(b, g.record.arts - arts0); if (s.gear?.rar === 4) tally('legend'); sfx('victory'); set({ spoils: { ...s, item: s.item ? ITEMS[s.item].name : null, best: b.best, stars: [{ on: st.safe, text: 'だれもLPを減らさない' }, { on: st.chain, text: '3つ以上つなぐ' }, { on: st.swift, text: `${F.goalTurns(b)}ターン以内` }], kata: fresh.map((k) => KATA_OF[k]!.name), aim: { on: s.met, text: AIM[b.aim]!.text }, news: learned(g, had) } }); return; }
  // 主人公のいない隊が敗れても、物語は終わらない。もう一方の隊へ逃げもどる
  if (b.result === 'lose') { const n = rout(g); if (n) { sfx('defeat'); await sleep(900); before = null; keep(); set({ battle: null, plan: [], screen: 'field' }); say(n); toast(n.text); return; } if (rise(g)) { sfx('defeat'); await sleep(900); sfx('victory'); before = null; keep(); set({ battle: null, plan: [], screen: 'field' }); toast('不死鳥の羽が燃えつき、全員が入口で立ち上がった'); return; } if (g.run) { g.run.dead = true; before = null; keep(); } sfx('defeat'); set({ over: 'lose' }); return; }
  const f = ui.focus && !F.find(b, ui.focus).out ? ui.focus : first(b); set({ phase: 'plan', plan: [], at: 0, focus: f });
});
export const leave = () => act(async () => { const g = G(); const t = g.trip!; const b = B(); T.drop(t, b.token); t.wins += 1; t.edge = null; before = null; keep(); set({ spoils: null, battle: null, plan: [], screen: 'field' }); honors(); });
export function retry() { const g = before ? revive(JSON.parse(before)) : null; if (!g) return; open(g); keep(); }
export const canRetry = () => before !== null;

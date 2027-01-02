/** 自動プレイの手。測定のテストが使う */
import { PERSON } from '../src/saga/people';
import { bestOpen, keysOf, openSlot, rankUp, useOrb } from '../src/saga/rank';
import { expect } from 'vitest';
import type { Game, Tale } from '../src/saga/types';
import { arm, buyGear, buyPart, depart, forge, forgeLack, forged, gearPrice, partPrice, repair, repairCost, sell, setPanel } from '../src/saga/game';
import { partsOn } from '../src/saga/shop';
import { PARTS } from '../src/saga/parts';
import { melt } from '../src/saga/rune';
import * as R from '../src/saga/ways';
import * as Q from '../src/saga/squad';
import * as H from '../src/saga/hands';
import * as L from '../src/saga/parley';
import * as N from '../src/saga/noise';
import { giftWorth, openDraft, ripe, takeCard } from '../src/saga/gifts';
import { PROOF_MAX, canTake, carve } from '../src/saga/proofs';
import { bestPupil, readBook } from '../src/saga/learn';
import { WEAR, isWear, stepFor } from '../src/saga/gear';
import { pick, rnd } from '../src/saga/rng';
import * as P from '../src/saga/ploy';
import { isMove } from '../src/saga/tactics';
import { EYES, battleEyes, gradeOf } from '../src/saga/reel';
import * as T from '../src/saga/trip';
import * as F from '../src/saga/fight';
import { bestFit, dressUp, fitOf, sheetOf, spare, spareWear } from '../src/saga/grow';
import { steps, neighbors } from '../src/saga/board';
import { aims, cast, randomAim, schools } from '../src/saga/spells';
import * as Z from '../src/saga/snipe';
import { aloft, spent } from '../src/saga/edge';
import { ruleLocal } from '../src/gm/gm';
import { takeThanks } from '../src/saga/game';
import type { Battle, Eye, Link } from '../src/saga/types';

/** 備えてから戦う遊び方か。盤で先に傷を負わせ、危なければ退く */
let wise = true; export const setWise = (b: boolean) => { wise = b; }; export const wary = { shots: 0, spells: 0, soar: 0, back: 0 };
const HURTS = ['scorch', 'stun', 'hold', 'wall', 'push', 'kfire', 'kstun', 'kchill', 'kgas', 'kcrack'];
/** 目押しの腕前。0=でたらめ 1=いつも良い目 */
let aim = 0.35; export const setAim = (n: number) => { aim = n; };
const stop = (eyes: Eye[]) => (rnd() < aim ? (Math.max(...eyes) as Eye) : eyes[Math.floor(rnd() * EYES)]!);
export const roll = (c: T.Check) => { let e = stop(c.eyes); if (rnd() < 0.5) e = c.eyes[(c.eyes.indexOf(e) + 1) % EYES]!; return gradeOf(e); };
export const stat = { rounds: 0, battles: 0, lose: 0, br: 0, bb: 0, bl: 0 };

export function battle(g: Game): boolean | 'back' {
  const t = g.trip!; const k = T.meeting(t)!; const b: Battle = F.startBattle(g, k); if (k.boss) stat.bb++; else stat.battles++;
  for (let r = 0; r < 40 && !b.result; r++) {
    if (k.boss) stat.br++; else stat.rounds++; const mean = (s: 'ally' | 'foe') => { const l = F.side(b, s); return l.reduce((n, f) => n + f.hp / f.max, 0) / Math.max(1, l.length); }; const run = wise && r > 0 && T.left(t) > 9 && mean('ally') < 0.45 && mean('foe') > 0.2; const fast = [...F.side(b, 'ally')].filter((f) => !f.ail.stun).sort((x, y) => P.fleeRate(g, b, y) - P.fleeRate(g, b, x))[0]; const plan = run && fast ? [{ who: fast.uid, art: 'm:flee', weapon: null, target: fast.uid }] : P.advise(g, b); b.form = P.bestForm(b, plan); b.lead = plan[0]?.who; const acted = [...new Set(plan.map((p) => p.who))]; F.dealCuts(b, plan.length, t.edge); let held: Link[] = [];
    for (let i = 0; i < plan.length && !b.result; i++) {
      const p = plan[i]!; const f = F.find(b, p.who); if (f.out || f.ail.stun) { if (held.length) { F.unleash(g, b, held); held = []; } } else if (isMove(p.art)) { if (held.length) { F.unleash(g, b, held); held = []; } if (!b.result) P.deed(g, b, p); } else {
        const lv = stop(battleEyes(P.aimOf(g, b, p), p.art)); held.push({ plan: p, lv }); const nx = plan[i + 1]; if (!(F.canLink(p, nx) && F.danger(b, i, plan.length) < 45)) { F.unleash(g, b, held); held = []; } }
      for (const c of b.cuts.filter((x) => x.gap === i)) { if (b.result) break; const h = held.length; if (h) { F.unleash(g, b, held, true); held = []; } F.foeAct(g, b, c.uid, acted, h); }
    }
    if (held.length && !b.result) F.unleash(g, b, held); if (!b.result) F.endRound(g, b, acted);
  }
  if (b.result === 'flee') { wary.back++; if (!P.breakOff(g, b)) T.drop(t, k.id); t.edge = null; t.turn++; return 'back'; }
  expect(b.result).not.toBeNull(); if (b.result === 'win') { F.spoils(g, b); T.drop(t, k.id); t.wins++; t.edge = null; return true; } if (k.boss) stat.bl++; else stat.lose++; return false;
}
export const gains = { n: 0, books: 0, trips: 0, forged: 0 };
export const squads = { n: 0, tricks: 0, pincer: 0, traps: 0, wooed: 0, swayed: 0, tossed: 0 };
export const spells = { n: 0, ok: 0 };
export const picks = { n: 0, trips: 0, tries: 0, over: 0, fights: 0 };
/** 1つの冒険を最後まで進める */
export function run(g: Game, tale: Tale, on = false): 'ok' | 'dead' | 'time' {
  if (!on) depart(g, tale); const t = g.trip!; const tried = new Map<number, number>(); picks.trips++; let worn = false; const shot = new Map<number, number>(); const due = (at: number) => { const k = T.tokenAt(t, at); return !!k && !spent(k) && (shot.get(k.id) ?? 0) < (k.boss ? 6 : 2); }; const count = (at: number) => { const k = T.tokenAt(t, at)!; shot.set(k.id, (shot.get(k.id) ?? 0) + 1); };
  for (let n = 0; n < 400; n++) {
    while (ripe(t)) { openDraft(g); const o = t.draft!.cards; takeCard(g, o.map((c, i) => ({ i, v: giftWorth(g, c) })).sort((a, b) => b.v - a.v)[0]!.i); picks.n++; }
    if (t.meet) { const k = T.meeting(t)!; if (!k.boss && t.edge !== 'foe' && rnd() < 0.35) { const c = T.check(g, 'sneak', T.meetDiff(g, k), ''); const r = T.slip(g, 'sneak', roll(c), c.who); if (r.gone) continue; } const foe = L.mark1(g, k); if (!k.boss && t.edge !== 'foe' && !L.deaf(g, k, foe) && rnd() < 0.3) { const p = L.pitches(g, k, foe, L.canOffer(g, foe) && rnd() < 0.5)[0]!; if (p.check.rate >= 40) { squads.wooed++; const r = L.plead(g, k, foe, false, roll(p.check), p.check); if (r.tone === 'good') squads.swayed++; if (r.gone) continue; } } if (rnd() < 0.3) { const x = rnd() < 0.7 ? H.tricks(g)[0] : undefined; if (x) { T.choose(g, x.choice, roll(x.check), x.check, true); squads.tricks++; if (!t.meet) continue; } else if (!t.split && T.alive(g).length > 1) { const team = [pick(T.alive(g)).id]; const ck = Q.jobCheck(g, 'pincer', team); Q.strike(g, 'pincer', team, roll(ck), ck); squads.pincer++; } } const w = battle(g); if (!w) return 'dead'; if (w === 'back') worn = true; continue; }
    if (T.reached(t)) return 'ok'; if (g.members[g.hero]!.lp <= 0) return 'dead'; if (T.left(t) <= 0 && !g.run) return 'time';
    const c = T.here(t); if (c.kind === 'beast' && !c.done && !T.riding(t) && !tried.has(c.id)) { tried.set(c.id, 1); const r = ruleLocal(g, 'この獣の背に乗る', null).choice; const k = T.choiceCheck(g, r); T.choose(g, r, roll(k), k, true); T.tick(g); continue; } const low = T.alive(g).some((m) => m.hp < sheetOf(m).max * (worn ? 0.85 : wise ? 0.6 : 0.45)); if (!low) worn = false;
    if (wise && T.left(t) > t.tale.turns * 0.25 && !t.band && t.tokens.some((k) => t.cells[k.at]!.seen && T.shown(t, k) && (due(k.at) || (k.boss && !aloft(t))))) { const k = Z.marks(g).find((x) => due(x.at)); const ck = k && Z.shotCheck(g, k); if (k && ck && ck.rate >= 35) { wary.shots++; count(k.at); Z.shoot(g, k, roll(ck), ck); T.tick(g); continue; } const a = schools(g).flatMap((el) => aims(g, el)).filter((x) => HURTS.includes(x.use.id) && due(x.cell) && x.check.rate >= 40)[0]; if (a) { wary.spells++; count(a.cell); cast(g, a, roll(a.check)); T.tick(g); continue; } const lord = t.tokens.find((x) => x.boss && t.cells[x.at]!.seen && neighbors(t.cells, c).some((n) => n.id === x.at)); const fly = lord && schools(g).includes('wood') ? aims(g, 'wood').find((x) => x.use.id === 'soar') : undefined; if (fly && fly.check.rate >= 40) { wary.soar++; cast(g, fly, roll(fly.check)); T.tick(g); continue; } }
    if (c.kind === 'event' && !c.done) { c.done = true; const e = tale.events[c.event!]!; const ch = pick(e.choices); const k = T.choiceCheck(g, ch); T.choose(g, ch, roll(k), k); continue; }
    if (c.chest && !c.chest.open && c.chest.price) { if (!T.buyBox(g)) { const k = T.nabCheck(g); T.nabBox(g, roll(k), k.who); } T.tick(g); continue; }
    if (c.chest && !c.chest.open && (tried.get(c.id) ?? 0) < 8) { tried.set(c.id, (tried.get(c.id) ?? 0) + 1); if (c.chest.locked) { const k = T.chestCheck(g, 'lock'); T.chest(g, 'lock', roll(k), k.who); } else T.chest(g, 'open', 'good', g.hero); T.tick(g); continue; }
    if (!t.away && T.left(t) > 12 && rnd() < 0.12 && Q.eligible(g).length) { const jobs = Q.jobsNow(g).filter((j) => !Q.jobLock(g, j)); const job = pick(jobs); const team = [pick(Q.eligible(g))]; const ck = Q.jobCheck(g, job, team); Q.send(g, job, team, roll(ck), ck); squads.n++; T.tick(g); continue; }
    const river = R.shutNear(g)[0]; const ways = river && T.left(t) > 14 && (tried.get(river.id) ?? 0) < 3 ? R.openWays(g, river.block!.type) : []; if (river && ways.length) { tried.set(river.id, (tried.get(river.id) ?? 0) + 1); const way = pick(ways); const team = R.teamFor(g, way); const ck = R.wayCheck(g, river, way, team)!; const x = R.cross(g, river, way, roll(ck), ck, team); picks.tries++; if (x.over) picks.over++; if (x.ambush) { picks.fights++; T.step(g, river.id); if (!t.meet) T.ambush(t, team!); continue; } T.tick(g, x.turns); continue; }
    if (!t.noise && t.tokens.some((k) => k.mode === 'hunt' && t.cells[k.at]!.seen) && rnd() < 0.3) { const at = N.targets(g); if (at.length) { const id = pick(at); const ck = N.tossCheck(g, id)!; N.toss(g, id, roll(ck), ck); squads.tossed++; T.tick(g); continue; } }
    if (T.canLight(t)) { T.kindle(g, t.at); T.tick(g); continue; }
    if (c.kind === 'engine' && !c.done && (tried.get(c.id) ?? 0) < 2) { tried.set(c.id, (tried.get(c.id) ?? 0) + 1); const k = T.engineCheck(g); T.fixEngine(g, roll(k), k); T.tick(g); continue; }
    if (T.left(t) > 10 && rnd() < 0.14) { const a = randomAim(g); if (a) { spells.n++; if (cast(g, a, roll(a.check)).tone === 'good') spells.ok++; T.tick(g); continue; } }
    if (low && T.left(t) > 8) { T.rest(g); T.tick(g); continue; }
    const shut = T.shutDoor(t); const boss = t.tokens.find((k) => k.boss && T.shown(t, k)); const lordAt = boss && t.cells[boss.at]!.kind !== 'goal' ? t.cells[boss.at] : undefined; const need = tale.goal.kind === 'gather' && t.got < tale.goal.need!; const d = steps(t.cells, t.at); const seen = t.cells.filter((x) => d.has(x.id) && x.id !== t.at && !(shut && x.kind === 'goal'));
    const goalAt = t.cells.find((x) => x.kind === 'goal')!; const spareTurns = T.left(t) - (steps(t.cells, t.at, true).get(goalAt.id) ?? 0) - 6; const lamp = shut ? [...seen.filter((x) => x.kind === 'lamp' && !x.done && x.seen), ...seen.filter((x) => !x.been && x.kind !== 'goal')].sort((a, b) => d.get(a.id)! - (a.kind === 'lamp' && a.seen ? 6 : 0) - d.get(b.id)! + (b.kind === 'lamp' && b.seen ? 6 : 0))[0] : undefined; const greedy = lamp ?? (!need && spareTurns > 0 ? seen.filter((x) => ((x.chest && !x.chest.open && (tried.get(x.id) ?? 0) < 8) || !x.been) && x.kind !== 'goal' && !T.tokenAt(t, x.id)).sort((a, b) => d.get(a.id)! - d.get(b.id)!)[0] : undefined);
    const want = greedy ?? (need ? seen.filter((x) => x.chest && !x.chest.open && x.seen) : []).sort((a, b) => d.get(a.id)! - d.get(b.id)!)[0] ?? (need ? seen.filter((x) => !x.been && x.kind !== 'goal').sort((a, b) => d.get(a.id)! - d.get(b.id)!)[0] : lordAt ?? seen.find((x) => x.kind === 'goal'))!; if (!want) { T.rest(g); T.tick(g); continue; } const back = steps(t.cells, want.id); const to = neighbors(t.cells, c).filter((x) => !x.block || x.block.open).sort((a, b) => (back.get(a.id) ?? 99) - (back.get(b.id) ?? 99))[0]!;
    const s = T.step(g, to.id); if (s.trap) { const x = pick(H.guardsFor(g, s.trap).slice(0, 2)); H.brace(g, s.trap, x.d, roll(x.check), x.check.who, x.check.kind); squads.traps++; } else if (s.slide !== null && !t.meet) T.step(g, s.slide); if (!t.meet) T.tick(g, T.stepCost(t));
  }
  throw new Error('終わらない冒険');
}
export function town(g: Game) {
  if (g.reward?.thanks) takeThanks(g, 0);
  gains.n += g.reward?.mastery?.got.length ?? 0; gains.books += g.books.length; gains.trips++; for (const k of [...g.books]) if (!readBook(g, k, bestPupil(g, k).id)) g.books.splice(g.books.indexOf(k), 1);
  while (g.reward) { const id = g.reward.queue[0]; if (!id) { const i = g.reward.keep.findIndex((c) => g.party.some((w) => canTake(g, w, c.id) && g.members[w]!.gifts.length < PROOF_MAX)); const c = g.reward.keep[i]; carve(g, c ? i : null, c && g.party.find((w) => canTake(g, w, c.id) && g.members[w]!.gifts.length < PROOF_MAX)); continue; } const o = g.reward.offers[id]!; const b = bestFit(g.members[id]!, o); setPanel(g, id, o[b.panel]!, b.slot); }
  for (const id of g.party) { const m = g.members[id]!; dressUp(g, m); for (const w of [...g.stock]) { if (gearPrice(g, w) * 1.4 > g.gold) continue; const now = isWear(w) ? g.wears.filter((x) => m.wear.includes(x.id) && WEAR[x.def]!.slot === WEAR[w.def]!.slot)[0] : g.weapons.filter((x) => m.arms.includes(x.id)).sort((x, y) => fitOf(m, y) - fitOf(m, x))[0]; if (fitOf(m, w) > (now ? fitOf(m, now) * (isWear(w) ? 1.3 : 1.12) : 0)) { buyGear(g, w); dressUp(g, m); } } }
  for (const w of [...spare(g), ...spareWear(g)]) if (w.shop || w.rar < 1 || !melt(g, w)) sell(g, w.id); for (const id of g.party) { const m = g.members[id]!; while (rankUp(g, m)); while (useOrb(g, m)); while (keysOf(m)) openSlot(m, bestOpen(m, PERSON[id]!.apt)); } for (const w of g.weapons) if (repairCost(g, w.id) > 0) repair(g, w.id);
  for (const id of g.party) { const m = g.members[id]!; if (m.arms[0] === null && g.weapons.length) arm(g, m, 0, null); for (const wid of [...m.arms, ...m.wear]) { const w = [...g.weapons, ...g.wears].find((x) => x.id === wid); if (!w || forgeLack(g, w)) continue; for (const p of partsOn(g)) while ((g.parts[p] ?? 0) < 3 && partPrice(g, p) * 4 < g.gold) buyPart(g, p);
    const best = PARTS.filter((p) => stepFor(w, p) && !forgeLack(g, w, p.id)).sort((a, b) => fitOf(m, forged(w, b.id)) - fitOf(m, forged(w, a.id)))[0]; if (best && forge(g, w.id, best.id)) gains.forged++; } }
}

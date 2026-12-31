import { afterAll, describe, expect, it } from 'vitest';
import type { Game, Tale } from '../src/saga/types';
import { arm, buyGear, carve, depart, engraveCost, finish, forge, forgeCost, gearPrice, mainTale, newGame, repair, repairCost, retreat, sell, setPanel } from '../src/saga/game';
import * as R from '../src/saga/ways';
import * as Q from '../src/saga/squad';
import * as H from '../src/saga/hands';
import { giftWorth, keepGift, openDraft, ripe, takeCard } from '../src/saga/gifts';
import { bestPupil, readBook } from '../src/saga/learn';
import { WEAR, isWear } from '../src/saga/gear';
import { HEROES } from '../src/saga/tales';
import { mulberry32, pick, rnd, setRandom } from '../src/saga/rng';
import { EYES, battleEyes, gradeOf } from '../src/saga/reel';
import * as T from '../src/saga/trip';
import * as F from '../src/saga/fight';
import { ARTS } from '../src/saga/arts';
import { bestFit, dressUp, fitOf, sheetOf, spare, spareWear } from '../src/saga/grow';
import { WEAPON } from '../src/saga/goods';
import { steps, neighbors } from '../src/saga/board';
import { ruleLocal } from '../src/gm/gm';
import { floorTale } from '../src/saga/depths';
import type { Battle, Eye, Link } from '../src/saga/types';

afterAll(() => setRandom(null));
/** 目押しの腕前。0=でたらめ 1=いつも良い目 */
let aim = 0.35;
const stop = (eyes: Eye[]) => (rnd() < aim ? (Math.max(...eyes) as Eye) : eyes[Math.floor(rnd() * EYES)]!);
const roll = (c: T.Check) => { let e = stop(c.eyes); if (rnd() < 0.5) e = c.eyes[(c.eyes.indexOf(e) + 1) % EYES]!; return gradeOf(e); };
const stat = { rounds: 0, battles: 0, lose: 0, br: 0, bb: 0, bl: 0 };

function battle(g: Game): boolean {
  const t = g.trip!; const k = T.meeting(t)!; const b: Battle = F.startBattle(g, k); if (k.boss) stat.bb++; else stat.battles++;
  for (let r = 0; r < 40 && !b.result; r++) {
    if (k.boss) stat.br++; else stat.rounds++; const plan = F.suggest(g, b); const acted = [...new Set(plan.map((p) => p.who))]; F.dealCuts(b, plan.length, t.edge); let held: Link[] = [];
    for (let i = 0; i < plan.length && !b.result; i++) {
      const p = plan[i]!; const f = F.find(b, p.who); if (f.out || f.ail.stun) { if (held.length) { F.unleash(g, b, held); held = []; } } else {
        const lv = stop(battleEyes(sheetOf(g.members[f.ref]!).skills[ARTS[p.art]!.kind] ?? 0, p.art)); held.push({ plan: p, lv }); const nx = plan[i + 1]; if (!(F.canLink(p, nx) && F.danger(b, i, plan.length) < 45)) { F.unleash(g, b, held); held = []; } }
      for (const c of b.cuts.filter((x) => x.gap === i)) { if (b.result) break; const h = held.length; if (h) { F.unleash(g, b, held, true); held = []; } F.foeAct(g, b, c.uid, acted, h); }
    }
    if (held.length && !b.result) F.unleash(g, b, held); if (!b.result) F.endRound(g, b, acted);
  }
  expect(b.result).not.toBeNull(); if (b.result === 'win') { F.spoils(g, b); T.drop(t, k.id); t.wins++; t.edge = null; return true; } if (k.boss) stat.bl++; else stat.lose++; return false;
}
const gains = { n: 0, books: 0, trips: 0 };
const squads = { n: 0, tricks: 0, pincer: 0, traps: 0 };
const picks = { n: 0, trips: 0, tries: 0, over: 0, fights: 0 };
/** 1つの冒険を最後まで進める */
function run(g: Game, tale: Tale): 'ok' | 'dead' | 'time' {
  depart(g, tale); const t = g.trip!; const tried = new Map<number, number>(); picks.trips++;
  for (let n = 0; n < 400; n++) {
    while (ripe(t)) { openDraft(g); const o = t.draft!.cards; takeCard(g, o.map((c, i) => ({ i, v: giftWorth(g, c) })).sort((a, b) => b.v - a.v)[0]!.i); picks.n++; }
    if (t.meet) { const k = T.meeting(t)!; if (!k.boss && t.edge !== 'foe' && rnd() < 0.35) { const c = T.check(g, 'sneak', T.meetDiff(g, k), ''); const r = T.slip(g, 'sneak', roll(c), c.who); if (r.gone) continue; } if (rnd() < 0.3) { const x = rnd() < 0.7 ? H.tricks(g)[0] : undefined; if (x) { T.choose(g, x.choice, roll(x.check), x.check, true); squads.tricks++; if (!t.meet) continue; } else if (!t.split && T.alive(g).length > 1) { const team = [pick(T.alive(g)).id]; const ck = Q.jobCheck(g, 'pincer', team); Q.strike(g, 'pincer', team, roll(ck), ck); squads.pincer++; } } if (!battle(g)) return 'dead'; continue; }
    if (T.reached(t)) return 'ok'; if (T.left(t) <= 0) return 'time';
    const c = T.here(t); if (c.kind === 'beast' && !c.done && !T.riding(t) && !tried.has(c.id)) { tried.set(c.id, 1); const r = ruleLocal(g, 'この獣の背に乗る', null).choice; const k = T.choiceCheck(g, r); T.choose(g, r, roll(k), k, true); T.tick(g); continue; } const low = T.alive(g).some((m) => m.hp < sheetOf(m).max * 0.45);
    if (c.kind === 'event' && !c.done) { c.done = true; const e = tale.events[c.event!]!; const ch = pick(e.choices); const k = T.choiceCheck(g, ch); T.choose(g, ch, roll(k), k); continue; }
    if (c.chest && !c.chest.open && (tried.get(c.id) ?? 0) < 8) { tried.set(c.id, (tried.get(c.id) ?? 0) + 1); if (c.chest.locked) { const k = T.chestCheck(g, 'lock'); T.chest(g, 'lock', roll(k), k.who); } else T.chest(g, 'open', 'good', g.hero); T.tick(g); continue; }
    if (!t.away && T.left(t) > 12 && rnd() < 0.12 && Q.eligible(g).length) { const jobs = Q.jobsNow(g).filter((j) => !Q.jobLock(g, j)); const job = pick(jobs); const team = [pick(Q.eligible(g))]; const ck = Q.jobCheck(g, job, team); Q.send(g, job, team, roll(ck), ck); squads.n++; T.tick(g); continue; }
    const river = R.shutNear(g)[0]; const ways = river && T.left(t) > 14 && (tried.get(river.id) ?? 0) < 3 ? R.openWays(g, river.block!.type) : []; if (river && ways.length) { tried.set(river.id, (tried.get(river.id) ?? 0) + 1); const way = pick(ways); const team = R.teamFor(g, way); const ck = R.wayCheck(g, river, way, team)!; const x = R.cross(g, river, way, roll(ck), ck, team); picks.tries++; if (x.over) picks.over++; if (x.ambush) { picks.fights++; T.step(g, river.id); if (!t.meet) T.ambush(t, team!); continue; } T.tick(g, x.turns); continue; }
    if (low && T.left(t) > 8) { T.rest(g); T.tick(g); continue; }
    const need = tale.goal.kind === 'gather' && t.got < tale.goal.need!; const d = steps(t.cells, t.at); const seen = t.cells.filter((x) => d.has(x.id) && x.id !== t.at);
    const goalAt = t.cells.find((x) => x.kind === 'goal')!; const spareTurns = T.left(t) - (steps(t.cells, t.at, true).get(goalAt.id) ?? 0) - 6; const greedy = !need && spareTurns > 0 ? seen.filter((x) => ((x.chest && !x.chest.open && (tried.get(x.id) ?? 0) < 8) || !x.been) && x.kind !== 'goal' && !T.tokenAt(t, x.id)).sort((a, b) => d.get(a.id)! - d.get(b.id)!)[0] : undefined;
    const want = greedy ?? (need ? seen.filter((x) => x.chest && !x.chest.open && x.seen) : []).sort((a, b) => d.get(a.id)! - d.get(b.id)!)[0] ?? (need ? seen.filter((x) => !x.been && x.kind !== 'goal').sort((a, b) => d.get(a.id)! - d.get(b.id)!)[0] : seen.find((x) => x.kind === 'goal'))!; const back = steps(t.cells, want.id); const to = neighbors(t.cells, c).filter((x) => !x.block || x.block.open).sort((a, b) => (back.get(a.id) ?? 99) - (back.get(b.id) ?? 99))[0]!;
    const s = T.step(g, to.id); if (s.trap) { const x = pick(H.guardsFor(g, s.trap).slice(0, 2)); H.brace(g, s.trap, x.d, roll(x.check), x.check.who, x.check.kind); squads.traps++; } else if (s.slide !== null && !t.meet) T.step(g, s.slide); if (!t.meet) T.tick(g, T.stepCost(t));
  }
  throw new Error('終わらない冒険');
}
function town(g: Game) {
  gains.n += g.reward?.mastery?.got.length ?? 0; gains.books += g.books.length; gains.trips++; for (const k of [...g.books]) if (!readBook(g, k, bestPupil(g, k).id)) g.books.splice(g.books.indexOf(k), 1);
  while (g.reward) { const id = g.reward.queue[0]; if (!id) { const o = g.reward.keep.map((c, i) => ({ i, v: giftWorth(g, { who: c.who, gift: c.gift }) })).sort((a, b) => b.v - a.v)[0]!; keepGift(g, o.i); break; } const o = g.reward.offers[id]!; const b = bestFit(g.members[id]!, o); setPanel(g, id, o[b.panel]!, b.slot); }
  for (const id of g.party) { const m = g.members[id]!; dressUp(g, m); for (const w of [...g.stock]) { if (gearPrice(g, w) * 1.4 > g.gold) continue; const now = isWear(w) ? g.wears.filter((x) => m.wear.includes(x.id) && WEAR[x.def]!.slot === WEAR[w.def]!.slot)[0] : g.weapons.filter((x) => m.arms.includes(x.id)).sort((x, y) => fitOf(m, y) - fitOf(m, x))[0]; if (fitOf(m, w) > (now ? fitOf(m, now) * (isWear(w) ? 1.3 : 1.12) : 0)) { buyGear(g, w); dressUp(g, m); } } }
  for (const w of [...spare(g), ...spareWear(g)]) sell(g, w.id); for (const w of g.weapons) if (repairCost(g, w.id) > 0) repair(g, w.id);
  for (const id of g.party) { const m = g.members[id]!; if (m.arms[0] === null && g.weapons.length) arm(g, m, 0, null); for (const wid of [...m.arms, ...m.wear]) { if (wid === null || !g.deep) continue; if (forgeCost(g, wid) * 2 < g.gold) forge(g, wid); if (engraveCost(g, wid) * 3 < g.gold) carve(g, wid); } }
}
describe('全編の自動プレイ', () => {
  for (const h of HEROES) for (const skill of [0.1, 0.5]) it(`${h.title}：目押し${skill * 100}%`, () => {
    aim = skill; const line: string[] = []; const tally = { ok: 0, dead: 0, time: 0 }; stat.rounds = stat.battles = stat.lose = stat.br = stat.bb = stat.bl = 0; const per: Record<string, number[]> = {};
    for (let seed = 1; seed <= 12; seed++) {
      setRandom(mulberry32(seed * 97 + h.id.length)); const g = newGame(h.id); let guard = 0;
      while (!g.ended && guard++ < 40) { const tale = guard % 3 === 2 && g.subs.length ? g.subs[0]! : mainTale(g)!; const keep = JSON.stringify(g); const r = run(g, tale); tally[r]++; if (tale.main) { const p = (per[tale.id] ??= [0, 0, 0]); p[0]!++; if (r === 'ok') p[1]!++; p[2]! += g.trip!.turn / tale.turns; } if (r === 'ok') { finish(g); town(g); } else if (r === 'dead') { Object.assign(g, JSON.parse(keep)); } else retreat(g); }
      expect(g.ended).toBe(true);
    }
    for (const [k, v] of Object.entries(per)) line.push(`${k} ${Math.round((v[1]! / v[0]!) * 100)}%/${(v[2]! / v[0]!).toFixed(2)}`);
    console.log(h.id, skill, JSON.stringify(tally), `雑魚${stat.battles} ${(stat.rounds / stat.battles).toFixed(1)}T 負${stat.lose} / 主${stat.bb} ${(stat.br / stat.bb).toFixed(1)}T 負${stat.bl}`, line.join('  '));
  }, 60000);
});
/** 物語をはさみながら、迷宮を上から順に下りる */
describe('百層の迷宮の自動プレイ', () => {
  it('目押し35%で、最深部まで下りられる', () => {
    aim = 0.35; const band = Array.from({ length: 10 }, () => ({ tries: 0, ok: 0, time: 0, turns: 0, rounds: 0, fights: 0 })); const deep: number[] = [];
    for (let seed = 1; seed <= 3; seed++) {
      setRandom(mulberry32(seed * 53)); const g = newGame(HEROES[seed % 3]!.id); let fails = 0; let sub = 0;
      for (let guard = 0; guard < 420 && g.deep < 100; guard++) {
        const story = !g.ended && g.deep >= (g.chapter + 1) * 6; const rest = !story && fails > 0 && fails % 2 === 0 && sub++ % 2 === 0; const tale = story ? mainTale(g)! : floorTale(rest ? Math.max(1, g.deep - 2) : g.deep + 1); const keep = JSON.stringify(g); stat.rounds = stat.battles = stat.br = stat.bb = 0; const r = run(g, tale); const b = !story && !rest ? band[Math.floor((tale.floor! - 1) / 10)]! : null; if (b) { b.tries++; if (r === 'ok') b.ok++; if (r === 'time') b.time++; b.turns += g.trip!.turn / g.trip!.tale.turns; b.rounds += stat.rounds + stat.br; b.fights += stat.battles + stat.bb; }
        if (r === 'ok') { finish(g); town(g); if (!rest) fails = 0; } else { if (!rest) fails++; if (r === 'dead') { Object.assign(g, JSON.parse(keep)); } else retreat(g); }
      }
      deep.push(g.deep); console.log('HP', sheetOf(g.members[g.hero]!).max, '金', g.gold, '話', g.chapter, '武器', g.weapons.map((w) => WEAPON[w.def]!.rank + '+' + w.plus).sort().slice(-6).join(' '));
    }
    console.log('別働隊など', JSON.stringify(squads)); console.log('身についた技能/冒険', (gains.n / gains.trips).toFixed(2), '秘伝/冒険', (gains.books / gains.trips).toFixed(2)); console.log('天賦', (picks.n / picks.trips).toFixed(2), '川', JSON.stringify(picks)); console.log(deep.join(), band.map((b, i) => `${i * 10 + 1}〜: ${b.ok}/${b.tries} 時間切れ${b.time} ${(b.turns / Math.max(1, b.tries)).toFixed(2)} ${(b.rounds / Math.max(1, b.fights)).toFixed(1)}T`).join('\n'));
    for (const d of deep) expect(d).toBe(100);
  }, 90000);
});

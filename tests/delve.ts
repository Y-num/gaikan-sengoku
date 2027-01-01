/** 迷宮の潜行の自動プレイ。種を入れ直すので、始める層ごとに別々に走らせられる */
import type { Game } from '../src/saga/types';
import { bless, buy, buyGear, gearPrice, newGame, price, setPanel } from '../src/saga/game';
import { HEROES } from '../src/saga/tales';
import { mulberry32, pick, setRandom } from '../src/saga/rng';
import { PERSON } from '../src/saga/people';
import { bestFit, dressUp, fitOf, sheetOf } from '../src/saga/grow';
import { CURIO } from '../src/saga/curios';
import { aheadOf, clearFloor, descend, emerge, gates, plunge, rise, takeCurio, takeKit, takeMate } from '../src/saga/run';
import { bestOpen, keysOf, openSlot, rankUp, useOrb } from '../src/saga/rank';
import { bestPupil, readBook } from '../src/saga/learn';
import { mightOf, parOf } from '../src/saga/traits';
import { isWear } from '../src/saga/gear';
import type { Mod } from '../src/saga/types';
import { run, setAim } from './auto';

/** 踊り場でできることを、ひととおりする */
export function landing(g: Game) {
  for (const k of [...g.books]) if (!readBook(g, k, bestPupil(g, k).id)) g.books.splice(g.books.indexOf(k), 1); while (g.reward) { delete g.reward.mastery; const id = g.reward.queue[0]!; const o = g.reward.offers[id]!; const b = bestFit(g.members[id]!, o); setPanel(g, id, o[b.panel]!, b.slot); }
  if (g.run!.picks) takeCurio(g, g.run!.picks.map((id, i) => ({ i, v: CURIO[id]!.rar === 3 ? 0.5 : CURIO[id]!.rar })).sort((a, b) => b.v - a.v)[0]!.i); if (g.run!.mates) takeMate(g, 0);
  for (const id of g.party) { const m = g.members[id]!; dressUp(g, m); for (const w of [...g.stock]) { if (gearPrice(g, w) > g.gold) continue; const now = (isWear(w) ? g.wears.filter((x) => m.wear.includes(x.id)) : g.weapons.filter((x) => m.arms.includes(x.id))).sort((x, y) => fitOf(m, y) - fitOf(m, x))[0]; if (fitOf(m, w) > (now ? fitOf(m, now) * 1.15 : 0)) { buyGear(g, w); dressUp(g, m); } } while (rankUp(g, m)); while (useOrb(g, m)); while (keysOf(m)) if (!openSlot(m, bestOpen(m, PERSON[id]!.apt))) break; }
  if (g.run!.shop) for (const it of ['salve', 'whet'] as const) while (g.bag[it] < 4 && price(g, it) * 2 < g.gold) buy(g, it);
}
export interface Trace { reach: number; end: 'dead' | 'far'; lv: number[]; might: number[]; party: number }
const crewed = (seed: number, from: number, perks: Mod[]) => { const home = newGame(HEROES[seed % 3]!.id); for (const id of ['garm', 'kohaku', 'tsubame']) if (!home.members[id] && Object.keys(home.members).length < 3) home.members[id] = { ...JSON.parse(JSON.stringify(newGame('noa').members.garm!)), id }; home.deep = Math.max(0, from - 1); bless(home, perks); return home; };
/** 1回の潜行。よい扉をえらび、far 層ぶん下りるか、倒れるまで */
export function delve(seed: number, from: number, far: number, perks: Mod[] = [], wise = true, old?: Game): { g: Game; t: Trace } {
  if (!old) setRandom(mulberry32(seed * 977 + from)); const home = old ?? crewed(seed, from, perks);
  const g = plunge(home, Object.keys(home.members).slice(0, 3), from, 0, seed * 31 + 7); takeKit(g, 0); const t: Trace = { reach: from - 1, end: 'far', lv: [], might: [], party: 0 };
  for (let i = 0; i < far; i++) { let r = run(g, g.trip!.tale, true); while (r === 'dead' && rise(g)) r = run(g, g.trip!.tale, true); if (r !== 'ok') { t.end = 'dead'; break; } t.might.push(Math.round((mightOf(g) / parOf(g.trip!.tale)) * 100) / 100); clearFloor(g); t.lv.push(g.dive!.lv); t.reach = g.dive!.floor; t.party = g.party.length; landing(g); if (i === far - 1 || !g.run!.ways!.length) break; const low = g.party.some((id) => g.members[id]!.lp < sheetOf(g.members[id]!).maxLp * 0.5); const w = g.run!.ways!; const want = (low ? ['rest', 'revive', 'calm'] : ['revive', 'ally', 'curio', 'smith', 'gift']).map((d) => w.findIndex((x) => x.door === d)).find((x) => x >= 0); void aheadOf(g, w[0]!); descend(g, wise && want !== undefined ? want : w.indexOf(pick(w))); }
  return { g, t };
}
/** 倒れては潜り直し、主を倒した地帯の先から始めて、底までたどり着く。潜った回数を返す */
export function campaign(seed: number, most = 60): { deep: number; runs: number; path: number[] } {
  setAim(0.35); setRandom(mulberry32(seed * 409)); let home = crewed(seed, 1, []); const path: number[] = [];
  for (let n = 1; n <= most; n++) { const r = delve(seed * 100 + n, gates(home.deep).pop()!, 100, [], true, home); home = emerge(r.g, r.t.end === 'far').g; home.reward = null; path.push(r.t.reach); if (home.deep >= 100) return { deep: 100, runs: n, path }; }
  return { deep: home.deep, runs: most, path };
}
export function measure(from: number, seeds: number[], far = 10, perks: Mod[] = [], aim = 0.35): string { setAim(aim); const out = seeds.map((s) => delve(s, from, far, perks).t); const won = out.filter((t) => t.end === 'far').length; return `${from}層から${far}層：踏破${won}/${seeds.length} 到達${out.map((t) => t.reach).join()} 人数${out.map((t) => t.party).join('')} Lv${out.map((t) => t.lv[t.lv.length - 1] ?? 0).join()} 地力${out.map((t) => t.might[t.might.length - 1] ?? 0).join()}`; }

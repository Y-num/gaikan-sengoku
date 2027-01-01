/** 迷宮の潜行。物語の隊と切りはなした、1回ごとに育て直す遊び */
import { afterEach, describe, expect, it } from 'vitest';
import type { DoorId, Game } from '../src/saga/types';
import { finish, mainTale, depart, newGame, revive, setPanel, settleOld } from '../src/saga/game';
import { CURIO, CURIOS, curioMods, dealCurios } from '../src/saga/curios';
import { DOORS, DOOR_IDS, paceOf, salvageRate } from '../src/saga/dive';
import { FLOORS, floorTale, isLord } from '../src/saga/depths';
import { aheadOf, clearFloor, descend, emerge, gates, plunge, rise, takeCurio, takeKit, takeMate } from '../src/saga/run';
import { dusk } from '../src/saga/dusk';
import { bestFit, sheetOf } from '../src/saga/grow';
import { MOD } from '../src/saga/gear';
import { mulberry32, setRandom } from '../src/saga/rng';

const copy = (g: Game) => revive(JSON.parse(JSON.stringify(g)))!;
const home = (deep = 0) => { const g = newGame('noa'); depart(g, mainTale(g)!); finish(g); g.reward = null; g.gold = 777; g.deep = deep; return g; };
const dip = (from = 1, seed = 5, h = home(from - 1)) => { setRandom(mulberry32(seed)); const g = plunge(h, Object.keys(h.members), from, 0, seed * 101); takeKit(g, 0); return g; };
const grow = (g: Game) => { while (g.reward) { const id = g.reward.queue[0]!; const o = g.reward.offers[id]!; const b = bestFit(g.members[id]!, o); setPanel(g, id, o[b.panel]!, b.slot); } };
const pass = (g: Game) => { const r = clearFloor(g); grow(g); return r; };
const settle = (g: Game) => { if (g.run!.picks) takeCurio(g, 0); if (g.run!.mates) takeMate(g, null); };
afterEach(() => setRandom(null));

describe('潜る', () => {
  it('素の状態から始まり、物語の隊はそのまましまわれる', () => { const h = home(); const was = JSON.stringify(h.members); const g = plunge(h, Object.keys(h.members), 1, 0, 9); expect(g.party[0]).toBe('noa'); expect(g.party.length).toBeLessThanOrEqual(3); expect(g.gold).toBeLessThan(200); expect(g.weapons.length).toBeLessThanOrEqual(12); expect(g.run!.kits).toHaveLength(3); for (const id of g.party) expect(g.members[id]!.boost).toHaveLength(0); expect(JSON.stringify((JSON.parse(g.run!.home) as Game).members)).toBe(was); });
  it('主を倒した地帯の、次から始められる', () => { expect(gates(0)).toEqual([1]); expect(gates(9)).toEqual([1]); expect(gates(10)).toEqual([1, 11]); expect(gates(100)).toHaveLength(10); });
  it('深くから始めると、そのぶん育っている', () => { const a = dip(1); const b = dip(51); expect(sheetOf(b.members.noa!).max).toBeGreaterThan(sheetOf(a.members.noa!).max * 1.5); expect(b.run!.curios.length).toBe(a.run!.curios.length + 5); expect(b.trip!.tale.floor).toBe(51); });
  it('種がちがえば、層も道も変わる。同じ種なら同じ', () => { const key = (s: number) => Array.from({ length: 30 }, (_, i) => { const t = floorTale(i + 1, 0, s, 1); return t.title + t.turns + (t.goal.foes ?? []).join(); }).join(); expect(key(1)).toBe(key(1)); expect(new Set([1, 2, 3, 4, 5].map(key)).size).toBe(5); });
});

describe('踊り場', () => {
  it('層を抜けると全員が育ち、次の道が並ぶ', () => { const g = dip(); const r = clearFloor(g); expect(r.grew).toBe(true); expect(g.trip).toBeNull(); expect(g.reward!.queue).toEqual(g.party); expect(descend(g, 0)).toBe(false); grow(g); settle(g); expect(g.run!.ways!).toHaveLength(3); const t = aheadOf(g, g.run!.ways![0]!); expect(descend(g, 0)).toBe(true); expect(g.trip!.tale).toMatchObject({ floor: 2, title: t.title, goal: t.goal }); });
  it('どの扉も、くぐれば次の層へ着く', () => { for (const door of DOOR_IDS as DoorId[]) { const g = dip(3); pass(g); settle(g); if (door === 'revive') { const id = g.party[1]!; g.party = g.party.filter((x) => x !== id); g.run!.lost.push(id); } expect(DOORS[door].when?.(g) ?? true, door).toBe(true); g.run!.ways = [{ door, k: 1 }]; expect(descend(g, 0), door).toBe(true); expect(g.trip!.tale.floor).toBe(4); expect(g.party.every((id) => g.members[id]!.lp > 0)).toBe(true); if (door === 'revive') expect(g.run!.lost).toEqual([]); copy(g); } });
  it('倒れた仲間は隊を離れ、HPもLPも次の層へ持ちこす', () => { const g = dip(); const [a, b] = g.party as [string, string]; g.members[b]!.lp = 0; g.members[a]!.lp = 3; const r = pass(g); expect(r.fell).toEqual([b]); expect(g.party).not.toContain(b); expect(g.run!.lost).toEqual([b]); expect(g.members[a]!.lp).toBeLessThan(sheetOf(g.members[a]!).maxLp); });
  it('5の付く層と主の層では、遺物を選べる', () => { for (const n of [5, 10]) { const g = dip(); g.trip!.tale = floorTale(n, 0, 3); pass(g); expect(g.run!.picks!.length).toBe(3); const k = g.run!.curios.length; expect(takeCurio(g, 1)).toBeTruthy(); expect(g.run!.curios).toHaveLength(k + 1); } });
  it('仲間の扉では、3人から1人を迎えられる', () => { const g = dip(); g.run!.owed = 'ally'; pass(g); if (g.run!.picks) takeCurio(g, 0); expect(g.run!.mates).toHaveLength(3); const n = g.party.length; for (const i of [2]) expect(takeMate(g, i)).toBeTruthy(); expect(g.party).toHaveLength(n + 1); const c = copy(g); expect(c.party).toEqual(g.party); });
  it('主の層には、相手のちがう道がある', () => { let many = 0; for (let s = 1; s <= 12; s++) { const g = dip(1, s); g.trip!.tale = floorTale(9, 0, g.run!.seed, 1); g.dive!.floor = 8; pass(g); settle(g); expect(isLord(g.dive!.floor + 1)).toBe(true); const w = g.run!.ways!; if (new Set(w.map((x) => aheadOf(g, x).goal.foes?.[0])).size > 1) many++; } expect(many).toBeGreaterThan(6); });
});

describe('遺物', () => {
  it('どれも本物の効き目を持ち、重ならずに配られる', () => { expect(CURIOS.length).toBeGreaterThanOrEqual(30); for (const c of CURIOS) { expect(c.desc.length).toBeGreaterThan(4); for (const m of curioMods({ party: ['a', 'b'], gold: 300, run: { curios: [c.id], spent: [], lost: [] }, dive: { n: 3, floor: 20 } } as never)) if (!m.id.startsWith('p:')) expect(MOD[m.id], c.id + m.id).toBeTruthy(); } const r = { know: 100, spent: [], curios: CURIOS.slice(0, 5).map((c) => c.id) }; const d = dealCurios(r as never, 3); expect(new Set(d).size).toBe(3); for (const id of d) expect(r.curios).not.toContain(id); });
  it('不死鳥の羽は、1度だけ立ち上がらせる', () => { const g = dip(); expect(rise(g)).toBe(false); g.run!.curios.push('feather'); g.members.noa!.lp = 0; expect(rise(g)).toBe(true); expect(g.members.noa!.lp).toBeGreaterThan(0); expect(g.trip!.at).toBe(0); expect(rise(g)).toBe(false); });
  it('持っている遺物だけが効く', () => { const g = dip(); g.run!.curios = []; expect(curioMods(g as never)).toEqual([]); });
});

describe('終わり', () => {
  it('帰れば分け前を全部、倒れれば半分。迷宮の力は残らない', () => { for (const up of [true, false]) { const g = dip(); pass(g); settle(g); g.gold = 9999; const c = { ...g.dive! }; const r = emerge(g, up); expect(r.gold).toBe(Math.round(c.gold * (up ? 1 : 0.5))); expect(r.g.gold).toBe(777 + r.gold); expect(r.g.run).toBeUndefined(); expect(r.g.dive).toBeUndefined(); expect(r.g.deep).toBe(1); expect(!!r.g.reward).toBe(up); for (const m of Object.values(r.g.members)) expect(m.hp).toBe(sheetOf(m).max); expect(copy(r.g).members.noa).toBeTruthy(); } expect(salvageRate(dip())).toBe(0.5); expect(paceOf(3)).toBeGreaterThan(paceOf(1)); });
  it('1層も抜けずに倒れても、物語の隊はもどる', () => { const r = emerge(dip(), false); expect(r.n).toBe(0); expect(r.g.gold).toBe(777); expect(r.g.chapter).toBe(1); });
  it('主の宝は、倒れても持ち帰れる。2度目はない', () => { const g = dip(1); g.trip!.tale = floorTale(10, 0, 3); const r = pass(g); expect(r.prize).toBeTruthy(); const h = emerge(g, false).g; expect(h.bag.orb).toBe(home().bag.orb + 1); const again = dip(1, 6, h); again.trip!.tale = floorTale(10, 0, 3); expect(pass(again).prize).toBeNull(); });
  it('期限がすぎると闇がせまり、HPとLPが減る', () => { const g = dip(); const m = g.members.noa!; expect(dusk(g)).toBeNull(); g.trip!.turn = g.trip!.tale.turns + 4; const was = [m.hp, m.lp]; expect(dusk(g)).toBeTruthy(); expect(m.hp).toBeLessThan(was[0]!); expect(m.lp).toBe(was[1]! - 1); });
});

describe('保存', () => {
  it('支度・層の中・踊り場のどこで読みなおしても、同じ潜行が続く', () => { const h = home(); const a = plunge(h, Object.keys(h.members), 1, 0, 9); expect(copy(a).run).toEqual(a.run); takeKit(a, 1); expect(copy(a).run).toEqual(a.run); expect(copy(a).trip!.tale.floor).toBe(1); clearFloor(a); expect(copy(a).run).toEqual(a.run); grow(a); expect(copy(a).dive).toEqual(a.dive); settle(a); expect(descend(copy(a), 0)).toBe(true); });
  it('潜行が壊れていれば、物語の隊にもどる', () => { const g = dip(); const x = JSON.parse(JSON.stringify(g)); x.dive = 5; const r = revive(x)!; expect(r.run).toBeUndefined(); expect(r.gold).toBe(777); const y = JSON.parse(JSON.stringify(g)); y.run.home = '{'; expect(revive(y)).toBeNull(); });
  it('知らない遺物や扉は、読むときに外す', () => { const g = dip(); pass(g); const x = JSON.parse(JSON.stringify(g)); x.run.curios.push('nope', 3); x.run.ways.push({ door: 'nope', k: 0 }); const r = copy(x); expect(r.run!.curios).toEqual(g.run!.curios); expect(r.run!.ways).toEqual(g.run!.ways); for (const id of r.run!.curios) expect(CURIO[id]).toBeTruthy(); });
  it('前の版の連続踏破は、分け前を全部もらって街へ帰る', () => { const g = home(7); g.dive = { n: 3, floor: 7, trial: 0, gold: 300, fame: 12, xp: 0, lv: 2, prizes: [] }; expect(settleOld(g)).toBe(12); expect(g.gold).toBe(1077); expect(g.dive).toBeUndefined(); expect(settleOld(g)).toBe(0); });
  it('底の層を抜けると、もう道はない', () => { const g = dip(91); g.trip!.tale = floorTale(FLOORS, 0, 3); pass(g); settle(g); expect(g.run!.ways).toEqual([]); expect(descend(g, 0)).toBe(false); expect(copy(g).dive!.floor).toBe(FLOORS); });
});

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Cell, Game, WayId } from '../src/saga/types';
import { arm, buyGear, depart, finish, forge, mainTale, newGame, putOn, reforge, reroll, rerollCost, retreat, revive } from '../src/saga/game';
import { HEROES } from '../src/saga/tales';
import { floorTale } from '../src/saga/depths';
import { mulberry32, setRandom } from '../src/saga/rng';
import { sheetOf } from '../src/saga/grow';
import { makeTrip } from '../src/saga/board';
import { MOD, RAR_MAX, craft, find, isWear, modText, own } from '../src/saga/gear';
import { needXp, openDraft, redeal, ripe, takeCard } from '../src/saga/gifts';
import { PROOFS, PROOF_MAX, canTake, carve, isProof, offerProofs } from '../src/saga/proofs';
import * as R from '../src/saga/ways';
import * as T from '../src/saga/trip';
import * as F from '../src/saga/fight';

beforeEach(() => setRandom(mulberry32(11))); afterEach(() => setRandom(Math.random));
const dist = (cells: Cell[], from: number, wet: boolean) => { const seen = new Set([from]); const q = [from]; while (q.length) { const c = cells[q.shift()!]!; for (const n of cells) { const near = (Math.abs(c.q - n.q) + Math.abs(c.r - n.r) + Math.abs(c.q + c.r - n.q - n.r)) / 2 === 1; if (near && !seen.has(n.id) && (wet || n.block?.type !== 'water')) { seen.add(n.id); q.push(n.id); } } } return seen; };
/** 川のとなりに立った旅。skills だけをもつ隊にする */
function atRiver(skills: Partial<Record<string, number>> = {}, log = 9, rope = 9): { g: Game; c: Cell } {
  for (let seed = 1; seed < 200; seed++) { setRandom(mulberry32(seed)); const g = newGame(HEROES[seed % 3]!.id); depart(g, floorTale(10)); const t = g.trip!; const c = t.cells.find((x) => x.block?.type === 'water'); if (!c) continue; const side = dist(t.cells, 0, false); const by = t.cells.find((x) => !x.block && side.has(x.id) && (Math.abs(c.q - x.q) + Math.abs(c.r - x.r) + Math.abs(c.q + c.r - x.q - x.r)) / 2 === 1); if (!by) continue;
    for (const id of g.party) { const m = g.members[id]!; m.board = m.board.map(() => null); m.gear = []; m.gifts = []; m.boost = []; } g.members[g.party[0]!]!.gear = Object.entries(skills).map(([k, n]) => ({ id: `k:${k}`, n: n! })); t.at = by.id; c.seen = true; g.bag.log = log; g.bag.rope = rope; return { g, c }; } throw new Error('川がない');
}
describe('川', () => {
  it('技能がなければ、素材があってもどの手も使えない', () => { const { g, c } = atRiver(); expect(R.openWays(g)).toEqual([]); for (const id of R.WAY_IDS) { const had = { ...g.bag }; const x = R.cross(g, c, id, 'great', { kind: 'build', diff: 1, who: g.party[0]!, eyes: [], rate: 100, title: '' } as unknown as T.Check); expect(x.over).toBe(false); expect(c.block!.open).toBe(false); expect(g.bag).toEqual(had); } });
  it('手ごとに、決まった技能だけで開く', () => { const table: [WayId, Record<string, number>, Record<string, number>][] = [['bridge', { build: 1 }, { swim: 3 }], ['boat', { swim: 1 }, { build: 1 }], ['rope', { climb: 1 }, { build: 3 }], ['swim', { swim: 2 }, { swim: 1 }], ['ice', { water: 2 }, { water: 1 }], ['vine', { wood: 1 }, { water: 3 }]]; for (const [id, yes, no] of table) { expect(R.lock(atRiver(yes).g, id), id).toBeNull(); expect(R.lock(atRiver(no).g, id), id).not.toBeNull(); } });
  it('橋と舟は木材、縄渡しは縄を使う', () => { expect(R.lock(atRiver({ build: 2 }, 1).g, 'bridge')).toContain('木材'); expect(R.lock(atRiver({ climb: 1 }, 9, 0).g, 'rope')).toContain('ロープ'); const { g, c } = atRiver({ build: 2 }); const ck = R.wayCheck(g, c, 'boat')!; const x = R.cross(g, c, 'boat', 'good', ck); expect(x.over).toBe(true); expect(g.bag.log).toBe(6); expect(c.block!.by).toBe('boat'); expect(R.boatReady(g)).toBe(true); });
  it('隊を分けると、先に渡った者だけが戦う', () => { const { g, c } = atRiver({ climb: 2 }); const team = [g.party[0]!]; expect(g.party.length).toBeGreaterThan(1); expect(R.lock(g, 'rope', [...g.party])).not.toBeNull(); expect(R.lock(g, 'rope', [g.party[1]!])).not.toBeNull(); R.cross(g, c, 'rope', 'good', R.wayCheck(g, c, 'rope', team)!, team); T.step(g, c.id); T.ambush(g.trip!, team); const k = T.meeting(g.trip!)!; const b = F.startBattle(g, k); expect(F.side(b, 'ally').map((f) => f.ref)).toEqual(team); T.drop(g.trip!, k.id); expect(g.trip!.split).toBeNull(); expect(T.alive(g).length).toBe(g.party.length); });
  it('中州には川からしか入れず、目的地へは川を渡らずに着ける', () => { let isles = 0; for (let s = 1; s <= 150; s++) { setRandom(mulberry32(s)); const t = makeTrip(floorTale(1 + (s * 7) % 100)); const dry = dist(t.cells, 0, false); for (const c of t.cells) if (c.isle) { isles++; expect(dry.has(c.id)).toBe(false); expect(dist(t.cells, 0, true).has(c.id)).toBe(true); expect(c.chest).toBeTruthy(); } for (const c of t.cells) if (c.kind === 'goal') expect(dry.has(c.id)).toBe(true); } expect(isles).toBeGreaterThan(40); });
  it('書いた言葉から渡り方を読む', () => { for (const [x, id] of [['丸太で橋をかける', 'bridge'], ['いかだを作って渡る', 'boat'], ['二手に分かれてロープでつなぐ', 'rope'], ['泳いで渡る', 'swim'], ['川を凍らせる', 'ice'], ['川を渡る', 'any'], ['歌を歌う', null], ['草を編んで縄を作る', null]] as const) expect(R.wayOf(x), x).toBe(id); });
});
describe('装備', () => {
  it('同じ品でも、出来と効果がばらつく', () => { const seen = new Set(Array.from({ length: 200 }, () => { const w = craft('longsword', 4); return `${w.rar}${w.q.toFixed(2)}${w.mods.map(modText).join()}`; })); expect(seen.size).toBeGreaterThan(120); });
  it('希少度が高いほど効果が多く、知らない効果は出ない', () => { for (let i = 0; i < 600; i++) { const w = find(1 + (i % 8), 1 + (i % 9)); expect(w.rar).toBeLessThanOrEqual(RAR_MAX); expect(new Set(w.mods.map((m) => m.id)).size).toBe(w.mods.length); for (const m of w.mods) { expect(MOD[m.id], m.id).toBeTruthy(); expect(modText(m)).not.toMatch(/NaN|undefined/); } } const n = (rar: number) => craft('longsword', 5, { rar }).mods.length; expect(n(0)).toBeLessThan(n(2)); expect(n(2)).toBeLessThan(n(4)); });
  it('身につけると効果が乗り、はずすと戻る', () => { const g = newGame('noa'); const m = g.members.noa!; putOn(g, m, 0, null); putOn(g, m, 1, null); const was = sheetOf(m).max; const w = own(g, { ...find(5, 5, { only: 'x' }), mods: [{ id: 'hp', n: 50 }] }); const slot = g.wears.includes(w) ? (isWear(w) ? ([0, 1] as const).find((i) => { putOn(g, m, i, w.id); return revive(JSON.parse(JSON.stringify(g)))!.members.noa!.wear[i] === w.id; })! : 0) : 0; expect(sheetOf(m).max).toBeGreaterThanOrEqual(was + 40); putOn(g, m, 0, null); putOn(g, m, 1, null); expect(sheetOf(m).max).toBe(was); expect(slot).toBeGreaterThanOrEqual(0); });
  it('買って、鍛えて、打ち直して、別の者へ渡す', () => { const g = newGame('noa'); g.gold = 1e6; const w = buyGear(g, g.stock.find((x) => !isWear(x))!)!; expect(g.weapons).toContain(w); expect(w).toMatchObject({ shop: true, mods: [], rar: 0, q: 1 }); w.used = 999; g.bag.iron = 9; expect(forge(g, w.id, 'iron')).toBe(true); expect(w.plus).toBe(1); expect(reforge(g, w.id)).toBe(true); expect([w.plus, w.steps]).toEqual([0, undefined]); const [a, b] = g.party.map((id) => g.members[id]!); if (b) { arm(g, a!, 0, w.id); expect(a!.arms).toContain(w.id); } });
});
describe('天賦', () => {
  it('経験がたまると3枚が出て、旅が終わると消える', () => {
    const g = newGame('noa'); depart(g, mainTale(g)!); const t = g.trip!; expect(ripe(t)).toBe(false); t.xp = needXp(t); expect(ripe(t)).toBe(true); openDraft(g); expect(t.draft!.cards.length).toBe(3); expect(revive(JSON.parse(JSON.stringify(g)))).toEqual(g); expect(redeal(g)).toBe(true); expect(redeal(g)).toBe(false); takeCard(g, 0); expect(t.draft).toBeNull(); expect(g.party.some((id) => g.members[id]!.boost.length === 1)).toBe(true);
    finish(g); expect(Object.values(g.members).every((m) => m.boost.length === 0)).toBe(true); expect(Object.values(g.members).every((m) => !m.gifts.length)).toBe(true); expect(g.reward!.keep.every(isProof)).toBe(true);
  });
  it('逃げ帰ると何も残らない', () => { const g = newGame('noa'); depart(g, mainTale(g)!); g.trip!.xp = 99; openDraft(g); takeCard(g, 0); retreat(g); expect(Object.values(g.members).every((m) => !m.boost.length && !m.gifts.length)).toBe(true); expect(g.reward).toBeNull(); });
  it('札の引き直しは、1回目だけ無料', () => { const g = newGame('noa'); depart(g, mainTale(g)!); finish(g); g.gold = 50; const id = g.reward!.queue[0]!; expect(rerollCost(g)).toBe(0); expect(reroll(g, id)).toBe(true); expect(g.reward!.offers[id]!.length).toBe(4); expect(rerollCost(g)).toBe(40); expect(reroll(g, id)).toBe(true); expect(g.gold).toBe(10); expect(reroll(g, id)).toBe(false); });
});
describe('前の版のセーブ', () => {
  it('装備・店・旅の新しい項目を補って読みこむ', () => { const g = newGame('noa'); depart(g, mainTale(g)!); const x = JSON.parse(JSON.stringify(g)); delete x.wears; x.stock = ['longsword']; x.bag = { salve: 3, elixir: 0, whet: 0, smoke: 0 }; x.weapons = x.weapons.map((w: { id: number; def: string }) => ({ id: w.id, def: w.def, dur: 9, plus: 1 })); for (const m of Object.values(x.members) as Record<string, unknown>[]) for (const k of ['wear', 'gear', 'gifts', 'boost']) delete m[k]; for (const k of ['xp', 'lv', 'draft', 'split']) delete x.trip[k]; x.trip.cells[1].kind = 'chest'; x.trip.cells[1].chest = { diff: 1, locked: false, trap: null, read: false, open: false, loot: { t: 'weapon', def: 'longsword' } }; const r = revive(x)!; expect(r).toBeTruthy(); expect(r.weapons[0]!.top).toBeGreaterThan(0); expect(r.stock.length).toBeGreaterThan(3); expect(r.bag.salve).toBe(3); expect(Number.isFinite(r.bag.log)).toBe(true); expect(r.trip!.lv).toBe(0); expect(r.members.noa!.wear).toEqual([null, null]); expect((r.trip!.cells[1]!.chest!.loot as { it: { def: string } }).it.def).toBe('longsword'); });
});

describe('旅の証', () => {
  const none = { n: () => 0, wins: 2, lv: 0, early: false, hale: false, wide: false };
  it('戦いの傷を増やす力は入っていない', () => { const ng = ['dmg', 'crit', 'drain', 'twin', 'rage', 'grit', 'link', 'lp', 'first', 'end', 'spell', 'hpp', 'ward', 'dodge', 'aim']; for (const x of PROOFS) for (const m of x.mods) expect(ng, x.name).not.toContain(m.id); expect(new Set(PROOFS.map((x) => x.id)).size).toBe(PROOFS.length); });
  it('旅でしたことが候補になる', () => { const g = newGame('noa'); expect(offerProofs(g, none)).toHaveLength(3); expect(offerProofs(g, none).some((x) => x.id === 'pf:ford')).toBe(false); expect(offerProofs(g, { ...none, n: (k) => (k === 'cross' ? 1 : 0) })[0]!.id).toBe('pf:ford'); });
  it('同じ証は重ねて刻めず、いっぱいなら選んだものと入れかわる', () => {
    const g = newGame('noa'); const all = PROOFS.slice(0, PROOF_MAX + 1).map((x) => ({ id: x.id, name: x.name, rar: 0, mods: x.mods })); const put = (k: number, off = 0) => { g.reward = { queue: [], offers: {}, re: 0, rank: 1, keep: [all[k]!] }; return carve(g, 0, 'noa', off); };
    for (let k = 0; k < PROOF_MAX; k++) { expect(put(k)).toBe(true); expect(g.reward).toBeNull(); } expect(put(0)).toBe(false); expect(canTake(g, 'noa', all[0]!.id)).toBe(false); expect(put(PROOF_MAX, 1)).toBe(true); expect(g.members.noa!.gifts.map((x) => x.id)).toEqual([all[0]!.id, all[3]!.id, all[2]!.id]);
  });
  it('前の版のセーブは、刻む途中でも開け、刻んであった力は残る', () => { const g = newGame('noa'); const gift = { id: 'arm', name: '剛腕', rar: 0, mods: [{ id: 'str', n: 4 }] }; g.members.noa!.gifts = [gift]; const old = JSON.parse(JSON.stringify(g)); old.reward = { queue: [], offers: {}, re: 0, rank: 1, keep: [{ who: 'noa', gift }], keepN: 2 }; const r = revive(old)!; expect(r.reward).toBeNull(); expect(r.members.noa!.gifts).toEqual([gift]); });
});

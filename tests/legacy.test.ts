/** 戦いの読み合い、型、連続踏破、主人公をまたいで残る記録 */
import { afterEach, describe, expect, it } from 'vitest';
import type { Battle, BattleEvent, Game, Link } from '../src/saga/types';
import { bless, conquer, depart, echoOf, finish, mainTale, newGame, retreat, revive, surface, taleStars, takeThanks } from '../src/saga/game';
import { floorTale } from '../src/saga/depths';
import { DOOR_IDS, descend, paceOf, salvageRate } from '../src/saga/dive';
import * as F from '../src/saga/fight';
import { ARTS } from '../src/saga/arts';
import { ELITES } from '../src/saga/elites';
import { FOES } from '../src/saga/foes';
import { HEROES } from '../src/saga/tales';
import { KATA, foresee, kataOf, type Step } from '../src/saga/kata';
import { MOD } from '../src/saga/gear';
import { HONORS, RELIC, STELES, backfill, blank, carveStele, count, earn, keepRelic, perksOf, readMeta, relicMods, settleHonors, toggleRelic } from '../src/saga/meta';
import { sheetOf } from '../src/saga/grow';
import { mulberry32, setRandom } from '../src/saga/rng';

afterEach(() => setRandom(null));
const copy = (g: Game) => revive(JSON.parse(JSON.stringify(g)))!;
const down = (n: number, seed = 5) => { setRandom(mulberry32(seed)); const g = newGame('noa'); g.deep = Math.max(0, n - 1); depart(g, floorTale(n)); return g; };
const fight = (g: Game, elite?: string, boss = false) => { const t = g.trip!; const k = t.tokens.find((x) => x.boss === boss) ?? t.tokens[0]!; if (elite) k.elite = elite; t.meet = k.id; return F.startBattle(g, k); };
const links = (b: Battle, n: number, foe: string): Link[] => Array.from({ length: n }, (_, i) => ({ plan: { who: F.side(b, 'ally')[i % F.side(b, 'ally').length]!.uid, art: 'punch', weapon: null, target: foe }, lv: 3 })) as Link[];

describe('敵のねらい', () => {
  it('敵は、見せたとおりの手を出す', () => {
    const g = down(9); const b = fight(g); for (let i = 0; i < 6 && !b.result; i++) { const f = F.side(b, 'foe')[0]!; const say = F.intents(f)[0]!; expect(say.name).toBeTruthy(); const ev = F.foeAct(g, b, f.uid, F.side(b, 'ally').map((a) => a.uid), 0); const act = ev.find((e): e is Extract<BattleEvent, { t: 'act' }> => e.t === 'act'); if (act) expect(act.name.endsWith(say.name)).toBe(true); if (!b.result) F.endRound(g, b, []); }
  });
  it('連携の3つ目から先を当てると、溜めた大技がくずれる', () => {
    const g = down(10); const b = fight(g, undefined, true); const f = F.side(b, 'foe')[0]!; f.hp = f.max = 99999; f.lp = f.maxLp = 99; const art = Object.values(ARTS).find((a) => !a.aid && !a.all && a.cost < 8)!.id; f.next = [{ i: 0, big: true }]; const mk = (n: number) => links(b, n, f.uid).map((l) => ({ ...l, plan: { ...l.plan, art } }));
    F.unleash(g, b, mk(2)); expect(F.charging(f)).toBe(true); const ev = F.unleash(g, b, mk(3)); expect(ev.some((e) => e.t === 'crack')).toBe(true); expect(F.charging(f)).toBe(false); expect(b.cracks).toBe(1); expect(f.ail.soft).toBeGreaterThan(0); expect(F.foeAct(g, b, f.uid, [], 0)).toEqual([]);
  });
  it('主はLPが半分を切ると、1度だけ本気になる', () => { const g = down(10); const b = fight(g, undefined, true); const f = F.side(b, 'foe')[0]!; f.lp = 1; const a = F.endRound(g, b, []); expect(a.some((e) => e.t === 'say')).toBe(true); expect(f.wild).toBe(true); expect(F.endRound(g, b, []).some((e) => e.t === 'say')).toBe(false); });
  it('名うての敵は強く、必ず品を落とす', () => { for (const id of Object.keys(ELITES)) { const g = down(12); const b = fight(g, id); const lead = F.side(b, 'foe')[0]!; expect(lead.name.startsWith(ELITES[id]!.name)).toBe(true); expect(FOES[lead.ref]).toBeTruthy(); for (const f of F.side(b, 'foe')) f.out = true; expect(F.spoils(g, b).gear).toBeTruthy(); } });
});

describe('型', () => {
  it('型は、どれも決められる', () => {
    const s = (who: string, kind: string, lv = 3): Step => ({ who, kind: kind as never, lv }); const ex: Record<string, ReturnType<typeof s>[]> = { trio: [s('a', 'sword'), s('b', 'spear'), s('c', 'bow')], one: [s('a', 'sword'), s('b', 'sword'), s('a', 'sword')], spellblade: [s('a', 'sword'), s('b', 'fire'), s('a', 'sword')], born: [s('a', 'wood'), s('b', 'fire')], weak: [s('a', 'sword'), s('b', 'bow'), s('a', 'fire')], echo: [s('a', 'sword'), s('b', 'bow'), s('a', 'sword'), s('b', 'bow')], crowd: [s('a', 'sword'), s('b', 'bow'), s('c', 'fist'), s('d', 'heavy')], five: Array.from({ length: 5 }, (_, i) => s('abcab'[i]!, 'sword')), rise: [s('a', 'sword', 1), s('b', 'bow', 2), s('a', 'bow', 4)], fall: [s('a', 'sword', 5), s('b', 'bow', 3), s('a', 'bow', 1)], even: [s('a', 'sword'), s('b', 'bow'), s('a', 'fist')], glory: [s('a', 'sword', 4), s('b', 'bow', 5), s('a', 'fist', 4)], finale: [s('a', 'sword'), s('b', 'bow'), { ...s('a', 'fire'), ult: true }], ground: [s('a', 'sword'), { ...s('b', 'heavy'), prop: true }, s('a', 'fire')], prism: [s('a', 'water'), s('b', 'fire'), s('a', 'metal')], hammer: [s('a', 'bow'), s('b', 'sword'), s('a', 'heavy')], volley: [s('a', 'bow'), s('b', 'fire'), s('a', 'water')], ring: [s('a', 'sword'), s('b', 'bow'), s('a', 'sword')] };
    for (const k of KATA) { expect(kataOf(ex[k.id]!, new Set(['fire'])).map((x) => x.id), k.name).toContain(k.id); if (!k.eye) expect(foresee(ex[k.id]!, new Set(['fire'])).map((x) => x.id)).toContain(k.id); } expect(kataOf([s('a', 'sword')], new Set())).toEqual([]);
  });
});

describe('連続踏破', () => {
  const clear = (g: Game) => { g.trip!.xp = 3; g.trip!.lv = 2; conquer(g); };
  it('続けるほど分け前が増え、天賦を残したまま下りられる', () => {
    const g = down(1); const m = g.members.noa!; m.boost.push({ id: 'x', name: '試し', rar: 0, mods: [{ id: 'dmg', n: 5 }] }); const gold = g.gold; clear(g); expect(g.deep).toBe(1); expect(g.gold).toBe(gold); expect(g.dive!.doors).toHaveLength(3); const one = g.dive!.gold; expect(copy(g).dive).toEqual(g.dive);
    g.dive!.doors = ['calm', 'rest', 'smith']; expect(descend(g, 'calm')).toBe(true); expect(g.trip!.tale.floor).toBe(2); expect(m.boost).toHaveLength(1); clear(g); expect(g.dive!.n).toBe(2); expect(g.dive!.gold).toBeGreaterThan(one * 2); expect(paceOf(2)).toBeGreaterThan(paceOf(1)); const have = g.dive!.gold; const r = surface(g); expect(r).toMatchObject({ n: 2, gold: have }); expect(g.gold).toBe(gold + have); expect(g.dive).toBeUndefined(); expect(g.reward!.thanks).toHaveLength(3); expect(copy(g).reward).toEqual(g.reward);
  });
  it('どの扉も、くぐれば次の層へ着く', () => { for (const d of DOOR_IDS) { const g = down(3); clear(g); g.dive!.doors = [d]; expect(descend(g, d), d).toBe(true); expect(g.trip!.tale.floor).toBe(4); expect(g.trip!.cells.length).toBeGreaterThan(6); } const g = down(3); clear(g); expect(descend(g, DOOR_IDS.find((d) => !g.dive!.doors!.includes(d))!)).toBe(false); });
  it('途中で倒れると、分け前の一部だけを持ち帰る', () => { const g = down(4); clear(g); const c = { ...g.dive! }; g.dive!.doors = ['calm']; descend(g, 'calm'); const gold = g.gold; expect(salvageRate(g)).toBe(0.5); expect(retreat(g)).toEqual({ gold: Math.round(c.gold / 2), fame: Math.floor(c.fame / 2) }); expect(g.gold).toBe(gold + Math.round(c.gold / 2)); expect(g.dive).toBeUndefined(); expect(g.trip).toBeNull(); expect(g.reward).toBeNull(); });
  it('試練の段で、敵も名声も増える', () => { expect(floorTale(20, 3).power!).toBeGreaterThan(floorTale(20).power!); const a = down(20); clear(a); const g = down(20); g.trip!.tale = floorTale(20, 3); clear(g); expect(g.dive!.fame).toBeGreaterThan(a.dive!.fame); });
});

describe('物語の報酬', () => {
  it('星は、期限と、倒れた者で決まる', () => { const g = newGame('noa'); depart(g, mainTale(g)!); expect(taleStars(g)).toEqual({ done: true, early: true, whole: true }); g.trip!.turn = g.trip!.tale.turns; g.members[g.party[1]!]!.lp = 0; expect(taleStars(g)).toEqual({ done: true, early: false, whole: false }); });
  it('お礼は3つから1つ。受け取ると消える', () => { for (const i of [0, 1, 2]) { const g = newGame('noa'); depart(g, mainTale(g)!); finish(g); const n = g.weapons.length + g.wears.length + g.books.length; const gold = g.gold; expect(g.reward!.thanks).toHaveLength(3); takeThanks(g, i); expect(g.reward!.thanks).toBeUndefined(); expect(g.weapons.length + g.wears.length + g.books.length === n + 1 || g.gold > gold).toBe(true); } });
  it('語り直しでは、話は進まず仲間も増えない', () => { const g = newGame('noa'); depart(g, mainTale(g)!); finish(g); g.reward = null; const crew = Object.keys(g.members).length; const t = echoOf(g, 0); expect(t.power!).toBeGreaterThan(1); depart(g, t); finish(g); expect(g.chapter).toBe(1); expect(Object.keys(g.members)).toHaveLength(crew); expect(g.done).toHaveLength(1); });
});

describe('残る記録', () => {
  it('形見は全15話ぶんあり、効果はどれも本物', () => { for (const h of HEROES) for (const t of h.tales) { expect(RELIC[t.id], t.id).toBeTruthy(); for (const n of [1, 2, 3]) for (const x of relicMods(t.id, n)) { expect(MOD[x.id], x.id).toBeTruthy(); expect(x.n).toBeGreaterThan(0); } } for (const s of STELES) if (!s.mod.startsWith('p:')) expect(MOD[s.mod], s.mod).toBeTruthy(); });
  it('実績は1度だけ名声になる', () => { const m = blank(); count(m, 'wins', 60); const a = settleHonors(m); expect(a).toHaveLength(2); expect(m.fame).toBe(9); expect(settleHonors(m)).toEqual([]); for (const x of HONORS) { expect(x.fame).toHaveLength(x.steps.length); expect([...x.steps].sort((p, q) => p - q)).toEqual(x.steps); } });
  it('碑と形見の力は、新しく始めた隊にも効く', () => { const m = blank(); earn(m, 200); expect(carveStele(m, 'life')).toBe(true); expect(m.fame).toBe(195); expect(keepRelic(m, 'n1', 2)).toMatchObject({ fresh: true, up: 2 }); expect(keepRelic(m, 'n1', 1)!.up).toBe(0); expect(m.carry).toEqual(['n1']); const g = newGame('melchi'); const was = sheetOf(g.members.melchi!).max; bless(g, perksOf(m)); const s = sheetOf(g.members.melchi!); expect(s.max).toBeGreaterThan(was); expect(s.mod.first).toBeGreaterThan(0); expect(g.members.melchi!.hp).toBe(s.max); bless(g, []); expect(sheetOf(g.members.melchi!).max).toBe(was); expect(copy(g).perks).toBeUndefined(); });
  it('棚がいっぱいなら持ちかえる。棚を増やせば2つ持てる', () => { const m = blank(); keepRelic(m, 'n1', 1); keepRelic(m, 'n2', 1); expect(m.carry).toEqual(['n1']); toggleRelic(m, 'n2'); expect(m.carry).toEqual(['n2']); m.stele.shelf = 1; expect(toggleRelic(m, 'n1')).toBe(true); expect(m.carry).toEqual(['n2', 'n1']); expect(toggleRelic(m, 'n5')).toBe(false); });
  it('名声が足りなければ刻めず、上限で止まる', () => { const m = blank(); expect(carveStele(m, 'edge')).toBe(false); earn(m, 999); for (let i = 0; i < 9; i++) carveStele(m, 'edge'); expect(m.stele.edge).toBe(5); });
  it('壊れた記録でも読みこめる', () => { expect(readMeta(null)).toEqual(blank()); expect(readMeta({ fame: -5, foes: { nope: 3 }, relics: { n1: 99, zz: 1 }, carry: ['n1', 'n1', 'zz'], kata: ['trio', 'x'], stele: { edge: 99 }, trial: 50 })).toMatchObject({ fame: 0, foes: {}, relics: { n1: 3 }, carry: ['n1'], kata: ['trio'], stele: { edge: 5 }, trial: 10 }); const m = blank(); earn(m, 40); keepRelic(m, 'm3', 2); expect(readMeta(JSON.parse(JSON.stringify(m)))).toEqual(m); });
  it('前の版のセーブの歩みを写す', () => { const g = newGame('noa'); g.deep = 34; g.chapter = 3; g.record.wins = 55; const m = blank(); backfill(m, g, []); expect(Object.keys(m.relics)).toEqual(['n1', 'n2', 'n3']); expect(settleHonors(m).length).toBeGreaterThan(4); });
});

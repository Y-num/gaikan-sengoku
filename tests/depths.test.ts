import { hurtOf } from '../src/saga/edge';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Game } from '../src/saga/types';
import { depart, dismiss, enlist, finish, newGame, restyle, revive } from '../src/saga/game';
import { FLOORS, floorTale, powerAt } from '../src/saga/depths';
import { CELL, HARSH, KIND } from '../src/saga/cells';
import { PLACES } from '../src/saga/places';
import { FOES } from '../src/saga/foes';
import { HAPPENINGS, SEQUELS } from '../src/saga/happenings';
import { steps, neighbors } from '../src/saga/board';
import { mulberry32, setRandom } from '../src/saga/rng';
import { MADE_MAX, ORIGINS, madeCost, personOf, randomMade, readMade } from '../src/saga/make';
import { PERSON, nameOf } from '../src/saga/people';
import { sheetOf } from '../src/saga/grow';
import { DEEDS, ideas, sceneOf } from '../src/gm/deeds';
import { ruleLocal, tidy } from '../src/gm/gm';
import * as T from '../src/saga/trip';

beforeEach(() => setRandom(mulberry32(11))); afterEach(() => setRandom(null));
const down = (n: number, seed = 1): Game => { setRandom(mulberry32(seed * 131 + n)); const g = newGame('noa'); depart(g, floorTale(n)); return g; };

describe('百層の迷宮', () => {
  it('100層すべてに、題と土地と、実在する敵がある。同じ層はいつも同じ', () => {
    const names = new Set<string>(); for (let n = 1; n <= FLOORS; n++) { const t = floorTale(n); names.add(t.title); expect(PLACES[t.place]).toBeTruthy(); for (const f of t.goal.foes ?? []) expect(FOES[f]).toBeTruthy(); expect(floorTale(n)).toEqual(t); if (n % 10 === 0) expect(t.goal.kind).toBe('boss'); } expect(names.size).toBe(FLOORS);
  });
  it('どの層も、期限内で奥まで着ける', () => {
    for (let n = 1; n <= FLOORS; n++) for (let s = 1; s <= 6; s++) { const t = down(n, s).trip!; const goal = t.cells.find((c) => c.kind === 'goal')!; const d = steps(t.cells, 0).get(goal.id); expect(d).toBeDefined(); expect(d!).toBeLessThan(t.tale.turns * 0.7); if (t.tale.goal.kind === 'gather') expect(t.cells.filter((c) => c.chest?.loot.t === 'quest').length).toBeGreaterThanOrEqual(t.tale.goal.need!); }
  });
  it('深いほど敵が強く、札の難度も上がり、危ない札が増える', () => {
    for (let n = 2; n <= FLOORS; n++) expect(powerAt(n)).toBeGreaterThan(powerAt(n - 1));
    const mean = (from: number) => { let lv = 0; let bad = 0; let k = 0; for (let n = from; n < from + 10; n++) for (let s = 1; s <= 6; s++) for (const c of down(n, s).trip!.cells) { lv += c.lv; bad += Number(HARSH.includes(c.kind)); k++; } return [lv / k, bad / k]; };
    const a = mean(1); const b = mean(41); const c = mean(91); expect(a[0]!).toBeLessThan(b[0]!); expect(b[0]!).toBeLessThan(c[0]!); expect(a[1]!).toBeLessThan(b[1]!); expect(b[1]!).toBeLessThan(c[1]!);
  });
  it('札の種類は、どれもどこかの層に出る', () => { const seen = new Set<string>(); for (let n = 1; n <= FLOORS; n++) for (let s = 1; s <= 3; s++) for (const c of down(n, s).trip!.cells) seen.add(c.kind); for (const k of [...KIND, ...HARSH]) expect(seen, CELL[k].name).toContain(k); });
  it('終えると次の層がひらき、10層ごとに武器が手に入る', () => { const g = down(10); g.deep = 9; const n = g.weapons.length; const r = finish(g); expect(g.deep).toBe(10); expect(r.prize).toBeTruthy(); expect(g.weapons).toHaveLength(n + 1); depart(g, floorTale(10)); expect(finish(g).prize).toBeNull(); });
});

describe('続く効き目と札', () => {
  const at = (g: Game, kind: keyof typeof CELL) => { const t = g.trip!; const n = neighbors(t.cells, T.here(t)).find((c) => T.canStep(t, c.id))!; T.morph(t, n, kind); n.lv = 3; t.tokens = t.tokens.filter((k) => k.boss); return n; };
  it('燃える床は全員を傷つけ、お守りがあれば防ぐ', () => { const g = down(30); const n = at(g, 'burn'); const hp = g.members.noa!.hp; T.addBoon(g.trip!, { id: 'guard', name: '守', left: 1 }); T.step(g, n.id); expect(g.members.noa!.hp).toBe(hp); expect(g.trip!.boons).toHaveLength(0); const h = down(30); T.step(h, at(h, 'burn').id); expect(h.members.noa!.hp).toBeLessThan(hp); });
  it('乗っていれば、2歩で1ターンになる', () => { const g = down(5); const t = g.trip!; expect(T.stepCost(t)).toBe(1); T.addBoon(t, { id: 'ride', name: '馬', left: 9, fig: 'mon:horse' }); expect([T.stepCost(t), T.stepCost(t), T.stepCost(t), T.stepCost(t)]).toEqual([0, 1, 0, 1]); });
  it('巣に入ると敵が出て、仕掛けがあれば弱る', () => { const g = down(40); const t = g.trip!; const n = at(g, 'nest'); T.addBoon(t, { id: 'snare', name: '罠', left: 1 }); const s = T.step(g, n.id); expect(s.met).toBe(true); expect(hurtOf(T.meeting(t)!)).toBeGreaterThan(0.2); expect(t.edge).toBe('ally'); });
});

describe('自分でつくる仲間', () => {
  it('どの育ちでも形になり、旅と保存をへても変わらない', () => {
    for (const o of ORIGINS) { const p = personOf({ ...randomMade(), origin: o.id, skills: [...o.skills] }); expect(p.board.filter(Boolean).length).toBe(4); }
    const g = newGame('noa'); g.gold = 9999; expect(enlist(g, { ...randomMade(), name: 'アサギ' })).toBeNull(); const id = g.made[0]!.id; expect(g.members[id]).toBeTruthy(); expect(nameOf(id)).toBe('アサギ'); expect(sheetOf(g.members[id]!).max).toBeGreaterThan(60); depart(g, floorTale(1)); const back = revive(JSON.parse(JSON.stringify(g)))!; expect(back).toEqual(g); expect(PERSON[id]!.name).toBe('アサギ');
    restyle(g, id, { ...g.made[0]!.look, hair: 'witch' }); expect(g.made[0]!.look.hair).toBe('witch'); dismiss(g, id); expect(g.members[id]).toBeUndefined(); expect(g.party).not.toContain(id);
  });
  it('2人目からは支度金がいり、人数と名前に限りがある', () => { const g = newGame('noa'); expect(madeCost(g)).toBe(0); expect(enlist(g, { ...randomMade(), name: '  ' })).toBeTruthy(); expect(enlist(g, { ...randomMade(), name: '甲' })).toBeNull(); g.gold = 0; expect(enlist(g, { ...randomMade(), name: '乙' })).toBeTruthy(); g.gold = 99999; expect(enlist(g, { ...randomMade(), name: '甲' })).toBeTruthy(); for (let i = 0; i < 20; i++) enlist(g, { ...randomMade(), name: `隊${i}` }); expect(g.made).toHaveLength(MADE_MAX); });
  it('壊れた設計は直すか捨てる', () => { expect(readMade({ id: 'noa', name: 'x' })).toBeNull(); expect(readMade(null)).toBeNull(); const m = readMade({ id: 'my:3', name: 'とても長い名前の人です', look: { wear: 'constructor', c1: 99 }, skills: ['sword', 'sword', 'nope'], origin: 7 })!; expect(m.name).toHaveLength(8); expect(m.look.wear).toBe('coat'); expect(m.skills).toEqual(['sword']); });
  it('前の版のセーブも読める', () => { const g = JSON.parse(JSON.stringify(down(1))); for (const k of ['made', 'deep', 'feats', 'after']) delete g[k]; delete g.trip.boons; delete g.trip.stride; for (const c of g.trip.cells) delete c.lv; const r = revive(g)!; expect(r.made).toEqual([]); expect(r.trip!.boons).toEqual([]); expect(r.trip!.cells.every((c) => c.lv >= 1)).toBe(true); });
});

describe('自由な行動', () => {
  const rule = (text: string, g = down(3)) => ruleLocal(g, text, null).choice;
  it('いろいろな書き方が、それぞれの結果になる', () => {
    const want: [string, string][] = [['馬に乗る', 'ride'], ['象に乗りたい', 'ride'], ['鹿を手なずける', 'tame'], ['魚を釣って焼いて食べる', 'fish'], ['きのこを採る', 'gather'], ['温泉を探して入る', 'bath'], ['歌を歌う', 'dance'], ['罠を張って待ち伏せする', 'trap'], ['松明をともす', 'torch'], ['のろしを上げる', 'signal'], ['武器を研ぐ', 'mend'], ['トロッコに乗る', 'vehicle'], ['素振りの稽古をする', 'train'], ['祠に祈る', 'pray'], ['ラーメンを作る', 'cook'], ['仲間に告白する', 'love'], ['妖精と友達になる', 'fairy'], ['盗賊を雇う', 'hire'], ['椅子を作る', 'make'], ['手紙を書く', 'letter'], ['世界を滅ぼす', 'moon']];
    for (const [text, id] of want) expect(rule(text).deed, text).toBe(id);
  });
  it('獣に乗ると、騎乗の効き目がつく', () => { const g = down(3); const c = rule('馬に乗る', g); expect(c.good?.boon).toMatchObject({ id: 'ride', fig: 'mon:horse' }); const ck = T.choiceCheck(g, c); T.choose(g, c, 'good', ck, true); expect(T.riding(g.trip!)?.name).toBe('野馬'); expect(g.feats).toContain('ride'); });
  it('途方もない願いは最もむずかしく、同じ札でのくり返しは実りが減る', () => { const g = down(3); expect(rule('時を止める', g).diff).toBe(6); const a = rule('素振りの稽古をする', g); T.choose(g, a, 'good', T.choiceCheck(g, a), true); const b = rule('素振りの稽古をする', g); expect(b.diff).toBeGreaterThan(a.diff); expect(b.good?.grow).toBeUndefined(); });
  it('敵と出会っているときは、相手に合った結果になる', () => {
    const g = down(3); const t = g.trip!; const k = t.tokens.find((x) => !x.boss) ?? t.tokens[0]!; k.boss = false; t.meet = k.id; k.foes = ['wolf', 'wolf']; expect(rule('背中に飛び乗る', g).good).toMatchObject({ foe: 'leave', boon: { id: 'ride' } }); k.foes = ['bones', 'bones']; expect(rule('祈って成仏させる', g).good).toEqual({ fell: 2 }); const c = rule('祈って成仏させる', g); const r = T.choose(g, c, 'good', T.choiceCheck(g, c), true); expect(r.fight).toBe(false); expect(t.meet).toBeNull();
  });
  it.each([1, 15, 25, 35, 45, 65, 95])('例として出す行動は、書いたとおりの種類として読まれる（%i層）', (n) => {
    const odd = new Set<string>(); for (let s = 1; s <= 6; s++) { const g = down(n, s); const t = g.trip!; T.addBoon(t, { id: 'ride', name: '野馬', left: 9, fig: 'mon:horse' }); for (const c of t.cells.filter((x) => x.kind !== 'block').slice(0, 12)) { t.at = c.id; c.done = false; for (const k of [null, t.tokens[0]!]) { t.meet = k?.id ?? null; expect(ideas(g, k).length).toBe(4); const x = sceneOf(g, '', k, null); for (const d of DEEDS.filter((q) => q.mode === (k ? 'meet' : 'field'))) { const i = d.idea?.(x); if (i) { const got = rule(i, g).deed; if (got !== d.id) odd.add(`${i}：${d.id}→${got}`); } } } } }
    expect([...odd]).toEqual([]);
  });
  it('効果の先の出来事は、すべて用意されている。どの行動も実行できる', () => {
    for (const d of DEEDS) for (let s = 1; s <= 6; s++) { const g = down(20 + s * 9, s); const t = g.trip!; if (d.mode === 'meet') t.meet = t.tokens[0]!.id; const text = `${d.idea?.({ g, t, cell: T.here(t), land: 'mine', sorts: new Set(['beast', 'man', 'dead']), meet: t.tokens[0]!, here: null, riding: null, water: true, block: null } as never) ?? d.name}${s}`; const c = ruleLocal(g, text, null).choice; for (const e of [c.good, c.bad]) if (e?.next) expect(SEQUELS[e.next], e.next).toBeTruthy(); for (const x of ['great', 'good', 'miss', 'bomb'] as const) { const h = down(20 + s * 9, s); if (d.mode === 'meet') h.trip!.meet = h.trip!.tokens[0]!.id; const r = T.choose(h, c, x, T.choiceCheck(h, c), true); expect(r.text).not.toMatch(/undefined|NaN|\{/); } }
    expect(new Set(HAPPENINGS.map((h) => h.title)).size).toBe(HAPPENINGS.length);
  });
  it('外部AIの続く効き目も、範囲に丸める', () => { expect(tidy({ boon: { id: 'ride', name: '白い鹿', left: 999 }, leap: 50 }, true)).toEqual({ boon: { id: 'ride', name: '白い鹿', left: 16, fig: 'mon:deer' }, leap: 4 }); expect(tidy({ boon: { id: 'constructor' }, cell: 'goal', next: 'x' }, true)).toEqual({}); });
});

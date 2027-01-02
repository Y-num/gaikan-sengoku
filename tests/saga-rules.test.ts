import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Game, Tale } from '../src/saga/types';
import { depart, equip, finish, mainTale, newGame, repair, repairCost, retreat, revive, rewind, setPanel } from '../src/saga/game';
import { carve } from '../src/saga/proofs';
import { HEROES } from '../src/saga/tales';
import { mulberry32, setRandom } from '../src/saga/rng';
import { EYES, battleEyes, fieldEyes, okRate } from '../src/saga/reel';
import { bonusOf, sheetOf } from '../src/saga/grow';
import { neighbors, steps } from '../src/saga/board';
import * as T from '../src/saga/trip';
import * as F from '../src/saga/fight';
import { readRuling, ruleLocal, tidy } from '../src/gm/gm';

beforeEach(() => setRandom(mulberry32(7))); afterEach(() => setRandom(null));
const setOut = (hero = 'noa', tale?: Tale): Game => { const g = newGame(hero); depart(g, tale ?? mainTale(g)!); return g; };

describe('リール', () => {
  it('目はいつも12個で、同じ種なら並びも同じ', () => {
    for (let sk = 0; sk <= 6; sk++) for (let d = 1; d <= 6; d++) expect(fieldEyes(sk, 12, d, 'a')).toHaveLength(EYES);
    expect(battleEyes(3, 'slash')).toEqual(battleEyes(3, 'slash')); expect(battleEyes(9, 'x')).toHaveLength(EYES);
  });
  it('腕前が上がるほど成功率も技のレベルも下がらない', () => {
    const rate = [0, 1, 2, 3, 4, 5, 6].map((s) => okRate(fieldEyes(s, 12, 3, 'a'))); expect([...rate].sort((a, b) => a - b)).toEqual(rate);
    const mean = [0, 1, 2, 3, 4, 5, 6].map((s) => battleEyes(s, 'a').reduce<number>((x, y) => x + y, 0)); expect([...mean].sort((a, b) => a - b)).toEqual(mean);
  });
  it('どんなにむずかしくても成功の目は残る', () => { expect(okRate(fieldEyes(0, 5, 6, 'z'))).toBeGreaterThan(0); });
});

describe('成長の盤', () => {
  it('同じ組が一列にそろうと強くなる', () => {
    const g = newGame('noa'); const m = g.members.noa!; const p = (kind: 'sword' | 'fire') => ({ kind, lv: 2 });
    const line = [p('sword'), p('sword'), null, null, p('sword'), null, null]; const broken = [p('sword'), p('sword'), null, null, p('fire'), null, null];
    expect(bonusOf(line).lines).toHaveLength(1); expect(bonusOf(broken).lines).toHaveLength(0); expect(sheetOf(m, line).skills.sword).toBe(3); expect(sheetOf(m, line).max).toBeGreaterThan(sheetOf(m, broken).max);
  });
  it('札をはめると前の札は消え、全員が選び終えると成長が終わる', () => {
    const g = setOut(); const went = [...g.party]; const r = finish(g); expect(g.reward!.queue).toEqual(went); expect(g.party).toEqual([...went, ...r.joined]);
    for (const id of went) { const o = g.reward!.offers[id]!; expect(o).toHaveLength(4); expect(new Set(o.map((x) => x.kind)).size).toBe(4); setPanel(g, id, o[0]!, 4); expect(g.members[id]!.board[4]).toEqual(o[0]); }
    expect(g.reward!.keep).toHaveLength(3); expect(carve(g, null)).toBe(true); expect(g.reward).toBeNull();
  });
});

describe('冒険の盤', () => {
  it('どの冒険でも、障害を越えずに期限内で奥まで着ける', () => {
    for (const h of HEROES) for (const tale of h.tales) for (let s = 1; s <= 15; s++) { setRandom(mulberry32(s * 31)); const g = setOut(h.id, tale); const t = g.trip!; const goal = t.cells.find((c) => c.kind === 'goal')!; const d = steps(t.cells, 0).get(goal.id); expect(d).toBeDefined(); expect(d!).toBeLessThan(tale.turns * 0.7); expect(t.cells.filter((c) => c.kind === 'event')).toHaveLength(tale.events.length); }
  });
  it('主を倒せば、どこに立っていても達成になる', () => {
    const g = setOut(); const t = g.trip!; expect(t.tale.goal.kind).toBe('boss'); expect(T.reached(t)).toBe(false); t.tokens = t.tokens.filter((k) => !k.boss); expect(t.at).toBe(0); expect(T.reached(t)).toBe(true);
  });
  it('1歩進むととなりの札がめくれ、ターンが減る', () => {
    const g = setOut(); const t = g.trip!; const left = T.left(t); const n = neighbors(t.cells, T.here(t)).find((c) => T.canStep(t, c.id))!; T.step(g, n.id); T.tick(g); expect(t.at).toBe(n.id); expect(neighbors(t.cells, n).every((c) => c.seen)).toBe(true); expect(T.left(t)).toBe(left - 1);
  });
  it('失敗して帰ると傷は治り、旅立つ前へも戻せる', () => {
    const g = setOut(); g.members.noa!.lp = 1; g.gold = 5; const back = rewind(g); expect(back.trip).toBeNull(); expect(back.gold).not.toBe(5); retreat(g); expect(g.trip).toBeNull(); expect(g.members.noa!.lp).toBe(sheetOf(g.members.noa!).maxLp); expect(g.gold).toBe(5);
  });
});

describe('戦い', () => {
  const begin = () => { const g = setOut(); const t = g.trip!; const k = t.tokens[0]!; t.meet = k.id; return { g, b: F.startBattle(g, k) }; };
  it('つなげるのは、ちがう仲間が同じ敵をねらうときだけ', () => {
    const { b } = begin(); const [x, y] = F.side(b, 'ally'); const foe = F.side(b, 'foe')[0]!; const p = (who: string) => ({ who, art: 'cut', weapon: null, target: foe.uid });
    expect(F.canLink(p(x!.uid), p(y!.uid))).toBeTruthy(); expect(F.canLink(p(x!.uid), p(x!.uid))).toBeFalsy(); expect(F.canLink(p(x!.uid), undefined)).toBeFalsy();
  });
  it('つなぐほど与える傷が増える', () => {
    const sum = (n: number) => { let all = 0; for (let s = 1; s <= 40; s++) { setRandom(mulberry32(s)); const { g, b } = begin(); const foe = F.side(b, 'foe')[0]!; foe.hp = foe.max = 99999; foe.lp = 99; const al = F.side(b, 'ally'); const links = Array.from({ length: n }, (_, i) => ({ plan: { who: al[i % al.length]!.uid, art: 'punch', weapon: null, target: foe.uid }, lv: 3 as const })).map((l) => ({ ...l, plan: { ...l.plan, art: F.suggest(g, b)[0]!.art } })); F.unleash(g, b, links); all += (99999 - foe.hp) / n; } return all; };
    expect(sum(3)).toBeGreaterThan(sum(1) * 1.15);
  });
  it('おまかせは5つの行動を決め、どれも使える技である', () => { const { g, b } = begin(); const plan = F.suggest(g, b); expect(plan).toHaveLength(F.ACTS); for (const p of plan) expect(F.find(b, p.who).side).toBe('ally'); });
});

describe('武器', () => {
  it('直すと残り回数がもどり、お金が減る', () => { const g = newGame('noa'); const w = g.weapons[0]!; const full = w.dur; w.dur = 1; g.gold = 500; const n = repairCost(g, w.id); expect(n).toBeGreaterThan(0); expect(repair(g, w.id)).toBe(true); expect(w.dur).toBe(full); expect(g.gold).toBe(500 - n); });
  it('同じ武器を両方の手に持てない', () => { const m = newGame('noa').members.noa!; const [a, b] = m.arms; equip(m, 0, b); expect(m.arms).toEqual([b, a]); });
});

describe('セーブ', () => {
  it('書き出して読みもどすと同じになる', () => { const g = setOut(); expect(revive(JSON.parse(JSON.stringify(g)))).toEqual(g); });
  it('壊れた記録は受けつけないか、使える形に直す', () => {
    for (const x of [null, 1, 'a', [], {}, { v: 1, hero: 'x' }]) expect(revive(x)).toBeNull();
    const g = JSON.parse(JSON.stringify(newGame('noa'))); g.members.noa.board[2] = { kind: 'constructor', lv: 99 }; g.members.noa.arts = ['nothing', 3]; g.gold = 'many'; g.trip = { cells: 1 }; const r = revive(g)!; expect(r.members.noa!.board[2]).toBeNull(); expect(r.members.noa!.arts).toEqual([]); expect(r.gold).toBe(0); expect(r.trip).toBeNull(); expect(() => sheetOf(r.members.noa!)).not.toThrow();
  });
});

describe('GM', () => {
  const kindOf = (text: string) => ruleLocal(setOut(), text, null).choice.kind;
  it('書いた言葉から技能を選ぶ', () => {
    expect(kindOf('木に登って道を探す')).toBe('climb'); expect(kindOf('旅人と話をして道をたずねる')).toBe('talk'); expect(kindOf('傷の手当てをする')).toBe('aid'); expect(kindOf('川を泳いで渡る')).toBe('swim'); expect(kindOf('針金で錠をこじ開ける')).toBe('lock'); expect(kindOf('松明の火で燃やす')).toBe('fire');
  });
  it('名前を書いた仲間が行い、無茶はむずかしく、工夫はやさしくなる', () => {
    const g = setOut(); expect(ruleLocal(g, 'ガルムが扉を盾で押し倒す', null).who).toBe('garm');
    const d = (t: string) => ruleLocal(g, t, null).choice.diff; expect(d('敵を全部一瞬で倒す')).toBeGreaterThan(d('敵を倒す')); expect(d('風の音を利用しながら、ゆっくり敵の背後へまわって様子を見る')).toBeLessThanOrEqual(d('敵の様子を見る'));
  });
  it('敵と出会っているときは、敵への効果になる', () => { const g = setOut(); const t = g.trip!; t.meet = t.tokens.find((k) => !k.boss)!.id; expect(ruleLocal(g, '干し肉を投げて気をそらす', null).choice.good?.foe).toBeTruthy(); });
  it('AIの返した効果を範囲に丸める', () => {
    expect(tidy({ hp: 9999, gold: 99999, lp: 50 }, true)).toEqual({ hp: 60, lp: 1 }); expect(tidy({ hp: -500, item: 'elixir' }, false)).toEqual({ hp: -40 }); expect(tidy({ item: 'constructor', weapon: 'crownblade', join: 'x' }, true)).toEqual({}); expect(tidy('x', true)).toEqual({});
  });
  it('AIの返事が使えないときは null、使えるときは知らない人物を退ける', () => {
    const g = setOut(); expect(readRuling(g, 'すみません、できません', 'a', null)).toBeNull(); expect(readRuling(g, '{"kind":"magic","ok":"a","ng":"b"}', 'a', null)).toBeNull();
    const r = readRuling(g, '```json\n{"kind":"climb","who":"誰か","diff":99,"ok":"登った。","ng":"落ちた。","good":{"reveal":9},"bad":{"hp":-10}}\n```', '木に登る', null)!; expect(r.choice).toMatchObject({ kind: 'climb', diff: 6, good: { reveal: 4 }, bad: { hp: -10 } }); expect(r.who).not.toBe('誰か');
  });
});

import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import * as F from '../src/saga/fight';
import * as G from '../src/saga/game';
import * as P from '../src/saga/ploy';
import { ARTS } from '../src/saga/arts';
import { FOES } from '../src/saga/foes';
import { MOD } from '../src/saga/gear';
import { sheetOf } from '../src/saga/grow';
import { ORIGINS, randomMade } from '../src/saga/make';
import { readOrders } from '../src/saga/fray';
import { PATHS, PATH_IDS, CHAPTERS, forkAt, pathDone, pathOf, pathTale, soloArt } from '../src/saga/paths';
import { PLACES } from '../src/saga/places';
import { SOLOS, OWNS } from '../src/saga/solo';
import { mulberry32, setRandom } from '../src/saga/rng';
import type { Battle, Fighter, Game } from '../src/saga/types';
import { FAIRS, HOUR, KEEPERS, fairOf, hourOf } from '../src/saga/fair';
import { TOWN_IDS, WARES } from '../src/saga/wares';
import { drinkCost } from '../src/saga/tavern';
import { buyRate, onSale, rateOf, sellRate } from '../src/saga/towns';
import { CALLS, answer, callOf, callTown, called, callsAt, guide } from '../src/saga/calls';
import { away, readCrew, weave, type Crew } from '../src/saga/legacy';
import { blank, readMeta } from '../src/saga/meta';
import { CORE, SLOTS, keysOf, openSlot, pathKeys, slotsFull, useOrb } from '../src/saga/rank';
import { townReady } from '../src/saga/sites';
import { gainOf } from '../src/saga/paths';
import { run, setAim, town } from './auto';

beforeEach(() => setRandom(mulberry32(11))); afterAll(() => setRandom(null));
const all = (): Game => { const g = G.newGame('noa'); for (const id of PATH_IDS) G.join(g, id); return g; };
const master = (g: Game, id: string) => { const m = g.members[id]!; m.path = { ch: 3, pick: [0, 1], on: 3 }; G.refresh(g); return m; };
const begin = (who: string, foes = ['wolf', 'thug']): { g: Game; b: Battle; me: Fighter; foe: Fighter } => { const g = all(); master(g, who); g.party = ['noa', ...(who === 'noa' ? ['garm'] : [who]), 'melchi'].filter((x, i, a) => a.indexOf(x) === i); G.depart(g, G.mainTale(g)!); const t = g.trip!; delete t.door; const k = t.tokens.find((x) => !x.boss)!; k.foes = foes; t.meet = k.id; const b = F.startBattle(g, k); for (const f of b.fighters) { f.hp = f.max = 9e5; if (f.side === 'foe') f.lp = f.maxLp = 900; } return { g, b, me: b.fighters.find((f) => f.ref === who)!, foe: F.side(b, 'foe')[0]! }; };

describe('仲間の物語', () => {
  it('だれにも3話と2つの選びどころと、ほかにない固有技がある', () => {
    expect(Object.keys(PATHS).sort()).toEqual([...PATH_IDS].sort()); expect(new Set(SOLOS.map((a) => a.id)).size).toBe(PATH_IDS.length); const names = Object.values(ARTS).map((a) => a.name); for (const a of [...SOLOS, ...OWNS]) expect(names.filter((n) => n === a.name), a.name).toHaveLength(1);
    for (const p of Object.values(PATHS)) { expect(p.art).toBe(`s:${p.who}`); for (const f of [...p.forks.flat(), p.gift]) for (const m of f.mods) { expect(MOD[m.id], `${p.who} ${f.name} ${m.id}`).toBeTruthy(); expect(m.n).toBeGreaterThan(0); } for (const c of p.chapters) { expect(PLACES[c.place], c.title).toBeTruthy(); expect(c.event.choices).toHaveLength(2); for (const f of c.foes ?? []) expect(FOES[f], `${c.title} ${f}`).toBeTruthy(); for (const [who] of [...c.open, ...c.close, ...(c.meet ?? [])]) expect(who === null || who === p.who, c.title).toBe(true); } expect(p.chapters[2].kind).toBe('boss'); }
  });
  it('自作の仲間にも、育ちに合った物語がある', () => { const g = all(); for (const o of ORIGINS) { const made = { ...randomMade(), origin: o.id, skills: [...o.skills], look: { ...randomMade().look, arms: o.arms } }; g.gold = 9999; G.enlist(g, made); const id = g.made[g.made.length - 1]!.id; const p = pathOf(id)!; expect(ARTS[p.art], o.id).toBeTruthy(); for (const c of p.chapters) { expect(PLACES[c.place], c.land).toBeTruthy(); for (const f of c.foes ?? []) expect(FOES[f]).toBeTruthy(); } G.dismiss(g, id); } });
  it('1話ずつ進み、選んだ生き方と、最後の力が効く', () => {
    const g = all(); const m = g.members.garm!; const hp = sheetOf(m).max; const at = g.at;
    for (let i = 0; i < CHAPTERS; i++) { const t = pathTale(m, G.rankNow(g))!; expect(t.path).toEqual({ who: 'garm', ch: i }); G.depart(g, t); expect(g.at).toBe(at); expect(g.party).toContain('garm'); const r = G.finish(g); expect(r.path).toMatchObject({ who: 'garm', ch: i }); expect(m.path.ch).toBe(i + 1); if (i < 2) { expect(forkAt(m)).toBe(i); expect(G.choosePath(g, 'garm', i, 1)).toBe(true); expect(forkAt(m)).toBe(-1); } g.reward = null; }
    expect(pathDone(m)).toBe(true); expect(pathTale(m, 6)).toBeNull(); expect(soloArt(m)?.id).toBe('s:garm'); expect(sheetOf(m).max).toBeGreaterThan(hp + 40); const was = sheetOf(m).max; G.choosePath(g, 'garm', 1, 0); expect(sheetOf(m).max).not.toBe(was); expect(g.chapter).toBe(0);
  });
  it('満員の隊では、主人公でない者と入れかわる', () => { const g = all(); expect(g.party).toHaveLength(G.PARTY); const out = PATH_IDS.find((id) => !g.party.includes(id))!; const off = G.swapFor(g, out)!; expect(off).not.toBe(g.hero); G.depart(g, pathTale(g.members[out]!, 1)!); expect(g.party).toHaveLength(G.PARTY); expect(g.party).toContain(out); expect(g.party).toContain(g.hero); expect(g.party).not.toContain(off); });
  it('セーブを読みなおしても、進みと選択が残る。前の版のセーブでは、はじめから', () => { const g = all(); master(g, 'crow'); const x = JSON.parse(JSON.stringify(g)); const a = G.revive(x)!; expect(a.members.crow!.path).toEqual({ ch: 3, pick: [0, 1], on: 3 }); expect(sheetOf(a.members.crow!).max).toBe(sheetOf(g.members.crow!).max); for (const m of Object.values(x.members) as { path?: unknown }[]) delete m.path; expect(G.revive(x)!.members.crow!.path).toEqual({ ch: 0, pick: [-1, -1], on: 0 }); x.members.crow.path = { ch: 99, pick: ['a', 7] }; expect(G.revive(x)!.members.crow!.path).toEqual({ ch: 3, pick: [-1, 1], on: 3 }); });
  it('失敗して引き返せば、物語は進まない', () => { const g = all(); G.depart(g, pathTale(g.members.noa!, 1)!); G.retreat(g); expect(g.members.noa!.path.ch).toBe(0); });
});
describe('固有技', () => {
  it('11人ともに、闘志なしで放て、1つの戦いで1度きり', () => { for (const id of PATH_IDS) { const { g, b, me, foe } = begin(id); b.heat = 0; const x = P.soloOf(g, b, me)[0]!; expect(x.art).toBe(`s:${id}`); const a = ARTS[x.art]!; const l = [{ plan: { who: me.uid, art: x.art, weapon: x.weapon, target: a.aid ? me.uid : foe.uid }, lv: 3 }]; const ev = F.unleash(g, b, l); expect(ev.some((e) => e.t === 'act'), a.name).toBe(true); expect(ev.some((e) => (a.aid ? e.t === 'heal' || e.t === 'ail' : e.t === 'hit')), a.name).toBe(true); expect(P.soloOf(g, b, me)).toEqual([]); expect(F.unleash(g, b, l).some((e) => e.t === 'act')).toBe(false); } });
  it('物語の途中では、まだ使えない', () => { const { g, b, me } = begin('noa'); me && (g.members.noa!.path.ch = 2); expect(P.soloOf(g, b, me)).toEqual([]); });
  it('アンバーの固有技は、倒れた味方を起こす', () => { const { g, b, me } = begin('kohaku'); const pal = b.fighters.find((f) => f.ref === 'melchi')!; pal.out = true; pal.lp = 0; pal.hp = 0; const ev = F.unleash(g, b, [{ plan: { who: me.uid, art: 's:kohaku', weapon: null, target: me.uid }, lv: 3 }]); expect(ev.some((e) => e.t === 'rise')).toBe(true); expect(pal.out).toBe(false); expect(pal.lp).toBeGreaterThan(0); });
  it('書いて頼んでも、おまかせでも出る', () => { const { g, b, me, foe } = begin('mireille', ['B:alpha']); const r = readOrders(g, b, 'ミレイユはヴァルキリーダイブで攻撃', [], foe.uid, null); expect(r.plan[0]).toMatchObject({ who: me.uid, art: 's:mireille' }); b.boss = true; expect(P.advise(g, b).filter((p) => p.art === 's:mireille')).toHaveLength(1); });
});
describe('物語の自動プレイ', () => {
  it('ほどよい手ごわさ', () => {
    setAim(0.35); const out: string[] = []; const win = [0, 0, 0]; const n = [0, 0, 0];
    for (let seed = 1; seed <= 3; seed++) { setRandom(mulberry32(seed * 97)); const g = G.newGame('noa'); for (let i = 0; i < 24 && !g.ended; i++) { const keep = JSON.stringify(g); const r = run(g, G.mainTale(g)!); if (r === 'ok') { G.finish(g); town(g); } else if (r === 'dead') Object.assign(g, JSON.parse(keep)); else G.retreat(g); if (g.chapter >= 3) break; }
      for (const id of Object.keys(g.members)) for (let c = 0; c < 3; c++) { const keep = JSON.stringify(g); g.members[id]!.path.ch = c; if (run(g, pathTale(g.members[id]!, G.rankNow(g))!) === 'ok') win[c]!++; n[c]!++; Object.assign(g, JSON.parse(keep)); } }
    out.push(win.map((w, i) => `${i + 1}話 ${w}/${n[i]}`).join('　')); console.log('仲間の物語', out.join('\n'));
  }, 60000);
});
describe('街の一日', () => {
  it('どの街にも店と鍛冶場の主人がいて、催しは値段にひびく', () => {
    expect(Object.keys(KEEPERS).sort()).toEqual([...TOWN_IDS].sort()); const g = all(); g.gold = 9999; const seen = new Set<string>(); const at: Record<string, number> = {}; const wid = g.weapons[0]!.id; const plain = { shop: 0, smith: 0, drink: 0, sell: 0 };
    const far = WARES.find((w) => !onSale(g).includes(w.id) && w.town !== g.at)!.id; const look = () => ({ shop: G.discount(g), smith: G.forgeCost(g, wid), drink: drinkCost(g), sell: onSale(g).includes(far) ? 0 : sellRate(g, far) / rateOf(g, far) });
    for (let d = 1; d < 80; d++) { g.day = d; if (!fairOf(g)) { Object.assign(plain, look()); break; } }
    for (let d = 1; d < 200; d++) { g.day = d; expect(HOUR[hourOf(g)]).toBeTruthy(); const f = fairOf(g); if (!f) continue; seen.add(f.id); at[f.id] = d; const n = look(); if (f.id === 'market') expect(n.shop).toBeLessThan(plain.shop); if (f.id === 'forge') expect(n.smith).toBeLessThan(plain.smith); if (f.id === 'rain') expect(n.drink).toBeLessThan(plain.drink); if (f.id === 'feast' && n.sell) expect(n.sell).toBeGreaterThan(plain.sell); }
    expect(seen.size).toBe(FAIRS.length);
  });
  it('買ってすぐ売っても、もうからない', () => { const g = all(); for (const at of TOWN_IDS) { g.at = at; for (let d = 1; d < 60; d++) { g.day = d; expect(sellRate(g, 'wool')).toBeLessThanOrEqual(buyRate(g, 'wool')); } } });
});
describe('ゆかりの街で始まる', () => {
  it('だれの3話にも、声をかける人と街がある。1話目は、物語の早いうちに行ける街', () => { expect(Object.keys(CALLS).sort()).toEqual([...PATH_IDS].sort()); const g = all(); for (const id of PATH_IDS) for (let i = 0; i < CHAPTERS; i++) { const m = g.members[id]!; const to = callTown(m, i)!; expect(TOWN_IDS, `${id} ${i}`).toContain(to); if (!i) expect(townReady(to, 1), id).toBe(true); expect(callOf(id, i)!.say.every((x) => x.startsWith('「')), id).toBe(true); } });
  it('自作の仲間も、どの育ちでも始められる', () => { const g = all(); g.gold = 9999; for (const o of ORIGINS) { G.enlist(g, { ...randomMade(), origin: o.id, skills: [...o.skills] }); const m = g.members[g.made.at(-1)!.id]!; expect(townReady(callTown(m)!, 1), o.id).toBe(true); for (let i = 0; i < 3; i++) expect(TOWN_IDS).toContain(callTown(m, i)); G.dismiss(g, m.id); } });
  it('その街にいるときだけ話を聞け、聞けばどこからでも旅立てる', () => { const g = all(); const m = g.members.tsubame!; g.at = 'fort'; expect(answer(g, 'tsubame')).toBeNull(); g.at = 'port'; expect(callsAt(g).map((x) => x.id).sort()).toEqual(['crow', 'tsubame']); expect(answer(g, 'tsubame')).toHaveLength(2); expect(called(m)).toBe(true); expect(answer(g, 'tsubame')).toBeNull(); expect(G.revive(JSON.parse(JSON.stringify(g)))!.members.tsubame!.path.on).toBe(1); g.at = 'fort'; G.depart(g, pathTale(m, 1)!); G.finish(g); expect(called(m)).toBe(false); expect(callTown(m)).toBe('mine'); });
  it('知らない街への道は本人が教える。物語の進みで閉じた街は、まだ教えられない', () => { const g = all(); const b = g.members.brunna!; expect(g.heard).not.toContain('frost'); expect(guide(g, 'brunna', 1)).toBe('frost'); expect(G.townsOpen(g)).toContain('frost'); b.path.ch = b.path.on = 2; expect(guide(g, 'brunna', 1)).toBeNull(); expect(guide(g, 'brunna', 4)).toBe('castle'); });
});
describe('物語のごほうび', () => {
  it('スロットが合わせて4つ増え、得意なスキルと最大LPも上がる', () => { const g = all(); for (const id of PATH_IDS) { const m = g.members[id]!; const a = sheetOf(m); for (let i = 0; i < 3; i++) for (const x of gainOf(id, i)) expect(MOD[x.id], `${id} ${x.id}`).toBeTruthy(); master(g, id); const b = sheetOf(m); expect(keysOf(m)).toBe(4); expect(b.maxLp).toBeGreaterThan(a.maxLp); const k = gainOf(id, 0)[1]!.id; expect(b.mod[k]).toBeGreaterThanOrEqual(2); } });
  it('開けたスロットはセーブに残り、盤の数をこえては増えない', () => { const g = all(); const m = master(g, 'noa'); for (let i = CORE; i < CORE + 4; i++) expect(openSlot(m, i)).toBe(true); expect(openSlot(m, CORE + 4)).toBe(false); expect(G.revive(JSON.parse(JSON.stringify(g)))!.members.noa!.open).toHaveLength(4); m.rank = 6; m.orbs = 2; g.bag.orb = 1; expect(slotsFull(m)).toBe(true); expect(useOrb(g, m)).toBe(false); expect(g.bag.orb).toBe(1); expect(keysOf(m)).toBe(SLOTS - CORE - 4); expect(pathKeys(0)).toBe(0); });
});
describe('周回をまたぐ受けつぎ', () => {
  it('物語の進みと生き方は、別の主人公の隊でも生きる', () => { const crew: Crew = {}; const g = all(); master(g, 'garm'); g.members.crow!.path = { ch: 1, pick: [1, -1], on: 2 }; expect(weave(crew, g)).toEqual({ lifted: false, saved: true }); expect(weave(crew, g).saved).toBe(false); expect(Object.keys(crew).sort()).toEqual(['crow', 'garm']);
    const h = G.newGame('melchi'); weave(crew, h); G.join(h, 'garm'); expect(weave(crew, h).lifted).toBe(true); expect(h.members.garm!.path).toEqual({ ch: 3, pick: [0, 1], on: 3 }); expect(soloArt(h.members.garm!)?.id).toBe('s:garm'); G.choosePath(h, 'garm', 0, 1); weave(crew, h); expect(crew.garm!.path.pick).toEqual([1, 1]); expect(readMeta(JSON.parse(JSON.stringify({ ...blank(), crew }))).crew).toEqual(crew); });
  it('自分でつくった仲間は、姿も物語も名簿に残り、呼びもどせる', () => { const crew: Crew = {}; const g = G.newGame('noa'); g.gold = 9999; G.enlist(g, { ...randomMade(), name: 'アサギ' }); const a = g.made[0]!; g.members[a.id]!.path = { ch: 2, pick: [1, 0], on: 2 }; weave(crew, g); expect(away(crew, g)).toEqual([]);
    const h = G.newGame('tsubame'); h.gold = 9999; G.enlist(h, { ...randomMade(), name: 'ほかの人' }); weave(crew, h); const l = away(crew, h); expect(l.map((x) => x.made.name)).toEqual(['アサギ']); expect(G.enlist(h, l[0]!.made)).toBeNull(); expect(weave(crew, h).lifted).toBe(true); const b = h.made.at(-1)!; expect(b.look).toEqual(a.look); expect(h.members[b.id]!.path.ch).toBe(2); expect(away(crew, h)).toEqual([]); G.dismiss(h, b.id); expect(away(crew, h)).toHaveLength(1); });
  it('印の無い前の版の仲間は、読みなおしても同じ人のまま。壊れた記録は捨てる', () => { const g = G.newGame('noa'); G.enlist(g, { ...randomMade(), name: 'アサギ' }); const x = JSON.parse(JSON.stringify(g)); delete x.made[0].uid; const u = G.revive(x)!.made[0]!.uid; expect(u).toBeTruthy(); expect(G.revive(x)!.made[0]!.uid).toBe(u); expect(readCrew(null)).toEqual({}); expect(readCrew({ 'c:x': { path: {}, made: 3 }, noa: 7, garm: { path: { ch: 99 } }, __proto__x: {} })).toEqual({ garm: { path: { ch: 3, pick: [-1, -1], on: 3 } } }); });
});

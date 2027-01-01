import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import * as G from '../src/saga/game';
import * as W from '../src/saga/towns';
import * as S from '../src/saga/sites';
import * as Q from '../src/saga/quests';
import * as F from '../src/saga/folk';
import { HEROES } from '../src/saga/tales';
import { TOWN, TOWNS, WARE } from '../src/saga/wares';
import { PLACES } from '../src/saga/places';
import { FOES } from '../src/saga/foes';
import { medalsOf } from '../src/saga/medals';
import { sheetOf } from '../src/saga/grow';
import { makeTrip } from '../src/saga/board';
import { mulberry32, setRandom } from '../src/saga/rng';
import type { Game } from '../src/saga/types';

beforeEach(() => setRandom(mulberry32(5))); afterAll(() => setRandom(null));
const win = (g: Game, id: string, lv = W.siteLv(g, id)) => { G.depart(g, W.siteTale(id, lv)); const r = G.finish(g); g.reward = null; return r; };
const mark = (g: Game, ids: string[], lv = 1) => ids.forEach((id) => { g.sites[id] = { lv, n: 1, stars: 1, seen: 0.5 }; });

const P = { t: 'place' } as const; const R = { t: 'road' } as const;

describe('会話で見つける', () => {
  it('はじめは出発の街だけ。道にくわしい人に聞くと、よその街が地図に書きこまれて行ける', () => {
    const g = G.newGame('noa'); expect(W.sitesAt(g, 'fort').map((x) => x.id)).toEqual(['fort:0']); expect(S.REGIONS.filter((r) => S.regionOpen(g, r.id)).map((r) => r.id)).toEqual(['west']); expect(G.moveTo(g, 'frost')).toBe(false);
    expect(F.ask(g, 'fort:0', R, 1).got).toBeUndefined(); const to = F.roadTips(g, 'fort', 1)[0]!; expect(G.moveTo(g, to)).toBe(to === G.mainTale(g)!.place); g.at = 'fort'; const r = F.ask(g, 'fort:1', R, 1); expect(r.got).toMatchObject({ t: 'town', id: to }); expect(G.townsOpen(g)).toContain(to); expect(G.moveTo(g, to)).toBe(true);
    for (const t of TOWNS) { expect(S.REGION[t.land], t.id).toBeTruthy(); expect(PLACES[t.id], t.id).toBeTruthy(); expect(W.sitesOf(t.id)).toHaveLength(3); const l = F.folkOf(t.id); expect(l.map((x) => x.know)).toEqual(['place', 'road', 'both']); for (const x of l) expect(x.hi.length * x.deep.length).toBeGreaterThan(0); } expect(new Set(F.FOLK.map((x) => x.name)).size).toBe(48);
  });
  it('1人が1日に話すのは1つ。旅から帰るか、ごちそうすると、また聞ける', () => {
    const g = G.newGame('noa'); expect(F.ask(g, 'fort:0', P, 1).got!.id).toBe('fort:1'); expect(F.ask(g, 'fort:0', P, 1).got).toBeUndefined(); const gold = g.gold; expect(F.treat(g, 'fort:0', 40)).toBe(true); expect(g.gold).toBe(gold - 40); expect(F.treat(g, 'fort:0', 40)).toBe(false); expect(F.ask(g, 'fort:0', P, 1).got!.id).toBe('fort:2'); g.gold = 0; expect(F.treat(g, 'fort:0', 40)).toBe(false); win(g, 'fort:0'); expect(F.askedToday(g, 'fort:0')).toBe(false); expect(F.ask(g, 'fort:0', P, 1).got!.id).toContain('wild:');
    for (let i = 0; i < 6; i++) { g.day++; expect(F.ask(g, 'fort:0', P, 1).got).toBeTruthy(); }
  });
  it('なじみになると打ち明け話が1度だけ聞け、とっておきの場所も見つかる', () => { const g = G.newGame('noa'); expect(F.canDeep(g, 'fort:0')).toBe(false); for (let i = 0; i < F.CLOSE; i++) { g.day++; F.ask(g, 'fort:0', P, 1); } expect(F.canDeep(g, 'fort:0')).toBe(true); const n = W.sitesAt(g, 'fort').length; expect(F.confide(g, 'fort:0').lines[0]).toContain(F.FOLKS['fort:0']!.deep); expect(W.sitesAt(g, 'fort')).toHaveLength(n + 1); expect(F.canDeep(g, 'fort:0')).toBe(false); });
  it('書いた言葉から、聞きたいことを読む。読めないときは、当てずっぽうで答えない', () => {
    const road = ['よその街に行きたい', '雪の街へ行きたい', '北には何がある？', '隣の村を教えて', '果ての地のうわさは？', '海の向こうの話', '道を教えて']; const place = ['近くに何かある？', 'おもしろい場所はない？', 'この街のまわりの遺跡', '北の遺跡', '街で一番強い敵は？', '竜のいる所は？', 'お宝の眠る洞窟', '狼を倒したい', 'ダンジョンを教えて', '素材を集めたい', 'うわさを聞かせて']; for (const s of road) expect(F.readWish(s)?.t, s).toBe('road'); for (const s of place) expect(F.readWish(s)?.t, s).toBe('place'); for (const s of ['あなたはだれ？', '元気？', '家族はいるの']) expect(F.readWish(s)?.t, s).toBe('self'); for (const s of ['', 'ばなな', '3たす5は']) expect(F.readWish(s), s).toBeNull(); expect(F.readWish('竜のいる所は？')!.lead).toEqual(['drake']); expect(F.readWish('海賊を倒したい')!.twist).toBeUndefined(); expect(F.readWish('火山のお宝')).toMatchObject({ twist: 'fire', kind: 'gather' });
  });
  it('望みに合う場所を教える。無ければ、無いと言って1つぶんを使わない', () => { let hit = 0; for (const t of TOWNS) for (const q of ['竜のいる所は？', '霧の場所', 'お宝のある所', '古い遺跡', '海賊を倒したい']) { const g = G.newGame('noa'); g.at = t.id; const w = F.readWish(q)!; const r = F.ask(g, `${t.id}:0`, w, 9); if (!r.got) { expect(r.spent).toBe(false); expect(F.askedToday(g, `${t.id}:0`)).toBe(false); continue; } hit++; const x = S.siteOf(r.got.id)!; expect(x.at).toBe(t.id); if (w.lead) expect(w.lead).toContain(x.lead); if (w.twist) expect(x.twist).toBe(w.twist); } expect(hit).toBeGreaterThan(40); });
  it('会話と頼みごとで、16の街すべてと果ての地まで行ける。行き止まりにならない', () => {
    for (const h of HEROES) { const g = G.newGame(h.id); let days = 0; const at: Record<string, number> = {}; for (; days < 400 && S.farOpen(g) < 3; days++) { for (const t of G.townsOpen(g)) for (const i of [0, 1]) { const r = F.ask(g, `${t}:${i}`, i ? R : P, 5); if (r.land) at[r.land] ??= S.cleared(g); expect(r.lines.join()).not.toMatch(/あと\d+か所/); } for (const q of [...g.quests]) { q.have = q.need; expect(Q.report(g, q.id)).toBeTruthy(); } const k = S.farOpen(g); const next = [...(k ? S.farSites(g, k) : []), ...G.townsOpen(g).flatMap((t) => W.sitesAt(g, t))].find((x) => !g.sites[x.id]); expect(next, `${h.id}${days}`).toBeTruthy(); mark(g, [next!.id]); g.day++; } expect(S.farOpen(g), h.id).toBe(3); expect(G.townsOpen(g)).toHaveLength(16); expect(days).toBeLessThan(45); }
  });
  it('新しい土地への道は、頼みを1つ果たすと教わる。口がうまければ、その場で聞ける。数の条件は無い', () => {
    const edge = (g: Game) => { for (const t of TOWNS) if (t.land === 'west') S.hear(g, t.id); return TOWNS.filter((t) => t.land === 'west').find((t) => F.roadTips(g, t.id, 1).some((id) => TOWN[id]!.land !== 'west'))!.id; };
    const g = G.newGame('noa'); for (const m of Object.values(g.members)) m.know = {}; const at = edge(g); g.at = at; const r = F.ask(g, `${at}:1`, R, 1); expect(r.got).toBeUndefined(); expect(r.quest).toBeTruthy(); const q = g.quests.find((x) => x.road)!; expect(G.revive(JSON.parse(JSON.stringify(g)))!.quests).toEqual(g.quests); g.day++; expect(F.ask(g, `${at}:1`, R, 1).quest).toBeUndefined(); expect(g.quests).toHaveLength(1); q.have = q.need; expect(Q.report(g, q.id)).toBeTruthy(); expect(G.townsOpen(g)).toContain(q.road); expect(S.regionOpen(g, TOWN[q.road!]!.land)).toBe(true);
    const h = G.newGame('noa'); const b = edge(h); h.at = b; for (const m of Object.values(h.members)) m.know.talk = 5; expect(F.ask(h, `${b}:1`, R, 1).got!.t).toBe('town'); expect(h.quests).toHaveLength(0);
  });
  it('物語を待つのは、結びの舞台と高地の街だけ', () => { expect(TOWNS.filter((t) => !S.townReady(t.id, 1)).map((t) => t.id).sort()).toEqual(['castle', 'cloud', 'dusk']); expect(TOWNS.every((t) => S.townReady(t.id, 5))).toBe(true); });
  it('盤を8割めくって新しい段を果たすと、道でも見つかる。急いだときは見つからない', () => { const go = (all: boolean) => { const g = G.newGame('noa'); G.depart(g, W.siteTale('fort:0', 1)); g.trip!.cells.forEach((c, i) => { c.seen = all || i < 4; }); const r = G.finish(g); g.reward = null; return { g, r }; }; const a = go(true); expect(a.r.found!.t).toBe('site'); expect(W.sitesAt(a.g, 'fort').map((x) => x.id)).toContain(a.r.found!.id); expect(go(false).r.found).toBeUndefined(); });
  it('クエストで名の出た場所は、地図に書きこまれる', () => { for (const t of TOWNS) for (let i = 0; i < 3; i++) { const g = G.newGame('noa'); g.at = t.id; g.sagas[t.id] = i; const q = Q.takeSaga(g, t.id)!; const x = Q.siteOfQuest(q); if (x) expect(W.sitesAt(g, x.at).map((y) => y.id), q.title).toContain(x.id); } });
});
describe('広がる世界', () => {
  it('聞いていない土地の品や街は、店にもクエストにも出ない', () => { for (let s = 1; s < 40; s++) { setRandom(mulberry32(s)); const g = G.newGame('noa'); g.day = s; const all = G.townsOpen(g); Q.pinUp(g, 3, all); for (const id of W.onSale(g)) expect(TOWN[WARE[id]!.town]!.land).toBe('west'); for (const q of Object.values(g.posts).flat()) if (q.ware) expect(TOWN[WARE[q.ware]!.town]!.land).toBe('west'); } });
  it('見つけた場所は、どの街でも名前が重ならず、盤がつくれ、いつも同じ形で出る', () => {
    for (const t of TOWNS) { const names = new Set<string>(); for (let i = 0; i < 20; i++) { const x = S.siteOf(`wild:abc:${t.id}:${i}`)!; expect(names.has(x.name), x.name).toBe(false); names.add(x.name); expect(x.name + x.what + x.desc).not.toMatch(/undefined|NaN/); if (x.lead) expect(FOES[x.lead]).toBeTruthy(); if (i < 4) { const k = W.siteTale(x.id, 1 + i * 2); expect(makeTrip(k).cells.length).toBeGreaterThan(12); expect(medalsOf(k)).toHaveLength(3); expect(k.land).toContain('の近く'); } } } expect(S.siteOf('wild:zzz:fort:0')!.name + S.siteOf('wild:zzz:fort:1')!.name + S.siteOf('wild:zzz:fort:2')!.name).not.toBe(S.siteOf('wild:abc:fort:0')!.name + S.siteOf('wild:abc:fort:1')!.name + S.siteOf('wild:abc:fort:2')!.name); for (const bad of ['wild:abc:nowhere:1', 'far:abc:0:1', 'far:abc:1:6', 'x', 'wild:abc:fort:-1']) expect(S.siteOf(bad), bad).toBeUndefined();
  });
  it('果ての地は終わりなくつづき、遠いほど手ごわい。すみずみまで果たすと隊が強くなる', () => {
    const g = G.newGame('noa'); expect(S.farOpen(g)).toBe(0); expect(S.farReady(g)).toBe(true); S.hear(g, 'far:1'); let was = 0;
    for (let k = 1; k <= 20; k++) { expect(S.farOpen(g)).toBe(k); const l = S.farSites(g, k); expect(new Set(l.map((x) => x.name)).size).toBe(6); expect(l[5]!.kind).toBe('boss'); expect(S.farName(g, k)).not.toMatch(/undefined|NaN/); const t = W.siteTale(l[5]!.id, 1); expect(t.power!).toBeGreaterThan(was); was = t.power!; expect(t.land).toBe(S.farName(g, k)); expect(makeTrip(t).cells.length).toBeGreaterThan(12); expect(S.farReady(g)).toBe(false); mark(g, l.slice(0, 1).map((x) => x.id)); expect(S.farReady(g)).toBe(true); S.hear(g, `far:${k + 1}`); } expect(new Set(Array.from({ length: 40 }, (_, i) => S.farName(g, i + 1))).size).toBe(40);
    G.refresh(g); const hp = sheetOf(g.members.noa!).max; expect(S.farHeld(g)).toBe(0); for (let k = 1; k <= 5; k++) mark(g, S.farSites(g, k).map((x) => x.id)); expect(S.farHeld(g)).toBe(5); G.refresh(g); expect(sheetOf(g.members.noa!).max).toBeGreaterThan(hp); const r = win(g, S.farSites(g, 2)[0]!.id); expect(g.at).toBe(S.FAR_TOWN); expect(WARE[r.site!.ware]).toBeTruthy();
  });
  it('地図の印は、街にもほかの印にも重ならない', () => { const near = (a: number[], b: number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!); const at = [...S.SITES, ...TOWNS.flatMap((t) => [0, 1, 2, 3].map((i) => S.siteOf(`wild:abc:${t.id}:${i}`)!))].map((x) => ({ x, p: S.spotOf(x) })); for (const a of at) { expect(a.p[0], a.x.id).toBeGreaterThan(8); expect(a.p[0]).toBeLessThan(S.MAP_W - 8); expect(a.p[1]).toBeGreaterThan(8); expect(a.p[1]).toBeLessThan(S.MAP_H - 8); for (const t of TOWNS) expect(near(a.p, [t.x, t.y]), `${a.x.id}-${t.id}`).toBeGreaterThan(17); } const fixed = at.filter((a) => a.x.n === undefined); for (const a of fixed) for (const b of fixed) if (a !== b) expect(near(a.p, b.p), `${a.x.id}-${b.x.id}`).toBeGreaterThan(11); });
  it('セーブしても同じ世界がもどる。前の版のセーブでは、開いていた土地と場所がそのまま残る', () => { const g = G.newGame('noa'); mark(g, ['fort:0', `wild:${g.seed}:fort:0`, `far:${g.seed}:1:2`]); const r = G.revive(JSON.parse(JSON.stringify(g)))!; expect(r.seed).toBe(g.seed); expect(r.sites).toEqual(g.sites); F.ask(r, 'fort:0', P, 1); const again = G.revive(JSON.parse(JSON.stringify(r)))!; expect([again.heard, again.folk, again.spoke]).toEqual([r.heard, r.folk, r.spoke]); const old = JSON.parse(JSON.stringify(g)); delete old.seed; delete old.heard; delete old.folk; delete old.spoke; old.sites = { 'fort:0': { lv: 4, n: 4, stars: 2, seen: 1 }, 'wild:x:nope:1': { lv: 2 } }; const o = G.revive(old)!; expect(o.seed).toMatch(/^[a-z0-9]{3}$/); expect(Object.keys(o.sites)).toEqual(['fort:0']); expect(W.sitesAt(o, 'fort')).toHaveLength(4); mark(g, S.SITES.slice(0, 24).map((x) => x.id)); const big = JSON.parse(JSON.stringify(g)); delete big.heard; const b = G.revive(big)!; expect(G.townsOpen(b)).toHaveLength(16); expect(S.farOpen(b)).toBe(1); });
});

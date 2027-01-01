import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import * as G from '../src/saga/game';
import * as W from '../src/saga/towns';
import * as S from '../src/saga/sites';
import * as Q from '../src/saga/quests';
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

describe('広がる世界', () => {
  it('はじめは西の辺境だけ。冒険地を果たすごとに、外の土地がひらけて街へ行ける', () => {
    const g = G.newGame('noa'); expect(S.REGIONS.filter((r) => S.regionOpen(g, r.id)).map((r) => r.id)).toEqual(['west']); expect(S.nextLand(g)).toEqual({ name: '北の氷原', left: 3 }); expect(G.moveTo(g, 'frost')).toBe(false);
    win(g, 'fort:0'); win(g, 'fort:1'); const r = win(g, 'ferry:0'); expect(r.site!.spread.lands.map((x) => x.name)).toEqual(['北の氷原']); expect(G.townsOpen(g)).toEqual(expect.arrayContaining(['frost', 'whale'])); expect(G.moveTo(g, 'frost')).toBe(true); expect(win(g, 'fort:0').site!.spread.lands).toEqual([]);
    for (const t of TOWNS) { expect(S.REGION[t.land], t.id).toBeTruthy(); expect(PLACES[t.id], t.id).toBeTruthy(); expect(W.sitesOf(t.id)).toHaveLength(3); }
  });
  it('ひらけていない土地の品や街は、店にもクエストにも出ない', () => { for (let s = 1; s < 40; s++) { setRandom(mulberry32(s)); const g = G.newGame('noa'); g.day = s; const all = G.townsOpen(g); Q.pinUp(g, 3, all); for (const id of W.onSale(g)) expect(TOWN[WARE[id]!.town]!.land).toBe('west'); for (const q of Object.values(g.posts).flat()) if (q.ware) expect(TOWN[WARE[q.ware]!.town]!.land).toBe('west'); } });
  it('街のまわりを歩くほど、新しい場所がいくらでも見つかる', () => {
    const g = G.newGame('noa'); expect(W.sitesAt(g, 'fort')).toHaveLength(3); win(g, 'fort:0'); const r = win(g, 'fort:0'); expect(r.site!.spread.found).toHaveLength(1); const list = W.sitesAt(g, 'fort'); expect(list).toHaveLength(4); expect(list[3]!.name).toBe(r.site!.spread.found[0]); win(g, list[3]!.id); expect(g.at).toBe('fort'); expect(g.sites[list[3]!.id]!.lv).toBe(1);
    for (let i = 0; i < 60; i++) { const before = S.wildCount(g, 'fort'); const left = S.wildLeft(g, 'fort'); const id = W.sitesAt(g, 'fort').find((x) => (g.sites[x.id]?.lv ?? 0) < W.SITE_TOP)!.id; g.sites[id] = { lv: (g.sites[id]?.lv ?? 0) + 1, n: 1, stars: 1, seen: 1 }; expect(S.wildCount(g, 'fort') - before).toBe(left === 1 ? 1 : 0); } expect(W.sitesAt(g, 'fort').length).toBeGreaterThan(20);
  });
  it('見つけた場所は、どの街でも名前が重ならず、盤がつくれ、いつも同じ形で出る', () => {
    for (const t of TOWNS) { const names = new Set<string>(); for (let i = 0; i < 20; i++) { const x = S.siteOf(`wild:abc:${t.id}:${i}`)!; expect(names.has(x.name), x.name).toBe(false); names.add(x.name); expect(x.name + x.what + x.desc).not.toMatch(/undefined|NaN/); if (x.lead) expect(FOES[x.lead]).toBeTruthy(); if (i < 4) { const k = W.siteTale(x.id, 1 + i * 2); expect(makeTrip(k).cells.length).toBeGreaterThan(12); expect(medalsOf(k)).toHaveLength(3); expect(k.land).toContain('の近く'); } } } expect(S.siteOf('wild:zzz:fort:0')!.name + S.siteOf('wild:zzz:fort:1')!.name + S.siteOf('wild:zzz:fort:2')!.name).not.toBe(S.siteOf('wild:abc:fort:0')!.name + S.siteOf('wild:abc:fort:1')!.name + S.siteOf('wild:abc:fort:2')!.name); for (const bad of ['wild:abc:nowhere:1', 'far:abc:0:1', 'far:abc:1:6', 'x', 'wild:abc:fort:-1']) expect(S.siteOf(bad), bad).toBeUndefined();
  });
  it('果ての地は終わりなくつづき、遠いほど手ごわい。すみずみまで果たすと隊が強くなる', () => {
    const g = G.newGame('noa'); expect(S.farOpen(g)).toBe(0); mark(g, S.SITES.slice(0, S.FAR_NEED).map((x) => x.id)); expect(S.farOpen(g)).toBe(1); let was = 0;
    for (let k = 1; k <= 20; k++) { expect(S.farOpen(g)).toBe(k); const l = S.farSites(g, k); expect(new Set(l.map((x) => x.name)).size).toBe(6); expect(l[5]!.kind).toBe('boss'); expect(S.farName(g, k)).not.toMatch(/undefined|NaN/); const t = W.siteTale(l[5]!.id, 1); expect(t.power!).toBeGreaterThan(was); was = t.power!; expect(t.land).toBe(S.farName(g, k)); expect(makeTrip(t).cells.length).toBeGreaterThan(12); mark(g, l.slice(0, 3).map((x) => x.id)); } expect(new Set(Array.from({ length: 40 }, (_, i) => S.farName(g, i + 1))).size).toBe(40);
    G.refresh(g); const hp = sheetOf(g.members.noa!).max; expect(S.farHeld(g)).toBe(0); for (let k = 1; k <= 5; k++) mark(g, S.farSites(g, k).map((x) => x.id)); expect(S.farHeld(g)).toBe(5); G.refresh(g); expect(sheetOf(g.members.noa!).max).toBeGreaterThan(hp); const r = win(g, S.farSites(g, 2)[0]!.id); expect(g.at).toBe(S.FAR_TOWN); expect(WARE[r.site!.ware]).toBeTruthy();
  });
  it('地図の印は、街にもほかの印にも重ならない', () => { const near = (a: number[], b: number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!); const at = [...S.SITES, ...TOWNS.flatMap((t) => [0, 1, 2, 3].map((i) => S.siteOf(`wild:abc:${t.id}:${i}`)!))].map((x) => ({ x, p: S.spotOf(x) })); for (const a of at) { expect(a.p[0], a.x.id).toBeGreaterThan(8); expect(a.p[0]).toBeLessThan(S.MAP_W - 8); expect(a.p[1]).toBeGreaterThan(8); expect(a.p[1]).toBeLessThan(S.MAP_H - 8); for (const t of TOWNS) expect(near(a.p, [t.x, t.y]), `${a.x.id}-${t.id}`).toBeGreaterThan(17); } const fixed = at.filter((a) => a.x.n === undefined); for (const a of fixed) for (const b of fixed) if (a !== b) expect(near(a.p, b.p), `${a.x.id}-${b.x.id}`).toBeGreaterThan(11); });
  it('セーブしても同じ世界がもどる。種の無い前の版のセーブにも、世界が足される', () => { const g = G.newGame('noa'); mark(g, ['fort:0', `wild:${g.seed}:fort:0`, `far:${g.seed}:1:2`]); const r = G.revive(JSON.parse(JSON.stringify(g)))!; expect(r.seed).toBe(g.seed); expect(r.sites).toEqual(g.sites); const old = JSON.parse(JSON.stringify(g)); delete old.seed; old.sites = { 'fort:0': { lv: 4, n: 4, stars: 2, seen: 1 }, 'wild:x:nope:1': { lv: 2 } }; const o = G.revive(old)!; expect(o.seed).toMatch(/^[a-z0-9]{3}$/); expect(Object.keys(o.sites)).toEqual(['fort:0']); expect(W.sitesAt(o, 'fort')).toHaveLength(4); });
});

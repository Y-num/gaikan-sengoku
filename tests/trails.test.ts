import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import * as G from '../src/saga/game';
import * as S from '../src/saga/sites';
import * as F from '../src/saga/folk';
import * as R from '../src/saga/trails';
import { YARN, confide, joinYarn } from '../src/saga/yarn';
import { siteTale } from '../src/saga/towns';
import { HEROES } from '../src/saga/tales';
import { PLACES } from '../src/saga/places';
import { TOWN, TOWNS } from '../src/saga/wares';
import { hourOf } from '../src/saga/fair';
import { mulberry32, setRandom } from '../src/saga/rng';
import type { Game } from '../src/saga/types';

beforeEach(() => setRandom(mulberry32(9))); afterAll(() => setRandom(null));
/** 世界に広がった数。話だけで増えてよいのは、賞金首や伝説のありかだけ */
const world = (g: Game) => g.heard.filter((id) => TOWN[id] || S.SITE[id] || /^(wild|far):/.test(id)).sort();
const show = (g: Game) => { const l: R.Trail[] = []; for (let x = R.nextTrail(g); x; x = R.nextTrail(g)) { R.findBy(g, x); l.push(x); } return l; };

describe('街と冒険地の見つかり方', () => {
  it('どの街にも名所にも、そこだけのきっかけがある。話も場面も、1つも重ならない', () => {
    const to = new Set([...R.TRAILS.map((x) => x.to), ...Object.values(R.VIEW).flat()]); for (const t of TOWNS) { expect(to, t.id).toContain(t.id); for (const i of [1, 2]) expect(R.TRAILS.filter((x) => x.to === `${t.id}:${i}`), `${t.id}:${i}`).toHaveLength(1); }
    for (const k of ['id', 'say', 'text'] as const) expect(new Set(R.TRAILS.map((x) => x[k])).size).toBe(R.TRAILS.length);
    for (const t of TOWNS) { const l = R.TRAILS.filter((x) => x.at === t.id); expect(l.length, t.id).toBeGreaterThanOrEqual(3); expect(new Set(l.map((x) => x.on)).size, t.id).toBeGreaterThanOrEqual(Math.min(3, l.length - 1)); }
    for (const x of R.TRAILS) { expect(x.on).toMatch(/^(pick|trade|smithed|quest|inn|chest|rest|wins|cross|survey|lose|hold|slay:\w+|site:\w+:\d|hour:[a-z|]+)$/); expect(x.say + x.text).not.toMatch(/あと\d+か所/); if (x.on.startsWith('site:')) expect(S.SITE[x.on.slice(5)]!.at).toBe(x.at); } expect(PLACES.fort!.foes).toContain('wolf');
    expect(Object.keys(R.VIEW).sort()).toEqual(S.SITES.filter((x) => x.kind === 'reach').map((x) => x.id).sort());
  });
  it('だれと何を話しても、地図の街や冒険地は増えない', () => {
    const words = ['よその街に行きたい', '近くに何かある？', '竜のいる所は？', 'お宝のある所', '果ての地のうわさは？'].map((s) => F.readWish(s)!);
    for (const f of F.FOLK) for (const k of [0, 1] as const) { const g = G.newGame('noa'); S.hear(g, f.at); g.at = f.at; const was = world(g); for (const w of words) { g.day++; F.ask(g, f.id, w, 6); } joinYarn(g, f.id, k, 6); g.day++; confide(g, f.id, 6); expect(world(g), f.id).toEqual(was); }
    for (const x of Object.values(YARN)) for (const w of x.ways) if (w.get.lead) expect(R.TRAILS.some((t) => t.to === w.get.lead)).toBe(true);
  });
  it('きっかけの出来事は、その街でだけ起きる。見つかるのは1度きり', () => {
    const g = G.newGame('noa'); g.at = 'ferry'; expect(R.notice(g, 'pick', 1)).toBe(0); g.at = 'fort'; expect(R.notice(g, 'pick', 1)).toBe(1); expect(R.notice(g, 'pick', 1)).toBe(0); expect(S.knows(g, 'ferry')).toBe(false); expect(show(g).map((x) => x.to)).toEqual(['ferry']); expect(S.knows(g, 'ferry')).toBe(true); expect(R.notice(g, 'pick', 1)).toBe(0);
    g.at = 'mine'; expect(R.notice(g, 'lose', 1)).toBe(0); expect(R.notice(g, 'lose', 4)).toBe(1);
    const h = G.newGame('noa'); h.at = 'gate'; h.goods = { clay: 2 }; const n = () => { R.arrive(h, 1); return show(h).map((x) => x.to); }; expect(n()).not.toContain('oasis'); h.goods.wool = 1; expect(n()).toContain('oasis');
    const c = G.newGame('noa'); c.at = 'port'; for (let i = 0; i < 40 && !S.knows(c, 'cathedral'); i++) { c.day++; R.arrive(c, 1); const l = show(c).map((x) => x.to); expect(l.includes('cathedral')).toBe(hourOf(c) === 'night'); } expect(S.knows(c, 'cathedral')).toBe(true);
  });
  it('気になる話は、地図の街の所に残り、見つけると消える。セーブしても残る', () => {
    const g = G.newGame('noa'); const x = R.rumor(g, 'fort', 1, (y) => y.to === 'fort:2')!; expect(R.rumors(g, 'fort')).toEqual([x]); R.notice(g, 'trade', 1); const b = G.revive(JSON.parse(JSON.stringify(g)))!; expect(R.rumors(b, 'fort')).toEqual([x]); expect(show(b)).toEqual([x]); expect(R.rumors(b, 'fort')).toEqual([]); expect(G.revive(JSON.parse(JSON.stringify(b)))!.heard).toEqual(b.heard);
  });
  it('どの主人公でも、酒場の遊びをせず、川も渡らず、1度もたおれなくても、16の街と48の名所、果ての地まで行ける', () => {
    const skip = ['inn', 'cross', 'lose']; for (const h of HEROES) { const g = G.newGame(h.id); let n = 0; for (; n < 60 && (G.townsOpen(g).length < 16 || S.farOpen(g) < 1); n++) for (const at of G.townsOpen(g)) { g.at = at; S.hear(g, at); g.day++; g.goods = { wool: 1, clay: 1 }; R.arrive(g, 6); for (const x of R.TRAILS) if (x.at === at && !x.on.startsWith('hour') && !skip.includes(x.on) && (!x.on.startsWith('site:') || S.knows(g, x.on.slice(5)) || x.on.endsWith(':0'))) R.notice(g, x.on, 6); show(g); for (const s of S.baseSites(g, at)) for (const to of R.VIEW[s.id] ?? []) if (R.hides(g, to, 6)) S.hear(g, to); } expect(G.townsOpen(g), h.id).toHaveLength(16); expect(S.farOpen(g)).toBe(1); expect(n, h.id).toBeLessThan(40); }
  });
  it('歩きつくすと、名もない場所が見つかる。酒場の勝ちが要る名所も、いつかは見つかる', () => {
    const g = G.newGame('noa'); g.at = 'fort'; for (let i = 1; i <= 7; i++) { G.depart(g, siteTale('fort:0', i)); g.trip!.cells.forEach((c) => { c.seen = true; }); const r = G.finish(g); g.reward = null; expect(r.found, `${i}`).toBeTruthy(); } for (const id of ['fort:1', 'fort:2']) expect(S.knows(g, id)).toBe(true); expect(S.wildsOf(g, 'fort').length).toBeGreaterThanOrEqual(3);
  });
});

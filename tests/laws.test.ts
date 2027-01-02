import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import * as G from '../src/saga/game';
import * as W from '../src/saga/towns';
import * as S from '../src/saga/sites';
import * as F from '../src/saga/folk';
import * as T from '../src/saga/trip';
import { LORE } from '../src/saga/lore';
import { YARN, confide, joinYarn, shutRoad, yarnReady } from '../src/saga/yarn';
import { lawMark, lawTurn } from '../src/saga/laws';
import { KINDS } from '../src/saga/kinds';
import { WARE } from '../src/saga/wares';
import { makeTrip, steps } from '../src/saga/board';
import { HEROES } from '../src/saga/tales';
import { TOWNS } from '../src/saga/wares';
import { mulberry32, setRandom } from '../src/saga/rng';
import { run, setAim } from './auto';
import type { Game } from '../src/saga/types';

beforeEach(() => setRandom(mulberry32(11))); afterAll(() => setRandom(null));
const out = (g: Game, id: string) => { G.depart(g, W.siteTale(id, 1)); return g.trip!; };
const open = (t: NonNullable<Game['trip']>) => { const d = steps(t.cells, t.at); return t.cells.filter((c) => c.kind === 'goal' || c.chest?.loot.t === 'quest' || (c.kind === 'lamp' && !c.done)).every((c) => d.has(c.id)); };

describe('冒険地の決まり', () => {
  it('48か所すべてに中身があり、入口・出来事・後日談は1つも重ならない。同じ街で決まりも重ならない', () => {
    expect(Object.keys(LORE).sort()).toEqual(S.SITES.map((x) => x.id).sort()); const l = Object.values(LORE); for (const f of [(x: (typeof l)[0]) => x.open, (x: (typeof l)[0]) => x.after, (x: (typeof l)[0]) => x.event.title, (x: (typeof l)[0]) => x.event.lines[0]![1]]) expect(new Set(l.map(f)).size).toBe(48); for (const t of TOWNS) expect(new Set([0, 1, 2].map((i) => LORE[`${t.id}:${i}`]!.law.id)).size, t.id).toBe(3);
    for (const [id, x] of Object.entries(LORE)) { for (const c of x.event.choices) { expect(KINDS[c.kind], id).toBeTruthy(); expect(c.ok && c.ng).toBeTruthy(); } if (x.gift.ware) expect(WARE[x.gift.ware[0]], id).toBeTruthy(); } for (const [id, y] of Object.entries(YARN)) for (const d of [y.ways[0].get, y.ways[1].get, y.gift]) if (d.ware) expect(WARE[d.ware[0]], id).toBeTruthy();
  });
  it('決まりを仕込んでも、目的地・灯・探し物へ必ず着ける。潮が満ちても、引けば着ける', () => { for (const s of S.SITES) for (let i = 0; i < 3; i++) { const t = makeTrip(W.siteTale(s.id, 1 + i * 3)); expect(t.law, s.id).toBeTruthy(); expect(lawMark(t)!.name).toBeTruthy(); const d = steps(t.cells, 0); for (const c of t.cells) if (c.kind === 'goal') expect(d.has(c.id), s.id).toBe(true); } });
  it('潮は決まったターンで満ち引きする。目的地や灯は沈まず、引けば必ず着ける', () => { const g = G.newGame('noa'); const t = out(g, 'ferry:0'); const low = t.law!.at; expect(low.length).toBeGreaterThan(2); expect(open(t)).toBe(true); t.tokens = []; T.tick(g, 6); expect(low.some((id) => !t.cells[id]!.block!.open)).toBe(true); expect(t.cells.filter((c) => c.kind === 'goal' || c.kind === 'lamp').every((c) => !c.block)).toBe(true); T.tick(g, 6); expect(open(t)).toBe(true); expect(t.law!.at.every((id) => t.cells[id]!.block!.open)).toBe(true); });
  it('値のついた箱は、払うか、かっぱらう。払わずには開かない', () => { const g = G.newGame('noa'); const t = out(g, 'port:0'); const c = t.cells.find((x) => x.chest)!; expect(t.cells.filter((x) => x.chest && !x.isle).every((x) => x.chest!.price! > 0)).toBe(true); t.at = c.id; g.gold = 0; expect(T.buyBox(g)).toBeNull(); const was = c.chest!.price!; T.nabBox(g, 'miss', 'noa'); expect(c.chest!.price!).toBeGreaterThan(was); T.nabBox(g, 'good', 'noa'); expect(c.chest!.open).toBe(true); });
  it('逃げる主は近づくと身をひるがえし、4度で足が止まる。眠る主は、さわぐと起きる', () => {
    const g = G.newGame('noa'); const t = out(g, 'ferry:1'); const k = t.tokens.find((x) => x.boss)!; delete t.door; t.tokens = [k]; for (let i = 0; i < 30 && t.law!.c < 4; i++) { const d = steps(t.cells, k.at); const c = t.cells.find((x) => d.get(x.id) === 1 && !x.block); if (c) t.at = c.id; lawTurn(g, t); } expect(t.law!.c).toBeGreaterThan(0);
    const h = G.newGame('noa'); const u = out(h, 'mine:1'); const b = u.tokens.find((x) => x.boss)!; expect(b.weak).toBe(true); u.wins = 3; lawTurn(h, u); expect(b.weak).toBe(false);
  });
  it('暗がりに沈んだマスも、果たしたときには歩いたぶんに数える', () => { const g = G.newGame('noa'); const t = out(g, 'forest:0'); t.cells.forEach((c) => { c.seen = true; }); t.tokens = []; T.tick(g, 1); expect(t.cells.some((c) => !c.seen)).toBe(true); const r = G.finish(g); expect(g.sites['forest:0']!.seen).toBe(1); expect(r.gots.length).toBeGreaterThan(0); });
  it('決まりの様子はセーブに残り、壊れた記録は捨てる', () => { const g = G.newGame('noa'); out(g, 'ferry:0'); const r = G.revive(JSON.parse(JSON.stringify(g)))!; expect(r.trip!.law).toEqual(g.trip!.law); const x = JSON.parse(JSON.stringify(g)); x.trip.law = { n: 'a' }; x.trip.tale.law = { id: 'zzz' }; x.flask = [{ id: 'nope' }, 3]; const q = G.revive(x)!; expect(q.trip!.law).toBeUndefined(); expect(q.trip!.tale.law).toBeUndefined(); expect(q.flask).toBeUndefined(); });
  it('名もない場所にも、いろいろな決まりがある', () => { const s = new Set<string>(); for (const t of TOWNS) for (let i = 0; i < 12; i++) s.add(W.siteTale(`wild:abc:${t.id}:${i}`, 1).law!.id); expect(s.size).toBeGreaterThan(12); });
  it('どの決まりの場所も、自動プレイが最後まで進められる', () => { setAim(0.4); for (const s of S.SITES) { const g = G.newGame('noa'); for (const m of Object.values(g.members)) { m.hp = 400; } expect(['ok', 'dead', 'time'], s.id).toContain(run(g, { ...W.siteTale(s.id, 1), rank: 1, power: 0.5 })); } }, 60000);
});

describe('世界のひらき方', () => {
  it('冒険地を果たすと、まわりの場所が見え、鍵となる場所からは、よその街への道がひらく', () => { const g = G.newGame('noa'); const go = (id: string) => { out(g, id); const r = G.finish(g); g.reward = null; return r; }; const a = go('fort:0'); expect(W.sitesAt(g, 'fort').map((x) => x.id)).toEqual(expect.arrayContaining(['fort:1', 'fort:2'])); expect(a.gots.filter((x) => x.tag === '新しい場所')).toHaveLength(2); const b = go('fort:1'); expect(b.gots.some((x) => x.tag === '道がひらけた')).toBe(true); for (const id of ['ferry', 'forest', 'gate', 'reef']) expect(G.townsOpen(g)).toContain(id); expect(b.gots.some((x) => x.land)).toBe(true); });
  it('冒険だけでも、16の街と果ての地まで行ける。あとから条件のそろう街も、行き止まりにならない', () => { for (const h of HEROES) { const g = G.newGame(h.id); let n = 0; for (; n < 400 && S.farOpen(g) < 3; n++) { g.chapter = Math.min(heroLen(g) - 1, Math.floor(n / 12)); const k = S.farOpen(g); const next = [...(k ? S.farSites(g, k) : []), ...G.townsOpen(g).flatMap((t) => S.sitesOf(t).filter((x) => W.sitesAt(g, t).includes(x)))].find((x) => !g.sites[x.id]) ?? G.townsOpen(g).flatMap((t) => W.sitesAt(g, t)); const to = Array.isArray(next) ? next[n % next.length]! : next; out(g, to.id); G.finish(g); g.reward = null; } expect(S.farOpen(g), h.id).toBe(3); expect(G.townsOpen(g)).toHaveLength(16); } });
});
const heroLen = (g: Game) => G.heroOf(g).tales.length;

describe('街の人の出来事', () => {
  it('48人に1つずつ。場面も、選べることも、手に入る品の由来も重ならない', () => { expect(Object.keys(YARN).sort()).toEqual(F.FOLK.map((x) => x.id).sort()); const l = Object.values(YARN); expect(new Set(l.map((x) => x.scene)).size).toBe(48); expect(new Set(l.map((x) => x.keep)).size).toBe(48); expect(new Set(l.flatMap((x) => x.ways.map((w) => w.text))).size).toBe(96); expect(new Set(l.flatMap((x) => x.ways.map((w) => w.label))).size).toBeGreaterThan(90); for (const f of F.FOLK) expect(YARN[f.id]!.ways.some((w) => w.get.road), f.id).toBe(f.know === 'road'); });
  it('関わり方で結果が変わり、1度きり。日をあらためると打ち明け話が聞ける', () => {
    for (const f of F.FOLK) for (const k of [0, 1] as const) { const g = G.newGame('noa'); S.hear(g, f.at); g.at = f.at; expect(yarnReady(g, f.id, 5), f.id).toBe(true); const r = joinYarn(g, f.id, k, 5); expect(r.got.length, `${f.id}${k}`).toBeGreaterThan(0); for (const x of r.got) expect(x.tag + x.name + (x.text ?? '')).not.toMatch(/undefined|NaN/); expect(yarnReady(g, f.id, 5)).toBe(false); expect(F.canDeep(g, f.id)).toBe(false); g.day++; expect(F.canDeep(g, f.id)).toBe(true); const d = confide(g, f.id, 5); expect(d.lines[0]).toContain(f.deep); expect(d.got.length).toBeGreaterThan(0); g.day++; expect(F.canDeep(g, f.id)).toBe(false); const b = G.revive(JSON.parse(JSON.stringify(g)))!; expect(yarnReady(b, f.id, 5)).toBe(false); }
  });
  it('道の話は、ひらける街がないうちは始まらない', () => { const g = G.newGame('noa'); for (const t of TOWNS) if (!['castle', 'cloud', 'dusk'].includes(t.id)) S.hear(g, t.id); expect(shutRoad(g, 'mine:1', 1)).toBeTruthy(); expect(yarnReady(g, 'mine:1', 1)).toBe(false); expect(yarnReady(g, 'mine:1', 5)).toBe(true); S.hear(g, 'castle'); expect(joinYarn(g, 'mine:1', 0, 5).text).toContain('前にも来た街'); });
});

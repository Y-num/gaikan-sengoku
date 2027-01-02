import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import * as G from '../src/saga/game';
import * as V from '../src/saga/tavern';
import * as S from '../src/saga/sites';
import * as W from '../src/saga/towns';
import * as F from '../src/saga/folk';
import { TOWNS, WARE } from '../src/saga/wares';
import { FOES } from '../src/saga/foes';
import { mulberry32, setRandom } from '../src/saga/rng';
import type { Game } from '../src/saga/types';

beforeEach(() => setRandom(mulberry32(9))); afterAll(() => setRandom(null));
const talk = (g: Game, n: number) => { g.members[g.hero]!.know.talk = n as 1; g.members[g.hero]!.board = g.members[g.hero]!.board.map((p) => (p?.kind === 'talk' ? null : p)); expect(V.talkOf(g)).toBe(n); };
const hear = (g: Game, t: V.Topic, v: number) => V.TELL[t](g, v, undefined);
const win = (g: Game, id: string) => { G.depart(g, W.siteTale(id, W.siteLv(g, id))); const r = G.finish(g); g.reward = null; return r; };

describe('酒場', () => {
  it('どの街にも酒場があり、話術が高いほど話の価値が上がる', () => {
    for (const t of TOWNS) expect(V.INNS[t.id]).toBeTruthy(); expect(new Set(TOWNS.map((t) => V.INNS[t.id]!.name)).size).toBe(TOWNS.length); const v = [0, 1, 2, 3, 4, 5, 6].map((n) => V.valueAt(n)); expect(v).toEqual([...v].sort()); expect(v[0]).toBe(1); expect(v[6]).toBe(5);
  });
  it('遊ぶほど話術がきたえられ、段が上がる', () => { const g = G.newGame('noa'); talk(g, 0); let up: string | null = null; for (let i = 0; i < 12 && !up; i++) up = V.train(g, 'miss'); expect(up).toContain('1段'); expect(V.talkOf(g)).toBe(1); });
  it('もうけ話は、よその街の買い値を本当に上げる。価値が高いほど大きい', () => {
    const gain = (v: number) => { const g = G.newGame('noa'); g.seed = 'abc'; ['ferry', 'forest', 'gate'].forEach((t) => S.hear(g, t)); const r = hear(g, 'trade', v); const [k, up] = Object.entries(g.market)[0]!; const [t, w] = k.split(':') as [string, string]; expect(r.show!.id).toBe(t); expect(WARE[w]).toBeTruthy(); return up; }; expect(gain(5)).toBeGreaterThan(gain(1));
  });
  it('下調べは次の1回の盤を明るくし、果たすと消える', () => {
    const g = G.newGame('noa'); const go = (v: number) => { if (v) V.tipSite(g, 'fort:0', v); G.depart(g, W.siteTale('fort:0', 1)); return g.trip!; }; const box = (t: NonNullable<Game['trip']>) => t.cells.filter((c) => c.kind === 'chest');
    let t = go(1); expect(box(t).every((c) => c.seen)).toBe(true); t = go(3); expect(t.cells.filter((c) => c.kind === 'lamp' || c.kind === 'goal').every((c) => c.seen)).toBe(true); expect(t.cells.every((c) => !c.trap || c.trap.known)).toBe(true); expect(t.tokens.some((k) => k.boss && k.weak)).toBe(false); t = go(5); expect(t.tokens.filter((k) => k.boss).every((k) => k.weak)).toBe(true); expect(JSON.parse(JSON.stringify(G.revive(JSON.parse(JSON.stringify(g)))!.tips))).toEqual({ 'fort:0': 5 }); G.finish(g); expect(g.tips).toEqual({});
  });
  it('賞金首と隠し場は酒場だけで見つかり、はじめて果たすと賞金や品が1度だけ手に入る', () => {
    const g = G.newGame('noa'); const a = hear(g, 'hunt', 4); const id = a.show!.id; expect(S.siteOf(id)).toMatchObject({ inn: 'hunt', v: 4, at: 'fort' }); expect(S.sitesAt(g, 'fort').some((x) => x.id === id)).toBe(false); expect(S.secretsOf(g, 'fort').map((x) => x.id)).toEqual([id]); const r = win(g, id); expect(r.spoil!.gold).toBeGreaterThan(200); expect(r.spoil!.gear!.rar).toBeGreaterThanOrEqual(2); expect(win(g, id).spoil).toBeUndefined();
    const b = hear(g, 'lair', 5); expect(S.siteOf(b.show!.id)!.v).toBe(5); const orb = g.bag.orb; const q = win(g, b.show!.id); expect(q.spoil!.gear!.rar).toBeGreaterThanOrEqual(3); expect(g.bag.orb).toBe(orb + 1);
  });
  it('手がかりが3つそろうと、伝説の品のありかがわかる', () => { const g = G.newGame('noa'); let r = hear(g, 'myth', 3); expect(r.show).toBeUndefined(); for (let i = 0; i < 2; i++) { r = hear(g, 'myth', 3); } expect(S.siteOf(r.show!.id)!.inn).toBe('myth'); expect(g.clues).toBe(0); const q = win(g, r.show!.id); expect(q.spoil!.gear).toMatchObject({ rar: 4 }); expect(q.spoil!.gear!.nick).toBeTruthy(); });
  it('闇市は3日だけひらき、価値が高いほど品がよい', () => { const g = G.newGame('noa'); hear(g, 'den', 5); const d = V.denHere(g)!; expect(d.stock).toHaveLength(4); expect(d.stock.every((w) => w.rar >= 3)).toBe(true); const w = d.stock[0]!; g.gold = 0; expect(V.buyDen(g, w)).toBeNull(); g.gold = V.denPrice(g, w); const got = V.buyDen(g, w)!; expect(g.gold).toBe(0); expect(G.gearOf(g, got.id)).toEqual(got); expect(G.revive(JSON.parse(JSON.stringify(g)))!.den!.stock).toHaveLength(3); g.at = 'ferry'; expect(V.denHere(g)).toBeNull(); g.at = 'fort'; g.day += 3; expect(V.denHere(g)).toBeNull(); });
  it('話術が高いと、街の人からも下調べを聞ける', () => { const g = G.newGame('noa'); talk(g, 0); for (const x of S.sitesOf('fort')) S.hear(g, x.id); const a = F.ask(g, 'fort:0', { t: 'place' }, 1); expect(a.tip!.n).toBe(1); g.day++; talk(g, 4); const r = F.ask(g, 'fort:0', { t: 'place' }, 1); expect(r.tip!.n).toBe(3); expect(g.tips[r.tip!.id]).toBe(3); });
  it('酒場の場所はどれも組み立てられ、同じ名からは同じ形。壊れた記録は捨てる', () => {
    for (const t of TOWNS) for (const k of ['hunt', 'lair', 'myth'] as const) { const names = new Set<string>(); for (let i = 0; i < 14; i++) { const id = S.innId(k, 'zz9', t.id, 1 + (i % 5), i); const x = S.siteOf(id)!; names.add(x.name); expect(V.prizeText(x)).toBeTruthy(); const tale = W.siteTale(id, 1); if (x.kind === 'boss') expect(FOES[x.lead!]).toBeTruthy(); expect(tale.turns).toBeGreaterThan(20); const p = S.spotOf(x); expect(Number.isFinite(p[0] + p[1])).toBe(true); } expect(names.size).toBe(14); }
    const g = G.newGame('noa'); const x = JSON.parse(JSON.stringify(g)); x.tips = { nope: 3, 'fort:0': 99 }; x.clues = 'a'; x.den = { at: 'moon', till: 9 }; x.inn = { fort: 3 }; x.heard.push('hunt:a:moon:1:1', 'hunt:a:fort:9:1'); const r = G.revive(x)!; expect(r.tips).toEqual({ 'fort:0': 5 }); expect(r.clues).toBe(0); expect(r.den).toBeNull(); expect(r.inn).toEqual({}); expect(r.heard).toEqual(['fort']); const y = JSON.parse(JSON.stringify(g)); for (const k of ['tips', 'clues', 'den', 'inn']) delete y[k]; expect(G.revive(y)).toMatchObject({ tips: {}, clues: 0, den: null, inn: {} });
  });
});

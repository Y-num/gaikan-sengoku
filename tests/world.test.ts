import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import * as G from '../src/saga/game';
import * as W from '../src/saga/towns';
import { SHOP_TOP, TOWN, TOWNS, TRUST_AT, WARES, roadOf } from '../src/saga/wares';
import * as Q from '../src/saga/quests';
import { HEROES } from '../src/saga/tales';
import { FOES } from '../src/saga/foes';
import { MEDALS, medalsOf } from '../src/saga/medals';
import { BONDS, bondsNow } from '../src/saga/bonds';
import { NAMES, PEOPLE, PERSON } from '../src/saga/people';
import { DRAPE, FOLK_SPRITES, MADE_SPRITE, PIXEL_SPRITES, SEATS } from '../src/three/pixelSprite';
import { FOLK } from '../src/three/townView';
import { ACT_FRAMES, rigOf, type Act } from '../src/three/pixelRig';
import { warpOf } from '../src/three/gait';
import { MONSTERS, SEAT } from '../src/three/monsters';
import { BEASTS } from '../src/saga/cells';
import { CHARACTER_ART } from '../src/three/portrait';
import { MOD, MODS, WEAR } from '../src/saga/gear';
import { HONORS, blank, count, peak, readMeta, settleHonors } from '../src/saga/meta';
import { sheetOf } from '../src/saga/grow';
import { makeTrip } from '../src/saga/board';
import { SLABS, slabAt } from '../src/saga/depths';
import { mulberry32, setRandom } from '../src/saga/rng';
import type { Game } from '../src/saga/types';

beforeEach(() => setRandom(mulberry32(9))); afterAll(() => setRandom(null));
const copy = (g: Game) => G.revive(JSON.parse(JSON.stringify(g)))!;
const clear = (g: Game) => { const t = g.trip!; t.cells.forEach((c) => { c.seen = true; }); return G.finish(g); };

describe('地図と街', () => {
  it('どの主人公の街からも、道をたどってすべての街へ着ける', () => { for (const h of HEROES) for (const t of TOWNS) expect(roadOf(h.start, t.id), t.id).toBeLessThan(6); for (const t of TOWNS) { for (const r of t.roads) expect(TOWN[r]!.roads, `${t.id}-${r}`).toContain(t.id); for (const m of [...t.brand, t.pride]) expect(MOD[m.id], m.id).toBeTruthy(); } for (const w of WARES) expect(MOD[w.mod]).toBeTruthy(); });
  it('物語の向かう街には、いつでも行ける。冒険に出ると、その街へ移る', () => { const g = G.newGame('noa'); expect(G.townPlace(g).id).toBe('fort'); for (const h of HEROES) for (let c = 0; c < 5; c++) { const x = G.newGame(h.id); x.chapter = c; expect(G.townsOpen(x)).toContain(G.mainTale(x)!.place); } expect(G.moveTo(g, 'castle')).toBe(false); expect(G.moveTo(g, 'ferry')).toBe(false); g.heard.push('ferry'); expect(G.moveTo(g, 'ferry')).toBe(true); G.depart(g, W.siteTale('fort:0', 1)); expect(g.at).toBe('fort'); expect(G.rewind(g).at).toBe('ferry'); });
  it('作る街で買って遠くで売るともうかり、同じ街では損をする。売るほど値が下がる', () => { for (const w of WARES) { const g = G.newGame('noa'); g.gold = 9999; g.at = w.town; const buy = W.buyRate(g, w.id); expect(W.sellRate(g, w.id)).toBeLessThan(buy); expect(W.buyWare(g, w.id)).toBe('ok'); expect(W.buyWare(g, w.id)).toBe('ok'); const far = TOWNS.filter((t) => t.id !== w.town).sort((a, b) => W.rateOf(g, w.id, b.id) - W.rateOf(g, w.id, a.id))[0]!; g.at = far.id; const a = W.sellWare(g, w.id)!; const b = W.sellWare(g, w.id)!; expect(a.gain, w.id).toBeGreaterThan(0); expect(b.got).toBeLessThanOrEqual(a.got); expect(g.goods[w.id]).toBeUndefined(); expect(W.trustOf(g)).toBeGreaterThan(0); } });
  it('同じ街で売り買いをくり返しても、お金は増えない', () => { const g = G.newGame('noa'); g.gold = 1000; for (let i = 0; i < 30; i++) { W.buyWare(g, 'wool'); W.sellWare(g, 'wool'); } expect(g.gold).toBeLessThan(1000); });
  it('荷車には限りがあり、特産品は持っているだけで隊に効く', () => { const g = G.newGame('noa'); g.gold = 1e6; let n = 0; while (W.buyWare(g, 'wool') === 'ok') n++; expect(n).toBe(W.carryTop(g)); const was = sheetOf(g.members.noa!).max; G.refresh(g); expect(sheetOf(g.members.noa!).max).toBeGreaterThan(was); });
  it('信用がたまると流通レベルが上がり、安く、品がよくなり、鍛えられる段も上がる', () => { const g = G.newGame('noa'); const p = G.price(g, 'salve'); const top = G.forgeTop(g); const n = W.wareLv(g); g.gold = 1e5; let ups = 0; for (let i = 0; i < 99 && W.lvOf(g) < SHOP_TOP; i++) if (W.invest(g).up) ups++; expect(ups).toBe(SHOP_TOP - 1); G.restock(g); expect(G.price(g, 'salve')).toBeLessThan(p); expect(G.forgeTop(g)).toBeGreaterThanOrEqual(top + 2); expect(W.wareLv(g)).toBeGreaterThan(n + 2); const str = sheetOf(g.members.noa!).stats.str; G.refresh(g); expect(sheetOf(g.members.noa!).stats.str).toBeGreaterThan(str); expect(W.invest(g).ok).toBe(false); });
  it('街の刻印は1つだけ押せて、ほかの街で押し直せる', () => { const g = G.newGame('noa'); g.gold = 9999; const w = g.weapons[0]!; expect(G.stamp(g, w.id, 0)).toBe('ware'); W.giveWare(g, 'wool', 2); expect(G.stamp(g, w.id, 1)).toBe('ok'); expect(w.brand!.at).toBe('fort'); expect(g.goods.wool).toBeUndefined(); const mods = w.mods.length; g.at = 'ferry'; W.giveWare(g, 'fish', 2); expect(G.stamp(g, w.id, 0)).toBe('ok'); expect(w.brand!.at).toBe('ferry'); expect(w.mods.length).toBe(mods); expect(copy(g).weapons[0]!.brand).toEqual(w.brand); for (const t of TOWNS) for (const m of t.brand) expect(MODS.some((x) => x.id === m.id)).toBe(true); });
});
describe('何度でも行ける冒険地', () => {
  it('48か所すべてで、9段まで盤がつくれ、果たすたびに段が上がる', () => { expect(W.SITES).toHaveLength(48); for (const s of W.SITES) { if (s.lead) expect(FOES[s.lead], s.lead).toBeTruthy(); let was = 0; for (let lv = 1; lv <= W.SITE_TOP; lv++) { const t = W.siteTale(s.id, lv); expect(t.power! + t.rank).toBeGreaterThan(was); was = t.power! + t.rank; expect(makeTrip(t).cells.length).toBeGreaterThan(12); expect(medalsOf(t)).toHaveLength(3); } } const g = G.newGame('noa'); for (let i = 1; i <= 3; i++) { expect(W.siteLv(g, 'fort:0')).toBe(i); G.depart(g, W.siteTale('fort:0', i)); const r = clear(g); g.reward = null; expect(r.site!.fresh).toBe(true); } G.depart(g, W.siteTale('fort:0', 1)); const again = clear(g); expect(again.site!.fresh).toBe(false); expect(g.sites['fort:0']).toMatchObject({ lv: 3, n: 4 }); expect(g.goods.wool).toBeGreaterThan(4); expect(g.chapter).toBe(0); });
  it('追加の目標は、冒険ごとにいつも同じ3つ。はじめて果たした分だけお金になる', () => { for (const h of HEROES) for (const t of h.tales) { const a = medalsOf(t).map((m) => m.id); expect(a).toHaveLength(3); expect(medalsOf({ ...t }).map((m) => m.id)).toEqual(a); } const g = G.newGame('noa'); G.depart(g, G.mainTale(g)!); const r = clear(g); expect(r.medals.fresh.length).toBe((g.medals.n1 ?? []).length); expect(MEDALS.length).toBeGreaterThan(9); });
});
describe('クエスト', () => {
  it('行ける街の掲示板に並び、引き受け、進み、報告できる', () => {
    const forms = new Set<string>(); for (let s = 1; s <= 60; s++) { setRandom(mulberry32(s)); const g = G.newGame('noa'); g.chapter = s % 5; g.posts = {}; Q.pinUp(g, 1 + (s % 6), TOWNS.map((t) => t.id)); for (const l of Object.values(g.posts)) for (const q of l) { forms.add(q.form); expect(q.need).toBeGreaterThan(0); expect(q.text + q.title).not.toMatch(/undefined|NaN/); if (q.stat.startsWith('slay:')) expect(FOES[q.stat.slice(5)]).toBeTruthy(); } } expect(forms.size).toBeGreaterThan(14);
    const g = G.newGame('noa'); const q = g.posts.fort!.find((x) => !x.ware)!; expect(Q.takeQuest(g, q.id)).toBe(true); expect(g.posts.fort).not.toContain(q); expect(Q.report(g, q.id)).toBeNull(); expect(Q.questStep(g, q.stat, 99)).toEqual([q]); expect(Q.questStep(g, q.stat, 1)).toEqual([]); const gold = g.gold; expect(copy(g).quests).toEqual(g.quests); expect(Q.report(g, q.id)!.q).toBe(q); expect(g.gold).toBe(gold + q.gold); expect(W.trustOf(g, 'fort')).toBe(q.trust); expect(g.quests).toHaveLength(0);
  });
  it('特産品の配達は、頼まれた街で、品と引きかえに終わる', () => { const g = G.newGame('noa'); g.quests.push({ id: 'z', form: 'ware', at: 'ferry', stat: 'ware', need: 2, have: 0, title: 'x', text: 'x', who: 'x', gold: 10, trust: 5, fame: 1, ware: 'wool' }); W.giveWare(g, 'wool', 3); expect(Q.ready(g, g.quests[0]!)).toBe(true); expect(Q.report(g, 'z')).toBeNull(); g.at = 'ferry'; expect(Q.report(g, 'z')).toBeTruthy(); expect(g.goods.wool).toBe(1); });
  it('街の続きものは3話あり、結びで名のある品がもらえる', () => { for (const t of TOWNS) { const l = Q.SAGAS[t.id]!; expect(l).toHaveLength(3); expect(WEAR[l[2]!.prize!], t.id).toBeTruthy(); const g = G.newGame('noa'); g.at = t.id; for (const s of l) { if (s.stat.startsWith('site:')) expect(W.SITE[s.stat.slice(5)], s.stat).toBeTruthy(); if (s.stat.startsWith('slay:')) expect(FOES[s.stat.slice(5)]).toBeTruthy(); const n = g.wears.length; const q = Q.takeSaga(g, t.id)!; expect(Q.sagaNow(g, t.id)).toBeUndefined(); if (q.ware) W.giveWare(g, q.ware, q.need); else Q.questStep(g, q.stat, 99); expect(Q.report(g, q.id), s.title).toBeTruthy(); expect(g.wears.length).toBe(n + (s.prize ? 1 : 0)); } expect(Q.takeSaga(g, t.id)).toBeNull(); } });
  it('引き受けられる数には限りがある', () => { const g = G.newGame('noa'); for (let i = 0; i < 20; i++) { const q = Q.newQuest(g, 'fort', 2, []); if (!q) continue; g.posts.fort = [q]; Q.takeQuest(g, q.id); } expect(g.quests).toHaveLength(Q.QUEST_MAX); });
});
describe('会話・石板・実績', () => {
  it('会話は、2人がそろって旅を重ねると聞け、隊の力になる', () => { const g = G.newGame('noa'); g.record.tales = 99; for (const b of BONDS) { for (const id of b.who) expect(PERSON[id], id).toBeTruthy(); for (const [w] of b.lines) expect(w === null || b.who.includes(w)).toBe(true); expect(MOD[b.mod.id]).toBeTruthy(); } const now = bondsNow(g); expect(now.length).toBeGreaterThan(0); g.bonds = ['noa1']; expect(bondsNow(g).some((b) => b.id === 'noa1')).toBe(false); const was = sheetOf(g.members.noa!).stats.str; G.refresh(g); expect(sheetOf(g.members.noa!).stats.str).toBe(was + 2); expect(copy(g).bonds).toEqual(['noa1']); });
  it('石板は20枚。5層ごとに読める', () => { expect(SLABS).toHaveLength(20); expect(new Set(SLABS).size).toBe(20); expect(slabAt(5)).toBe(SLABS[0]); expect(slabAt(100)).toBe(SLABS[19]); expect(slabAt(7)).toBeUndefined(); });
  it('実績は700段をこえ、重なりがなく、記録は読みもどせる', () => { expect(new Set(HONORS.map((h) => h.id)).size).toBe(HONORS.length); expect(HONORS.reduce((s, h) => s + h.steps.length, 0)).toBeGreaterThan(700); for (const h of HONORS) { expect(h.fame, h.id).toHaveLength(h.steps.length); expect(h.stat.length).toBeLessThan(24); expect([...h.steps].sort((a, b) => a - b), h.id).toEqual(h.steps); expect(h.name + h.text(h.steps[0]!)).not.toMatch(/undefined|NaN/); } const m = blank(); count(m, 'use:freeze', 10); peak(m, 'site:fort:0', 3); m.foes.wolf = 25; const got = settleHonors(m).map((x) => x.text); expect(got).toContain('「川を凍らせる」を10回決める'); expect(got.some((x) => x.includes('狼の丘') && x.includes('3段'))).toBe(true); expect(settleHonors(m)).toEqual([]); expect(readMeta(JSON.parse(JSON.stringify(m))).got).toEqual(m.got); });
});
describe('前の版のセーブ', () => {
  it('街の記録が無くても、物語の街から始まる', () => { const g = G.newGame('tsubame'); g.chapter = 2; const old = JSON.parse(JSON.stringify(g)); for (const k of ['at', 'day', 'towns', 'goods', 'costs', 'market', 'sites', 'quests', 'posts', 'sagas', 'served', 'medals', 'bonds']) delete old[k]; const r = G.revive(old)!; expect(r.at).toBe(G.mainTale(r)!.place); expect(Object.keys(r.posts).length).toBeGreaterThan(0); expect(r.quests).toEqual([]); });
  it('こわれた値は、使える形に直す', () => { const g = G.newGame('noa'); const bad = JSON.parse(JSON.stringify(g)); Object.assign(bad, { at: 'nowhere', day: 'x', towns: { fort: 1e9, zzz: 3 }, goods: { wool: -4, fish: 2.5, x: 1 }, market: { 'fort:wool': 50, a: 1 }, sites: { 'fort:0': { lv: 99 }, no: {} }, quests: [{ id: 1 }, null], medals: { n1: ['map', 'zzz'] }, bonds: ['noa1', 'noa1', 'x'] }); const r = G.revive(bad)!; expect(TOWN[r.at]).toBeTruthy(); expect(r.goods).toEqual({ fish: 2 }); expect(r.sites['fort:0']!.lv).toBe(W.SITE_TOP); expect(r.quests).toEqual([]); expect(r.medals.n1).toEqual(['map']); expect(r.bonds).toEqual(['noa1']); expect(W.lvOf(r, 'fort')).toBe(SHOP_TOP); expect(TRUST_AT.length).toBe(5); });
  it('名前つきの主要人物16名すべてに描き下ろし立ち絵・顔グラとHD-2Dドット絵スプライトがある', () => {
    const portraitFiles = import.meta.glob('../src/assets/portraits/*.webp');
    const spriteFiles = import.meta.glob('../src/assets/sprites/*.png');
    const backFiles = import.meta.glob('../src/assets/backs/*.png');
    const ids = Object.keys(NAMES);
    expect(ids.length).toBeGreaterThanOrEqual(16);
    for (const p of PEOPLE) {
      expect(CHARACTER_ART[p.id], p.id).toBeTruthy();
      expect(PIXEL_SPRITES[p.id], p.id).toBeTruthy();
      expect(backFiles[`../src/assets/backs/${p.id}.png`], p.id).toBeTruthy();
    }
    for (const id of ids) {
      const spec = CHARACTER_ART[id];
      expect(spec, id).toBeTruthy();
      expect(spec!.url, id).toBeTruthy();
      const [cx, cy, sz] = spec!.face;
      expect(cx).toBeGreaterThan(80); expect(cx).toBeLessThan(400);
      expect(cy).toBeGreaterThan(60); expect(cy).toBeLessThan(360);
      expect(sz).toBeGreaterThan(150); expect(sz).toBeLessThan(300);
      expect(portraitFiles[`../src/assets/portraits/${id}.webp`], id).toBeTruthy();

      const spr = PIXEL_SPRITES[id];
      expect(spr, id).toBeTruthy();
      expect(spr!.url, id).toBeTruthy();
      expect(spr!.w).toBeGreaterThan(50); expect(spr!.h).toBeGreaterThan(90);
      expect(spriteFiles[`../src/assets/sprites/${id}.png`], id).toBeTruthy();
    }
    expect(spriteFiles['../src/assets/sprites/made.png']).toBeTruthy();
  });
  it('敵・獣・街の人のコマがそろい、乗れる獣には座る場所がある', () => {
    for (const f of Object.values(FOES)) expect(PIXEL_SPRITES[f.fig] || (f.fig.startsWith('mon:') ? MONSTERS[f.fig.slice(4)] : f.fig.startsWith('mob:')), f.id).toBeTruthy();
    for (const b of BEASTS) { expect(MONSTERS[b.fig.slice(4)], b.id).toBeTruthy(); expect(SEAT[b.fig.slice(4)], b.id).toBeTruthy(); expect(DRAPE[b.fig.slice(4)], b.id).toBeGreaterThan(0); }
    for (const p of PEOPLE) { const s = SEATS[p.id]; const spec = PIXEL_SPRITES[p.id]!; expect(s, p.id).toBeTruthy(); expect(s!.seat[0]).toBeLessThan(spec.w); expect(s!.seat[1]).toBeGreaterThan(spec.h * 0.6); expect(s!.seat[1]).toBeLessThan(spec.h * 0.85); }
    const files = import.meta.glob('../src/assets/folk/*.png'); expect(Object.keys(files)).toHaveLength(Object.keys(FOLK_SPRITES).length); for (const [k, s] of Object.entries(FOLK_SPRITES)) expect(s.url, k).toBeTruthy();
  });
});

describe('大きさ', () => {
  it('街の人と仲間の背がそろい、家の扉をくぐれる', () => {
    const door = 0.645; const tall = [...Object.values(PIXEL_SPRITES), ...Object.values(FOLK_SPRITES)].map((s) => s.height * FOLK);
    for (const h of tall) { expect(h).toBeGreaterThan(0.5); expect(h).toBeLessThan(door + 0.02); }
  });
});

describe('動くコマ', () => {
  it('手描きの絵は全部、脚の分け方が絵の中に収まる', () => {
    const all = { ...PIXEL_SPRITES, ...FOLK_SPRITES, 'look:{}': MADE_SPRITE };
    expect(Object.keys(all).length).toBeGreaterThanOrEqual(29);
    for (const [id, s] of Object.entries(all)) {
      const r = rigOf(id)!; expect(r, id).toBeTruthy();
      expect(r.hip, id).toBeGreaterThan(s.h * 0.5); expect(r.hip, id).toBeLessThan(s.h); expect(r.split, id).toBeGreaterThan(s.w * 0.2); expect(r.split, id).toBeLessThan(s.w * 0.8); if (r.hem) expect(r.hem, id).toBeLessThan(s.h);
      if (r.arm) { expect(r.arm.at[0], id).toBeLessThan(s.w); expect(r.arm.at[1], id).toBeLessThan(s.h); if (!r.calm) expect(r.arm.poly.length, id).toBeGreaterThan(2); }
      expect(!!r.calm, id).toBe(id.startsWith('folk:')); expect(r.dir, id).toBe(s.dir);
    }
  });
  it('敵と獣は、どの動作でも形が飛ばず、歩きと攻撃で動く', () => {
    const keys = [...Object.keys(MONSTERS).map((k) => `mon:${k}`), ...Object.values(FOES).map((f) => f.fig).filter((f) => f.startsWith('mob:'))];
    const pts: [number, number, number][] = []; for (const x of [-0.5, -0.2, 0.1, 0.3, 0.5]) for (const y of [0.02, 0.3, 0.7, 1.1, 1.6]) for (const z of [-0.6, -0.2, 0.2, 0.6]) pts.push([x, y, z]);
    for (const k of keys) for (const act of Object.keys(ACT_FRAMES) as Act[]) {
      let most = 0; for (let i = 0; i < ACT_FRAMES[act]; i++) { const f = warpOf(k, act, i); for (const q of pts) { const p: [number, number, number] = [...q]; f(p); const d = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); expect(Number.isFinite(d), `${k} ${act}`).toBe(true); most = Math.max(most, d); } }
      expect(most, `${k} ${act}`).toBeLessThan(1.9); if (act === 'walk' || act === 'attack') expect(most, `${k} ${act}`).toBeGreaterThan(0.03);
    }
  });
});

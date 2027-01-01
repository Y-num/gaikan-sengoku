/** 敵を仲間に誘う、石で気をそらす、2つの隊で進む */
import { beforeEach, describe, expect, it } from 'vitest';
import type { Game, Token } from '../src/saga/types';
import { depart, newGame, revive } from '../src/saga/game';
import { floorTale } from '../src/saga/depths';
import { FOES } from '../src/saga/foes';
import { PERSON, figOf } from '../src/saga/people';
import { MADE_MAX, personOf } from '../src/saga/make';
import { artsFor, canHold, sheetOf } from '../src/saga/grow';
import { neighbors, steps } from '../src/saga/board';
import { chance, mulberry32, pick, setRandom } from '../src/saga/rng';
import { present } from '../src/saga/crew';
import { MARCH, NOT_WOO, TOSS, WOO } from '../src/saga/orders';
import * as T from '../src/saga/trip';
import * as L from '../src/saga/parley';
import * as N from '../src/saga/noise';
import * as B from '../src/saga/band';
import * as F from '../src/saga/fight';
import { battle, roll } from './auto';

const copy = (g: Game) => revive(JSON.parse(JSON.stringify(g)))!;
const down = (floor = 3, hero = 'noa') => { const g = newGame(hero); g.deep = floor - 1; depart(g, floorTale(floor)); return g; };
const face = (g: Game, foes: string[], more: Partial<Token> = {}) => { const t = g.trip!; const k: Token = { id: 999, at: t.at, foes, mode: 'hunt', boss: false, weak: false, ...more }; t.tokens.push(k); t.meet = 999; return k; };
/** 敵も罠もない、歩ける盤 */
const plain = (floor = 3) => { const g = down(floor); const t = g.trip!; t.tokens = []; for (const c of t.cells) { c.seen = true; delete c.trap; delete c.event; delete c.chest; if (c.kind !== 'start' && c.kind !== 'goal') { c.kind = 'plain'; delete c.block; } } return g; };
beforeEach(() => setRandom(mulberry32(7)));

describe('仲間に誘う', () => {
  it('誘える敵にはすべて、仲間になったときの育ちがある', () => { const g = down(); for (const f of Object.values(FOES)) { const k: Token = { id: 1, at: 0, foes: [f.id], mode: 'roam', boss: false, weak: false }; const why = L.deaf(g, k, f.id); if (!why || why.includes('力の差')) expect(L.KIN[f.id], f.id).toBeTruthy(); if (f.id.startsWith('B:') || f.sort === 'dead') expect(why, f.id).toBeTruthy(); } expect(L.deaf(g, face(g, ['thug'], { boss: true }), 'thug')).toContain('主'); });
  it('力の差が開くほど難しく、開きすぎると相手にされない', () => { const rate = (power: number) => { const g = down(20); g.trip!.tale = { ...g.trip!.tale, power }; const k = face(g, ['thug', 'thug']); return { gap: L.gapOf(g, FOES.thug!, g.hero), rate: L.pitch(g, k, 'thug', g.hero)?.check.rate ?? 0, why: L.deaf(g, k, 'thug') }; }; const o = [0.2, 1, 2, 4, 40].map(rate); for (let i = 1; i < o.length; i++) { expect(o[i]!.gap).toBeGreaterThanOrEqual(o[i - 1]!.gap); expect(o[i]!.rate).toBeLessThanOrEqual(o[i - 1]!.rate); } expect(o[0]!.rate).toBeGreaterThan(o[3]!.rate); expect(o[4]!.why).toContain('力の差'); });
  it('話す者の技能と特性で、見込みが変わる', () => { const g = down(); const k = face(g, ['thug']); const m = g.members[g.hero]!; const a = L.pitch(g, k, 'thug', g.hero)!; m.know = { ...m.know, talk: 4 }; const b = L.pitch(g, k, 'thug', g.hero)!; expect(b.check.rate).toBeGreaterThan(a.check.rate); expect(b.bits.some((x) => x.text === '領主の人望' && x.n < 0)).toBe(true); expect(L.leansOf('zanga').some((x) => x.to === 'beast' && x.n > 0)).toBe(true); expect(L.leansOf('zanga').some((x) => x.to === 'man' && x.n < 0)).toBe(true); });
  it('うまくいけば隊に加わり、戦え、保存しても残る', () => {
    for (const id of Object.keys(L.KIN)) { const g = down(); g.party = g.party.slice(0, 2); const k = face(g, [id, 'thug']); const p = L.pitches(g, k, id, false)[0] ?? { check: T.check(g, 'talk', 3, '') }; const r = L.plead(g, k, id, false, 'good', p.check); expect(r.joined, id).toBeTruthy(); expect(g.party).toContain(r.joined); expect(k.foes).toEqual(['thug']); expect(g.trip!.edge).toBe('ally'); const m = g.members[r.joined!]!; expect(figOf(r.joined!)).toBe(FOES[id]!.fig); expect(artsFor(g, m).length, id).toBeGreaterThan(0); for (const w of g.weapons.filter((x) => m.arms.includes(x.id))) expect(canHold(m.id, w), id).toBe(true);
      const b = F.startBattle(g, k); const f = F.side(b, 'ally').find((x) => x.ref === r.joined)!; expect(f).toBeTruthy(); expect(F.suggest(g, b).length).toBeGreaterThan(0); const h = copy(g); expect(h.party).toContain(r.joined); expect(h.made.find((x) => x.id === r.joined)!.foe).toBe(id); expect(sheetOf(h.members[r.joined!]!).max).toBe(sheetOf(m).max); expect(personOf(h.made.find((x) => x.id === r.joined)!).name).toBe(PERSON[r.joined!]!.name); }
  });
  it('しくじると怒り、もう誘えない。1つの旅で2人まで。名簿がいっぱいなら助っ人', () => { const g = down(); const k = face(g, ['thug']); const c = T.check(g, 'talk', 3, ''); const r = L.plead(g, k, 'thug', false, 'bomb', c); expect(r.tone).toBe('bad'); expect(g.trip!.edge).toBe('foe'); expect(L.deaf(g, k, 'thug')).toBeTruthy(); for (let i = 0; i < 2; i++) { T.drop(g.trip!, 999); const x = face(g, ['thug']); expect(L.plead(g, x, 'thug', false, 'great', c).gone).toBe(true); } T.drop(g.trip!, 999); expect(L.deaf(g, face(g, ['thug']), 'thug')).toContain('2人'); const h = down(); while (h.made.length < MADE_MAX) { const y = face(h, ['thug']); h.trip!.swayed = 0; L.plead(h, y, 'thug', false, 'great', c); } const z = face(h, ['wolf']); const q = L.plead(h, z, 'wolf', false, 'good', c); expect(q.joined).toBeNull(); expect(h.trip!.boons.some((b) => b.id === 'beast')).toBe(true); });
  it('贈り物は、目を良くして、手持ちから減る', () => { const g = down(); g.gold = 500; const k = face(g, ['thug']); const a = L.pitch(g, k, 'thug', g.hero)!; const b = L.pitch(g, k, 'thug', g.hero, true)!; expect(b.check.rate).toBeGreaterThanOrEqual(a.check.rate); L.plead(g, k, 'thug', true, 'miss', b.check); expect(g.gold).toBe(500 - L.offerCost('thug')); });
});

describe('石を投げて気をそらす', () => {
  const armed = () => { const g = plain(); const m = g.members[g.hero]!; m.know = { ...m.know, sneak: 2 }; return g; };
  it('心得がなければ投げられず、上がるほど遠くへとどく', () => { const g = plain(); for (const id of g.party) { const m = g.members[id]!; m.board = m.board.map(() => null); m.know = {}; m.gear = []; m.gifts = []; m.boost = []; } expect(N.farthest(g)).toBe(0); expect(N.targets(g)).toEqual([]); g.members[g.hero]!.know = { sneak: 1 }; const a = N.farthest(g); g.members[g.hero]!.know = { sneak: 4 }; expect(N.farthest(g)).toBeGreaterThan(a); expect(a).toBeGreaterThan(0); });
  it('追ってくる敵が、音のほうへ向きを変える', () => { let near = 0; const all = 300; for (let s = 0; s < all; s++) { setRandom(mulberry32(s + 1)); const g = armed(); const t = g.trip!; const o = N.targets(g); const at = o[o.length - 1]!; const d = steps(t.cells, at); const from = t.cells.filter((c) => (d.get(c.id) ?? 99) === 2 && c.id !== t.at)[0]; if (!from) { near++; continue; } t.tokens = [{ id: 1, at: from.id, foes: ['wolf'], mode: 'hunt', boss: false, weak: false }]; N.toss(g, at, 'good', N.tossCheck(g, at)!); expect(t.tokens[0]!.mode).toBe('roam'); T.tick(g, 2); if (t.tokens[0]!.at === at) near++; } expect(near / all).toBeGreaterThan(0.7); });
  it('音はやがて消え、大失敗だと敵を呼ぶ', () => { const g = armed(); const t = g.trip!; const at = N.targets(g)[0]!; const ck = N.tossCheck(g, at)!; N.toss(g, at, 'good', ck); expect(t.noise).toBeTruthy(); expect(copy(g).trip!.noise).toEqual(t.noise); T.tick(g, 3); expect(t.noise).toBeUndefined(); t.tokens = [{ id: 1, at: neighbors(t.cells, neighbors(t.cells, T.here(t))[0]!).find((c) => c.id !== t.at)!.id, foes: ['wolf'], mode: 'roam', boss: false, weak: false }]; N.toss(g, at, 'bomb', ck); expect(t.tokens[0]!.mode).toBe('hunt'); expect(t.noise).toBeUndefined(); });
});

describe('2つの隊で進む', () => {
  const two = () => { const g = plain(); B.part(g, [g.party[1]!]); return g; };
  it('両方が1回ずつ動いて、1ターンすぎる', () => { const g = two(); const t = g.trip!; const turn = t.turn; const first = B.crewNow(g); const a = neighbors(t.cells, T.here(t))[0]!; T.step(g, a.id); const r = B.lapse(g, 1); expect(r.turned).toBe(true); expect(t.turn).toBe(turn); expect(B.crewNow(g)).not.toEqual(first); expect(t.band!.at).toBe(a.id); expect(B.turnTo(g)).toContain('動けない'); const b = neighbors(t.cells, T.here(t)).find((x) => x.id !== a.id) ?? a; T.step(g, b.id); if (t.band) { B.lapse(g, 1); expect(t.turn).toBe(turn + 1); } });
  it('離れた者は、その場の判定にも戦いにも出ない', () => { const g = two(); const t = g.trip!; expect(T.alive(g).map((m) => m.id)).not.toContain(t.band!.who[0]); const far = t.cells.find((c) => (steps(t.cells, t.band!.at).get(c.id) ?? 0) >= 3 && c.kind === 'plain')!; const k: Token = { id: 999, at: far.id, foes: ['thug'], mode: 'guard', boss: false, weak: false }; t.tokens = [k]; t.at = neighbors(t.cells, far)[0]!.id; T.step(g, far.id); expect(t.meet).toBe(999); expect(t.rally).toBeUndefined(); expect(t.band).toBeTruthy(); expect(F.side(F.startBattle(g, k), 'ally').length).toBe(g.party.length - 1); });
  it('となりの隊は駆けつけて挟みうちにし、同じ札に入ると合流する', () => { const g = two(); const t = g.trip!; const n = neighbors(t.cells, T.here(t))[0]!; t.tokens = [{ id: 5, at: n.id, foes: ['thug'], mode: 'guard', boss: false, weak: false }]; T.step(g, n.id); expect(t.meet).toBe(5); expect(t.rally).toBeTruthy(); expect(t.band).toBeUndefined(); expect(t.edge).toBe('ally'); expect(F.side(F.startBattle(g, t.tokens[0]!), 'ally').length).toBe(g.party.length); const h = two(); const u = h.trip!; const m = neighbors(u.cells, T.here(u))[0]!; const home = u.at; T.step(h, m.id); T.step(h, home); expect(u.band).toBeUndefined(); expect(T.alive(h).length).toBe(h.party.length); });
  it('待たせれば、こちらの行動だけでターンがすすむ', () => { const g = two(); const t = g.trip!; expect(B.hold(g)).toBe(true); const turn = t.turn; B.lapse(g, 2); expect(t.turn).toBe(turn + 2); expect(copy(g).trip!.band).toEqual(t.band); });
  it('主人公のいない隊が敗れても、逃げもどって旅は続く', () => { const g = two(); const t = g.trip!; B.swap(g); t.at = t.cells.find((c) => c.kind === 'goal')!.id; const k = face(g, ['thug']); const at = t.band!.at; for (const id of B.crewNow(g)) g.members[id]!.lp = 0; expect(B.rout(g)).toBeTruthy(); expect(t.at).toBe(at); expect(t.meet).toBeNull(); expect(k.mode).toBe('roam'); expect(T.alive(g).length).toBe(g.party.length); expect(B.rout(g)).toBeNull(); });
  it('壊れた保存は、1つの隊にもどす', () => { const g = two(); for (const bad of [{ who: [], at: 0, owe: 0 }, { who: g.party, at: 0, owe: 0 }, { who: [g.party[1]], at: 9999, owe: 0 }, 3]) { const h = JSON.parse(JSON.stringify(g)); h.trip.band = bad; const r = revive(h)!; expect(r.trip!.band).toBeUndefined(); expect(g.party.every((id) => present(r.trip, id))).toBe(true); } });
  it('でたらめに動かしても、盤はこわれない', () => {
    let parted = 0; let over = 0; for (let s = 1; s <= 24; s++) { setRandom(mulberry32(s)); let g = down(1 + (s % 5) * 4); for (let n = 0; n < 160; n++) { const t = g.trip!; if (t.meet !== null) { if (!battle(g)) { if (!B.rout(g)) { over++; break; } } else delete t.rally; continue; } if (T.reached(t) || T.left(t) <= 0) break; if (!B.partLock(g) && chance(0.3)) { B.part(g, [pick(T.alive(g).filter((m) => m.id !== g.hero)).id]); parted++; } if (chance(0.1)) B.hold(g); if (chance(0.1)) B.turnTo(g); const o = N.targets(g); if (o.length && chance(0.1)) { const id = pick(o); const ck = N.tossCheck(g, id)!; N.toss(g, id, roll(ck), ck); } else { const to = pick(neighbors(t.cells, T.here(t)).filter((c) => !c.block || c.block.open)); if (to) { T.step(g, to.id); expect(t.band?.at).not.toBe(t.at); } } if (t.meet === null) B.lapse(g, 1);
      if (t.band) { expect(t.band.who.length).toBeLessThan(g.party.length); expect(Math.min(t.band.owe, t.owe ?? 0)).toBe(0); } expect(T.alive(g).length).toBeGreaterThan(0); if (n % 20 === 0) g = copy(g); } } expect(parted).toBeGreaterThan(20); expect(over).toBeLessThan(24);
  });
});

describe('書いた言葉', () => {
  const woo = (s: string) => WOO.test(s) && !NOT_WOO.test(s);
  it('敵を誘う言葉を聞き分ける', () => { for (const s of ['仲間になれ', '仲間になってくれと頼む', '味方に引き入れる', 'スカウトする', '一緒に来ないかと誘う', '手なずける', '部下にしたい', '寝返らせる', 'うちに来ないか', 'ついて来ないかと聞く']) expect(woo(s), s).toBe(true); for (const s of ['仲間割れさせる', '仲間を呼ばれる前に倒す', '仲間と一斉に斬りかかる', '敵の仲間になりすます', '戦う', '道をあけてもらう', '罠に誘い込む']) expect(woo(s), s).toBe(false); });
  it('石で気をそらす言葉と、二手で進む言葉を聞き分ける', () => { for (const s of ['石を投げて気をそらす', '別のマスに石をなげて敵のヘイトをそっちに向ける', '小石を投げて音を立てる', '物音を立てておびき寄せる', '敵の注意を引く', '遠くへ矢を放って注意をそらす']) expect(TOSS.test(s), s).toBe(true); for (const s of ['石を拾う', '石を積む', '音楽を奏でる', '気を引き締める', '湖に石を投げる', '木の枝を集める']) expect(TOSS.test(s), s).toBe(false); for (const s of ['別パーティにする', '別の隊にする', '二手に分かれて進む', '別々に進む', '隊を2つにする']) expect(MARCH.test(s), s).toBe(true); for (const s of ['先へ進む', '二手に分かれて先をさぐる', 'ガルムに素材を集めてもらう']) expect(MARCH.test(s), s).toBe(false); });
});

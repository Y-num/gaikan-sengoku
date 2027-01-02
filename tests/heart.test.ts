import { describe, expect, it } from 'vitest';
import { newGame, revive, dismiss, enlist } from '../src/saga/game';
import { HEROES } from '../src/saga/tales';
import { HEARTS, NATURAL } from '../src/saga/hearts';
import { NATURES, randomMade } from '../src/saga/make';
import { PEOPLE, PERSON } from '../src/saga/people';
import { closeText, confide, courts, doMove, envy, moveBar, moveCheck, movesFor, readHeart, rowNow, settleRow, sweethearts, type Move } from '../src/saga/heart';
import { dayLife, tieOf } from '../src/saga/life';
import { darkMods, lifeOf } from '../src/saga/dark';
import { duosOf } from '../src/saga/ploy';
import * as F from '../src/saga/fight';
import { depart, mainTale } from '../src/saga/game';
import { HEART_ARTS } from '../src/saga/secret';
import type { Game } from '../src/saga/types';

const start = () => { const g = newGame('noa'); g.gold = 99999; return g; };
const open = (id: string) => { const g = newGame(id); depart(g, mainTale(g)!); const t = g.trip!; delete t.door; const k = t.tokens.find((x) => !x.boss)!; k.foes = ['wolf', 'thug']; t.meet = k.id; return { g, b: F.startBattle(g, k) }; };
const court = (g: Game, id: string, love = 60) => { lifeOf(g).ties[id] = { love, fear: 0, st: 'lover' }; };

describe('仲間との恋', () => {
  it('名のある仲間は全員、大人で、自分の言葉をもつ', () => { for (const p of PEOPLE.filter((x) => !x.id.includes(':'))) { const h = HEARTS[p.id]!; expect(h, p.id).toBeTruthy(); expect(h.age).toBeGreaterThanOrEqual(20); for (const l of [...h.near, h.yes, h.no, h.vow, h.out, h.ring]) expect(l.length).toBeGreaterThan(0); } for (const n of NATURES) expect(NATURAL[n.id], n.id).toBeTruthy(); });
  it('主人公には口説く手が出ない', () => { for (const x of HEROES) { const g = newGame(x.id); expect(movesFor(g, g.hero)).toEqual([]); expect(courts(g, g.hero)).toBe(false); } });
  it('話して、贈って、口説いて、恋人になり、結婚して、別れられる', () => {
    const g = start(); const id = 'tsubame'; expect(moveBar(g, id, 'woo')).toBeTruthy(); expect(doMove(g, id, 'talk').ok).toBe(true); expect(moveBar(g, id, 'talk')).toBe('きょうはした'); g.bag.food = 9;
    for (let i = 0; i < 20 && !tieOf(g, id).st; i++) { g.day++; doMove(g, id, 'talk'); doMove(g, id, 'gift', 'good', { t: 'item', id: 'food' }); if (!moveBar(g, id, 'woo')) { expect(moveCheck(g, id, 'woo')!.who).toBe(g.hero); const r = doMove(g, id, 'woo', 'good'); if (r.up) expect(r.scene!.lines.length).toBeGreaterThan(1); } }
    expect(tieOf(g, id).st).toBe('lover'); g.day++; expect(doMove(g, id, 'date').got).toContain('熟練度'); tieOf(g, id).love = 90; expect(doMove(g, id, 'wed').ok).toBe(true); expect(g.life!.mate!.id).toBe(id); expect(darkMods(g).length).toBeGreaterThan(0);
    const r = revive(JSON.parse(JSON.stringify(g)))!; expect(r.life!.mate!.id).toBe(id); expect(tieOf(r, id).st).toBe('wed'); expect(doMove(g, id, 'part').ok).toBe(true); expect(g.life!.mate).toBeUndefined(); expect(darkMods(g)).toEqual([]);
  });
  it('いっしょに旅をしていれば、日がたっても心は離れない', () => { const g = start(); court(g, 'garm', 80); for (let i = 0; i < 40; i++) { g.day++; dayLife(g); } expect(tieOf(g, 'garm').love).toBe(80); });
  it('恋仲がふたりになると修羅場が来て、えらぶと片方と別れる', () => {
    const g = start(); court(g, 'garm', 70); lifeOf(g).ties.tsubame = { love: 58, fear: 0 }; doMove(g, 'tsubame', 'woo', 'good'); expect(rowNow(g)).toBeNull(); g.day += 2; const now = rowNow(g)!; expect([...now].sort()).toEqual(['garm', 'tsubame']);
    const h = structuredClone(g); settleRow(h, now, 'a'); expect(sweethearts(h)).toEqual([now[0]]); expect(rowNow(h)).toBeNull(); settleRow(g, now, 'both', 'great'); expect(sweethearts(g).length).toBe(2); expect(rowNow(g)).toBeNull(); g.day += 99; settleRow(g, rowNow(g)!, 'both', 'bomb'); expect(sweethearts(g)).toEqual([]);
  });
  it('ほかの恋を知ると、心が離れる', () => { const g = start(); court(g, 'garm', 70); expect(envy(g, 'fort.0.0')).toContain('ガルム'); expect(tieOf(g, 'garm').love).toBeLessThan(70); expect(envy(start(), 'fort.0.0')).toBeNull(); });
  it('恋仲のふたりが並ぶと、ふたりの技が出る', () => {
    const { g, b } = open('noa'); const me = b.fighters.find((f) => f.ref === 'noa')!; const she = b.fighters.find((f) => f.ref === 'tsubame')!; const ids = (f = me) => duosOf(g, b, f).map((x) => x.art).filter((x) => x.startsWith('h:')); expect(ids()).toEqual([]);
    court(g, 'tsubame'); expect(ids()).toEqual(['h:lover']); expect(ids(she)).toEqual(['h:lover']); tieOf(g, 'tsubame').st = 'wed'; expect(ids()).toEqual(['h:lover', 'h:wed']); expect(ids(b.fighters.find((f) => f.ref === 'garm')!)).toEqual([]);
  });
  it('ふたりの技は、闘志を使って最後まで放てる', () => { for (const a of Object.values(HEART_ARTS)) { const { g, b } = open('noa'); b.heat = 100; const me = b.fighters.find((f) => f.ref === 'noa')!; const she = b.fighters.find((f) => f.ref === 'tsubame')!; const foe = F.side(b, 'foe')[0]!; foe.hp = foe.max = 9e5; me.max = 9e5; me.hp = 10; const ev = F.unleash(g, b, [{ plan: { who: me.uid, art: a.id, weapon: a.aid ? null : g.members.noa!.arms[0]!, target: a.aid ? me.uid : foe.uid, mate: she.uid }, lv: 3 }]); expect(ev.some((e) => e.t === (a.aid ? 'heal' : 'hit')), a.name).toBe(true); expect(b.heat).toBeLessThan(75); } });
  it('別れた仲間との仲は残らない', () => { const g = start(); expect(enlist(g, { ...randomMade(), name: 'テスト' })).toBeNull(); const id = g.made[0]!.id; expect(courts(g, id)).toBe(true); expect(doMove(g, id, 'talk').ok).toBe(true); court(g, id, 90); doMove(g, id, 'wed'); const r = revive(JSON.parse(JSON.stringify(g)))!; expect(r.life!.mate!.id).toBe(id); dismiss(g, id); expect(g.life!.mate).toBeUndefined(); expect(g.life!.ties[id]).toBeUndefined(); });
  it('壊れた仲は読みこまない', () => { const g = start(); const x = JSON.parse(JSON.stringify(g)); x.life = { ties: { nobody: { love: 50, fear: 0 }, noa: { love: 9, fear: 0, st: 'lover' }, garm: { love: 999, fear: -4, st: 'x' } }, heat: {}, homes: {}, mate: { id: 'nobody', name: 'x', stat: 'str' }, row: 'a' }; const r = revive(x)!; expect(Object.keys(r.life!.ties)).toEqual(['garm']); expect(r.life!.ties.garm).toEqual({ love: 100, fear: 0 }); expect(r.life!.mate).toBeUndefined(); expect(r.life!.row).toBeUndefined(); });
  it('自由に書いた言葉を読む', () => {
    const g = start(); const id = 'tsubame'; const a = (s: string): Move | null => readHeart(g, id, s)?.a ?? null; expect(a('調子はどう？')).toBe('talk'); expect(a('好きだ')).toBe('woo'); expect(a('デートしよう')).toBe('woo'); expect(a('結婚してください')).toBe('wed'); expect(a('好きじゃない')).toBeNull(); expect(a('もう別れよう')).toBe('part'); g.bag.food = 1; expect(readHeart(g, id, '干し肉を渡す')?.a).toBe('gift');
    court(g, id); expect(a('好きだよ')).toBe('date'); expect(a('ふたりで散歩しよう')).toBe('date');
  });
  it('盤の上で想いを伝えると仲が深まる。1日1度まで', () => { const g = start(); expect(confide(g, `${PERSON.garm!.name}に想いを伝える`, true)).toContain('ガルム'); expect(tieOf(g, 'garm').love).toBe(12); expect(confide(g, 'ガルムに告白する', true)).toBeNull(); expect(confide(g, 'だれかに告白する', true)).toBeNull(); expect(closeText(g, 'garm')).toBe('気のおけない仲'); });
});

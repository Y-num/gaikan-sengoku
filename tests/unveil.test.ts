import { describe, expect, it } from 'vitest';
import { depart, mainTale, newGame, revive } from '../src/saga/game';
import { startBattle } from '../src/saga/fight';
import { emerge, plunge } from '../src/saga/run';
import { newQuest } from '../src/saga/quests';
import { FOLKS } from '../src/saga/folk';
import { VEIL, VEILS, known, knownAll, learned, nextVeil, reveal, visited, type Veil } from '../src/saga/unveil';
import { TOWN_IDS } from '../src/saga/wares';
import { TOWERS } from '../src/saga/spire';
import type { Game } from '../src/saga/types';

const TOWNS = TOWN_IDS.filter((t) => !TOWERS.some((x) => x.at === t));
/** 日をまたぎ、街をめぐりながら、出会ったものを順に集める */
const roam = (g: Game, trips: number) => { const out: Veil[] = []; for (let i = 0; i < trips; i++) { g.record.tales++; g.record.wins += 2; g.day++; g.at = TOWNS[Math.floor(i / 3) % TOWNS.length]!; for (let k = 0; k < 3; k++) { const x = nextVeil(g); if (x) { reveal(g, x); out.push(x); } } } return out; };
/** 塔で術士になり、錬金と研究を重ねた者 */
const scholar = () => { const g = newGame('noa'); g.members.noa!.tower = { id: 'red', rank: 2, pts: 99 }; g.lab.made = { a: 1, b: 1, c: 1, d: 1 }; return g; };
const copy = (g: Game): Record<string, unknown> => JSON.parse(JSON.stringify(g));

describe('はじめの旅', () => {
  it('始めたときは、どの仕組みにも出会っていない', () => { expect(knownAll(newGame('noa'))).toEqual([]); /* はじめから塔の術士がいる隊は、塔だけを知っている */ for (const h of ['tsubame', 'melchi']) expect(knownAll(newGame(h))).toEqual(['mage']); });
  it('街に着いただけでは、何も起こらない', () => { const g = newGame('noa'); expect(nextVeil(g)).toBeNull(); expect(visited(g)).toEqual([g.at]); });
  it('戦いの手は、勝つたびに少しずつ増える', () => { const g = newGame('noa'); const n: number[] = []; for (let i = 0; i <= 5; i++) { g.record.wins = i; n.push((['moves', 'props', 'ult', 'forms'] as Veil[]).filter((x) => known(g, x)).length); } expect(n).toEqual([0, 1, 2, 3, 3, 4]); });
  it('まだ知らない手は、戦いの目標にならない', () => { const g = newGame('noa'); depart(g, mainTale(g)!); const k = g.trip!.tokens[0]!; const aims = () => new Set(Array.from({ length: 200 }, () => startBattle(g, k).aim)); const a = aims(); for (const x of ['react', 'ult', 'duo', 'prop', 'move']) expect(a.has(x)).toBe(false); g.record.wins = 3; const b = aims(); expect(b.has('react') && b.has('ult') && b.has('move')).toBe(true); });
  it('新しくできるようになった手だけを、知らせる', () => { const g = newGame('noa'); const had = knownAll(g); g.record.wins = 1; expect(learned(g, had)).toEqual(['行動']); expect(learned(g, knownAll(g))).toEqual([]); });
});
describe('街での出会い', () => {
  it('同じ街で同じ日には、1つだけ', () => { const g = newGame('noa'); g.record.tales = 9; const a = nextVeil(g)!; expect(a).toBe('board'); reveal(g, a); expect(nextVeil(g)).toBeNull(); g.day++; const b = nextVeil(g); expect(b).not.toBeNull(); expect(b).not.toBe(a); });
  it('1度の旅で、2つより多くは出会わない。旅を重ねると、ひととおり開く', () => { const g = newGame('noa'); g.weapons[0]!.shop = false; const seen = roam(g, 24); expect(new Set(seen).size).toBe(seen.length); expect(seen.slice(0, 2)).toContain('board'); for (const id of ['forge', 'book', 'wares', 'path', 'mage', 'deep', 'homes', 'invest', 'bond', 'brand', 'vice'] as Veil[]) expect(seen).toContain(id); });
  it('ひとつの街にとどまると、よその街の仕組みには出会わない', () => { const g = newGame('noa'); g.record.tales = 20; for (let i = 0; i < 20; i++) { g.day++; const x = nextVeil(g); if (x) reveal(g, x); } for (const id of ['wares', 'invest', 'brand', 'homes', 'vice', 'gem'] as Veil[]) expect(known(g, id)).toBe(false); });
});
describe('結晶の術', () => {
  it('歩きまわるだけでは、題名のない本は現れない', () => { const g = newGame('noa'); expect(roam(g, 40)).not.toContain('gem'); expect(known(g, 'gem')).toBe(false); });
  it('塔で位を上げ、研究を重ね、街をめぐった者の前に現れる', () => { const g = scholar(); expect(known(g, 'gem')).toBe(false); expect(VEIL.gem.when(g)).toBe(false); expect(roam(g, 24)).toContain('gem'); });
});
describe('先に思いつく', () => {
  it('使ったことのあるものは、いつでも使える', () => { const g = newGame('noa'); g.market['fort:silk'] = 0.2; expect(known(g, 'wares')).toBe(true); g.letters.red = 1; expect(known(g, 'mage')).toBe(true); });
  it('その場で開く。はじめての時だけ知らせる', () => { const g = newGame('noa'); expect(reveal(g, 'vice')).toBe(true); expect(known(g, 'vice')).toBe(true); expect(reveal(g, 'vice')).toBe(false); });
});
describe('クエスト', () => {
  const forms = (g: Game) => { const s = new Set<string>(); for (let i = 0; i < 500; i++) { const q = newQuest(g, g.at, 3, []); if (q) s.add(q.form); } return s; };
  it('まだ知らない仕組みの仕事は、貼り出されない', () => { const g = newGame('noa'); const f = forms(g); for (const x of ['floor', 'ware', 'study', 'brew', 'imbue', 'sway']) expect(f.has(x)).toBe(false); expect(f.size).toBeGreaterThan(3); reveal(g, 'deep'); reveal(g, 'wares'); const h = forms(g); expect(h.has('floor') && h.has('ware')).toBe(true); });
});
describe('セーブ', () => {
  it('出会いの印が残る', () => { const g = newGame('noa'); roam(g, 6); const b = revive(copy(g))!; expect(knownAll(b)).toEqual(knownAll(g)); expect(b.greet).toBe(g.greet); });
  it('前の版のセーブは、歩みに見合うところまで開いている', () => { const g = newGame('noa'); g.record = { ...g.record, tales: 12, wins: 30 }; /* 酒場の記録は日がたつと消えるので、話した人や果たした場所から数える */ g.day = 30; for (const f of ['ferry:', 'forest:', 'fort:']) g.folk[Object.keys(FOLKS).find((k) => k.startsWith(f))!] = 2; g.sites['port:0'] = { lv: 1, n: 1, stars: 1, seen: 1 } as never; const old = copy(g); delete old.greet; const b = revive(old)!; for (const id of ['board', 'forge', 'book', 'maker', 'wares', 'path', 'mage', 'deep', 'homes', 'bond', 'brand', 'vice', 'house', 'forms'] as Veil[]) expect([id, known(b, id)]).toEqual([id, true]); expect(known(b, 'gem')).toBe(false); });
  it('前の版のセーブでも、始めたばかりなら、はじめから', () => { const old = copy(newGame('noa')); delete old.greet; expect(knownAll(revive(old)!)).toEqual([]); });
  it('こわれた印は、捨てる', () => { const x = copy(newGame('noa')); x.told = 3; expect(knownAll(revive(x)!)).toEqual([]); });
});
describe('百層の迷宮', () => {
  it('知っていることは持ちこみ、旅と戦いの新しい手だけを持ち帰る', () => { const g = newGame('noa'); reveal(g, 'snipe'); reveal(g, 'bond'); const r = plunge(g, [g.hero], 1); expect(known(r, 'snipe')).toBe(true); expect(known(r, 'bond')).toBe(true); reveal(r, 'toss'); const back = emerge(r, false).g; expect(known(back, 'toss')).toBe(true); });
  it('名前は、どれも短く、重ならない', () => { expect(new Set(VEILS.map((x) => x.name)).size).toBe(VEILS.length); });
});

import { afterAll, describe, expect, it } from 'vitest';
import { finish, mainTale, newGame, retreat } from '../src/saga/game';
import { HEROES } from '../src/saga/tales';
import { SITES, lvOf, siteLv, siteTale } from '../src/saga/towns';
import { TOWN } from '../src/saga/wares';
import { mulberry32, setRandom } from '../src/saga/rng';
import { run, setAim, town } from './auto';

afterAll(() => setRandom(null));
/** 物語の合間に、行ける街の冒険地へ行く。段ごとの果たせた割合を見る */
describe('冒険地の自動プレイ', () => { it('物語と並べて遊べる強さ', () => {
  setAim(0.35); const by: Record<string, [number, number, number]> = {}; const lvs: number[] = [];
  for (let seed = 1; seed <= 6; seed++) { setRandom(mulberry32(seed * 71)); const g = newGame(HEROES[seed % 3]!.id); for (let i = 0; i < 36; i++) { const r = mainTale(g)?.rank ?? 6; const story = i % 3 === 2 && !g.ended; const o = SITES.filter((s) => TOWN[s.at]!.land === 'west' && TOWN[s.at]!.level <= r).map((s) => ({ s, hard: TOWN[s.at]!.level + siteLv(g, s.id) * 0.9 })).sort((a, b) => a.hard - b.hard); const s = o[seed % 3 % o.length]!.s; const t = story ? mainTale(g)! : siteTale(s.id, siteLv(g, s.id)); const keep = JSON.stringify(g); const x = run(g, t); if (!story) { const b = (by[`${t.lv}段`] ??= [0, 0, 0]); b[1]++; if (x === 'ok') b[0]++; b[2] += g.trip!.turn / t.turns; } if (x === 'ok') { finish(g); town(g); } else if (x === 'dead') Object.assign(g, JSON.parse(keep)); else retreat(g); } lvs.push(lvOf(g, 'fort')); }
  console.log(JSON.stringify(Object.fromEntries(Object.entries(by).map(([k, [a, n, u]]) => [k, `${a}/${n} ${(u / n).toFixed(2)}`]))), '灰狼砦の店', lvs.join()); expect(by['1段']![0] / by['1段']![1]).toBeGreaterThan(0.6); }, 60000); });

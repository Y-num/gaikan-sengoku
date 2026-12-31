import { afterAll, describe, expect, it } from 'vitest';
import { finish, mainTale, newGame, retreat } from '../src/saga/game';
import { HEROES } from '../src/saga/tales';
import { mulberry32, setRandom } from '../src/saga/rng';
import { sheetOf } from '../src/saga/grow';
import { WEAPON } from '../src/saga/goods';
import { floorTale } from '../src/saga/depths';

import { gains, picks, run, setAim, squads, stat, town } from './auto';

afterAll(() => setRandom(null));
/** 物語をはさみながら、迷宮を上から順に下りる */
describe('百層の迷宮の自動プレイ', () => {
  it('目押し35%で、最深部まで下りられる', () => {
    setAim(0.35); const band = Array.from({ length: 10 }, () => ({ tries: 0, ok: 0, time: 0, turns: 0, rounds: 0, fights: 0 })); const deep: number[] = [];
    for (let seed = 1; seed <= 3; seed++) {
      setRandom(mulberry32(seed * 53)); const g = newGame(HEROES[seed % 3]!.id); let fails = 0; let sub = 0;
      for (let guard = 0; guard < 420 && g.deep < 100; guard++) {
        const story = !g.ended && g.deep >= (g.chapter + 1) * 6; const rest = !story && fails > 0 && fails % 2 === 0 && sub++ % 2 === 0; const tale = story ? mainTale(g)! : floorTale(rest ? Math.max(1, g.deep - 2) : g.deep + 1); const keep = JSON.stringify(g); stat.rounds = stat.battles = stat.br = stat.bb = 0; const r = run(g, tale); const b = !story && !rest ? band[Math.floor((tale.floor! - 1) / 10)]! : null; if (b) { b.tries++; if (r === 'ok') b.ok++; if (r === 'time') b.time++; b.turns += g.trip!.turn / g.trip!.tale.turns; b.rounds += stat.rounds + stat.br; b.fights += stat.battles + stat.bb; }
        if (r === 'ok') { finish(g); town(g); if (!rest) fails = 0; } else { if (!rest) fails++; if (r === 'dead') { Object.assign(g, JSON.parse(keep)); } else retreat(g); }
      }
      deep.push(g.deep); console.log('HP', sheetOf(g.members[g.hero]!).max, '金', g.gold, '話', g.chapter, '武器', g.weapons.map((w) => WEAPON[w.def]!.rank + '+' + w.plus).sort().slice(-6).join(' '));
    }
    console.log('別働隊など', JSON.stringify(squads)); console.log('身についた技能/冒険', (gains.n / gains.trips).toFixed(2), '秘伝/冒険', (gains.books / gains.trips).toFixed(2)); console.log('天賦', (picks.n / picks.trips).toFixed(2), '川', JSON.stringify(picks)); console.log(deep.join(), band.map((b, i) => `${i * 10 + 1}〜: ${b.ok}/${b.tries} 時間切れ${b.time} ${(b.turns / Math.max(1, b.tries)).toFixed(2)} ${(b.rounds / Math.max(1, b.fights)).toFixed(1)}T`).join('\n'));
    for (const d of deep) expect(d).toBe(100);
  }, 90000);
});

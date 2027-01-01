import { afterAll, describe, it } from 'vitest';
import { finish, mainTale, newGame, retreat } from '../src/saga/game';
import { HEROES } from '../src/saga/tales';
import { mulberry32, setRandom } from '../src/saga/rng';
import { echoOf } from '../src/saga/game';

import { run, setAim, town } from './auto';

afterAll(() => setRandom(null));
describe('語り直しの自動プレイ', () => {
  it('語り直しは、果たせる強さ', () => {
    setAim(0.35); const out: string[] = []; for (const h of HEROES) { const t: number[] = [0, 0, 0, 0, 0]; for (let seed = 1; seed <= 4; seed++) { setRandom(mulberry32(seed * 71)); const g = newGame(h.id); for (let i = 0; i < 40 && !g.ended; i++) { const keep = JSON.stringify(g); const r = run(g, mainTale(g)!); if (r === 'ok') { finish(g); town(g); } else if (r === 'dead') Object.assign(g, JSON.parse(keep)); else retreat(g); } for (let i = 0; i < 5; i++) { const keep = JSON.stringify(g); if (run(g, echoOf(g, i)) === 'ok') t[i]!++; Object.assign(g, JSON.parse(keep)); } } out.push(`${h.id} ${t.map((x) => `${x}/4`).join(' ')}`); }
    console.log('語り直し', out.join('\n'));
  }, 60000);
});

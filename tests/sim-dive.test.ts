import { afterAll, describe, expect, it } from 'vitest';
import { finish, mainTale, newGame, retreat } from '../src/saga/game';
import { HEROES } from '../src/saga/tales';
import { mulberry32, pick, setRandom } from '../src/saga/rng';
import { sheetOf } from '../src/saga/grow';
import { floorTale } from '../src/saga/depths';
import { DOORS, descend } from '../src/saga/dive';
import { bless, conquer, echoOf, surface } from '../src/saga/game';

import { run, setAim, town } from './auto';

afterAll(() => setRandom(null));
/** 帰らずにどこまで下りられるか。碑がない隊と、ある隊でくらべる */
describe('連続踏破と語り直しの自動プレイ', () => {
  const grown = (seed: number, deep: number) => { setRandom(mulberry32(seed * 31)); const g = newGame(HEROES[seed % 3]!.id); for (let i = 0; i < 160 && g.deep < deep; i++) { const story = !g.ended && g.deep >= (g.chapter + 1) * 6; const keep = JSON.stringify(g); const r = run(g, story ? mainTale(g)! : floorTale(g.deep + 1)); if (r === 'ok') { finish(g); town(g); } else if (r === 'dead') Object.assign(g, JSON.parse(keep)); else retreat(g); } return g; };
  it('続けて下りられる層の数', () => {
    setAim(0.35); const out: string[] = [];
    for (const [name, perks] of [['碑なし', []], ['碑あり', [{ id: 'dmg', n: 12 }, { id: 'hpp', n: 16 }, { id: 'ward', n: 8 }, { id: 'p:breath', n: 20 }]]] as const) for (const at of [6, 26, 46]) {
      const ns: number[] = []; const ends = { dead: 0, time: 0, far: 0 }; for (let seed = 1; seed <= 6; seed++) { const g = grown(seed, at); bless(g, [...perks]); let on = false; let end: 'dead' | 'time' | 'far' = 'far'; for (let i = 0; i < 14; i++) { const r = run(g, on ? g.trip!.tale : floorTale(g.deep + 1), on); if (r !== 'ok') { end = r; break; } conquer(g); on = true; const low = g.party.some((id) => g.members[id]!.lp < sheetOf(g.members[id]!).maxLp * 0.5); const o = g.dive!.doors!; expect(o.every((d) => DOORS[d])).toBe(true); expect(descend(g, low && o.includes('rest') ? 'rest' : pick(o))).toBe(true); } ends[end]++; ns.push(g.dive?.n ?? 0); if (g.dive?.n) { surface(Object.assign(g, { trip: null })); town(g); } } out.push(`${name} ${at}層から：${ns.join(',')} ${JSON.stringify(ends)}`);
    }
    console.log(out.join('\n'));
  }, 90000);
  it('語り直しは、果たせる強さ', () => {
    setAim(0.35); const out: string[] = []; for (const h of HEROES) { const t: number[] = [0, 0, 0, 0, 0]; for (let seed = 1; seed <= 4; seed++) { setRandom(mulberry32(seed * 71)); const g = newGame(h.id); for (let i = 0; i < 40 && !g.ended; i++) { const keep = JSON.stringify(g); const r = run(g, mainTale(g)!); if (r === 'ok') { finish(g); town(g); } else if (r === 'dead') Object.assign(g, JSON.parse(keep)); else retreat(g); } for (let i = 0; i < 5; i++) { const keep = JSON.stringify(g); if (run(g, echoOf(g, i)) === 'ok') t[i]!++; Object.assign(g, JSON.parse(keep)); } } out.push(`${h.id} ${t.map((x) => `${x}/4`).join(' ')}`); }
    console.log('語り直し', out.join('\n'));
  }, 60000);
});

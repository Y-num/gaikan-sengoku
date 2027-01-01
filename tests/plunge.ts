/** 続けてどこまで下りられるか。種を入れ直すので、始める層と碑の有無ごとに別々に走らせられる */
import { expect } from 'vitest';
import type { Game } from '../src/saga/types';
import { bless, conquer, finish, mainTale, newGame, retreat, surface } from '../src/saga/game';
import { HEROES } from '../src/saga/tales';
import { mulberry32, pick, setRandom } from '../src/saga/rng';
import { sheetOf } from '../src/saga/grow';
import { floorTale } from '../src/saga/depths';
import { DOORS, descend } from '../src/saga/dive';
import { run, setAim, town } from './auto';

const grown = (seed: number, deep: number): Game => { setRandom(mulberry32(seed * 31)); const g = newGame(HEROES[seed % 3]!.id); for (let i = 0; i < 160 && g.deep < deep; i++) { const story = !g.ended && g.deep >= (g.chapter + 1) * 6; const keep = JSON.stringify(g); const r = run(g, story ? mainTale(g)! : floorTale(g.deep + 1)); if (r === 'ok') { finish(g); town(g); } else if (r === 'dead') Object.assign(g, JSON.parse(keep)); else retreat(g); } return g; };
const PERKS = { 碑なし: [], 碑あり: [{ id: 'dmg', n: 12 }, { id: 'hpp', n: 16 }, { id: 'ward', n: 8 }, { id: 'p:breath', n: 20 }] };
export function plunge(name: keyof typeof PERKS, at: number, seeds = [1, 2, 3, 4, 5, 6]): string {
  setAim(0.35);
  const ns: number[] = []; const ends = { dead: 0, time: 0, far: 0 }; for (const seed of seeds) { const g = grown(seed, at); bless(g, [...PERKS[name]]); let on = false; let end: 'dead' | 'time' | 'far' = 'far'; for (let i = 0; i < 14; i++) { const r = run(g, on ? g.trip!.tale : floorTale(g.deep + 1), on); if (r !== 'ok') { end = r; break; } conquer(g); on = true; const low = g.party.some((id) => g.members[id]!.lp < sheetOf(g.members[id]!).maxLp * 0.5); const o = g.dive!.doors!; expect(o.every((d) => DOORS[d])).toBe(true); expect(descend(g, low && o.includes('rest') ? 'rest' : pick(o))).toBe(true); } ends[end]++; ns.push(g.dive?.n ?? 0); if (g.dive?.n) { surface(Object.assign(g, { trip: null })); town(g); } } return (`${name} ${at}層から：${ns.join(',')} ${JSON.stringify(ends)}`);
}

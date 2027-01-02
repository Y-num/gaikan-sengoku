import { expect, it } from 'vitest';
import { finish, mainTale, newGame, retreat } from '../src/saga/game';
import { HEROES } from '../src/saga/tales';
import { mulberry32, setRandom } from '../src/saga/rng';
import { siteLv, siteTale, sitesAt } from '../src/saga/towns';

import { run, setAim, stat, town } from './auto';

/** 全編の自動プレイ。主人公ごとにファイルを分けて、同時に走らせる */
export const saga = (hero: string) => {
  for (const h of HEROES.filter((x) => x.id === hero)) for (const skill of [0.1, 0.5]) it(`${h.title}：目押し${skill * 100}%`, () => {
    setAim(skill); const line: string[] = []; const tally = { ok: 0, dead: 0, time: 0 }; stat.rounds = stat.battles = stat.lose = stat.br = stat.bb = stat.bl = 0; const per: Record<string, number[]> = {};
    for (let seed = 1; seed <= 12; seed++) {
      setRandom(mulberry32(seed * 97 + h.id.length)); const g = newGame(h.id); let guard = 0; let stuck = 0;
      while (!g.ended && guard++ < 60) { /* 腕が1割だと、40回に収まらない回が1割ほどある。3度つづけて果たせないときは、近くの冒険地で力をつける */ const near = stuck >= 3 ? sitesAt(g, g.at) : []; const site = near[guard % Math.max(1, near.length)]; const tale = site ? siteTale(site.id, siteLv(g, site.id)) : guard % 3 === 2 && g.subs.length ? g.subs[0]! : mainTale(g)!; const keep = JSON.stringify(g); const r = run(g, tale); tally[r]++; stuck = r === 'ok' || site ? 0 : stuck + 1; if (tale.main) { const p = (per[tale.id] ??= [0, 0, 0]); p[0]!++; if (r === 'ok') p[1]!++; p[2]! += g.trip!.turn / tale.turns; } if (r === 'ok') { finish(g); town(g); } else if (r === 'dead') { Object.assign(g, JSON.parse(keep)); } else retreat(g); }
      expect(g.ended).toBe(true);
    }
    for (const [k, v] of Object.entries(per)) line.push(`${k} ${Math.round((v[1]! / v[0]!) * 100)}%/${(v[2]! / v[0]!).toFixed(2)}`);
    console.log(h.id, skill, JSON.stringify(tally), `雑魚${stat.battles} ${(stat.rounds / stat.battles).toFixed(1)}T 負${stat.lose} / 主${stat.bb} ${(stat.br / stat.bb).toFixed(1)}T 負${stat.bl}`, line.join('  '));
  }, 60000);
};

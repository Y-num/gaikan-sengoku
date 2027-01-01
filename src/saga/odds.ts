/** 勝算の見立て。隊の写しで、おまかせの戦いを何度か最後まで試し、勝てた割合から読む */
import type { Battle, Game, Link } from './types';
import { ACTS, canLink, danger, dealCuts, endRound, find, foeAct, startBattle, unleash } from './fight';
import { advise, aimOf, bestForm, deed } from './ploy';
import { isMove } from './tactics';
import { EYES, battleEyes } from './reel';
import { meeting } from './trip';
import { rnd } from './rng';

/** 1度だけ最後まで戦う。g は書きかわるので、写しを渡す */
export function spar(g: Game): boolean {
  const t = g.trip!; const b: Battle = startBattle(g, meeting(t)!);
  for (let r = 0; r < 25 && !b.result; r++) {
    const plan = advise(g, b).slice(0, ACTS); b.form = bestForm(b, plan); b.lead = plan[0]?.who; const acted = [...new Set(plan.map((p) => p.who))]; dealCuts(b, plan.length, t.edge); let held: Link[] = []; const loose = (cut = false) => { const h = held; held = []; if (h.length && !b.result) unleash(g, b, h, cut); return h.length; };
    for (let i = 0; i < plan.length && !b.result; i++) {
      const p = plan[i]!; const f = find(b, p.who); if (f.out || f.ail.stun) loose(); else if (isMove(p.art)) { loose(); if (!b.result) deed(g, b, p); } else { held.push({ plan: p, lv: battleEyes(aimOf(g, b, p), p.art)[Math.floor(rnd() * EYES)]! }); if (!(canLink(p, plan[i + 1]) && danger(b, i, plan.length) < 45)) loose(); }
      for (const c of b.cuts.filter((x) => x.gap === i)) { if (b.result) break; const n = loose(true); if (!b.result) foeAct(g, b, c.uid, acted, n); }
    }
    loose(); if (!b.result) endRound(g, b, acted);
  }
  return b.result === 'win';
}
export interface Odds { rate: number; name: string; tone: 'good' | 'even' | 'bad' }
export function odds(g: Game, n = 10): Odds { const s = JSON.stringify(g); let w = 0; for (let i = 0; i < n; i++) if (spar(JSON.parse(s) as Game)) w++; const r = w / n; return { rate: Math.round(r * 100), name: r >= 0.95 ? '楽勝' : r >= 0.75 ? '優勢' : r >= 0.45 ? '互角' : r >= 0.15 ? '劣勢' : '無謀', tone: r >= 0.75 ? 'good' : r >= 0.45 ? 'even' : 'bad' }; }

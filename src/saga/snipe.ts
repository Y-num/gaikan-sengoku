/** 気づかれる前に、遠くから撃つ。弓・投げ短剣・投げ槍で、盤の上の敵に先に傷を負わせる */
import type { Game, Grade, Kind, Token } from './types';
import { sheetOf } from './grow';
import { gap } from './board';
import { isOk } from './reel';
import { nameOf } from './people';
import { gain } from './gifts';
import { FOES } from './foes';
import { alive, call, check, hardness, here, hurt, mark, shown, type Check, type Note } from './trip';
import { aloft, hurtText, spent, wound } from './edge';
import { clamp } from './rng';

const REACH: Partial<Record<Kind, number>> = { bow: 3, dagger: 2, spear: 2 }; const KINDS_OF = Object.keys(REACH) as Kind[]; const WORD: Partial<Record<Kind, string>> = { bow: '矢を射る', dagger: '短剣を投げる', spear: '槍を投げる' };
const reach = (g: Game, id: string, k: Kind) => { const n = sheetOf(g.members[id]!).skills[k] ?? 0; return n ? Math.min(6, REACH[k]! + Math.floor(n / 2) + Number(aloft(g.trip!))) : 0; };
export const farShot = (g: Game) => Math.max(0, ...alive(g).flatMap((m) => KINDS_OF.map((k) => reach(g, m.id, k))));
/** ねらえる敵 */
export const marks = (g: Game): Token[] => { const t = g.trip!; const n = farShot(g); return n && t.meet === null ? t.tokens.filter((k) => shown(t, k) && t.cells[k.at]!.seen && !spent(k) && k.at !== t.at && gap(here(t), t.cells[k.at]!) <= n) : []; };
export function shotCheck(g: Game, k: Token): Check | null { const t = g.trip!; const d = gap(here(t), t.cells[k.at]!); const diff = clamp(1 + Math.ceil(d / 2) + Math.floor(hardness(t) / 4) + Number(k.boss), 1, 6); return alive(g).flatMap((m) => KINDS_OF.filter((x) => reach(g, m.id, x) >= d).map((x) => check(g, x, diff, WORD[x]!, m.id))).sort((a, b) => b.rate - a.rate)[0] ?? null; }
export function shoot(g: Game, k: Token, grade: Grade, ck: Check): Note {
  const t = g.trip!; const m = g.members[ck.who]!; mark(m, ck.kind, grade); const who = nameOf(ck.who); const foe = FOES[k.foes[0]!]!.name; if (grade === 'bomb') { const n = call(t, 6); return { text: `弦がはね、${who}の手を打った。${hurt(m, 8)}${n ? '\n音で敵に気づかれた' : ''}`, tone: 'bad' }; }
  if (!k.boss) k.mode = 'hunt'; if (!isOk(grade)) return { text: `${who}のねらいは外れ、${foe}の足もとに刺さった。${k.boss ? '' : '\n敵がこちらに気づいた'}`, tone: 'info' };
  gain(g, 2); wound(k, 0.13 + (sheetOf(m).skills[ck.kind] ?? 0) * 0.02 + (grade === 'great' ? 0.09 : 0)); return { text: `${who}の一投が${foe}をとらえた。${hurtText(k)}${k.boss ? '' : '\n敵がこちらに気づいた'}`, tone: 'good' };
}

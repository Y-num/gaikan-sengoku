/** 石を投げて音を立てる。聞こえた敵は、こちらを追うのをやめて音のほうへ向かう */
import type { Cell, Game, Grade, Kind, Trip } from './types';
import { KINDS } from './kinds';
import { sheetOf } from './grow';
import { steps } from './board';
import { isOk } from './reel';
import { nameOf } from './people';
import { gain } from './gifts';
import { alive, call, check, hardness, here, mark, shown, type Check, type Note } from './trip';
import { clamp } from './rng';

/** スキルごとの、とどく枚数。2段上がるごとに1枚のびる */
const REACH: Partial<Record<Kind, number>> = { bow: 4, dagger: 3, tough: 3, earth: 3, sneak: 2 };
export const TOSS_KINDS = Object.keys(REACH) as Kind[]; export const tossNames = TOSS_KINDS.map((k) => KINDS[k].name).join('・');
const gap = (a: Cell, b: Cell) => { const q = a.q - b.q; const r = a.r - b.r; return (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2; };
const reachOf = (g: Game, id: string, k: Kind) => { const n = sheetOf(g.members[id]!).skills[k] ?? 0; return n ? Math.min(7, REACH[k]! + Math.floor(n / 2)) : 0; };
/** 隊でいちばん遠くへ投げられる枚数。0なら、スキルのある者がいない */
export const farthest = (g: Game) => Math.max(0, ...alive(g).flatMap((m) => TOSS_KINDS.map((k) => reachOf(g, m.id, k))));
/** 投げこめるマス。川も崖もこえてとどく */
export function targets(g: Game): number[] { const t = g.trip!; const n = farthest(g); return t.cells.filter((c) => c.seen && c.id !== t.at && c.id !== t.band?.at && c.kind !== 'start' && (!c.block || c.block.open) && gap(here(t), c) <= n).map((c) => c.id); }
/** そのマスまで投げるなら、だれがどのスキルで */
export function tossCheck(g: Game, at: number): Check | null { const t = g.trip!; const d = gap(here(t), t.cells[at]!); const diff = clamp(Math.ceil(d / 2) + Math.floor(hardness(t) / 3), 1, 6); return alive(g).flatMap((m) => TOSS_KINDS.filter((k) => reachOf(g, m.id, k) >= d).map((k) => check(g, k, diff, k === 'bow' ? '矢で物音を立てる' : '石を投げて音を立てる', m.id))).sort((a, b) => b.rate - a.rate)[0] ?? null; }
const EAR = 4;
/** 音の聞こえる敵 */
export const hearers = (t: Trip, at: number, ear = EAR) => { const d = steps(t.cells, at); return t.tokens.filter((k) => !k.boss && (d.get(k.at) ?? 99) <= ear); };
/** 見えている敵のうち、気をそらせるもの。マスをさがす手がかりにする */
export const inSight = (t: Trip) => t.tokens.filter((k) => !k.boss && shown(t, k) && t.cells[k.at]!.seen);
export function toss(g: Game, at: number, grade: Grade, ck: Check): Note {
  const t = g.trip!; mark(g.members[ck.who]!, ck.kind, grade); const who = nameOf(ck.who);
  if (grade === 'bomb') { const n = call(t, 7); return { text: `${who}の手がすべり、すぐ足もとで大きな音がした。${n ? '\n敵がこちらへ向かってくる' : ''}`, tone: 'bad' }; } if (!isOk(grade)) return { text: `${who}の石は、草の上に音もなく落ちた。`, tone: 'info' };
  const great = grade === 'great'; const ear = great ? EAR + 2 : EAR; t.noise = { at, left: great ? 5 : 3, ear }; const o = hearers(t, at, ear); for (const k of o) if (k.mode === 'hunt') k.mode = 'roam'; gain(g, 1); const seen = o.filter((k) => t.cells[k.at]!.seen).length;
  return { text: `からん、と遠くで音がした。${seen ? `敵${seen}組が、そちらへ顔を向ける。` : o.length ? '姿の見えない何かが、そちらへ動きだした。' : '聞いている者は、いないようだ。'}\n${t.noise.left}ターンのあいだ、気をそらす`, tone: 'good' };
}

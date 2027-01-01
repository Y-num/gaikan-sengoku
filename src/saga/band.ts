/** 隊を2つに分けて、盤の上で同時に動かす。両方が1回ずつ動いて、はじめて1ターンすぎる */
import type { Game, Trip } from './types';
import { near } from './board';
import { nameOf } from './people';
import { alive, tick, type Note, type Tick } from './trip';

/** 別の隊をつくれないわけ */
export function partLock(g: Game, team?: string[]): string | null { const t = g.trip!; const n = alive(g).length; if (t.band) return 'もう2つに分かれている'; if (t.meet !== null) return '敵の前では分かれられない'; if (t.away) return `別働隊がもどるまで、あと${t.away.left}ターン`; if (n < 2) return '分けるには、2人以上いる'; if (team) { if (!team.length) return '別の隊に入る者を選ぶ'; if (team.length >= n) return '残る者がいない'; } return null; }
const names = (ids: string[]) => ids.map(nameOf).join('と');
/** いま動かしている隊 */
export const crewNow = (g: Game) => { const t = g.trip!; return g.party.filter((id) => !t.band?.who.includes(id)); };
export function part(g: Game, team: string[]): Note { const t = g.trip!; const why = partLock(g, team); if (why) return { text: why, tone: 'bad' }; t.band = { who: g.party.filter((id) => team.includes(id)), at: t.at, owe: 0 }; t.owe = 0; return { text: `${names(t.band.who)}が、別の隊になった。\n両方の隊が1回ずつ動いて、1ターンすぎる`, tone: 'good' }; }
/** 動かす隊を入れかえる */
export function swap(g: Game) { const t = g.trip!; const b = t.band; if (!b) return; const who = crewNow(g); const at = t.at; const owe = t.owe ?? 0; t.at = b.at; t.owe = b.owe; t.band = { who, at, owe }; }
/** 同じマスで出会えば、また1つの隊になる */
export function joinUp(t: Trip): string[] | null { const b = t.band; if (!b || b.at !== t.at) return null; delete t.band; delete t.owe; return b.who; }
/** となりのマスにいる隊は、戦いに駆けつけて挟みうちにする */
export function rally(t: Trip) { const b = t.band; if (!b || !(b.at === t.at || near(t.cells[t.at]!, t.cells[b.at]!))) return; t.rally = b.who; delete t.band; delete t.owe; t.edge = 'ally'; }
/** 行動にかかったぶんを隊ごとに数え、両方がすませたぶんだけターンを進める */
export function lapse(g: Game, n: number): Tick & { turned: boolean } {
  const t = g.trip!; if (!t.band || t.band.hold || n <= 0) return { ...tick(g, Math.max(0, n)), turned: false }; t.owe = (t.owe ?? 0) + n; const m = Math.min(t.owe, t.band.owe); const r = tick(g, m); const b = t.band as Trip['band']; if (!b) return { ...r, turned: false };
  t.owe = Math.max(0, (t.owe ?? 0) - m); b.owe = Math.max(0, b.owe - m); const turned = t.meet === null && t.owe > b.owe; if (turned) swap(g); return { ...r, turned };
}
/** 自分から、もう一方の隊を動かす。先の行動がまだ終わっていなければ待つ */
export function turnTo(g: Game): string | null { const t = g.trip!; const b = t.band; if (!b || t.meet !== null) return '別の隊はいない'; if (b.owe > 0) return `${names(b.who)}は、あと${b.owe}ターン動けない`; swap(g); return null; }
/** もう一方の隊を待たせておく。待たせている間は、こちらの行動だけでターンが進む */
export function hold(g: Game): boolean { const b = g.trip!.band; if (!b) return false; if (b.hold) delete b.hold; else { b.hold = true; b.owe = 0; g.trip!.owe = 0; } return !!b.hold; }
/** 主人公のいない隊が敗れた。命からがら、もう一方の隊へ逃げもどる */
export const ROUT = 3;
export function rout(g: Game): Note | null { const t = g.trip!; if (!t.band?.who.includes(g.hero)) return null; const who = crewNow(g); const k = t.tokens.find((x) => x.id === t.meet); for (const id of who) { const m = g.members[id]!; m.lp = Math.max(1, m.lp); } if (k && !k.boss) k.mode = 'roam'; t.meet = null; t.split = null; t.edge = null; delete t.rally; t.at = t.band.at; delete t.band; delete t.owe; t.turn += ROUT; return { text: `${names(who)}は敗れ、傷だらけで逃げもどってきた。\n${ROUT}ターンすぎた`, tone: 'bad' }; }

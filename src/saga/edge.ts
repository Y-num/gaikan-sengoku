/** 出会う前につける差。盤の上で負わせた傷と不調が、そのまま戦いのはじめに効く */
import type { Ail, Cell, Game, Token, Trip } from './types';
import { hasBoon, neighbors, steps } from './board';
import { flies } from './cells';
import { clamp } from './rng';

/** 先に負わせられる傷の上限。主はしぶとい */
export const CAP = 0.6; export const LORD = 0.42;
const topOf = (k: Token) => (k.boss ? LORD : CAP);
/** 戦いのはじめに減っているHPの割合 */
export const hurtOf = (k: Token) => Math.min(topOf(k), (k.hurt ?? 0) + (k.weak ? 0.22 : 0));
export const spent = (k: Token) => hurtOf(k) >= topOf(k) - 0.005;
/** 傷を負わせ、合わせて何割減ったかを返す */
export function wound(k: Token, n: number): number { k.hurt = clamp((k.hurt ?? 0) + n * (k.boss ? 0.6 : 1), 0, topOf(k)); return hurtOf(k); }
/** 不調を重ねる。1つの相手に、いくつでも仕込める */
export function sap(k: Token, a: Ail) { if (!k.ail) k.ail = a; else if (!sapped(k, a)) k.more = [...(k.more ?? []), a]; }
export const sapsOf = (k: Token): Ail[] => [...(k.ail ? [k.ail] : []), ...(k.more ?? [])];
export const sapped = (k: Token, a: Ail) => sapsOf(k).includes(a);
export const hurtText = (k: Token) => `敵のHP-${Math.round(hurtOf(k) * 100)}%`;
/** 空にいる。翼のある獣に乗るか、風をまとっている */
export const aloft = (t: Trip) => flies(hasBoon(t, 'ride')?.fig) || !!hasBoon(t, 'wing');
/** 空から越えられる障害 */
export const flyOver = (t: Trip, c: Cell) => !!hasBoon(t, 'wing') && !!c.block && !c.block.open && ['water', 'cliff', 'thorn'].includes(c.block.type);
/** 敵の前から下がる。通ってきた、敵のいないマスへ */
export function fallBack(g: Game, k: Token): boolean {
  const t = g.trip!; const ok = (c: Cell) => c.id !== k.at && !t.tokens.some((x) => x.at === c.id) && (!c.block || c.block.open) && c.kind !== 'goal' && c.kind !== 'nest'; const d = steps(t.cells, k.at, true); const near = neighbors(t.cells, t.cells[k.at]!); const to = near.filter((c) => ok(c) && c.been)[0] ?? t.cells.filter((c) => ok(c) && c.been).sort((a, b) => (d.get(a.id) ?? 99) - (d.get(b.id) ?? 99))[0] ?? near.find(ok);
  if (!to) return false; t.at = to.id; t.meet = null; t.edge = null; t.split = null; delete t.rally; if (!k.boss) { k.hold = Math.max(k.hold ?? 0, 2); k.mode = 'hunt'; } return true;
}

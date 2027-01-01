/** 期限がすぎた迷宮では、1ターンごとに闇がせまる。終わりではないが、長くはもたない */
import type { Game } from './types';
import { sheetOf } from './grow';

export const DUSK = 4;
export function dusk(g: Game): string | null {
  const t = g.trip; if (!g.run || !t || t.turn <= t.tale.turns) return null; const deep = (t.turn - t.tale.turns) % DUSK === 0; for (const id of g.party) { const m = g.members[id]!; if (m.lp <= 0) continue; m.hp = Math.max(0, Math.round(m.hp - sheetOf(m).max * 0.08)); if (deep) m.lp -= 1; }
  for (const k of t.tokens) if (!k.boss) k.mode = 'hunt'; return deep ? '闇が骨までしみる。全員のLPが1減った' : '闇がせまる。全員のHPが減った';
}

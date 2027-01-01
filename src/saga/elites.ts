/** エリートの敵。群れの頭がまれに強い性質をもつ。倒せば、必ず良い品と名声が手に入る */
import type { Fighter, Tale, Token } from './types';
import { chance, pick } from './rng';
export interface Elite { id: string; name: string; desc: string; apply: (f: Fighter, moves: number) => void }
export const ELITES: Record<string, Elite> = Object.fromEntries(([
  { id: 'might', name: '剛力', desc: '攻めが強い', apply: (f) => { f.atk = Math.round(f.atk * 1.3); } },
  { id: 'iron', name: '鉄壁', desc: '守りがとても堅い', apply: (f) => { f.def = Math.round(f.def * 1.5 + 14); } },
  { id: 'swift', name: '俊足', desc: '1ターンに1回多く動く', apply: (f, n) => { f.moves = n + 1; } },
  { id: 'tough', name: '不死身', desc: 'LPが多い', apply: (f) => { f.lp += 3; f.maxLp += 3; } },
  { id: 'venom', name: '毒牙', desc: '攻撃で毒を負わせる', apply: (f) => { f.venom = true; } },
  { id: 'giant', name: '巨躯', desc: 'HPがとても多い', apply: (f) => { f.hp = Math.round(f.hp * 1.6); f.max = Math.round(f.max * 1.6); } },
] satisfies Elite[]).map((e) => [e.id, e]));
/** 頭ひとりをエリートにする。HPも少し多く、LPが1多い */
export function raise(f: Fighter, id: string, moves: number) { const e = ELITES[id]; if (!e) return; f.elite = id; f.name = `${e.name}の${f.name}`; f.hp = Math.round(f.hp * 1.2); f.max = Math.round(f.max * 1.2); f.lp += 1; f.maxLp += 1; e.apply(f, moves); }
/** エリートが出る割合。深いほど、試練の段が高いほど多い */
export const eliteRate = (t: Tale) => (t.floor ? (t.floor < 4 ? 0 : 0.09 + t.floor / 600) : t.rank >= 3 ? 0.09 : 0) + (t.trial ?? 0) * 0.04 + (t.fierce ? 0.5 : 0);
export const mightBe = (t: Tale): Partial<Token> => (chance(eliteRate(t)) ? { elite: pick(Object.keys(ELITES)) } : {});

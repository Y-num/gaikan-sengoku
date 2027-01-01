/** 周回をまたぐ受けつぎ。仲間の物語の進みと生き方、自分でつくった仲間を、主人公が変わっても残す */
import type { Game, Made, Member } from './types';
import { MADE } from './people';
import { readMade } from './make';
import { readPath } from './paths';

export interface Kept { path: Member['path']; made?: Made }
export type Crew = Record<string, Kept>; export const CREW_MAX = 60;
const keyOf = (id: string) => (MADE[id] ? (MADE[id]!.uid ? `c:${MADE[id]!.uid}` : null) : id);
/** 進んでいるほうを取る。同じ話数なら、いまの選び方を生かす */
const join = (now: Member['path'], old: Member['path']): Member['path'] => { const a = old.ch > now.ch ? old : now; const b = a === now ? old : now; return { ch: a.ch, on: Math.max(a.on, b.on), pick: [0, 1].map((i) => (a.pick[i]! >= 0 ? a.pick[i]! : b.pick[i]!)) as [number, number] }; };
/** 隊と記録をそろえる。隊の側に力が戻ったら lifted、記録が変わったら saved */
export function weave(crew: Crew, g: Game): { lifted: boolean; saved: boolean } {
  let lifted = false; let saved = false; for (const m of Object.values(g.members)) {
    const k = keyOf(m.id); if (!k) continue; const old = crew[k]; const made = MADE[m.id]; const p = old ? join(m.path, old.path) : m.path;
    if (p.ch !== m.path.ch || p.on !== m.path.on || p.pick.join() !== m.path.pick.join()) { m.path = { ...p, pick: [...p.pick] }; lifted = true; }
    /* 名もない寄り道は残さない。自分でつくった仲間は、進みがなくても名簿にのせる */ if (!old && !p.ch && !p.on && (!made || made.foe)) continue;
    const next: Kept = { path: { ch: p.ch, on: p.on, pick: [...p.pick] }, ...(made ? { made: { ...made, id: 'my:0' } } : {}) }; if (JSON.stringify(next) !== JSON.stringify(old)) { if (!old && Object.keys(crew).length >= CREW_MAX) continue; crew[k] = next; saved = true; }
  } return { lifted, saved };
}
/** 呼びもどせる仲間。いまの隊の名簿にいない者だけ */
export const away = (crew: Crew, g: Game) => Object.entries(crew).filter(([, x]) => x.made && !g.made.some((m) => m.uid === x.made!.uid)).map(([key, x]) => ({ key, made: x.made!, path: x.path }));
export function readCrew(x: unknown): Crew {
  if (typeof x !== 'object' || x === null || Array.isArray(x)) return {}; const out: Crew = {};
  for (const [k, v] of Object.entries(x).slice(0, CREW_MAX)) { if (typeof v !== 'object' || v === null) continue; const o = v as { path?: unknown; made?: unknown }; const path = readPath(o.path); if (k.startsWith('c:')) { const made = readMade(o.made); if (made?.uid && k === `c:${made.uid}`) out[k] = { path, made }; } else if (/^[a-z]{1,16}$/.test(k)) out[k] = { path }; } return out;
}

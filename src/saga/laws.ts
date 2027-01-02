/** 冒険地の決まり。潮の満ち引き、追ってくる足音、眠る主。場所ごとに、盤の動き方そのものがちがう */
import type { Cell, CellKind, Game, Token, Trip } from './types';
import { arrive, gap, hasBoon, lootFor, neighbors, pack, spot, steps } from './board';
import { FOES } from './foes';
import { chance, hashPick, irand, pick, shuffle } from './rng';
import type { Site } from './sites';

export type LawId = 'tide' | 'stalk' | 'dim' | 'crumble' | 'mirage' | 'gale' | 'spread' | 'holes' | 'stall' | 'sleeper' | 'runner' | 'echo' | 'beam' | 'shift' | 'chill' | 'thirst' | 'load' | 'beat' | 'lord';
/** 場所の決まり。name は盤の札、say は動いたときの言葉 */
export interface Law { id: LawId; name: string; say: string; /** 広がるマス、崩れたあと */ to?: 'burn' | 'wood' | 'ice' | 'fog' | 'mire' | 'miasma' | 'water' }
/** 決まりの、いまの様子。n はのこりの数、c は起きた回数や向き */
export interface LawState { n: number; c: number; at: number[] }
const L = (id: LawId, name: string, say: string, to?: Law['to']): Law => ({ id, name, say, ...(to ? { to } : {}) });
/** 名もない場所の決まり */
const WILD: Record<LawId, Law[]> = {
  tide: [L('tide', '水かさ', 'どこかで水門がひらき、低い道が沈んだ。')], stalk: [L('stalk', '足音', '後ろで、足音が1つ増えた。')], dim: [L('dim', '暗がり', '離れた所から、また闇にのまれていく。')], crumble: [L('crumble', 'ひび', '通ったあとの足場が、音を立てて抜けた。')], mirage: [L('mirage', '遠ざかる奥', '着いたはずの奥が、また遠くに見える。')], gale: [L('gale', '突風', '横なぐりの風に、体ごと運ばれた。')],
  spread: [L('spread', '火の手', '火が、となりへ燃えうつった。', 'burn'), L('spread', 'のびる茂み', '目をはなしたすきに、茂みがのびている。', 'wood'), L('spread', '瘴気', '重い息のような霧が、じわりと広がった。', 'miasma')], holes: [L('holes', '巣穴', '巣穴から、何かがはい出してきた。')], stall: [L('stall', '物売り', '')], sleeper: [L('sleeper', '寝息', '奥から聞こえていた寝息が、やんだ。')], runner: [L('runner', '逃げ足', '相手はこちらを見るなり、身をひるがえした。')], echo: [L('echo', 'あとをつける影', '自分たちの足あとを、だれかがなぞっている。')],
  beam: [L('beam', '見張りの灯', '灯がこちらをなでた。見つかった。')], shift: [L('shift', '動く道', '地面がずれ、道のならびが変わった。')], chill: [L('chill', '体温', '手足の感覚がない。このままでは、もたない。')], thirst: [L('thirst', '水ぶくろ', 'のどが焼ける。水がもう無い。')], load: [L('load', '荷の重さ', '荷が肩に食いこみ、足が止まった。')], beat: [L('beat', '太鼓', '太鼓が鳴った。敵がいっせいに動く。')], lord: [L('lord', '出歩く主', '主の足音が、こちらへ曲がった。')],
};
/** 目的に合わない決まりは選ばない */
const FIT: Record<Site['kind'], LawId[]> = { boss: ['beat', 'runner', 'sleeper', 'holes', 'lord', 'echo', 'spread', 'shift', 'gale', 'beam'], reach: ['tide', 'stalk', 'crumble', 'mirage', 'gale', 'spread', 'beam', 'chill', 'thirst', 'dim', 'beat'], gather: ['load', 'stall', 'dim', 'shift', 'tide', 'spread', 'echo', 'holes', 'chill', 'mirage'] };
/** 見つけた場所の決まり。同じ名からは、いつも同じ */
export const wildLaw = (x: Site): Law => hashPick(WILD[hashPick(FIT[x.kind], `${x.id}~law`)], `${x.id}~law2`);

/** 手間のかかる決まりには、期限を足す */
export const LAW_TIME: Partial<Record<LawId, number>> = { stall: 1.15, echo: 1.1, tide: 1.18, mirage: 1.4, holes: 1.4, gale: 1.1, stalk: 1.18, load: 1.15, dim: 1.12, crumble: 1.08, beat: 1.06, runner: 1.25 };
/* ───── はじめの仕込み ───── */
const shutCell = (c: Cell) => !!c.block && !c.block.open;
/** なくてはならない所。灯、目的地、探し物の箱 */
const keys = (t: Trip) => t.cells.filter((c) => c.kind === 'goal' || (c.kind === 'lamp' && !c.done) || (c.chest?.loot.t === 'quest' && !c.chest.open) || t.band?.at === c.id);
/** ここをふさいでも、大事な所へ着けるか。扉のしまった奥は、通り道に数えない */
function spareable(t: Trip, ids: number[], must = keys(t)): boolean {
  const off = new Set(ids); const goal = t.cells.find((c) => c.kind === 'goal'); const walk = (cut: Set<number>) => { const seen = new Set([t.at]); const q = [t.at]; while (q.length) { const id = q.shift()!; if (id === goal?.id) continue; for (const n of neighbors(t.cells, t.cells[id]!)) if (!seen.has(n.id) && !shutCell(n) && !cut.has(n.id)) { seen.add(n.id); q.push(n.id); } } return seen; };
  const was = walk(new Set()); const now = walk(off); return must.every((k) => !was.has(k.id) || now.has(k.id));
}
const busy = (t: Trip, id: number) => id === t.at || t.band?.at === id || t.tokens.some((k) => k.at === id) || !!t.works?.some((w) => w.at === id);
const bare = (t: Trip) => t.cells.filter((c) => c.kind === 'plain' && !c.isle && !busy(t, c.id));
const bury = (c: Cell, type: 'water' | 'cliff', diff: number) => { c.kind = 'block'; c.block = { type, diff, open: false }; delete c.trap; delete c.beast; delete c.done; };
const WAIT: Partial<Record<LawId, number>> = { tide: 6, stalk: 5, gale: 4, spread: 3, holes: 9, sleeper: 3, beam: 2, shift: 5, chill: 10, thirst: 12, beat: 4, lord: 5 };
/** 盤ができたあとに、決まりを仕込む */
export function layLaw(t: Trip): void {
  const law = t.tale.law; if (!law) return; const s: LawState = (t.law = { n: WAIT[law.id] ?? 0, c: 0, at: [] }); const size = t.tale.size; const d = steps(t.cells, 0); const far = (n: number) => shuffle(bare(t).filter((c) => !c.trap && (d.get(c.id) ?? 0) >= n)); const diff = Math.min(5, 1 + Math.floor(t.tale.rank * 0.6)); const boss = t.tokens.find((k) => k.boss);
  if (law.id === 'tide') { const low = shuffle(t.cells.filter((c) => !c.isle && !c.block && !busy(t, c.id) && ['plain', 'cover', 'herb', 'wood'].includes(c.kind) && (d.get(c.id) ?? 0) >= 2)); for (const keep of [true, false]) for (const c of low) { if (s.at.length >= (keep ? Math.round(size * 0.9) : Math.ceil(size * 0.5))) break; if (!s.at.includes(c.id) && (!keep || spareable(t, [...s.at, c.id]))) s.at.push(c.id); } for (const id of s.at) { const c = t.cells[id]!; bury(c, 'water', diff); c.block!.open = true; } }
  else if (law.id === 'spread') { const o = far(4); o.slice(0, 2).forEach((c) => { c.kind = law.to as CellKind; s.at.push(c.id); }); }
  else if (law.id === 'holes') far(3).slice(0, size >= 8 ? 3 : 2).forEach((c) => { c.kind = 'nest'; delete c.trap; c.seen = true; s.at.push(c.id); });
  else if (law.id === 'stall') for (const c of t.cells) { const b = c.chest; if (!b || c.isle) continue; b.locked = false; b.trap = null; b.read = true; b.price = b.loot.t === 'quest' ? 15 + t.tale.rank * 10 : b.loot.t === 'weapon' ? 60 + t.tale.rank * 45 : 20 + t.tale.rank * 12; }
  else if (law.id === 'sleeper' && boss) boss.weak = true;
  else if (law.id === 'gale' || law.id === 'beam') s.c = irand(0, 5);
  else if (law.id === 'lord') { delete t.door; if (boss && boss.foes.length < 4) boss.foes = [...boss.foes, boss.foes[1] ?? boss.foes[0]!]; }
  else if (law.id === 'chill' || law.id === 'thirst') far(2).slice(0, size >= 8 ? 3 : 2).forEach((c) => { c.kind = law.id === 'chill' ? 'camp' : 'spring'; });
}

/* ───── ターンごと ───── */
export interface Happened { text?: string; bad?: boolean; at?: number; /** 敵とぶつかった */ meet?: Token }
const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]] as const; const ARROW = ['→', '↗', '↖', '←', '↙', '↘'];
/** 隊のほうへ1歩。ぶつかれば true */
function toward(t: Trip, k: Token, to = t.at): boolean { if (k.hold) return false; const d = steps(t.cells, to); const now = d.get(k.at) ?? 99; if (now >= 99) return false; const n = neighbors(t.cells, t.cells[k.at]!).filter((x) => !shutCell(x) && (x.kind !== 'goal' || k.boss) && x.id !== t.band?.at && !t.tokens.some((o) => o !== k && o.at === x.id)).find((x) => (d.get(x.id) ?? 99) < now); if (!n || (n.id === t.at && t.cells[t.at]!.kind === 'cover')) return false; k.at = n.id; return n.id === t.at; }
const born = (t: Trip, at: number, foes: string[], mode: Token['mode']): Token => { t.seq += 1; const k: Token = { id: t.seq, at, foes, mode, boss: false, weak: false }; t.tokens.push(k); return k; };
const WARM: Record<'chill' | 'thirst', CellKind[]> = { chill: ['spring', 'camp', 'burn'], thirst: ['spring', 'pool', 'camp'] };
const sector = (t: Trip, id: number) => { const goal = spot(t.cells.find((c) => c.kind === 'goal')!); const p = spot(t.cells[id]!); const a = Math.atan2(goal.z - p.z, p.x - goal.x); return ((Math.round(a / (Math.PI / 3)) % 6) + 6) % 6; };
/** 1ターンすぎるたびに呼ばれる */
export function lawTurn(g: Game, t: Trip): Happened | null {
  const law = t.tale.law; const s = t.law; if (!law || !s || t.meet !== null) return null; const say = (text = law.say, o: Partial<Happened> = {}): Happened => ({ text, bad: true, at: t.at, ...o }); const here = t.cells[t.at]!; const boss = t.tokens.find((k) => k.boss); const hid = !!hasBoon(t, 'hide') || here.kind === 'cover';
  switch (law.id) {
    case 'tide': { if (--s.n > 0) return null; s.n = 6; s.c += 1; const high = s.c % 2 === 1; for (const id of s.at) { const c = t.cells[id]!; if (c.block && !c.block.by && (!high || !busy(t, id))) c.block.open = !high; } if (high) return say(); const c = s.c === 2 ? t.cells[shuffle(s.at).find((id) => !busy(t, id)) ?? -1] : undefined; if (c) { s.at = s.at.filter((id) => id !== c.id); delete c.block; c.kind = 'chest'; c.chest = { diff: 1, locked: false, trap: null, read: false, open: false, loot: lootFor(t.tale) }; c.seen = true; } return say(c ? '水が引いた。ぬれた地面に、箱が1つ残っている。' : '水が引いた。', { bad: false, at: c?.id ?? t.at }); }
    case 'stalk': { const k = t.tokens.find((x) => s.at.includes(x.id)); if (!k) { if (s.c >= 2 || --s.n > 0) return null; const d = steps(t.cells, t.at); const o = t.cells.filter((c) => c.been && !busy(t, c.id) && (d.get(c.id) ?? 0) >= 3).sort((a, b) => d.get(a.id)! - d.get(b.id)!)[0]; if (!o) return null; s.c += 1; s.n = 9; s.at = [born(t, o.id, pack(t.tale), 'guard').id]; return say(law.say, { at: o.id }); } return !hid && chance(0.72) && toward(t, k) ? { meet: k } : null; }
    case 'echo': { s.at.push(t.at); if (s.at.length > 60) s.at.shift(); const k = t.tokens.find((x) => x.id === s.n); if (!k) { if (s.n || t.turn < 6 || s.at.length < 5) return null; const at = s.at[s.at.length - 5]!; if (busy(t, at) || at === 0) return null; s.at = s.at.slice(-5); s.n = born(t, at, FOES.shade!.rank <= t.tale.rank + 1 ? Array.from({ length: Math.min(3, Math.max(1, t.tale.rank - 1)) }, () => 'shade') : pack(t.tale), 'guard').id; return say(law.say, { at }); } if (k.hold) return null; const i = s.at.indexOf(k.at); const next = s.at[i + 1]; if (next === undefined || (next !== t.at && t.tokens.some((o) => o !== k && o.at === next)) || next === t.band?.at || shutCell(t.cells[next]!)) return null; s.at = s.at.slice(i + 1); k.at = next; return next === t.at ? { meet: k } : null; }
    case 'dim': { const lit = t.cells.filter((c) => (c.kind === 'lamp' || c.kind === 'engine') && c.done); const near = [here, ...(t.band ? [t.cells[t.band.at]!] : []), ...lit]; let n = 0; for (const c of t.cells) if (c.seen && c.id !== 0 && !lit.includes(c) && near.every((x) => gap(x, c) > (x === here && hasBoon(t, 'torch') ? 4 : 2))) { c.seen = false; n++; if (!s.at.includes(c.id)) s.at.push(c.id); } if (!n || s.c) return null; s.c = 1; return say(); }
    case 'gale': { if (--s.n > 0) return null; const [q, r] = DIRS[s.c]!; const arrow = s.c; s.n = 4; s.c = irand(0, 5); const to = t.cells.find((c) => c.q === here.q + q && c.r === here.r + r); if (hid || !to || shutCell(to) || to.kind === 'goal' || t.band?.at === to.id || t.tokens.some((k) => k.at === to.id)) return null; arrive(t, to.id); return say(`${law.say}${ARROW[arrow]}`); }
    case 'spread': { if (--s.n > 0) return null; s.n = 3; if (s.at.length >= t.tale.size * 1.2) return null; const o = shuffle(s.at).flatMap((id) => neighbors(t.cells, t.cells[id]!)).find((c) => c.kind === 'plain' && !busy(t, c.id)); if (!o) return null; o.kind = law.to as CellKind; o.done = false; delete o.trap; s.at.push(o.id); return o.seen && s.c++ % 3 === 0 ? say(law.say, { at: o.id }) : null; }
    case 'holes': { const live = s.at.filter((id) => t.cells[id]!.kind === 'nest' && !t.cells[id]!.done); if (!live.length) { if (s.c < 0 || !s.at.length) return null; s.c = -1; const n = 40 + t.tale.rank * 25; g.gold += n; return say(`最後の1つをふさいだ。もう、何も出てこない。お金+${n}`, { bad: false }); } if (--s.n > 0 || t.tokens.length > 8) return null; s.n = 9; const at = pick(live); if (busy(t, at)) return null; born(t, at, pack(t.tale).slice(0, 2), 'hunt'); return say(law.say, { at }); }
    case 'sleeper': { if (!boss?.weak || s.c) return null; s.n = Math.max(0, 3 - t.wins - (t.did?.loud ?? 0)); if (s.n) return null; s.c = 1; boss.weak = false; return say(); }
    case 'runner': { if (!boss || (t.door && t.door.lit < t.door.need) || (t.tale.goal.kind === 'gather' && t.got < (t.tale.goal.need ?? 0)) || s.c >= 4 || boss.hold) return null; const d = steps(t.cells, t.at); if ((d.get(boss.at) ?? 99) > 2) return null; const now = d.get(boss.at)!; const o = neighbors(t.cells, t.cells[boss.at]!).filter((c) => !shutCell(c) && c.id !== 0 && !busy(t, c.id) && (d.get(c.id) ?? 0) > now); const leap = o.length ? o : t.cells.filter((c) => !shutCell(c) && !c.isle && c.id !== 0 && c.kind !== 'goal' && !busy(t, c.id) && (d.get(c.id) ?? 0) >= 3 && d.get(c.id)! <= 6); if (!leap.length) return null; boss.at = pick(leap).id; s.c += 1; t.cells[boss.at]!.seen = true; if (s.c < 4) return say(law.say, { at: boss.at }); boss.weak = true; return say('逃げつかれて、とうとう足が止まった。', { bad: false, at: boss.at }); }
    case 'lord': { if (!boss || --s.n > 0) return null; s.n = 2; const first = !s.c; s.c = 1; if (hid) return null; const hit = toward(t, boss); if (hit) return { meet: boss }; return first ? say(law.say, { at: boss.at }) : null; }
    case 'beam': { if (--s.n > 0) return null; s.n = 2; s.c = (s.c + 1) % 6; const goal = t.cells.find((c) => c.kind === 'goal')!; for (const c of shuffle(t.cells.filter((c) => !c.seen && c.id !== goal.id && gap(c, goal) <= 5 && sector(t, c.id) === s.c)).slice(0, 2)) c.seen = true; if (hid || here.kind === 'goal' || sector(t, t.at) !== s.c || gap(here, goal) > 7) return null; const o = t.tokens.filter((k) => !k.boss && k.mode !== 'hunt'); if (!o.length) return null; o.forEach((k) => { k.mode = 'hunt'; }); return say(); }
    case 'shift': { if (--s.n > 0) return null; s.n = 5; const d = steps(t.cells, t.at); const o = shuffle(t.cells.filter((c) => d.has(c.id) && !c.been && !c.isle && !busy(t, c.id) && !['start', 'goal', 'event', 'block', 'lamp', 'engine'].includes(c.kind) && gap(c, here) > 1)).slice(0, 7); if (o.length < 3) return null; const was = o.map((c) => ({ kind: c.kind, chest: c.chest, trap: c.trap, beast: c.beast, done: c.done })); o.forEach((c, i) => { const w = was[(i + 1) % o.length]!; for (const k of ['chest', 'trap', 'beast', 'done'] as const) delete c[k]; c.kind = w.kind; if (w.chest) c.chest = w.chest; if (w.trap) c.trap = w.trap; if (w.beast) c.beast = w.beast; if (w.done) c.done = true; c.seen = false; }); return say(); }
    case 'chill': case 'thirst': { const top = WAIT[law.id]!; if (WARM[law.id].includes(here.kind) || (law.id === 'chill' && here.kind === 'lamp' && here.done) || (here.kind === 'start')) { s.n = top; s.c = 0; return null; } s.n = Math.max(0, s.n - 1); if (s.n) return null; const n = 2 + t.tale.rank; for (const m of Object.values(g.members)) if (g.party.includes(m.id) && m.lp > 0) m.hp = Math.max(1, Math.round(m.hp - n)); return s.c++ % 4 === 0 ? say(`${law.say}全員のHP-${n}`) : null; }
    case 'beat': { s.n -= 1; const all = t.tokens.filter((k) => !k.boss); if (s.n > 0) { all.forEach((k) => { k.hold = Math.max(1, k.hold ?? 0); }); return null; } s.n = 4; const d = steps(t.cells, t.at); let any = false; for (const k of all) { if (k.hold && k.hold > 1) continue; delete k.hold; if (hid || (d.get(k.at) ?? 99) > 7) continue; any = true; for (let i = 0; i < 2; i++) if (toward(t, k)) return say(law.say, { meet: k }); k.hold = 1; } return any ? say() : null; }
    default: return null;
  }
}
/** マスを移ったときに起きること。from は、いま出てきたマス */
export function lawStep(t: Trip, from: number): { text: string; bad: boolean } | null {
  const law = t.tale.law; const s = t.law; if (!law || !s) return null;
  if (law.id === 'crumble') { const c = t.cells[from]!; if (c.kind !== 'plain' || busy(t, from) || !chance(0.65) || !spareable(t, [from])) return null; bury(c, law.to === 'water' ? 'water' : 'cliff', Math.min(5, 1 + Math.floor(t.tale.rank * 0.6))); return s.c++ % 3 === 0 ? { text: law.say, bad: true } : null; }
  if (law.id === 'load') { if (!t.got) return null; s.c += 1; if (s.c % Math.max(2, 5 - t.got)) return null; t.turn += 1; return { text: `${law.say}1ターンよけいにすぎた。`, bad: true }; }
  if (law.id === 'mirage') {
    const goal = t.cells.find((c) => c.kind === 'goal')!; if (s.c >= 2 || !goal.seen || gap(goal, t.cells[t.at]!) > 2 || t.at === goal.id || (t.door && t.door.lit < t.door.need)) return null; const d = steps(t.cells, t.at); const o = shuffle(bare(t).filter((c) => !c.trap && (d.get(c.id) ?? 0) >= 4)).find((c) => spareable(t, [c.id], keys(t).filter((k) => k !== goal))); if (!o) return null; goal.kind = 'plain'; o.kind = 'goal'; o.seen = true; for (const k of t.tokens) if (k.boss && k.at === goal.id) k.at = o.id; s.c += 1; return { text: law.say, bad: true };
  }
  return null;
}
/** 暗がりに沈んだマスを、果たしたときに数えなおす */
export function lawEnd(t: Trip): void { if (t.tale.law?.id === 'dim' && t.law) for (const id of t.law.at) if (t.cells[id]) t.cells[id]!.seen = true; }
/** 盤の札に出す、いまの様子 */
export function lawMark(t: Trip): { name: string; v: string } | null {
  const law = t.tale.law; const s = t.law; if (!law || !s) return null; const v = { tide: `${s.c % 2 ? '満' : '干'} ${s.n}`, stalk: t.tokens.some((k) => s.at.includes(k.id)) ? '近い' : s.c >= 2 ? '消えた' : '…', dim: '', crumble: '', mirage: '', gale: `${ARROW[s.c]} ${s.n}`, spread: '', holes: `${s.at.filter((id) => t.cells[id]?.kind === 'nest' && !t.cells[id]!.done).length}`, stall: '', sleeper: s.c ? '起きた' : '●'.repeat(Math.max(1, s.n)), runner: '', echo: s.n && t.tokens.some((k) => k.id === s.n) ? '近い' : '…', beam: ARROW[s.c]!, shift: `${s.n}`, chill: `${s.n}`, thirst: `${s.n}`, load: `${t.got}`, beat: `${s.n}`, lord: (() => { const k = t.tokens.find((x) => x.boss); return k ? `あと${steps(t.cells, t.at).get(k.at) ?? '?'}歩` : ''; })() }[law.id]; return { name: law.name, v };
}
export const isLaw = (x: unknown): x is LawId => typeof x === 'string' && Object.hasOwn(WILD, x);

/** 冒険の行動。1つ行動するたびにターンが進み、敵のコマも動く */
import { dusk } from './dusk';
import { useOrb } from './rank';
import type { Mat, Work, Boon, BoonId, Cell, CellKind, Choice, Effect, Eye, Game, Grade, ItemId, Kind, Member, Token, Trap, Trip, Weapon } from './types';
import { ELEM, KINDS, TRAP_NAME, isArms, isElem } from './kinds';
import { bestSkill, sheetOf } from './grow';
import { RARITY, WEAR, craft, isWear, own, plain, topOf, weaponName } from './gear';
import { bestMod, gain } from './gifts';
import { addBook, bestPupil, drill, learn, mark } from './learn';
import { FOES } from './foes';
import { ITEMS, MATS, WEAPON } from './goods';
import { WORKS, WORK_LV, WORK_MAX, pace, workAt } from './works';
import { fieldEyes, isOk, okRate } from './reel';
import { lawStep, lawTurn } from './laws';
import { arrive, hasBoon, lootFor, near, neighbors, pack, revealNear, steps } from './board';
import { BEASTS, BOON, CELL, hardOf } from './cells';
import { present } from './crew';
import { mightBe } from './elites';
import { comeBack, luring } from './squad';
import { joinUp, rally, swap } from './band';
import { aloft, flyOver, sap, wound } from './edge';
import { talkCheck } from './parley';
import { nameOf } from './people';
import { meetMade, originOf } from './make';
import { chance, clamp, pick } from './rng';

export interface Note { text: string; tone: 'good' | 'bad' | 'info' }
export interface Check { kind: Kind; diff: number; who: string; eyes: Eye[]; title: string; rate: number }
export type ChestHow = 'look' | 'trap' | 'lock' | 'smash' | 'open';

/** その場で動ける者。隊を分けている間は、離れた者を数えない */
export const alive = (g: Game) => g.party.map((id) => g.members[id]!).filter((m) => m.lp > 0 && present(g.trip, m.id));
export const left = (t: Trip) => Math.max(0, t.tale.turns - t.turn);
export const here = (t: Trip) => t.cells[t.at]!;
export const tokenAt = (t: Trip, id: number) => t.tokens.find((k) => k.at === id && shown(t, k));
/** 集める冒険では、品物がそろうまで番人は姿を見せない */
export const shown = (t: Trip, k: Token) => !(k.boss && shutDoor(t)) && !(k.boss && t.tale.goal.kind === 'gather' && t.got < (t.tale.goal.need ?? 0));
/** 奥の扉が、まだ閉じているか。のこりの灯の数 */
export const shutDoor = (t: Trip) => (t.door ? Math.max(0, t.door.need - t.door.lit) : 0);
/** この旅でしたことを数える */
export const did = (t: Trip, k: string, n = 1) => { (t.did ??= {})[k] = (t.did[k] ?? 0) + n; };
export const meeting = (t: Trip) => t.tokens.find((k) => k.id === t.meet) ?? null;
export { mark };

export function check(g: Game, kind: Kind, diff: number, title: string, who?: string): Check {
  const m = (who ? g.members[who] : undefined) ?? bestSkill(g, kind); const s = sheetOf(m); const eyes = fieldEyes((s.skills[kind] ?? 0) + (s.mod.aim ?? 0), s.stats[KINDS[kind].stat], diff, `${m.id}${kind}${diff}${g.trip?.turn ?? 0}`);
  return { kind, diff, who: m.id, eyes, title, rate: okRate(eyes) };
}
const heal = (m: Member, n: number) => { const b = m.hp; m.hp = clamp(Math.round(m.hp + n), 0, sheetOf(m).max); return m.hp - b; };
/** 冒険の中の傷。HPが足りないとLPまで届く */
export function hurt(m: Member, n: number): string { const b = m.hp; m.hp = Math.max(0, Math.round(m.hp - n)); const over = n - b; if (over > 0 && m.lp > 1) { m.lp -= 1; return `${nm(m)} HP-${Math.round(b)} LP-1`; } return `${nm(m)} HP-${Math.round(Math.min(b, n))}`; }
const nm = (m: Member) => nameOf(m.id);
const note = (text: string, tone: Note['tone'] = 'info'): Note => ({ text, tone });
export const log = (t: Trip, s: string) => { t.log.push(s); if (t.log.length > 40) t.log.shift(); };

/* ───── 続く効き目 ───── */
export { hasBoon };
export const riding = (t: Trip) => hasBoon(t, 'ride') ?? null;
export function addBoon(t: Trip, b: Boon) { const old = t.boons.find((x) => x.id === b.id); const n = { ...b }; if (old) n.left = BOON[b.id].unit === '回' ? Math.min(5, old.left + b.left) : Math.max(old.left, b.left); t.boons = [...t.boons.filter((x) => x.id !== b.id), n]; if (b.id === 'ride') t.stride = 0; }
export function spendBoon(t: Trip, id: BoonId): boolean { const b = hasBoon(t, id); if (!b) return false; b.left -= 1; t.boons = t.boons.filter((x) => x.left > 0); return true; }
/** 敵と出会う。仕掛けておいた罠があれば、ここで効く */
function engage(t: Trip, k: Token) { t.meet = k.id; t.edge = null; if (spendBoon(t, 'snare')) { wound(k, 0.25); t.edge = 'ally'; } if (aloft(t)) t.edge = 'ally'; rally(t); }
/** 乗騎なら越えられる障害 */
export const rideOver = (t: Trip, c: Cell) => { const r = riding(t); return !!r && !!c.block && !c.block.open && !!BEASTS.find((b) => b.fig === r.fig)?.over.includes(c.block.type); };
/** 1歩にかかるターン。乗っていれば2歩で1ターン */
export function stepCost(t: Trip): number { if (!riding(t)) return 1; t.stride = (t.stride + 1) % 2; return t.stride ? 0 : 1; }
export const hardness = (t: Trip) => hardOf(t.tale);

/* ───── ターンの終わり ───── */
export interface Tick { /** 建物から届いた実り */ news: { at: number; text: string; bad: boolean }[]; moves: { id: number; from: number; to: number }[]; met: boolean; over: boolean }
export function tick(g: Game, n = 1): Tick {
  const t = g.trip!; const from = new Map(t.tokens.map((k) => [k.id, k.at])); const news: Tick['news'] = [];
  for (let i = 0; i < n && !t.meet; i++) {
    t.turn += 1; for (const b of t.boons) if (BOON[b.id].unit === 'ターン') b.left -= 1; t.boons = t.boons.filter((b) => b.left > 0); const veil = !!hasBoon(t, 'hide') || luring(t);
    // 2つの隊のうち、近いほうが追われる。茂みにいる隊は見つからない
    const spots = [t.at, ...(t.band ? [t.band.at] : [])].map((at) => ({ at, d: steps(t.cells, at), hid: veil || t.cells[at]!.kind === 'cover' })); const open = spots.filter((s) => !s.hid); const reach = (id: number) => Math.min(99, ...open.map((s) => s.d.get(id) ?? 99)); const hum = t.noise ? steps(t.cells, t.noise.at) : null; for (const w of [...(t.works ?? [])]) { w.wait -= 1; if (w.wait <= 0) news.push(yieldOf(g, w)); }
    if (t.away) { t.away.left -= 1; if (t.away.left <= 0) news.push(comeBack(g)); }
    for (const k of t.tokens) {
      if (k.boss || t.meet) continue; if (k.hold) { k.hold -= 1; if (!k.hold) delete k.hold; continue; } const c = t.cells[k.at]!; const far = reach(k.at); const heard = hum && (hum.get(k.at) ?? 99) <= t.noise!.ear; if (k.mode === 'guard' && !heard) continue;
      let to: Cell | undefined; const free = neighbors(t.cells, c).filter((x) => (!x.block || x.block.open) && x.id !== 0 && x.kind !== 'goal' && !t.tokens.some((o) => o !== k && o.at === x.id));
      // 音を聞いた敵は、番を離れてでも見に行き、鳴りやむまでそこを調べる
      if (heard) { const n = hum.get(k.at)!; if (n > 0 && chance(0.92)) to = free.filter((x) => !spots.some((s) => s.at === x.id)).find((x) => (hum.get(x.id) ?? 99) < n); }
      else if ((k.mode === 'hunt' ? far <= 4 : far <= 1) && chance(k.mode === 'hunt' ? 0.7 : 0.45)) to = free.find((x) => reach(x.id) < far); else if (chance(0.55)) { const o = free.filter((x) => !spots.some((s) => s.hid && s.at === x.id)); if (o.length) to = pick(o); }
      if (to) { k.at = to.id; if (k.at === t.at) engage(t, k); else if (k.at === t.band?.at) { swap(g); engage(t, k); } }
    }
    const law = lawTurn(g, t); if (law) { if (law.text) news.push({ at: law.at ?? t.at, text: law.text, bad: !!law.bad }); if (law.meet && t.meet === null) engage(t, law.meet); }
    if (t.noise && --t.noise.left <= 0) delete t.noise; const dark = dusk(g); if (dark) { news.push({ at: t.at, text: dark, bad: true }); if (g.members[g.hero]!.lp <= 0) break; }
  }
  return { news, moves: t.tokens.flatMap((k) => (from.get(k.id) !== k.at ? [{ id: k.id, from: from.get(k.id)!, to: k.at }] : [])), met: !!t.meet, over: left(t) <= 0 };
}

/** 建物の実りを受け取る。ひどい建物は、たいてい困りごとを起こし、3回で崩れる */
function yieldOf(g: Game, w: Work): Tick['news'][number] {
  const t = g.trip!; const d = WORKS[w.id]; w.n += 1; w.wait = pace(w.id, w.lv); const say = (s: string, bits: string[], bad = false) => ({ at: w.at, text: `${s}　${bits.join('　')}`.trim(), bad });
  if (w.lv > 0 || w.n === 2) { const r = effect(g, d.give(w.n - 1), alive(g)[0]!.id); return say(`${w.name}${d.news}。`, r.bits); }
  const loss = Math.min(g.gold, 10); const fall = w.n >= 3; if (fall) t.works = t.works!.filter((x) => x !== w); if (w.n % 2 === 0 || !loss) return say(`${w.name}がまた壊れた。`, [], true);
  g.gold -= loss; return say(fall ? `${w.name}が、とうとう崩れた。` : `${w.name}から苦情が届いた。`, [`お金-${loss}`], true);
}
/** 建てる。同じマスに同じものを重ねれば大きくなり、数が多すぎれば古いものから人にゆずる */
function raise(g: Game, e: NonNullable<Effect['work']>, fine: boolean): string[] {
  const t = g.trip!; const d = WORKS[e.id]; const old = workAt(t); const bits: string[] = []; const same = old && old.id === e.id && !e.crude; const lv = e.crude ? 0 : Math.min(WORK_LV, (same ? old.lv + 1 : 1) + (fine ? 1 : 0)); const name = e.crude ? `ひどい${e.name}` : same && old.lv > 0 ? old.name : e.name;
  t.works = (t.works ?? []).filter((w) => w !== old); while (t.works.length >= WORK_MAX) { const w = t.works.shift()!; const n = w.lv * 25; g.gold += n; bits.push(`${w.name}は人にゆずった${n ? `　お金+${n}` : ''}`); }
  t.works.push({ id: e.id, name, at: t.at, lv, wait: pace(e.id, lv), n: 0 }); bits.unshift(e.crude ? `「${name}」が建ってしまった` : `「${name}」が${same && old.lv > 0 ? '大きくなった' : '建った'}。${pace(e.id, lv)}ターンごとに${d.desc}`); return bits;
}

/* ───── 移動 ───── */
export const canStep = (t: Trip, id: number) => { const c = t.cells[id]; return !!c && t.meet === null && near(here(t), c) && (!c.block || c.block.open || flyOver(t, c)) && !(c.kind === 'goal' && shutDoor(t)); };
export interface Step { flips: number[]; trap: Trap | null; met: boolean; notes: Note[]; slide: number | null; warped: boolean }
export function step(g: Game, id: number): Step {
  const t = g.trip!; const from = here(t); if (!t.cells[id]!.been) gain(g, 1); const flips = arrive(t, id); const met = joinUp(t); const c = here(t); const k = tokenAt(t, id); if (k) engage(t, k); const fly = aloft(t); const ride = riding(t) ?? (fly ? hasBoon(t, 'wing') : null); const out: Step = { flips, trap: null, met: !!k, notes: [], slide: null, warped: false }; if (met) out.notes.push(note(`${met.map(nameOf).join('と')}と合流した。`, 'good')); if (k) return out;
  if (c.trap?.live && !fly && chance((c.trap.known ? 0.35 : 0.62) * (ride ? 0.55 : 1))) { if (spendBoon(t, 'guard')) { c.trap.live = false; out.notes.push(note(`お守りが砕け、${TRAP_NAME[c.trap.type]}がそれた。`, 'good')); } else out.trap = c.trap; }
  const lv = c.lv; const all = (n: number) => { for (const m of alive(g)) m.hp = Math.max(1, Math.round(m.hp - n)); };
  if (c.kind === 'wood' && !ride) { t.turn += 1; out.notes.push(note('枝をかきわけて進んだ。1ターンよけいにすぎた。', 'bad')); }
  else if (c.kind === 'mire' && !ride) { t.turn += 1; out.notes.push(note('ぬかるみに足を取られた。1ターンよけいにすぎた。', 'bad')); }
  else if ((c.kind === 'burn' || c.kind === 'miasma') && !fly) {
    if (spendBoon(t, 'guard')) out.notes.push(note(`お守りが${c.kind === 'burn' ? '炎' : '瘴気'}を払った。`, 'good'));
    else if (c.kind === 'burn') { const n = 4 + lv * 4; all(n); out.notes.push(note(`足もとが燃えている。全員のHP-${n}`, 'bad')); }
    else { const n = 3 + lv * 4; all(n); const weak = alive(g).filter((m) => m.lp > 2).sort((x, y) => x.hp - y.hp)[0]; const deep = weak && chance(0.06 * lv); if (deep) weak.lp -= 1; out.notes.push(note(`瘴気を吸った。全員のHP-${n}${deep ? `　${nm(weak)} LP-1` : ''}`, 'bad')); }
  } else if (c.kind === 'ice' && !ride) { const to = t.cells.find((x) => x.q === c.q * 2 - from.q && x.r === c.r * 2 - from.r && (!x.block || x.block.open)); if (to) out.slide = to.id; }
  else if (c.kind === 'warp' && !c.done) { c.done = true; const d = steps(t.cells, 0); const o = t.cells.filter((x) => x.id !== c.id && x.kind !== 'goal' && x.kind !== 'block' && x.kind !== 'warp' && d.has(x.id) && !t.tokens.some((y) => y.at === x.id)); if (o.length) { out.flips.push(...arrive(t, pick(o).id)); joinUp(t); out.warped = true; out.trap = null; out.notes.push(note('景色がねじれた。気がつくと、別のマスに立っていた。', 'info')); } }
  else if (c.kind === 'nest' && !c.done) { c.done = true; spawn(t, c); out.met = true; out.trap = null; out.notes.push(note('巣だ。何かがとび出してきた！', 'bad')); }
  const law = out.met || out.warped ? null : lawStep(t, from.id); if (law) out.notes.push(note(law.text, law.bad ? 'bad' : 'info'));
  return out;
}
/** 立っているマスに敵が現れる */
export function spawn(t: Trip, c = here(t)) { t.seq += 1; const k: Token = { id: t.seq, at: c.id, foes: pack(t.tale), mode: 'hunt', boss: false, weak: false, ...mightBe(t.tale) }; t.tokens.push(k); if (c.id === t.at) engage(t, k); }
/** 先に渡った者だけが、岸で敵に会う */
export function ambush(t: Trip, team: string[]) { t.split = [...team]; spawn(t); const k = meeting(t)!; k.foes = k.foes.slice(0, Math.max(1, team.length)); }
export const trapCheck = (g: Game, trap: Trap) => check(g, 'swift', trap.diff, `${TRAP_NAME[trap.type]}だ！ よけろ`);
/** how は、よける以外の手で挑んだとき */
export function trapHit(g: Game, trap: Trap, grade: Grade, who: string, how: { kind: Kind; half?: boolean } = { kind: 'swift' }): Note {
  const t = g.trip!; trap.live = false; trap.known = true; const m = g.members[who]!; mark(m, how.kind, grade);
  if (isOk(grade)) return note(grade === 'great' ? `${nm(m)}は笑ってよけた。` : `${nm(m)}は${TRAP_NAME[trap.type]}をよけた。`, 'good'); const big = (grade === 'bomb' ? 1.8 : 1) * (how.half ? 0.5 : 1); const base = (8 + trap.diff * 5) * big;
  if (trap.type === 'gas') return note(`毒の霧を吸った。${alive(g).map((x) => hurt(x, base * 0.6)).join('、')}`, 'bad');
  if (trap.type === 'alarm') { call(t, grade === 'bomb' ? 9 : 5); return note('鳴り板が大きな音を立てた。敵がこちらへ向かってくる。', 'bad'); }
  if (trap.type === 'pit') { t.turn += grade === 'bomb' ? 3 : 2; return note(`落とし穴だ。はい上がるのに時間がかかった。${hurt(m, base * 0.5)}`, 'bad'); }
  return note(`${TRAP_NAME[trap.type]}が刺さった。${hurt(m, base)}`, 'bad');
}
/** 近くの敵がこちらを追い始める */
export function call(t: Trip, reach: number) { did(t, 'loud'); const d = steps(t.cells, t.at, true); const o = t.tokens.filter((k) => !k.boss && (d.get(k.at) ?? 99) <= reach); o.forEach((k) => { k.mode = 'hunt'; }); return o.length; }

/* ───── その場の行動 ───── */
export function rest(g: Game): Note {
  const t = g.trip!; const c = here(t);
  if (c.kind === 'spring' && !c.done) { c.done = true; for (const m of alive(g)) { heal(m, sheetOf(m).max * 0.7); m.lp = Math.min(sheetOf(m).maxLp, m.lp + 1); } return note('わき水で休んだ。全員のHPが大きくもどり、LPが1もどった。', 'good'); }
  if (c.kind === 'camp' && !c.done) { c.done = true; for (const m of alive(g)) heal(m, sheetOf(m).max * 0.42); addBoon(t, { id: 'feast', name: '温かい食事', left: 1 }); return note('残っていた薪に火を入れ、鍋をかけた。全員のHPが大きくもどり、腹もふくれた。', 'good'); }
  for (const m of alive(g)) heal(m, 10 + sheetOf(m).max * 0.03 + sheetOf(m).stats.vit * 0.7); return note('ひと息ついた。全員のHPが少しもどった。', 'good');
}
/* ───── 灯と装置 ───── */
/** 灯をともす。まわりがめくれ、数がそろうと奥の扉がひらく */
export function kindle(g: Game, id: number, wide = 0): { text: string; flips: number[]; opened: boolean } {
  const t = g.trip!; const c = t.cells[id]!; c.done = true; c.seen = true; did(t, 'lamp'); gain(g, 3); const r = (c.kind === 'engine' ? 4 : 3) + wide; const d = steps(t.cells, id, true); const o = t.cells.filter((x) => !x.seen && (d.get(x.id) ?? 99) <= r); o.forEach((x) => { x.seen = true; }); const flips = o.map((x) => x.id); const was = shutDoor(t); if (t.door) t.door.lit += 1; const now = shutDoor(t); const opened = was > 0 && !now; if (opened) { const e = t.cells.find((x) => x.kind === 'goal')!; if (!e.seen) { e.seen = true; flips.push(e.id); } }
  return { text: `${c.kind === 'engine' ? '装置がうなり、線をつたって明かりがともった。' : '灯がともり、あたりが照らされた。'}${flips.length ? `マスが${flips.length}枚めくれた。` : ''}${opened ? '\n遠くで、重い扉のひらく音がした。奥への道がひらけた！' : now ? `\n奥の扉まで、あと${now}つ` : ''}`, flips, opened };
}
/** 立っている所の灯は、判定なしでともせる */
export const canLight = (t: Trip) => here(t).kind === 'lamp' && !here(t).done;
export const engineCheck = (g: Game) => { const a = check(g, 'build', 3 + Math.floor(hardness(g.trip!) / 4), '装置を直す'); const b = check(g, 'lock', 3 + Math.floor(hardness(g.trip!) / 4), '装置を直す'); return b.rate > a.rate ? b : a; };
export function fixEngine(g: Game, grade: Grade, c: Check): Note & { flips: number[] } { mark(g.members[c.who]!, c.kind, grade); if (isOk(grade)) { const k = kindle(g, g.trip!.at, grade === 'great' ? 1 : 0); return { ...note(k.text, 'good'), flips: k.flips }; } if (grade === 'bomb') { const n = call(g.trip!, 6); return { ...note(`歯車がはじけとんだ。${hurt(g.members[c.who]!, 12)}${n ? '　音で敵に気づかれた' : ''}`, 'bad'), flips: [] }; } return { ...note('歯車は回りかけて、止まった。'), flips: [] }; }
/** 灯が足りないまま、奥の扉をこじ開ける */
export const nearDoor = (t: Trip) => (shutDoor(t) ? neighbors(t.cells, here(t)).find((c) => c.kind === 'goal') : undefined);
export const doorCheck = (g: Game) => { const d = Math.min(6, 4 + Math.floor(hardness(g.trip!) / 3)); return (['lock', 'heavy', 'build'] as const).map((k) => check(g, k, d, '奥の扉をこじ開ける')).sort((a, b) => b.rate - a.rate)[0]!; };
export function pryDoor(g: Game, grade: Grade, c: Check): Note { const t = g.trip!; mark(g.members[c.who]!, c.kind, grade); if (isOk(grade)) { t.door!.lit = t.door!.need; did(t, 'pry'); return note('きしむ音とともに、扉がわずかに開いた。通るには、それで足りる。', 'good'); } const n = grade === 'bomb' ? call(t, 8) : 0; return note(grade === 'bomb' ? `扉はびくともせず、音だけが遠くまでひびいた。${n ? '敵がこちらへ向かってくる' : ''}` : '扉は動かない。灯を探したほうが早そうだ。', grade === 'bomb' ? 'bad' : 'info'); }
export const scoutCheck = (g: Game) => check(g, 'lore', Math.min(4, 1 + Math.floor(g.trip!.tale.rank / 2) - (hasBoon(g.trip!, 'torch') ? 1 : 0)), 'あたりを調べる');
export function scout(g: Game, grade: Grade, who: string): Note & { flips: number[] } {
  const t = g.trip!; mark(g.members[who]!, 'lore', grade); if (grade === 'bomb') { const n = call(t, 6); return { ...note(n ? '枝を踏み折った。敵に気づかれた。' : '枝を踏み折った。あたりは静まりかえっている。', 'bad'), flips: [] }; } if (grade === 'miss') return { ...note('手がかりは見つからなかった。'), flips: [] };
  const r = grade === 'great' ? 4 : 2; const flips = revealNear(t, r); const d = steps(t.cells, t.at, true); let traps = 0; for (const c of t.cells) if (c.trap?.live && !c.trap.known && (d.get(c.id) ?? 99) <= r) { c.trap.known = true; traps++; }
  const bits = [flips.length ? `マスが${flips.length}枚めくれた` : '', traps ? `罠を${traps}つ見つけた` : ''].filter(Boolean); if (!bits.length && chance(0.5)) { g.gold += 20; return { ...note('草の根もとに銀貨が落ちていた。お金+20', 'good'), flips }; } return { ...note(bits.length ? `${bits.join('。')}。` : 'このあたりに、もう隠れた物はない。', bits.length ? 'good' : 'info'), flips };
}
export const aidCheck = (g: Game) => { const water = bestSkill(g, 'water'); const w = (sheetOf(water).skills.water ?? 0) > (sheetOf(bestSkill(g, 'aid')).skills.aid ?? 0); return check(g, w ? 'water' : 'aid', 2, '傷の手当て'); };
export function aid(g: Game, grade: Grade, c: Check): Note {
  const m = g.members[c.who]!; mark(m, c.kind, grade); if (!isOk(grade)) { if (grade === 'bomb') return note(`包帯がほどけた。${hurt(alive(g).sort((a, b) => a.hp - b.hp)[0]!, 8)}`, 'bad'); return note('手当てはうまくいかなかった。'); }
  const s = sheetOf(m); const n = (24 + s.max * 0.06 + (s.skills[c.kind] ?? 0) * 12 + s.stats[KINDS[c.kind].stat]) * (grade === 'great' ? 1.6 : 1) * (1 + (s.mod.heal ?? 0) / 100); for (const x of alive(g)) heal(x, n); return note(`手当てが効いた。全員のHP+${Math.round(n)}`, 'good');
}
export const disarmCheck = (g: Game, trap: Trap) => check(g, 'trap', trap.diff, `${TRAP_NAME[trap.type]}を外す`);
export function disarm(g: Game, trap: Trap, grade: Grade, who: string): Note { mark(g.members[who]!, 'trap', grade); if (isOk(grade)) { trap.live = false; const n = 15 + trap.diff * 8; g.gold += n; return note(`罠を外した。部品が売れそうだ。お金+${n}`, 'good'); } if (grade === 'bomb') return trapHit(g, trap, 'miss', who); return note('罠は外れなかった。', 'info'); }

/* ───── 宝箱 ───── */
/** 値のついた箱。払うか、持って逃げる */
export function buyBox(g: Game): Note | null { const b = here(g.trip!).chest!; if (g.gold < (b.price ?? 0)) return null; g.gold -= b.price ?? 0; const n = b.price; delete b.price; did(g.trip!, 'paid'); const r = chest(g, 'open', 'good', g.hero); return { ...r, text: `お金-${n}\n${r.text}` }; }
export const nabCheck = (g: Game) => check(g, 'sneak', Math.min(5, 2 + Math.floor(g.trip!.tale.rank / 2)), '箱ごと、かっぱらう');
export function nabBox(g: Game, grade: Grade, who: string): Note {
  const t = g.trip!; const b = here(t).chest!; mark(g.members[who]!, 'sneak', grade); if (isOk(grade)) { delete b.price; did(t, 'nab'); const r = chest(g, 'open', 'good', g.hero); return { ...r, text: `だれも見ていない。箱をかかえて走った。\n${r.text}` }; }
  if (grade === 'miss') { b.price = Math.round((b.price! * 1.3) / 5) * 5; call(t, 4); return note(`「お客さん、お会計」。値段が、少し上がった。${b.price}`, 'bad'); }
  spawn(t); return note('「どろぼう！」。店の奥から、用心棒が出てきた。', 'bad');
}
export function chestCheck(g: Game, how: Exclude<ChestHow, 'open'>): Check { const b = here(g.trip!).chest!; return how === 'look' ? check(g, 'eye', b.diff - 1, '宝箱を見きわめる') : how === 'trap' ? check(g, 'trap', b.diff, '宝箱の罠を外す') : how === 'lock' ? check(g, 'lock', b.diff, '錠を開ける') : check(g, 'heavy', b.diff - 1, '宝箱をたたき割る'); }
export function chest(g: Game, how: ChestHow, grade: Grade, who: string): Note {
  const t = g.trip!; const b = here(t).chest!; const m = g.members[who]; if (m && how !== 'open') mark(m, how === 'look' ? 'eye' : how === 'trap' ? 'trap' : how === 'lock' ? 'lock' : 'heavy', grade);
  const spring = (): Note | null => { if (!b.trap) return null; const type = b.trap; b.trap = null; return trapHit(g, { type, diff: b.diff, known: true, live: true }, chance(0.3) ? 'bomb' : 'miss', who); };
  if (how === 'look') { if (isOk(grade)) { b.read = true; return note(`${b.trap ? `${TRAP_NAME[b.trap]}が仕掛けてある` : '罠はない'}。中身は${lootName(b.loot)}のようだ。`, 'good'); } if (grade === 'bomb') return spring() ?? note('宝箱をひっくり返してしまった。何も起きなかった。'); return note('よくわからない。'); }
  if (how === 'trap') { if (isOk(grade)) { const had = b.trap; b.trap = null; b.read = true; return note(had ? `${TRAP_NAME[had]}を外した。` : '調べたが、罠はなかった。', 'good'); } if (grade === 'bomb') return spring() ?? note('手がすべった。何も起きなかった。'); return note('罠は外れなかった。'); }
  if (how === 'lock') { if (!isOk(grade)) return grade === 'bomb' ? spring() ?? note('針金が折れた。') : note('錠は開かなかった。'); b.locked = false; return note('錠が、かちりと鳴った。', 'good'); }
  if (how === 'smash') { if (grade === 'miss') return note('びくともしない。'); const n = call(t, 5); const boom = b.trap ? spring() : null; b.locked = false; b.open = true; const lose = b.loot.t !== 'quest' && (grade === 'bomb' || (grade === 'good' && chance(0.35))); const got = lose ? '中身は粉々になってしまった。' : take(g, t); return note(`${boom ? `${boom.text} ` : ''}箱が割れた。${got}${n ? ' 音で敵に気づかれた。' : ''}`, lose || boom ? 'bad' : 'good'); }
  const boom = b.trap ? spring() : null; b.open = true; return note(`${boom ? `${boom.text} ` : ''}${take(g, t)}`, boom ? 'bad' : 'good');
}
const lootName = (l: NonNullable<Cell['chest']>['loot']) => (l.t === 'gold' ? 'お金' : l.t === 'item' ? ITEMS[l.id].name : l.t === 'book' ? 'スキルブック' : l.t === 'weapon' ? `${RARITY[l.it.rar]!.name}の${isWear(l.it) ? '防具か飾り' : '武器'}` : '探している品物');
export function take(g: Game, t: Trip, c = here(t)): string {
  const l = c.chest!.loot; gain(g, 2); if (l.t === 'gold') { g.gold += l.n; return `お金+${l.n}`; } if (l.t === 'item') { const n = l.id === 'log' || l.id === 'food' ? 2 : 1; g.bag[l.id] += n; return `${ITEMS[l.id].name}を${n > 1 ? `${n}つ` : ''}手に入れた。`; } if (l.t === 'book') { addBook(g, l.k); return `「${KINDS[l.k].name}」のスキルブックを手に入れた。`; } if (l.t === 'weapon') return `${got(g, l.it)}を手に入れた。`; t.got += 1; const n = t.tale.goal.need ?? 0; return t.got >= n ? '探していた品物がそろった。出口へ向かおう。' : `探していた品物だ。あと${n - t.got}つ。`;
}
/** 品を手に入れ、希少度つきの名を返す。手に入れた品は画面でくわしく見せる */
export const found: Weapon[] = [];
export function got(g: Game, w: Weapon): string { const it = own(g, w); found.push(it); return `【${RARITY[it.rar]!.name}】${weaponName(it)}`; }

/* ───── 出会い ───── */
export const talkative = (k: Token) => k.foes.some((f) => FOES[f]!.sort === 'man' || FOES[f]!.sort === 'beast');
export const meetDiff = (g: Game, k: Token) => Math.min(5, 1 + Math.floor(Math.max(...k.foes.map((f) => FOES[f]!.rank)) * 0.7) + (g.trip!.tale.floor ? Math.floor(g.trip!.tale.floor / 45) : 0) + (here(g.trip!).kind === 'cover' || hasBoon(g.trip!, 'hide') ? -2 : 0) - (riding(g.trip!) ? 1 : 0));
export function drop(t: Trip, id: number) { t.tokens = t.tokens.filter((k) => k.id !== id); if (t.meet === id) { t.meet = null; t.split = null; delete t.rally; } }
export function slip(g: Game, how: 'sneak' | 'talk', grade: Grade, who: string): Note & { gone: boolean } {
  const t = g.trip!; const k = meeting(t)!; mark(g.members[who]!, how, grade); if (isOk(grade)) { drop(t, k.id); gain(g, 3); if (how === 'talk' && (grade === 'great' || chance(0.35))) { g.gold += 30; return { ...note('話が通じた。別れぎわに、旅費までわけてくれた。お金+30', 'good'), gone: true }; } return { ...note(how === 'talk' ? '相手は道をゆずり、去っていった。' : '息をひそめて、やりすごした。', 'good'), gone: true }; }
  t.edge = grade === 'bomb' ? 'foe' : null; return { ...note(grade === 'bomb' ? '気づかれた！ 敵が先に動く。' : how === 'talk' ? '話は通じなかった。' : '見つかった。', 'bad'), gone: false };
}

/* ───── 出来事と自由な行動 ───── */
export function choiceCheck(g: Game, c: Choice, who?: string): Check {
  // 敵を前にした話し合いには、話す者の特性と、力の差がきく
  const foe = g.trip && meeting(g.trip); if (foe && c.kind === 'talk' && !c.need?.lv) return talkCheck(g, foe, c.diff, c.label, who);
  if (!c.need?.lv) return check(g, isArms(c.kind) ? bestArms(g, c.kind, c.diff) : c.kind, c.diff, c.label, who);
  // スキルの要る行い。スキルのある者を選ぶ。誰にもなければ、まず成功しない
  const has = (id: string) => sheetOf(g.members[id]!).skills[c.kind] ?? 0; const best = bestSkill(g, c.kind).id; const m = who && g.members[who] ? who : alive(g).map((x) => x.id).sort((a, b) => has(b) - has(a) || Number(b === best) - Number(a === best))[0]!; const lv = has(m); const k = check(g, c.kind, clamp(c.diff + Math.max(0, c.need.lv - lv), 1, 6), c.label, m);
  if (lv > 0) return k; const eyes = fieldEyes(0, 0, 6, `${m}${c.label}${g.trip?.turn ?? 0}`, true); return { ...k, diff: 6, eyes, rate: okRate(eyes) };
}
/** 素材の持ち合わせ */
export const matsOf = (g: Game, c: Choice) => MATS.flatMap((id) => (c.need?.mats[id] ? [{ id, name: ITEMS[id].name, need: c.need.mats[id]!, have: g.bag[id] }] : []));
/** 素材が足りず、成功してもひどいものになる */
export const lacking = (g: Game, c: Choice) => !!c.crude && matsOf(g, c).some((x) => x.have < x.need);
const useMats = (g: Game, c: Choice) => matsOf(g, c).flatMap((x) => { const n = Math.min(x.have, x.need); g.bag[x.id as Mat] -= n; return n ? [`${x.name}-${n}`] : []; });
/** 出来事の選択肢。深い層ほどむずかしい */
export const eventCheck = (g: Game, c: Choice) => choiceCheck(g, { ...c, diff: Math.min(6, c.diff + (g.trip!.tale.floor ? Math.floor(hardness(g.trip!) / 3.5) : 0)) });
/** 武器の行動は、いちばん得意な武器で挑める */
function bestArms(g: Game, k: Kind, diff: number): Kind { const o = (['sword', 'spear', 'heavy', 'dagger', 'fist'] as Kind[]); if (!o.includes(k)) return k; return o.map((x) => ({ x, r: check(g, x, diff, '').rate + (x === k ? 1 : 0) })).sort((a, b) => b.r - a.r)[0]!.x; }
export interface Outcome { bits: string[]; flips: number[]; fight: boolean; next: string | null; moved: boolean; /** 加わった仲間 */ joined: string | null }
const usable = (c: Cell) => !['start', 'goal', 'event', 'block', 'chest', 'lamp', 'engine'].includes(c.kind);
export function effect(g: Game, e: Effect | undefined, who: string, rate = 1): Outcome {
  const bits: string[] = []; const out: Outcome = { bits, flips: [], fight: false, next: null, moved: false, joined: null }; if (!e) return out; const t = g.trip!; const m = g.members[who]!; const rich = t.tale.floor ? 1 + t.tale.floor / 35 : 1; const thick = t.tale.floor ? 1 + t.tale.floor / 60 : 1;
  if (e.hp) { if (e.hp > 0) { for (const x of alive(g)) heal(x, e.hp * rate * thick); bits.push(`全員のHP+${Math.round(e.hp * rate * thick)}`); } else bits.push(hurt(m, -e.hp * rate * thick)); }
  if (e.lp) { if (e.lp > 0) { for (const x of alive(g)) x.lp = Math.min(sheetOf(x).maxLp, x.lp + 1); bits.push('全員のLP+1'); } else if (m.lp > 1) { m.lp -= 1; bits.push(`${nm(m)} LP-1`); } }
  if (e.gold) { const n = Math.round(e.gold * (e.gold > 0 ? rate * rich : 1)); const was = g.gold; g.gold = Math.max(0, g.gold + n); if (g.gold !== was) bits.push(`お金${n > 0 ? '+' : ''}${g.gold - was}`); }
  if (e.item) { g.bag[e.item] += 1; bits.push(`${ITEMS[e.item].name}を手に入れた`); } if (e.weapon && (WEAPON[e.weapon] || WEAR[e.weapon])) { if (e.crude) { const arms = !!WEAPON[e.weapon]; const w = { ...plain(e.weapon), q: 0.5, ...(arms ? { dur: 6, top: 6 } : {}) }; bits.push(`ひどい出来の${weaponName(own(g, w))}を手に入れた${arms ? '。6回で刃が立たなくなりそうだ' : ''}`); } else if (e.hand) bits.push(`${weaponName(own(g, { ...plain(e.weapon), q: 1.06 }))}を作りあげた`); else bits.push(`${got(g, craft(e.weapon, hardness(t), { min: e.weapon === 'crownblade' ? 3 : 1, luck: bestMod(g, 'luck') }))}を手に入れた`); }
  if (e.log) { const n = Math.max(1, Math.round(e.log * rate)); g.bag.log += n; bits.push(`木材+${n}`); } if (e.rope) { g.bag.rope += e.rope; bits.push(`ロープ+${e.rope}`); } if (e.iron) { const n = Math.max(1, Math.round(e.iron * rate)); g.bag.iron += n; bits.push(`鉄+${n}`); }
  for (const id of ['food', 'cloth'] as const) if (e[id]) { const n = Math.max(1, Math.round(e[id] * rate)); g.bag[id] += n; bits.push(`${ITEMS[id].name}+${n}`); }
  if (e.skill) { const { k: s, who: w } = e.skill; const p = w && alive(g).find((x) => x.id === w); if (p) bits.push(learn(p, s) ? `${nm(p)}が「${KINDS[s].name}」を身につけた` : `${nm(p)}の「${KINDS[s].name}」は、もうきわめている`); else { addBook(g, s); bits.push(`「${KINDS[s].name}」のスキルブックを手に入れた`); } }
  if (e.drill) bits.push(...drill(g, e.drill, rate));
  if (e.xp) { gain(g, e.xp); bits.push('旅の経験がたまった'); } if (e.work) bits.push(...raise(g, e.work, rate > 1));
  if (e.mend) { let n = 0; for (const x of alive(g)) for (const id of x.arms) { const w = g.weapons.find((y) => y.id === id); if (w && w.dur < topOf(w)) { w.dur = Math.min(topOf(w), w.dur + Math.round(e.mend * rate)); n++; } } bits.push(n ? `武器の強度+${Math.round(e.mend * rate)}` : '武器はどれも万全だった'); }
  if (e.grow) { const n = Math.round(e.grow * rate); m.grown += n; m.hp += n; bits.push(`${nm(m)}の最大HP+${n}`); }
  if (e.time) { const n = Math.round(e.time * rate); t.tale.turns += n; bits.push(`期限が${n}ターンのびた`); }
  if (e.boon) { addBoon(t, { ...e.boon, left: Math.max(1, Math.round(e.boon.left * (BOON[e.boon.id].unit === '回' ? 1 : rate))) }); const b = hasBoon(t, e.boon.id)!; bits.push(`${BOON[b.id].name}（${b.name}）${b.left}${BOON[b.id].unit}`); }
  if (e.reveal) { out.flips = revealNear(t, e.reveal); bits.push(out.flips.length ? `マスが${out.flips.length}枚めくれた` : 'このあたりの道がわかった'); }
  if (e.spy) { const o = t.tokens.filter((k) => shown(t, k) && !t.cells[k.at]!.seen); o.forEach((k) => { t.cells[k.at]!.seen = true; out.flips.push(k.at); }); bits.push(o.length ? `敵の居場所が${o.length}つわかった` : '敵の居場所は、もうわかっている'); }
  if (e.turn) { const n = Math.round(e.turn * Math.max(1, rate)); t.turn += n; bits.push(`${n}ターンすぎた`); }
  if (e.elem) { t.elems[e.elem] = Math.min(9, t.elems[e.elem] + 2); bits.push(`${ELEM[e.elem].name}の力が強まった`); }
  if (e.chest && here(t).chest && !here(t).chest!.open) { here(t).chest!.open = true; bits.push(take(g, t)); }
  // 川だけは、渡り方を選んで渡る。ほかの行いのついでには越えられない
  if (e.block) { const o = neighbors(t.cells, here(t)).filter((c) => c.seen && c.block && !c.block.open); const b = o.find((c) => c.block!.type !== 'water'); if (b) { b.block!.open = true; bits.push('道がひらけた'); } else if (o.length) bits.push('ただし、川は渡り方を選ばないと越えられない'); }
  if (e.cell) { const c = here(t); if (usable(c)) { morph(t, c, e.cell); if (e.cell !== 'plain') bits.push(`マスが「${CELL[e.cell].name}」に変わった`); } else if (e.cell !== 'plain') { g.gold += 40; bits.push('お金+40'); } }
  if (e.leap && t.meet === null) { const d = steps(t.cells, t.cells.find((c) => c.kind === 'goal')!.id); let at = here(t); const from = at.id; for (let i = 0; i < Math.round(e.leap * rate); i++) { const n = neighbors(t.cells, at).filter((c) => (!c.block || c.block.open) && c.kind !== 'goal' && (d.get(c.id) ?? 99) < (d.get(at.id) ?? 99) && !t.tokens.some((k) => k.at === c.id))[0]; if (!n) break; at = n; out.flips.push(...arrive(t, n.id)); } joinUp(t); out.moved = at.id !== from; bits.push(out.moved ? '奥へ大きく進んだ' : 'これ以上は進めなかった'); }
  const k = meeting(t);
  if (e.ail && k) { sap(k, e.ail); bits.push('敵の様子がおかしい'); }
  if (e.fell && k) { if (k.boss) { wound(k, 0.3); t.edge = 'ally'; out.fight = true; bits.push('敵に深手を負わせた。こちらが先に動く'); } else { const n = Math.min(k.foes.length, e.fell + (rate > 1 ? 1 : 0)); k.foes = k.foes.slice(n); if (!k.foes.length) { drop(t, k.id); t.wins += 1; bits.push('敵は1体も残っていない'); } else { t.edge = 'ally'; out.fight = true; bits.push(`敵が${n}体減った。こちらが先に動く`); } } }
  if (e.foe && !(k && t.meet === null)) {
    if (k) { if (e.foe === 'leave' && !k.boss) { drop(t, k.id); bits.push('敵は去った'); } else if (e.foe === 'anger') { t.edge = 'foe'; out.fight = true; bits.push('敵が先に動く'); } else { wound(k, 0.2); t.edge = 'ally'; out.fight = true; bits.push('敵がひるんだ。こちらが先に動く'); } }
    else if (e.foe === 'anger') { const n = call(t, 7); bits.push(n ? '敵に気づかれた' : '物音が遠くまでひびいた'); } else if (e.foe === 'weaken') { t.tokens.filter((x) => x.boss).forEach((x) => { wound(x, 0.25); }); bits.push('奥の敵が弱った'); } else { const d = steps(t.cells, t.at, true); const o = t.tokens.filter((x) => !x.boss).sort((x, y) => (d.get(x.at) ?? 99) - (d.get(y.at) ?? 99))[0]; if (o) { drop(t, o.id); bits.push('いちばん近くの敵が去った'); } } }
  if (e.spawn && t.meet === null) { spawn(t); bits.push('敵が現れた！'); }
  if (e.recruit !== undefined) { const p = meetMade(g, e.recruit); t.hired = (t.hired ?? 0) + 1; if (p) { out.joined = p.id; bits.push(`${originOf(p.origin).name}の${p.name}が仲間になった${g.party.includes(p.id) ? '' : '。隊がいっぱいなので、街で待っている'}`); } else { addBoon(t, HELPER); bits.push('名簿がいっぱいなので、助っ人として3回だけ戦ってくれる'); } }
  if (e.next) out.next = e.next; return out;
}
const HELPER: Boon = { id: 'beast', name: '旅の助っ人', left: 3, fig: 'mob:free:sword' };
/** 何が起きるかを、やってみる前に言葉で見せる */
export function foretell(g: Game, e: Effect | undefined): string[] {
  if (!e) return []; const t = g.trip!; const k = meeting(t); const out: string[] = []; const add = (x: unknown, s: string) => { if (x) out.push(s); };
  if (e.work) { const w = workAt(t); const up = w && w.id === e.work.id && !e.work.crude && w.lv > 0; const lv = Math.min(WORK_LV, up ? w.lv + 1 : 1); out.push(e.work.crude ? `「ひどい${e.work.name}」が建つ。たいてい困りごとを起こし、やがて崩れる` : `「${e.work.name}」が${up ? '大きくなり' : 'ここに建ち'}、${pace(e.work.id, lv)}ターンごとに${WORKS[e.work.id].desc}`); }
  add(e.recruit !== undefined, `${e.recruit ? `${originOf(e.recruit).name}が` : '新しい仲間が1人'}加わる`); add(e.fell, k?.boss ? '敵に深手を負わせる' : `敵が${e.fell}体減る`); add(e.foe === 'leave', k ? '敵が去り、戦わずに済む' : '近くの敵が1組いなくなる'); add(e.foe === 'weaken', k ? '敵がひるみ、先に動ける' : '奥の敵が弱る'); add(e.foe === 'anger', k ? '敵が先に動く' : '敵に気づかれる'); add(e.ail, `敵が${{ stun: '動けなくなる', poison: '毒を受ける', soft: '打たれ弱くなる', weak: '弱る', guard: '', might: '', burn: '燃える', wet: '濡れる', bleed: '血を流す', mark: '急所を見せる', down: '体勢をくずす', brace: '', focus: '', bait: '', high: '' }[e.ail!]}`);
  add(e.boon, e.boon ? `${e.boon.name}：${BOON[e.boon.id].desc}` : ''); add((e.hp ?? 0) > 0, '全員のHPがもどる'); add((e.hp ?? 0) < 0, '傷を負う'); add((e.lp ?? 0) > 0, '全員のLPがもどる'); add((e.lp ?? 0) < 0, 'LPが減る'); add((e.gold ?? 0) > 0, 'お金が手に入る'); add((e.gold ?? 0) < 0, `お金が${-(e.gold ?? 0)}減る`); add(e.item, `${e.item ? ITEMS[e.item].name : ''}が手に入る`); add(e.weapon, WEAR[e.weapon ?? ''] ? (e.crude ? '守りの弱い、ひどい防具ができる' : '防具が手に入る') : e.crude ? 'すぐに刃が立たなくなる、ひどい武器ができる' : '武器が手に入る'); add(e.log, '木材が手に入る'); add(e.rope, 'ロープが手に入る'); add(e.iron, '鉄が手に入る'); add(e.food, '食材が手に入る'); add(e.cloth, '布が手に入る'); add(e.xp, '旅の経験がたまる'); add(e.skill, e.skill ? (e.skill.who ? `${nameOf(e.skill.who)}が「${KINDS[e.skill.k].name}」を身につける` : `「${KINDS[e.skill.k].name}」のスキルブックが手に入り、1人が身につけられる`) : ''); add(e.drill, e.drill ? (e.drill.k === 'own' ? '全員が、それぞれの得手の熟練度をためる' : `${e.drill.who ? nameOf(e.drill.who) : nameOf(bestPupil(g, e.drill.k as Kind).id)}が「${KINDS[e.drill.k].name}」の熟練度をためる`) : '');
  add(e.mend, '武器の残り回数がもどる'); add(e.grow, '最大HPがのびる'); add(e.time, '期限がのびる'); add(e.reveal, 'まわりのマスがめくれる'); add(e.spy, '敵の居場所がわかる'); add(e.leap, '奥へ大きく進む'); add(e.elem, `${e.elem ? ELEM[e.elem].name : ''}の力が強まる`); add(e.chest, '宝箱が開く'); add(e.block, '道がひらける'); add(e.cell && e.cell !== 'plain', `ここが「${e.cell ? CELL[e.cell].name : ''}」に変わる`); add(e.turn, `${e.turn}ターンすぎる`); add(e.spawn, '敵が現れる'); add(e.next, '続きの出来事が起きる'); return out;
}
/** マスそのものを変える */
export function morph(t: Trip, c: Cell, kind: CellKind) { c.kind = kind; c.done = false; delete c.beast; delete c.trap; delete c.chest; if (kind === 'chest') c.chest = { diff: c.lv, locked: false, trap: null, read: true, open: false, loot: lootFor(t.tale) }; }
/** 出来事では失敗すると必ず報いがある。自由な行動では大失敗のときだけ */
export function choose(g: Game, c: Choice, grade: Grade, ck: Check, gentle = false): Note & Outcome {
  const fresh = !sheetOf(g.members[ck.who]!).skills[ck.kind]; mark(g.members[ck.who]!, ck.kind, grade); const ok = isOk(grade); const cell = here(g.trip!); const poor = ok && lacking(g, c); const e = poor ? c.crude!.good : ok ? c.good : gentle && grade === 'miss' ? undefined : c.bad; const r = effect(g, e, ck.who, grade === 'great' ? 1.5 : grade === 'bomb' ? (gentle ? 1 : 1.6) : 1);
  if (c.need && !poor && (ok || grade === 'bomb')) r.bits.push(...useMats(g, c));
  // スキルのないままやってのけると、その場で身につく。大成功からひらめくこともある
  if (fresh && ok && (c.need?.lv || (grade === 'great' && chance(0.4))) && learn(g.members[ck.who]!, ck.kind)) r.bits.push(`${nm(g.members[ck.who]!)}は「${KINDS[ck.kind].name}」をひらめいた！`);
  if (grade === 'great' && isElem(ck.kind)) { /* 術で大成功すると、その場の力も動く */ g.trip!.elems[ck.kind] = Math.min(9, g.trip!.elems[ck.kind] + 1); }
  // 自由な行動はマスに覚えられる。はじめて果たした種類は、記録に残って少しお金になる
  if (ok && !poor && c.deed && c.good?.skill) g.trip!.masters = (g.trip!.masters ?? 0) + 1;
  if (ok) gain(g, 3); if (ok && !poor && c.deed) { (cell.did ??= []).push(c.deed); if (!c.deed.startsWith('aim:') && !g.feats.includes(c.deed)) { g.feats.push(c.deed); g.gold += 15; r.bits.push('記録に新しい行い　お金+15'); } }
  return { ...note(`${poor ? c.crude!.ok : ok ? c.ok : c.ng}${r.bits.length ? `\n${r.bits.join('　')}` : ''}`, ok ? 'good' : 'bad'), ...r };
}
export function useItem(g: Game, id: ItemId, who: string, weapon?: number): Note | null {
  if (!g.bag[id]) return null; const m = g.members[who]!; if (id === 'salve') { const n = heal(m, 60); if (!n) return null; g.bag.salve -= 1; return note(`${nm(m)} HP+${n}`, 'good'); }
  if (id === 'elixir') { const top = sheetOf(m).maxLp; if (m.lp >= top) return null; m.lp = Math.min(top, m.lp + 2); g.bag.elixir -= 1; return note(`${nm(m)} LPがもどった`, 'good'); }
  if (id === 'whet') { const w = g.weapons.find((x) => x.id === weapon) ?? g.weapons.filter((x) => m.arms.includes(x.id)).sort((a, b) => a.dur - b.dur)[0]; if (!w || w.dur >= topOf(w)) return null; w.dur = Math.min(topOf(w), w.dur + 15); g.bag.whet -= 1; return note(`${weaponName(w)}を研いだ`, 'good'); }
  if (id === 'orb') return useOrb(g, m) ? note(`${nm(m)}のスキルスロットを1つ増やせるようになった`, 'good') : null;
  if (id !== 'smoke') return null;
  const t = g.trip; const k = t && meeting(t); if (!k || k.boss) return null; drop(t, k.id); g.bag.smoke -= 1; return note('煙にまぎれて離れた。', 'good');
}
/** 目的を果たしたか */
export function reached(t: Trip): boolean {
  const goal = t.tale.goal; const clear = !t.tokens.some((k) => k.boss);
  if (goal.kind === 'boss') return clear; // 主を倒したら、どこにいても達成
  // 2つに分かれているときは、どちらの隊が着いてもよい
  return (here(t).kind === 'goal' || (!!t.band && t.cells[t.band.at]!.kind === 'goal')) && (goal.kind === 'reach' || (clear && t.got >= (goal.need ?? 0)));
}

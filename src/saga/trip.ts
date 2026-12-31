/** 冒険の行動。1つ行動するたびにターンが進み、敵のコマも動く */
import type { Cell, Choice, Effect, Eye, Game, Grade, ItemId, Kind, Member, Token, Trap, Trip } from './types';
import { BLOCK, ELEM, KINDS, TRAP_NAME, isArms, isElem } from './kinds';
import { bestSkill, sheetOf } from './grow';
import { FOES } from './foes';
import { ITEMS, WEAPON } from './goods';
import { fieldEyes, isOk, okRate } from './reel';
import { arrive, near, neighbors, revealNear, steps } from './board';
import { nameOf } from './people';
import { chance, clamp, pick } from './rng';

export interface Note { text: string; tone: 'good' | 'bad' | 'info' }
export interface Check { kind: Kind; diff: number; who: string; eyes: Eye[]; title: string; rate: number }
export type ChestHow = 'look' | 'trap' | 'lock' | 'smash' | 'open';

export const alive = (g: Game) => g.party.map((id) => g.members[id]!).filter((m) => m.lp > 0);
export const left = (t: Trip) => Math.max(0, t.tale.turns - t.turn);
export const here = (t: Trip) => t.cells[t.at]!;
export const tokenAt = (t: Trip, id: number) => t.tokens.find((k) => k.at === id && shown(t, k));
/** 集める冒険では、品物がそろうまで番人は姿を見せない */
export const shown = (t: Trip, k: Token) => !(k.boss && t.tale.goal.kind === 'gather' && t.got < (t.tale.goal.need ?? 0));
export const meeting = (t: Trip) => t.tokens.find((k) => k.id === t.meet) ?? null;
export const mark = (m: Member, k: Kind) => { m.used[k] = (m.used[k] ?? 0) + 1; };

export function check(g: Game, kind: Kind, diff: number, title: string, who?: string): Check {
  const m = (who ? g.members[who] : undefined) ?? bestSkill(g, kind); const s = sheetOf(m); const eyes = fieldEyes(s.skills[kind] ?? 0, s.stats[KINDS[kind].stat], diff, `${m.id}${kind}${diff}${g.trip?.turn ?? 0}`);
  return { kind, diff, who: m.id, eyes, title, rate: okRate(eyes) };
}
const heal = (m: Member, n: number) => { const b = m.hp; m.hp = clamp(Math.round(m.hp + n), 0, sheetOf(m).max); return m.hp - b; };
/** 冒険の中の傷。HPが足りないとLPまで届く */
export function hurt(m: Member, n: number): string { const b = m.hp; m.hp = Math.max(0, Math.round(m.hp - n)); const over = n - b; if (over > 0 && m.lp > 1) { m.lp -= 1; return `${nm(m)} HP-${Math.round(b)} LP-1`; } return `${nm(m)} HP-${Math.round(Math.min(b, n))}`; }
const nm = (m: Member) => nameOf(m.id);
const note = (text: string, tone: Note['tone'] = 'info'): Note => ({ text, tone });
export const log = (t: Trip, s: string) => { t.log.push(s); if (t.log.length > 40) t.log.shift(); };

/* ───── ターンの終わり ───── */
export interface Tick { moves: { id: number; from: number; to: number }[]; met: boolean; over: boolean }
export function tick(g: Game, n = 1): Tick {
  const t = g.trip!; const from = new Map(t.tokens.map((k) => [k.id, k.at]));
  for (let i = 0; i < n && !t.meet; i++) {
    t.turn += 1; const d = steps(t.cells, t.at);
    for (const k of t.tokens) {
      if (k.boss || k.mode === 'guard' || t.meet) continue; const c = t.cells[k.at]!; const far = d.get(k.at) ?? 99; const hidden = here(t).kind === 'cover';
      let to: Cell | undefined; const free = neighbors(t.cells, c).filter((x) => (!x.block || x.block.open) && x.id !== 0 && x.kind !== 'goal' && !t.tokens.some((o) => o !== k && o.at === x.id));
      if (!hidden && (k.mode === 'hunt' ? far <= 4 : far <= 1) && chance(k.mode === 'hunt' ? 0.7 : 0.45)) to = free.find((x) => (d.get(x.id) ?? 99) < far); else if (chance(0.55)) { const o = hidden ? free.filter((x) => x.id !== t.at) : free; if (o.length) to = pick(o); }
      if (to) { k.at = to.id; if (k.at === t.at) { t.meet = k.id; t.edge = null; } }
    }
  }
  return { moves: t.tokens.flatMap((k) => (from.get(k.id) !== k.at ? [{ id: k.id, from: from.get(k.id)!, to: k.at }] : [])), met: !!t.meet, over: left(t) <= 0 };
}

/* ───── 移動 ───── */
export const canStep = (t: Trip, id: number) => { const c = t.cells[id]; return !!c && t.meet === null && near(here(t), c) && (!c.block || c.block.open); };
export interface Step { flips: number[]; trap: Trap | null; met: boolean }
export function step(g: Game, id: number): Step {
  const t = g.trip!; const flips = arrive(t, id); const c = here(t); const k = tokenAt(t, id); if (k) { t.meet = k.id; t.edge = null; }
  const trap = !k && c.trap?.live && chance(c.trap.known ? 0.35 : 0.62) ? c.trap : null; return { flips, trap, met: !!k };
}
export const trapCheck = (g: Game, trap: Trap) => check(g, 'swift', trap.diff, `${TRAP_NAME[trap.type]}だ！ よけろ`);
export function trapHit(g: Game, trap: Trap, grade: Grade, who: string): Note {
  const t = g.trip!; trap.live = false; trap.known = true; const m = g.members[who]!; mark(m, 'swift');
  if (isOk(grade)) return note(grade === 'great' ? `${nm(m)}は笑ってよけた。` : `${nm(m)}は${TRAP_NAME[trap.type]}をよけた。`, 'good'); const big = grade === 'bomb' ? 1.8 : 1; const base = (8 + trap.diff * 5) * big;
  if (trap.type === 'gas') return note(`毒の霧を吸った。${alive(g).map((x) => hurt(x, base * 0.6)).join('、')}`, 'bad');
  if (trap.type === 'alarm') { call(t, grade === 'bomb' ? 9 : 5); return note('鳴り板が大きな音を立てた。敵がこちらへ向かってくる。', 'bad'); }
  if (trap.type === 'pit') { t.turn += grade === 'bomb' ? 3 : 2; return note(`落とし穴だ。はい上がるのに時間がかかった。${hurt(m, base * 0.5)}`, 'bad'); }
  return note(`${TRAP_NAME[trap.type]}が刺さった。${hurt(m, base)}`, 'bad');
}
/** 近くの敵がこちらを追い始める */
function call(t: Trip, reach: number) { const d = steps(t.cells, t.at, true); const o = t.tokens.filter((k) => !k.boss && (d.get(k.at) ?? 99) <= reach); o.forEach((k) => { k.mode = 'hunt'; }); return o.length; }

/* ───── その場の行動 ───── */
export function rest(g: Game): Note {
  const t = g.trip!; const c = here(t);
  if (c.kind === 'spring' && !c.done) { c.done = true; for (const m of alive(g)) { heal(m, sheetOf(m).max * 0.7); m.lp = Math.min(sheetOf(m).maxLp, m.lp + 1); } return note('わき水で休んだ。全員のHPが大きくもどり、LPが1もどった。', 'good'); }
  for (const m of alive(g)) heal(m, 10 + sheetOf(m).stats.vit * 0.7); return note('ひと息ついた。全員のHPが少しもどった。', 'good');
}
export const scoutCheck = (g: Game) => check(g, 'lore', Math.min(4, 1 + Math.floor(g.trip!.tale.rank / 2)), 'あたりを調べる');
export function scout(g: Game, grade: Grade, who: string): Note & { flips: number[] } {
  const t = g.trip!; mark(g.members[who]!, 'lore'); if (grade === 'bomb') { const n = call(t, 6); return { ...note(n ? '枝を踏み折った。敵に気づかれた。' : '枝を踏み折った。あたりは静まりかえっている。', 'bad'), flips: [] }; } if (grade === 'miss') return { ...note('手がかりは見つからなかった。'), flips: [] };
  const r = grade === 'great' ? 4 : 2; const flips = revealNear(t, r); const d = steps(t.cells, t.at, true); let traps = 0; for (const c of t.cells) if (c.trap?.live && !c.trap.known && (d.get(c.id) ?? 99) <= r) { c.trap.known = true; traps++; }
  const bits = [flips.length ? `札が${flips.length}枚めくれた` : '', traps ? `罠を${traps}つ見つけた` : ''].filter(Boolean); if (!bits.length && chance(0.5)) { g.gold += 20; return { ...note('草の根もとに銀貨が落ちていた。お金+20', 'good'), flips }; } return { ...note(bits.length ? `${bits.join('。')}。` : 'このあたりに、もう隠れた物はない。', bits.length ? 'good' : 'info'), flips };
}
export const aidCheck = (g: Game) => { const water = bestSkill(g, 'water'); const w = (sheetOf(water).skills.water ?? 0) > (sheetOf(bestSkill(g, 'aid')).skills.aid ?? 0); return check(g, w ? 'water' : 'aid', 2, '傷の手当て'); };
export function aid(g: Game, grade: Grade, c: Check): Note {
  const m = g.members[c.who]!; mark(m, c.kind); if (!isOk(grade)) { if (grade === 'bomb') return note(`包帯がほどけた。${hurt(alive(g).sort((a, b) => a.hp - b.hp)[0]!, 8)}`, 'bad'); return note('手当てはうまくいかなかった。'); }
  const s = sheetOf(m); const n = (24 + (s.skills[c.kind] ?? 0) * 12 + s.stats[KINDS[c.kind].stat]) * (grade === 'great' ? 1.6 : 1); for (const x of alive(g)) heal(x, n); return note(`手当てが効いた。全員のHP+${Math.round(n)}`, 'good');
}
export const disarmCheck = (g: Game, trap: Trap) => check(g, 'trap', trap.diff, `${TRAP_NAME[trap.type]}を外す`);
export function disarm(g: Game, trap: Trap, grade: Grade, who: string): Note { mark(g.members[who]!, 'trap'); if (isOk(grade)) { trap.live = false; const n = 15 + trap.diff * 8; g.gold += n; return note(`罠を外した。部品が売れそうだ。お金+${n}`, 'good'); } if (grade === 'bomb') return trapHit(g, trap, 'miss', who); return note('罠は外れなかった。', 'info'); }

/* ───── 宝箱 ───── */
export function chestCheck(g: Game, how: Exclude<ChestHow, 'open'>): Check { const b = here(g.trip!).chest!; return how === 'look' ? check(g, 'eye', b.diff - 1, '宝箱を見きわめる') : how === 'trap' ? check(g, 'trap', b.diff, '宝箱の罠を外す') : how === 'lock' ? check(g, 'lock', b.diff, '錠を開ける') : check(g, 'heavy', b.diff - 1, '宝箱をたたき割る'); }
export function chest(g: Game, how: ChestHow, grade: Grade, who: string): Note {
  const t = g.trip!; const b = here(t).chest!; const m = g.members[who]; if (m && how !== 'open') mark(m, how === 'look' ? 'eye' : how === 'trap' ? 'trap' : how === 'lock' ? 'lock' : 'heavy');
  const spring = (): Note | null => { if (!b.trap) return null; const type = b.trap; b.trap = null; return trapHit(g, { type, diff: b.diff, known: true, live: true }, chance(0.3) ? 'bomb' : 'miss', who); };
  if (how === 'look') { if (isOk(grade)) { b.read = true; return note(`${b.trap ? `${TRAP_NAME[b.trap]}が仕掛けてある` : '罠はない'}。中身は${lootName(b.loot)}のようだ。`, 'good'); } if (grade === 'bomb') return spring() ?? note('宝箱をひっくり返してしまった。何も起きなかった。'); return note('よくわからない。'); }
  if (how === 'trap') { if (isOk(grade)) { const had = b.trap; b.trap = null; b.read = true; return note(had ? `${TRAP_NAME[had]}を外した。` : '調べたが、罠はなかった。', 'good'); } if (grade === 'bomb') return spring() ?? note('手がすべった。何も起きなかった。'); return note('罠は外れなかった。'); }
  if (how === 'lock') { if (!isOk(grade)) return grade === 'bomb' ? spring() ?? note('針金が折れた。') : note('錠は開かなかった。'); b.locked = false; return note('錠が、かちりと鳴った。', 'good'); }
  if (how === 'smash') { if (grade === 'miss') return note('びくともしない。'); const n = call(t, 5); const boom = b.trap ? spring() : null; b.locked = false; b.open = true; const lose = b.loot.t !== 'quest' && (grade === 'bomb' || (grade === 'good' && chance(0.35))); const got = lose ? '中身は粉々になってしまった。' : take(g, t); return note(`${boom ? `${boom.text} ` : ''}箱が割れた。${got}${n ? ' 音で敵に気づかれた。' : ''}`, lose || boom ? 'bad' : 'good'); }
  const boom = b.trap ? spring() : null; b.open = true; return note(`${boom ? `${boom.text} ` : ''}${take(g, t)}`, boom ? 'bad' : 'good');
}
const lootName = (l: NonNullable<Cell['chest']>['loot']) => (l.t === 'gold' ? 'お金' : l.t === 'item' ? ITEMS[l.id].name : l.t === 'weapon' ? '武器' : '探している品物');
function take(g: Game, t: Trip): string {
  const l = here(t).chest!.loot; if (l.t === 'gold') { g.gold += l.n; return `お金+${l.n}`; } if (l.t === 'item') { g.bag[l.id] += 1; return `${ITEMS[l.id].name}を手に入れた。`; } if (l.t === 'weapon') { addWeapon(g, l.def); return `${WEAPON[l.def]!.name}を手に入れた。`; } t.got += 1; const n = t.tale.goal.need ?? 0; return t.got >= n ? '探していた品物がそろった。出口へ向かおう。' : `探していた品物だ。あと${n - t.got}つ。`;
}
export function addWeapon(g: Game, def: string) { g.seq += 1; g.weapons.push({ id: g.seq, def, dur: WEAPON[def]!.dur, plus: 0 }); }

/* ───── 障害 ───── */
export function blockCheck(g: Game, c: Cell): Check { const b = c.block!; const def = BLOCK[b.type]; if (b.type === 'thorn') { const arms = (['sword', 'heavy', 'spear', 'dagger', 'fire'] as Kind[]).map((k) => check(g, k, b.diff, def.name)); return { ...arms.sort((x, y) => y.rate - x.rate)[0]!, title: `${def.name}を${def.verb}` }; } return check(g, def.kind, b.diff, `${def.name}を${def.verb}`); }
export function clear(g: Game, c: Cell, grade: Grade, ck: Check): Note { const b = c.block!; const m = g.members[ck.who]!; mark(m, ck.kind); if (isOk(grade)) { b.open = true; return note('道がひらけた。', 'good'); } if (grade === 'bomb') return note(`${BLOCK[b.type].hurt}。${hurt(m, 14 + b.diff * 6)}`, 'bad'); return note('うまくいかなかった。もう一度やってみよう。'); }

/* ───── 出会い ───── */
export const talkative = (k: Token) => k.foes.some((f) => FOES[f]!.sort === 'man' || FOES[f]!.sort === 'beast');
export const meetDiff = (g: Game, k: Token) => Math.min(5, 1 + Math.floor(Math.max(...k.foes.map((f) => FOES[f]!.rank)) * 0.7) + (here(g.trip!).kind === 'cover' ? -2 : 0));
export function drop(t: Trip, id: number) { t.tokens = t.tokens.filter((k) => k.id !== id); if (t.meet === id) t.meet = null; }
export function slip(g: Game, how: 'sneak' | 'talk', grade: Grade, who: string): Note & { gone: boolean } {
  const t = g.trip!; const k = meeting(t)!; mark(g.members[who]!, how); if (isOk(grade)) { drop(t, k.id); if (how === 'talk' && (grade === 'great' || chance(0.35))) { g.gold += 30; return { ...note('話が通じた。別れぎわに、路銀までわけてくれた。お金+30', 'good'), gone: true }; } return { ...note(how === 'talk' ? '相手は道をゆずり、去っていった。' : '息をひそめて、やりすごした。', 'good'), gone: true }; }
  t.edge = grade === 'bomb' ? 'foe' : null; return { ...note(grade === 'bomb' ? '気づかれた！ 敵が先に動く。' : how === 'talk' ? '話は通じなかった。' : '見つかった。', 'bad'), gone: false };
}

/* ───── 出来事と自由な行動 ───── */
export const choiceCheck = (g: Game, c: Choice, who?: string) => check(g, isArms(c.kind) ? bestArms(g, c.kind, c.diff) : c.kind, c.diff, c.label, who);
/** 武器の行動は、いちばん得意な武器で挑める */
function bestArms(g: Game, k: Kind, diff: number): Kind { const o = (['sword', 'spear', 'heavy', 'dagger', 'fist'] as Kind[]); if (!o.includes(k)) return k; return o.map((x) => ({ x, r: check(g, x, diff, '').rate + (x === k ? 1 : 0) })).sort((a, b) => b.r - a.r)[0]!.x; }
export function effect(g: Game, e: Effect | undefined, who: string, rate = 1): { bits: string[]; flips: number[]; fight: boolean } {
  const bits: string[] = []; let flips: number[] = []; let fight = false; if (!e) return { bits, flips, fight }; const t = g.trip!; const m = g.members[who]!;
  if (e.hp) { if (e.hp > 0) { for (const x of alive(g)) heal(x, e.hp * rate); bits.push(`全員のHP+${Math.round(e.hp * rate)}`); } else bits.push(hurt(m, -e.hp * rate)); }
  if (e.lp) { if (e.lp > 0) { for (const x of alive(g)) x.lp = Math.min(sheetOf(x).maxLp, x.lp + 1); bits.push('全員のLP+1'); } else if (m.lp > 1) { m.lp -= 1; bits.push(`${nm(m)} LP-1`); } }
  if (e.gold) { const n = Math.round(e.gold * rate); g.gold = Math.max(0, g.gold + n); bits.push(`お金${n > 0 ? '+' : ''}${n}`); }
  if (e.item) { g.bag[e.item] += 1; bits.push(`${ITEMS[e.item].name}を手に入れた`); } if (e.weapon && WEAPON[e.weapon]) { addWeapon(g, e.weapon); bits.push(`${WEAPON[e.weapon]!.name}を手に入れた`); }
  if (e.reveal) { flips = revealNear(t, e.reveal); bits.push(flips.length ? `札が${flips.length}枚めくれた` : 'このあたりの道がわかった'); } if (e.turn) { const n = Math.round(e.turn * Math.max(1, rate)); t.turn += n; bits.push(`${n}ターンすぎた`); }
  if (e.elem) { t.elems[e.elem] = Math.min(9, t.elems[e.elem] + 2); bits.push(`${ELEM[e.elem].name}の力が強まった`); }
  if (e.chest && here(t).chest && !here(t).chest!.open) { here(t).chest!.open = true; bits.push(take(g, t)); }
  if (e.block) { const b = neighbors(t.cells, here(t)).find((c) => c.seen && c.block && !c.block.open); if (b) { b.block!.open = true; bits.push('道がひらけた'); } }
  if (e.foe) { const k = meeting(t);
    if (k) { if (e.foe === 'leave' && !k.boss) { drop(t, k.id); bits.push('敵は去った'); } else if (e.foe === 'anger') { t.edge = 'foe'; fight = true; bits.push('敵が先に動く'); } else { k.weak = true; t.edge = 'ally'; fight = true; bits.push('敵がひるんだ。こちらが先に動く'); } }
    else if (e.foe === 'anger') { call(t, 7); bits.push('敵に気づかれた'); } else { const near1 = t.tokens.filter((x) => !x.boss); if (e.foe === 'weaken') { t.tokens.filter((x) => x.boss).forEach((x) => { x.weak = true; }); bits.push('奥の敵が弱った'); } else if (near1.length) { drop(t, near1[0]!.id); bits.push('敵がひとつ去った'); } } }
  return { bits, flips, fight };
}
/** 出来事では失敗すると必ず報いがある。自由な行動では大失敗のときだけ */
export function choose(g: Game, c: Choice, grade: Grade, ck: Check, gentle = false): Note & { flips: number[]; fight: boolean } {
  mark(g.members[ck.who]!, ck.kind); const ok = isOk(grade); const e = ok ? c.good : gentle && grade === 'miss' ? undefined : c.bad; const r = effect(g, e, ck.who, grade === 'great' ? 1.5 : grade === 'bomb' ? (gentle ? 1 : 1.6) : 1);
  if (grade === 'great' && isElem(ck.kind)) { /* 術で大成功すると、その場の力も動く */ g.trip!.elems[ck.kind] = Math.min(9, g.trip!.elems[ck.kind] + 1); }
  return { ...note(`${ok ? c.ok : c.ng}${r.bits.length ? `\n${r.bits.join('　')}` : ''}`, ok ? 'good' : 'bad'), flips: r.flips, fight: r.fight };
}
export function useItem(g: Game, id: ItemId, who: string, weapon?: number): Note | null {
  if (!g.bag[id]) return null; const m = g.members[who]!; if (id === 'salve') { const n = heal(m, 60); if (!n) return null; g.bag.salve -= 1; return note(`${nm(m)} HP+${n}`, 'good'); }
  if (id === 'elixir') { const top = sheetOf(m).maxLp; if (m.lp >= top) return null; m.lp = Math.min(top, m.lp + 2); g.bag.elixir -= 1; return note(`${nm(m)} LPがもどった`, 'good'); }
  if (id === 'whet') { const w = g.weapons.find((x) => x.id === weapon) ?? g.weapons.filter((x) => m.arms.includes(x.id)).sort((a, b) => a.dur - b.dur)[0]; if (!w || w.dur >= WEAPON[w.def]!.dur) return null; w.dur = Math.min(WEAPON[w.def]!.dur, w.dur + 15); g.bag.whet -= 1; return note(`${WEAPON[w.def]!.name}を研いだ`, 'good'); }
  const t = g.trip; const k = t && meeting(t); if (!k || k.boss) return null; drop(t, k.id); g.bag.smoke -= 1; return note('煙にまぎれて離れた。', 'good');
}
/** 目的を果たしたか */
export function reached(t: Trip): boolean {
  const goal = t.tale.goal; const clear = !t.tokens.some((k) => k.boss);
  if (goal.kind === 'boss') return clear; // 主を倒したら、どこにいても達成
  return here(t).kind === 'goal' && (goal.kind === 'reach' || (clear && t.got >= (goal.need ?? 0)));
}

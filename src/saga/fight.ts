/** 戦い。1ターンに5回まで行動を決め、1つずつリールを止める。つないだ技はまとめて放たれ、強くなる */
import type { Ail, Battle, BattleEvent, Fighter, Game, Kind, Link, Plan, Rune, Stat, Token, Weapon, Elem } from './types';
import { FOES, type FoeAct } from './foes';
import { ARTS, type Art } from './arts';
import { fineRate, gather } from './lab';
import { runeArt, runeRate } from './rune';
import { artId } from './weave';
import { ELEMS, KINDS, isElem } from './kinds';
import { nameOf } from './people';
import { artsFor, sheetOf, sparkArt, sparkRate, weaponName, weaponOf, weaponPower } from './grow';
import { AIL_MODS, WEAR, addUp, find as findGear, localMods, own } from './gear';
import { bestMod, gain } from './gifts';
import { addBook, anyKind, foeKind } from './learn';
import { present } from './crew';
import { raise } from './elites';
import { kataOf, sumOf } from './kata';
import { hardOf } from './cells';
import { elemRate } from './places';
import { LV_RATE } from './reel';
import { mark, spendBoon } from './trip';
import { chance, clamp, irand, pick, rnd } from './rng';

export const ACTS = 5;
/** 敵の強さの全体のつまみ。自動プレイの結果を見て決めた */
export const TOUGH = { hp: 3.2, bossHp: 3.3, bossLp: 5, atk: 1.75, rise: 0.12 };
export const CHAIN = [1, 1, 1.35, 1.7, 2.1, 2.6];
export const AIL: Record<Ail, { name: string; mark: string; good: boolean }> = { stun: { name: '動けない', mark: '止', good: false }, poison: { name: '毒', mark: '毒', good: false }, soft: { name: '守り低下', mark: '脆', good: false }, weak: { name: '攻め低下', mark: '弱', good: false }, guard: { name: '守り上昇', mark: '盾', good: true }, might: { name: '攻め上昇', mark: '力', good: true } };
const NO: Record<Stat, number> = { str: 0, skl: 0, spd: 0, mnd: 0, mag: 0, vit: 0 };

export function startBattle(g: Game, k: Token): Battle {
  const t = g.trip!; const fighters: Fighter[] = [];
  for (const id of g.party) { const m = g.members[id]!; if (m.lp <= 0 || !present(t, id)) continue; const s = sheetOf(m); fighters.push({ uid: `a:${id}`, ref: id, name: nameOf(id), side: 'ally', hp: m.hp, max: s.max, lp: m.lp, maxLp: s.maxLp, stats: { ...s.stats }, atk: 0, def: s.stats.vit, rank: 0, ail: {}, out: false, boss: false, mod: s.mod, lp0: m.lp }); }
  const power = t.tale.power ?? 1; const pet = spendBoon(t, 'beast'); if (spendBoon(t, 'feast')) for (const f of fighters) f.ail.might = 3; const same = new Map<string, number>(); k.foes.forEach((f) => same.set(f, (same.get(f) ?? 0) + 1)); const seen = new Map<string, number>();
  k.foes.forEach((id, i) => { const f = FOES[id]!; const n = seen.get(id) ?? 0; seen.set(id, n + 1); const cut = (k.weak ? 0.72 : 1) * (pet ? 0.8 : 1); const top = Math.round(f.hp * power * (id.startsWith('B:') ? TOUGH.bossHp : TOUGH.hp) * (1 + f.rank * TOUGH.rise)); const lp = f.lp + (id.startsWith('B:') ? TOUGH.bossLp + Math.floor(f.rank * 0.8) : Math.floor(f.rank / 3)); const hp = Math.round(top * cut); fighters.push({ uid: `f:${i}`, ref: id, name: f.name + (same.get(id)! > 1 ? 'ABCDE'[n] : ''), side: 'foe', hp, max: top, lp, maxLp: lp, stats: { ...NO, spd: f.spd }, atk: Math.round(f.atk * power ** 0.86 * TOUGH.atk * (1 + f.rank * TOUGH.rise)), def: Math.round(f.def * power ** 0.35), rank: f.rank, ail: k.ail ? { [k.ail]: k.ail === 'stun' ? 1 : 3 } : {}, out: false, boss: id.startsWith('B:'), lp0: lp }); if (i === 0 && k.elite) raise(fighters[fighters.length - 1]!, k.elite, f.moves ?? 1); });
  for (const f of fighters) if (f.side === 'foe') forecast(f, 1);
  return { id: `${t.tale.id}-${t.turn}-${k.id}`, place: t.tale.place, fighters, round: 1, elems: { ...t.elems }, cuts: [], result: null, boss: k.boss, token: k.id, best: 0, kata: [], cracks: 0, fives: 0 };
}
export const side = (b: Battle, s: Fighter['side']) => b.fighters.filter((f) => f.side === s && !f.out);
export const find = (b: Battle, uid: string) => b.fighters.find((f) => f.uid === uid)!;
const memberOf = (g: Game, f: Fighter) => g.members[f.ref]!;

/* ───── 敵のねらい ───── */
/** 大技の重さ */
export const BIG = 1.55;
export const movesOf = (f: Fighter) => f.moves ?? FOES[f.ref]?.moves ?? 1;
/** 次のターンの手を決める。大技は、いつもターンの最後に来る */
function forecast(f: Fighter, round: number) {
  const acts = FOES[f.ref]!.acts; const one = () => { let r = rnd() * acts.reduce((s, a) => s + a.w, 0); for (let i = 0; i < acts.length; i++) { r -= acts[i]!.w; if (r <= 0) return i; } return 0; };
  const was = f.next?.some((x) => x.big); f.next = Array.from({ length: movesOf(f) }, () => ({ i: one() })); if (round > 1 && !was && chance(f.wild ? 0.6 : f.boss ? 0.4 : f.elite ? 0.35 : f.rank >= 3 ? 0.14 : 0)) f.next[f.next.length - 1] = { i: acts.reduce((b, a, i) => (a.power * (a.all ? 1.6 : 1) > acts[b]!.power * (acts[b]!.all ? 1.6 : 1) ? i : b), 0), big: true };
}
/** 見えている敵の手 */
export const intents = (f: Fighter): { name: string; all: boolean; big: boolean; ail: Ail | null }[] => (f.next ?? []).map((x) => { const a = FOES[f.ref]!.acts[x.i]!; return { name: a.name, all: !!a.all, big: !!x.big && !x.broken, ail: a.ail?.a ?? null }; });
export const charging = (f: Fighter) => !!f.next?.some((x) => x.big && !x.broken);
/** 主はLPが半分を切ると本気になる */
function rouse(t: Fighter, out: BattleEvent[]) { if (!t.boss || t.wild || t.out || t.lp > t.maxLp / 2) return; t.wild = true; t.ail = { might: 3 }; out.push({ t: 'say', uid: t.uid, text: '本気になった' }, { t: 'ail', uid: t.uid, ail: 'might', on: true }); }
/** 勝ちの見事さ。星1つにつき、分け前が増える */
export const goalTurns = (b: Battle) => (b.boss ? 5 : 2);
export const starsOf = (b: Battle) => ({ safe: b.fighters.every((f) => f.side === 'foe' || f.lp >= f.lp0), chain: b.best >= 3, swift: b.round <= goalTurns(b) });

/* ───── 割り込み ───── */
/** 敵の手番を行動と行動のあいだに散らす。速い味方が多いほど遅い位置になる */
export function dealCuts(b: Battle, acts: number, edge: 'ally' | 'foe' | null, swift = 0) {
  const al = side(b, 'ally'); const spd = al.reduce((s, f) => s + f.stats.spd, 0) / Math.max(1, al.length) + swift * 3; b.cuts = [];
  for (const f of side(b, 'foe')) { if (f.ail.stun) continue; const n = movesOf(f) - (edge === 'ally' && b.round === 1 ? 1 : 0); for (let i = 0; i < n; i++) { const k = clamp(1 + (spd - f.stats.spd) / 24, 0.55, 1.8) * (edge === 'foe' && b.round === 1 ? 0.4 : 1); b.cuts.push({ uid: f.uid, gap: Math.min(acts - 1, Math.floor(acts * rnd() ** (1 / k))) }); } if (n > 0 && charging(f)) b.cuts[b.cuts.length - 1]!.gap = acts - 1; }
}
/** 次のすき間で割り込まれる恐れ(%)。残りの敵の手数と、残りのすき間から出す */
export function danger(b: Battle, at: number, acts: number): number { const rest = b.cuts.filter((c) => c.gap >= at && !find(b, c.uid).out).length; const gaps = acts - at; if (gaps <= 0 || !rest) return 0; return Math.round((1 - (1 - 1 / gaps) ** rest) * 100); }

/* ───── 技を放つ ───── */
const lose = (f: Fighter, n: number) => { f.lp = Math.max(0, f.lp - n); };
/** 打つ側の効果。クリティカルと、LPを削る力の上乗せ(%) */
interface Edge { crit: number; lp: number }
function strike(t: Fighter, dmg0: number, lpPow: number, lv: number, chain: number, out: BattleEvent[], edge: Edge = { crit: 0, lp: 0 }): number {
  const md = t.mod ?? {}; if (md.dodge && chance(Math.min(0.5, md.dodge / 100))) { out.push({ t: 'miss', uid: t.uid }); return 0; } const crit = edge.crit > 0 && chance(edge.crit / 100); const dmg = dmg0 * (crit ? 1.8 : 1) * Math.max(0.35, 1 - (md.ward ?? 0) / 100);
  const soft = t.ail.soft ? 0.55 : 1; const guard = t.ail.guard ? 1.7 : 1; const d = Math.max(1, Math.round(dmg * (100 / (100 + t.def * 2.6 * soft * guard)) * (0.92 + rnd() * 0.16))); const before = t.hp; t.hp = Math.max(0, t.hp - d);
  // HPはLPを守る鎧。減っているほど、その下のLPへ届きやすい
  const gone = 1 - t.hp / t.max; const p = before <= 0 ? 1 : clamp((t.side === 'ally' ? 0.01 : 0.05) + 0.85 * gone ** 1.7 + (lv - 1) * 0.03 + (chain - 1) * 0.06 + edge.lp / 100, 0, 0.97); let lp = 0; if (lpPow > 0 && chance(p)) lp = lpPow >= 2 && (before <= 0 || chance(0.55)) ? irand(Math.ceil(lpPow / 2), lpPow) : 1;
  if (lp && t.side === 'foe' && chain >= 3) lp += 1; if (t.side === 'ally') lp = Math.min(lp, 1); if (lp >= t.lp && md.grit && !t.grit && lp > 0) { t.grit = true; lp = t.lp - 1; t.hp = Math.max(t.hp, Math.round(t.max * 0.25)); out.push({ t: 'say', uid: t.uid, text: 'まだ、倒れない' }); } lose(t, lp); out.push({ t: 'hit', uid: t.uid, dmg: d, hp: t.hp, lp: t.lp, lpDmg: lp, chain, ...(crit ? { crit } : {}) }); if (t.lp <= 0 && !t.out) { t.out = true; out.push({ t: 'out', uid: t.uid }); } return d;
}
function inflict(t: Fighter, a: { a: Ail; turns: number; p: number }, out: BattleEvent[], boost = 1) { if (t.out) return; const p = a.p * boost * (t.boss && a.a === 'stun' ? 0.35 : 1) * (1 - Math.min(0.9, (t.mod?.clear ?? 0) / 100)); if (!chance(p)) return; t.ail[a.a] = Math.max(t.ail[a.a] ?? 0, a.turns); out.push({ t: 'ail', uid: t.uid, ail: a.a, on: true }); }

/** 味方への効き目。なおす・守る・攻めを上げる・不調を消す */
function aidTo(to: Fighter, art: Art, n: number, turns: number, cure: boolean, out: BattleEvent[]) {
  for (const a of art.also ? [art.aid!, art.also] : [art.aid!]) if (a === 'heal') { to.hp = Math.min(to.max, to.hp + n); if (cure && to.ail.poison) { delete to.ail.poison; out.push({ t: 'ail', uid: to.uid, ail: 'poison', on: false }); } out.push({ t: 'heal', uid: to.uid, hp: to.hp, n }); } else { to.ail[a] = Math.max(to.ail[a] ?? 0, turns + (art.more ?? 0)); out.push({ t: 'ail', uid: to.uid, ail: a, on: true }); }
  if (art.clean) for (const a of ['poison', 'stun', 'soft', 'weak'] as const) if (to.ail[a]) { delete to.ail[a]; out.push({ t: 'ail', uid: to.uid, ail: a, on: false }); }
}
/** 品に宿った魔法が、ひとりでに放たれる。腕のよい者ほど、術の心得がなくても強く出る */
function loose(g: Game, b: Battle, f: Fighter, r: Rune, prey: Fighter | null, out: BattleEvent[]): boolean {
  const a = ARTS[artId(r.k, runeArt(r))]!; const el = a.kind as Elem; const base = (9 + Math.max(f.stats.mag, f.stats.str, f.stats.skl) * 1.9) * elemRate(b.elems[el]) * (0.34 + r.lv * 0.06) * a.power * fineRate(g, a.id); const act = (to: Fighter[], style: 'self' | 'spell') => out.push({ t: 'act', uid: f.uid, name: a.name, lv: 0, style, fx: a.fx, targets: to.map((x) => x.uid) });
  if (a.aid) { const al = side(b, 'ally'); const to = a.all ? al : [a.aid === 'heal' ? al.reduce((x, y) => (y.hp / y.max < x.hp / x.max ? y : x)) : f]; if (a.aid === 'heal' && !a.also && !a.clean && to.every((x) => x.hp >= x.max)) return false; act(to, 'self'); for (const x of to) aidTo(x, a, Math.round(base * (1 + (f.mod?.heal ?? 0) / 100)), 2, false, out); return true; }
  const foes = side(b, 'foe'); if (!foes.length) return false; const to = a.all ? foes : [prey && !prey.out ? prey : pick(foes)]; act(to, 'spell');
  for (const t of to) { const weak = FOES[t.ref]?.weak === el ? 1.4 : 1; for (let h = 0; h < a.hits; h++) if (!t.out) strike(t, base * weak * (1 + (f.mod?.spell ?? 0) / 100), a.lp, 1, 1, out); if (a.ail) inflict(t, a.ail, out, 0.7); if (a.ail2) inflict(t, a.ail2, out, 0.7); rouse(t, out); } return true;
}
/** つないだ技をまとめて放つ。broken は敵に割り込まれて崩れた連携 */
export function unleash(g: Game, b: Battle, links: Link[], broken = false): BattleEvent[] {
  const out: BattleEvent[] = []; const n = links.length; if (!n) return out; if (n > 1) out.push({ t: 'chain', n, broken }); const rate = broken ? 1 : CHAIN[Math.min(5, n)]!; if (!broken) b.best = Math.max(b.best, n); if (!broken && n >= 5) b.fives += 1;
  const form = broken ? [] : kataOf(links.map((l) => ({ who: l.plan.who, kind: ARTS[l.plan.art]!.kind, lv: l.lv })), new Set(side(b, 'foe').flatMap((x) => FOES[x.ref]?.weak ?? []))); const plus = sumOf(form); if (form.length) { b.kata.push(...form.map((k) => k.id)); out.push({ t: 'kata', names: form.map((k) => k.name) }); }
  links.forEach((l, i) => {
    const f = find(b, l.plan.who); if (f.out || f.ail.stun) return; const m = memberOf(g, f); let lv = broken ? Math.max(1, Math.floor(l.lv / 2)) : l.lv; let art = ARTS[l.plan.art]!; const w = weaponOf(g, l.plan.weapon); const loc = addUp(localMods(w)); const v = (id: string) => (f.mod?.[id] ?? 0) + (loc[id] ?? 0);
    const foes = side(b, 'foe'); if (!foes.length && !art.aid) return; const top = Math.max(1, ...foes.map((x) => x.rank));
    if (!broken && chance(sparkRate(m, art.id, lv, top, v('spark')))) { const got = sparkArt(m, art.id); if (got) { m.arts.push(got); g.record.arts += 1; art = ARTS[got]!; lv = Math.max(2, lv); out.push({ t: 'learn', uid: f.uid, art: got }); } }
    const spell = isElem(art.kind); /* 武器に宿った魔法は、HPのかわりに武器がすり減る */ mark(m, art.kind); if (!(spell && w)) f.hp = Math.max(0, f.hp - art.cost); if (w && !(loc.save && chance(loc.save / 100))) { w.dur = Math.max(0, w.dur - (spell ? 4 : art.wear)); }
    const stat = f.stats[KINDS[art.kind].stat]; const el = isElem(art.kind) ? elemRate(b.elems[art.kind]) : 1; const base = (spell ? 9 + stat * 1.9 : weaponPower(w) + stat * 1.15) * LV_RATE[lv]! * (spell && w ? 0.8 : 1) * el * rate * fineRate(g, art.id) * (f.ail.might ? 1.35 : 1) * (f.ail.weak ? 0.72 : 1);
    // 装備とタレントの上乗せは足し算でまとめる
    const cloak = ELEMS.filter((e) => loc[`e:${e}`]); const lift = v('dmg') + plus.dmg + (spell ? v('spell') : 0) + (i > 0 && !broken ? v('link') : 0) + (b.round === 1 ? v('first') : 0) + v('rage') * (1 - f.hp / f.max) + cloak.reduce((s, e) => s + loc[`e:${e}`]!, 0); let drained = 0;
    let one = find(b, l.plan.target); if (art.aid) { if (one?.side !== 'ally' || one.out) one = f; } else if (!one || one.out || one.side !== 'foe') one = foes.sort((x, y) => x.lp - y.lp || x.hp - y.hp)[0]!;
    const targets = art.aid ? (art.all ? side(b, 'ally') : [one]) : art.all ? side(b, 'foe') : [one]; out.push({ t: 'act', uid: f.uid, name: art.name, lv, style: art.aid ? 'self' : spell ? 'spell' : art.fx === 'arrow' ? 'shot' : 'melee', fx: art.fx, targets: targets.map((x) => x.uid) });
    if (art.aid) for (const to of targets) aidTo(to, art, Math.round(base * art.power * (1 + v('heal') / 100)), 2 + Math.floor(lv / 2), lv >= 4, out);
    else for (const t of targets) { const weak = isElem(art.kind) && FOES[t.ref]?.weak === art.kind ? 1.4 : 1; const foe = FOES[t.ref]; const soak = spell || !cloak.some((e) => foe?.weak === e) ? 1 : 1.25; const times = art.hits + Number(v('twin') > 0 && chance(v('twin') / 100));
      for (let h = 0; h < times; h++) if (!t.out) drained += strike(t, base * art.power * weak * soak * (h < art.hits ? 1 : 0.6) * (1 + (lift + (foe ? v(`s:${foe.sort}`) + v(`v:${t.ref}`) : 0) + (t.hp < t.max * 0.4 ? v('end') : 0)) / 100), art.lp, lv, n > 1 && !broken ? i + 1 : 1, out, { crit: v('crit') + plus.crit, lp: v('lp') + plus.lp }); for (const [id, ail, turns] of AIL_MODS) if (loc[id]) inflict(t, { a: ail, turns, p: loc[id]! / 100 }, out); if (art.ail) inflict(t, art.ail, out, 0.8 + lv * 0.12); if (art.ail2) inflict(t, art.ail2, out, 0.8 + lv * 0.12); if (!broken && i >= 2 && !t.out && charging(t)) { t.next!.find((x) => x.big)!.broken = true; t.ail.soft = Math.max(t.ail.soft ?? 0, 2); b.cracks += 1; out.push({ t: 'crack', uid: t.uid }); } rouse(t, out); }
    if (drained && v('drain') && f.hp < f.max) { const h = Math.min(f.max - f.hp, Math.round((drained * Math.min(40, v('drain'))) / 100)); if (h > 0) { f.hp += h; out.push({ t: 'heal', uid: f.uid, hp: f.hp, n: h }); } }
    if (w && !spell) for (const r of w.runes ?? []) if (side(b, 'foe').length && chance(runeRate(0, r.lv) / 100) && loose(g, b, f, r, one, out)) shift(b, ARTS[artId(r.k, 1)]!.kind as Elem);
    if (isElem(art.kind)) shift(b, art.kind); if (w && w.dur <= 0) out.push({ t: 'break', uid: f.uid, name: weaponName(w) });
  });
  if (plus.heal) for (const id of new Set(links.map((l) => l.plan.who))) { const f = find(b, id); const h = f.out ? 0 : Math.min(f.max - f.hp, Math.round((f.max * plus.heal) / 100)); if (h > 0) { f.hp += h; out.push({ t: 'heal', uid: id, hp: f.hp, n: h }); } }
  settle(g, b); return out;
}
/** 術を使うと、その場の属性が少し動く */
function shift(b: Battle, k: (typeof ELEMS)[number]) { b.elems[k] = Math.min(9, b.elems[k] + 1); const next = ELEMS[(ELEMS.indexOf(k) + 2) % 5]!; b.elems[next] = Math.max(0, b.elems[next] - 1); }

/** 身につけた防具(0)か飾り(1)に宿った魔法 */
const worn = (g: Game, f: Fighter, slot: 0 | 1): Rune[] => (f.side === 'ally' ? memberOf(g, f).wear : []).flatMap((id) => { const w = g.wears.find((x) => x.id === id); return w && WEAR[w.def]!.slot === slot ? w.runes ?? [] : []; });
/** 敵の1手。このターンに行動する者だけをねらう。held は止められた連携の数 */
export function foeAct(g: Game, b: Battle, uid: string, acting: string[], held = 0): BattleEvent[] {
  const f = find(b, uid); const out: BattleEvent[] = []; if (f.out || f.ail.stun) return out; const nx = f.next?.shift(); if (nx?.broken) return out; const all = side(b, 'ally'); const pool = all.filter((x) => acting.includes(x.uid)); const near = pool.length ? pool : all; if (!near.length) return out;
  const act: FoeAct = FOES[f.ref]!.acts[nx?.i ?? 0]!;
  const one = pick([...near, ...near.filter((x) => x.hp < x.max * 0.4)]); const targets = act.all ? near : [one]; out.push({ t: 'act', uid, name: nx?.big ? `渾身の${act.name}` : act.name, lv: 0, style: act.style, fx: act.fx, targets: targets.map((x) => x.uid) });
  const pow = f.atk * 1.75 * act.power * (nx?.big ? BIG : 1) * (1 + held * 0.22) * (f.ail.weak ? 0.72 : 1) * (f.ail.might ? 1.35 : 1); for (const t of targets) { const d = strike(t, pow, 1, 1 + Math.floor(f.rank / 3), 1, out); if (d && act.ail) inflict(t, act.ail, out); if (d && f.venom) inflict(t, { a: 'poison', turns: 3, p: 0.4 }, out); const back = t.mod?.thorn ?? 0; if (d && back && !f.out) { const n = Math.max(1, Math.round((d * back) / 100)); f.hp = Math.max(0, f.hp - n); const lp = f.hp <= 0 && chance(0.4) ? 1 : 0; lose(f, lp); out.push({ t: 'hit', uid: f.uid, dmg: n, hp: f.hp, lp: f.lp, lpDmg: lp, chain: 0 }); if (f.lp <= 0) { f.out = true; out.push({ t: 'out', uid: f.uid }); } }
    if (d && !t.out && !f.out) for (const r of worn(g, t, 0)) if (!f.out && chance(runeRate(1, r.lv) / 100)) loose(g, b, t, r, f, out); } settle(g, b); return out;
}
/** ターンの終わり。休んだ味方は回復し、毒が回る */
export function endRound(g: Game, b: Battle, acted: string[]): BattleEvent[] {
  const out: BattleEvent[] = []; for (const f of b.fighters) { if (f.out) continue;
    if (f.ail.poison) { const d = Math.max(4, Math.round(f.max * (f.boss ? 0.04 : 0.08))); f.hp = Math.max(0, f.hp - d); let lp = 0; if (f.hp <= 0 && chance(0.35) && (f.side === 'foe' || f.lp > 1)) { lp = 1; lose(f, 1); } out.push({ t: 'hit', uid: f.uid, dmg: d, hp: f.hp, lp: f.lp, lpDmg: lp, chain: 0 }); if (f.lp <= 0) { f.out = true; out.push({ t: 'out', uid: f.uid }); continue; } }
    if (f.side === 'ally' && !acted.includes(f.uid)) { const n = Math.min(f.max - f.hp, Math.round(f.max * (0.2 + (f.mod?.regen ?? 0) / 100))); if (n > 0) { f.hp += n; out.push({ t: 'heal', uid: f.uid, hp: f.hp, n }); } }
    else if (f.mod?.regen && f.hp < f.max) { const n = Math.min(f.max - f.hp, Math.round((f.max * f.mod.regen) / 100)); if (n > 0) { f.hp += n; out.push({ t: 'heal', uid: f.uid, hp: f.hp, n }); } }
    for (const a of Object.keys(f.ail) as Ail[]) { f.ail[a]! -= 1; if (f.ail[a]! <= 0) { delete f.ail[a]; out.push({ t: 'ail', uid: f.uid, ail: a, on: false }); } } }
  for (const f of side(b, 'ally')) for (const r of worn(g, f, 1)) if (chance(runeRate(2, r.lv) / 100)) loose(g, b, f, r, null, out);
  for (const f of side(b, 'foe')) rouse(f, out); b.round += 1; b.cuts = []; for (const f of side(b, 'foe')) forecast(f, b.round); settle(g, b); return out;
}
function settle(g: Game, b: Battle) { for (const f of b.fighters) if (f.side === 'ally') { const m = memberOf(g, f); m.hp = Math.round(f.hp); m.lp = f.lp; } if (!side(b, 'foe').length) b.result = 'win'; else if (!side(b, 'ally').length || b.fighters.some((f) => f.ref === g.hero && f.side === 'ally' && f.out)) b.result = 'lose'; }

/** 勝ったあとの分け前 */
export function spoils(g: Game, b: Battle): { gold: number; item: 'salve' | 'whet' | 'log' | 'iron' | 'food' | 'cloth' | null; gear: Weapon | null; grew: string[]; book: Kind | null; stars: number; mote: { el: Elem; n: number } } {
  const st = starsOf(b); const stars = Number(st.safe) + Number(st.chain) + Number(st.swift); const elite = b.fighters.some((f) => f.elite); const foes = b.fighters.filter((f) => f.side === 'foe'); const gold = Math.round(foes.reduce((s, f) => s + (f.boss ? 60 : 9) * f.rank, 0) * (1 + (g.trip?.tale.floor ?? 0) / 40) * (0.85 + rnd() * 0.3) * (1 + bestMod(g, 'gold') / 100) * (1 + stars * 0.15) * (elite ? 1.5 : 1)); g.gold += gold; const hard = g.trip ? hardOf(g.trip.tale) : 1; const luck = bestMod(g, 'luck'); gain(g, (b.boss ? 14 : 4 + foes.length) + stars + (elite ? 5 : 0));
  // 敵の持ち物。主は必ず良い品を落とす
  const drop = b.boss || elite || chance(0.13 + stars * 0.03 + luck / 250) ? own(g, findGear(g.trip?.tale.floor ? hard * 0.85 : hard, hard, { luck, min: b.boss ? 2 : elite ? 1 : 0 })) : null; g.record.wins += 1; g.record.chain = Math.max(g.record.chain, b.best); const item = chance(0.28) ? pick(['salve', 'whet', 'log', 'iron', 'food', 'cloth'] as const) : null; if (item) g.bag[item] += 1; const book = chance(b.boss ? 0.5 : 0.04) ? (chance(0.6) ? foeKind(foes[0]!.ref) : anyKind()) : null; if (book) addBook(g, book); const grew: string[] = [];
  for (const f of side(b, 'ally')) { const m = memberOf(g, f); if (m.grown < 40 + b.fighters.length * 30 && chance(0.4)) { const n = irand(2, 4); m.grown += n; m.hp += n; grew.push(f.name); } } return { gold, item, gear: drop, grew, book, stars, mote: gather(g, b.elems, b.boss ? 3 : elite ? 2 : 1) };
}

/* ───── おまかせ ───── */
/** ねらいを1体に集め、違う者どうしが続くように並べる */
export function suggest(g: Game, b: Battle, have: Plan[] = []): Plan[] {
  const out = [...have]; const foes = side(b, 'foe'); const al = side(b, 'ally').filter((f) => !f.ail.stun); if (!foes.length || !al.length) return out; const focus = have.find((p) => !ARTS[p.art]!.aid)?.target ?? [...foes].sort((x, y) => (x.hp / x.max + x.lp * 0.25) - (y.hp / y.max + y.lp * 0.25))[0]!.uid; const tired = al.filter((f) => f.hp < f.max * 0.28 && f.lp <= 3); const able = al.filter((f) => !tired.includes(f)); const crew = able.length ? able : al; const ft = find(b, focus);
  const value = (f: Fighter, id: string, weapon: number | null) => { const a = ARTS[id]!; if (a.aid) return -1; const st = f.stats[KINDS[a.kind].stat]; const el = isElem(a.kind); const base = el ? (weapon !== null ? 0.8 : 1) * (9 + st * 1.9) * elemRate(b.elems[a.kind as (typeof ELEMS)[number]]) * (FOES[ft.ref]?.weak === a.kind ? 1.4 : 1) : weaponPower(weaponOf(g, weapon)) + st * 1.15; const sk = sheetOf(memberOf(g, f)).skills[a.kind] ?? 0; const wm = addUp(localMods(weaponOf(g, weapon))); return base * (1 + ((wm.dmg ?? 0) + (wm.crit ?? 0) * 0.8 + ELEMS.reduce((s, e) => s + (wm[`e:${e}`] ?? 0), 0)) / 100) * fineRate(g, id) * a.power * a.hits * (a.all ? Math.min(3, foes.length) * 0.75 : 1) * (1 + sk * 0.1) + a.lp * 4 * (ft.hp < ft.max * 0.4 ? 2 : 1) - (el && weapon !== null ? 0 : a.cost) * (f.hp < f.max * 0.4 ? 1.5 : 0.35); };
  const hurt = al.filter((f) => f.hp < f.max * 0.45).sort((x, y) => x.hp / x.max - y.hp / y.max)[0]; if (hurt && !have.length) { const d = crew.flatMap((f) => artsFor(g, memberOf(g, f)).filter((a) => ARTS[a.art]!.aid === 'heal').map((a) => ({ f, id: a.art, n: ARTS[a.art]!.power * (ARTS[a.art]!.all ? 1.6 : 1) }))).sort((x, y) => y.n - x.n)[0]; if (d) out.push({ who: d.f.uid, art: d.id, weapon: null, target: hurt.uid }); }
  let i = 0; while (out.length < ACTS) { const order = crew.length > 1 ? crew.filter((f) => f.uid !== out[out.length - 1]?.who) : crew; const count = (f: Fighter) => out.filter((p) => p.who === f.uid).length; const f = [...order].sort((x, y) => count(x) - count(y))[0]!; const o = artsFor(g, memberOf(g, f)).map((a) => ({ ...a, v: value(f, a.art, a.weapon) })).sort((x, y) => y.v - x.v)[0]!; out.push({ who: f.uid, art: o.art, weapon: o.weapon, target: focus }); if (++i > 9) break; } return out.slice(0, ACTS);
}
/** 次の行動へつなげるか。ちがう者が、同じ敵をねらうときだけ */
export function canLink(a: Plan | undefined, b: Plan | undefined): boolean { if (!a || !b || a.who === b.who) return false; const x = ARTS[a.art]!; const y = ARTS[b.art]!; if (x.aid || y.aid) return false; return a.target === b.target || !!x.all || !!y.all; }

/** 魔法陣の研究。19の穴に属性の結晶を置き、同じ属性を3つつなぐと溶け合って、
 *  「風→火→土→雷→水→風」の順で次の属性の結晶が1つ生まれる。生まれた結晶は、隣に同じ属性が1つあればまた溶け合う。これが連鎖で、段も上がっていく */
import type { Elem, Grade } from './types';
import { ELEMS } from './kinds';
import type { Form, Mix } from './weave';
import { clamp, pick, rnd, shuffle } from './rng';

export interface Stone { id: number; el: Elem | 'mud' | 'wild'; lv: number }
export type Tool = 'swap' | 'lift' | 'wipe';
export interface Rite {
  el: Elem; mix: Mix; form: Form; cells: (Stone | null)[]; /** 点が2倍になる穴 */ stars: number[]; hand: Stone[]; left: number; mud: number; mudMax: number;
  score: number; goal: number; /** 次のひらめきの番号 */ step: number; draft: string[] | null; perks: string[]; tools: Record<Tool, number>; best: number; fused: number; seq: number; over: null | 'done' | 'short' | 'boom';
}
export type RiteEv =
  | { t: 'put'; at: number; s: Stone } | { t: 'mud'; at: number; s: Stone } | { t: 'swap'; a: number; b: number } | { t: 'lift'; at: number; s: Stone } | { t: 'wipe'; at: number }
  | { t: 'fuse'; el: Elem; from: number[]; at: number; s: Stone | null; chain: number; gain: number; star: boolean } | { t: 'clean'; at: number[]; gain: number };

/* ───── 陣の形 ───── */
export const SPOTS: [number, number][] = []; for (let r = -2; r <= 2; r++) for (let q = -2; q <= 2; q++) if (Math.abs(q + r) <= 2) SPOTS.push([q, r]);
const at = (q: number, r: number) => SPOTS.findIndex((s) => s[0] === q && s[1] === r);
export const NEAR: number[][] = SPOTS.map(([q, r]) => [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]].map(([a, b]) => at(q + a!, r + b!)).filter((i) => i >= 0));
export const CORE = at(0, 0); export const TOP = 5;
export const nextOf = (e: Elem): Elem => ELEMS[(ELEMS.indexOf(e) + 1) % 5]!; export const prevOf = (e: Elem): Elem => ELEMS[(ELEMS.indexOf(e) + 4) % 5]!;
/** 流れの順。画面の輪に出す */
export const FLOW: Elem[] = ['wood', 'fire', 'earth', 'metal', 'water'];
const corners = [at(2, 0), at(0, 2), at(-2, 2), at(-2, 0), at(0, -2), at(2, -2)];
/** 魔法の形ごとの、陣の癖。光る穴と、はじめからある濁り */
const LAYOUT: Record<Form, { stars: number[]; mud?: number; left?: number; lift?: number; swap?: number }> = {
  bolt: { stars: [CORE] }, wave: { stars: corners }, rain: { stars: [at(1, 0), at(-1, 0)], left: 2 }, lance: { stars: [at(0, -2), at(0, -1), CORE, at(0, 1), at(0, 2)] },
  bane: { stars: [at(1, -1), at(-1, 1)], mud: 3 }, heal: { stars: [at(0, -1), at(0, 1)], lift: 1 }, ward: { stars: NEAR[CORE]! }, brave: { stars: [CORE, at(2, 0), at(-2, 0)], swap: 1 },
};
/** 段ごとの、結晶1つの重み */
const WORTH = [0, 1, 2.2, 5, 11, 25];

/* ───── ひらめき ───── */
export interface Perk { id: string; name: string; text: string; many?: boolean; run?: (r: Rite) => void }
export const PERKS: Perk[] = [
  { id: 'long', name: '夜ふかし', text: '手数が4ふえる', many: true, run: (r) => { r.left += 4; } },
  { id: 'rich', name: '純度の高い結晶', text: '2段の結晶が、よく出るようになる' },
  { id: 'echo', name: '反響', text: '連鎖1つごとの伸びが倍になる' },
  { id: 'river', name: '激流', text: '生まれる結晶が、もう1段高くなる' },
  { id: 'pair', name: '共鳴', text: '主の属性は、2つつなぐだけで溶け合う' },
  { id: 'four', name: '四本目の腕', text: '選べる結晶が1つふえる', run: (r) => { r.hand.push(draw(r)); } },
  { id: 'pure', name: '一途', text: '主の属性の結晶が、ずっと多く出る' },
  { id: 'calm', name: '澄んだ手', text: '濁りをすべて消し、濁りがたまるのも遅くなる', run: (r) => { r.cells = r.cells.map((c) => (c?.el === 'mud' ? null : c)); r.mud = 0; r.mudMax += 2; } },
  { id: 'wild', name: '虹の結晶', text: '何にでもなる結晶が2つ手に入る', many: true, run: (r) => { for (let i = 0; i < 2; i++) r.hand[i] = { id: ++r.seq, el: 'wild', lv: 1 }; } },
  { id: 'glow', name: '星図', text: '光る穴が4つふえる', many: true, run: (r) => { r.stars.push(...shuffle(SPOTS.map((_, i) => i).filter((i) => !r.stars.includes(i))).slice(0, 4)); } },
  { id: 'crowd', name: '大結晶', text: '4つ以上つなぐと、点が2倍になる' },
  { id: 'kit', name: '道具箱', text: '入れかえ・昇華・浄化が1回ずつふえる', many: true, run: (r) => { r.tools.swap++; r.tools.lift++; r.tools.wipe++; } },
  { id: 'grow', name: '芽吹き', text: '陣にある結晶が、3つ1段育つ', many: true, run: (r) => { for (const i of shuffle(r.cells.flatMap((c, k) => (c && c.el !== 'mud' && c.lv < 4 ? [k] : []))).slice(0, 3)) r.cells[i] = { ...r.cells[i]!, lv: r.cells[i]!.lv + 1 }; } },
  { id: 'gold', name: '冴えた頭', text: '点が、すべて3割ふえる', many: true },
];
export const PERK: Record<string, Perk> = Object.fromEntries(PERKS.map((p) => [p.id, p])); const has = (r: Rite, id: string) => r.perks.includes(id); const many = (r: Rite, id: string) => r.perks.filter((p) => p === id).length;
/** ひらめきが来る点。目標に対する割合 */
export const STEPS = [0.3, 0.75, 1.3, 2.1, 3.1];

/* ───── 始める ───── */
function draw(r: Rite): Stone {
  const w: Record<Elem, number> = { fire: 1, earth: 1, metal: 1, water: 1, wood: 1 }; w[r.el] += has(r, 'pure') ? 6 : 3; w[prevOf(r.el)] += 1.6; if (r.mix !== 'none' && r.mix !== r.el) w[r.mix] += 1.6; else if (r.mix === r.el) w[r.el] += 1.4;
  let x = rnd() * ELEMS.reduce((s, e) => s + w[e], 0); const el = ELEMS.find((e) => (x -= w[e]) <= 0) ?? r.el; return { id: ++r.seq, el, lv: rnd() < (has(r, 'rich') ? 0.42 : 0.1) ? 2 : 1 };
}
export const GOAL = 800;
/** hard は研究のむずかしさ、skill は研究する者のスキル、seat は塔での位 */
export function startRite(o: { el: Elem; mix: Mix; form: Form; hard: number; skill: number; seat: number }): Rite {
  const l = LAYOUT[o.form]; const r: Rite = { el: o.el, mix: o.mix, form: o.form, cells: SPOTS.map(() => null), stars: [...l.stars], hand: [], left: 15 + Math.min(6, o.skill) + (l.left ?? 0), mud: 0, mudMax: 3, score: 0, goal: Math.round((GOAL * (1 + o.hard * 0.28)) / 10) * 10, step: 0, draft: null, perks: [], tools: { swap: 1 + (l.swap ?? 0) + Number(o.seat >= 2), lift: 1 + (l.lift ?? 0) + Number(o.seat >= 3), wipe: 1 }, best: 0, fused: 0, seq: 0, over: null };
  const free = shuffle(SPOTS.map((_, i) => i).filter((i) => i !== CORE)); for (let i = 0; i < (l.mud ?? 0); i++) r.cells[free.pop()!] = { id: ++r.seq, el: 'mud', lv: 1 };
  for (let i = 0; i < 8; i++) { const k = free.pop()!; for (let t = 0; t < 9; t++) { r.cells[k] = { ...draw(r), lv: 1 }; if (group(r, k).length < 3) break; } }
  r.hand = [draw(r), draw(r), draw(r)]; return r;
}

/* ───── 溶け合う ───── */
/** 同じ属性でつながっている結晶 */
export function group(r: Pick<Rite, 'cells'>, i: number): number[] { const s = r.cells[i]; if (!s || s.el === 'mud') return []; const out = [i]; for (let k = 0; k < out.length; k++) for (const n of NEAR[out[k]!]!) { const c = r.cells[n]; if (c && c.el === s.el && !out.includes(n)) out.push(n); } return out; }
/** 溶け合うのに要る数 */
const enough = (r: Rite, el: Stone['el'], chain = 1) => (chain > 1 || (el === r.el && has(r, 'pair')) ? 2 : 3);
function react(r: Rite, hot: number[], out: RiteEv[]) {
  for (let chain = 1; chain < 40; chain++) {
    const fit = (n: number) => (k: number) => { const c = r.cells[k]; return !!c && c.el !== 'mud' && group(r, k).length >= enough(r, c.el, n); }; /* 生まれたばかりの結晶は、隣に1つあれば溶け合う */ const i = (chain > 1 ? hot.find(fit(chain)) : undefined) ?? [...hot, ...SPOTS.keys()].find(fit(1)); if (i === undefined) return; const from = group(r, i); const el = r.cells[i]!.el as Elem; const high = Math.max(...from.map((k) => r.cells[k]!.lv)); const top = high >= TOP; const lv = Math.min(TOP, high + 1 + Number(from.length >= 5) + Number(has(r, 'river'))); const star = from.some((k) => r.stars.includes(k));
    const gain = Math.round(10 * from.reduce((n, k) => n + WORTH[r.cells[k]!.lv]!, 0) * (el === r.el ? 2 : el === r.mix ? 1.5 : 1) * (1 + (chain - 1) * (has(r, 'echo') ? 1.2 : 0.6)) * (star ? 2 : 1) * (from.length >= 4 && has(r, 'crowd') ? 2 : 1) * (1 + 0.3 * many(r, 'gold')));
    for (const k of from) r.cells[k] = null; const made = top ? null : { id: ++r.seq, el: nextOf(el), lv }; r.cells[i] = made; r.score += gain; r.best = Math.max(r.best, chain); r.fused += 1; out.push({ t: 'fuse', el, from, at: i, s: made, chain, gain, star });
    const dirt = [...new Set(from.flatMap((k) => NEAR[k]!))].filter((k) => r.cells[k]?.el === 'mud'); if (dirt.length) { for (const k of dirt) r.cells[k] = null; const g2 = dirt.length * 25 * (r.form === 'bane' ? 2 : 1); r.score += g2; out.push({ t: 'clean', at: dirt, gain: g2 }); }
    hot = [i];
  }
}
/** 虹の結晶は、置いた所でいちばん大きくつながるものになる */
function settle(r: Rite, k: number) { const s = r.cells[k]!; if (s.el !== 'wild') return; const o = NEAR[k]!.map((n) => r.cells[n]).filter((c): c is Stone => !!c && c.el !== 'mud' && c.el !== 'wild'); let best: Stone = { ...s, el: r.el }; let n = 0; for (const c of o) { r.cells[k] = { ...s, el: c.el, lv: c.lv }; const t: Rite = { ...r, cells: [...r.cells], score: 0 }; react(t, [k], []); const v = t.score * 10 + group(r, k).length; if (v > n) { n = v; best = r.cells[k]!; } } r.cells[k] = best; }
/** ひらめきと、終わりを確かめる */
function judge(r: Rite) {
  if (r.over) return; if (!r.draft && r.step < STEPS.length && r.score >= r.goal * STEPS[r.step]!) { r.step += 1; const o = shuffle(PERKS.filter((p) => p.many || !has(r, p.id))).slice(0, 3); r.draft = o.map((p) => p.id); }
  if (r.draft) return; if (r.left <= 0) r.over = r.score >= r.goal ? 'done' : 'short'; else if (!r.cells.includes(null)) r.over = 'boom';
}
/** 手札の i 番目を、穴 k に置く */
export function place(r: Rite, i: number, k: number): RiteEv[] {
  const s = r.hand[i]; if (r.over || r.draft || !s || r.cells[k]) return []; const out: RiteEv[] = []; r.cells[k] = s; settle(r, k); out.push({ t: 'put', at: k, s: r.cells[k]! }); r.hand[i] = draw(r); r.left -= 1; const n = r.fused; react(r, [k], out);
  /* 目標を越えた陣は荒れて、溶け合っても濁りがたまる */ r.mud += Number(r.fused === n) + Number(r.score >= r.goal) + Number(r.score >= r.goal * 2); while (r.mud >= r.mudMax) { r.mud -= r.mudMax; const free = r.cells.flatMap((c, j) => (c ? [] : [j])); if (free.length) { const j = pick(free); r.cells[j] = { id: ++r.seq, el: 'mud', lv: 1 }; out.push({ t: 'mud', at: j, s: r.cells[j]! }); } }
  judge(r); return out;
}
/** 手を使わない3つの技。入れかえ・昇華・浄化 */
export function useTool(r: Rite, t: Tool, a: number, b = -1): RiteEv[] {
  const s = r.cells[a]; if (r.over || r.draft || !s || r.tools[t] <= 0) return []; const out: RiteEv[] = [];
  if (t === 'swap') { if (!NEAR[a]!.includes(b) || !r.cells[b]) return []; r.cells[a] = r.cells[b]!; r.cells[b] = s; out.push({ t: 'swap', a, b }); } else if (t === 'lift') { if (s.el === 'mud' || s.lv >= TOP) return []; r.cells[a] = { ...s, lv: s.lv + 1 }; out.push({ t: 'lift', at: a, s: r.cells[a]! }); } else { r.cells[a] = null; out.push({ t: 'wipe', at: a }); }
  r.tools[t] -= 1; react(r, t === 'swap' ? [b, a] : t === 'lift' ? [a] : [], out); judge(r); return out;
}
export function choose(r: Rite, id: string): RiteEv[] { if (!r.draft?.includes(id)) return []; r.draft = null; r.perks.push(id); PERK[id]!.run?.(r); const out: RiteEv[] = []; react(r, [], out); judge(r); return out; }
/** 目標を越えていれば、いつでも仕上げられる */
export const finish = (r: Rite) => { if (!r.over && !r.draft && r.score >= r.goal) r.over = 'done'; };

/* ───── 先読み ───── */
/** その穴に置いたときの、連鎖の数と点 */
export function foresee(r: Rite, i: number, k: number): { chain: number; gain: number } { const s = r.hand[i]; if (!s || r.cells[k]) return { chain: 0, gain: 0 }; const c: Rite = { ...r, cells: [...r.cells], best: 0, score: 0, seq: 1e6 }; c.cells[k] = s; settle(c, k); react(c, [k], []); return { chain: c.best, gain: c.score }; }

/* ───── 出来 ───── */
export const FINE = [1.4, 1.9, 2.5, 3.3, 4.5]; export const FINE_MAX = FINE.length;
/** 冴え。目標をどれだけ越えたか */
export const fineOf = (r: Rite) => (r.score < r.goal ? 0 : FINE.filter((n) => r.score >= r.goal * n).length);
export const riteGrade = (r: Rite): Grade => (r.over === 'boom' ? 'bomb' : r.score < r.goal ? 'miss' : fineOf(r) >= 2 ? 'great' : 'good');

/* ───── 自動 ───── */
/** 目の前の得だけを見る手。測定と、助手のお手本に使う */
export function botMove(r: Rite, eager = true): [number, number] {
  let best: [number, number] = [0, r.cells.indexOf(null)]; let top = -Infinity;
  r.hand.forEach((s, i) => r.cells.forEach((c, k) => { if (c) return; const f = foresee(r, i, k); const same = NEAR[k]!.reduce((n, j) => { const d = r.cells[j]; return n + (d && d.el === s.el ? 9 : d && d.el !== 'mud' && s.el !== 'wild' && s.el !== 'mud' && d.el === prevOf(s.el) ? 5 : 0); }, 0); const v = (eager ? f.gain : f.chain ? 20 : 0) + same + rnd() * 3; if (v > top) { top = v; best = [i, k]; } })); return best;
}
export const clampHard = (n: number) => clamp(n, 0, 7);

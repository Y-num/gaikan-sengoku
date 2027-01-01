/** 品への付与。つくった魔法を武器・防具・飾りに宿し、鍛冶場で強める。移す、写す、とかすこともできる */
import type { Elem, Game, Grade, ItemId, Rune, Weapon } from './types';
import { ELEM, ELEMS } from './kinds';
import { MOD, RUNE_MAX, WEAR, defOf, isWear, refit, slotsOf } from './gear';
import { ITEMS } from './goods';
import { PART, PARTS, addPart, scrap, type Haul } from './parts';
import { spare, spareWear } from './grow';
import { addMote, cheap, hard, lack, madeLv, pay, scholar, type Cost } from './lab';
import { MAGES } from './spire';
import { townOff } from './towns';
import { check, type Check } from './trip';
import { FORM, RECIPE, RECIPES, keyOf, nameOfRecipe, readIdea } from './weave';

export { RUNE_MAX, slotsOf };
export interface RuneCost extends Cost { mat: ItemId; n: number }
/** 0=武器 1=防具 2=飾り */
export const placeOf = (w: Pick<Weapon, 'def'>): 0 | 1 | 2 => (!isWear(w) ? 0 : WEAR[w.def]!.slot ? 2 : 1);
export const WHEN = ['振るうと', '攻撃を受けると', 'ターンの終わりに'] as const;
/** ひとりでに放たれる見込み(%) */
export const runeRate = (place: 0 | 1 | 2, lv: number) => [22, 20, 16][place]! + lv * 6;
/** 武器の魔法が3段になると、自分の手で放てる */
export const RUNE_CAST = 3;
/** 付与した魔法の段から、放たれる魔法の段へ */
export const runeArt = (r: Rune) => Math.min(3, Math.ceil(r.lv / 2));
export const runeName = (r: Rune) => nameOfRecipe(RECIPE[r.k]!);
export const runesOf = (w: Weapon): Rune[] => w.runes ?? [];
const fit = (g: Game) => { for (const m of Object.values(g.members)) refit(g, m); };
const mat = (w: Weapon): ItemId => (isWear(w) ? 'cloth' : 'iron');

/* ───── 付ける・強める ───── */
export function imbueCost(g: Game, w: Weapon, k: string): RuneCost {
  const r = RECIPE[k]!; const f = FORM[r.form]; const motes: Cost['motes'] = { [r.el]: cheap(g, r.el, 2 + f.need) }; if (r.mix !== 'none') motes[r.mix] = r.mix === r.el ? motes[r.el]! + 1 : cheap(g, r.mix, 2);
  return { motes, gold: Math.round((60 + defOf(w).price * 0.25) * (1 - townOff(g))), need: f.need, mat: mat(w), n: 1 };
}
export function boostCost(g: Game, w: Weapon, r: Rune): RuneCost {
  const x = RECIPE[r.k]!; const motes: Cost['motes'] = { [x.el]: cheap(g, x.el, 2 + r.lv * 2) }; if (x.mix !== 'none') motes[x.mix] = x.mix === x.el ? motes[x.el]! + r.lv : cheap(g, x.mix, 1 + r.lv);
  return { motes, gold: Math.round((70 + defOf(w).price * 0.2) * r.lv * (1 - townOff(g))), need: Math.min(5, FORM[x.form].need + Math.floor(r.lv / 2)), mat: mat(w), n: Math.ceil(r.lv / 2) };
}
/** できないときの理由 */
export const runeLack = (g: Game, el: Elem, c: RuneCost): string | null => lack(g, el, c) ?? (g.bag[c.mat] < c.n ? `${ITEMS[c.mat].name}が足りない` : null);
/** いま付けられる魔法。つくった魔法で、まだこの品に付いていないもの */
export const choices = (g: Game, w: Weapon) => RECIPES.map(keyOf).filter((k) => madeLv(g, k) && !runesOf(w).some((r) => r.k === k));
export function imbue(g: Game, w: Weapon, k: string): boolean {
  if (!w.shop || !madeLv(g, k) || runesOf(w).length >= slotsOf(w) || runesOf(w).some((r) => r.k === k)) return false; const c = imbueCost(g, w, k); if (runeLack(g, RECIPE[k]!.el, c)) return false;
  pay(g, c, false); g.bag[c.mat] -= c.n; w.runes = [...runesOf(w), { k, lv: 1 }]; fit(g); return true;
}
const clue = (r: Rune) => `r:${r.k}`;
export const boostCheck = (g: Game, r: Rune): Check => { const el = RECIPE[r.k]!.el; return check(g, el, hard(g, el, r.lv, g.lab.tries[clue(r)] ?? 0), `${runeName(r)}を強める`, scholar(g, el).id); };
/** 強める。しくじっても段は下がらず、次はうまくいきやすい */
export function boost(g: Game, w: Weapon, r: Rune, grade: Grade): { ok: boolean; boom: boolean; text: string } {
  if (!w.shop) return { ok: false, boom: false, text: '拾い物の魔法は強められない。' }; const c = boostCost(g, w, r); const ok = grade === 'great' || grade === 'good'; pay(g, c, grade === 'miss'); g.bag[c.mat] -= c.n; const key = clue(r);
  if (!ok) { g.lab.tries[key] = Math.min(4, (g.lab.tries[key] ?? 0) + (grade === 'bomb' ? 2 : 1)); return { ok, boom: grade === 'bomb', text: grade === 'bomb' ? '炉から火柱が上がった。魔素は消えたが、品は無事だ。' : '魔法はなじまなかった。魔素は半分もどってきた。' }; }
  r.lv = Math.min(RUNE_MAX, r.lv + (grade === 'great' ? 2 : 1)); delete g.lab.tries[key]; fit(g); return { ok, boom: false, text: `「${runeName(r)}」が${r.lv}段になった。` };
}

/* ───── はがす・移す・とかす ───── */
/** 中に残っていた魔素 */
const inside = (r: Rune): [Elem, number][] => { const x = RECIPE[r.k]!; const n = 1 + r.lv; return x.mix === 'none' ? [[x.el, n]] : [[x.el, n], [x.mix, r.lv]]; };
const drop = (w: Weapon, r: Rune) => { w.runes = runesOf(w).filter((x) => x !== r); if (!w.runes.length) delete w.runes; };
/** はがす。知らない魔法なら、魔導書に写せる */
export function peel(g: Game, w: Weapon, r: Rune): { fresh: boolean } { const fresh = !madeLv(g, r.k); if (fresh) g.lab.made[r.k] = 1; else for (const [e, n] of inside(r)) addMote(g, e, n); drop(w, r); fit(g); return { fresh }; }
export const moveCost = (g: Game, r: Rune) => Math.round(50 * r.lv * (1 - townOff(g)));
/** 移せる先。同じ種類の品で、空きがあるもの */
export const homes = (g: Game, w: Weapon, r: Rune): Weapon[] => (isWear(w) ? g.wears : g.weapons).filter((x) => x !== w && x.shop && placeOf(x) === placeOf(w) && runesOf(x).length < slotsOf(x) && !runesOf(x).some((y) => y.k === r.k));
export function move(g: Game, w: Weapon, r: Rune, to: Weapon): boolean { const n = moveCost(g, r); if (g.gold < n || !homes(g, w, r).includes(to)) return false; g.gold -= n; drop(w, r); to.runes = [...runesOf(to), r]; fit(g); return true; }
/** とかしたときに出る魔素。品の属性の力と、宿った魔法から出る */
export function melted(g: Game, w: Weapon): Partial<Record<Elem, number>> {
  const out: Partial<Record<Elem, number>> = {}; const add = (e: Elem, n: number) => { out[e] = (out[e] ?? 0) + n; }; const own = ELEMS.find((e) => w.mods.some((m) => m.id === `e:${e}`)); add(own ?? MAGES[g.at]!.el, 1 + w.rar * 2 + Math.floor(w.plus / 2)); for (const r of runesOf(w)) for (const [e, n] of inside(r)) add(e, n); return out;
}
/** とかしたときに取れる素材 */
export const scraps = (w: Weapon): Haul => { const d = defOf(w); return scrap(w, d.rank, isWear(w) && !('mark' in d && d.mark === 'mail')); };
export const idle = (g: Game, w: Weapon) => (isWear(w) ? spareWear(g) : spare(g)).includes(w);
export function melt(g: Game, w: Weapon): Partial<Record<Elem, number>> | null { if (!idle(g, w)) return null; const out = melted(g, w); for (const e of ELEMS) if (out[e]) addMote(g, e, out[e]!); for (const [id, n] of Object.entries(scraps(w))) addPart(g, id, n); g.weapons = g.weapons.filter((x) => x !== w); g.wears = g.wears.filter((x) => x !== w); return out; }
export const moteText = (x: Partial<Record<Elem, number>>) => ELEMS.filter((e) => x[e]).map((e) => `${ELEM[e].name}の魔素${x[e]}`).join('、');

/* ───── 鍛冶場での頼みごとを読む ───── */
export type Job = 'imbue' | 'boost' | 'peel' | 'move' | 'melt' | 'forge' | 'retune' | 'brand' | 'repair' | 'sell';
const JOB: [RegExp, Job][] = [[/とかし|とかす|溶か|分解|魔素に/, 'melt'], [/打ち直|うち直/, 'retune'], [/はが|剥が|外し|外す|はずし|はずす|取り除|消して/, 'peel'], [/移し|移す|うつし|うつす|付け替|つけ替|付けかえ|つけかえ/, 'move'], [/売/, 'sell'], [/直し|直す|なおし|なおす|修理|修繕|研い|研ぐ/, 'repair'], [/刻/, 'brand'], [/鍛え|きたえ/, 'forge'], [/付与|付け|つけ|まとわ|宿|込め|こめ|エンチャント|入れて|乗せ/, 'imbue'], [/強|高め|上げ/, 'boost']];
const TOOL: [RegExp, (w: Weapon) => boolean][] = [[/短剣|ナイフ|ダガー/, (w) => kindIs(w, 'dagger')], [/弓|ボウ/, (w) => kindIs(w, 'bow')], [/槍|スピア/, (w) => kindIs(w, 'spear')], [/斧|槌|ハンマー|メイス|大剣/, (w) => kindIs(w, 'heavy')], [/剣|刀|ソード/, (w) => kindIs(w, 'sword')], [/拳|爪|籠手|ナックル/, (w) => kindIs(w, 'fist')], [/武器|得物/, (w) => placeOf(w) === 0], [/鎧|よろい|防具|服|盾|外套|マント/, (w) => placeOf(w) === 1], [/飾り|指輪|首飾|お守り|メダル|腕輪|アクセ/, (w) => placeOf(w) === 2]];
const kindIs = (w: Weapon, k: string) => { const d = defOf(w); return !isWear(w) && 'kind' in d && d.kind === k; };
export interface Order { job: Job; w: Weapon; /** 付けたい魔法 */ k: string | null; /** 魔法を言ったのに、魔導書にない */ unknown: boolean; /** 打ち込む素材 */ part?: string }
/** 書いた言葉から、どの品を、どうしてほしいかを読む。読めなければ null */
export function readOrder(g: Game, s: string, nameOf: (id: string) => string): Order | null {
  const all = [...g.weapons, ...g.wears]; const made = RECIPES.filter((r) => madeLv(g, keyOf(r))); const said = RECIPES.filter((r) => s.includes(nameOfRecipe(r)))[0]; let rest = said ? s.replace(nameOfRecipe(said), '') : s;
  const users = Object.values(g.members); const who = users.find((m) => s.includes(nameOf(m.id))); const held = (w: Weapon) => users.some((m) => m.arms.includes(w.id) || m.wear.includes(w.id)); const mine = (w: Weapon) => !!who && (who.arms.includes(w.id) || who.wear.includes(w.id)); const hero = g.members[g.hero]!;
  const order = (list: Weapon[]) => [...list].sort((a, b) => Number(mine(b)) - Number(mine(a)) || Number(hero.arms.includes(b.id) || hero.wear.includes(b.id)) - Number(hero.arms.includes(a.id) || hero.wear.includes(a.id)) || Number(held(b)) - Number(held(a)) || b.rar - a.rar);
  /* 「黒鋼で鍛えて」のように、素材を言われたとき */ const stuff = [...PARTS].sort((a, b) => b.name.length - a.name.length).find((x) => new RegExp(`${x.name}(で|を(使|打|つか))`).test(rest)); if (stuff) rest = rest.replace(stuff.name, '');
  const named = all.filter((w) => rest.includes(defOf(w).name) || (!!w.nick && rest.includes(w.nick))); let list = named; if (named.length) rest = rest.replace(defOf(named[0]!).name, ''); else for (const [re, ok] of TOOL) { const m = re.exec(rest); if (!m) continue; list = all.filter(ok); rest = rest.replace(re, ''); if (!list.length) return null; break; }
  const job1 = JOB.find(([re]) => re.test(rest))?.[1]; const job0 = stuff && (!job1 || job1 === 'boost' || job1 === 'imbue') ? 'forge' : job1; const idea = said ? { el: said.el, form: said.form, mix: said.mix } : readIdea(rest.replace(/強(く|化|め)[^、。]*/, '')); if (!list.length && !job0 && !idea) return null;
  if (!list.length) list = job0 === 'sell' || job0 === 'melt' ? all.filter((w) => !held(w)) : all.filter(mine).length ? all.filter(mine) : all.filter((w) => hero.arms.includes(w.id)); if (!list.length) list = all; if (!list.length) return null;
  let job: Job = job0 ?? 'imbue'; const needsRune = job === 'boost' || job === 'peel' || job === 'move'; const pool = order(list); const w = (needsRune ? pool.find((x) => runesOf(x).length) : undefined) ?? pool[0]!; if (job === 'boost' && !runesOf(w).length) job = idea ? 'imbue' : 'forge'; if (job0 === undefined && !idea) return null;
  const score = (r: (typeof RECIPES)[number]) => (idea!.el ? (r.el === idea!.el ? 4 : -9) : 0) + (idea!.form ? (r.form === idea!.form ? 3 : -1) : 0) + (idea!.mix ? (r.mix === idea!.mix ? 2 : 0) : r.mix === 'none' ? 1 : 0); const best = idea && job === 'imbue' ? [...made].sort((a, b) => score(b) - score(a))[0] : undefined; const k = best && score(best) > 0 && (!said || best === said) ? keyOf(best) : null;
  return { job, w, k, unknown: job === 'imbue' && !!idea && !k, ...(stuff && PART[stuff.id] ? { part: stuff.id } : {}) };
}
export const runeWorth = (w: Weapon) => runesOf(w).reduce((s, r) => s + r.lv, 0);
export const modOfRune = (w: Weapon, r: Rune) => { const id = [`e:${RECIPE[r.k]!.el}`, 'ward', 'spell'][placeOf(w)]!; return MOD[id] ? id : null; };

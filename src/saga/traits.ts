/** 敵の性質と、敵の強さ。性質にはいくつも破り方がある。力だけで押すと、どこかで止まる */
import type { Ail, Elem, Fighter, Game, Kind, Rune, Trip, Weapon } from './types';
import { FOES } from './foes';
import { WEAPON } from './goods';
import { KINDS, isElem } from './kinds';
import { WEAR, weaponPower } from './gear';
import { sheetOf } from './grow';
import { ARTS, type Art } from './arts';
import { artId } from './weave';
import { present } from './crew';
import { clamp } from './rng';

export interface Trait { id: string; name: string; /** 何が起きるか */ what: string; /** 破り方 */ how: string; /** この不調の間は働かない */ off: Ail[] }
const list: Trait[] = [
  { id: 'shell', name: '硬い殻', what: '武器の傷-50%', how: '重撃・魔法・守り低下', off: ['soft'] },
  { id: 'ghost', name: '実体がない', what: '武器の傷-60%', how: '魔法・魔法を宿した武器・急所', off: ['mark'] },
  { id: 'wing', name: '空を飛ぶ', what: '近づく武器の傷-50%', how: '弓・槍・魔法・高い所・濡れ', off: ['wet', 'stun'] },
  { id: 'veil', name: '魔法の衣', what: '魔法の傷-55%', how: '武器・弱点の属性・急所', off: ['mark'] },
  { id: 'regen', name: '再生', what: 'ターンごとにHPがもどる', how: '燃える・毒・出血', off: ['burn', 'poison', 'bleed'] },
  { id: 'flame', name: '燃える体', what: '近づく武器で打つと火傷を負う', how: '弓・槍・魔法・濡れ・火や水を宿した防具', off: ['wet'] },
];
export const TRAIT: Record<string, Trait> = Object.fromEntries(list.map((x) => [x.id, x])); export const TRAITS = list;
const OF: Record<string, string[]> = {
  crab: ['shell'], moth: ['wing'], wisp: ['ghost'], zealot: ['flame'], acolyte: ['veil'], treant: ['regen'], golem: ['shell'], reaper: ['veil'], coffinguard: ['shell'], drake: ['wing'], shade: ['ghost'], lizard: ['shell'], bear: ['regen'],
  'B:bear': ['regen'], 'B:drake': ['wing'], 'B:maw': ['ghost', 'regen'], 'B:king': ['shell'], 'B:brunna': ['shell'], 'B:bruno': ['veil'], 'B:violetta': ['wing'], 'B:balthazar': ['flame'], 'B:ignacia': ['flame', 'veil'], 'B:golem': ['shell'], 'B:treant': ['regen'], 'B:gardrik': ['veil', 'regen'],
  'B:graywolf': ['regen'], 'B:captain': ['shell'], 'B:ram': ['shell'], 'B:owl': ['veil'], 'B:keeper': ['ghost'], 'B:mask': ['shell'], 'B:lender': ['veil'], 'B:elsa': ['flame'], 'B:liar': ['ghost'], 'B:storm': ['wing'], 'B:elder': ['regen'], 'B:titan': ['shell'],
};
export const traitsOfFoe = (id: string): Trait[] => (OF[id] ?? []).map((x) => TRAIT[x]!);
/** いま働いている性質。体勢がくずれた敵には、何も残らない */
export const alive = (f: Fighter): Trait[] => (f.ail.down ? [] : traitsOfFoe(f.ref).filter((x) => !x.off.some((a) => f.ail[a])));
export const has = (f: Fighter, id: string) => alive(f).some((x) => x.id === id);

/* ───── 品に宿した魔法 ───── */
export const runeEl = (r: Rune): Elem => ARTS[artId(r.k, 1)]!.kind as Elem;
/** 武器がおびている属性 */
export const charmed = (w: Weapon | undefined): Elem[] => (w?.runes ?? []).map(runeEl);
/** 魔法を宿した防具と飾りが、同じ属性の攻撃を弱める割合 */
export function wardOf(g: Game, f: Fighter, fx: string): number {
  if (f.side !== 'ally' || !isElem(fx as Kind)) return 0; const n = (g.members[f.ref]?.wear ?? []).flatMap((id) => g.wears.find((w) => w.id === id)?.runes ?? []).filter((r) => runeEl(r) === fx).reduce((s, r) => s + 0.16 + r.lv * 0.05, 0); return Math.min(0.6, n);
}
const FAR: Kind[] = ['bow', 'spear'];
/** その技が、どれだけ通るか。切り札・地形・とっさの一手は、性質をつらぬく */
export function pierce(t: Fighter, art: Pick<Art, 'kind' | 'heat' | 'prop'>, weak: boolean, el: Elem[] = [], high = false): { rate: number; by: Trait | null } {
  if (t.side !== 'foe' || art.heat || art.prop) return { rate: 1, by: null }; const spell = isElem(art.kind);
  for (const x of alive(t)) { const r = x.id === 'shell' && !spell && art.kind !== 'heavy' ? 0.5 : x.id === 'ghost' && !spell && !el.length ? 0.4 : x.id === 'wing' && !spell && !FAR.includes(art.kind) && !high ? 0.5 : x.id === 'veil' && spell && !weak ? 0.45 : 1; if (r < 1) return { rate: r, by: x }; } return { rate: 1, by: null };
}
/** 燃える体に近づいて打ったか */
export const scalds = (t: Fighter, art: Pick<Art, 'kind' | 'heat' | 'prop'>) => has(t, 'flame') && !isElem(art.kind) && !FAR.includes(art.kind) && !art.heat && !art.prop;
/** いまの隊が、その性質を破れるか */
export function answers(g: Game, x: Trait): boolean {
  const ms = g.party.map((id) => g.members[id]!).filter((m) => m.lp > 0 && (!g.trip || present(g.trip, m.id))); const sk = (k: Kind) => ms.some((m) => (sheetOf(m).skills[k] ?? 0) >= 1); const arms = ms.flatMap((m) => m.arms.map((id) => g.weapons.find((w) => w.id === id))).filter((w): w is Weapon => !!w && w.dur > 0); const spell = (['fire', 'earth', 'metal', 'water', 'wood'] as Kind[]).some(sk); const holds = (...k: Kind[]) => arms.some((w) => k.includes(kindOf(w)));
  switch (x.id) { case 'shell': return spell || holds('heavy'); case 'ghost': return spell || sk('eye') || arms.some((w) => w.runes?.length); case 'wing': return spell || holds('bow', 'spear') || sk('climb'); case 'veil': return arms.length > 0; case 'regen': return sk('fire') || arms.some((w) => w.runes?.some((r) => ['burn', 'poison', 'bleed'].includes(ARTS[artId(r.k, 1)]!.ail?.a ?? '')) || ['dagger', 'sword'].includes(kindOf(w))); default: return spell || holds('bow', 'spear'); }
}
const kindOf = (w: Weapon): Kind => (weaponKind(w.def) as Kind);

/* ───── 敵の強さ ───── */
/** 隊の地力。能力・HP・武器の威力だけで決まり、技や研究や付与は数えない。知恵でつけた差は、そのまま残る */
export function mightOf(g: Game): number {
  const ms = g.party.map((id) => g.members[id]!).filter((m) => m.lp > 0); if (!ms.length) return 1; return ms.reduce((n, m) => { const s = sheetOf(m); const w = Math.max(6, ...m.arms.map((id) => weaponPower(g.weapons.find((x) => x.id === id)))); return n + Math.sqrt((s.max / 100) * ((Math.max(...Object.values(s.stats)) * 1.15 + w) / 30)); }, 0) / ms.length;
}
/** その冒険に見合う地力。自動プレイで測って決めた */
export const parOf = (t: Trip['tale']) => (t.floor ? 1 + Math.min(35, t.floor) * 0.108 + Math.max(0, t.floor - 35) * 0.066 : 0.98 + t.rank * 0.26);
/** 隊が見合う地力をこえるほど、敵のHPも攻めも魔力も高まる */
/** 隊の強さに、敵がどこまで追いつくか。何度でも行ける冒険地は、物語よりよく追いつく */
const CHASE = { run: [0.35, 1.8], site: [0.95, 5], tale: [0.7, 3.2] } as const;
export const riseOf = (g: Game, t: Trip['tale']) => { const [pow, top] = CHASE[g.run ? 'run' : t.site ? 'site' : 'tale']; return clamp((mightOf(g) / parOf(t)) ** pow, 1, top); };
export const wearSlot = (w: Weapon) => WEAR[w.def]?.slot; export const sortOf = (id: string) => FOES[id]!.sort; export const kindName = (k: Kind) => KINDS[k].name;

const weaponKind = (def: string) => WEAPON[def]?.kind ?? 'fist';

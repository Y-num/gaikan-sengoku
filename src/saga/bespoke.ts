/** 注文打ち。形と、芯になる効果をえらんで、鍛冶に1から打たせる。のこりの効果は、打ちあがるまでわからない */
import type { Game, Kind, Weapon } from './types';
import { WEAPONS } from './goods';
import { KINDS } from './kinds';
import { MODS, RAR_MAX, WEARS, craft, isSkill, own } from './gear';
import { smithOff, wareLv } from './towns';
import { chance, clamp, hashStr } from './rng';

export const ARMS = ['sword', 'spear', 'heavy', 'dagger', 'bow', 'fist'] as const;
export type Form = (typeof ARMS)[number] | 'coat' | 'charm';
export const FORMS: Form[] = [...ARMS, 'coat', 'charm'];
export const formName = (f: Form) => (f === 'coat' ? '防具' : f === 'charm' ? '飾り' : KINDS[f as Kind].name);
const RARE = ['wolfblade', 'crownblade'];
/** その街の鍛冶が打てる、いちばん上の品。同じ段がいくつもあれば、日がわり */
export function bodyOf(g: Game, f: Form): { id: string; name: string; price: number; rank: number } {
  const all = f === 'coat' || f === 'charm' ? WEARS.filter((w) => w.slot === (f === 'coat' ? 0 : 1)) : WEAPONS.filter((w) => w.kind === f && !RARE.includes(w.id)); const can = all.filter((w) => w.rank <= wareLv(g) + 1); const pool = can.length ? can : all.slice(0, 1); const top = Math.max(...pool.map((w) => w.rank));
  return pool.filter((w) => w.rank === top).sort((a, b) => hashStr(`${g.seed}:${g.day}:${a.id}`) - hashStr(`${g.seed}:${g.day}:${b.id}`))[0]!;
}
const hardOf = (g: Game) => clamp(wareLv(g), 1, 8);
/** 芯にできる効果。街と日で変わる */
export function coresOf(g: Game, f: Form): { id: string; n: number }[] {
  const on = f === 'coat' ? 'a' : f === 'charm' ? 'c' : 'w'; const hard = hardOf(g); const key = (id: string) => hashStr(`${g.seed}:${g.day}:${g.at}:${f}:${id}`);
  return MODS.filter((m) => m.w > 0 && m.on.includes(on) && m.from <= hard).sort((a, b) => key(a.id) - key(b.id)).slice(0, 5).map((m) => ({ id: m.id, n: isSkill({ id: m.id, n: 1 }) ? 2 : Math.max(1, Math.round(m.hi + m.up * (hard - 1))) }));
}
/** 打たせるほど、鍛冶の手間賃が上がる。上がりは12本目で止まる */
export const orderCost = (g: Game, f: Form) => Math.round((900 + bodyOf(g, f).price * 2.4) * (1 + 0.25 * Math.min(12, g.orders ?? 0)) * smithOff(g, 'forge'));
export function order(g: Game, f: Form, core: string): Weapon | null {
  const c = coresOf(g, f).find((x) => x.id === core); const n = orderCost(g, f); if (!c || g.gold < n) return null; g.gold -= n; g.orders = (g.orders ?? 0) + 1;
  let w = craft(bodyOf(g, f).id, hardOf(g), { rar: chance(0.15) ? RAR_MAX : RAR_MAX - 1 }); while (w.hex) w = craft(w.def, hardOf(g), { rar: w.rar });
  const rest = w.mods.filter((m) => m.id !== core); return own(g, { ...w, mods: [c, ...rest].slice(0, Math.max(1, w.mods.length)) });
}
/** 「弓を注文したい」のような頼み */
export function readBespoke(text: string): Form | 'any' | null { if (!/注文|特注|あつらえ|誂え|オーダー/.test(text)) return null; const words: [Form, RegExp][] = [['dagger', /短剣|ナイフ/], ['sword', /剣|刀/], ['spear', /槍/], ['heavy', /重撃|ハンマー|槌|盾/], ['bow', /弓/], ['fist', /拳|爪|格闘/], ['coat', /防具|鎧|服|ローブ|コート/], ['charm', /飾り|指輪|お守り/]]; return words.find(([, r]) => r.test(text))?.[0] ?? 'any'; }

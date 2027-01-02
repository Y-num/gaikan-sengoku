/** 話や遊びや冒険のあとで、手に入るもの。受け取りは、すべてここを通る */
import type { Boon, BoonId, Elem, Game, Tale } from './types';
import type { Deal } from './yarn';
import { FAR_MAX, FAR_TOWN, REGION, farName, farOpen, farReady, hear, knows, regionOpen, siteOf, sitesOf, type Site } from './sites';
import { TOWN, WARE } from './wares';
import { giveWare, trust } from './towns';
import { PLACES } from './places';
import { TELL, tipSite, type News, type Topic } from './tavern';
import { roadTips, unheard } from './folk';
import { RARITY, find, own, weaponName } from './gear';
import { ELEM, ELEMS, KINDS } from './kinds';
import { ITEMS } from './goods';
import { addBook, drill } from './learn';
import { addMote } from './lab';
import { bestMod } from './gifts';
import { BEASTS, BOON } from './cells';
import { pick } from './rng';

export interface Got { tag: string; name: string; text?: string; /** 地図で見られるもの */ show?: string; land?: { name: string; say: string }; /** 手に入れた品の、希少さ */ rar?: number }
const MARK: Partial<Record<BoonId, string>> = { ride: 'mon:horse', beast: 'mon:wolf' };
const FIGS: [RegExp, string][] = [[/鹿|ハナ/, 'mon:deer'], [/狼|犬|そり/, 'mon:wolf'], [/猫/, 'mon:wolf']];
/** 次の旅へ持っていく効き目 */
export function pocket(g: Game, [id, name, left]: [string, string, number]): Got { const k = id as BoonId; const fig = MARK[k] && (FIGS.find(([re]) => re.test(name))?.[1] ?? MARK[k]); const b: Boon = { id: k, name, left, ...(fig && BEASTS.some((x) => x.fig === fig) ? { fig } : {}) }; g.flask = [...(g.flask ?? []).filter((x) => x.id !== k), b]; return { tag: '次の旅へ', name, text: `${BOON[k].name}　${left}${BOON[k].unit}` }; }
const landOf = (g: Game, id: string) => { const l = REGION[TOWN[id]!.land]!; return regionOpen(g, l.id) ? undefined : { name: l.name, say: l.say }; };
/** 街への道が1つひらく */
export function openTown(g: Game, id: string): Got { const land = landOf(g, id); hear(g, id); return { tag: '道がひらけた', name: PLACES[id]!.name, show: id, ...(land ? { land } : {}) }; }
/** まだ見ぬ果ての地が、1つ先まで見える */
export function openFar(g: Game): Got | null { const n = farOpen(g); if (!farReady(g) || n >= FAR_MAX) return null; const id = `far:${n + 1}`; hear(g, id); const name = farName(g, n + 1); return { tag: '地図の端', name, show: id }; }
const place = (g: Game, x: Site): Got => { hear(g, x.id); return { tag: '新しい場所', name: x.name, text: x.desc, show: x.id }; };
/** 街から行ける、すべての道 */
export const openRoads = (g: Game, at: string, rank: number): Got[] => [...roadTips(g, at, rank).map((id) => openTown(g, id)), ...(at === FAR_TOWN ? [openFar(g)].flatMap((x) => (x ? [x] : [])) : [])];
const told = (n: News): Got => ({ tag: n.open?.tag ?? '聞いた話', name: n.open?.name ?? '', text: [...n.lines, n.open?.text ?? ''].filter(Boolean).join('\n'), ...(n.show ? { show: n.show.id } : {}) });
export const tell = (g: Game, t: Topic, v: number, main?: Tale): Got => told(TELL[t](g, v, main));
export const canTrade = (g: Game) => Object.keys(TOWN).some((id) => id !== g.at && knows(g, id));
export const gearGift = (g: Game, v: number, at = g.at): Got => { const lv = TOWN[at]!.level; const w = own(g, find(lv + 1, lv + v * 0.5, { luck: bestMod(g, 'luck') + v * 6, min: v >= 4 ? 2 : 1 })); return { tag: '品', name: weaponName(w), text: RARITY[w.rar]!.name, rar: w.rar }; };
const cash = (n: number, at: string) => Math.round((n * (0.8 + TOWN[at]!.level * 0.2)) / 10) * 10;
/** まとめて受け取る */
export function giveGift(g: Game, at: string, x: Deal, rank: number, main?: Tale): Got[] {
  const out: Got[] = [];
  if (x.road) { const to = roadTips(g, at, rank)[0]; if (to) out.push(openTown(g, to)); else { const far = at === FAR_TOWN ? openFar(g) : null; const old = TOWN[at]!.roads.find((id) => knows(g, id)); if (far) out.push(far); else if (canTrade(g)) out.push({ ...tell(g, 'trade', 3), tag: old ? `${PLACES[old]!.name}に着いた` : '相場が動いた' }); else x = { ...x, gold: (x.gold ?? 0) + 60 }; } }
  if (x.see) { const o = sitesOf(at).filter((s) => !knows(g, s.id) && !g.sites[s.id]); if (o.length > 1 || (o[0] && o[0] !== sitesOf(at)[0])) for (const s of o.filter((s) => s !== sitesOf(at)[0])) out.push(place(g, s)); else { const s = [...sitesOf(at)].sort((a, b) => (g.tips[a.id] ?? 0) - (g.tips[b.id] ?? 0))[0]!; tipSite(g, s.id, 3); out.push({ tag: '下調べ', name: s.name, show: s.id }); } }
  if (x.wild) for (const s of unheard(g, at, 60).filter((s) => s.n !== undefined).slice(0, x.wild)) out.push(place(g, siteOf(s.id)!));
  if (x.tip) out.push(tell(g, 'scout', x.tip, main)); if (x.hunt) out.push(tell(g, 'hunt', 3)); if (x.lair) out.push(tell(g, 'lair', 3)); if (x.clue) out.push(tell(g, 'myth', 3)); if (x.trade && canTrade(g)) out.push(tell(g, 'trade', 3));
  if (x.gold) { const n = cash(x.gold, at); g.gold += n; out.push({ tag: 'お金', name: `+${n}` }); }
  if (x.item) { const [id, n] = x.item; g.bag[id] += n; out.push({ tag: '持ち物', name: `${ITEMS[id].name}×${n}` }); }
  if (x.ware) { const [id, n] = x.ware; giveWare(g, id, n); out.push({ tag: '特産品', name: `${WARE[id]!.name}×${n}` }); }
  if (x.book) { addBook(g, x.book); out.push({ tag: 'スキルブック', name: KINDS[x.book].name }); }
  if (x.gear) out.push(gearGift(g, x.gear, at));
  if (x.mote) { const el: Elem = pick(ELEMS); addMote(g, el, x.mote); out.push({ tag: '魔素', name: `${ELEM[el].name}×${x.mote}` }); }
  if (x.drill) { const up = drill(g, { k: 'own', n: x.drill }); out.push({ tag: '熟練', name: '腕がみがかれた', ...(up.length ? { text: up.join('　') } : {}) }); }
  if (x.flask) out.push(pocket(g, x.flask));
  if (x.trust) { const up = trust(g, at, x.trust); out.push({ tag: '信用', name: `${PLACES[at]!.name} +${x.trust}`, ...(up ? { text: `店が、${up}段になった` } : {}) }); }
  return out;
}

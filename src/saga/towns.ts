/** 地図と街。移動、特産品の売り買い、信用と流通、商会、刻印、何度でも行ける冒険地 */
import { LORE } from './lore';
import { LAW_TIME, wildLaw } from './laws';
import { fairOf } from './fair';
import { forgeKin } from './life';
import type { Game, Mod, Tale, Weapon } from './types';
import { PLACES } from './places';
import { FOES } from './foes';
import { HAPPENINGS } from './happenings';
import { MODS } from './gear';
import { SHOP_TOP, TOWN, TOWN_IDS, TRUST_AT, WARE, roadOf, shopLv } from './wares';
import { SITE_TOP, farName, knownTowns, knows, siteOf, type Site } from './sites';
import { clamp, pick, shuffle } from './rng';

/* ───── 街 ───── */
export const townName = (id: string) => PLACES[id]?.name ?? id;
/** 行ける街。話に聞いた街と、物語の向かう先 */
export const openTowns = (g: Game, aim?: string): string[] => TOWN_IDS.filter((id) => knows(g, id) || id === aim || id === g.at || (g.towns[id] ?? 0) > 0);
export const trustOf = (g: Game, id = g.at) => g.towns[id] ?? 0;
export const lvOf = (g: Game, id = g.at) => shopLv(trustOf(g, id));
/** 信用を積む。流通レベルが上がったら、その段を返す */
export function trust(g: Game, id: string, n: number): number | null { const was = lvOf(g, id); g.towns[id] = Math.min(TRUST_AT[SHOP_TOP - 1]! + 999, (g.towns[id] ?? 0) + Math.max(0, n)); const now = lvOf(g, id); return now > was ? now : null; }
export const nextTrust = (g: Game, id = g.at) => TRUST_AT[lvOf(g, id)] ?? null;
/** 流通レベルで変わること。段ごとに1行 */
export const PERKS = ['', 'いまの品ぞろえ', '3%引き。武具がよくなる。クエストが1つ増える', '6%引き。武具と素材がよくなる。鍛えられる段が1つ増える', '9%引き。武具と素材がよくなる。スキルブックが1冊増える', '12%引き。武具と素材がよくなる。鍛えられる段がさらに1つ増える。街からの贈り物がずっと隊に効く'] as const;

/* ───── 商会 ───── */
/** 隊の商会。商い、買い物、出資、頼まれごとで育ち、どの街の品ぞろえも良くする */
export const GUILD_AT = [0, 20, 50, 95, 155, 230, 320, 430, 560, 720] as const; export const GUILD_TOP = GUILD_AT.length;
export const guildLv = (g: Pick<Game, 'guild'>) => GUILD_AT.filter((n) => g.guild >= n).length;
/** 商会を育てる。段が上がったら、その段を返す */
export function profit(g: Game, n: number): number | null { const was = guildLv(g); g.guild = Math.min(99999, g.guild + Math.max(0, n)); const now = guildLv(g); return now > was ? now : null; }
/** 店に並ぶ武具の段1〜8。街の流通と商会の大きさで決まる。高地の2つの街だけは、はじめからとびぬけている */
export const WARE_TOP = 8; export const wareLv = (g: Game, at = g.at) => clamp(Math.floor(1 + (lvOf(g, at) - 1) * 0.75 + (guildLv(g) - 1) * 0.6 + (TOWN[at]!.land === 'high' ? 2 : 0) + 1e-6), 1, WARE_TOP);
/** 街に出資する額 */
export const investCost = (g: Game) => 90 + lvOf(g) * 70 + Math.max(0, lvOf(g) - 2) ** 2 * 90;
export function invest(g: Game): { ok: boolean; up: number | null } { const n = investCost(g); if (g.gold < n || lvOf(g) >= SHOP_TOP) return { ok: false, up: null }; g.gold -= n; profit(g, n / 10); return { ok: true, up: trust(g, g.at, 12) }; }
/** 街の店での割引 */
export const townOff = (g: Game) => (lvOf(g) - 1) * 0.03;
export const smithOff = (g: Game, job: 'forge' | 'retune' | 'repair') => (TOWN[g.at]?.smith === job ? 0.7 : 1) * (1 - townOff(g)) * (1 - (fairOf(g)?.smith ?? 0)) * (1 - forgeKin(g));
export const forgeLift = (g: Game) => (lvOf(g) >= 3 ? 1 : 0) + (lvOf(g) >= 5 ? 1 : 0) + (g.at === 'mine' || g.at === 'ember' ? 1 : 0) + Math.floor(guildLv(g) / 2);

/* ───── 特産品 ───── */
const wave = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; return ((h >>> 0) % 1000) / 1000; };
/** その街での値うち。作る街では安く、遠いほど、ほしがる街ほど高い。日ごとにゆれ、売り買いでも動く */
export function rateOf(g: Game, ware: string, at = g.at): number {
  const x = WARE[ware]!; const q = TOWN[at]!; const base = x.town === at ? 0.62 : 0.92 + roadOf(x.town, at) * 0.11 + (q.wants.includes(ware) ? 0.32 : 0); const sway = 0.86 + wave(`${g.day}:${at}:${ware}`) * 0.28; return Math.max(0.3, base * sway * (1 + (g.market[`${at}:${ware}`] ?? 0)));
}
export const buyRate = (g: Game, ware: string) => Math.max(1, Math.round(WARE[ware]!.price * rateOf(g, ware) * 1.06));
export const sellRate = (g: Game, ware: string) => Math.max(1, Math.round(WARE[ware]!.price * rateOf(g, ware) * 0.94 * (1 + (onSale(g).includes(ware) ? 0 : fairOf(g)?.sell ?? 0))));
/** その街で買える品。作っている品と、日がわりの2つ */
export const onSale = (g: Game, at = g.at): string[] => { const own = TOWN[at]!.ware; const rest = knownTowns(g).map((x) => x.ware).filter((id) => id !== own).sort((a, b) => wave(`${g.day}${at}${a}`) - wave(`${g.day}${at}${b}`)); return [own, ...rest.slice(0, 2)]; };
/** 運べる数。街の店が育つほど、荷車が大きくなる */
export const carryTop = (g: Game) => 10 + TOWN_IDS.reduce((n, id) => n + (lvOf(g, id) - 1) * 2, 0);
export const carried = (g: Game) => Object.values(g.goods).reduce((s, n) => s + n, 0);
const shift = (g: Game, ware: string, n: number) => { const k = `${g.at}:${ware}`; g.market[k] = clamp((g.market[k] ?? 0) + n, -0.6, 1); };
export function buyWare(g: Game, ware: string): 'ok' | 'gold' | 'full' { const n = buyRate(g, ware); if (carried(g) >= carryTop(g)) return 'full'; if (g.gold < n) return 'gold'; g.gold -= n; g.goods[ware] = (g.goods[ware] ?? 0) + 1; const c = (g.costs[ware] ??= { n: 0, sum: 0 }); c.n += 1; c.sum += n; shift(g, ware, 0.08); profit(g, n / 40); return 'ok'; }
/** 売る。もうけた分だけ信用もたまる */
export function sellWare(g: Game, ware: string): { got: number; gain: number; up: number | null } | null { if (!(g.goods[ware] ?? 0)) return null; const got = sellRate(g, ware); const gain = Math.round(got - dropWare(g, ware, 1)); g.gold += got; shift(g, ware, -0.07); profit(g, got / 40 + Math.max(0, gain) / 8); return { got, gain, up: gain > 0 ? trust(g, g.at, Math.max(1, Math.round(gain / 12))) : null }; }
/** もらった特産品。元手はかからない */
export function giveWare(g: Game, ware: string, n: number) { g.goods[ware] = (g.goods[ware] ?? 0) + n; const c = (g.costs[ware] ??= { n: 0, sum: 0 }); c.n += n; }
/** 手ばなす。平均の仕入れ値を返す */
export function dropWare(g: Game, ware: string, n: number): number { const c = g.costs[ware]; const each = c?.n ? c.sum / c.n : 0; g.goods[ware] = Math.max(0, (g.goods[ware] ?? 0) - n); if (!g.goods[ware]) { delete g.goods[ware]; delete g.costs[ware]; } else if (c) { c.n = Math.max(1, c.n - n); c.sum = Math.max(0, c.sum - each * n); } return each; }
/** 冒険から帰ると日がすぎ、相場がもとへもどっていく */
export function passDay(g: Game) { g.day += 1; for (const [k, n] of Object.entries(g.market)) { const v = n * 0.45; if (Math.abs(v) < 0.02) delete g.market[k]; else g.market[k] = v; } }

/* ───── 刻印 ───── */
/** 街の特産品で、武具に街の力をのせる。1つの品に1つだけで、押し直せる */
export const BRAND_WARES = 2; export const brandCost = (g: Game, price: number) => Math.round((70 + price * 0.35) * (TOWN[g.at]!.smith === 'carve' ? 0.7 : 1) * (1 - townOff(g)));
export const brandMods = (g: Game, at = g.at): Mod[] => TOWN[at]!.brand.map((m) => ({ id: m.id, n: Math.max(1, Math.round(m.n * (0.8 + lvOf(g, at) * 0.14))) }));
export function brand(g: Game, w: Weapon, i: number, price: number): 'ok' | 'gold' | 'ware' { const ware = TOWN[g.at]!.ware; const cost = brandCost(g, price); if ((g.goods[ware] ?? 0) < BRAND_WARES) return 'ware'; if (g.gold < cost) return 'gold'; const mod = brandMods(g)[i]; if (!mod || !MODS.some((m) => m.id === mod.id)) return 'ware'; g.gold -= cost; dropWare(g, ware, BRAND_WARES); w.brand = { at: g.at, mod }; return 'ok'; }

/* ───── 冒険地 ───── */
export { SITE, SITES, SITE_TOP, sitesAt, sitesOf, siteOf, type Site } from './sites';
/** 次に挑める段。1からはじまり、果たすと1つ上がる */
export const siteLv = (g: Game, id: string) => clamp((g.sites[id]?.lv ?? 0) + 1, 1, SITE_TOP);
/** 札に書く土地の名 */
export const landName = (x: Site) => (x.far ? farName({ sites: {}, seed: x.id.split(':')[1]!, heard: [] }, x.far) : x.inn ? { hunt: '賞金首', lair: '隠し場', myth: '伝説の品' }[x.inn] : x.n !== undefined ? `${townName(x.at)}の近く` : townName(x.at));
/** 冒険地のつまみ。自動プレイの結果を見て決めた。盤の広さに対する手数の倍率、段ごとの強さとお礼の伸び */
export const SITE_TUNE = { gather: 1.5, reach: 1.1, boss: 1.24, rank: 0.05, step: 0.2, /** 7段からの上乗せ */ high: 0.5, pay: 0.24 };
/** 冒険地の1回ぶん。段が上がるほど広く、敵が強く、お礼も多い。盤は行くたびに変わる */
export function siteTale(id: string, lv: number): Tale {
  const x = siteOf(id)!; const q = TOWN[x.at]!; const place = x.place ?? x.at; const p = PLACES[place]!; const rank = clamp(q.level + Math.floor((lv - 1) * 0.75), 1, 6); const size = Math.min(11, x.size + Math.floor((lv - 1) / 3)); const lead = x.lead ?? pick(p.foes); const mate = pick(p.foes.filter((f) => f !== lead && FOES[f])); const k = x.kind === 'gather' ? SITE_TUNE.gather : x.kind === 'reach' ? SITE_TUNE.reach : SITE_TUNE.boss;
  const need = lv >= 5 ? 3 : 2; const lore = LORE[id]; const law = lore?.law ?? wildLaw(x); return { id: `site:${id}`, site: id, lv, title: `${x.name}　${lv}段`, place, land: landName(x), rank, size, turns: Math.round((size * 6.6 + 12) * k * (LAW_TIME[law.id] ?? 1)), brief: x.desc, open: lore && lv === 1 ? [[null, lore.open]] : [], close: [], events: lore && lv % 3 === 1 ? [lore.event] : shuffle(HAPPENINGS).slice(0, 1), law, ...(lore && lv === 1 ? { after: lore.after } : {}), goal: { kind: x.kind, text: x.what, ...(x.kind === 'gather' ? { need } : {}), ...(x.kind === 'boss' ? { foes: lv >= 6 ? [lead, mate, mate, lead] : lv >= 3 ? [lead, mate, lead] : [lead, mate] } : {}) }, main: false, gold: Math.round((56 + rank * 32) * (1 + (lv - 1) * SITE_TUNE.pay) * (x.kind === 'reach' ? 1 : 1.1)), power: 1 + rank * SITE_TUNE.rank + (lv - 1) * SITE_TUNE.step + Math.max(0, lv - 6) * SITE_TUNE.high + (x.far ? 0.1 + x.far * 0.12 : 0) + (x.inn === 'myth' ? 0.3 : x.v ? x.v * 0.04 : 0), ...(x.twist ? { twist: x.twist } : {}), ...(lv >= 7 || x.inn === 'myth' ? { fierce: true } : {}) };
}
/** 冒険地を果たした。はじめての段なら、特産品が多くもらえる */
export function clearSite(g: Game, tale: Tale, stars: number, seen: number): { ware: string; n: number; fresh: boolean; up: number | null } {
  const id = tale.site!; const x = siteOf(id)!; const was = g.sites[id]; const fresh = tale.lv! > (was?.lv ?? 0); g.sites[id] = { lv: Math.max(was?.lv ?? 0, tale.lv!), n: (was?.n ?? 0) + 1, stars: Math.max(was?.stars ?? 0, stars), seen: Math.max(was?.seen ?? 0, seen) }; const n = (fresh ? 2 : 1) + Number(stars >= 3) + Number(!!x.far); const ware = x.ware ?? TOWN[x.at]!.ware; giveWare(g, ware, n); return { ware, n, fresh, up: trust(g, x.at, 5 + tale.lv! + (fresh ? 4 : 0)) };
}

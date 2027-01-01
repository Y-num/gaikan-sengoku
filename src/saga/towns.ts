/** 地図と街。移動、特産品の売り買い、信用と店の段、刻印、何度でも行ける冒険地 */
import type { Game, Mod, Tale, Twist, Weapon } from './types';
import { PLACES } from './places';
import { FOES } from './foes';
import { HAPPENINGS } from './happenings';
import { MODS } from './gear';
import { SHOP_TOP, TOWN, TOWN_IDS, TRUST_AT, WARE, WARES, roadOf, shopLv } from './wares';
import { clamp, pick, shuffle } from './rng';

/* ───── 街 ───── */
export const townName = (id: string) => PLACES[id]?.name ?? id;
/** いまの隊の力と、物語の向かう先で、行ける街がふえる */
export const openTowns = (g: Game, rank: number, aim?: string): string[] => TOWN_IDS.filter((id) => TOWN[id]!.level <= rank || id === aim || id === g.at || (g.towns[id] ?? 0) > 0);
export const trustOf = (g: Game, id = g.at) => g.towns[id] ?? 0;
export const lvOf = (g: Game, id = g.at) => shopLv(trustOf(g, id));
/** 信用を積む。店の段が上がったら、その段を返す */
export function trust(g: Game, id: string, n: number): number | null { const was = lvOf(g, id); g.towns[id] = Math.min(TRUST_AT[SHOP_TOP - 1]! + 999, (g.towns[id] ?? 0) + Math.max(0, n)); const now = lvOf(g, id); return now > was ? now : null; }
export const nextTrust = (g: Game, id = g.at) => TRUST_AT[lvOf(g, id)] ?? null;
/** 店の段で変わること。段ごとに1行 */
export const PERKS = ['', 'いまの品ぞろえ', '3%引き。武具が1つずつ多く並ぶ。クエストが1つ増える', '6%引き。武具の出来がよくなる。鍛えられる段が1つ増える', '9%引き。良品より下の品が並ばない。スキルブックが1冊増える', '12%引き。鍛えられる段がさらに1つ増える。街からの贈り物がずっと隊に効く'] as const;
/** 街に出資する額 */
export const investCost = (g: Game) => 90 + lvOf(g) * 70;
export function invest(g: Game): { ok: boolean; up: number | null } { const n = investCost(g); if (g.gold < n || lvOf(g) >= SHOP_TOP) return { ok: false, up: null }; g.gold -= n; return { ok: true, up: trust(g, g.at, 12) }; }
/** 街の店での割引 */
export const townOff = (g: Game) => (lvOf(g) - 1) * 0.03;
export const smithOff = (g: Game, job: 'forge' | 'retune' | 'carve' | 'repair') => (TOWN[g.at]?.smith === job ? 0.7 : 1) * (1 - townOff(g));
export const forgeLift = (g: Game) => (lvOf(g) >= 3 ? 1 : 0) + (lvOf(g) >= 5 ? 1 : 0) + (g.at === 'mine' ? 1 : 0);

/* ───── 特産品 ───── */
const wave = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; return ((h >>> 0) % 1000) / 1000; };
/** その街での値うち。作る街では安く、遠いほど、ほしがる街ほど高い。日ごとにゆれ、売り買いでも動く */
export function rateOf(g: Game, ware: string, at = g.at): number {
  const x = WARE[ware]!; const q = TOWN[at]!; const base = x.town === at ? 0.62 : 0.92 + roadOf(x.town, at) * 0.11 + (q.wants.includes(ware) ? 0.32 : 0); const sway = 0.86 + wave(`${g.day}:${at}:${ware}`) * 0.28; return Math.max(0.3, base * sway * (1 + (g.market[`${at}:${ware}`] ?? 0)));
}
export const buyRate = (g: Game, ware: string) => Math.max(1, Math.round(WARE[ware]!.price * rateOf(g, ware) * 1.06));
export const sellRate = (g: Game, ware: string) => Math.max(1, Math.round(WARE[ware]!.price * rateOf(g, ware) * 0.94));
/** その街で買える品。作っている品と、日がわりの2つ */
export const onSale = (g: Game, at = g.at): string[] => { const own = TOWN[at]!.ware; const rest = WARES.map((x) => x.id).filter((id) => id !== own).sort((a, b) => wave(`${g.day}${at}${a}`) - wave(`${g.day}${at}${b}`)); return [own, ...rest.slice(0, 2)]; };
/** 運べる数。街の店が育つほど、荷車が大きくなる */
export const carryTop = (g: Game) => 10 + TOWN_IDS.reduce((n, id) => n + (lvOf(g, id) - 1) * 2, 0);
export const carried = (g: Game) => Object.values(g.goods).reduce((s, n) => s + n, 0);
const shift = (g: Game, ware: string, n: number) => { const k = `${g.at}:${ware}`; g.market[k] = clamp((g.market[k] ?? 0) + n, -0.6, 1); };
export function buyWare(g: Game, ware: string): 'ok' | 'gold' | 'full' { const n = buyRate(g, ware); if (carried(g) >= carryTop(g)) return 'full'; if (g.gold < n) return 'gold'; g.gold -= n; g.goods[ware] = (g.goods[ware] ?? 0) + 1; const c = (g.costs[ware] ??= { n: 0, sum: 0 }); c.n += 1; c.sum += n; shift(g, ware, 0.08); return 'ok'; }
/** 売る。もうけた分だけ信用もたまる */
export function sellWare(g: Game, ware: string): { got: number; gain: number; up: number | null } | null { if (!(g.goods[ware] ?? 0)) return null; const got = sellRate(g, ware); const gain = Math.round(got - dropWare(g, ware, 1)); g.gold += got; shift(g, ware, -0.07); return { got, gain, up: gain > 0 ? trust(g, g.at, Math.max(1, Math.round(gain / 12))) : null }; }
/** もらった特産品。元手はかからない */
export function giveWare(g: Game, ware: string, n: number) { g.goods[ware] = (g.goods[ware] ?? 0) + n; const c = (g.costs[ware] ??= { n: 0, sum: 0 }); c.n += n; }
/** 手ばなす。平均の仕入れ値を返す */
export function dropWare(g: Game, ware: string, n: number): number { const c = g.costs[ware]; const each = c?.n ? c.sum / c.n : 0; g.goods[ware] = Math.max(0, (g.goods[ware] ?? 0) - n); if (!g.goods[ware]) { delete g.goods[ware]; delete g.costs[ware]; } else if (c) { c.n = Math.max(1, c.n - n); c.sum = Math.max(0, c.sum - each * n); } return each; }
/** 冒険から帰ると日がすぎ、相場がもとへもどっていく */
export function passDay(g: Game) { g.day += 1; for (const [k, n] of Object.entries(g.market)) { const v = n * 0.45; if (Math.abs(v) < 0.02) delete g.market[k]; else g.market[k] = v; } }

/* ───── 刻印 ───── */
/** 街の特産品で、武具に街の力をのせる。1つの品に1つだけで、押し直せる */
export const BRAND_WARES = 2; export const brandCost = (g: Game, price: number) => Math.round((70 + price * 0.35) * (1 - townOff(g)));
export const brandMods = (g: Game, at = g.at): Mod[] => TOWN[at]!.brand.map((m) => ({ id: m.id, n: Math.max(1, Math.round(m.n * (0.8 + lvOf(g, at) * 0.14))) }));
export function brand(g: Game, w: Weapon, i: number, price: number): 'ok' | 'gold' | 'ware' { const ware = TOWN[g.at]!.ware; const cost = brandCost(g, price); if ((g.goods[ware] ?? 0) < BRAND_WARES) return 'ware'; if (g.gold < cost) return 'gold'; const mod = brandMods(g)[i]; if (!mod || !MODS.some((m) => m.id === mod.id)) return 'ware'; g.gold -= cost; dropWare(g, ware, BRAND_WARES); w.brand = { at: g.at, mod }; return 'ok'; }

/* ───── 冒険地 ───── */
/** 街のまわりにずっとある場所。何度でも行けて、果たすたびに次の段がひらく */
export interface Site { id: string; at: string; name: string; desc: string; kind: 'boss' | 'reach' | 'gather'; what: string; twist?: Twist; size: number; /** その場所だけの主 */ lead?: string }
const s = (at: string, i: number, name: string, kind: Site['kind'], what: string, size: number, twist: Twist | undefined, desc: string, lead?: string): Site => ({ id: `${at}:${i}`, at, name, kind, what, size, desc, ...(twist ? { twist } : {}), ...(lead ? { lead } : {}) });
export const SITES: Site[] = [
  s('fort', 0, '狼の丘', 'boss', '丘をしめる群れの長をたおす', 5, 'beasts', '羊飼いが夜に近づかない丘。足あとは多い', 'wolf'), s('fort', 1, '崩れた見張り塔', 'reach', '塔の奥の、のろし台に着く', 6, undefined, '砦ができる前からある塔。上の階は空だけが残る'), s('fort', 2, 'いばらの牧場', 'gather', '迷い羊の鈴を集める', 6, 'wood', '人がいなくなって、いばらが主になった'),
  s('ferry', 0, '沈んだ桟橋', 'gather', '水びたしの荷を集める', 5, 'flood', '潮が引いた夜だけ、歩いて渡れる'), s('ferry', 1, '霧の入り江', 'boss', '入り江の大ガニをたおす', 6, 'fog', '霧の中で、はさみの鳴る音がする', 'crab'), s('ferry', 2, '古い灯台', 'reach', '灯台の足もとまで行く', 7, 'dark', '灯が消えて三年。船はみな、大回りをする'),
  s('forest', 0, '蛍の谷', 'gather', '夜光の実を集める', 6, 'wood', '暗いほど、実はよく光る'), s('forest', 1, '獣道の奥', 'boss', '年をへた樹の怪をたおす', 7, 'beasts', '道は、けものが通るたびに変わる', 'treant'), s('forest', 2, '石の輪', 'reach', '森の奥の石の輪に着く', 8, 'wood', '輪の中だけ、雨が降らない'),
  s('port', 0, '夜市の裏通り', 'gather', '盗まれた帳面を集める', 6, 'market', '表で売れない物は、みな裏で売れる'), s('port', 1, '倉庫街', 'boss', '倉庫を仕切る親分をたおす', 7, 'trap', '荷より罠のほうが多い', 'thug'), s('port', 2, '幽霊船', 'reach', '船底の部屋に着く', 8, 'flood', '満月の夜にだけ、港へ入ってくる'),
  s('mine', 0, '第三坑道', 'gather', '黒い鉱石を集める', 6, 'storm', '巻き上げ機は、いまも雷を待っている'), s('mine', 1, '骨の広間', 'boss', '骨の番人をたおす', 7, 'dark', '天井まで、すべて1頭ぶんの骨', 'bones'), s('mine', 2, '底なしの縦穴', 'reach', 'いちばん下の足場に着く', 8, 'trap', '落とした石の音が、まだ返ってこない'),
  s('gate', 0, '乾いた谷', 'reach', '谷の向こうの井戸に着く', 6, 'fire', '昼は岩が焼け、夜は風が切れる'), s('gate', 1, '審問の跡地', 'boss', '残った狂信者の頭をたおす', 7, undefined, '裁く者だけが、まだ席に着いている', 'zealot'), s('gate', 2, '崖の古道', 'gather', '落ちた積み荷を集める', 8, 'warp', '同じ曲がり角を、三度曲がる'),
  s('cathedral', 0, '地下聖堂', 'gather', '割れた聖杯のかけらを集める', 7, 'dark', '祈りの声だけが、先に着く'), s('cathedral', 1, '燃える回廊', 'reach', '回廊のつきあたりに着く', 8, 'fire', '炎は、石のほうを薪にしている'), s('cathedral', 2, '守り手の間', 'boss', '眠らない石像をたおす', 8, undefined, '動くはずのない足あとが、床にある', 'golem'),
  s('castle', 0, '氷の中庭', 'reach', '中庭の奥の門に着く', 7, 'ice', '噴水が、吹き上がったまま凍っている'), s('castle', 1, '棺の回廊', 'boss', '棺を運ぶ者をたおす', 8, 'swarm', 'ふたの数と、足音の数が合わない', 'coffinguard'), s('castle', 2, '鏡の広間', 'gather', '割れた鏡を集める', 9, 'warp', '鏡の中の隊だけ、1人多い'),
];
export const SITE: Record<string, Site> = Object.fromEntries(SITES.map((x) => [x.id, x])); export const SITE_TOP = 9;
export const sitesOf = (at: string) => SITES.filter((x) => x.at === at);
/** 次に挑める段。1からはじまり、果たすと1つ上がる */
export const siteLv = (g: Game, id: string) => clamp((g.sites[id]?.lv ?? 0) + 1, 1, SITE_TOP);
/** 冒険地の1回ぶん。段が上がるほど広く、敵が強く、お礼も多い。盤は行くたびに変わる */
export function siteTale(id: string, lv: number): Tale {
  const x = SITE[id]!; const q = TOWN[x.at]!; const p = PLACES[x.at]!; const rank = clamp(q.level + Math.floor((lv - 1) * 0.75), 1, 6); const size = Math.min(11, x.size + Math.floor((lv - 1) / 3)); const lead = x.lead ?? pick(p.foes); const mate = pick(p.foes.filter((f) => f !== lead && FOES[f])); const k = x.kind === 'gather' ? 1.25 : x.kind === 'reach' ? 1.02 : 1.12;
  const need = lv >= 5 ? 3 : 2; return { id: `site:${id}`, site: id, lv, title: `${x.name}　${lv}段`, place: x.at, rank, size, turns: Math.round((size * 6.6 + 12) * k), brief: x.desc, open: [], close: [], events: shuffle(HAPPENINGS).slice(0, 1), goal: { kind: x.kind, text: x.what, ...(x.kind === 'gather' ? { need } : {}), ...(x.kind === 'boss' ? { foes: lv >= 6 ? [lead, mate, mate, lead] : lv >= 3 ? [lead, mate, lead] : [lead, mate] } : {}) }, main: false, gold: Math.round((50 + rank * 30 + lv * 14) * (x.kind === 'gather' ? 1.1 : 1)), power: 1 + (lv - 1) * 0.13, ...(x.twist ? { twist: x.twist } : {}), ...(lv >= 7 ? { fierce: true } : {}) };
}
/** 冒険地を果たした。はじめての段なら、特産品が多くもらえる */
export function clearSite(g: Game, tale: Tale, stars: number, seen: number): { ware: string; n: number; fresh: boolean; up: number | null } {
  const id = tale.site!; const x = SITE[id]!; const was = g.sites[id]; const fresh = tale.lv! > (was?.lv ?? 0); g.sites[id] = { lv: Math.max(was?.lv ?? 0, tale.lv!), n: (was?.n ?? 0) + 1, stars: Math.max(was?.stars ?? 0, stars), seen: Math.max(was?.seen ?? 0, seen) }; const n = (fresh ? 2 : 1) + Number(stars >= 3); const ware = TOWN[x.at]!.ware; giveWare(g, ware, n); return { ware, n, fresh, up: trust(g, x.at, 5 + tale.lv! + (fresh ? 4 : 0)) };
}

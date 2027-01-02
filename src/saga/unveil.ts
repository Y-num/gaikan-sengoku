/** 仕組みの解放。まだ出会っていないものは、名前も説明も出さない。
 *  新しい仕組みを足すときは、ここに1行書いて、画面とあそびかたで known を見る。
 *  scene のあるものは街で出来事として、quiet のものは条件がそろった時に、ひとりでに開く。
 *  どれも、自由に書いて先に思いついたら、その場で開く（reveal） */
import type { Game } from './types';
import { loreOf } from './dark';
import { dull, needOf } from './gear';
import { TOWERS } from './spire';
import { topSeat } from './tower';
import { TOWN, TRUST_AT } from './wares';

export type Veil = 'moves' | 'props' | 'ult' | 'forms' | 'sway' | 'snipe' | 'toss' | 'part'
  | 'board' | 'forge' | 'book' | 'maker' | 'wares' | 'path' | 'mage' | 'deep' | 'melt' | 'homes' | 'rune' | 'invest' | 'bond' | 'brand' | 'vice' | 'house' | 'gem' | 'order'
  | 'brew' | 'school' | 'mix';
interface Rule { id: Veil; name: string; when: (g: Game) => boolean; /** もう使ったことがある */ used?: (g: Game) => boolean; /** 出来事を待たずに開く */ quiet?: true }

const went = (g: Game) => g.record.tales; const won = (g: Game) => g.record.wins; const made = (g: Game) => Object.keys(g.lab.made); const gears = (g: Game) => [...g.weapons, ...g.wears]; const ties = (g: Game) => Object.keys(g.life?.ties ?? {});
/** 足を運んだ街。前の版のセーブでは、残っている跡から数える */
const townsIn = (o: Record<string, unknown>) => Object.keys(o).map((k) => k.split(':')[0]!);
export const visited = (g: Game): string[] => [...new Set([g.at, ...Object.keys(g.told).filter((k) => k.startsWith('at:')).map((k) => k.slice(3)), ...Object.keys(g.inn), ...Object.keys(g.towns), ...townsIn(g.folk), ...townsIn(g.spoke), ...townsIn(g.market), ...Object.keys(g.sites).filter((k) => g.sites[k]!.lv > 0).map((k) => k.split(':')[0]!)])].filter((t) => !!TOWN[t]);
const roamed = (g: Game, n: number) => visited(g).length >= n;
/** 錬金と魔法の研究をした数 */
const studied = (g: Game) => made(g).length + (g.dark?.n.brew ?? 0);

/** 上にあるものほど、先に出会う */
export const VEILS: Rule[] = [
  { id: 'moves', name: '行動', quiet: true, when: (g) => won(g) >= 1 }, { id: 'props', name: '地形', quiet: true, when: (g) => won(g) >= 2 }, { id: 'ult', name: '切り札', quiet: true, when: (g) => won(g) >= 3 }, { id: 'forms', name: '陣形', quiet: true, when: (g) => won(g) >= 5 },
  { id: 'sway', name: '仲間に誘う', quiet: true, when: (g) => went(g) >= 1 }, { id: 'snipe', name: '狙い撃ち', quiet: true, when: (g) => went(g) >= 1 }, { id: 'toss', name: '石投げ', quiet: true, when: (g) => went(g) >= 2 }, { id: 'part', name: '隊を分ける', quiet: true, when: (g) => went(g) >= 2 },
  { id: 'board', name: '掲示板', when: (g) => went(g) >= 1, used: (g) => g.served > 0 || g.quests.length > 0 },
  { id: 'forge', name: '素材で鍛える', when: (g) => went(g) >= 2 || g.weapons.some((w) => w.shop && !dull(w) && (w.used ?? 0) >= needOf(w)), used: (g) => gears(g).some((w) => w.shop && !!w.steps?.length) },
  { id: 'book', name: 'スキルブック', when: (g) => went(g) >= 2, used: (g) => g.books.length > 0 },
  { id: 'maker', name: '仲間をつくる', when: (g) => went(g) >= 3, used: (g) => g.made.some((m) => !m.foe) },
  { id: 'wares', name: '特産品', when: (g) => went(g) >= 1 && roamed(g, 2), used: (g) => Object.keys(g.market).length > 0 },
  { id: 'path', name: '仲間の物語', when: (g) => went(g) >= 4, used: (g) => Object.values(g.members).some((m) => m.path.ch > 0 || m.path.on > 0) },
  { id: 'mage', name: '魔術師塔の術士', when: (g) => went(g) >= 3 && roamed(g, 2), used: (g) => topSeat(g) > 0 || Object.keys(g.letters).length > 0 || TOWERS.some((t) => visited(g).includes(t.at)) },
  { id: 'deep', name: '百層の迷宮', when: (g) => went(g) >= 5, used: (g) => g.deep > 0 || !!g.run },
  { id: 'melt', name: '品をとかす', when: (g) => went(g) >= 3 && known(g, 'forge') && gears(g).some((w) => !w.shop) },
  { id: 'homes', name: '街の家々', when: (g) => went(g) >= 5 && roamed(g, 2), used: (g) => ties(g).some((k) => k.includes('.')) || Object.keys(g.life?.homes ?? {}).length > 0 },
  { id: 'rune', name: '魔法の付与', when: (g) => known(g, 'forge') && made(g).length > 0, used: (g) => gears(g).some((w) => w.shop && !!w.runes?.length) },
  { id: 'invest', name: '街への出資', when: (g) => known(g, 'wares') && went(g) >= 5 && (g.served >= 2 || roamed(g, 3)), used: (g) => Object.values(g.towns).some((n) => n >= TRUST_AT[1]!) },
  { id: 'bond', name: '仲間との仲', when: (g) => went(g) >= 7, used: (g) => ties(g).some((k) => !k.includes('.')) },
  { id: 'brand', name: '街の刻印', when: (g) => known(g, 'forge') && known(g, 'wares') && went(g) >= 7 && roamed(g, 3), used: (g) => gears(g).some((w) => !!w.brand) },
  { id: 'vice', name: '裏の稼業', when: (g) => known(g, 'homes') && went(g) >= 9 && roamed(g, 3), used: (g) => Object.keys(g.life?.heat ?? {}).length > 0 },
  { id: 'order', name: '注文打ち', when: (g) => known(g, 'forge') && went(g) >= 12 && g.gold >= 3000, used: (g) => (g.orders ?? 0) > 0 },
  { id: 'house', name: '自分の家', quiet: true, when: (g) => known(g, 'homes') && went(g) >= 8, used: (g) => Object.keys(g.life?.homes ?? {}).length > 0 },
  { id: 'brew', name: '錬金術', quiet: true, when: (g) => studied(g) >= 1 }, { id: 'mix', name: '混ぜる力', quiet: true, when: (g) => made(g).length >= 2 }, { id: 'school', name: '盤の魔法', quiet: true, when: (g) => studied(g) >= 3 || Object.keys(g.lab.school).length > 0 },
  /* 禁じられた本。塔で位を上げ、釜に慣れ、いくつもの街を見てきた者の前にだけ現れる */
  { id: 'gem', name: '題名のない本', when: (g) => topSeat(g) >= 2 && studied(g) >= 4 && went(g) >= 10 && roamed(g, 5), used: (g) => loreOf(g) > 0 },
];
export const VEIL = Object.fromEntries(VEILS.map((x) => [x.id, x])) as Record<Veil, Rule>;
/** もう出会っているか。見せる・見せないは、すべてここで決まる */
export function known(g: Game, id: Veil): boolean { const x = VEIL[id]; return !!g.told[`v:${id}`] || !!x.used?.(g) || (!!x.quiet && x.when(g)); }
export const knownAll = (g: Game): Veil[] => VEILS.filter((x) => known(g, x.id)).map((x) => x.id);
/** 出会ったことにする。はじめてなら true */
export function reveal(g: Game, id: Veil): boolean { if (known(g, id)) { g.told[`v:${id}`] = true; return false; } g.told[`v:${id}`] = true; return true; }
/** 街に着いたとき、つぎに出会うもの。1つの街で1日に1つだけ */
export function nextVeil(g: Game): Veil | null {
  g.told[`at:${g.at}`] = true; const key = `${g.day}:${g.at}`; if (g.greet === key) return null; const x = VEILS.find((v) => !v.quiet && !known(g, v.id) && v.when(g)); if (!x) return null; g.greet = key; return x.id;
}
/** 旅と戦いの中で開くもの */
const ROAD: Veil[] = ['moves', 'props', 'ult', 'forms', 'sway', 'snipe', 'toss', 'part'];
/** 迷宮の隊へ渡す、出会いの印。迷宮から帰るときは、旅と戦いのぶんだけを持ち帰る */
export const marks = (g: Game): Record<string, boolean> => Object.fromEntries((g.run ? ROAD.filter((id) => known(g, id)) : knownAll(g)).map((id) => [`v:${id}`, true]));
/** before には無かった、旅と戦いの新しい手の名前 */
export const learned = (g: Game, before: Veil[]): string[] => ROAD.filter((id) => known(g, id) && !before.includes(id)).map((id) => VEIL[id].name);
/** 解放が無かったころのセーブ。歩みに見合うところまで、だまって開いておく */
export function catchUp(g: Game) {
  g.greet = ''; if (!g.record.tales && !g.run) return; if (g.run) for (const id of ROAD) g.told[`v:${id}`] = true;
  for (let i = 0; i < 3; i++) for (const x of VEILS) if (x.when(g)) g.told[`v:${x.id}`] = true;
}

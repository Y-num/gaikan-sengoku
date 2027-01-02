/** 錬金術。塔ごとにつくれる物がちがう。素材と魔素から道具を作り、黒の塔では品どうしをかけ合わせる */
import type { Elem, Game, Grade, ItemId, Kind, Member, Weapon } from './types';
import { ELEM, ELEMS, KINDS } from './kinds';
import { ITEMS } from './goods';
import { skillOf, spare, spareWear, weaponName } from './grow';
import { craft, own, RAR_MAX } from './gear';
import { addMote } from './lab';
import { check, type Check } from './trip';
import { barred, fellow, merit, towerAt } from './tower';
import { TOWER, type TowerId } from './spire';
import { darkOf } from './dark';

export interface Brew { id: string; name: string; /** つくれる塔 */ at: TowerId; el: Elem; seat: number; need: number; items: Partial<Record<ItemId, number>>; motes: Partial<Record<Elem, number>>; out: { item: ItemId; n: number } | { gold: number }; re: RegExp }
export const BREWS: Brew[] = [
  { id: 'salve', name: 'ポーション', at: 'blue', el: 'water', seat: 1, need: 0, items: { food: 1 }, motes: { water: 2 }, out: { item: 'salve', n: 2 }, re: /ポーション|傷薬|回復薬|薬/ },
  { id: 'whet', name: '砥石', at: 'black', el: 'earth', seat: 1, need: 1, items: { iron: 1 }, motes: { earth: 2 }, out: { item: 'whet', n: 1 }, re: /砥石|といし/ },
  { id: 'smoke', name: 'けむり玉', at: 'red', el: 'fire', seat: 1, need: 1, items: { cloth: 1 }, motes: { fire: 2 }, out: { item: 'smoke', n: 1 }, re: /けむり|煙|爆弾/ },
  { id: 'elixir', name: 'エリクサー', at: 'blue', el: 'water', seat: 2, need: 2, items: { salve: 2 }, motes: { water: 3, wood: 3 }, out: { item: 'elixir', n: 1 }, re: /エリクサー|霊薬|万能薬|不老|命の水/ },
  { id: 'gold', name: '黄金', at: 'black', el: 'metal', seat: 2, need: 2, items: { iron: 3 }, motes: { metal: 4 }, out: { gold: 180 }, re: /黄金|金を|金に|お金|金貨/ },
  { id: 'orb', name: '拡張の宝珠', at: 'black', el: 'earth', seat: 3, need: 4, items: { elixir: 1 }, motes: { fire: 4, earth: 4, metal: 4, water: 4, wood: 4 }, out: { item: 'orb', n: 1 }, re: /宝珠|オーブ|賢者の石/ },
];
export const BREW: Record<string, Brew> = Object.fromEntries(BREWS.map((b) => [b.id, b]));
/** 品の錬成ができる塔 */
export const FUSE_AT: TowerId = 'black';
/** その塔でつくれる物 */
export const brewsAt = (id: TowerId) => BREWS.filter((b) => b.at === id);
/** ほかの塔の仕事なら、その塔の名 */
const away = (g: Game, id: TowerId) => { const t = towerAt(g); return t && t.id !== id ? `${TOWER[id].name}でできる` : null; };
/** 錬金するのは、塔の仲間で、その属性の魔法か工作にいちばん長けた仲間 */
export function alchemist(g: Game, el: Elem, seat = 1): { m: Member; k: Kind; n: number } { const x = fellow(g, [el, 'build'], seat); if (x) return x; const m = Object.values(g.members)[0]!; return { m, k: el, n: skillOf(m, el) }; }
const shortMote = (g: Game, motes: Brew['motes']) => { const no = ELEMS.filter((e) => (motes[e] ?? 0) > g.lab.motes[e]); return no.length ? `${no.map((e) => ELEM[e].name).join('と')}の魔素が足りない` : null; };
export function brewLack(g: Game, b: Brew): string | null {
  const no = away(g, b.at) ?? barred(g, b.seat); if (no) return no; if (alchemist(g, b.el, b.seat).n < b.need) return `${KINDS[b.el].name}か工作 ${b.need} がいる`; const i = (Object.keys(b.items) as ItemId[]).filter((k) => g.bag[k] < b.items[k]!); return i.length ? `${i.map((k) => ITEMS[k].name).join('と')}が足りない` : shortMote(g, b.motes);
}
export const brewCheck = (g: Game, b: Brew): Check => { const a = alchemist(g, b.el, b.seat); return check(g, a.k, Math.max(0, b.need + 1 - (g.lab.tries[`a:${b.id}`] ?? 0)), `${b.name}の錬金`, a.m.id); };
export interface Made { ok: boolean; boom: boolean; text: string; up: string | null; got?: Weapon }
const won = (x: Grade) => x === 'great' || x === 'good';
/** しくじると魔素だけが消える。大しくじりなら素材も消える。手がかりは残る */
export function brew(g: Game, b: Brew, grade: Grade): Made {
  const no = brewLack(g, b); if (no) return { ok: false, boom: false, text: no, up: null }; const key = `a:${b.id}`; const who = alchemist(g, b.el, b.seat).m; for (const e of ELEMS) if (b.motes[e]) addMote(g, e, -b.motes[e]!); if (grade !== 'miss') for (const k of Object.keys(b.items) as ItemId[]) g.bag[k] -= b.items[k]!;
  if (!won(grade)) { g.lab.tries[key] = Math.min(4, (g.lab.tries[key] ?? 0) + (grade === 'bomb' ? 2 : 1)); return { ok: false, boom: grade === 'bomb', text: grade === 'bomb' ? '釜が天井まで飛んだ。素材も魔素も残らなかった。' : '釜の中身は、にごった水になった。素材は取り出せた。', up: merit(who, 1) }; }
  darkOf(g).n.brew += 1; delete g.lab.tries[key]; const great = grade === 'great'; let text: string; if ('gold' in b.out) { const n = Math.round(b.out.gold * (great ? 1.5 : 1)); g.gold += n; text = `釜の底に黄金が光っている。お金+${n}`; } else { const n = b.out.n + (great ? 1 : 0); g.bag[b.out.item] += n; text = `${b.name}が${n}つできた。`; } return { ok: true, boom: false, text, up: merit(who, great ? 3 : 2) };
}

/* ───── 魔素の変成。3つが、その塔であつかう魔素2つになる ───── */
export const TURN = [3, 2] as const;
export function transmute(g: Game, from: Elem, to: Elem): boolean { if (barred(g, 1, to) || from === to || g.lab.motes[from] < TURN[0]) return false; addMote(g, from, -TURN[0]); addMote(g, to, TURN[1]); return true; }

/* ───── 錬成。同じ希少度の予備2つが、1つ上の品になる ───── */
export const idle = (g: Game): Weapon[] => [...spare(g), ...spareWear(g)];
export const fuseCost = (w: Weapon) => ({ gold: 60 * (w.rar + 1), motes: Object.fromEntries(ELEMS.map((e) => [e, 1 + w.rar])) as Record<Elem, number>, seat: w.rar + 1 >= RAR_MAX ? 3 : 2 });
export function fuseLack(g: Game, a: Weapon, b: Weapon): string | null { const c = fuseCost(a); const pool = idle(g); if (a.id === b.id || !pool.some((w) => w.id === a.id) || !pool.some((w) => w.id === b.id)) return '予備の品が2ついる'; if (a.rar >= RAR_MAX) return 'これより上の品はない'; if (a.rar !== b.rar) return '同じ希少度の品がいる'; return away(g, FUSE_AT) ?? barred(g, c.seat) ?? shortMote(g, c.motes) ?? (g.gold < c.gold ? 'お金が足りない' : null); }
export const fuseCheck = (g: Game, a: Weapon): Check => { const x = alchemist(g, 'metal', fuseCost(a).seat); return check(g, x.k, Math.max(0, a.rar + 2 - (g.lab.tries['a:fuse'] ?? 0)), '品の錬成', x.m.id); };
/** 形は1つ目の品から。効果は新しく決まり、付いていた魔法は残る。できた品は、もう鍛えられない */
export function fuse(g: Game, a: Weapon, b: Weapon, grade: Grade, hard: number): Made {
  const no = fuseLack(g, a, b); if (no) return { ok: false, boom: false, text: no, up: null }; const c = fuseCost(a); const who = alchemist(g, 'metal', c.seat).m; g.gold -= c.gold; for (const e of ELEMS) addMote(g, e, -c.motes[e]); const drop = (w: Weapon) => { g.weapons = g.weapons.filter((x) => x.id !== w.id); g.wears = g.wears.filter((x) => x.id !== w.id); };
  if (!won(grade)) { g.lab.tries['a:fuse'] = Math.min(4, (g.lab.tries['a:fuse'] ?? 0) + 1); if (grade === 'bomb') drop(b); return { ok: false, boom: grade === 'bomb', text: grade === 'bomb' ? `${weaponName(b)}が砕け散った。${weaponName(a)}は無事だ。` : '2つの品は、はじき合って離れた。どちらも無事だ。', up: merit(who, 1) }; }
  darkOf(g).n.brew += 1; delete g.lab.tries['a:fuse']; const x = craft(a.def, hard + (grade === 'great' ? 4 : 0), { rar: a.rar + 1 }); drop(a); drop(b); const runes = a.runes?.length ? a.runes : b.runes?.length ? b.runes : x.runes; const got = own(g, { ...x, ...(runes ? { runes } : {}) }); return { ok: true, boom: false, got, text: `2つの品がとけ合い、「${weaponName(got)}」になった。`, up: merit(who, grade === 'great' ? 4 : 3) };
}

/** 自由に書いた頼みを読む。魔法の話なら null */
export function readBrew(s: string): { t: 'brew'; b: Brew } | { t: 'fuse' } | { t: 'turn' } | { t: 'gem' } | null {
  if (/魔法|呪文|術式/.test(s)) return null; if (/魔素.*(変|かえ|替)|変成/.test(s)) return { t: 'turn' }; if (/錬成|合成|かけ合わせ|かけあわせ|融合|武器.*(まとめ|混ぜ)|品.*(まとめ|混ぜ)/.test(s)) return { t: 'fuse' }; const b = [...BREWS].reverse().find((x) => x.re.test(s)); return b ? { t: 'brew', b } : /結晶|晶化|外道|禁書|テラリウム/.test(s) ? { t: 'gem' } : null;
}

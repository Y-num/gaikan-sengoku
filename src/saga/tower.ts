/** 魔術師塔の位と入門。塔に所属した仲間だけが、その塔で研究と錬金をできる。1人が入れる塔は1つ */
import type { Elem, Game, Kind, Member } from './types';
import { ELEM, ELEMS } from './kinds';
import { skillOf } from './grow';
import { nameOf } from './people';
import { hear, knows, regionOpen, REGION } from './sites';
import { TOWER, TOWERS, towerOf, type Tower, type TowerId } from './spire';
import { TOWN } from './wares';

export const SEAT = ['入門前', '見習い', '術士', '導師']; export const SEAT_TOP = 3;
/** その位になるのに要る功績 */
export const SEAT_AT = [0, 0, 8, 24];
/** 位ごとに、できること。school は、盤の魔法の研究を知っているか */
export const seatText = (i: number, school: boolean) => [`${i}段の魔法`, ...(school ? [`盤の魔法${i + 1}段まで`] : [])].join('、') + ['', '', '。仲間を塔に紹介できる', '。仲間をその場で入門させる'][i]!;
export const seatOf = (m: Member) => m.tower?.rank ?? 0;
/** いまいる街に立つ塔 */
export const towerAt = (g: Pick<Game, 'at'>): Tower | null => TOWERS.find((x) => x.at === g.at) ?? null;
/** いまいる塔で、その魔素をあつかえるか */
export const handles = (g: Pick<Game, 'at'>, el: Elem) => !!towerAt(g)?.els.includes(el);
/** その塔に所属する仲間。隊で休んでいる者も、街では研究できる */
export const fellows = (g: Game, id: TowerId | undefined = towerAt(g)?.id): Member[] => Object.values(g.members).filter((m) => seatOf(m) > 0 && m.tower!.id === id);
const top = (ms: Member[]) => Math.max(0, ...ms.map(seatOf));
/** 隊でいちばん上の位 / いまいる塔での、いちばん上の位 */
export const topSeat = (g: Game) => top(Object.values(g.members)); export const seatHere = (g: Game) => top(fellows(g));
/** その研究を受けもつ仲間。位が届く者のうち、いちばん詳しい者 */
export function fellow(g: Game, ks: Kind[], need: number): { m: Member; k: Kind; n: number } | null { const all = fellows(g); const able = all.filter((m) => seatOf(m) >= need); return (able.length ? able : all).flatMap((m) => ks.map((k) => ({ m, k, n: skillOf(m, k) }))).reduce<{ m: Member; k: Kind; n: number } | null>((a, b) => (!a || b.n > a.n ? b : a), null); }
/** できないときの理由。el はその塔であつかう魔素、mix は混ぜる魔素。よその塔の魔素を混ぜるには、その塔の仲間がいる */
export function barred(g: Game, need: number, el?: Elem, mix?: Elem | 'none'): string | null {
  const t = towerAt(g); if (!t) return '魔術師塔でしかできない'; if (el && !t.els.includes(el)) return `${ELEM[el].name}の魔素は${towerOf(el).name}であつかう`; const n = seatHere(g); if (!n) return `${t.name}の仲間がいない`; if (n < need) return `${SEAT[Math.min(SEAT_TOP, need)]}の仲間がいればできる`;
  if (mix && mix !== 'none' && !t.els.includes(mix) && !fellows(g, towerOf(mix).id).length) return `${ELEM[mix].name}を混ぜるには、${towerOf(mix).name}の仲間がいる`; return null;
}
/** 魔法を lv 段から上げるのに要る位 / 盤の魔法 */
export const spellSeat = (lv: number) => Math.min(SEAT_TOP, lv + 1); export const schoolSeat = (lv: number) => Math.max(1, Math.min(SEAT_TOP, lv));

/* ───── 入門。塔の中で、仲間ひとりずつ ───── */
/** 寄付金 */
export const DUES = 300;
/** だれの口ききで入るか。導師がいればその場で、術士がいれば紹介で、いなければ街の術士の紹介状で */
export interface Pass { by: 'master' | 'mate' | 'letter'; who?: string; gold: number }
export function passOf(g: Game): Pass | null { const t = towerAt(g); if (!t) return null; const a = fellows(g).reduce<Member | null>((x, m) => (!x || seatOf(m) > seatOf(x) ? m : x), null); const n = a ? seatOf(a) : 0; return n >= 3 ? { by: 'master', who: a!.id, gold: 0 } : n === 2 ? { by: 'mate', who: a!.id, gold: DUES } : (g.letters[t.id] ?? 0) > 0 ? { by: 'letter', gold: DUES } : null; }
/** 入門できないときの理由 */
export function enterLack(g: Game, who: string): string | null { const t = towerAt(g); const m = g.members[who]; if (!t || !m) return '入門は塔でしかできない'; if (m.tower) return m.tower.id === t.id ? 'もう入門している' : `${TOWER[m.tower.id].name}に所属している`; const p = passOf(g); return !p ? '術士の紹介がいる' : g.gold < p.gold ? 'お金が足りない' : null; }
export function enter(g: Game, who: string): { ok: boolean; text: string } {
  const no = enterLack(g, who); if (no) return { ok: false, text: no }; const t = towerAt(g)!; const p = passOf(g)!; const nm = nameOf(who); g.gold -= p.gold; if (p.by === 'letter') { g.letters[t.id]! -= 1; if (!g.letters[t.id]) delete g.letters[t.id]; } g.members[who]!.tower = { id: t.id, rank: 1, pts: 0 };
  return { ok: true, text: p.by === 'master' ? `導師${nameOf(p.who!)}がうなずくと、扉はひとりでに開いた。${nm}は${t.name}の見習いになった。` : p.by === 'mate' ? `${nameOf(p.who!)}の紹介と寄付金を受け取り、${t.master}は帳面をひらいた。${nm}は${t.name}の見習いになった。` : `${t.master}は紹介状を2度読み、寄付金を数えずに箱へ入れた。${nm}は${t.name}の見習いになった。` };
}
/** 塔への道を知る。はじめての土地がひらけたら、その名を返す */
export function leadTo(g: Game, id: TowerId): { land?: string } { const at = TOWER[id].at; const land = TOWN[at]!.land; const fresh = !regionOpen(g, land); hear(g, at); return fresh ? { land: REGION[land]!.name } : {}; }
export const knowsTower = (g: Game, id: TowerId) => knows(g, TOWER[id].at);

/* ───── 位 ───── */
export const seatNeed = (m: Member) => { const r = seatOf(m); return r && r < SEAT_TOP ? SEAT_AT[r + 1]! : null; };
/** 研究や錬金の功績をつむ。位が上がったら知らせる文を返す */
export function merit(m: Member, n: number): string | null { if (!m.tower) return null; m.tower.pts = Math.min(999, m.tower.pts + n); const need = seatNeed(m); if (need === null || m.tower.pts < need) return null; m.tower.rank += 1; return `${nameOf(m.id)}が${TOWER[m.tower.id].name}の${SEAT[m.tower.rank]}になった`; }
/** 所属の書かれていない者の塔。いちばん詳しい属性で決める */
export const bestTower = (m: Member): TowerId => towerOf(ELEMS.reduce((a, b) => (skillOf(m, b) > skillOf(m, a) ? b : a))).id;
/** 前の版のセーブで、もう研究していた隊の位 */
export const oldSeat = (made: Record<string, number>, school: Partial<Record<Elem, number>>) => { const a = Math.max(0, ...Object.values(made)); const b = Math.max(0, ...Object.values(school)); return a || b ? Math.min(SEAT_TOP, Math.max(a, b - 1, 1)) : 0; };

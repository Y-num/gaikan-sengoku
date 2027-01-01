/** 街の術士とのつきあい。話し、語り合い、贈り物をして仲良くなると、塔への紹介状を書いてくれる */
import type { Game, Grade, Member } from './types';
import { ELEM } from './kinds';
import { skillOf } from './grow';
import { addMote } from './lab';
import { regionOpen, hear, knows } from './sites';
import { MAGES, mageKey, towerOf, type Mage, type Tower } from './spire';
import { leadTo } from './tower';
import { talkOf } from './tavern';
import { dropWare } from './towns';
import { check, type Check } from './trip';
import { TOWN, WARE } from './wares';

/** 紹介状を書いてもらえるなじみの深さ / 持てる紹介状の数 */
export const BOND = 5; export const LETTER_MAX = 9; export const GIFT_MOTES = 2;
export const mageOf = (g: Pick<Game, 'at'>): Mage => MAGES[g.at]!; export const towerOfMage = (x: Mage): Tower => towerOf(x.el);
export type Did = 'talk' | 'lore' | 'gift' | 'pen';
/** 話す・語り合う・贈る・書いてもらうは、それぞれ1日に1度 */
export const didToday = (g: Game, d: Did) => g.spoke[`${mageKey(g.at)}:${d}`] === g.day; const did = (g: Game, d: Did) => { g.spoke[`${mageKey(g.at)}:${d}`] = g.day; };
export const bondOf = (g: Game, at = g.at) => Math.min(BOND, g.folk[mageKey(at)] ?? 0); const warm = (g: Game, n: number) => { g.folk[mageKey(g.at)] = Math.min(BOND, bondOf(g) + n); };
export interface Word { lines: string[]; ok: boolean; /** 地図に書きこまれた街 */ got?: string; /** 新しくひらけた土地 */ land?: string; letter?: Tower }

export function chat(g: Game): Word { const x = mageOf(g); if (didToday(g, 'talk')) return { ok: false, lines: ['「きょうの話は、もう済んだろう。また旅から帰ったら来ておくれ」'] }; did(g, 'talk'); warm(g, talkOf(g) >= 3 ? 2 : 1); return { ok: true, lines: [`「${x.hi}」`, `「${x.talk}」`] }; }
/** 魔法談義。その属性か知識にいちばん長けた者が話す。話のわかる相手だと、ぐっと親しくなる */
export const loreCheck = (g: Game): Check => { const x = mageOf(g); const a = Object.values(g.members).flatMap((m: Member) => [x.el, 'lore' as const].map((k) => ({ m, k, n: skillOf(m, k) }))).reduce((p, q) => (q.n > p.n ? q : p)); return check(g, a.k, 2, `${x.name}との魔法談義`, a.m.id); };
export function debate(g: Game, grade: Grade): Word {
  const x = mageOf(g); if (didToday(g, 'lore')) return { ok: false, lines: ['「続きは、また今度」'] }; did(g, 'lore'); const ok = grade === 'good' || grade === 'great'; if (ok) warm(g, grade === 'great' ? 3 : 2);
  return { ok, lines: grade === 'great' ? [`${ELEM[x.el].name}の話で、灯の油が尽きるまで語り合った。`, `「いや、まいった。あんた、${x.room}に住まないか」`] : ok ? [`${ELEM[x.el].name}の話で、茶が冷めた。`, '「話のわかる人が来るのは、ひさしぶりだ」'] : grade === 'bomb' ? ['実演のつもりが、机の上の物を全部たおした。', '「……片づけは、わたしがやるよ」'] : ['話は途中でかみ合わなくなった。', '「そこは、ちがうと思うがね」'] };
}
/** 贈り物。その人の魔素か、街でほしがっている特産品 */
export const giftWare = (g: Game) => TOWN[g.at]!.wants.find((id) => (g.goods[id] ?? 0) > 0);
export function present(g: Game, ware?: string): Word {
  const x = mageOf(g); if (didToday(g, 'gift')) return { ok: false, lines: ['「きょうはもう、もらったよ」'] }; if (ware) { if (!(g.goods[ware] ?? 0)) return { ok: false, lines: ['渡せる物がない。'] }; dropWare(g, ware, 1); warm(g, 2); } else { if (g.lab.motes[x.el] < GIFT_MOTES) return { ok: false, lines: [`${ELEM[x.el].name}の魔素が足りない。`] }; addMote(g, x.el, -GIFT_MOTES); warm(g, 1); }
  did(g, 'gift'); return { ok: true, lines: [ware ? `「${WARE[ware]!.name}か。これは、だいじに使わせてもらう」` : `「いい${ELEM[x.el].name}だ。ずいぶん元気な所で拾ったね」`] };
}
/** 紹介状を書いてもらえないときの理由 */
export const penLack = (g: Game): string | null => (bondOf(g) < BOND ? 'もっと親しくなってから' : didToday(g, 'pen') ? 'きょうは書いてもらった' : (g.letters[towerOfMage(mageOf(g)).id] ?? 0) >= LETTER_MAX ? 'もう持ちきれない' : null);
/** 紹介状は1通で1人ぶん。塔への道も教えてくれる */
export function pen(g: Game): Word { const x = mageOf(g); const t = towerOfMage(x); if (penLack(g)) return { ok: false, lines: [`「${t.name}への紹介状か。もう少し、あんたを知ってからだな」`] }; did(g, 'pen'); g.letters[t.id] = (g.letters[t.id] ?? 0) + 1; const was = knows(g, t.at); const { land } = leadTo(g, t.id); return { ok: true, letter: t, lines: [x.pen, `「${t.name}は、${t.way}」`], ...(was ? {} : { got: t.at }), ...(land ? { land } : {}) }; }
/** 塔のありかを聞く。もう行ける土地なら、その場で教えてくれる */
export function whereIs(g: Game): Word { const t = towerOfMage(mageOf(g)); const open = regionOpen(g, TOWN[t.at]!.land); const was = knows(g, t.at); if (open) hear(g, t.at); return { ok: true, lines: [`「${t.name}は、${t.way}」`, ...(open ? [] : ['「行き方は、紹介状に書きそえるよ」'])], ...(open && !was ? { got: t.at } : {}) }; }

/** 自由に書いた言葉を読む */
export function readMage(s: string): Did | 'where' | 'motes' | null {
  if (/紹介|推薦|入門|弟子|所属|一筆|書いて/.test(s)) return 'pen'; if (/魔素.*(売|買|分け|わけ|ほし|欲し|くれ)/.test(s)) return 'motes'; if (/贈|あげ|渡|わたす|土産|みやげ|プレゼント|差し入れ|どうぞ/.test(s)) return 'gift'; if (/塔.*(どこ|場所|行き|道|ありか|へ)|どこ.*塔|行き方/.test(s)) return 'where';
  if (/魔法|魔術|術式|研究|実験|理論|談義|議論|火|雷|水|風|土|教え/.test(s)) return 'lore'; return /話|元気|調子|こんにちは|こんばんは|やあ|はじめまして|どうも|あなた|君|仲良|なかよ|友|暮らし|名前|だれ|誰/.test(s) ? 'talk' : null;
}
/** 酒場の主人や街の人に、塔のことを聞いているか */
export const aboutTower = (s: string) => /魔術師塔|魔法の塔|(緋|蒼|黒)の塔|入門|術士|紹介状/.test(s);

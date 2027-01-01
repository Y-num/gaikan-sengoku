/** 魔術師塔の研究。魔素とお金を使い、自分だけの魔法をつくる。盤で使う魔法も、属性ごとに究められる */
import type { Elem, Game, Grade, Member } from './types';
import { ELEM, ELEMS } from './kinds';
import { skillOf } from './grow';
import { KNOW_MAX, knows, learn, needFor } from './learn';
import { nameOf } from './people';
import { check, type Check } from './trip';
import { clamp } from './rng';
import { barred, fellow, merit, seatOf, schoolSeat, spellSeat } from './tower';
import { FORM, LEVELS, RECIPE, keyOf, nameOfRecipe, type Recipe } from './weave';

/* ───── 街の研究所 ───── */
export interface Lab { name: string; host: string; hi: string; /** 得意な属性。魔素とお金が安く、うまくいきやすい */ el: Elem }
const L = (el: Elem, name: string, host: string, hi: string): Lab => ({ el, name, host, hi });
export const LABS: Record<string, Lab> = {
  fort: L('fire', '城壁裏の実験室', '元砲兵のバルド', '眉毛？　先週まではあったよ'), ferry: L('water', '霧の観測小屋', '水読みのセラ', '瓶の中の霧が、けさ返事をしたの'), forest: L('wood', 'うろの書庫', '葉のオルム', '風は本をめくるのが早すぎる'), port: L('metal', '夜市の魔具工房', '火花のジーナ', '触っていい物と、二度と触れない物があるよ'),
  mine: L('earth', '坑道の鉱石研究室', '石聞きのドルフ', '石は黙ってるんじゃない。話が長いだけだ'), gate: L('earth', '赤土の窯', '窯守りのイネス', '割れた数だけ、かしこくなったつもりさ'), cathedral: L('fire', '聖火の写本室', '修道士レオン', '祈りと実験は、どちらも朝が早い'), castle: L('metal', '鉄棺の塔', '夜更かしのヴェラ', '雷の晩だけ、客が来るの'),
  frost: L('water', '氷の下の研究所', '白衣のイーヴォ', '寒い？　これでも、暖めると爆発するんだ'), whale: L('wood', '鯨骨の風洞', '笛吹きのマルタ', '骨のすき間ごとに、ちがう風が鳴る'), oasis: L('water', '泉の天幕', '星見のカリム', '砂漠で水を調べる。ぜいたくだろう'), tomb: L('earth', '墓守りの文庫', '古文書のナディ', 'この本の著者は、となりの部屋で眠っています'),
  reef: L('metal', '海底の鐘', '潜水士のトト', 'しびれる魚に教わったんだ。体でね'), ember: L('fire', '火口の炉房', '煤だらけのハンナ', '噴火の予定？　実験の予定と同じ日だよ'), cloud: L('wood', '雲海の天文台', '老僧ユアン', '答えは風の中にある。なかなか捕まらぬがな'), dusk: L('fire', '黄昏の禁書庫', '名を消した司書', '返却期限は、300年前に過ぎております'),
};

/* ───── 魔素 ───── */
export const MOTE_MAX = 99; export const noMotes = (n = 0): Record<Elem, number> => ({ fire: n, earth: n, metal: n, water: n, wood: n });
export function addMote(g: Game, el: Elem, n: number) { g.lab.motes[el] = clamp(g.lab.motes[el] + n, 0, MOTE_MAX); }
export const motePrice = (g: Game, el: Elem) => (LABS[g.at]!.el === el ? 25 : 40);
export function buyMote(g: Game, el: Elem): boolean { const p = motePrice(g, el); if (g.gold < p || g.lab.motes[el] >= MOTE_MAX) return false; g.gold -= p; addMote(g, el, 1); return true; }
/** その場でいちばん強い力が、魔素になって残る */
export function gather(g: Game, elems: Record<Elem, number>, n: number): { el: Elem; n: number } { const top = Math.max(...ELEMS.map((e) => elems[e])); const o = ELEMS.filter((e) => elems[e] === top); const el = o[(g.record.wins + g.record.tales) % o.length]!; addMote(g, el, n); return { el, n }; }

/* ───── 魔法をつくる ───── */
/** 冴え1つごとに、つくった魔法の威力が6%上がる */
export const FINE_UP = 0.06; export const fineNow = (g: Game, key: string) => g.lab.fine[key] ?? 0; export const fineRate = (g: Game, art: string) => 1 + (art.startsWith('w:') ? FINE_UP * fineNow(g, art.slice(2, art.lastIndexOf(':'))) : 0);
export const madeLv = (g: Game, key: string) => g.lab.made[key] ?? 0;
/** その属性にいちばん詳しい仲間。街にいる者なら、隊にいなくてもよい */
export const scholar = (g: Game, el: Elem): Member => Object.values(g.members).reduce((a, b) => (skillOf(b, el) > skillOf(a, el) ? b : a));
export const skillNow = (g: Game, el: Elem) => skillOf(scholar(g, el), el);
export interface Cost { motes: Partial<Record<Elem, number>>; gold: number; need: number }
export const cheap = (g: Game, el: Elem, n: number) => Math.max(1, n - (LABS[g.at]!.el === el ? 1 : 0));
export function costOf(g: Game, r: Recipe): Cost {
  const lv = Math.min(LEVELS - 1, madeLv(g, keyOf(r))); const f = FORM[r.form]; const motes: Cost['motes'] = { [r.el]: cheap(g, r.el, 1 + f.need + lv * 2) }; if (r.mix !== 'none') motes[r.mix] = r.mix === r.el ? motes[r.el]! + 1 + lv : cheap(g, r.mix, 2 + lv);
  return { motes, gold: (30 + f.need * 20) * (lv + 1), need: Math.min(5, f.need + (r.mix === 'none' ? 0 : 1) + lv) };
}
/** できないときの理由 */
export function lack(g: Game, el: Elem, c: Cost, m: Member = scholar(g, el)): string | null { if (skillOf(m, el) < c.need) return `${ELEM[el].name}魔法 ${c.need} がいる`; const no = ELEMS.filter((e) => (c.motes[e] ?? 0) > g.lab.motes[e]); if (no.length) return `${no.map((e) => ELEM[e].name).join('と')}の魔素が足りない`; return g.gold < c.gold ? 'お金が足りない' : null; }
export const hard = (g: Game, el: Elem, need: number, tries: number) => Math.max(0, need + 1 - tries - (LABS[g.at]!.el === el ? 1 : 0));
/** その研究を受けもつ、入門ずみの仲間。いなければ、いちばん詳しい者 */
export const mate = (g: Game, el: Elem, seat: number): Member => fellow(g, [el], seat)?.m ?? scholar(g, el);
export const studyHard = (g: Game, r: Recipe) => hard(g, r.el, costOf(g, r).need, g.lab.tries[keyOf(r)] ?? 0); export const schoolHard = (g: Game, el: Elem) => hard(g, el, schoolLv(g, el) + 1, g.lab.tries[`s:${el}`] ?? 0);
export const studyCheck = (g: Game, r: Recipe): Check => check(g, r.el, studyHard(g, r), `${nameOfRecipe(r)}の研究`, mate(g, r.el, spellSeat(madeLv(g, keyOf(r)))).id);
export function pay(g: Game, c: Cost, back: boolean) { g.gold -= c.gold; for (const e of ELEMS) { const n = c.motes[e] ?? 0; if (n) addMote(g, e, -(back ? Math.ceil(n / 2) : n)); } }
const POINT: Record<Grade, number> = { great: 6, good: 4, miss: 2, bomb: 3 };
function train(m: Member, el: Elem, grade: Grade): string | null { const lv = knows(m, el); if (lv >= KNOW_MAX) return null; const need = needFor(el, lv); m.prac[el] = (m.prac[el] ?? 0) + POINT[grade]; if (m.prac[el]! < need) return null; m.prac[el]! -= need; learn(m, el); return `${nameOf(m.id)}の${ELEM[el].name}魔法が${lv + 1}段になった`; }
export interface Study { ok: boolean; boom: boolean; text: string; lv: number; up: string | null; /** すぐに覚えた者 */ who?: string }
/** 研究する。しくじっても手がかりが残り、次はやさしくなる */
export function study(g: Game, r: Recipe, grade: Grade, fine = 0): Study {
  const key = keyOf(r); const was = madeLv(g, key); const shut = barred(g, spellSeat(was)); if (shut) return { ok: false, boom: false, lv: was, up: null, text: shut }; const c = costOf(g, r); const m = mate(g, r.el, spellSeat(was)); const ok = grade === 'great' || grade === 'good'; pay(g, c, grade === 'miss'); const name = nameOfRecipe(r);
  if (!ok) { g.lab.tries[key] = Math.min(4, (g.lab.tries[key] ?? 0) + (grade === 'bomb' ? 2 : 1)); return credit(m, { ok, boom: grade === 'bomb', lv: was, up: train(m, r.el, grade), text: grade === 'bomb' ? `どかん、と大きな音がした。魔素は残らず消えたが、どこがまちがっていたかは、はっきりわかった。` : `光はしぼんで消えた。それでも、手がかりは残った。魔素は半分もどってきた。` }, 1); }
  const lv = Math.min(LEVELS, Math.max(was + 1, Math.min(seatOf(m), was + (grade === 'great' ? 2 : 1)))); g.lab.made[key] = lv; delete g.lab.tries[key]; const old = fineNow(g, key); if (fine > old) g.lab.fine[key] = fine; const who = !was && teach(g, m, key) ? m.id : undefined; const up = train(m, r.el, grade);
  return credit(m, { ok, boom: false, lv, up, ...(who ? { who } : {}), text: `${was >= LEVELS ? (fine > old ? `「${name}」が、いっそう冴えわたった。` : `「${name}」は、前の出来には届かなかった。`) : was ? `「${name}」が${lv}段になった。` : `「${name}」ができあがった。${lv > 1 ? `はじめから${lv}段の出来だ。` : ''}`}${who ? `${nameOf(who)}が覚えた。` : ''}` }, grade === 'great' ? 3 : 2);
}

/* ───── 覚える ───── */
export const SPELL_MAX = 3;
/** つくった魔法を唱えられるか */
export const canUse = (m: Member, key: string) => skillOf(m, RECIPE[key]!.el) >= FORM[RECIPE[key]!.form].need;
export function teach(g: Game, m: Member, key: string): boolean { if (!madeLv(g, key) || m.spells.includes(key) || m.spells.length >= SPELL_MAX || !canUse(m, key)) return false; m.spells.push(key); return true; }
export const forget = (m: Member, key: string) => { m.spells = m.spells.filter((x) => x !== key); };

/* ───── 盤の魔法を究める ───── */
export const SCHOOL_MAX = 4;
export const schoolLv = (g: Game, el: Elem) => g.lab.school[el] ?? 0;
const FIRST: Record<Elem, string> = { fire: '火の影で、敵をおびき寄せる', metal: '宝箱の錠と罠を焼き切る', water: '道ばたに泉をわかせる', wood: '風に乗り、はなれたマスへ飛ぶ', earth: '道ばたに鉱脈を呼び起こす' };
const THIRD: Record<Elem, string> = { fire: '遠くから、主を弱らせる', metal: '遠くから、主をしびれさせる', water: '遠くから、主の攻めを弱める', wood: '遠くから、主に毒を吹きこむ', earth: '遠くから、主の守りを下げる' };
export const schoolText = (el: Elem, lv: number) => [FIRST[el], 'とどく距離が1枚のびる', THIRD[el], '唱えて減るHPが5から2になる'][lv - 1] ?? '';
export const schoolCost = (g: Game, el: Elem): Cost => { const lv = schoolLv(g, el); return { motes: { [el]: cheap(g, el, 4 + lv * 3) }, gold: 60 * (lv + 1), need: lv + 1 }; };
export const schoolCheck = (g: Game, el: Elem): Check => check(g, el, schoolHard(g, el), `${ELEM[el].name}の盤の魔法の研究`, mate(g, el, schoolSeat(schoolLv(g, el))).id);
/** 功績を足し、位が上がればその知らせも添える */
export const credit = (m: Member, x: Study, n: number): Study => { const up = merit(m, n); return up ? { ...x, up: x.up ? `${x.up}\n${up}` : up } : x; };
export function rise(g: Game, el: Elem, grade: Grade): Study {
  const key = `s:${el}`; const was = schoolLv(g, el); const shut = barred(g, schoolSeat(was)); if (shut) return { ok: false, boom: false, lv: was, up: null, text: shut }; const ok = grade === 'great' || grade === 'good'; const c = schoolCost(g, el); pay(g, c, grade === 'miss' || grade === 'great'); const m = mate(g, el, schoolSeat(was)); const up = train(m, el, grade);
  if (!ok) { g.lab.tries[key] = Math.min(4, (g.lab.tries[key] ?? 0) + (grade === 'bomb' ? 2 : 1)); return credit(m, { ok, boom: grade === 'bomb', lv: was, up, text: grade === 'bomb' ? '部屋の窓が、すべて外へ飛んでいった。魔素は消えたが、原因はわかった。' : '術式は途中でほどけた。手がかりは残り、魔素は半分もどってきた。' }, 1); }
  g.lab.school[el] = was + 1; delete g.lab.tries[key]; return credit(m, { ok, boom: false, lv: was + 1, up, text: `${ELEM[el].name}の盤の魔法が${was + 1}段になった。${grade === 'great' ? '魔素は半分で済んだ。' : ''}` }, grade === 'great' ? 4 : 3);
}

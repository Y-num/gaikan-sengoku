/** 研究でつくる魔法。属性・形・混ぜる力の3つの組み合わせから、名前と効き目が決まる */
import type { Ail, Elem } from './types';
import type { Art } from './arts';

export type Form = 'bolt' | 'wave' | 'rain' | 'lance' | 'bane' | 'heal' | 'ward' | 'brave';
export type Mix = Elem | 'none';
export interface Recipe { el: Elem; form: Form; mix: Mix }
interface FormDef { id: Form; name: string; tail: string; gives: string; /** 唱えるのに要るスキル */ need: number; cost: number; power: number; lp: number; hits?: number; all?: true; aid?: Art['aid']; ail?: [Ail, number, number] }
export const FORMS: FormDef[] = [
  { id: 'bolt', name: '一撃', tail: 'ショット', gives: '敵ひとりを撃つ', need: 1, cost: 7, power: 1.45, lp: 1 },
  { id: 'wave', name: '全体', tail: 'バースト', gives: '敵すべてに当たる', need: 2, cost: 10, power: 0.9, lp: 1, all: true },
  { id: 'rain', name: '連射', tail: 'レイン', gives: '続けて3回当たる', need: 2, cost: 9, power: 0.54, lp: 1, hits: 3 },
  { id: 'lance', name: '貫き', tail: 'ランス', gives: 'LPを大きく削る', need: 3, cost: 10, power: 1.1, lp: 3 },
  { id: 'bane', name: '蝕み', tail: 'ベイン', gives: '敵ひとりに毒を与える', need: 2, cost: 8, power: 1, lp: 1, ail: ['poison', 3, 0.8] },
  { id: 'heal', name: '癒し', tail: 'ヒール', gives: '味方ひとりのHPをなおす', need: 1, cost: 7, power: 1.5, lp: 0, aid: 'heal' },
  { id: 'ward', name: '守り', tail: 'ガード', gives: '味方ひとりの守りを上げる', need: 1, cost: 6, power: 0.8, lp: 0, aid: 'guard' },
  { id: 'brave', name: '鼓舞', tail: 'ブレイブ', gives: '味方ひとりの攻めを上げる', need: 2, cost: 8, power: 0.8, lp: 0, aid: 'might' },
];
export const FORM = Object.fromEntries(FORMS.map((f) => [f.id, f])) as Record<Form, FormDef>;
const EL: Elem[] = ['fire', 'metal', 'water', 'wood', 'earth'];
export const MIXES: Mix[] = ['none', ...EL];
/** 混ぜた2つの力の名。左が主の属性、右が混ぜる力 */
const HEAD: Record<Elem, Record<Mix, string>> = {
  fire: { none: 'ファイア', fire: 'インフェルノ', metal: 'プラズマ', water: 'スチーム', wood: 'フレア', earth: 'マグマ' },
  metal: { none: 'サンダー', fire: 'スパーク', metal: 'ヴォルト', water: 'サージ', wood: 'ストーム', earth: 'マグネ' },
  water: { none: 'アクア', fire: 'ミスト', metal: 'ヘイル', water: 'アビス', wood: 'ブリザード', earth: 'フロスト' },
  wood: { none: 'ウィンド', fire: 'ヒート', metal: 'ソニック', water: 'スコール', wood: 'テンペスト', earth: 'ダスト' },
  earth: { none: 'アース', fire: 'ラヴァ', metal: 'アイアン', water: 'マッド', wood: 'サンド', earth: 'ガイア' },
};
export const LEVELS = 3; const GROW = [0, 1, 1.22, 1.5];
/** 混ぜる力の効き目。同じ属性なら、その力が濃くなる */
export function mixText(r: Recipe): string {
  if (r.mix === 'none') return ''; const aid = FORM[r.form].aid;
  if (aid) { if (r.mix === r.el) return '効き目が濃くなる'; return { fire: aid === 'might' ? '長く続く' : '攻めも上げる', earth: aid === 'guard' ? '長く続く' : '守りも上げる', water: aid === 'heal' ? '効き目が濃くなる' : 'HPもなおす', metal: '不調を消す', wood: '味方すべてに効く' }[r.mix]; }
  if (r.mix === r.el) return '傷が3割増える'; return { fire: '傷が2割増える', metal: '動きを止めることがある', water: '攻めを弱めることがある', wood: '当たる回数が増える', earth: '守りを下げることがある' }[r.mix];
}
export const keyOf = (r: Recipe) => `${r.el}:${r.form}:${r.mix}`;
export const nameOfRecipe = (r: Recipe) => HEAD[r.el][r.mix] + FORM[r.form].tail;
export const RECIPES: Recipe[] = EL.flatMap((el) => FORMS.flatMap((f) => MIXES.map((mix): Recipe => ({ el, form: f.id, mix }))));
export const RECIPE: Record<string, Recipe> = Object.fromEntries(RECIPES.map((r) => [keyOf(r), r]));
export const artId = (key: string, lv: number) => `w:${key}:${lv}`;

function forge(r: Recipe, lv: number): Art {
  const f = FORM[r.form]; const pure = r.mix === r.el; const up = GROW[lv]!; const a: Art = { id: artId(keyOf(r), lv), name: nameOfRecipe(r), kind: r.el, desc: f.aid && r.mix === 'wood' && !pure ? f.gives.replace('ひとり', 'すべて') : [f.gives, mixText(r)].filter(Boolean).join('。'), cost: f.cost + (r.mix === 'none' ? 0 : 2), wear: 0, power: f.power * up, hits: f.hits ?? 1, lp: f.lp, tier: 9, fx: f.aid === 'heal' ? 'heal' : r.el, ...(f.all ? { all: true } : {}), ...(f.aid ? { aid: f.aid } : {}) };
  if (f.ail) a.ail = { a: f.ail[0], turns: f.ail[1] + (lv > 2 ? 1 : 0), p: f.ail[2] };
  if (f.aid) { a.more = lv - 1; if (pure || (r.mix === 'water' && f.aid === 'heal')) { a.power *= 1.35; a.more += 1; } else if (r.mix === 'fire') { if (f.aid === 'might') a.more += 1; else a.also = 'might'; } else if (r.mix === 'earth') { if (f.aid === 'guard') a.more += 1; else a.also = 'guard'; } else if (r.mix === 'water') a.also = 'heal'; else if (r.mix === 'metal') a.clean = true; else if (r.mix === 'wood') { a.all = true; a.power *= 0.65; } return a; }
  const p = 0.3 + lv * 0.1; if (pure) a.power *= 1.3; else if (r.mix === 'fire') a.power *= 1.2; else if (r.mix === 'metal') a.ail2 = { a: 'stun', turns: 1, p }; else if (r.mix === 'water') a.ail2 = { a: 'weak', turns: 2, p: p + 0.15 }; else if (r.mix === 'earth') a.ail2 = { a: 'soft', turns: 2, p: p + 0.15 }; else if (r.mix === 'wood') { a.power *= (a.hits + 0.25) / (a.hits + 1); a.hits += 1; }
  return a;
}
export const WOVEN: Art[] = RECIPES.flatMap((r) => Array.from({ length: LEVELS }, (_, i) => forge(r, i + 1)));

/* ───── 書いた言葉から、つくりたい魔法を読む ───── */
const WORD: [RegExp, Elem][] = [[/火|炎|焼|燃|熱|爆|ほのお|マグマ|溶/, 'fire'], [/雷|稲妻|稲光|電|いなずま|かみなり|サンダー/, 'metal'], [/水|氷|凍|雪|冷|波|霜|こおり/, 'water'], [/風|嵐|竜巻|かまいたち|つむじ/, 'wood'], [/土|岩|石|地面|大地|砂|鉄/, 'earth']];
const SHAPE: [RegExp, Form][] = [[/回復|癒|いや[しす]|治|なお[しす]|手当/, 'heal'], [/守|防|盾|かばう|壁|鎧/, 'ward'], [/鼓舞|はげま|励ま|応援|味方.*(強|攻|力)|仲間.*(強|攻|力)|力を(上げ|高め|与え)|攻めを?(上げ|高め)/, 'brave'], [/毒|むしば|蝕|腐|呪/, 'bane'], [/貫|槍|突き刺|とどめ|仕留|即死|命を|LP/i, 'lance'], [/全体|全員|すべて|全部|まとめて|みんな|一掃|波|爆発|広/, 'wave'], [/雨|連|何度も|続け|乱れ|降ら|つぶて|無数/, 'rain'], [/一撃|ひとり|1体|一体|弾|玉|矢|撃/, 'bolt']];
const EFFECT: [RegExp, Elem][] = [[/しび|痺|麻痺|止め|動けな|気絶/, 'metal'], [/弱ら|弱め|力を奪|鈍らせ/, 'water'], [/守りを?(下|くず|崩|砕)|鎧を?(砕|くず|割)|もろく/, 'earth']];
/** 読み取れた分だけを返す。何も読めなければ null */
export function readIdea(s: string): Partial<Recipe> | null {
  const t = s.replace(/守りを?(下|くず|崩|砕)[^、。]*|鎧を?(砕|くず|割)[^、。]*/g, ''); const ours = /味方|仲間|自分|こちら|隊/.test(s);
  let form = SHAPE.find(([re, f]) => re.test(t) && !(f === 'bane' && /(毒|呪い)を?(消|治|なお)/.test(t)))?.[1];
  const els = WORD.flatMap(([re, el]) => { const m = re.exec(s); return m ? [{ el, at: m.index }] : []; }).sort((a, b) => a.at - b.at).map((x) => x.el); const el = els[0]; let mix: Mix | undefined = els[1];
  if (form && FORM[form].aid) { if (/全員|みんな|すべて|全体/.test(s)) mix = 'wood'; else if (/毒|不調|呪|しび/.test(s)) mix = 'metal'; } else mix = EFFECT.find(([re]) => re.test(s))?.[1] ?? mix;
  if (!form && ours && /強|攻/.test(s)) form = 'brave'; if (!mix && /強い|濃|極|最強|純粋|すごい|巨大|大き/.test(s) && el) mix = el;
  return el || form || mix ? { ...(el ? { el } : {}), ...(form ? { form } : {}), ...(mix ? { mix } : {}) } : null;
}

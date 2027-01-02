/** 戦いの駆け引き。行動・陣形・反応・体勢・敵の特別な手・戦いの目標 */
import type { Ail, Arms, Battle, Elem, Fighter, Kind } from './types';
import { FOES } from './foes';

/* ───── 行動 ───── */
export interface Move { id: string; name: string; desc: string; /** 要る技能。どれか1つ */ need?: Kind[]; to: 'self' | 'ally' | 'foe'; re: RegExp; /** 1つの戦いで、1人1度だけ */ once?: true }
export const MOVES: Move[] = [
  { id: 'm:brace', name: '身構える', desc: 'このターンに受ける傷が半分', to: 'self', re: /身構|防御|守る|守り|ガード|盾|耐え|しのぐ|備え/ },
  { id: 'm:charge', name: '力をためる', desc: '次の攻撃が1.8倍', to: 'self', re: /ため|溜め|集中|力をこめ|精神/ },
  { id: 'm:cover', name: 'かばう', desc: '味方ひとりへの攻撃を、軽くして受ける', to: 'ally', re: /かば|庇|身代わり|盾にな|守って/ },
  { id: 'm:bait', name: '挑発', desc: 'ひとりをねらう攻撃を、すべて引きつける', to: 'self', re: /挑発|引きつけ|引き付け|おとり|囮|注意を引/ },
  { id: 'm:cheer', name: '声をかける', desc: '闘志が大きく上がる', need: ['talk'], to: 'self', re: /はげま|励ま|声をかけ|応援|鼓舞|元気づ/ },
  { id: 'm:mend', name: '応急手当て', desc: 'HPをなおし、不調を消す', need: ['aid'], to: 'ally', re: /手当|応急|包帯|看病|治療/ },
  { id: 'm:probe', name: '急所をさぐる', desc: '敵ひとりの急所をあらわにする', need: ['eye'], to: 'foe', re: /急所|見抜|見きわ|見極|観察|調べ|さぐ|探/ },
  { id: 'm:feint', name: '気をそらす', desc: '敵ひとりの手を1つ減らす', need: ['sneak'], to: 'foe', re: /気をそら|気を逸|注意をそら|まどわ|惑わ|邪魔/ },
  { id: 'm:steal', name: '盗む', desc: '敵ひとりから品を盗む', need: ['lock', 'sneak'], to: 'foe', re: /盗|すり取|奪|くすね/ },
  { id: 'm:gem', name: '結晶にする', desc: '弱った敵ほど結晶になりやすい', to: 'foe', re: /結晶/ },
  { id: 'm:trap', name: '罠をしかける', desc: '次に動いた敵が傷を負い、その手が止まる', need: ['trap'], to: 'self', re: /罠|わな|ワナ|落とし穴/ },
  { id: 'm:high', name: '高い所に立つ', desc: '攻めが上がり、近づく攻撃にねらわれない', need: ['climb'], to: 'self', re: /高い所|高所|登|のぼ|飛び乗/ },
  { id: 'm:lore', name: '力を呼ぶ', desc: '敵の弱点の属性が、この場で強まる', need: ['lore'], to: 'foe', re: /力を呼|呼び起|属性を|精霊|祈/ },
  { id: 'm:craft', name: '仕掛けを組む', desc: '使える地形を1つ増やす', need: ['build'], to: 'self', re: /仕掛け|組み立|工作|作る|つくる|こしら/, once: true },
  { id: 'm:flee', name: '退く', desc: '敵に傷を負わせたまま、前のマスへ下がる', to: 'self', re: /退く|退こ|退け|ひけ|引こう|引き返|下がろ|逃げ|にげ|撤退|退却|立て直/ },
  { id: 'i:salve', name: 'ポーション', desc: '味方ひとりのHPをなおす', to: 'ally', re: /ポーション|薬|飲ませ|回復薬/ },
  { id: 'i:elixir', name: 'エリクサー', desc: '味方ひとりのLPを2なおす', to: 'ally', re: /エリクサー|霊薬/ },
  { id: 'i:whet', name: '砥石', desc: '自分の武器の残り回数を15もどす', to: 'self', re: /砥石|研ぐ|といし/ },
  { id: 'i:smoke', name: 'けむり玉', desc: '戦いから逃げる', to: 'self', re: /けむり|煙/ },
];
export const MOVE: Record<string, Move> = Object.fromEntries(MOVES.map((m) => [m.id, m]));
export const isMove = (id: string) => id in MOVE;

/* ───── 陣形 ───── */
/** 割合(%)の上乗せ。hit=与える傷 take=受ける傷 wide=全体攻撃で受ける傷 poise=体勢をくずす力 spell / arms=魔法と武器の傷 */
export interface Form { id: string; name: string; desc: string; hit: number; take: number; wide: number; poise: number; spell: number; arms: number; heat: number; lead?: true; re: RegExp; /** 駒の並び。横のひろがりと、奥行き */ seat: (i: number, n: number) => [number, number] }
const mid = (i: number, n: number) => i - (n - 1) / 2;
const f = (id: string, name: string, desc: string, re: RegExp, seat: Form['seat'], v: Partial<Form>): Form => ({ id, name, desc, re, seat, hit: 0, take: 0, wide: 0, poise: 0, spell: 0, arms: 0, heat: 0, ...v });
export const FORMS: Form[] = [
  f('line', '横隊', 'かたよりのない並び', /横隊|横一列|いつもの並び/, (i, n) => [mid(i, n) * 1.16, (i % 2) * 0.6], {}),
  f('wedge', '突撃', '与える傷+18%　受ける傷+18%', /突撃|突っこ|突っ込|攻めの陣|総攻撃/, (i, n) => [mid(i, n) * 1.06, Math.abs(mid(i, n)) * 0.5 - 0.35], { hit: 18, take: 18 }),
  f('circle', '円陣', '受ける傷-24%　与える傷-12%', /円陣|固ま|かたま|守りの陣/, (i, n) => [mid(i, n) * 0.98, i === 0 || i === n - 1 ? 0.3 : i % 2 ? -0.35 : 0.7], { hit: -12, take: -24 }),
  f('spread', '散開', '全体攻撃で受ける傷-50%　与える傷-5%', /散開|散ら|ばらけ|広が|離れ/, (i, n) => [mid(i, n) * 1.3, (i % 2) * 0.95 - 0.15], { hit: -5, wide: -50 }),
  f('column', '縦隊', 'はじめに動く者が攻撃を引き受ける　ひとりが受ける傷-22%', /縦隊|一列に|縦一列|先頭/, (i, n) => [mid(i, n) * 0.96, i * 0.42 - 0.3], { take: -22, wide: 22, lead: true }),
  f('net', '包囲', '体勢をくずす力+45%　受ける傷+8%', /包囲|囲む|囲ん|取り囲|挟/, (i, n) => [mid(i, n) * 1.34, -Math.abs(mid(i, n)) * 0.5 + 0.35], { poise: 45, take: 8 }),
  f('choir', '詠唱陣', '魔法の傷+24%　武器の傷-16%', /詠唱|魔法の陣|魔法陣/, (i, n) => [mid(i, n) * 1.08, Math.abs(mid(i, n)) * 0.3 + 0.2], { spell: 24, arms: -16 }),
  f('rally', '鼓舞の陣', '闘志のたまり+50%　与える傷-8%', /鼓舞|旗|士気/, (i, n) => [mid(i, n) * 1.1, 0.5 - Math.abs(mid(i, n)) * 0.22], { heat: 50, hit: -8 }),
];
export const FORM: Record<string, Form> = Object.fromEntries(FORMS.map((x) => [x.id, x]));

/* ───── 反応 ───── */
/** 不調の敵に、決まった種類の技を当てると起こる */
export interface React { id: string; name: string; has: Ail; by: Kind[]; how: string; mul: number; /** まわりの敵にもとどく割合 */ splash?: number; /** 命へ届く力(%) */ lp?: number; poise?: number; ail?: { a: Ail; turns: number; p: number }; /** まわりの敵にも同じ不調をうつす */ pass?: true; /** もとの不調は残る */ stay?: true }
export const REACTS: React[] = [
  { id: 'steam', name: '蒸気爆発', has: 'burn', by: ['water'], how: '燃える敵に水', mul: 1.5, splash: 0.5 },
  { id: 'shock', name: '感電', has: 'wet', by: ['metal'], how: '濡れた敵に雷', mul: 1.5, splash: 0.35, ail: { a: 'stun', turns: 1, p: 0.5 } },
  { id: 'freeze', name: '氷結', has: 'wet', by: ['wood'], how: '濡れた敵に風', mul: 1.25, ail: { a: 'stun', turns: 1, p: 1 } },
  { id: 'mire', name: '泥沼', has: 'wet', by: ['earth'], how: '濡れた敵に土', mul: 1.25, poise: 26, ail: { a: 'weak', turns: 3, p: 1 } },
  { id: 'blast', name: '誘爆', has: 'poison', by: ['fire'], how: '毒の敵に火', mul: 1.6, splash: 0.6 },
  { id: 'wild', name: '延焼', has: 'burn', by: ['wood'], how: '燃える敵に風', mul: 1.25, pass: true, stay: true },
  { id: 'crush', name: '粉砕', has: 'soft', by: ['heavy', 'earth'], how: '守りの下がった敵に重撃か土', mul: 1.3, poise: 30 },
  { id: 'gash', name: '裂傷', has: 'bleed', by: ['sword', 'dagger', 'fist'], how: '血を流す敵に剣・短剣・格闘', mul: 1.25, lp: 22 },
  { id: 'snipe', name: '狙撃', has: 'mark', by: ['bow', 'spear'], how: '急所の見えた敵に弓か槍', mul: 1.5, lp: 20 },
  { id: 'brand', name: '焼き入れ', has: 'burn', by: ['heavy', 'metal'], how: '燃える敵に重撃か雷', mul: 1.35, ail: { a: 'soft', turns: 3, p: 1 } },
];
export const reactGain = (r: React) => [`傷${r.mul}倍`, r.splash && `まわりへ${Math.round(r.splash * 100)}%`, r.lp && `LPを削る力+${r.lp}%`, r.poise && '体勢をくずす', r.ail && ({ stun: '動きを止める', weak: '攻め低下', soft: '守り低下' } as Partial<Record<Ail, string>>)[r.ail.a], r.pass && 'まわりへ燃えうつる'].filter(Boolean).join('　');
export const reactOf = (t: Fighter, k: Kind): React | undefined => REACTS.find((r) => t.ail[r.has] && r.by.includes(k));

/* ───── 体勢 ───── */
/** 敵の種類ごとに、体勢のくずれやすい武器 */
export const SHAKY: Record<string, Arms[]> = { beast: ['spear', 'bow'], man: ['dagger', 'fist'], dead: ['heavy', 'sword'], spirit: ['sword', 'bow'] };
export const weakOf = (t: Fighter): Elem | undefined => t.weak ?? FOES[t.ref]?.weak;
export const shakyOf = (t: Fighter): Arms[] => SHAKY[FOES[t.ref]?.sort ?? ''] ?? [];
export const isWeak = (t: Fighter, k: Kind) => weakOf(t) === k || shakyOf(t).includes(k as Arms);

/* ───── 敵の特別な手 ───── */
export interface Special { id: string; name: string; what: string; sort: string[]; rank: number }
export const SPECIALS: Special[] = [
  { id: 'howl', name: '遠ぼえ', what: '敵みなの攻め上昇', sort: ['beast'], rank: 1 }, { id: 'wall', name: '守りをかためる', what: '守り上昇', sort: ['man', 'dead'], rank: 2 },
  { id: 'drain', name: '命をすする', what: 'HPを吸う', sort: ['dead'], rank: 2 }, { id: 'shift', name: '姿を変える', what: '弱点が変わる', sort: ['spirit'], rank: 2 }, { id: 'mend', name: '仲間をいやす', what: '敵のHPがもどる', sort: ['man', 'spirit'], rank: 3 },
];
export const SPECIAL: Record<string, Special> = Object.fromEntries(SPECIALS.map((s) => [s.id, s]));

/* ───── 戦いの目標 ───── */
export interface Aim { id: string; text: string; test: (b: Battle) => boolean; can?: (b: Battle) => boolean }
export const AIMS: Aim[] = [
  { id: 'react', text: '反応を2回起こす', test: (b) => b.tal.react >= 2 }, { id: 'down', text: '敵の体勢をくずす', test: (b) => b.tal.down >= 1 }, { id: 'ult', text: '切り札を決める', test: (b) => b.tal.ult >= 1 },
  { id: 'prop', text: '地形を使う', test: (b) => b.tal.prop >= 1, can: (b) => b.props.length > 0 }, { id: 'weak', text: '弱点を5回つく', test: (b) => b.tal.weak >= 5 }, { id: 'four', text: '4つ以上つなぐ', test: (b) => b.best >= 4, can: (b) => b.fighters.filter((x) => x.side === 'ally').length > 1 },
  { id: 'kata', text: 'コンボを2種決める', test: (b) => new Set(b.kata).size >= 2 }, { id: 'ail', text: '3種類の不調を与える', test: (b) => b.tal.ails.length >= 3 }, { id: 'crack', text: '渾身の技をくずす', test: (b) => b.cracks >= 1, can: (b) => b.boss },
  { id: 'move', text: '身構えて攻撃を受ける', test: (b) => b.tal.held >= 1 }, { id: 'full', text: '全員が動く', test: (b) => b.tal.who.length >= b.fighters.filter((x) => x.side === 'ally').length, can: (b) => b.fighters.filter((x) => x.side === 'ally').length > 2 },
];
export const AIM: Record<string, Aim> = Object.fromEntries(AIMS.map((x) => [x.id, x]));

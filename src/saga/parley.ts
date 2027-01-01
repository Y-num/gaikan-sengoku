/** 敵を説きふせて仲間にする。スキル、その人の特性、力の差、相手の数で、成功の目が変わる */
import type { Game, Grade, Kind, Made, Stat, Token } from './types';
import { FOES, type Foe } from './foes';
import { MADE } from './people';
import { sheetOf } from './grow';
import { fieldEyes, isOk, okRate } from './reel';
import { KINDS } from './kinds';
import { hardOf } from './cells';
import { gain } from './gifts';
import { meetFoe } from './make';
import { alive, check, drop, mark, type Check, type Note } from './trip';
import { clamp } from './rng';

/** 1つの旅で連れて帰れる敵の数 */
export const SWAY_MAX = 2;
/** 難しさに足し引きするわけ。n が正なら難しくなる */
export interface Bit { text: string; n: number }
export type Side = 'man' | 'beast' | 'spirit';
export type Offer = 'food' | 'gold';
export interface Pitch { who: string; check: Check; bits: Bit[]; /** スキルがない */ raw: boolean }

/* ───── 特性 ───── */
/** 相手の種類か敵の id ごとの、得手不得手。strong は、自分より強い相手 */
interface Lean { to: string; n: number; why: string }
const l = (to: string, n: number, why: string): Lean => ({ to, n, why });
const PEOPLE_LEAN: Record<string, Lean[]> = {
  noa: [l('man', 1, '領主の人望')], garm: [l('man', 1, '年の功'), l('beast', -1, '小言が長い')], tsubame: [l('thug', 2, '裏の顔なじみ'), l('gunman', 2, '裏の顔なじみ')],
  melchi: [l('spirit', 2, 'あやかしに通じる'), l('man', -1, '物言いが冷たい')], brunna: [l('zealot', 2, '騎士の誠'), l('man', 1, '騎士の誠'), l('beast', -1, '笑い方を忘れた')], crow: [l('man', -1, '口が重い'), l('thug', 2, '裏の顔なじみ')],
  mireille: [l('strong', 1, '強い相手ほど燃える'), l('fangman', 2, '好敵手あつかい')], kohaku: [l('spirit', 2, '狐の司祭'), l('beast', 1, '狐の司祭')], shigure: [l('beast', 2, '森の育ち'), l('man', -1, '人の世に疎い')],
  zanga: [l('beast', 3, '獣王の匂い'), l('fangman', 2, '森の王'), l('man', -1, '話は三行まで')], oswald: [l('beast', -1, '油くさい'), l('man', -1, '話が長い'), l('acolyte', 2, '研究の話が合う')],
};
const ORIGIN_LEAN: Record<string, Lean[]> = {
  soldier: [l('zealot', 1, '兵どうし')], giant: [l('fangman', 1, '力を認めあう'), l('strong', 1, '力で物を言う')], shadow: [l('thug', 1, '同じ裏街道')], hunter: [l('beast', 2, '獣を知っている')], mage: [l('spirit', 1, 'あやかしを学んだ'), l('acolyte', 1, '魔術師どうし')],
  healer: [l('man', 1, '話を聞くのがうまい')], monk: [l('fangman', 1, '拳で語る')], trader: [l('man', 2, '商いの口')], carpenter: [l('treant', 2, '木と話せる')],
};
const NATURE_LEAN: Record<string, Lean[]> = {
  brave: [l('strong', 1, '豪胆')], deft: [l('gunman', 1, '器用'), l('thug', 1, '器用')], light: [l('beast', 1, '身軽で人なつこい')], calm: [l('man', 1, '冷静')], dream: [l('spirit', 1, '夢見がち'), l('man', -1, '夢見がち')], firm: [l('beast', 1, '何をされても動じない')],
};
/** その人の、話の得手不得手 */
export function leansOf(id: string): Lean[] {
  const m = MADE[id]; if (!m) return PEOPLE_LEAN[id] ?? []; const f = m.foe ? FOES[m.foe] : null; return [...(f ? [l(f.id, 2, 'もとの仲間'), ...(f.sort === 'man' ? [] : [l(f.sort, 1, '同じ生まれ')])] : ORIGIN_LEAN[m.origin] ?? []), ...(f && f.sort !== 'man' ? [] : NATURE_LEAN[m.nature] ?? [])];
}
const SIDE_NAME: Record<string, string> = { man: '人', beast: '獣', spirit: '精', strong: '強い相手' };
/** 仲間の紙に出す言葉 */
export const leanText = (id: string) => leansOf(id).map((x) => `${SIDE_NAME[x.to] ?? FOES[x.to]?.name ?? ''}${x.n > 0 ? 'と話がうまい' : 'と話すのは苦手'}（${x.why}）`);

/* ───── 力の差 ───── */
const might = (g: Game, id: string) => { const s = sheetOf(g.members[id]!); return s.max * Math.sqrt((Object.values(s.stats) as number[]).reduce((a, b) => a + b, 0) / 100); };
const foeMight = (g: Game, f: Foe) => f.hp * (g.trip!.tale.power ?? 1) * (1 + f.rank * 0.12);
/** 相手と話す者の力の差。-1 なら格下、4 なら相手にされない */
export function gapOf(g: Game, f: Foe, who: string): number { const all = alive(g); const mean = all.reduce((a, m) => a + might(g, m.id), 0) / Math.max(1, all.length); const r = Math.log2(foeMight(g, f) / Math.max(1, (might(g, who) + mean) / 2)); return r < -1.2 ? -1 : r < -0.3 ? 0 : r < 0.3 ? 1 : r < 0.8 ? 2 : r < 1.3 ? 3 : 4; }
const GAP_TEXT: Record<number, string> = { [-1]: '相手よりずっと強い', 1: '力は五分', 2: '相手のほうが強い', 3: '相手がはるかに強い' };
const leanTo = (id: string, f: Foe, gap: number): Lean[] => { const o = leansOf(id); const own = o.filter((x) => x.to === f.id); return [...(own.length ? own : o.filter((x) => x.to === f.sort)), ...(gap >= 2 ? o.filter((x) => x.to === 'strong') : [])]; };

/* ───── 説きふせる ───── */
/** 話の通じ方。骸と、心をもたないものには、どんな言葉も届かない */
const DEAF: Record<string, string> = { slime: '考える頭をもたない', moth: '群れの外では生きられない', golem: '石に刻まれた命令しか聞かない', shade: '影には、聞く耳がない' };
const KINDS_FOR: Record<Side, Kind[]> = { man: ['talk'], beast: ['lore', 'aid', 'talk'], spirit: ['focus', 'wood', 'lore'] };
export const kindsFor = (foe: string) => KINDS_FOR[FOES[foe]!.sort as Side] ?? ['talk'];
/** 誘えないわけ。誘えるなら null */
export function deaf(g: Game, k: Token, foe: string): string | null {
  const f = FOES[foe]!; const t = g.trip!; if (k.boss || foe.startsWith('B:')) return '主は、だれの下にもつかない'; if (f.sort === 'dead') return '骸に、言葉は届かない'; if (DEAF[foe]) return DEAF[foe]!;
  if (k.spoke) return 'もう、話は終わっている'; if ((t.swayed ?? 0) >= SWAY_MAX) return `1つの旅で連れて帰れるのは${SWAY_MAX}人まで`; if (alive(g).every((m) => gapOf(g, f, m.id) >= 4)) return '力の差がありすぎて、相手にされない'; return null;
}
/** 群れの中で、誘える相手。いなければ先頭 */
export const mark1 = (g: Game, k: Token) => [...new Set(k.foes)].find((f) => !deaf(g, k, f)) ?? k.foes[0]!;
export const offerFor = (foe: string): Offer | null => ({ man: 'gold', beast: 'food', spirit: null, dead: null } as const)[FOES[foe]!.sort];
export const offerCost = (foe: string) => (FOES[foe]!.sort === 'man' ? 40 + FOES[foe]!.rank * 20 : 1);
export const canOffer = (g: Game, foe: string) => { const o = offerFor(foe); return o === 'food' ? g.bag.food >= 1 : o === 'gold' ? g.gold >= offerCost(foe) : false; };
/** 相手の格と力の差がつくる難しさ。スキルは旅とともに伸びるので、深い所ほど重くする */
const heft = (f: Foe, hard: number, gap: number) => { const deep = Math.min(1, (hard - 1) / 1.4); return 0.7 + f.rank * 0.4 + deep * 4 + (hard - 1) * 0.15 + Math.max(0, gap) * deep * 0.9; };
/** 誘いでは、スキルと特性が物を言う。能力の高さだけでは押し切れない */
const wooEyes = (skill: number, stat: number, diff: number, seed: string) => fieldEyes(0, 10, diff - skill * 1.2 - clamp((stat - 10) / 8, -1, 4), seed);
/** ひとりが誘ったときの見込みと、そのわけ */
export function pitch(g: Game, k: Token, foe: string, who: string, offer = false): Pitch | null {
  const f = FOES[foe]!; const t = g.trip!; const gap = gapOf(g, f, who); if (gap >= 4) return null; const bits: Bit[] = []; const add = (n: number, text: string) => { if (n) bits.push({ n, text }); };
  add(gap, GAP_TEXT[gap] ?? ''); const n = k.foes.length; if (n === 1) add(-1, '相手はひとり'); else if (n > alive(g).length) add(1, '相手のほうが多い'); if (k.weak) add(-1, '弱っている'); if (k.elite) add(2, 'エリートの誇り'); if (offer) add(-2, f.sort === 'man' ? '支度金をわたす' : '食べ物をわたす'); for (const x of leanTo(who, f, gap)) add(-x.n, x.why);
  const sheet = sheetOf(g.members[who]!); const s = sheet.skills; const title = `${f.name}を仲間に誘う`; const diff = clamp(Math.round(heft(f, hardOf(t.tale), gap) + bits.reduce((a, b) => a + b.n, 0)), -2, 20); const o = kindsFor(foe).filter((x) => s[x]).map((kind): Check => { const eyes = wooEyes(s[kind]! + (sheet.mod.aim ?? 0), sheet.stats[KINDS[kind].stat], diff, `${who}${kind}${foe}${t.turn}`); return { kind, diff, who, eyes, title, rate: okRate(eyes) }; }).sort((a, b) => b.rate - a.rate)[0];
  if (o) return { who, check: o, bits, raw: false }; const kind = kindsFor(foe)[0]!; const eyes = fieldEyes(0, 0, 6, `${who}${foe}${t.turn}`, true); return { who, check: { kind, diff, who, eyes, title, rate: okRate(eyes) }, bits, raw: true };
}
/** 見込みのある順 */
export const pitches = (g: Game, k: Token, foe: string, offer = false): Pitch[] => alive(g).flatMap((m) => { const p = pitch(g, k, foe, m.id, offer); return p ? [p] : []; }).sort((a, b) => b.check.rate - a.check.rate || a.check.diff - b.check.diff);

const WORDS: Record<Side, { ok: string[]; ng: string; bomb: string }> = {
  man: { ok: ['しばらく黙ってから、武器を下ろした。「飯は出るのか」。出る。', '「前の主人よりは、ましな顔だ」。それが返事だった。'], ng: '「その顔で言うか」と笑い、笑いながら構えた。', bomb: '言い終わる前に、刃が来た。' },
  beast: { ok: ['においを確かめ、もう一度確かめ、それから隣にすわった。', '牙をしまい、こちらの歩幅に合わせて歩きはじめた。'], ng: '耳だけがこちらを向き、牙はしまわれなかった。', bomb: '差し出した手を、食べ物だと思われた。' },
  spirit: { ok: ['風もないのに、ゆっくりとうなずいた。', '行き先を忘れていたらしい。こちらの行き先で、よいらしい。'], ng: '返事のかわりに、あたりが少し暗くなった。', bomb: '触れてはいけない名を、呼んでしまった。' },
};
/** 誘った結果。大成功なら、残りの敵も去っていく */
export function plead(g: Game, k: Token, foe: string, offer: boolean, grade: Grade, ck: Check): Note & { joined: string | null; gone: boolean } {
  const t = g.trip!; const f = FOES[foe]!; const w = WORDS[f.sort as Side] ?? WORDS.man; mark(g.members[ck.who]!, ck.kind, grade); const bits: string[] = []; if (offer) { if (offerFor(foe) === 'food') { g.bag.food -= 1; bits.push('食材-1'); } else { const n = offerCost(foe); g.gold -= n; bits.push(`お金-${n}`); } }
  if (!isOk(grade)) { k.spoke = true; t.edge = grade === 'bomb' ? 'foe' : null; if (grade === 'bomb') bits.push('敵が先に動く'); return { text: `${f.name}は、${grade === 'bomb' ? '怒りだした。' : 'ついて来なかった。'}${grade === 'bomb' ? w.bomb : w.ng}${bits.length ? `\n${bits.join('　')}` : ''}`, tone: 'bad', joined: null, gone: false }; }
  const top = k.elite && k.foes[0] === foe; const p = meetFoe(g, foe, top ? 1 : 0); t.swayed = (t.swayed ?? 0) + 1; gain(g, 5); k.spoke = true; k.foes.splice(k.foes.indexOf(foe), 1); if (top) delete k.elite; const gone = !k.foes.length || grade === 'great';
  if (p) bits.unshift(`${f.name}の${p.name}が仲間になった${g.party.includes(p.id) ? '' : '。隊がいっぱいなので、町で待っている'}`); else { bits.unshift('名簿がいっぱいなので、3回だけ力を貸してくれる'); t.boons = [...t.boons.filter((b) => b.id !== 'beast'), { id: 'beast', name: f.name, left: 3, fig: f.fig }]; }
  const rest = k.foes.length; if (gone) { drop(t, k.id); if (rest) bits.push('残りの敵も去った'); } else { k.weak = true; t.edge = 'ally'; bits.push(`残りの${rest}体は動揺している。こちらが先に動く`); }
  return { text: `${w.ok[t.turn % w.ok.length]}\n${bits.join('　')}`, tone: 'good', joined: p?.id ?? null, gone };
}

/* ───── 話をつける ───── */
/** 道をあけてもらうだけの話にも、特性と力の差がきく */
export function talkShift(g: Game, k: Token, who: string): number { const f = k.foes.map((x) => FOES[x]!).sort((a, b) => b.rank - a.rank)[0]!; const gap = gapOf(g, f, who); return Math.max(0, gap - 1) + (gap < 0 ? -1 : 0) - clamp(leanTo(who, f, gap).reduce((a, x) => a + x.n, 0), -2, 2); }
/** いちばん見込みのある者が話す。who があれば、その者が話す */
export const talkCheck = (g: Game, k: Token, diff: number, title: string, who?: string): Check => (who && g.members[who] ? [who] : alive(g).map((m) => m.id)).map((id) => check(g, 'talk', clamp(diff + talkShift(g, k, id), 1, 8), title, id)).sort((a, b) => b.rate - a.rate)[0]!;

/* ───── 敵だった者の育ち ───── */
type Six = readonly [number, number, number, number, number, number];
export interface Kin { hp: number; lp: number; base: Six; apt: Six; arms: Made['look']['arms']; skills: Kind[]; bio: string }
const kin = (hp: number, lp: number, base: Six, apt: Six, arms: Kin['arms'], skills: Kind[], bio: string): Kin => ({ hp, lp, base, apt, arms, skills, bio });
export const KIN: Record<string, Kin> = {
  wolf: kin(108, 7, [12, 11, 15, 9, 6, 9], [3, 3, 5, 2, 1, 3], 'fist', ['swift', 'lore', 'sneak'], '群れを失った狼。新しい群れは、少し人が多い'), snowwolf: kin(112, 7, [12, 12, 16, 10, 11, 9], [3, 3, 5, 2, 4, 2], 'fist', ['swift', 'water', 'lore'], '雪の上に足あとを残さない狼'),
  boar: kin(140, 9, [15, 7, 11, 7, 5, 14], [5, 1, 3, 1, 1, 5], 'fist', ['tough', 'swift', 'heavy'], '曲がることを知らない猪'), bear: kin(158, 10, [17, 7, 8, 8, 5, 15], [5, 1, 2, 2, 1, 5], 'fist', ['tough', 'climb', 'lore'], '蜂蜜の場所だけは教えてくれない熊'),
  crab: kin(126, 9, [12, 9, 6, 8, 8, 17], [3, 2, 1, 2, 3, 5], 'fist', ['tough', 'swim', 'water'], '横にしか歩けないが、守りは誰より堅い'), lizard: kin(120, 8, [13, 10, 10, 9, 9, 13], [4, 3, 3, 2, 3, 4], 'fist', ['climb', 'tough', 'earth'], '岩はだを、床のように歩く'),
  drake: kin(134, 8, [15, 9, 12, 11, 15, 12], [4, 2, 3, 3, 5, 3], 'fist', ['fire', 'tough', 'climb'], 'いつか大きくなる。いまは、少しだけ火をふく'), treant: kin(160, 10, [14, 6, 4, 13, 14, 15], [3, 1, 1, 4, 5, 5], 'fist', ['wood', 'aid', 'tough'], '百年ぶりに根を上げて、旅に出た古木'),
  wisp: kin(82, 6, [6, 9, 13, 13, 16, 6], [1, 2, 4, 4, 5, 1], 'fist', ['fire', 'focus', 'lore'], '自分の名前を思い出すまで、ついて来るという'), thug: kin(106, 8, [12, 13, 13, 8, 7, 10], [3, 4, 4, 2, 2, 3], 'dagger', ['sneak', 'lock', 'talk'], '雇い主を替えることに、ためらいはない'),
  gunman: kin(104, 8, [11, 15, 8, 10, 9, 10], [3, 5, 2, 3, 3, 3], 'bow', ['eye', 'fire', 'swim'], '海を捨てた砲手。まだ潮のにおいがする'), zealot: kin(124, 9, [14, 11, 10, 10, 10, 12], [4, 3, 3, 3, 3, 4], 'spear', ['fire', 'tough', 'climb'], '火の教えに、少し疲れていた兵'),
  acolyte: kin(86, 6, [6, 9, 9, 14, 15, 7], [1, 2, 2, 4, 5, 2], 'dagger', ['fire', 'focus', 'lore'], '焼くより、灯すほうが好きだったという魔術師'), fangman: kin(140, 9, [16, 9, 13, 8, 6, 12], [5, 2, 4, 2, 1, 4], 'fist', ['swift', 'tough', 'lore'], '強い者に従う、という教えにだけは忠実な戦士'),
};
export const STAT_ORDER: Stat[] = ['str', 'skl', 'spd', 'mnd', 'mag', 'vit']; export const skillWords = (foe: string) => kindsFor(foe).map((x) => KINDS[x].name).join('・');

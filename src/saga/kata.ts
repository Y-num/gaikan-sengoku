/** 型。つないだ技の並びが決まった形になると、名前がついて強くなる。1行足せば、型が1つ増える */
import type { Elem, Kind } from './types';
import { ELEMS, isArms, isElem } from './kinds';

/** つないだ技の1つ。lv はリールの目 */
export interface Step { who: string; kind: Kind; lv: number }
export interface Kata { id: string; name: string; how: string; /** リールの目しだいで決まる */ eye?: true; test: (x: Step[], weak: Set<Elem>) => boolean; dmg?: number; crit?: number; lp?: number; /** つないだ者のHPを、割合でもどす */ heal?: number }
const kinds = (x: Step[]) => new Set(x.map((s) => s.kind)).size; const born = (a: Kind, b: Kind) => isElem(a) && isElem(b) && ELEMS[(ELEMS.indexOf(a) + 1) % 5] === b; const pairs = (x: Step[], f: (a: Step, b: Step) => boolean) => x.slice(1).every((s, i) => f(x[i]!, s));
export const KATA: Kata[] = [
  { id: 'trio', name: '三つ巴', how: 'ちがう武器を3種類以上つなぐ', test: (x) => new Set(x.filter((s) => isArms(s.kind)).map((s) => s.kind)).size >= 3, lp: 9 },
  { id: 'one', name: '一意専心', how: '同じ技能だけを3つ以上つなぐ', test: (x) => x.length >= 3 && kinds(x) === 1, crit: 22 },
  { id: 'spellblade', name: '術剣一体', how: '武器と術を交互に3つ以上つなぐ', test: (x) => x.length >= 3 && pairs(x, (a, b) => isElem(a.kind) !== isElem(b.kind)), dmg: 16 },
  { id: 'born', name: '五行相生', how: '術を「木→火→土→金→水→木」の順に2つ以上つなぐ', test: (x) => x.length >= 2 && pairs(x, (a, b) => born(a.kind, b.kind)), dmg: 26 },
  { id: 'weak', name: '急所突き', how: '3つ以上つなぎ、最後を弱点の術でしめる', test: (x, weak) => { const k = x[x.length - 1]!.kind; return x.length >= 3 && isElem(k) && weak.has(k); }, dmg: 18, lp: 5 },
  { id: 'echo', name: '山びこ', how: '2人だけで交互に4つ以上つなぐ', test: (x) => x.length >= 4 && new Set(x.map((s) => s.who)).size === 2 && pairs(x, (a, b) => a.who !== b.who), heal: 7 },
  { id: 'crowd', name: '総がかり', how: '4人以上で、1人1つずつつなぐ', test: (x) => x.length >= 4 && new Set(x.map((s) => s.who)).size === x.length, dmg: 12, lp: 4 },
  { id: 'five', name: '五月雨', how: '5つすべてをつなぐ', test: (x) => x.length >= 5, dmg: 12, crit: 8 },
  { id: 'rise', name: '昇り竜', how: 'リールの目が、上がりつづける（3つ以上）', eye: true, test: (x) => x.length >= 3 && pairs(x, (a, b) => b.lv > a.lv), dmg: 28 },
  { id: 'fall', name: '落ち葉', how: 'リールの目が、下がりつづける（3つ以上）', eye: true, test: (x) => x.length >= 3 && pairs(x, (a, b) => b.lv < a.lv), heal: 12 },
  { id: 'even', name: 'ぞろ目', how: '同じ目を3つ以上つなぐ', eye: true, test: (x) => x.length >= 3 && pairs(x, (a, b) => a.lv === b.lv), crit: 25, dmg: 8 },
  { id: 'glory', name: '天衣無縫', how: '目がすべて4以上（3つ以上）', eye: true, test: (x) => x.length >= 3 && x.every((s) => s.lv >= 4), dmg: 22, lp: 8 },
];
export const KATA_OF: Record<string, Kata> = Object.fromEntries(KATA.map((k) => [k.id, k]));
export const kataOf = (x: Step[], weak: Set<Elem>) => (x.length < 2 ? [] : KATA.filter((k) => k.test(x, weak)));
/** 目を止める前にわかる型 */
export const foresee = (x: Omit<Step, 'lv'>[], weak: Set<Elem>) => (x.length < 2 ? [] : KATA.filter((k) => !k.eye && k.test(x.map((s) => ({ ...s, lv: 0 })), weak)));
export const gainOf = (k: Kata) => [k.dmg && `傷+${k.dmg}%`, k.crit && `会心+${k.crit}%`, k.lp && `LPを削る力+${k.lp}%`, k.heal && `HPが${k.heal}%もどる`].filter(Boolean).join('　');
/** 重なった型の合計 */
export const sumOf = (l: Kata[]) => ({ dmg: l.reduce((n, k) => n + (k.dmg ?? 0), 0), crit: l.reduce((n, k) => n + (k.crit ?? 0), 0), lp: l.reduce((n, k) => n + (k.lp ?? 0), 0), heal: l.reduce((n, k) => n + (k.heal ?? 0), 0) });

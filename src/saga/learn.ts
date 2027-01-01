/** スキルの身につけ方。使うほど熟練度がたまり、冒険を果たしたときに一定値を超えていれば身につく。
 *  ほかに、スキルブック（出来事・宝箱・主・店）、教わる、ひらめく、でも手に入る。身についたスキルは、パネルを替えても残る */
import type { Effect, Game, Grade, Kind, Member } from './types';
import { ALL_KINDS, ARMS, ELEMS, KINDS, isArms, isElem } from './kinds';
import { sheetOf, weaponOf, worth } from './grow';
import { WEAPON } from './goods';
import { FOES } from './foes';
import { present } from './crew';
import { PERSON, nameOf } from './people';
import { clamp, pick } from './rng';

export const KNOW_MAX = 5;
/** 次の段までに要る熟練度。武器と魔法は戦いでたくさん使うぶん、多く要る */
const STEP = [9, 20, 36, 58, 86]; const big = (k: Kind) => isArms(k) || isElem(k);
export const knows = (m: Member, k: Kind) => m.know[k] ?? 0;
export const needFor = (k: Kind, lv: number) => Math.round((STEP[lv] ?? Infinity) * (big(k) ? 2.5 : 1));
/** 冒険の判定1回でたまる熟練度。しくじりからも学ぶ */
const POINT: Record<Grade, number> = { great: 4, good: 3, miss: 2, bomb: 2 };
/** 旅の途中で熟練度が足りた知らせ。画面が取り出して見せる */
export const grasped: string[] = [];
/** 手に入れたばかりのスキルブック。画面が取り出して、誰が身につけるかを聞く */
export const taught: Kind[] = [];

export function practise(m: Member, k: Kind, n: number) {
  const lv = knows(m, k); if (lv >= KNOW_MAX || n <= 0) return; const need = needFor(k, lv); const was = m.prac[k] ?? 0; m.prac[k] = was + n;
  if (was < need && was + n >= need) grasped.push(`${nameOf(m.id)}は「${KINDS[k].name}」のこつをつかんだ。果たせば身につく`);
}
/** スキルを1回使った。grade がなければ、戦いで技を1つ放ったということ */
export function mark(m: Member, k: Kind, grade?: Grade) { m.used[k] = (m.used[k] ?? 0) + 1; practise(m, k, grade ? POINT[grade] * (big(k) ? 2 : 1) : 1); }
/** 身につける。段がいっぱいなら false */
export function learn(m: Member, k: Kind): boolean { const lv = knows(m, k); if (lv >= KNOW_MAX) return false; const was = sheetOf(m).max; m.know[k] = lv + 1; m.hp += Math.max(0, sheetOf(m).max - was); return true; }

/* ───── 冒険を果たしたとき ───── */
export interface Gain { who: string; k: Kind; lv: number }
export interface Near { who: string; k: Kind; have: number; need: number }
/** たまった熟練度をスキルに変える。残りは次の冒険へ持ちこす */
export function harvest(g: Game): { got: Gain[]; near: Near[] } {
  const got: Gain[] = []; const near: Near[] = [];
  for (const id of g.party) {
    const m = g.members[id]!; for (const k of ALL_KINDS) { while (knows(m, k) < KNOW_MAX && (m.prac[k] ?? 0) >= needFor(k, knows(m, k))) { m.prac[k]! -= needFor(k, knows(m, k)); learn(m, k); const old = got.find((x) => x.who === id && x.k === k); if (old) old.lv = knows(m, k); else got.push({ who: id, k, lv: knows(m, k) }); } if (!m.prac[k]) delete m.prac[k]; }
    near.push(...progress(m).filter((x) => m.used[x.k]).slice(0, 2));
  }
  return { got, near };
}
/** 熟練度のたまりぐあい。次の段に近い順 */
export const progress = (m: Member): Near[] => ALL_KINDS.flatMap((k) => { const have = m.prac[k] ?? 0; return have && knows(m, k) < KNOW_MAX ? [{ who: m.id, k, have, need: needFor(k, knows(m, k)) }] : []; }).sort((a, b) => b.have / b.need - a.have / a.need);

/* ───── 稽古と教え ───── */
const up = (g: Game) => g.party.map((id) => g.members[id]!).filter((m) => m.lp > 0 && present(g.trip, m.id));
/** その人らしいスキル。この旅でいちばん使ったもの。なければ、手にした武器 */
export function ownKind(g: Game, m: Member): Kind { const u = (Object.entries(m.used) as [Kind, number][]).filter(([k]) => knows(m, k) < KNOW_MAX).sort((a, b) => b[1] - a[1])[0]; if (u) return u[0]; const w = weaponOf(g, m.arms[0]); return w ? WEAPON[w.def]!.kind : 'fist'; }
/** 熟練度をためる効き目。who がなければ、いちばん得意な者。own は全員がそれぞれの得手を */
export function drill(g: Game, e: NonNullable<Effect['drill']>, rate = 1): string[] {
  const crew = up(g); const one = e.who ? crew.find((m) => m.id === e.who) : undefined; const kindOf = e.k; const list = kindOf === 'own' ? (one ? [one] : crew).map((m) => ({ m, k: ownKind(g, m) })) : [{ m: one ?? bestPupil(g, kindOf), k: kindOf }];
  return list.map(({ m, k }) => { const lv = knows(m, k); if (lv >= KNOW_MAX) return `${nameOf(m.id)}の「${KINDS[k].name}」は、もうきわめている`; const n = Math.max(1, Math.round(e.n * rate * (big(k) ? 2.5 : 1))); practise(m, k, n); const rest = needFor(k, lv) - m.prac[k]!; return `${nameOf(m.id)}の「${KINDS[k].name}」の熟練度+${n}${rest > 0 ? `（あと${rest}）` : '（果たせば身につく）'}`; });
}
/** スキルブックを身につけさせると、いちばん隊のためになる者 */
export function bestPupil(g: Game, k: Kind): Member {
  const v = (m: Member) => { const o = { ...m, know: { ...m.know, [k]: Math.min(KNOW_MAX, knows(m, k) + 1) } }; return worth(o, o.board) - worth(m, m.board) + (isArms(k) ? 0 : (sheetOf(m).skills[k] ?? 0) * 0.6 + PERSON[m.id]!.apt[KINDS[k].stat] * 0.3) - (knows(m, k) >= KNOW_MAX ? 99 : 0); };
  return [...up(g)].sort((a, b) => v(b) - v(a))[0] ?? g.members[g.hero]!;
}

/* ───── スキルブック ───── */
export function addBook(g: Game, k: Kind) { g.books.push(k); taught.push(k); }
export const anyKind = () => pick(ALL_KINDS);
/** スキルブックを1つ使い、選んだ者が身につける */
export function readBook(g: Game, k: Kind, who: string): boolean { const i = g.books.indexOf(k); const m = g.members[who]; if (i < 0 || !m || !learn(m, k)) return false; g.books.splice(i, 1); return true; }

/* ───── 敵の技 ───── */
/** その敵から盗めるスキル */
export function foeKind(id: string): Kind { const f = FOES[id]!; const arms = f.fig.split(':')[2] as Kind; if ((ARMS as Kind[]).includes(arms)) return arms; const el = ELEMS.find((e) => f.acts.some((a) => a.fx === e)); return el ?? (f.sort === 'beast' ? 'swift' : f.sort === 'man' ? 'fist' : 'focus'); }

/** 言葉からスキルを読む */
const SAID: [Kind, RegExp][] = [['dagger', /短剣|ダガー|小刀|ナイフ|短刀/], ['heavy', /槌|ハンマー|盾|斧|棍棒|重撃/], ['spear', /槍/], ['bow', /弓|射撃/], ['fist', /体術|拳|素手|格闘|武術|柔術|相撲|蹴り/], ['sword', /剣|ソード|刀|居合|太刀/], ['lock', /鍵|錠|解錠/], ['trap', /罠|わな/], ['eye', /目利き|鑑定|見抜/], ['climb', /登攀|登り|木登り|崖/], ['swim', /水渡り|泳|水練|船|舟/], ['sneak', /忍|隠密|隠れ身|足音/], ['talk', /話術|交渉|話し方|口のきき|値切り/], ['lore', /地読み|探索|地図|地理|星の読|道の読/], ['aid', /手当て|治療|医術|薬|料理|看護/], ['build', /工作|クラフト|大工|鍛冶|物作り|ものづくり|建築|裁縫|機織/], ['fire', /火の|火魔法|炎|火術/], ['water', /水の術|水魔法|水術|氷/], ['earth', /土の|土魔法|土術|岩の/], ['metal', /雷|稲妻|電撃|金の術|金術|鉄の術/], ['wood', /風の|風魔法|木の術|木術|草の術|つるの/], ['tough', /頑健|受け身|体力|我慢|体づくり/], ['swift', /俊足|走り|足の速|身のこなし|かわし/], ['focus', /集中|瞑想|精神|座禅|心の/]];
export const saidKind = (s: string): Kind | null => SAID.find(([, re]) => re.test(s))?.[0] ?? null;

/** セーブから読んだ段と熟練度を確かめる */
export const readKinds = (x: unknown, hi: number): Partial<Record<Kind, number>> => (typeof x !== 'object' || x === null ? {} : Object.fromEntries(ALL_KINDS.flatMap((k) => { const n = (x as Record<string, unknown>)[k]; return typeof n === 'number' && Number.isFinite(n) && n > 0 ? [[k, clamp(Math.floor(n), 1, hi)]] : []; })));
export const readBooks = (x: unknown): Kind[] => (Array.isArray(x) ? x : []).filter((k): k is Kind => (ALL_KINDS as unknown[]).includes(k)).slice(0, 60);

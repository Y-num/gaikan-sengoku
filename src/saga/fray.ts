/** 戦いの自由入力。「ノアがかばい、全員で右の狼を攻める」のような文を、行動の並びに直す */
import type { Battle, Fighter, Game, Plan } from './types';
import { ARTS } from './arts';
import { ACTS, side } from './fight';
import { PROPS, WHIMS } from './secret';
import { FORMS, MOVES } from './tactics';
import { artsFor, weaponOf } from './grow';
import { WEAPON } from './goods';
import { isElem } from './kinds';
import { aimOf, advise, duosOf, heatOf, movesFor, nameOfAct, soloOf, ultsOf, type Pickable } from './ploy';
import { nameOf } from './people';

export interface Orders { plan: Plan[]; form: string | null; said: string; ok: boolean }
const ALL = /全員|みんな|皆で|全軍|総がかり|総攻撃/; const WIDE = /全体|まとめて|すべての敵|全部の敵|敵全|一掃|なぎ払/;
const NOT = /(ない|ずに|ません|やめ|せず)/;
const ELEM_RE: [string, RegExp][] = [['fire', /火|炎|焼|燃|ファイア/], ['metal', /雷|電気|稲妻|サンダー/], ['water', /水|濡ら|凍|氷|雨/], ['wood', /風|嵐|竜巻/], ['earth', /土|地面|大地|石の/]];
const ARM_RE: [string, RegExp][] = [['sword', /剣|斬/], ['spear', /槍|突/], ['heavy', /槌|ハンマー|盾で|叩|たた/], ['dagger', /短剣|ナイフ|刺/], ['bow', /弓|矢|射/], ['fist', /拳|素手|殴|蹴|けり|なぐ/]];
const HIT = /攻撃|攻め|倒|やっつけ|たたか|戦|襲|斬|突|叩|たた|刺|射|撃|殴|なぐ|蹴|狙|ねら|仕留|とどめ/; const HEAL = /回復|なお|治|癒|いや/; const ULT = /切り札|必殺|奥の手|とっておき|大技|本気|最強/; const DUO = /合体|協力|ふたりで|二人で|2人で|力を合わせ|一緒に|いっしょに/;
const short = (n: string) => n.replace(/[A-E]$/, '');
/** 文の中の位置。書いた順に並べるために使う */
const where = (t: string, n: string) => t.indexOf(n);

export function readOrders(g: Game, b: Battle, text: string, have: Plan[], focus: string | null, cur: string | null): Orders {
  const t0 = text.trim().replace(/\s+/g, ''); const al = side(b, 'ally').filter((f) => !f.ail.stun); const foes = side(b, 'foe'); const plan = [...have]; const out: string[] = []; let form: string | null = null; const name = (f: Fighter) => nameOf(f.ref);
  if (!t0 || !al.length || !foes.length) return { plan, form, said: '', ok: false };
  const parts = t0.split(/[、。，．！!？?\n]|それから|そして|そのあと|その後|つぎに|次に|(?<=て)から/).filter(Boolean); let aim = foes.find((f) => f.uid === focus) ?? foes[0]!; let last: Fighter[] = []; let no = '';
  const add = (f: Fighter, x: Pickable, to: string) => { if (plan.length >= ACTS) { no ||= 'もう5つ決まっている'; return false; } const a = ARTS[x.art]; if (a?.heat && heatOf(plan) + a.heat > b.heat) { no ||= `「${a.name}」には、闘志が足りない`; return false; } plan.push({ who: f.uid, art: x.art, weapon: x.weapon, target: to, ...(x.mate ? { mate: x.mate } : {}) }); out.push(`${name(f)}：${nameOfAct(x.art)}`); return true; };
  for (const part of parts) {
    if (NOT.test(part) && !/かもしれない|しかない/.test(part)) { no ||= `「${part}」は、しないことにした`; continue; }
    const thing = PROPS.find((x) => b.props.includes(x.id) && !plan.some((p) => p.art === x.id) && (part.includes(x.name) || x.re.test(part))); const fm = FORMS.find((x) => part.includes(x.name) || (!thing && x.re.test(part))); const named = al.filter((f) => part.includes(name(f))).sort((x, y) => where(part, name(x)) - where(part, name(y)));
    const foe = foes.find((f) => part.includes(f.name)) ?? foes.find((f) => part.includes(short(f.name))) ?? (/弱って|弱った敵|虫の息|瀕死/.test(part) ? [...foes].sort((x, y) => x.hp - y.hp)[0] : /強い敵|親玉|ボス|主を|大将|頭を/.test(part) ? [...foes].sort((x, y) => y.max - x.max)[0] : undefined); if (foe) aim = foe;
    if (fm) { form = fm.id; out.push(`陣形：${fm.name}`); if (!HIT.test(part) && !named.length) continue; }
    // 「ノアをかばう」のノアは、助けられる側。それ以外の名は、動く側
    const obj = named.find((f) => new RegExp(`${name(f)}(を|に|へ)`).test(part)); const subj = named.filter((f) => f !== obj); const whole = ALL.test(part);
    const crew = subj.length ? subj : whole ? al : last.length && !named.length && part !== parts[0] ? last : []; const me = al.find((f) => f.uid === cur) ?? al[0]!; const free = (fs: Fighter[]) => [...fs].sort((x, y) => plan.filter((p) => p.who === x.uid).length - plan.filter((p) => p.who === y.uid).length);
    const any = crew.length ? crew : free(al.filter((f) => f !== obj)).sort((x, y) => Number(y === me) - Number(x === me)); const team = any.length ? any : al; if (subj.length) last = subj; const many = whole || subj.length > 1;
    // 技の名前がそのまま書かれている
    const spelled = team.flatMap((f) => [...artsFor(g, g.members[f.ref]!), ...soloOf(g, b, f).filter((x) => !plan.some((p) => p.who === f.uid && p.art === x.art)), ...ultsOf(g, f), ...duosOf(g, b, f)].filter((x) => part.includes(ARTS[x.art]!.name) || (ARTS[x.art]!.solo && /固有技|固有スキル|とっておき/.test(part))).map((x) => ({ f, x }))).sort((p, q) => ARTS[q.x.art]!.name.length - ARTS[p.x.art]!.name.length)[0];
    if (spelled) { add(spelled.f, spelled.x, ARTS[spelled.x.art]!.aid ? (obj ?? spelled.f).uid : aim.uid); continue; }
    const best = (f: Fighter, l: Pickable[]) => [...l].sort((x, y) => { const v = (p: Pickable) => { const a = ARTS[p.art]!; return a.power * a.hits * (WIDE.test(part) === !!a.all ? 1.6 : 1) * (1 + aimOf(g, b, { who: f.uid, art: p.art, ...(p.mate ? { mate: p.mate } : {}) }) * 0.12) * (1 + (WEAPON[weaponOf(g, p.weapon)?.def ?? '']?.power ?? 0) / 60); }; return v(y) - v(x); })[0];
    if (DUO.test(part)) { const c = team.map((f) => ({ f, x: best(f, duosOf(g, b, f).filter((x) => !subj.length || subj.length < 2 || subj.some((s) => s.uid === x.mate))) })).find((o) => o.x); if (c?.x) { add(c.f, c.x, ARTS[c.x.art]!.aid ? c.f.uid : aim.uid); continue; } no ||= '合体技を出せる組み合わせがない'; if (!HIT.test(part)) continue; }
    if (ULT.test(part)) { const c = team.map((f) => ({ f, x: best(f, ultsOf(g, f).filter((x) => HEAL.test(part) ? ARTS[x.art]!.aid : !ARTS[x.art]!.aid)) })).find((o) => o.x); if (c?.x) { add(c.f, c.x, ARTS[c.x.art]!.aid ? c.f.uid : aim.uid); continue; } }
    const heal = HEAL.test(part) ? team.map((f) => ({ f, x: artsFor(g, g.members[f.ref]!).filter((x) => ARTS[x.art]!.aid === 'heal').sort((x, y) => ARTS[y.art]!.power - ARTS[x.art]!.power)[0] })).find((o) => o.x) : undefined; const worn = [...side(b, 'ally')].sort((x, y) => x.hp / x.max - y.hp / y.max)[0]!; if (heal?.x) { add(heal.f, heal.x, (obj ?? worn).uid); continue; }
    if (thing) { add(team[0]!, { art: thing.id, weapon: null }, aim.uid); continue; }
    // 名前か言いまわしの合う行動。技能のない者は選べない
    const moves = (f: Fighter) => movesFor(g, b, f, plan).filter((v) => part.includes(v.name) || v.re.test(part) || (v.id === 'i:salve' && HEAL.test(part))); const list = team.map((f) => ({ f, v: moves(f).sort((x, y) => Number(part.includes(y.name)) - Number(part.includes(x.name)))[0] })).filter((o) => o.v); const go = list.filter((o) => !o.v!.no);
    if (go.length) { const to = (v: (typeof MOVES)[number], f: Fighter) => (v.to === 'foe' ? aim.uid : v.to === 'self' ? f.uid : (obj ?? (v.id === 'm:cover' ? side(b, 'ally').filter((x) => x !== f).sort((x, y) => x.hp / x.max - y.hp / y.max)[0] ?? f : worn)).uid); for (const o of many ? go : go.slice(0, 1)) add(o.f, { art: o.v!.id, weapon: null }, to(o.v!, o.f)); continue; } if (list.length) no ||= `${list[0]!.v!.name}：${list[0]!.v!.no}`;
    else { const lack = MOVES.find((v) => v.need && (part.includes(v.name) || v.re.test(part))); if (lack && !HIT.test(part)) { no ||= `「${lack.name}」のできる者がいない`; continue; } }
    // 属性か武器を名ざした攻撃
    const want = (ELEM_RE.find(([, r]) => r.test(part)) ?? ARM_RE.find(([, r]) => r.test(part)))?.[0]; const hits = (f: Fighter, k?: string) => artsFor(g, g.members[f.ref]!).filter((x) => !ARTS[x.art]!.aid && (!k || ARTS[x.art]!.kind === k)); const cast = want ? team.filter((f) => hits(f, want).length) : []; const whim = WHIMS.find((x) => x.re.test(part) && !b.tried.includes(x.id) && !plan.some((p) => p.art === x.id)); const plain = HIT.test(part);
    if (cast.length && (isElem(want as never) || plain)) { for (const f of many ? cast : cast.slice(0, 1)) add(f, best(f, hits(f, want))!, aim.uid); continue; }
    if (whim && !(plain && many)) { add(team[0]!, { art: whim.id, weapon: null }, aim.uid); continue; }
    if (plain || (foe && !fm)) { for (const f of many ? team : team.slice(0, 1)) { const x = best(f, hits(f)); if (x) add(f, x, aim.uid); } continue; }
    if (/まかせ|任せ|好きに|適当/.test(part)) { const l = advise(g, b, plan); for (const p of l.slice(plan.length)) plan.push(p); out.push('あとは、おまかせ'); continue; }
    if (whim) { add(team[0]!, { art: whim.id, weapon: null }, aim.uid); continue; } if (!fm) no ||= `「${part}」は、どう動けばいいか読みとれない`;
  }
  return { plan, form, said: [out.join('　'), no].filter(Boolean).join('\n'), ok: plan.length > have.length || form !== null };
}

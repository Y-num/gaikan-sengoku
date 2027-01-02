/** 戦いで選べる手を並べ、技ではない行動を行う */
import type { Battle, BattleEvent, Fighter, Game, ItemId, Kind, Member, Plan } from './types';
import { ARTS, type Art } from './arts';
import { AIL, ACTS, BAD, charging, find, intents, settle, side, suggest, warm } from './fight';
import { DUOS, HEART_ARTS, PROPS, ULTS } from './secret';
import { pairUp } from './heart';
import { MOVE, MOVES, weakOf, type Move } from './tactics';
import { WEAPON, ITEMS } from './goods';
import { sheetOf } from './grow';
import { topOf } from './gear';
import { ELEM, isArms, isElem } from './kinds';
import { pierce } from './traits';
import { soloArt } from './paths';
import { CAP, LORD, fallBack } from './edge';
import { GEM, loreOf } from './dark';
import { catchGem, gemBar, gemRate } from './gem';
import { chance, clamp, pick } from './rng';

const memberOf = (g: Game, f: Fighter) => g.members[f.ref]!;
const skillOf = (m: Member, k: Kind) => sheetOf(m).skills[k] ?? 0;
/** その種類の技を出せるか。武器なら、手に持っている物を返す */
function grip(g: Game, m: Member, k: Kind): { weapon: number | null } | null {
  if (isElem(k)) return skillOf(m, k) >= 1 ? { weapon: null } : null; if (k === 'fist') return skillOf(m, k) >= 1 || !m.arms.some((id) => g.weapons.some((w) => w.id === id)) ? { weapon: m.arms.find((id) => { const w = g.weapons.find((x) => x.id === id); return !!w && WEAPON[w.def]!.kind === 'fist'; }) ?? null } : null;
  if (!isArms(k)) return null; const id = m.arms.find((x) => { const w = g.weapons.find((y) => y.id === x); return !!w && WEAPON[w.def]!.kind === k; }); return id === undefined ? null : { weapon: id };
}
export interface Pickable { art: string; weapon: number | null; mate?: string }
/** 切り札。得意な順に3つまで */
export const ultsOf = (g: Game, f: Fighter): Pickable[] => { const m = memberOf(g, f); return ULTS.flatMap((u) => { const h = grip(g, m, u.kind); return h ? [{ art: u.id, weapon: h.weapon, n: skillOf(m, u.kind) }] : []; }).sort((a, b) => b.n - a.n).slice(0, 3).map(({ art, weapon }) => ({ art, weapon })); };
/** 本人の物語を果たした者の固有技。武器を選ばず、1つの戦いで1度だけ */
export const soloOf = (g: Game, b: Battle, f: Fighter): Pickable[] => { const m = memberOf(g, f); const a = soloArt(m); if (!a || b.tried.includes(`${a.id}:${f.uid}`)) return []; const held = m.arms.find((id) => g.weapons.some((w) => w.id === id)) ?? null; return [{ art: a.id, weapon: isElem(a.kind) ? null : grip(g, m, a.kind)?.weapon ?? held }]; };
/** いまの顔ぶれで出せる合体技 */
export const duosOf = (g: Game, b: Battle, f: Fighter): Pickable[] => { const m = memberOf(g, f); const pals = side(b, 'ally').filter((x) => x !== f && !x.ail.stun); const love = pals.flatMap((x): Pickable[] => { const st = pairUp(g, f.ref, x.ref); const held = m.arms.find((id) => g.weapons.some((w) => w.id === id)) ?? null; return !st ? [] : [{ art: HEART_ARTS.lover.id, weapon: null, mate: x.uid }, ...(st === 'wed' ? [{ art: HEART_ARTS.wed.id, weapon: held, mate: x.uid }] : [])]; }).filter((x, i, l) => l.findIndex((y) => y.art === x.art) === i); return [...love, ...DUOS.flatMap((d) => { const pair = (a: Kind, c: Kind) => { const h = grip(g, m, a); if (!h || skillOf(m, a) < 1) return null; const p = pals.filter((x) => grip(g, memberOf(g, x), c) && skillOf(memberOf(g, x), c) >= 1).sort((x, y) => skillOf(memberOf(g, y), c) - skillOf(memberOf(g, x), c))[0]; return p ? { art: d.id, weapon: h.weapon, mate: p.uid } : null; }; const r = pair(d.kind, d.mate!) ?? pair(d.mate!, d.kind); return r ? [r] : []; })]; };
export const propsOf = (b: Battle): Pickable[] => b.props.map((id) => ({ art: id, weapon: null }));
/** リールの腕前。合体技は、ふたりのうち得意なほうで止める */
export const aimOf = (g: Game, b: Battle, p: Pick<Plan, 'who' | 'art' | 'mate'>): number => { const a = ARTS[p.art]!; const m = memberOf(g, find(b, p.who)); const n = skillOf(m, a.kind); if (!p.mate || !a.mate) return n; const o = memberOf(g, find(b, p.mate)); if (p.art.startsWith('h:')) /* 恋仲の技は、ふたりのいちばんの腕で止める */ return Math.max(...[m, o].flatMap((x) => Object.values(sheetOf(x).skills)), 1); return Math.max(n, skillOf(m, a.mate), skillOf(o, a.kind), skillOf(o, a.mate)); };
export const heatOf = (plan: Plan[]) => plan.reduce((n, p) => n + (ARTS[p.art]?.heat ?? 0), 0);
export const nameOfAct = (id: string) => ARTS[id]?.name ?? MOVE[id]?.name ?? id;
const itemOf = (id: string) => (id.startsWith('i:') ? (id.slice(2) as ItemId) : null);

/** その行動をいま選べるか。選べないときは理由 */
export function movesFor(g: Game, b: Battle, f: Fighter, plan: Plan[], at: string | null = null): (Move & { no: string | null; left?: number })[] {
  const m = memberOf(g, f); return MOVES.flatMap((v) => {
    const it = itemOf(v.id); if (it) { const left = g.bag[it] - plan.filter((p) => p.art === v.id).length; if (!g.bag[it]) return []; return [{ ...v, left, no: left <= 0 ? 'もうない' : it === 'smoke' && b.boss ? '逃げられない' : null }]; }
    if (v.id === 'm:gem') { if (loreOf(g) < 1) return []; const l = side(b, 'foe'); const x = l.find((q) => q.uid === at) ?? l[0]; const no = x ? gemBar(g, x) : '相手がいない'; return [{ ...v, desc: x && !no ? `${x.name}　${Math.round(gemRate(g, m, x) * 100)}%` : v.desc, no: no ?? (plan.some((p) => p.who === f.uid && p.art === v.id) ? 'このターンは選んだ' : null) }]; }
    if (v.need && !v.need.some((k) => skillOf(m, k) >= 1)) return []; const used = plan.some((p) => p.who === f.uid && p.art === v.id); return [{ ...v, ...(v.id === 'm:flee' ? { desc: `${v.desc}　${Math.round(fleeRate(g, b, f) * 100)}%` } : {}), no: v.once && (b.tried.includes(`${v.id}:${f.uid}`) || used) ? 'もう使った' : used ? 'このターンは選んだ' : v.id === 'm:cover' && side(b, 'ally').length < 2 ? '相手がいない' : null }];
  });
}
/** 退ける見込み。足の速さと忍び足で上がる */
export const fleeRate = (g: Game, b: Battle, f: Fighter) => { const l = side(b, 'foe'); const spd = l.reduce((s, x) => s + x.stats.spd, 0) / Math.max(1, l.length); return clamp(0.6 + (f.stats.spd - spd) / 40 + skillOf(memberOf(g, f), 'sneak') * 0.07 + (l.every((x) => x.ail.stun) ? 0.35 : 0) - (b.boss ? 0.08 : 0), 0.25, 0.97); };
/** 技ではない行動を行う */
export function deed(g: Game, b: Battle, p: Plan): BattleEvent[] {
  const out: BattleEvent[] = []; const f = find(b, p.who); const v = MOVE[p.art]; if (!v || f.out || f.ail.stun) return out; const m = memberOf(g, f); const sk = Math.max(0, ...(v.need ?? []).map((k) => skillOf(m, k))); if (!b.tal.who.includes(f.uid)) b.tal.who.push(f.uid); if (v.once) b.tried.push(`${v.id}:${f.uid}`);
  let to = find(b, p.target); if (v.to === 'self') to = f; if (v.to === 'ally' && (!to || to.out || to.side !== 'ally')) to = f; if (v.to === 'foe' && (!to || to.out || to.side !== 'foe')) { const l = side(b, 'foe'); if (!l.length) return out; to = l[0]!; }
  const note = (x: Fighter, text: string, tell: string, fx?: string) => out.push({ t: 'note', uid: x.uid, text, tell, ...(fx ? { fx } : {}) }); const on = (x: Fighter, a: keyof typeof AIL, n: number) => { x.ail[a] = Math.max(x.ail[a] ?? 0, n); out.push({ t: 'ail', uid: x.uid, ail: a, on: true }); }; const heal = (x: Fighter, n: number) => { const h = Math.min(x.max - x.hp, Math.round(n)); if (h > 0) { x.hp += h; out.push({ t: 'heal', uid: x.uid, hp: x.hp, n: h }); } };
  const clean = (x: Fighter) => { for (const a of BAD) if (x.ail[a]) { delete x.ail[a]; out.push({ t: 'ail', uid: x.uid, ail: a, on: false }); } };
  switch (p.art) {
    case 'm:brace': note(f, '身構える', `${f.name}は身構えた`); on(f, 'brace', 1); warm(b, 4); break;
    case 'm:charge': note(f, '力をためる', `${f.name}は力をためている`, 'fire'); on(f, 'focus', 3); break;
    case 'm:cover': if (to === f) { note(f, '身構える', `${f.name}は身構えた`); on(f, 'brace', 1); } else { f.cover = to.uid; note(f, `${to.name}をかばう`, `${f.name}が${to.name}の前に立った`); warm(b, 4); } break;
    case 'm:bait': note(f, '挑発', `${f.name}が敵の目を引きつけた`, 'charm'); on(f, 'bait', 1); warm(b, 4); break;
    case 'm:flee': if (chance(fleeRate(g, b, f))) { note(f, '退く', `${f.name}の合図で、隊は後ろへ下がった`, 'wood'); b.result = 'flee'; b.back = true; } else note(f, '回りこまれた', '敵に回りこまれ、退けなかった'); break;
    case 'm:cheer': warm(b, 13 + sk * 3); note(f, '声をかける', `${f.name}の声で、闘志が上がった`, 'heal'); break;
    case 'm:mend': note(to, '手当て', `${f.name}が${to === f ? '自分' : to.name}を手当てした`); heal(to, to.max * (0.16 + sk * 0.04)); clean(to); break;
    case 'm:probe': on(to, 'mark', 2 + Math.ceil(sk / 2)); note(to, '急所', `${to.name}の急所が見えた`, 'pierce'); break;
    case 'm:feint': { const i = to.next?.findIndex((x) => !x.big) ?? -1; if (i >= 0 && chance(clamp((to.boss ? 0.35 : 0.6) + sk * 0.07, 0, 0.95))) { to.next!.splice(i, 1); const c = b.cuts.findIndex((x) => x.uid === to.uid); if (c >= 0) b.cuts.splice(c, 1); note(to, 'よそ見', `${to.name}の手が1つ減った`, 'charm'); } else note(to, '気づかれた', `${to.name}は気をそらさなかった`); break; }
    case 'm:steal': { if (to.robbed) { note(to, 'からっぽ', `${to.name}はもう何も持っていない`); break; } if (chance(clamp((to.boss ? 0.25 : 0.45) + sk * 0.08, 0, 0.92))) { to.robbed = true; b.tal.stole += 1; const id: ItemId = to.boss ? pick(['elixir', 'elixir', 'smoke', 'whet'] as const) : pick(['salve', 'salve', 'whet', 'iron', 'log', 'cloth', 'food', 'smoke', 'rope'] as const); g.bag[id] += 1; note(to, `${ITEMS[id].name}を盗んだ`, `${f.name}が${ITEMS[id].name}を盗んだ`, 'metal'); } else note(to, '失敗', `${f.name}の手は空をつかんだ`); break; }
    case 'm:gem': { const no = gemBar(g, to); if (no) { note(to, no, `${to.name}は結晶にならない`); break; } if (chance(gemRate(g, m, to))) { const k = catchGem(g, to); to.out = true; to.hp = 0; to.lp = 0; note(to, GEM[k].name, `${f.name}の手の中で、${to.name}が光に変わる`, 'water'); out.push({ t: 'out', uid: to.uid, gem: GEM[k].name }); warm(b, 8); } else note(to, '結ばない', `光は${to.name}の輪郭をなぞって、散った`, 'dark'); break; }
    case 'm:trap': b.traps.push((9 + Math.max(f.stats.skl, f.stats.mnd) * 1.9) * (1.3 + sk * 0.16)); note(f, '罠をしかけた', `${f.name}が足もとに罠をしかけた`, 'earth'); break;
    case 'm:high': on(f, 'high', 2); on(f, 'might', 2); note(f, '高い所へ', `${f.name}が高い所に立った`); break;
    case 'm:lore': { const w = weakOf(to) ?? pick(['fire', 'earth', 'metal', 'water', 'wood'] as const); b.elems[w] = Math.min(9, b.elems[w] + 2 + Math.ceil(sk / 2)); note(f, `${ELEM[w].name}の力`, `この場の${ELEM[w].name}の力が強まった`, w); break; }
    case 'm:craft': { const l = PROPS.filter((x) => !b.props.includes(x.id) && !b.tried.includes(x.id)); const x = l.length ? pick(l) : null; if (x) b.props.push(x.id); note(f, '仕掛けを組む', x ? `${f.name}が「${x.name}」を使えるようにした` : '使えそうな物がない', 'earth'); break; }
    default: {
      const it = itemOf(p.art); if (!it || g.bag[it] <= 0) { note(f, 'もうない', '使おうとした物は、もうなかった'); break; }
      if (it === 'salve') { g.bag.salve -= 1; note(to, 'ポーション', `${to.name}にポーションを使った`); heal(to, 60 + to.max * 0.15); } else if (it === 'elixir') { g.bag.elixir -= 1; to.lp = Math.min(to.maxLp, to.lp + 2); note(to, 'LP+2', `${to.name}のLPがもどった`, 'heal'); out.push({ t: 'heal', uid: to.uid, hp: to.hp, n: 0 }); }
      else if (it === 'whet') { const w = g.weapons.filter((x) => m.arms.includes(x.id)).sort((x, y) => x.dur / topOf(x) - y.dur / topOf(y))[0]; if (w) { g.bag.whet -= 1; w.dur = Math.min(topOf(w), w.dur + 15); note(f, '研いだ', `${f.name}が武器を研いだ`, 'metal'); } }
      else if (it === 'smoke') { if (b.boss) { note(f, '逃げられない', 'この相手からは逃げられない'); break; } g.bag.smoke -= 1; note(f, 'けむり玉', '煙にまぎれて離れた', 'dark'); b.result = 'flee'; }
    }
  }
  settle(g, b); return out;
}

/** 退いたあとの盤。倒した敵は消え、残りの敵は傷を負ったまま */
export function breakOff(g: Game, b: Battle): boolean {
  const k = g.trip!.tokens.find((x) => x.id === b.token); if (!k) return false; const foes = b.fighters.filter((f) => f.side === 'foe'); const left = foes.filter((f) => !f.out); k.foes = left.map((f) => f.ref); if (foes[0]!.out) delete k.elite; k.weak = false; k.hurt = 0; delete k.ail; delete k.more; k.hurt = Math.min(k.boss ? LORD : CAP, 1 - left.reduce((s, f) => s + f.hp / f.max, 0) / Math.max(1, left.length)); return fallBack(g, k);
}

/* ───── おまかせ ───── */
/** 敵のねらいに合う陣形 */
export function bestForm(b: Battle, plan: Plan[] = []): string {
  const foes = side(b, 'foe'); const al = side(b, 'ally'); if (al.length < 2) return foes.some(charging) ? 'circle' : 'line'; const see = foes.flatMap((f) => (f.ail.stun ? [] : intents(f).map((x) => ({ ...x, n: f.boss ? 2 : 1 })))); const big = see.find((x) => x.big); if (see.filter((x) => x.all).length >= 2 || big?.all) return 'spread'; const worn = al.some((f) => f.hp < f.max * 0.35); if (big || worn) return 'circle'; const arts = plan.map((p) => ARTS[p.art]).filter((a): a is Art => !!a); if (arts.length && arts.filter((a) => isElem(a.kind)).length / arts.length > 0.7) return 'choir'; return foes.length === 1 && foes[0]!.boss ? 'net' : 'wedge';
}
/** 切り札・地形・身構えまで含めた、おまかせの手 */
export function advise(g: Game, b: Battle, have: Plan[] = []): Plan[] {
  const out = suggest(g, b, have); const foes = side(b, 'foe'); const al = side(b, 'ally').filter((f) => !f.ail.stun); if (!foes.length || !al.length) return out; const hard = b.boss || foes.some((f) => f.elite) || foes.length >= 3; const aim = out.find((p) => ARTS[p.art] && !ARTS[p.art]!.aid)?.target ?? foes[0]!.uid; const swap = (who: string, x: Pickable) => { for (let i = out.length - 1; i >= have.length; i--) if (out[i]!.who === who && !ARTS[out[i]!.art]?.aid && !ARTS[out[i]!.art]?.heat && !ARTS[out[i]!.art]?.prop && !ARTS[out[i]!.art]?.solo) { out[i] = { who, art: x.art, weapon: x.weapon, target: aim, ...(x.mate ? { mate: x.mate } : {}) }; return true; } return false; };
  const score = (x: Pickable) => { const a = ARTS[x.art]!; return a.aid ? 0 : a.power * a.hits * (a.all ? 1 + Math.min(3, foes.length) * 0.3 : 1) * (weakOf(find(b, aim)) === a.kind ? 1.4 : 1) * pierce(find(b, aim), a, weakOf(find(b, aim)) === a.kind).rate + a.lp * 0.15; };
  const left = b.heat - heatOf(out); if (hard || b.heat >= 85) { const c = al.flatMap((f) => [...ultsOf(g, f), ...duosOf(g, b, f)].map((x) => ({ f, x, v: score(x) / (ARTS[x.art]!.mate ? 0.85 : 1) }))).filter((o) => o.v > 0 && ARTS[o.x.art]!.heat! <= left).sort((p, q) => q.v - p.v); for (const o of c) if (swap(o.f.uid, o.x)) break; }
  if (hard && !have.length && !out.some((p) => ARTS[p.art]?.prop)) { const o = propsOf(b).map((x) => ({ x, v: score(x) })).sort((p, q) => q.v - p.v)[0]; const f = [...al].sort((x, y) => y.stats.str + y.stats.mag - x.stats.str - x.stats.mag)[0]!; if (o) swap(f.uid, o.x); }
  // 固有技は、手ごわい相手に出しおしまない。味方を助ける技は、傷ついた者がいるときに使う
  if (hard) for (const f of al) { const x = soloOf(g, b, f)[0]; if (!x || out.some((p) => p.art === x.art && p.who === f.uid)) continue; const a = ARTS[x.art]!; if (a.aid && !(b.fighters.some((y) => y.side === 'ally' && (y.out && a.rise)) || al.some((y) => y.hp < y.max * 0.55) || foes.some(charging))) continue; if (swap(f.uid, x)) { if (a.aid) out.find((p) => p.art === x.art)!.target = f.uid; break; } }
  const low = al.find((f) => f.ref === g.hero && f.hp < f.max * 0.3); if (low && al.length === 1 && foes.some(charging) && !have.length) out[0] = { who: low.uid, art: 'm:brace', weapon: null, target: low.uid };
  return out.slice(0, ACTS);
}

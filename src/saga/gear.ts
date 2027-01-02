/** 装備のゆらぎ。同じ名の品でも、希少度・出来・長持ち・効果が毎回ちがう。効果はパネルの付加効果とタレントにも使う */
import type { Ail, Elem, Game, Kind, Member, Mod, Stat, Weapon } from './types';
import { pathMods } from './paths';
import { ALL_KINDS, CRAFTS, ELEM, ELEMS, KINDS, STAT, STATS, isArms } from './kinds';
import { WEAPON, WEAPONS, type WeaponDef } from './goods';
import { chance, clamp, pick, rnd } from './rng';
import { prideMods, wareMods } from './wares';
import { curioMods, type Holder } from './curios';
import { farMods } from './sites';
import { bondMods } from './bonds';
import { darkMods } from './dark';
import { RECIPE, RECIPES, keyOf } from './weave';
import { MISS, PART, ROADS, ROAD_AT, type Part, type Road, type Step } from './parts';

export const RARITY = [{ name: '並', color: '#a9adb8' }, { name: '良品', color: '#7fc28a' }, { name: '稀品', color: '#6fa9e6' }, { name: '秘宝', color: '#b98af0' }, { name: '伝説', color: '#f2a24a' }] as const;
export const RAR_MAX = RARITY.length - 1;

/* ───── 効果 ───── */
/** 付く所。w=武器 a=防具 c=飾り p=パネルの付加効果 */
type On = 'w' | 'a' | 'c' | 'p';
export interface ModDef {
  id: string; /** 名の頭につく言葉 */ pre: string; text: (n: number) => string;
  /** 手ごわさ1での幅と、1上がるごとの伸び */
  lo: number; hi: number; up: number; on: string; w: number; from: number;
  /** 武器に付いたとき、その武器を振るった時だけ効く */
  local?: boolean;
  /** 1あたりの値打ち。おすすめを選ぶめやす */
  worth: number;
}
const sign = (n: number) => (n > 0 ? `+${n}` : `−${-n}`);
const pct = (s: string) => (n: number) => `${s}${sign(n)}%`;
const d = (id: string, pre: string, text: ModDef['text'], lo: number, hi: number, up: number, on: string, w: number, from: number, worth: number, local = false): ModDef => ({ id, pre, text, lo, hi, up, on, w, from, worth, ...(local ? { local } : {}) });
const STAT_PRE: Record<Stat, string> = { str: '剛力の', skl: '器用な', spd: '疾風の', mnd: '澄んだ', mag: '魔力の', vit: '不動の' };
const SKILL_PRE: Record<Kind, string> = { sword: '剣士の', spear: '槍兵の', heavy: '破壊の', dagger: '暗殺者の', bow: '射手の', fist: '格闘家の', lock: '盗賊の', trap: '罠師の', eye: '鑑定の', climb: '山猫の', swim: '船頭の', sneak: '密偵の', talk: '詩人の', lore: '探索者の', aid: '治癒士の', build: '職人の', fire: '火炎の', earth: '大地の', metal: '雷鳴の', water: '清流の', wood: '旋風の', tough: '頑丈な', swift: '早足の', focus: '瞑想の' };
const ELEM_PRE: Record<Elem, string> = { fire: '燃える', earth: '岩の', metal: 'しびれる', water: '濡れた', wood: '風まとう' };
const SORT = { beast: ['獣狩りの', '獣'], man: ['傭兵の', '人'], dead: ['聖なる', '死者'], spirit: ['退魔の', '霊'] } as const;
export const MODS: ModDef[] = [
  ...STATS.map((s) => d(s, STAT_PRE[s], (n) => `${STAT[s].name}${sign(n)}`, 2, 4, 0.6, 'wacp', 5, 0, 1.7)),
  d('hp', '命の', (n) => `最大HP${sign(n)}`, 10, 20, 5, 'acp', 12, 0, 0.13),
  d('lpmax', '宿命の', (n) => `最大LP${sign(n)}`, 1, 1, 0, 'c', 3, 3, 9),
  ...ALL_KINDS.map((k) => d(`k:${k}`, SKILL_PRE[k], (n) => `${KINDS[k].name}のスキル${sign(n)}`, 1, 1, 0, isArms(k) ? 'cw' : CRAFTS.includes(k as never) ? 'acp' : 'cp', isArms(k) ? 1 : CRAFTS.includes(k as never) ? 3 : 1.6, 0, 4)),
  d('dmg', '鋭い', pct('与える傷'), 6, 13, 1.1, 'wcp', 12, 0, 0.55, true),
  ...ELEMS.map((e) => d(`e:${e}`, ELEM_PRE[e], (n) => `${ELEM[e].name}をまとう　傷${sign(n)}%`, 8, 17, 1.2, 'w', 4, 0, 0.55, true)),
  ...(Object.keys(SORT) as (keyof typeof SORT)[]).map((s) => d(`s:${s}`, SORT[s][0], (n) => `${SORT[s][1]}への傷${sign(n)}%`, 18, 34, 2.4, 'w', 3, 0, 0.17, true)),
  d('lp', '骨を断つ', pct('LPを削る力'), 6, 14, 0.9, 'w', 9, 0, 0.6, true), d('link', '絆の', pct('連携2手目からの傷'), 7, 15, 1.2, 'wcp', 9, 0, 0.42, true),
  d('crit', '研ぎすました', pct('クリティカル'), 5, 12, 0.9, 'wcp', 9, 0, 0.6, true), d('drain', '血吸いの', (n) => `与えた傷の${n}%を吸う`, 3, 7, 0.4, 'w', 6, 1, 1, true),
  d('first', '先駆けの', pct('1ターン目の傷'), 16, 28, 2, 'wc', 6, 0, 0.17, true), d('end', 'とどめの', pct('HP4割以下の敵への傷'), 14, 28, 2, 'wc', 6, 0, 0.2, true),
  d('a:poison', '毒ぬりの', (n) => `${n}%で毒`, 10, 20, 1.4, 'w', 4, 0, 0.3, true), d('a:soft', '鎧割りの', (n) => `${n}%で守り低下`, 10, 20, 1.4, 'w', 4, 0, 0.36, true), d('a:stun', '痺れの', (n) => `${n}%で動きを止める`, 4, 9, 0.6, 'w', 3, 2, 0.8, true),
  d('twin', '連撃の', (n) => `${n}%でもう一度当たる`, 7, 14, 1, 'w', 4, 2, 0.7, true), d('save', '長持ちの', (n) => `${n}%で強度が減らない`, 15, 35, 1.5, 'w', 5, 0, 0.09, true), d('spark', 'ひらめきの', pct('技のひらめき'), 3, 7, 0.4, 'wcp', 6, 0, 0.5, true),
  d('ward', '堅い', (n) => (n > 0 ? `受ける傷−${n}%` : `受ける傷+${-n}%`), 3, 7, 0.6, 'acp', 12, 0, 1.1), d('dodge', '身かわしの', (n) => `${n}%で攻撃をかわす`, 3, 7, 0.4, 'ac', 6, 0, 1.1),
  d('thorn', '棘の', (n) => `受けた傷の${n}%を返す`, 15, 30, 2.4, 'a', 6, 0, 0.14), d('regen', '息吹の', (n) => `毎ターンHP${n}%回復`, 1, 3, 0.25, 'acp', 6, 0, 2.4), d('clear', '清めの', (n) => `${n}%で不調を防ぐ`, 18, 36, 2, 'ac', 5, 0, 0.09),
  d('heal', '慈しみの', pct('手当てと回復魔法'), 14, 28, 2, 'cp', 5, 0, 0.12), d('spell', '呪文の', pct('魔法の傷'), 8, 16, 1.2, 'cp', 6, 0, 0.35),
  d('gold', '幸運の', pct('戦いで得るお金'), 12, 28, 2, 'c', 5, 0, 0.1), d('luck', '星めぐりの', pct('良い品の出やすさ'), 8, 18, 1, 'c', 5, 0, 0.2), d('learn', '学びの', pct('旅の経験'), 12, 26, 1, 'c', 5, 0, 0.18),
  d('aim', '見切りの', (n) => `冒険の判定の腕前${sign(n)}`, 1, 1, 0, 'c', 3, 3, 8), d('grit', '不屈の', () => '1度の戦いに1回、LP1で踏みとどまる', 1, 1, 0, 'ac', 2.5, 4, 12),
  d('rage', '逆境の', (n) => `HPが減るほど傷が増す（最大+${n}%）`, 20, 36, 2, 'wc', 4, 1, 0.2, true),
  // 鍛えた品の重さ
  d('miss', '', (n) => `${n}%で空を切る`, 0, 0, 0, '', 0, 0, -0.7, true),
  // タレントだけに付く
  d('hpp', '', pct('最大HP'), 0, 0, 0, '', 0, 0, 0.6),
];
export const MOD: Record<string, ModDef> = Object.fromEntries(MODS.map((x) => [x.id, x]));
export const modText = (m: Mod) => MOD[m.id]?.text(m.n) ?? '';
export const modWorth = (ms: readonly Mod[]) => ms.reduce((s, m) => s + (MOD[m.id]?.worth ?? 0) * m.n, 0);
export const isSkill = (m: Mod) => m.id.startsWith('k:');
export const addUp = (ms: readonly Mod[]): Record<string, number> => { const o: Record<string, number> = {}; for (const m of ms) o[m.id] = (o[m.id] ?? 0) + m.n; return o; };
/** セーブから読んだ効果を確かめる */
export const readMods = (x: unknown): Mod[] => (Array.isArray(x) ? x : []).filter((m): m is Mod => typeof m === 'object' && m !== null && typeof m.id === 'string' && Object.hasOwn(MOD, m.id) && Number.isFinite(m.n)).slice(0, 8).map((m) => ({ id: m.id, n: clamp(Math.round(m.n), -99, 200) }));

export function rollMod(on: On, hard: number, not: readonly string[] = [], push = 0): Mod | null {
  const o = MODS.filter((m) => m.w > 0 && m.on.includes(on) && m.from <= hard && !not.includes(m.id)); let r = rnd() * o.reduce((s, m) => s + m.w, 0); const m = o.find((x) => (r -= x.w) <= 0) ?? o[0]; if (!m) return null;
  if (isSkill({ id: m.id, n: 1 })) return { id: m.id, n: hard >= 5 && chance(0.22) ? 2 : 1 }; return { id: m.id, n: Math.max(1, Math.round(m.lo + (m.hi - m.lo) * Math.min(1.25, rnd() + push) + m.up * (hard - 1))) };
}
const rollMods = (on: On, n: number, hard: number, push = 0): Mod[] => { const out: Mod[] = []; for (let i = 0; i < n; i++) { const m = rollMod(on, hard, out.map((x) => x.id), push); if (m) out.push(m); } return out; };

/* ───── 防具と飾り ───── */
export interface WearDef { id: string; name: string; slot: 0 | 1; mark: string; rank: number; price: number; base: Mod[]; desc: string }
const g = (id: string, name: string, slot: 0 | 1, mark: string, rank: number, price: number, base: string, desc: string): WearDef => ({ id, name, slot, mark, rank, price, desc, base: base.split(' ').map((x) => { const i = x.lastIndexOf('='); return { id: x.slice(0, i), n: Number(x.slice(i + 1)) }; }) });
export const WEARS: WearDef[] = [
  g('vest', '旅人の服', 0, 'coat', 1, 110, 'ward=4 hp=10', '着なれた、丈夫な布'), g('chain', 'チェインメイル', 0, 'mail', 2, 240, 'ward=8 spd=-1', '動くと、かすかに鳴る'), g('robe', '魔術師のローブ', 0, 'coat', 2, 260, 'ward=3 mag=3', '裏に、小さな字がびっしり'),
  g('wolfcoat', '灰狼の毛皮コート', 0, 'coat', 3, 420, 'ward=6 spd=2', '寒い夜ほど、あたたかい'), g('nightgarb', 'ナイトスーツ', 0, 'coat', 3, 440, 'dodge=6 spd=2', '月の光を吸う'), g('plate', '門番のプレートメイル', 0, 'mail', 4, 760, 'ward=12 hp=20 spd=-2', '門と同じ鉄でできている'), g('saint', '聖火のローブ', 0, 'coat', 4, 780, 'ward=6 mnd=4 regen=2', '洗っても、煙のにおいがする'),
  g('ribs', '肋骨のアーマー', 0, 'mail', 6, 1300, 'ward=13 thorn=18', '魔王の骨を編んだ鎧'), g('frost', '霜のマント', 0, 'coat', 6, 1280, 'ward=8 dodge=6', '触れた刃が、くもる'), g('abyss', 'アビスアーマー', 0, 'mail', 8, 2300, 'ward=17 hp=60', '着ると、足音が消える'), g('starless', 'ヴォイドローブ', 0, 'coat', 8, 2250, 'ward=10 mag=9', '内側に、夜がある'),
  g('woodwolf', '木彫りの狼', 1, 'charm', 1, 90, 'str=2', '子どもの手で彫ってある'), g('ferrytag', '船頭のメダル', 1, 'charm', 1, 120, 'k:swim=1', '水につけても沈まない'), g('toolbag', '職人の工具袋', 1, 'tool', 1, 120, 'k:build=1', '釘がいつも、1本だけ残る'), g('hook', '山猫の鉤', 1, 'tool', 1, 120, 'k:climb=1', 'ロープの先につける鉄の爪'), g('bell', '銀のベル', 1, 'charm', 1, 110, 'spark=4', '何か思いつく前に、鳴る'),
  g('bluestone', '青い目の石', 1, 'charm', 2, 240, 'k:eye=1 mnd=2', 'ときどき、まばたきをする'), g('braid', '赤いブレスレット', 1, 'charm', 2, 260, 'link=9', '全員が同じ物を持っている'), g('compass', '古い羅針', 1, 'tool', 2, 250, 'k:lore=1 learn=10', '北ではない何かを指す'),
  g('hourglass', '砂時計', 1, 'tool', 3, 420, 'first=18', '最初の一粒だけが重い'), g('catclaw', '猫の爪', 1, 'charm', 3, 430, 'crit=7', '本物かどうか、猫は答えない'), g('witchring', '魔女の指輪', 1, 'ring', 4, 720, 'spell=12 mag=2', '薬指には、はめないこと'), g('lifestone', '命の石', 1, 'charm', 4, 720, 'hp=42', '脈を打っている'),
  g('dragonscale', '竜の鱗', 1, 'charm', 6, 1250, 'str=5 vit=5', '熱い。ずっと熱い'), g('bonedice', '骨のさいころ', 1, 'tool', 6, 1250, 'luck=14 crit=7', '7の目がある'), g('brokencrown', '冠のかけら', 1, 'charm', 8, 2200, 'dmg=15 str=4', 'かぶるには、小さすぎる'), g('nighteye', '夜の目', 1, 'ring', 8, 2200, 'aim=1 dodge=6', '閉じていても、見えている'),
];
export const WEAR: Record<string, WearDef> = Object.fromEntries(WEARS.map((x) => [x.id, x])); export const WEAR_SLOT = ['防具', '飾り'] as const;
export const isWear = (w: Pick<Weapon, 'def'>) => Object.hasOwn(WEAR, w.def);
export const defOf = (w: Pick<Weapon, 'def'>): WeaponDef | WearDef => WEAPON[w.def] ?? WEAR[w.def]!;

/* ───── 品をつくる ───── */
export function rollRarity(hard: number, luck = 0, min = 0): number {
  const w = [Math.max(8, 46 - hard * 3.6), 32, 14 + hard * 1.3, 4 + hard * 0.95, 0.8 + hard * 0.42].map((x, i) => (i >= 2 ? x * (1 + luck / 40) : x)); let r = rnd() * w.reduce((s, x) => s + x, 0); let i = w.findIndex((x) => (r -= x) <= 0); if (i < 0) i = 0; return clamp(i, min, RAR_MAX);
}
const NICK = [['夜', '灰', '月', '骨', '紅', '霜', '鴉', '影', '竜', '星'], ['を裂くもの', 'を喰らうもの', 'の涙', 'の牙', 'の誓い', 'の叫び', 'の眠り', 'の翼', 'の心臓', 'の灯']] as const;
/** 品をひとつ、出来も効果もさいころで決める */
export function craft(def: string, hard: number, o: { luck?: number; min?: number; rar?: number } = {}): Weapon {
  const base = WEAPON[def]; const rar = o.rar ?? rollRarity(hard, o.luck ?? 0, o.min ?? 0); const on: On = base ? 'w' : WEAR[def]!.slot ? 'c' : 'a'; const hex = rar >= 1 && rar < 4 && chance(0.1); const mods = rollMods(on, rar + (hex ? 1 : 0), hard, hex ? 0.3 : 0);
  if (hex) mods.push(chance(0.4) ? { id: 'ward', n: -Math.round(4 + hard * 0.5) } : chance(0.5) ? { id: 'hp', n: -Math.round(14 + hard * 4) } : { id: pick(STATS), n: -Math.round(2 + hard * 0.4) }); const merged = Object.entries(addUp(mods)).filter(([, n]) => n !== 0).map(([id, n]) => ({ id, n }));
  const top = base ? Math.max(12, Math.round(base.dur * (0.8 + rnd() * 0.5))) : 1; return { id: 0, def, dur: top, plus: 0, used: 0, rar, q: Math.round((0.88 + rnd() * 0.26 + rar * 0.015) * 100) / 100, top, mods: merged, ...(rar === RAR_MAX ? { nick: pick(NICK[0]) + pick(NICK[1]) } : {}), ...(hex ? { hex } : {}), ...(rar >= 2 && chance(0.1 + rar * 0.04) ? { runes: [{ k: keyOf(pick(RECIPES)), lv: rar >= 4 ? 3 : rar >= 3 ? 2 : 1 }] } : {}) };
}
/** その深さで見つかる品。3つに1つは防具か飾り */
export function find(rank: number, hard: number, o: { luck?: number; min?: number; only?: 'w' | 'x' } = {}): Weapon {
  const wear = o.only ? o.only === 'x' : chance(0.42); const all: { id: string; rank: number }[] = wear ? WEARS : WEAPONS.filter((w) => w.id !== 'crownblade' && w.id !== 'wolfblade'); const top = all.filter((w) => w.rank <= rank + 1); const near = top.filter((w) => w.rank >= rank - 3); return craft(pick(near.length ? near : top.length ? top : all).id, hard, o);
}
/** 手に入れる。武器と、防具・飾りは別の袋に入る */
export function own(x: Pick<Game, 'weapons' | 'wears' | 'seq'>, w: Weapon): Weapon { x.seq += 1; const it = { ...w, id: x.seq }; (isWear(it) ? x.wears : x.weapons).push(it); return it; }

/* ───── 品の値 ───── */
export const topOf = (w: Weapon) => w.top;
/** 刃が立たなくなった武器。壊れはしないが、手入れをするまで、ろくに切れない */
export const DULL = 0.3; export const dull = (w: Weapon | undefined) => !!w && !isWear(w) && w.dur <= 0;
/** 手入れのできている時の威力 */
export const fullPower = (w: Weapon) => Math.round(WEAPON[w.def]!.power * w.q * (1 + powOf(w) / 100));
export const weaponPower = (w: Weapon | undefined) => (w && WEAPON[w.def] ? Math.max(1, Math.round(fullPower(w) * (dull(w) ? DULL : 1))) : 6);

/* ───── 素材と、鍛えた道 ───── */
/** この品に使ったときの変わり方。使えない素材は null */
export const stepFor = (w: Pick<Weapon, 'def'>, x: Part): Step | null => (!isWear(w) ? x.w : WEAR[w.def]!.slot ? x.c : x.a);
const stepsOf = (w: Weapon): Step[] => (w.steps ?? []).flatMap((id) => stepFor(w, PART[id]!) ?? []); const bodyOf = (w: Weapon): Step | null => (w.make ? stepFor(w, PART[w.make]!) : null);
/** 素材で伸びた強さ(%)。体の素材は、鉄のぶんを差し引く */
export const powOf = (w: Weapon) => { const b = bodyOf(w); return stepsOf(w).reduce((s, x) => s + x.pow, b ? b.pow - 10 : 0); };
export const weightOf = (w: Weapon) => stepsOf(w).reduce((s, x) => s + x.wt, bodyOf(w)?.wt ?? 0);
/** いちばん多く重ねた系統と、その数 */
export function roadOfGear(w: Weapon): { road: Road; n: number; lv: number } | null { const c = new Map<Road, number>(); for (const id of w.steps ?? []) { const r = PART[id]!.road; c.set(r, (c.get(r) ?? 0) + 1); } const o = [...c].sort((a, b) => b[1] - a[1])[0]; return o ? { road: o[0], n: o[1], lv: ROAD_AT.filter((k) => o[1] >= k).length } : null; }
/** 素材・道・重さから付く力 */
function workMods(w: Weapon): Mod[] {
  if (!w.make && !w.steps?.length) return []; const b = bodyOf(w); const out = [...(b?.mods ?? []), ...stepsOf(w).flatMap((x) => x.mods)]; const r = roadOfGear(w); if (r) out.push(...ROADS[r.road][!isWear(w) ? 'w' : WEAR[w.def]!.slot ? 'c' : 'a'].slice(0, r.lv).flat());
  const wt = weightOf(w); if (wt && !isWear(w)) out.push(wt > 0 ? { id: 'miss', n: wt * MISS } : { id: 'twin', n: -wt * 2 }); else if (wt && !WEAR[w.def]!.slot) out.push({ id: 'spd', n: -wt }); return out;
}
/** 強度の上限を、素材から決め直す */
export const TOP_MIN = 8; export const fitTop = (w: Weapon) => { if (!isWear(w) && w.shop) { w.top = Math.max(TOP_MIN, WEAPON[w.def]!.dur + (bodyOf(w)?.top ?? 0) + stepsOf(w).reduce((s, x) => s + x.top, 0)); w.dur = Math.min(w.dur, w.top); } return w; };
/** 店に並ぶ品と、はじめから持つ品。出来はいつも同じで、体の素材だけがちがう */
export const plain = (def: string, make?: string, steps: string[] = []): Weapon => { const w = fitTop({ id: 0, def, dur: 999, plus: steps.length, used: 0, rar: 0, q: 1, top: WEAPON[def]?.dur ?? 1, mods: [], shop: true, ...(make && make !== 'iron' ? { make } : {}), ...(steps.length ? { steps } : {}) }); w.dur = w.top; return w; };
/** つぎの1段に要る使い込み。強度を使いきった武器は、いつでも鍛えられる */
export const needOf = (w: Weapon) => Math.round((isWear(w) ? 30 : WEAPON[w.def]!.dur) * Math.min(1, 0.22 + w.plus * 0.1));
export const ripe = (w: Weapon) => (w.used ?? 0) >= needOf(w) || dull(w);
export const wearIn = (w: Weapon, n: number) => { if (w.shop) w.used = Math.min(needOf(w), (w.used ?? 0) + n); };
/** 効き目のすべて。防具と飾りは、はじめから持つ効果も鍛えると伸びる */
/** 武器と防具に付いた効果。街の刻印もふくむ */
export const addedMods = (w: Weapon): Mod[] => (w.brand || w.runes || w.make || w.steps ? join(w.mods, workMods(w), w.brand ? [w.brand.mod] : [], runeMods(w)) : w.mods);
const join = (...l: (readonly Mod[])[]): Mod[] => Object.entries(addUp(l.flat())).flatMap(([id, n]) => (n ? [{ id, n }] : []));
/* 付与した魔法は、ひとりでに放たれるほかに、品そのものも少し強くする。武器は属性をまとい、防具は堅く、飾りは魔法を強くする */
export const RUNE_MAX = 5;
/** 魔法を付けられる数。希少度で増える */
export const slotsOf = (w: Pick<Weapon, 'rar' | 'plus'>) => (w.rar >= 4 || w.plus >= 6 ? 3 : w.rar >= 2 || w.plus >= 3 ? 2 : 1);
const runeMods = (w: Weapon): Mod[] => (w.runes ?? []).map((r) => (!isWear(w) ? { id: `e:${RECIPE[r.k]!.el}`, n: 2 + r.lv * 2 } : WEAR[w.def]!.slot ? { id: 'spell', n: 1 + r.lv * 2 } : { id: 'ward', n: r.lv }));
export const modsOf = (w: Weapon): Mod[] => { const b = WEAR[w.def]; return b ? join(b.base.map((m) => (isSkill(m) || m.id === 'aim' || m.n < 0 ? m : { id: m.id, n: Math.max(1, Math.round(m.n * w.q * (1 + powOf(w) / 100))) })), addedMods(w)) : addedMods(w); };
export const weaponName = (w: Weapon) => { const m = w.mods.find((x) => x.n > 0); const n = defOf(w).name; const r = roadOfGear(w); return (w.nick ? `${n}「${w.nick}」` : (m ? MOD[m.id]!.pre : '') + (r?.lv ? `${ROADS[r.road].name}・` : '') + n + (w.make ? `〈${PART[w.make]!.name}〉` : '')) + (w.plus ? `+${w.plus}` : ''); };
/** 振るったときだけ効くもの */
export const localMods = (w: Weapon | undefined) => (w && !isWear(w) ? addedMods(w).filter((m) => MOD[m.id]!.local) : []);
export const valueOf = (w: Weapon) => Math.round(defOf(w).price * w.q * [1, 1.35, 1.9, 2.7, 4][w.rar]! * (w.hex ? 0.75 : 1) * (1 + (w.make ? PART[w.make]!.tier * 0.12 : 0))) + (w.runes ?? []).reduce((s, r) => s + r.lv * 70, 0);
/** 出来の言葉 */
export const madeOf = (w: Weapon) => (w.q >= 1.1 ? '最高の出来' : w.q >= 1.03 ? '良い出来' : w.q >= 0.95 ? 'ふつうの出来' : '粗い出来');

/** 武具を1段鍛える。迷宮の中で、素材もお金も使わずに強くなるとき */
export function temper(w: Weapon) { w.steps = [...(w.steps ?? []), 'iron']; w.plus = w.steps.length; fitTop(w); w.dur = w.top; }
/** 身につけている物の効果を、本人の控えに写す */
export function refit(x: Pick<Game, 'weapons' | 'wears'> & Partial<Pick<Game, 'perks' | 'goods' | 'towns' | 'bonds' | 'sites' | 'dark' | 'life'>>, m: Member) {
  const out: Mod[] = []; for (const id of m.wear) { const w = x.wears.find((y) => y.id === id); if (w) out.push(...modsOf(w)); } for (const id of new Set(m.arms)) { const w = x.weapons.find((y) => y.id === id); if (w) out.push(...addedMods(w).filter((k) => !MOD[k.id]!.local)); } if (x.perks) out.push(...x.perks); out.push(...curioMods(x as unknown as Holder)); out.push(...wareMods(x.goods), ...prideMods(x.towns), ...farMods(x.sites), ...bondMods(x.bonds), ...pathMods(m), ...darkMods(x)); m.gear = Object.entries(addUp(out)).map(([id, n]) => ({ id, n }));
}
/** 不調を与える効果 */
export const AIL_MODS: [string, Ail, number][] = [['a:poison', 'poison', 3], ['a:soft', 'soft', 2], ['a:stun', 'stun', 1]];

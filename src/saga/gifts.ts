/** タレント。旅の経験がたまるたびに3枚が示され、1枚を選ぶ。旅が終わると消えるが、1つだけ身に刻める */
import type { Draft, Game, Gift, Kind, Member, Mod, Trip } from './types';
import { CRAFTS, ELEMS, KINDS } from './kinds';
import { RAR_MAX, addUp, modWorth } from './gear';
import { sheetOf } from './grow';
import { hardOf } from './cells';
import { hasCurio } from './curios';
import { clamp, pick, rnd } from './rng';

interface GiftDef { id: string; name: string; rar: number; mods: string; /** 隊の全員にかかる */ all?: true; /** 出やすい相手 */ fit?: (m: Member, k: Partial<Record<Kind, number>>) => boolean }
const spell = (_: Member, k: Partial<Record<Kind, number>>) => ELEMS.some((e) => k[e]); const g = (id: string, name: string, rar: number, mods: string, o: Partial<GiftDef> = {}): GiftDef => ({ id, name, rar, mods, ...o }); const all = { all: true } as const;
/** 数の後ろの * は、手ごわさに合わせて伸びる */
export const GIFTS: GiftDef[] = [
  g('arm', '剛腕', 0, 'str=4*'), g('hand', '早業', 0, 'skl=4*'), g('leg', '疾風', 0, 'spd=4*'), g('mirror', '澄んだ心', 0, 'mnd=4*'), g('sense', '魔力の泉', 0, 'mag=4*', { fit: spell }), g('bone', '鉄の骨', 0, 'vit=4*'), g('lung', '大きな肺', 0, 'hp=24*'), g('edge', '鋭い構え', 0, 'dmg=11'), g('stance', '守りの構え', 0, 'ward=7'), g('mimic', '見よう見まね', 0, ''),
  g('bond', '息を合わせる', 1, 'link=15'), g('vital', '急所読み', 1, 'crit=12'), g('sever', 'ボーンブレイク', 1, 'lp=14'), g('van', '先駆け', 1, 'first=28 spd=2*'), g('finish', 'とどめの作法', 1, 'end=28'), g('breath', '息吹', 1, 'regen=3 hp=10*'), g('willow', '風の身のこなし', 1, 'dodge=9'), g('insight', '天啓', 1, 'spark=9'), g('mercy', '慈しみ', 1, 'heal=30 mnd=2*', { fit: (_, k) => !!k.aid || !!k.water }), g('chant', '二重詠唱', 1, 'spell=17', { fit: spell }),
  g('shout', '隊の掛け声', 1, 'dmg=7', all), g('wall', '皆の盾', 1, 'ward=5', all), g('stew', 'みんなの鍋', 1, 'hp=13*', all), g('raft', '川の民', 1, 'k:swim=1 k:build=1 hp=8*'), g('peak', '山の民', 1, 'k:climb=1 k:lore=1 spd=2*'), g('scout', '盗賊の手ぐせ', 1, 'k:lock=1 k:trap=1 skl=2*'),
  g('pact', '血の契約', 2, 'dmg=34 hpp=-18'), g('glass', 'ガラスの刃', 2, 'crit=24 ward=-10'), g('brink', '逆境', 2, 'rage=60'), g('double', 'ダブルアタック', 2, 'twin=19'), g('thorns', '棘の肌', 2, 'thorn=45 ward=6'), g('leech', '血吸い', 2, 'drain=10'), g('ring', '連鎖', 2, 'link=26'), g('sage', '精霊の加護', 2, 'spell=30 mag=3*', { fit: spell }), g('jack', 'なんでも屋', 2, 'aim=1'), g('march', '行軍歌', 2, 'link=11 spd=2*', all), g('fort', '鉄の陣形', 2, 'ward=8', all), g('fortune', '幸運の女神', 2, 'luck=22 gold=30 learn=15'),
  g('undying', '不屈', 3, 'grit=1 hp=22*'), g('demon', 'デーモン', 3, 'dmg=26 crit=13 lp=10'), g('order', '王の号令', 3, 'dmg=13 link=9', all), g('eyes', '鷹の目', 3, 'aim=1 dodge=4', all), g('tide', '満ちる潮', 3, 'regen=3 clear=30', all), g('storm', '魔法の嵐', 3, 'spell=42 crit=10', { fit: spell }),
  g('crown', '骸の王冠の声', 4, 'dmg=42 crit=18 drain=8 hpp=-12'), g('star', '七つ星', 4, 'dmg=14 ward=9 hp=20*', all), g('immortal', '死なずの隊', 4, 'grit=1 regen=2', all),
];
const parse = (s: string, hard: number): Mod[] => s.split(' ').filter(Boolean).map((x) => { const i = x.lastIndexOf('='); const v = x.slice(i + 1); const n = parseFloat(v); return { id: x.slice(0, i), n: v.endsWith('*') ? Math.round(n * (1 + (hard - 1) * 0.16)) : n }; });
/** 身に刻めるタレントの数 */
export const GIFT_MAX = 3;
/** つぎのタレントまでに要る経験 */
export const needXp = (t: Pick<Trip, 'lv'>) => 11 + t.lv * 7;
export const bestMod = (x: Game, id: string) => Math.max(0, ...x.party.map((p) => x.members[p]!).filter((m) => m.lp > 0).map((m) => sheetOf(m).mod[id] ?? 0));
export function gain(x: Game, n: number) { const t = x.trip; if (t) t.xp += n * (1 + bestMod(x, 'learn') / 100); }
export const ripe = (t: Trip) => !t.draft && t.xp >= needXp(t);

const names = (x: Game) => x.party.map((id) => x.members[id]!).filter((m) => m.lp > 0);
/** 隊の誰も持っていないスキル */
const lacking = (x: Game) => CRAFTS.filter((k) => !names(x).some((m) => sheetOf(m).skills[k]));
function deal(x: Game): Draft['cards'] {
  const cards = 3 + Math.min(1, bestMod(x, 'p:card'));
  const hard = hardOf(x.trip!.tale); const luck = bestMod(x, 'luck'); const crew = names(x); const out: Draft['cards'] = []; const lv = x.trip!.lv;
  for (let guard = 0; out.length < cards && guard < 60; guard++) {
    const w = [44, 34, 13 + hard * 0.9 + lv * 1.5, 3 + hard * 0.5 + lv * 0.7, 0.6 + hard * 0.12 + lv * 0.25].map((n, i) => (i >= 2 ? n * (1 + luck / 40) : n)); let r = rnd() * w.reduce((s, n) => s + n, 0); const rar = Math.max(0, w.findIndex((n) => (r -= n) <= 0)); const def = pick(GIFTS.filter((q) => q.rar === rar)); if (out.some((c) => c.gift.id === def.id)) continue;
    if (def.all) { out.push({ who: null, gift: { id: def.id, name: def.name, rar, mods: parse(def.mods, hard) } }); continue; }
    const able = crew.filter((m) => !def.fit || def.fit(m, sheetOf(m).skills)); if (!able.length) continue; const free = able.filter((m) => !out.some((c) => c.who === m.id)); const m = pick(free.length ? free : able); let mods = parse(def.mods, hard); let name = def.name;
    if (def.id === 'mimic') { const o = lacking(x); const k = pick(o.length ? o : CRAFTS); mods = [{ id: `k:${k}`, n: 1 }, { id: KINDS[k].stat, n: 2 }]; name = `${KINDS[k].name}のスキル`; }
    out.push({ who: m.id, gift: { id: def.id, name, rar, mods } });
  }
  return out;
}
export function openDraft(x: Game) { const t = x.trip!; t.xp -= needXp(t); t.lv += 1; t.draft = { cards: deal(x), again: 1 + bestMod(x, 'p:again') }; }
/** 引き直す。1回だけ */
export function redeal(x: Game): boolean { const d = x.trip!.draft; if (!d || d.again <= 0) return false; d.again -= 1; d.cards = deal(x); return true; }
/** 得たタレントを身につける。最大HPが伸びた分は、いまのHPにも足す */
export function bestow(m: Member, list: 'boost' | 'gifts', gift: Gift) { const was = sheetOf(m).max; m[list].push(gift); const now = sheetOf(m).max; m.hp = clamp(m.hp + Math.max(0, now - was), 0, now); }
export function takeCard(x: Game, i: number) { const t = x.trip!; const c = t.draft?.cards[i]; if (!c) return; const to = c.who ? [c.who] : [...x.party]; if (c.who && hasCurio(x, 'brush')) { const o = names(x).filter((m) => m.id !== c.who); if (o.length) to.push(pick(o).id); } for (const id of to) { const m = x.members[id]!; bestow(m, 'boost', { ...c.gift, mods: c.gift.mods.map((q) => ({ ...q })) }); } if (hasCurio(x, 'chalice')) for (const m of names(x)) { const top = sheetOf(m).max; m.hp = Math.min(top, Math.round(m.hp + top * 0.2)); } t.draft = null; }
/** 冒険のあとに1つだけ刻む。いっぱいなら、いちばん古いものと入れかわる */
export function keepGift(x: Game, i: number | null) { const r = x.reward; if (!r) return; const c = i === null ? undefined : r.keep[i]; if (c) { const m = x.members[c.who]; if (m) { if (m.gifts.length >= GIFT_MAX) m.gifts.shift(); bestow(m, 'gifts', c.gift); m.hp = sheetOf(m).max; } r.keep = r.keep.filter((k) => k !== c); r.keepN = (r.keepN ?? 1) - 1; } if (!c || r.keepN! <= 0) r.keep = []; if (r.keep.length) return; if (!r.queue.length) x.reward = null; }
/** タレントの値打ち。自動プレイと、おすすめのめやす */
export function giftWorth(x: Game, c: { who: string | null; gift: Gift }): number { const n = c.who ? 1 : x.party.length * 0.8; const hpp = c.gift.mods.find((m) => m.id === 'hpp')?.n ?? 0; return (modWorth(c.gift.mods) + hpp * 0.1) * n; }
/** セーブから読んだタレントを確かめる */
export const readGifts = (v: unknown, mods: (y: unknown) => Mod[]): Gift[] => (Array.isArray(v) ? v : []).filter((q) => typeof q === 'object' && q !== null && typeof q.id === 'string' && typeof q.name === 'string').slice(0, 40).map((q) => ({ id: q.id, name: String(q.name).slice(0, 14), rar: clamp(Math.floor(Number(q.rar) || 0), 0, RAR_MAX), mods: mods(q.mods) }));
export const giftSum = (m: Member) => addUp([...m.gifts, ...m.boost].flatMap((q) => q.mods));

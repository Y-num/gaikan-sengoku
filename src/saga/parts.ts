/** 鍛える素材。同じ品でも、何を打ち込むかで、強さ・強度・重さ・付く力が変わる */
import type { Game, ItemId, Mod, Weapon } from './types';
import { ITEMS } from './goods';
import { WARE } from './wares';
import { chance, irand, pick } from './rng';

/** 1段ぶんの変わり方。pow=強さ% top=強度 wt=重さ */
export interface Step { pow: number; top: number; wt: number; mods: Mod[] }
export type Road = 'plain' | 'hard' | 'keen' | 'light' | 'rune';
/** 素材の置き場。荷物・素材袋・特産品 */
export type Store = 'bag' | 'parts' | 'goods';
export interface Part { id: string; name: string; store: Store; /** 段1〜5。高いほど、育った店にしか並ばない */ tier: number; price: number; road: Road; desc: string; /** 武器 / 防具 / 飾りに使ったとき */ w: Step | null; a: Step | null; c: Step | null }
const step = (s: string): Step | null => { if (!s) return null; const [n, ...m] = s.split(' '); const [pow, top, wt] = n!.split('/').map(Number); return { pow: pow!, top: top!, wt: wt!, mods: m.map((x) => { const [id, k] = x.split('='); return { id: id!, n: Number(k) }; }) }; };
const p = (id: string, name: string, store: Store, tier: number, price: number, road: Road, w: string, a: string, c: string, desc: string): Part => ({ id, name, store, tier, price, road, desc, w: step(w), a: step(a), c: step(c) });
export const PARTS: Part[] = [
  p('iron', '鉄', 'bag', 1, 35, 'plain', '10/4/0', '10/0/0', '', 'くせがなく、失敗もない'),
  p('log', '木材', 'bag', 1, 25, 'light', '5/2/-1', '', '6/0/0 hp=4', '軽く、よくしなる'),
  p('cloth', '布', 'bag', 1, 30, 'light', '', '6/0/-1 hp=5', '6/0/0 hp=4', '重ねて縫うと、刃もすべる'),
  p('hide', '獣の皮', 'parts', 1, 40, 'light', '4/8/-1', '8/0/0 dodge=1', '6/0/0 hp=6', '柄に巻くと、手になじむ'),
  p('bone', '骨', 'parts', 1, 45, 'keen', '9/4/0 lp=3', '8/0/0 thorn=5', '8/0/0 lp=1', '骨を断つには、骨がいい'),
  p('fang', '獣の牙', 'parts', 2, 60, 'keen', '10/-2/0 crit=3', '7/0/0 thorn=7', '8/0/0 crit=2', '急所に届く。欠けやすい'),
  p('alloy', '鋼', 'parts', 2, 70, 'hard', '12/10/1', '14/0/1', '9/0/0 hp=8', '硬くて長持ち。そのぶん重い'),
  p('silver', '銀', 'parts', 2, 80, 'rune', '9/3/0 s:dead=10', '9/0/0 clear=6', '10/0/0 clear=6', '死者がきらう、清い光'),
  p('crystal', '魔晶', 'parts', 3, 110, 'rune', '8/-2/0 spark=2', '8/0/0 spell=3', '10/0/0 spell=4', '魔法の通り道になる'),
  p('scale', '竜鱗', 'parts', 4, 190, 'hard', '16/12/2', '18/0/1 hp=10', '12/0/0 str=1 vit=1', '竜の体で、いちばん硬い所'),
  p('mithril', 'ミスリル', 'parts', 4, 210, 'light', '13/6/-1', '14/0/-1', '13/0/0 spd=1', '羽のように軽い銀'),
  p('star', '星鉄', 'parts', 5, 320, 'hard', '20/14/2 dmg=2', '21/0/2 ward=1', '16/0/0 dmg=2', '空から落ちた鉄。持つと、腕が下がる'),
  p('wool', '', 'goods', 1, 0, 'plain', '', '12/0/0 hp=8', '8/0/0 hp=9', '防具の裏に張る'),
  p('ice', '', 'goods', 2, 0, 'rune', '10/2/0 e:water=6', '10/0/0 clear=8', '9/0/0 clear=8', '刃に、冷気が残る'),
  p('oil', '', 'goods', 2, 0, 'rune', '8/2/0 s:dead=14', '9/0/0 spell=4', '9/0/0 spell=5', '焼き入れに使うと、聖なる火がうつる'),
  p('steel', '', 'goods', 3, 0, 'hard', '15/16/2', '17/0/2', '11/0/0 ward=1', 'とても硬く、とても重い'),
  p('ivory', '', 'goods', 3, 0, 'keen', '11/4/0 lp=4', '10/0/0 hp=12', '9/0/0 lp=2', '骨まで響く'),
  p('coral', '', 'goods', 3, 0, 'keen', '10/0/0 crit=4', '9/0/0 thorn=8', '10/0/0 crit=3', '枝の先が、急所をさがす'),
  p('glass', '', 'goods', 3, 0, 'keen', '19/-10/0 crit=2', '9/0/-1 thorn=6', '12/0/0 dmg=2', 'おそろしく切れて、すぐ鈍る'),
  p('ash', '', 'goods', 3, 0, 'rune', '10/-2/0 e:fire=7', '9/0/0 rage=6', '9/0/0 rage=5', '刃が、熱を忘れない'),
  p('mask', '', 'goods', 3, 0, 'rune', '11/2/0 drain=2', '10/0/0 luck=3', '10/0/0 luck=4', '王の金は、血をほしがる'),
  p('ink', '', 'goods', 4, 0, 'light', '11/2/-1 end=8', '10/0/-1 dodge=1', '11/0/0 mag=1', '影のぶんだけ、軽くなる'),
].map((x) => (x.store === 'goods' ? { ...x, name: WARE[x.id]!.name, price: WARE[x.id]!.price } : x.store === 'bag' ? { ...x, name: ITEMS[x.id as ItemId].name } : x));
export const PART: Record<string, Part> = Object.fromEntries(PARTS.map((x) => [x.id, x]));
export const OWN_PARTS = PARTS.filter((x) => x.store === 'parts').map((x) => x.id);

/** 同じ系統を重ねると開く道。3段目と6段目で、力が1つずつ付く */
export const ROAD_AT = [3, 6] as const;
const m = (s: string): Mod[] => s.split(' ').map((x) => { const [id, k] = x.split('='); return { id: id!, n: Number(k) }; });
export const ROADS: Record<Road, { name: string; word: string; w: [Mod[], Mod[]]; a: [Mod[], Mod[]]; c: [Mod[], Mod[]] }> = {
  plain: { name: 'ソリッド', word: '素直', w: [m('save=18'), m('dmg=10')], a: [m('hp=15'), m('ward=4')], c: [m('hp=18'), m('luck=10')] },
  hard: { name: 'ヘヴィ', word: '硬い', w: [m('lp=7'), m('rage=24')], a: [m('ward=3'), m('thorn=18')], c: [m('hp=24'), m('ward=4')] },
  keen: { name: 'キーン', word: '鋭い', w: [m('crit=7'), m('end=18')], a: [m('thorn=14'), m('crit=5')], c: [m('crit=5'), m('dmg=7')] },
  light: { name: 'ライト', word: '軽い', w: [m('twin=7'), m('first=22')], a: [m('dodge=3'), m('spd=4')], c: [m('spd=3'), m('dodge=4')] },
  rune: { name: 'アルカナ', word: '魔', w: [m('spark=4'), m('drain=5')], a: [m('clear=18'), m('regen=2')], c: [m('spell=9'), m('regen=1')] },
};
/** 重さ1ごとの、攻撃をはずす見込み(%) */
export const MISS = 3;

/* ───── 手もとの数 ───── */
export const partHave = (g: Pick<Game, 'bag' | 'parts' | 'goods'>, id: string): number => { const x = PART[id]!; return x.store === 'bag' ? g.bag[id as ItemId] : (x.store === 'parts' ? g.parts : g.goods)[id] ?? 0; };
/** 特産品のほかを足す。特産品は元手の記録があるので、towns.ts の giveWare を使う */
export const addPart = (g: Pick<Game, 'bag' | 'parts'>, id: string, n: number) => { if (PART[id]!.store === 'bag') g.bag[id as ItemId] += n; else g.parts[id] = Math.max(0, (g.parts[id] ?? 0) + n); };
export type Haul = Record<string, number>;
export const haulText = (x: Haul) => Object.entries(x).filter(([, n]) => n > 0).map(([id, n]) => `${PART[id]!.name}×${n}`).join('、');

/* ───── 手に入れ方 ───── */
/** 敵の体や持ち物から取れる素材。手ごわい敵ほど、めずらしい物が混じる */
export function strip(sort: 'beast' | 'man' | 'dead' | 'spirit', hard: number, big: boolean): Haul {
  if (!big && !chance(0.42)) return {}; if (hard >= 4 && chance(big ? 0.4 : 0.07)) return { [pick(hard >= 6 && chance(0.4) ? ['star'] : sort === 'beast' ? ['scale'] : ['mithril', 'scale'])]: 1 };
  return { [pick({ beast: ['hide', 'hide', 'fang'], man: ['iron', 'alloy'], dead: ['bone', 'bone', 'silver'], spirit: hard >= 2 ? ['crystal', 'silver'] : ['silver'] }[sort])]: big ? irand(2, 3) : 1 };
}
const FROM_MOD: [RegExp, string][] = [[/^crit|^end/, 'fang'], [/^lp$|^thorn/, 'bone'], [/^e:|^spell|^spark|^mag/, 'crystal'], [/^s:dead|^clear|^heal/, 'silver'], [/^dodge|^spd|^first|^twin/, 'hide'], [/^ward|^dmg|^str|^vit/, 'alloy']];
/** とかして取れる素材。体の素材と、付いていた力のなごり */
export function scrap(w: Pick<Weapon, 'rar' | 'mods' | 'steps' | 'make'>, rank: number, soft: boolean): Haul {
  const out: Haul = {}; const add = (id: string, n: number) => { out[id] = (out[id] ?? 0) + n; }; const body = w.make && PART[w.make]!.store !== 'goods' ? w.make : soft ? (rank >= 6 ? 'mithril' : rank >= 3 ? 'hide' : 'cloth') : rank >= 8 ? 'star' : rank >= 6 ? 'mithril' : rank >= 3 ? 'alloy' : 'iron'; add(body, 1 + Math.floor(w.rar / 2));
  for (const x of w.mods) if (x.n > 0) { const f = FROM_MOD.find(([re]) => re.test(x.id)); if (f) add(f[1], 1); } for (const s of (w.steps ?? []).filter((_, i) => i % 2 === 0)) if (PART[s]!.store !== 'goods') add(s, 1); return out;
}

/** 店の棚。品の段は、街の流通レベルと商会レベルで決まる。性能はいつも同じで、体の素材と品のくせがちがう */
import type { Game, Weapon } from './types';
import { WEAPONS } from './goods';
import { WEARS, isWear, plain, stepFor, valueOf } from './gear';
import { PART } from './parts';
import { wareLv } from './towns';
import { hashPick, hashStr } from './rng';

/** 街ごとの得意な素材。武具の体にも、ばら売りにもなる */
export const MAKES: Record<string, string[]> = { fort: ['iron', 'hide', 'alloy'], ferry: ['log', 'bone', 'hide'], forest: ['hide', 'fang', 'log'], port: ['silver', 'alloy', 'crystal'], mine: ['alloy', 'steel', 'iron'], gate: ['bone', 'alloy', 'iron'], cathedral: ['silver', 'oil', 'crystal'], castle: ['glass', 'crystal', 'silver'], frost: ['ice', 'hide', 'bone'], whale: ['ivory', 'bone', 'scale'], oasis: ['silver', 'hide', 'alloy'], tomb: ['mask', 'silver', 'crystal'], reef: ['coral', 'fang', 'scale'], ember: ['ash', 'alloy', 'star'], cloud: ['mithril', 'crystal', 'star'], dusk: ['ink', 'mithril', 'star'] };
/** その段の店で扱える素材か */
const sells = (id: string, lv: number) => PART[id]!.tier * 1.5 - 0.5 <= lv;
/** 街がばら売りしている素材。特産品と荷物の素材は、それぞれの棚に並ぶ */
export const partsOn = (g: Game, at = g.at) => MAKES[at]!.filter((id) => PART[id]!.store === 'parts' && sells(id, wareLv(g, at)));
const KINDS = ['sword', 'spear', 'heavy', 'dagger', 'bow', 'fist'] as const; const RARE = ['wolfblade', 'crownblade'];
/** 棚を並べる。武器は6種類が1つずつ、防具と飾りは3つずつ。日と街が同じなら、いつも同じ */
export function stockOf(g: Game, at = g.at): Weapon[] {
  const lv = wareLv(g, at); const key = (s: string) => `${g.seed}:${g.day}:${at}:${lv}:${s}`; const body = (def: string, s: string) => { const o = MAKES[at]!.filter((id) => sells(id, lv) && stepFor({ def }, PART[id]!)); return plain(def, o.length && hashStr(key(`${s}m`)) % 5 ? hashPick(o, key(s)) : undefined); };
  const arms = KINDS.map((k) => { const o = WEAPONS.filter((w) => w.kind === k && w.rank <= lv && !RARE.includes(w.id)).sort((a, b) => b.rank - a.rank); return body((hashStr(key(`${k}r`)) % 4 === 0 && o[1] ? o[1] : o[0]!).id, k); });
  const wears = ([0, 1] as const).flatMap((slot) => { const all = WEARS.filter((w) => w.slot === slot && w.rank <= lv); const near = all.filter((w) => w.rank >= lv - 3); const pool = [...(near.length >= 3 ? near : all)].sort((a, b) => hashStr(key(a.id)) - hashStr(key(b.id))); return pool.slice(0, 3).map((w) => body(w.id, w.id)); });
  return [...arms, ...wears].map((w, i) => ({ ...w, id: -1 - i })).sort((a, b) => Number(isWear(a)) - Number(isWear(b)) || valueOf(a) - valueOf(b));
}
export const stockUp = (g: Game) => { g.stock = stockOf(g); g.stockLv = wareLv(g); };
/** 流通か商会が育って段が上がったら、その場で並べ直す */
export const restage = (g: Game) => { if (g.stockLv !== wareLv(g)) stockUp(g); };

/** 錬金術の部屋。道具を煮つめ、魔素を変え、予備の品2つを1つに溶かす */
import { useState } from 'react';
import type { Elem, Game, ItemId, Weapon } from '../saga/types';
import { BREW, FUSE_AT, TURN, brewsAt, alchemist, brew, brewCheck, brewLack, fuse, fuseCheck, fuseCost, fuseLack, idle, transmute, type Made } from '../saga/alchemy';
import { ELEM, KINDS } from '../saga/kinds';
import { ITEMS } from '../saga/goods';
import { SCHOOLS } from '../saga/spells';
import { RAR_MAX, RARITY } from '../saga/gear';
import { goodsHard } from '../saga/game';
import { handles, seatHere, towerAt } from '../saga/tower';
import { nameOf } from '../saga/people';
import { roll } from '../play/field';
import { honors, tally } from '../play/fame';
import { act, bump, keep, toast } from '../play/store';
import { sfx } from '../audio/sfx';
import { Mark } from './bits';
import { GearRow } from './Gear';
import { GemUse, LoreDesk } from './Crystal';
import { loreOf } from '../saga/dark';
import { known } from '../play/unveil';

/** 選んでいる釜。作る物の id か、変成か、錬成 */
export type Pot = string;
const Motes = ({ g, m }: { g: Game; m: Partial<Record<Elem, number>> }) => <>{SCHOOLS.filter((e) => m[e]).map((e) => <li key={e} className={g.lab.motes[e] < m[e]! ? 'no' : ''}><i className="mote" style={{ background: ELEM[e].color }} />{ELEM[e].name}の魔素 {m[e]}</li>)}</>;

export function Alchemy({ g, busy, pot, setPot }: { g: Game; busy: boolean; pot: Pot; setPot: (x: Pot) => void }) {
  const [res, setRes] = useState<{ at: Pot; x: Made } | null>(null); const open = (x: Pot) => { setRes(null); setPot(x); };
  const done = (at: Pot, x: Made, stat: string) => { setRes({ at, x }); if (x.ok) tally(stat); if (x.boom) tally('boom'); if (x.up) toast(x.up); sfx(x.ok ? 'victory' : x.boom ? 'crit' : 'slip'); keep(); bump(); honors(); };
  const cook = (id: string) => act(async () => { const b = BREW[id]!; if (brewLack(g, b)) return; setRes(null); done(id, brew(g, b, await roll(brewCheck(g, b))), 'brew'); });
  const melt = (a: Weapon, b: Weapon) => act(async () => { if (fuseLack(g, a, b)) return; setRes(null); done('fuse', fuse(g, a, b, await roll(fuseCheck(g, a)), goodsHard(g)), 'fuse'); });
  const fruit = res?.at === pot && <p className={`fruit ${res.x.ok ? '' : 'bad'}`} aria-live="polite">{res.x.text}</p>; const b = BREW[pot];
  return <div className="bench"><h3>つくる物</h3><div className="shapes pots">{[...brewsAt(towerAt(g)!.id).map((x) => [x.id, x.name, x.seat] as const), ['turn', '魔素の変成', 1] as const, ...(towerAt(g)!.id === FUSE_AT ? [['fuse', '品の錬成', 2] as const] : []), ...(known(g, 'gem') ? [['gem', '結晶の術', 2] as const] : [])].filter(([, , seat]) => seat <= seatHere(g)).map(([id, n]) => <button key={id} className={pot === id ? 'on' : ''} aria-pressed={pot === id} onClick={() => open(id)}>{n}</button>)}</div>
    {b && (() => { const no = brewLack(g, b); const a = alchemist(g, b.el, b.seat); return <div className="brew" style={{ '--c': ELEM[b.el].color } as React.CSSProperties}><header><Mark k={b.el} size={26} /><b>{b.name}{'item' in b.out && b.out.n > 1 ? `×${b.out.n}` : ''}</b></header><p>{'gold' in b.out ? `お金 ${b.out.gold}` : `${ITEMS[b.out.item].desc}　持っている数 ${g.bag[b.out.item]}`}</p>{fruit}
      <ul className="lab-cost">{b.need > 0 && <li className={a.n < b.need ? 'no' : ''}>{KINDS[b.el].name}か工作 {b.need}</li>}{(Object.keys(b.items) as ItemId[]).map((k) => <li key={k} className={g.bag[k] < b.items[k]! ? 'no' : ''}>{ITEMS[k].name} {g.bag[k]}/{b.items[k]}</li>)}<Motes g={g} m={b.motes} /></ul>
      <button className="btn main" disabled={busy || !!no} onClick={() => void cook(b.id)}>錬金する<small>{no ?? `${nameOf(a.m.id)}　成功の目 ${brewCheck(g, b).rate}%`}</small></button></div>; })()}
    {pot === 'gem' && known(g, 'gem') && <><LoreDesk g={g} busy={busy} />{loreOf(g) >= 1 && <GemUse g={g} />}</>}{pot === 'turn' && <Turn g={g} />}{pot === 'fuse' && <Fuse g={g} busy={busy} go={(x, y) => void melt(x, y)} res={fruit} />}</div>;
}
function Turn({ g }: { g: Game }) {
  const [from, setFrom] = useState<Elem>(() => [...SCHOOLS].sort((a, b) => g.lab.motes[b] - g.lab.motes[a])[0]!); const mine = SCHOOLS.filter((e) => handles(g, e)); const [to, setTo] = useState<Elem>(() => [...mine].sort((a, b) => g.lab.motes[a] - g.lab.motes[b])[0]!); const ok = from !== to && g.lab.motes[from] >= TURN[0];
  const row = (v: Elem, set: (e: Elem) => void, list: Elem[]) => <div className="schools">{list.map((e) => <button key={e} className={v === e ? 'on' : ''} aria-pressed={v === e} style={{ '--c': ELEM[e].color } as React.CSSProperties} onClick={() => { sfx('tap'); set(e); }}><b>{ELEM[e].name}</b><small>{g.lab.motes[e]}</small></button>)}</div>;
  return <div className="brew"><h3>もとの魔素</h3>{row(from, setFrom, SCHOOLS)}<h3>変える先</h3>{row(to, setTo, mine)}<button className="btn main" disabled={!ok} onClick={() => { if (!transmute(g, from, to)) return; sfx('spark'); keep(); bump(); }}>{ELEM[from].name}{TURN[0]}つを、{ELEM[to].name}{TURN[1]}つに変える{!ok && <small>{from === to ? '同じ魔素' : `${ELEM[from].name}の魔素が足りない`}</small>}</button></div>;
}
function Fuse({ g, busy, go, res }: { g: Game; busy: boolean; go: (a: Weapon, b: Weapon) => void; res: React.ReactNode }) {
  const [ids, setIds] = useState<number[]>([]); const pool = idle(g).filter((w) => w.rar < RAR_MAX).sort((a, b) => b.rar - a.rar); const at = ids.map((id) => pool.find((w) => w.id === id)).filter((w): w is Weapon => !!w); const [a, b] = at; const c = a && fuseCost(a); const no = a && b ? fuseLack(g, a, b) : '予備の品を2つ選ぶ';
  const list = a ? pool.filter((w) => w.rar === a.rar) : pool.filter((w) => pool.some((x) => x.id !== w.id && x.rar === w.rar)); const flip = (w: Weapon) => { sfx('tap'); setIds(at.some((x) => x.id === w.id) ? at.filter((x) => x.id !== w.id).map((x) => x.id) : [...at.slice(0, 1).map((x) => x.id), w.id]); };
  return <><div className="brew"><header><b>品の錬成</b>{a && <em style={{ color: RARITY[a.rar + 1]!.color }}>{RARITY[a.rar + 1]!.name}になる</em>}</header>{res}{c && <ul className="lab-cost"><Motes g={g} m={c.motes} /><li className={g.gold < c.gold ? 'no' : ''}>お金 {c.gold}</li></ul>}<button className="btn main" disabled={busy || !!no} onClick={() => a && b && go(a, b)}>錬成する<small>{no ?? `${nameOf(fuseCheck(g, a!).who)}　成功の目 ${fuseCheck(g, a!).rate}%`}</small></button></div>
    <h3>予備の品</h3>{!list.length && <p className="hint">同じ希少度の予備が2つありません。</p>}{list.map((w) => { const i = at.findIndex((x) => x.id === w.id); return <GearRow key={w.id} w={w} on={i >= 0} onClick={() => flip(w)} right={i === 0 ? '形のもと' : i === 1 ? '素材' : '選ぶ'} />; })}</>;
}

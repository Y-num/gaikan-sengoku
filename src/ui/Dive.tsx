/** 層を果たしたあとの踊り場。帰るか、扉を選んで下りるか */
import { useState } from 'react';
import { DOORS, PACE, chaseOf, paceOf } from '../saga/dive';
import { FLOORS, SLABS, isLord, slabAt } from '../saga/depths';
import { buy, price } from '../saga/game';
import { ITEMS } from '../saga/goods';
import type { Game } from '../saga/types';
import { bump, keep, toast } from '../play/store';
import { sheetOf } from '../saga/grow';
import { nameOf } from '../saga/people';
import { descendBy, goUp } from '../play/field';
import { useUI } from '../play/store';
import { sfx } from '../audio/sfx';
import type { DoorId } from '../saga/types';
import { Bar, Face, Tip } from './bits';
import { Pic } from './glyph';

/** 5層ごとの踊り場に出る店。手持ちのお金で買う */
const Stall = ({ g }: { g: Game }) => <><h3>踊り場の店　<small>お金 {g.gold}</small></h3><div className="stall">{(['salve', 'elixir', 'whet', 'smoke'] as const).map((id) => <button key={id} className="btn" onClick={() => { if (buy(g, id)) { sfx('capture'); keep(); bump(); toast(`${ITEMS[id].name}を買った`); } else { sfx('cancel'); toast('お金が足りません'); } }}>{ITEMS[id].name}<small>{price(g, id)}　持ち{g.bag[id]}</small></button>)}</div></>;
export function Dive() {
  const st = useUI(); const g = st.game!; const c = g.dive!; const [d, setD] = useState<DoorId | null>(null); const doors = c.doors ?? []; const next = c.floor + 1; const last = c.floor >= FLOORS; const keepN = 1 + Math.floor(c.n / 3);
  return <div className="screen growth dive"><header className="growth-head plain"><div><small>百層の迷宮{c.trial ? `　試練${c.trial}段` : ''}　つづけて{c.n}層</small><h1>第{c.floor}層を踏破</h1><p>{last ? 'ここより下はない' : '地上へ帰るか、このまま下りるか'}</p></div></header>
    <div className="growth-body">
      <Tip id="dive">分け前は、地上へ帰ったときに手に入ります。帰らずに下りるほど、1層ごとの分け前が{PACE * 100}%ずつ増えますが、敵も強くなります。途中で倒れると、持ち帰れるのは一部だけです。</Tip>
      <dl className="purse"><div><dt>お金</dt><dd>{c.gold}</dd></div><div><dt>名声</dt><dd>{c.fame}</dd></div><div><dt>刻めるタレント</dt><dd>{keepN}</dd></div></dl>{c.prizes.length > 0 && <p className="hint">主の宝：{c.prizes.join('、')}（もう手もとにあります）</p>}
      <ul className="line-up">{g.party.map((id) => { const m = g.members[id]!; const s = sheetOf(m); return <li key={id}><Face id={id} size={34} /><span><b>{nameOf(id)}</b><Bar v={m.hp} max={s.max} cls={m.hp < s.max * 0.3 ? 'low' : ''} /></span><small className={m.lp <= s.maxLp * 0.4 ? 'low' : ''}>LP {Math.max(0, m.lp)}/{s.maxLp}</small></li>; })}</ul>
      {slabAt(c.floor) && <blockquote className="slab"><small>壁の石板　{c.floor / 5}/{SLABS.length}</small><p>{slabAt(c.floor)}</p></blockquote>}{c.floor % 5 === 0 && !last && <Stall g={g} />}
      {!last && <><h3>第{next}層への扉{isLord(next) ? '（主がいる）' : ''}</h3><p className="hint">次の層の分け前は{paceOf(c.n + 1, c.cut)}倍、敵の強さは+{Math.round(chaseOf(c.n) * 100)}%。{c.cut ? '戦いをやり直したので、倍率は増えません。' : ''}HPは少しもどり、タレントはそのまま残ります。</p>
        <div className="doors">{doors.map((x) => <button key={x} className={`door ${d === x ? 'on' : ''}`} aria-pressed={d === x} onClick={() => { sfx('tap'); setD(x); }}><i aria-hidden><Pic n={DOORS[x].mark} size={26} /></i><span><b>{DOORS[x].name}</b><small>{DOORS[x].desc}</small></span></button>)}</div></>}</div>
    <footer className="row"><button className={`btn ${last ? 'main' : ''}`} disabled={st.busy} onClick={() => { sfx('confirm'); void goUp(); }}><b>地上へ帰る</b><small>分け前を受け取る</small></button>{!last && <button className="btn main" disabled={!d || st.busy} onClick={() => void descendBy(d!)}><b>{d ? '下りる' : '扉を選ぶ'}</b>{d && <small>第{next}層へ</small>}</button>}</footer></div>;
}

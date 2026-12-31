/** 仲間のくわしい紙。盤・能力・技・武器 */
import { useState, type ReactNode } from 'react';
import type { Game } from '../saga/types';
import { ARTS } from '../saga/arts';
import { WEAPON } from '../saga/goods';
import { equip } from '../saga/game';
import { artsFor, sheetOf, spare, weaponName, weaponOf, weaponPower } from '../saga/grow';
import { APT, KINDS, STAT, STATS } from '../saga/kinds';
import { PERSON } from '../saga/people';
import { bump, keep } from '../play/store';
import { sfx } from '../audio/sfx';
import { Bar, Face, HexBoard, Lp, Mark, Sheet, bonusText } from './bits';

export function MemberSheet({ g, id, onClose, go, more: extra }: { g: Game; id: string; onClose: () => void; go?: (id: string) => void; more?: ReactNode }) {
  const m = g.members[id]!; const p = PERSON[id]!; const s = sheetOf(m); const [slot, setSlot] = useState<0 | 1 | null>(null); const arts = artsFor(g, m); const more = bonusText(m.board);
  const put = (wid: number | null) => { equip(m, slot!, wid); sfx('confirm'); setSlot(null); keep(); bump(); };
  return (
    <Sheet title={<><small>{p.epithet}</small>{p.name}</>} onClose={onClose}>
      {go && g.party.length > 1 && <div className="tabs-face">{g.party.map((x) => <button key={x} className={x === id ? 'on' : ''} onClick={() => { sfx('tap'); setSlot(null); go(x); }} aria-label={PERSON[x]!.name}><Face id={x} size={38} /></button>)}</div>}
      <p className="bio">{p.bio}</p>{extra}
      <div className="vital"><span>HP</span><Bar v={m.hp} max={s.max} /><b>{Math.round(m.hp)}<small>/{s.max}</small></b><span>LP</span><Lp v={m.lp} max={s.maxLp} /><b>{m.lp}<small>/{s.maxLp}</small></b></div>
      <div className="board-row"><HexBoard board={m.board} size={196} /><dl className="stats">{STATS.map((k) => <div key={k}><dt title={STAT[k].desc}>{STAT[k].name}</dt><dd>{s.stats[k]}</dd><small>のび{APT[p.apt[k]]}</small></div>)}</dl></div>
      {more && <p className="bonus-text">{more}</p>}
      <h3>武器</h3>
      {([0, 1] as const).map((i) => { const w = weaponOf(g, m.arms[i]); const d = w ? WEAPON[w.def]! : null; return <div key={i} className="line"><button className={`row ${slot === i ? 'on' : ''}`} onClick={() => { sfx('tap'); setSlot(slot === i ? null : i); }}>{w && d ? <><Mark k={d.kind} /><span><b>{weaponName(w)}</b><small>威力{weaponPower(w)}　残り{w.dur}/{d.dur}回{w.dur <= 0 ? '（折れている）' : ''}</small></span></> : <span><b>素手</b><small>何も持っていない</small></span>}<em>{slot === i ? 'やめる' : '持ちかえる'}</em></button>
        {slot === i && <div className="options">{spare(g).length === 0 && <p className="hint">余っている武器がありません。町の店か宝箱で手に入ります。</p>}{spare(g).map((x) => <button key={x.id} className="row" onClick={() => put(x.id)}><Mark k={WEAPON[x.def]!.kind} /><span><b>{weaponName(x)}</b><small>威力{weaponPower(x)}　残り{x.dur}/{WEAPON[x.def]!.dur}回　{KINDS[WEAPON[x.def]!.kind].name}</small></span></button>)}{w && <button className="row" onClick={() => put(null)}><span><b>はずす</b></span></button>}</div>}</div>; })}
      <h3>使える技</h3>
      <ul className="arts-list">{arts.map((a) => { const d = ARTS[a.art]!; return <li key={a.art}><Mark k={d.kind} size={22} /><b>{d.name}</b><small>{d.desc}</small></li>; })}</ul>
      <p className="hint">武器を振るっていると、戦いの中で新しい技をひらめきます。技は武器の種類ごとに4つあります。</p>
    </Sheet>
  );
}

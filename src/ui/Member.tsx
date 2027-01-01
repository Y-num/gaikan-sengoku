/** 仲間のくわしい紙。盤・能力・技・武器 */
import { useState, type ReactNode } from 'react';
import type { Game } from '../saga/types';
import { ARTS } from '../saga/arts';
import { arm, putOn } from '../saga/game';
import { artsFor, canHold, dressUp, fitOf, sheetOf, spare, spareWear, weaponOf } from '../saga/grow';
import { progress } from '../saga/learn';
import { GIFT_MAX } from '../saga/gifts';
import { WEAR_SLOT } from '../saga/gear';
import { ALL_KINDS, APT, KINDS, STAT, STATS } from '../saga/kinds';
import { PERSON } from '../saga/people';
import { bump, keep, toast } from '../play/store';
import { leanText } from '../saga/parley';
import { sfx } from '../audio/sfx';
import { Bar, Face, HexBoard, Lp, Mark, Sheet, bonusText } from './bits';
import { GearRow, GiftCard } from './Gear';

export function MemberSheet({ g, id, onClose, go, more: extra }: { g: Game; id: string; onClose: () => void; go?: (id: string) => void; more?: ReactNode }) {
  const m = g.members[id]!; const p = PERSON[id]!; const s = sheetOf(m); const [slot, setSlot] = useState<0 | 1 | null>(null); const [worn, setWorn] = useState<0 | 1 | null>(null); const arts = artsFor(g, m); const near = progress(m).slice(0, 5); const more = bonusText(m.board);
  const put = (wid: number | null) => { arm(g, m, slot!, wid); sfx('confirm'); setSlot(null); keep(); bump(); }; const wear = (wid: number | null) => { putOn(g, m, worn!, wid); sfx('confirm'); setWorn(null); keep(); bump(); }; const skills = ALL_KINDS.filter((k) => s.skills[k]); const gifts = [...m.gifts.map((x) => ({ x, now: false })), ...m.boost.map((x) => ({ x, now: true }))];
  const best = () => { const n = dressUp(g, m); m.hp = g.trip ? Math.min(m.hp, sheetOf(m).max) : sheetOf(m).max; m.lp = g.trip ? Math.min(m.lp, sheetOf(m).maxLp) : sheetOf(m).maxLp; sfx(n ? 'confirm' : 'cancel'); toast(n ? `装備を${n}つ替えた` : 'いまの装備がいちばん合っています'); setSlot(null); setWorn(null); keep(); bump(); };
  return (
    <Sheet title={<><small>{p.epithet}</small>{p.name}</>} onClose={onClose}>
      {go && g.party.length > 1 && <div className="tabs-face">{g.party.map((x) => <button key={x} className={x === id ? 'on' : ''} onClick={() => { sfx('tap'); setSlot(null); setWorn(null); go(x); }} aria-label={PERSON[x]!.name}><Face id={x} size={38} /></button>)}</div>}
      <p className="bio">{p.bio}</p>{extra}{leanText(id).length > 0 && <ul className="leans" aria-label="話の得手不得手">{leanText(id).map((x) => <li key={x}>{x}</li>)}</ul>}
      <div className="vital"><span>HP</span><Bar v={m.hp} max={s.max} /><b>{Math.round(m.hp)}<small>/{s.max}</small></b><span>LP</span><Lp v={m.lp} max={s.maxLp} /><b>{m.lp}<small>/{s.maxLp}</small></b></div>
      <div className="board-row"><HexBoard board={m.board} size={196} /><dl className="stats">{STATS.map((k) => <div key={k}><dt title={STAT[k].desc}>{STAT[k].name}</dt><dd>{s.stats[k]}</dd><small>のび{APT[p.apt[k]]}</small></div>)}</dl></div>
      {more && <p className="bonus-text">{more}</p>}
      <ul className="skill-list">{skills.map((k) => <li key={k}><Mark k={k} size={20} />{KINDS[k].name}<b>{s.skills[k]}</b>{!!m.know[k] && <i>身</i>}</li>)}</ul>
      <p className="hint">「身」の印は、身についた技能です。札を替えても残ります。</p>
      {near.length > 0 && <><h3>たまっている熟練</h3><ul className="near">{near.map((x) => <li key={x.k}><Mark k={x.k} size={22} /><span>{KINDS[x.k].name}</span><Bar v={x.have} max={x.need} /><small>{x.have >= x.need ? '果たせば身につく' : `あと${x.need - x.have}`}</small></li>)}</ul></>}
      <div className="h3-row"><h3>武器</h3><button className="btn" onClick={best}>おすすめを装備</button></div>
      {([0, 1] as const).map((i) => { const w = weaponOf(g, m.arms[i]); const tail = slot === i ? 'やめる' : '替える'; const press = () => { sfx('tap'); setWorn(null); setSlot(slot === i ? null : i); }; return <div key={i} className="equip">{w ? <GearRow w={w} on={slot === i} onClick={press} right={tail} extra={w.dur <= 0 ? '（折れている）' : ''} /> : <button className={`row ${slot === i ? 'on' : ''}`} onClick={press}><span><b>素手</b><small>何も持っていない</small></span><em>{tail}</em></button>}
        {slot === i && <div className="options">{p.claw && <p className="hint">手で武器を握れないので、爪の武器だけを着けられます。</p>}{spare(g).filter((x) => canHold(id, x)).length === 0 && <p className="hint">余っている武器がありません。町の店か宝箱、敵から手に入ります。</p>}{spare(g).filter((x) => canHold(id, x)).sort((a, b) => fitOf(m, b) - fitOf(m, a)).map((x) => <GearRow key={x.id} w={x} onClick={() => put(x.id)} />)}{w && <button className="row" onClick={() => put(null)}><span><b>はずす</b></span></button>}</div>}</div>; })}
      <h3>防具と飾り</h3>
      {([0, 1] as const).map((i) => { const w = g.wears.find((x) => x.id === m.wear[i]); const tail = worn === i ? 'やめる' : '替える'; const press = () => { sfx('tap'); setSlot(null); setWorn(worn === i ? null : i); }; const o = spareWear(g, i); return <div key={i} className="equip">{w ? <GearRow w={w} on={worn === i} onClick={press} right={tail} /> : <button className={`row ${worn === i ? 'on' : ''}`} onClick={press}><span><b>{WEAR_SLOT[i]}なし</b><small>{o.length ? `予備が${o.length}つある` : '何も身につけていない'}</small></span><em>{tail}</em></button>}
        {worn === i && <div className="options">{o.length === 0 && <p className="hint">余っている{WEAR_SLOT[i]}がありません。</p>}{o.sort((a, b) => fitOf(m, b) - fitOf(m, a)).map((x) => <GearRow key={x.id} w={x} onClick={() => wear(x.id)} />)}{w && <button className="row" onClick={() => wear(null)}><span><b>はずす</b></span></button>}</div>}</div>; })}
      <h3>天賦（刻めるのは{GIFT_MAX}つまで）</h3>
      {!gifts.length && <p className="hint">まだありません。旅の経験がたまると選べます。</p>}<div className="gifts">{gifts.map(({ x, now }, i) => <div key={i} className={now ? 'now' : ''}><GiftCard gift={x} who={id} /></div>)}</div>
      <h3>使える技</h3>
      <ul className="arts-list">{arts.map((a) => { const d = ARTS[a.art]!; return <li key={a.art}><Mark k={d.kind} size={22} /><b>{d.name}</b><small>{d.desc}</small></li>; })}</ul>
      <p className="hint">武器を振るっていると、戦いの中で新しい技をひらめきます。技は武器の種類ごとに4つあります。</p>
    </Sheet>
  );
}

/** 酒場。客から話を聞き出し、余興で場をなごませる */
import { useState } from 'react';
import type { Game, Grade } from '../saga/types';
import { mainTale, refresh } from '../saga/game';
import { ACTS, CLUES, INNS, MOOD_MAX, SEATS, TOPIC, VALUE_MAX, actCheck, askCheck, blocked, buyDen, denHere, denPrice, drinkCost, guestsOf, listen, nightOf, perform, readSaid, seated, talkOf, talker, valueAt, type Act, type Guest, type News } from '../saga/tavern';
import { folkOf, readWish } from '../saga/folk';
import { nameOf } from '../saga/people';
import { weaponName } from '../saga/grow';
import { roll } from '../play/field';
import { honors, jot, tally } from '../play/fame';
import { peak } from '../saga/meta';
import { aboutTower, mageOf } from '../saga/mages';
import { act, bump, keep, toast } from '../play/store';
import { sfx } from '../audio/sfx';
import { Face, Icon } from './bits';
import { GearRow } from './Gear';
import { meet } from '../play/unveil';
import { Pic } from './glyph';

/** 情報の価値 */
export const Worth = ({ n }: { n: number }) => <span className="worth" aria-label={`情報の価値${n}`}>{Array.from({ length: VALUE_MAX }, (_, i) => <i key={i} className={i < n ? 'on' : ''}>★</i>)}</span>;
type Heard = News & { q: string }; const poor = () => { sfx('cancel'); toast('お金が足りません'); };
const done = () => { keep(); bump(); honors(); };

export function Tavern({ g, busy, show }: { g: Game; busy: boolean; show: (id: string) => void }) {
  const inn = INNS[g.at]!; const list = guestsOf(g); const night = nightOf(g); const den = denHere(g); const talk = talkOf(g); const [who, setWho] = useState<number | null>(null); const [heard, setHeard] = useState<Record<string, Heard>>({}); const [word, setWord] = useState<{ q: string; lines: string[] } | null>(null); const [s, setS] = useState(''); const key = (x: Guest) => `${g.day}:${x.i}`; const main = mainTale(g);
  const hear = (x: Guest, treat: boolean) => act(async () => { const cost = drinkCost(g); if (treat && g.gold < cost) { poor(); return; } if (treat) g.gold -= cost; setWord(null); const grade = await roll(askCheck(g, x)); const r = listen(g, x, grade, treat, main); setHeard((h) => ({ ...h, [key(x)]: { ...r, q: treat ? `${inn.drink}をおごって、話を聞いた` : '話を聞いた' } })); if (r.ok) { sfx(x.topic === 'myth' ? 'victory' : 'capture'); jot((m) => peak(m, 'mouth', r.v)); tally('inn'); if (x.topic === 'trade') meet('wares'); if (r.open && r.show && ['hunt', 'lair'].includes(x.topic)) tally('found'); } if (r.up) { refresh(g); toast(r.up); } done(); });
  const play = (a: Act) => act(async () => { if (g.gold < (a.cost?.(g) ?? 0)) { poor(); return; } const grade: Grade = a.kind ? await roll(actCheck(g, a)) : 'good'; const r = perform(g, a, grade); if (!a.kind) sfx('capture'); setWord({ q: a.name, lines: [r.text, ...(r.gold ? [`お金${r.gold > 0 ? '+' : ''}${r.gold}`] : [])] }); done(); });
  const write = () => { const q = s.trim(); if (!q || busy) return; setS(''); const x = readSaid(q); const say = (...lines: string[]) => { sfx('page'); setWord({ q, lines }); }; if (aboutTower(q)) { const m = mageOf(g); meet('mage'); say(`${inn.host}「塔のことなら、${m.role}の${m.name}に聞きな。${m.room}にいる」`); return; }
    if (x?.t === 'act') { const a = ACTS.find((y) => y.id === x.id)!; if (night.acts.includes(a.id)) say(`${inn.host}「それは、きょうはもう見たよ」`); else void play(a); return; }
    if (x?.t === 'topic') { const to = list.find((y) => y.topic === x.topic && !blocked(g, y)) ?? list.find((y) => y.topic === x.topic); if (!to) { say(`${inn.host}「その話にくわしい客は、今夜は来ていないね」`); return; } const no = blocked(g, to); setWho(to.i); if (no) say(!seated(g, to) ? `${to.role}は、ちらりとこちらを見て、グラスに目をもどした。` : `${to.role}「その話は、もうしまいだ」`); else void hear(to, false); return; }
    const w = readWish(q); if (w && w.t !== 'self') { const f = folkOf(g.at).find((y) => y.know !== (w.t === 'road' ? 'place' : 'road'))!; say(`${inn.host}「それなら、${f.role}の${f.name}が話したがっていたよ」`); return; } say(`${inn.host}は、グラスをふく手を止めた。「……${inn.hi}」`); };
  return <>
    <div className="town-card inn-card"><header><Face id={talker(g)} size={42} /><span><b>{inn.name}</b><small>{inn.host}</small></span><em>{nameOf(talker(g))}　話術{talk}</em></header><p>「{inn.hi}」</p><div className="inn-state"><span>場の空気<i className="close-by" aria-label={`${night.mood}/${MOOD_MAX}`}>{Array.from({ length: MOOD_MAX }, (_, i) => <i key={i} className={i < night.mood ? 'on' : ''} />)}</i></span>{g.clues > 0 && <span>伝説の手がかり<b>{g.clues}/{CLUES}</b></span>}</div></div>
    {word && <div className="chat inn-word" key={word.q + word.lines.join()}><div className="reply" aria-live="polite"><p className="you">{word.q}</p>{word.lines.map((x, i) => <p key={i}>{x}</p>)}</div></div>}
    {/* 通されていない席は、次の1つだけが、遠くに見えている */}{SEATS.map((seat, n) => (n === 0 || talk >= SEATS[n - 1]!.need) && <div key={seat.name}><h3>{seat.name}</h3>{list.filter((x) => x.seat === n).map((x) => { const said = heard[key(x)]; const no = blocked(g, x); const shut = !seated(g, x); const on = who === x.i && !shut; return <div key={key(x)} className={`folk ${on ? 'open' : ''} ${shut ? 'shut' : ''}`}><button className="row" disabled={shut} aria-expanded={on} onClick={() => { sfx('tap'); setWho(on ? null : x.i); }}><span className="folk-pic"><Pic n={shut ? 'talk' : TOPIC[x.topic].pic} size={24} /></span><span><b>{x.role}</b>{!shut && <small>{TOPIC[x.topic].name}</small>}</span><em>{no ? <small>{no}</small> : <Worth n={valueAt(talk)} />}</em></button>{on && <Seat g={g} x={x} said={said} no={no} busy={busy} drink={inn.drink} hear={(t) => void hear(x, t)} show={show} />}</div>; })}</div>)}
    {den && <><h3>闇市　<small>あと{den.till - g.day}日</small></h3>{!den.stock.length && <p className="hint">売り切れです。</p>}{den.stock.map((w) => { const n = denPrice(g, w); return <GearRow key={w.id} w={w} onClick={() => { const got = buyDen(g, w); if (!got) { poor(); return; } sfx('capture'); tally('dens'); if (got.rar === 4) tally('legend'); toast(`${weaponName(got)}を買った`); done(); }} right={<span className={g.gold < n ? 'no' : ''}>{n}</span>} />; })}</>}
    <h3>余興</h3><div className="asks">{ACTS.map((a) => { const did = night.acts.includes(a.id); const c = a.cost?.(g) ?? 0; return <button key={a.id} className="btn" disabled={did || busy} onClick={() => void play(a)}>{a.name}<small>{did ? 'きょうはもうした' : [a.kind ? `成功の目 ${actCheck(g, a).rate}%` : '', c ? `お金 ${c}` : ''].filter(Boolean).join('　')}</small></button>; })}</div>
    <form className="free" onSubmit={(e) => { e.preventDefault(); write(); }}><input value={s} onChange={(e) => setS(e.target.value)} placeholder="自由に話しかける" maxLength={60} aria-label="酒場で言うこと" enterKeyHint="send" /><button type="submit" disabled={!s.trim() || busy} aria-label="言う"><Icon n="send" /></button></form></>;
}
function Seat({ g, x, said, no, busy, drink, hear, show }: { g: Game; x: Guest; said?: Heard; no: string | null; busy: boolean; drink: string; hear: (treat: boolean) => void; show: (id: string) => void }) {
  const c = no ? null : askCheck(g, x); const talk = talkOf(g);
  return <div className="chat">{said ? <div className="reply" aria-live="polite"><p className="you">{said.q}</p>{said.ok && <p className="got-worth">情報の価値 <Worth n={said.v} /></p>}{said.lines.map((l, i) => <p key={i}>{l}</p>)}{said.open && <div className="newland"><small>{said.open.tag}</small><b>{said.open.name}</b><p>{said.open.text}</p></div>}{said.show && <button className="btn main" onClick={() => { sfx('page'); show(said.show!.id); }}><b>「{said.show.name}」を地図で見る</b></button>}</div> : <p className="hi">「{x.hi}」</p>}
    {c && <div className="asks"><button className="btn" disabled={busy} onClick={() => hear(false)}>話を聞き出す<small>成功の目 {c.rate}%</small><Worth n={valueAt(talk)} /></button>{valueAt(talk) < VALUE_MAX && <button className="btn" disabled={busy} onClick={() => hear(true)}>{drink}をおごる<small>お金 {drinkCost(g)}</small><Worth n={valueAt(talk, 1)} /></button>}</div>}</div>;
}

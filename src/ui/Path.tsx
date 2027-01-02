/** 仲間ひとりひとりの物語。3話の進みと、生き方の選びどころ、固有技 */
import { useState } from 'react';
import type { Game, Member } from '../saga/types';
import { ARTS } from '../saga/arts';
import { KINDS } from '../saga/kinds';
import { PERSON, nameOf } from '../saga/people';
import { choosePath, rankNow, swapFor, townsOpen } from '../saga/game';
import { CHAPTERS, forkAt, gainOf, pathDone, pathOf, pathTale } from '../saga/paths';
import { answer, callOf, callTown, called, callsAt, canGuide, guide } from '../saga/calls';
import { PATH_KEYS } from '../saga/rank';
import { REGION } from '../saga/sites';
import { TOWN } from '../saga/wares';
import { townName } from '../saga/towns';
import { act, bump, keep, talk, toast } from '../play/store';
import { sfx } from '../audio/sfx';
import { Face, Mark } from './bits';
import { Mods } from './Gear';
import { Trek } from './Trek';

export const Pips = ({ n }: { n: number }) => <span className="path-pips" aria-label={`${CHAPTERS}話のうち${n}話`}>{Array.from({ length: CHAPTERS }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</span>;
/** 2つの生き方から1つを選ぶ。街にいれば選びなおせる */
export function Forks({ g, m, i }: { g: Game; m: Member; i: number }) {
  const p = pathOf(m.id)!; const now = m.path.pick[i]!; const away = (!!g.trip || !!g.dive) && now >= 0;
  return <div className="forks">{p.forks[i]!.map((f, k) => <button key={f.name} className={`fork ${now === k ? 'on' : ''}`} aria-pressed={now === k} disabled={away} onClick={() => { if (!choosePath(g, m.id, i, k)) return; sfx('panel'); keep(); bump(); }}><b>{f.name}</b><Mods list={f.mods} bare /></button>)}</div>;
}
/** 固有技の札 */
export function SoloCard({ id, got }: { id: string; got: boolean }) {
  const p = pathOf(id)!; const a = ARTS[p.art]!;
  return <div className={`solo-card ${got ? 'got' : ''}`}><Mark k={a.kind} size={34} /><span><small>固有技　{KINDS[a.kind].name}</small><b>{a.name}</b><p>{a.desc}</p>{got && <><small>{p.gift.name}</small><Mods list={p.gift.mods} bare /></>}</span></div>;
}
/** 1話ぶんのごほうび。スロットと、身につく力 */
const Gain = ({ id, i }: { id: string; i: number }) => <div className="gain"><span className="mods"><i className="key">スキルスロット+{PATH_KEYS[i + 1]! - PATH_KEYS[i]!}</i></span><Mods list={gainOf(id, i)} /></div>;
const hearOut = (g: Game, id: string) => act(async () => { const title = pathOf(id)!.chapters[g.members[id]!.path.ch]!.title; const l = answer(g, id); if (!l) return; sfx('page'); await talk(l, title); sfx('capture'); keep(); bump(); });
/** 次の話が始まる街。まだ聞いていないうちは、ここから先へ進む手がかりになる */
function Where({ g, m, busy, show }: { g: Game; m: Member; busy: boolean; show?: (id: string) => void }) {
  const to = callTown(m)!; const known = townsOpen(g).includes(to);
  if (to === g.at) return <div className="where"><small>{callOf(m.id, m.path.ch)!.by}</small><button className="btn main" disabled={busy} onClick={() => void hearOut(g, m.id)}><b>話を聞く</b></button></div>;
  if (known) return <div className="where"><span>{townName(to)}</span>{show && <button className="btn" onClick={() => show(to)}>地図で見る</button>}</div>;
  return <div className="where"><span>まだ見ぬ街</span>{canGuide(g, m, rankNow(g)) && <button className="btn" disabled={busy} onClick={() => void act(async () => { const id = guide(g, m.id, rankNow(g)); if (!id) return; sfx('page'); keep(); await talk([[null, `${nameOf(m.id)}は地図を広げ、まだ何も書かれていない所を指でたどった。`], [null, `${REGION[TOWN[id]!.land]!.name}の「${townName(id)}」。そこへ続く道が、地図に描きこまれた。`]], pathOf(m.id)!.title); toast(`${townName(id)}への道がわかった`); bump(); })}>道を聞く</button>}</div>;
}
/** いまいる街で、仲間にかかっている声。聞いたあとは、そのまま旅立てる */
export function Calls({ g, busy }: { g: Game; busy: boolean }) {
  const now = callsAt(g); const then = Object.values(g.members).filter((m) => called(m) && callTown(m) === g.at); if (!now.length && !then.length) return null;
  return <section className="calls"><h3>仲間の物語</h3>{now.map((m) => <div key={m.id} className="call-card"><Face id={m.id} size={44} /><span><small>{callOf(m.id, m.path.ch)!.by}</small><b>{nameOf(m.id)}に話がある</b></span><button className="btn main" disabled={busy} onClick={() => void hearOut(g, m.id)}><b>聞く</b></button></div>)}{then.map((m) => { const t = pathTale(m, rankNow(g)); return t && <Trek key={m.id} t={t} busy={busy} />; })}</section>;
}
/** ひとりぶんの物語 */
export function PathBody({ g, id, busy, out, show }: { g: Game; id: string; busy: boolean; out: boolean; show?: (id: string) => void }) {
  const m = g.members[id]!; const p = pathOf(id); if (!p) return null; const n = m.path.ch; const next = pathTale(m, rankNow(g)); const off = swapFor(g, id);
  return <div className="path-body">
    <ol className="path-line">{p.chapters.map((c, i) => <li key={c.title} className={i < n ? 'done' : i === n ? 'now' : ''}><i>{i + 1}</i><div><b>{i <= n ? c.title : '―'}</b>{i <= n && <Gain id={id} i={i} />}{i < n && i < 2 && <Forks g={g} m={m} i={i} />}{i === n && next && (!called(m) && !out ? <Where g={g} m={m} busy={busy} show={show} /> : out ? <small>{c.land}</small> : <>{off && <small className="swap">{nameOf(off)}と入れかわって、隊に入る</small>}<Trek t={next} busy={busy} /></>)}</div></li>)}</ol>
    {pathDone(m) && <SoloCard id={id} got />}
  </div>;
}
/** クエストの画面にならべる、仲間みんなの物語 */
export function PathList({ g, busy, out, show }: { g: Game; busy: boolean; out: boolean; show: (id: string) => void }) {
  const ready = (m: Member) => called(m) || callTown(m) === g.at; const list = Object.values(g.members).filter((m) => pathOf(m.id)).sort((a, b) => Number(pathDone(a)) - Number(pathDone(b)) || Number(!ready(a)) - Number(!ready(b)) || Number(!g.party.includes(a.id)) - Number(!g.party.includes(b.id))); const [who, setWho] = useState<string | null>(() => list.find((m) => forkAt(m) >= 0)?.id ?? null);
  return <div className="paths">{list.map((m) => { const on = who === m.id; const p = pathOf(m.id)!; return <section key={m.id} className={on ? 'open' : ''}><button className="row" aria-expanded={on} onClick={() => { sfx('tap'); setWho(on ? null : m.id); }}><Face id={m.id} size={46} /><span><b>{p.title}</b><small>{PERSON[m.id]!.name}{pathDone(m) ? '' : called(m) ? '　旅立てる' : `　${townsOpen(g).includes(callTown(m)!) ? townName(callTown(m)!) : 'まだ見ぬ街'}`}</small></span>{forkAt(m) >= 0 && <i className="news-dot" />}<em>{pathDone(m) ? <small>{ARTS[p.art]!.name}</small> : <Pips n={m.path.ch} />}</em></button>{on && <PathBody g={g} id={m.id} busy={busy} out={out} show={show} />}</section>; })}</div>;
}
/** 冒険の結果に出す、物語の進み */
export function PathStep({ g, id, ch }: { g: Game; id: string; ch: number }) {
  const m = g.members[id]; if (!m) return null; return ch < 2 ? <div className="path-step"><small>{nameOf(id)}が得た力</small><Gain id={id} i={ch} /><small>生き方</small><Forks g={g} m={m} i={ch} /></div> : <div className="path-step"><small>{nameOf(id)}が固有技を身につけた</small><Gain id={id} i={ch} /><SoloCard id={id} got /></div>;
}

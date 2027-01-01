/** 仲間ひとりひとりの物語。3話の進みと、生き方の選びどころ、固有技 */
import { useState } from 'react';
import type { Game, Member } from '../saga/types';
import { ARTS } from '../saga/arts';
import { KINDS } from '../saga/kinds';
import { PERSON, nameOf } from '../saga/people';
import { choosePath, rankNow, swapFor } from '../saga/game';
import { CHAPTERS, PATH_HP, forkAt, pathDone, pathOf, pathTale } from '../saga/paths';
import { bump, keep } from '../play/store';
import { sfx } from '../audio/sfx';
import { Face, Mark } from './bits';
import { Mods } from './Gear';
import { Trek } from './Trek';

const Pips = ({ n }: { n: number }) => <span className="path-pips" aria-label={`${CHAPTERS}話のうち${n}話`}>{Array.from({ length: CHAPTERS }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</span>;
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
/** ひとりぶんの物語 */
export function PathBody({ g, id, busy, out }: { g: Game; id: string; busy: boolean; out: boolean }) {
  const m = g.members[id]!; const p = pathOf(id); if (!p) return null; const n = m.path.ch; const next = pathTale(m, rankNow(g)); const off = swapFor(g, id);
  return <div className="path-body">
    <ol className="path-line">{p.chapters.map((c, i) => <li key={c.title} className={i < n ? 'done' : i === n ? 'now' : ''}><i>{i + 1}</i><div><b>{i <= n ? c.title : '―'}</b>{i < n && i < 2 && <><small>最大HP+{PATH_HP}</small><Forks g={g} m={m} i={i} /></>}{i === n && next && (out ? <small>{c.land}</small> : <>{off && <small className="swap">{nameOf(off)}と入れかわって、隊に入る</small>}<Trek t={next} busy={busy} /></>)}</div></li>)}</ol>
    <SoloCard id={id} got={pathDone(m)} />
  </div>;
}
/** クエストの画面にならべる、仲間みんなの物語 */
export function PathList({ g, busy, out }: { g: Game; busy: boolean; out: boolean }) {
  const list = Object.values(g.members).filter((m) => pathOf(m.id)).sort((a, b) => Number(pathDone(a)) - Number(pathDone(b)) || Number(!g.party.includes(a.id)) - Number(!g.party.includes(b.id))); const [who, setWho] = useState<string | null>(() => list.find((m) => forkAt(m) >= 0)?.id ?? null);
  return <div className="paths">{list.map((m) => { const on = who === m.id; const p = pathOf(m.id)!; return <section key={m.id} className={on ? 'open' : ''}><button className="row" aria-expanded={on} onClick={() => { sfx('tap'); setWho(on ? null : m.id); }}><Face id={m.id} size={46} /><span><b>{p.title}</b><small>{PERSON[m.id]!.name}</small></span>{forkAt(m) >= 0 && <i className="news-dot" />}<em>{pathDone(m) ? <small>{ARTS[p.art]!.name}</small> : <Pips n={m.path.ch} />}</em></button>{on && <PathBody g={g} id={m.id} busy={busy} out={out} />}</section>; })}</div>;
}
/** 冒険の結果に出す、物語の進み */
export function PathStep({ g, id, ch }: { g: Game; id: string; ch: number }) {
  const m = g.members[id]; if (!m) return null; return ch < 2 ? <div className="path-step"><small>{nameOf(id)}の生き方　最大HP+{PATH_HP}</small><Forks g={g} m={m} i={ch} /></div> : <div className="path-step"><small>{nameOf(id)}が固有技を身につけた</small><SoloCard id={id} got /></div>;
}

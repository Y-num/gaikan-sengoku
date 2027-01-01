/** 百層の迷宮の入口。入る深さと、連れていく仲間を決めて潜る */
import { useState } from 'react';
import type { Game } from '../saga/types';
import { FLOORS, ZONE, zoneOf, zonePlace } from '../saga/depths';
import { CREW, gates } from '../saga/run';
import { CURIOS } from '../saga/curios';
import { TRIAL_MAX } from '../saga/dive';
import { nameOf } from '../saga/people';
import { LAND } from '../three/world';
import { sfx } from '../audio/sfx';
import { useUI } from '../play/store';
import { plungeIn } from '../play/field';
import { Face } from './bits';
import { CurioBook } from './Curio';
import { Pips } from './Path';
import { came } from './Trek';

const last = { trial: 0, who: null as string[] | null, from: 1 };
export function Depths({ g, busy }: { g: Game; busy: boolean }) {
  const { meta } = useUI(); const open = gates(g.deep); const [from, setFrom] = useState(open.includes(last.from) ? last.from : 1); const [lv, setLv] = useState(Math.min(last.trial, meta.trial)); const [book, setBook] = useState(false); const all = Object.keys(g.members).filter((id) => id !== g.hero);
  const [who, setWho] = useState<string[]>(() => (last.who?.filter((id) => all.includes(id)) ?? g.party.filter((id) => id !== g.hero)).slice(0, CREW - 1)); const z = zoneOf(from); const p = zonePlace(z); const step = (k: number) => { sfx('tap'); setLv((last.trial = Math.max(0, Math.min(meta.trial, lv + k)))); };
  const turn = (id: string) => { sfx('tap'); const n = who.includes(id) ? who.filter((x) => x !== id) : [...who, id].slice(-(CREW - 1)); last.who = n; setWho(n); }; const seen = CURIOS.filter((x) => meta.stats[`cu:${x.id}`]).length;
  return <>
    <div className="deep-head"><span className="deepest"><small>最深</small><b>{g.deep}</b><i>/{FLOORS}層</i></span><button className="btn" onClick={() => { sfx('page'); setBook(true); }}>遺物の記録<small>{seen}/{CURIOS.length}</small></button></div>
    <nav className="zones" aria-label="潜りはじめる層">{Array.from({ length: 10 }, (_, i) => { const l = LAND[zonePlace(i).terrain]; const n = i * ZONE + 1; const far = !open.includes(n); return <button key={i} disabled={far} className={`${z === i ? 'on' : ''} ${far ? 'far' : ''}`} style={{ '--a': l.a, '--b': l.rock } as React.CSSProperties} onClick={() => { sfx('tap'); last.from = n; setFrom(n); }} aria-label={`第${n}層から潜る`}>{n}<small>層から</small></button>; })}</nav>
    <h2 className="zone-name">{p.name}</h2><p className="hint">{p.desc}</p>
    <h3>連れていく仲間　<small>{1 + who.length}/{CREW}人</small></h3>
    <div className="delvers"><span className="delver on lead"><Face id={g.hero} size={54} /><b>{nameOf(g.hero)}</b><Pips n={g.members[g.hero]!.path.ch} /></span>{all.map((id) => <button key={id} className={`delver ${who.includes(id) ? 'on' : ''}`} aria-pressed={who.includes(id)} onClick={() => turn(id)}><Face id={id} size={54} /><b>{nameOf(id)}</b><Pips n={g.members[id]!.path.ch} /></button>)}</div>
    {meta.trial > 0 && <div className="trial"><span><b>試練{lv}段</b><small>{lv ? `敵の強さ+${lv * 16}%、名声+${lv * 40}%、お金+${lv * 20}%、エリートが増える` : ''}{lv >= TRIAL_MAX ? '　いちばん上の段' : ''}</small></span><button className="btn" disabled={lv <= 0} onClick={() => step(-1)} aria-label="試練を下げる">−</button><button className="btn" disabled={lv >= meta.trial} onClick={() => step(1)} aria-label="試練を上げる">+</button></div>}
    <button className="btn main wide" disabled={busy} onClick={() => { came.floor = true; last.who = who; void plungeIn(who, from, lv); }}><b>第{from}層から潜る</b></button>{book && <CurioBook onClose={() => setBook(false)} />}
  </>;
}

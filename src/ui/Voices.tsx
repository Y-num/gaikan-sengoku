/** 街の人。1人に1つずつ、その人だけの出来事がある */
import { useState } from 'react';
import type { Game } from '../saga/types';
import { mainTale, rankNow, refresh } from '../saga/game';
import { ask, canDeep, folkOf, readWish, type Folk } from '../saga/folk';
import { YARN, confide, joinYarn, shutRoad, yarnReady } from '../saga/yarn';
import type { Got } from '../saga/gift';
import { hashPick } from '../saga/rng';
import { townName } from '../saga/towns';
import { honors, pursue, tally } from '../play/fame';
import { bump, keep } from '../play/store';
import { sfx } from '../audio/sfx';
import { Icon } from './bits';
import { Pic } from './glyph';
import { Gots } from './Gots';
import { MageRow } from './Mage';
import { aboutTower, mageOf } from '../saga/mages';
import { folkKin } from '../saga/kin';
import { gone } from '../saga/life';
import { Houses, KinTalk } from './Kin';
import { known, meet } from '../play/unveil';

const PIC = { place: 'eye', road: 'key', both: 'talk' }; const WAIT = ['となりに座る', '黙って待つ', '杯をわたす', 'いっしょに歩く', 'うなずく'];
type Said = { q: string; lines: string[]; got?: Got[]; show?: { id: string; name: string } };

export function Voices({ g, busy, show, first = null }: { g: Game; busy: boolean; show: (id: string) => void; /** はじめから話しかけている人 */ first?: string | null }) {
  const [who, setWho] = useState<string | null>(first); const [said, setSaid] = useState<Record<string, Said>>({}); const rank = rankNow(g);
  const tell = (id: string, r: Said) => { setSaid((x) => ({ ...x, [id]: r })); sfx(r.got?.some((x) => x.land) ? 'victory' : r.got ? 'capture' : 'page'); for (const x of r.got ?? []) { if (x.show && x.tag !== '下調べ') pursue('found'); if (x.tag === '特産品' || x.tag === '相場が動いた') meet('wares'); } refresh(g); keep(); bump(); honors(); };
  return <>
    <h3>{townName(g.at)}の人々</h3>
    {folkOf(g.at).filter((f) => !gone(g, folkKin(g, f.id)?.id ?? '')).map((f) => { const on = who === f.id; const hot = canDeep(g, f.id) || yarnReady(g, f.id, rank); return <div key={f.id} className={`folk ${on ? 'open' : ''}`}><button className="row" aria-expanded={on} onClick={() => { sfx('tap'); setWho(on ? null : f.id); }}><span className="folk-pic"><Pic n={PIC[f.know]} size={24} /></span><span><b>{f.name}<small>{f.role}</small></b></span>{hot && <em><i className="newdot" aria-label="何かあったようだ" /></em>}</button>{on && <Chat g={g} f={f} said={said[f.id]} tell={(r) => tell(f.id, r)} show={show} />}{on && known(g, 'homes') && folkKin(g, f.id) && <KinTalk g={g} k={folkKin(g, f.id)!} busy={busy} bare />}</div>; })}
    {known(g, 'mage') && <><h3>術士</h3><MageRow g={g} on={who === 'mage'} flip={() => { sfx('tap'); setWho(who === 'mage' ? null : 'mage'); }} busy={busy} show={show} /></>}{known(g, 'homes') && <Houses g={g} busy={busy} first={first?.includes('.') ? first : null} />}</>;
}
function Chat({ g, f, said, tell, show }: { g: Game; f: Folk; said?: Said; tell: (r: Said) => void; show: (id: string) => void }) {
  const [s, setS] = useState(''); const rank = rankNow(g); const yarn = YARN[f.id]!; const shut = shutRoad(g, f.id, rank); const ready = yarnReady(g, f.id, rank); const deep = canDeep(g, f.id);
  const write = () => { const q = s.trim(); if (!q) return; setS(''); if (aboutTower(q)) { const m = mageOf(g); meet('mage'); tell({ q, lines: [`「塔のことなら、${m.role}の${m.name}だね。${m.room}にいるよ」`] }); return; } const w = readWish(q); if (!w) { tell({ q, lines: [`${f.name}は首をかしげた。「すまん、もう1度言ってくれるか」`] }); return; } const r = ask(g, f.id, w, rank); if (r.got) tally('chat'); tell({ q, lines: [...r.lines, ...(r.quest ? [`サブクエスト「${r.quest}」を引き受けた。`] : []), ...(r.land ? [`地図に「${r.land}」が書きこまれた。`] : [])], ...(r.got ? { got: [{ tag: r.got.t === 'site' ? '新しい場所' : '道がひらけた', name: r.got.name, show: r.got.id }] } : {}) }); };
  const way = (k: 0 | 1) => { const r = joinYarn(g, f.id, k, rank, mainTale(g)); tally('chat'); tell({ q: yarn.ways[k].label, lines: r.text.split('\n'), got: r.got }); };
  return <div className="chat">{said ? <div className="reply" aria-live="polite" key={said.q + said.lines.join()}><p className="you">{said.q}</p>{said.lines.map((x, i) => <p key={i}>{x}</p>)}{said.got && <Gots list={said.got} show={show} />}</div> : <p className="hi">{ready ? yarn.scene : deep ? `${f.name}は、何か言いかけて、やめた。` : shut ?? `「${f.hi}」`}</p>}
    {ready && <div className="yarn">{yarn.ways.map((w, k) => <button key={w.label} className="btn" onClick={() => way(k as 0 | 1)}>{w.label}</button>)}</div>}{deep && <button className="btn" onClick={() => { const r = confide(g, f.id, rank); tally('chat'); tell({ q: hashPick(WAIT, f.id), lines: r.lines, got: r.got }); }}>{hashPick(WAIT, f.id)}</button>}
    <form className="free" onSubmit={(e) => { e.preventDefault(); write(); }}><input value={s} onChange={(e) => setS(e.target.value)} placeholder="話しかける" maxLength={60} aria-label={`${f.name}に話すこと`} enterKeyHint="send" /><button type="submit" disabled={!s.trim()} aria-label="話す"><Icon n="send" /></button></form></div>;
}

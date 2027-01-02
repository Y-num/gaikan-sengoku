/** 街の会話。だれに、何を聞くかで、見つかる場所や街が変わる */
import { useState } from 'react';
import type { Game } from '../saga/types';
import { discount, rankNow, refresh } from '../saga/game';
import { CLOSE, ask, askedToday, canDeep, closeness, confide, folkOf, readWish, treat, treatCost, treatWare, waiting, type Folk, type Reply, type Wish } from '../saga/folk';
import { REGIONS } from '../saga/sites';
import { SHOP_TOP, TOWN, WARE } from '../saga/wares';
import { townName } from '../saga/towns';
import { honors, pursue, tally } from '../play/fame';
import { TIPS } from '../saga/tavern';
import { Worth } from './Tavern';
import { bump, keep, toast } from '../play/store';
import { sfx } from '../audio/sfx';
import { Icon } from './bits';
import { Pic } from './glyph';
import { MageRow } from './Mage';
import { aboutTower, mageOf } from '../saga/mages';
import { folkKin } from '../saga/kin';
import { gone } from '../saga/life';
import { Houses, KinTalk } from './Kin';
import { known, meet } from '../play/unveil';

const KNOWS = { place: '近くの場所', road: 'よその街への道', both: '場所と道' }; const PIC = { place: 'eye', road: 'key', both: 'talk' };
const near: [string, Wish][] = [['近くの場所', { t: 'place' }], ['強い敵の居場所', { t: 'place', kind: 'boss' }], ['宝や素材のある所', { t: 'place', kind: 'gather' }], ['古い遺跡や奥地', { t: 'place', kind: 'reach' }]]; const road: [string, Wish] = ['よその街への道', { t: 'road' }];
const MENU: Record<Folk['know'], [string, Wish][]> = { place: near, road: [road], both: [near[0]!, road, near[2]!] };
type Said = Reply & { q: string };

export function Voices({ g, busy, show, first = null }: { g: Game; busy: boolean; show: (id: string) => void; /** はじめから話しかけている人 */ first?: string | null }) {
  const [who, setWho] = useState<string | null>(first); const [said, setSaid] = useState<Record<string, Said>>({}); const wait = waiting(g, g.at);
  const tell = (id: string, q: string, r: Reply) => { setSaid((x) => ({ ...x, [id]: { ...r, q } })); if (r.got) { sfx(r.land ? 'victory' : 'capture'); tally('chat'); pursue('found'); } else sfx('page'); keep(); bump(); honors(); };
  return <>
    <h3>{townName(g.at)}の人々　<small>{wait.length ? `聞いたまま行っていない場所 ${wait.length}か所` : ''}</small></h3>
    {folkOf(g.at).filter((f) => !gone(g, folkKin(g, f.id)?.id ?? '')).map((f) => { const on = who === f.id; const c = Math.min(CLOSE, closeness(g, f.id)); const done = askedToday(g, f.id); return <div key={f.id} className={`folk ${on ? 'open' : ''}`}><button className="row" aria-expanded={on} onClick={() => { sfx('tap'); setWho(on ? null : f.id); }}><span className="folk-pic"><Pic n={PIC[f.know]} size={24} /></span><span><b>{f.name}<small>{f.role}</small></b><small>{KNOWS[f.know]}</small></span><em>{canDeep(g, f.id) ? <small className="deep">打ち明け話</small> : <small className={done ? '' : 'can'}>{done ? 'きょうは聞いた' : '話せる'}</small>}<i className="close-by" aria-label={`なじみ ${c}/${CLOSE}`}>{Array.from({ length: CLOSE }, (_, i) => <i key={i} className={i < c ? 'on' : ''} />)}</i></em></button>{on && <Chat g={g} f={f} said={said[f.id]} tell={(q, r) => tell(f.id, q, r)} show={show} />}{on && known(g, 'homes') && folkKin(g, f.id) && <KinTalk g={g} k={folkKin(g, f.id)!} busy={busy} bare />}</div>; })}
    {known(g, 'mage') && <><h3>術士</h3><MageRow g={g} on={who === 'mage'} flip={() => { sfx('tap'); setWho(who === 'mage' ? null : 'mage'); }} busy={busy} show={show} /></>}{known(g, 'homes') && <Houses g={g} busy={busy} first={first?.includes('.') ? first : null} />}</>;
}
function Chat({ g, f, said, tell, show }: { g: Game; f: Folk; said?: Said; tell: (q: string, r: Reply) => void; show: (id: string) => void }) {
  const [s, setS] = useState(''); const done = askedToday(g, f.id); const cost = Math.round(treatCost(g) * discount(g)); const ware = treatWare(g); const put = (q: string, w: Wish) => tell(q, ask(g, f.id, w, rankNow(g)));
  const write = () => { const q = s.trim(); if (!q) return; setS(''); if (aboutTower(q)) { const m = mageOf(g); meet('mage'); tell(q, { lines: [`「塔のことなら、${m.role}の${m.name}だね。${m.room}にいるよ」`], spent: false }); return; } const w = readWish(q); if (w) put(q, w); else tell(q, { lines: [`${f.name}は首をかしげた。`, '「場所のことか、よその街のことか、それともわたしのことか。もう少しくわしく言ってくれるかい」'], spent: false }); };
  const give = (w?: string) => { if (!treat(g, f.id, cost, w)) { sfx('cancel'); toast('お金が足りません'); return; } refresh(g); tell(w ? `${WARE[w]!.name}を渡した` : '1杯ごちそうした', { lines: [w ? '「こいつは、うれしいね。ほしかったんだ」' : '「気前がいいね。なら、もう1つだけ話そう」'], spent: false }); };
  return <div className="chat">{said ? <div className="reply" aria-live="polite" key={said.q + said.lines.join()}><p className="you">{said.q}</p>{said.lines.map((x, i) => <p key={i}>{x}</p>)}{said.land && <div className="newland"><small>地図が広がった</small><b>{said.land}</b>{REGIONS.filter((r) => r.name === said.land).map((r) => <p key={r.id}>{r.say}</p>)}</div>}{said.quest && <div className="newland"><small>サブクエスト</small><b>{said.quest}</b></div>}{said.tip && <div className="newland"><small>下調べ　<Worth n={said.tip} /></small><p>{TIPS[said.tip]}</p></div>}{said.got && <button className="btn main" onClick={() => { sfx('page'); show(said.got!.id); }}><b>「{said.got.name}」を地図で見る</b></button>}</div> : <p className="hi">「{f.hi}」</p>}
    {canDeep(g, f.id) && <button className="btn" onClick={() => { const r = confide(g, f.id); tell('ゆっくり話を聞いた', r); if (r.up) { refresh(g); toast(`${townName(f.at)}の流通レベルが${r.up}になった${r.up >= SHOP_TOP ? `。「${TOWN[f.at]!.prideName}」を贈られた` : ''}`); } }}>打ち明け話を聞く</button>}
    {done ? <div className="asks"><button className="btn" onClick={() => give()}>1杯ごちそうする<small>お金 {cost}</small></button>{ware && <button className="btn" onClick={() => give(ware)}>{WARE[ware]!.name}を渡す</button>}</div> : <div className="asks">{MENU[f.know].map(([q, w]) => <button key={q} className="btn" onClick={() => put(`${q}を聞いた`, w)}>{q}</button>)}</div>}
    <form className="free" onSubmit={(e) => { e.preventDefault(); write(); }}><input value={s} onChange={(e) => setS(e.target.value)} placeholder="自由に聞く" maxLength={60} aria-label={`${f.name}に聞くこと`} enterKeyHint="send" /><button type="submit" disabled={!s.trim()} aria-label="聞く"><Icon n="send" /></button></form></div>;
}

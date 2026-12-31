/** 隊を分ける画面と、罠が働いた瞬間の画面 */
import { useState } from 'react';
import type { Game, JobId, Kind } from '../saga/types';
import * as Q from '../saga/squad';
import { guardsFor, trapTitle } from '../saga/hands';
import { meeting } from '../saga/trip';
import { KINDS } from '../saga/kinds';
import { nameOf } from '../saga/people';
import { sheetOf } from '../saga/grow';
import { useUI } from '../play/store';
import { braceBy, closeSquad, sendSquad } from '../play/field';
import { sfx } from '../audio/sfx';
import { Face, Icon, Mark, Sheet } from './bits';

/** だれを行かせるか。その用事に合う技能のうち、いちばん高いものを見せる */
export const Team = ({ g, title, note, go, stay, ids, kinds, team, set }: { g: Game; title: string; note: string; go: string; stay: string; ids: string[]; kinds: Kind[]; team: string[]; set: (t: string[]) => void }) => <div className="split"><p><b>{title}</b><small>{note}</small></p><div>{ids.map((id) => { const s = sheetOf(g.members[id]!).skills; const k = [...kinds].sort((a, b) => (s[b] ?? 0) - (s[a] ?? 0))[0]!; const on = team.includes(id); return <button key={id} className={on ? 'on' : ''} aria-pressed={on} onClick={() => { sfx('tap'); set(on ? team.filter((x) => x !== id) : [...team, id]); }}><Face id={id} size={44} /><b>{nameOf(id)}</b><small>{s[k] ? `${KINDS[k].name}${s[k]}` : '心得なし'}</small><i>{on ? go : stay}</i></button>; })}</div></div>;

export function Squad() {
  const st = useUI(); const g = st.game!; const q = st.squad!; const face = !!meeting(g.trip!); const jobs = Q.jobsNow(g); const can = Q.eligible(g); const [job, setJob] = useState<JobId>(q.job ?? jobs.find((j) => !Q.jobLock(g, j)) ?? jobs[0]!);
  const best = (j: JobId) => [...can].sort((a, b) => Q.jobCheck(g, j, [b]).rate - Q.jobCheck(g, j, [a]).rate).slice(0, 1); const [team, setTeam] = useState<string[]>(q.team.length ? q.team : best(job)); const why = Q.jobLock(g, job, team); const ck = why ? null : Q.jobCheck(g, job, team); const j = Q.JOBS[job];
  return <Sheet title={<><small>{face ? '敵の前で' : '別働隊を出す'}</small>隊を分ける</>} onClose={closeSquad} cls="river">
    <p className="hint">{face ? '分かれた者がしくじると、残りの者だけで戦います。' : `離れている間は、残りの者だけで進み、戦います。${nameOf(g.hero)}は残ります。`}</p>
    <div className="ways">{jobs.map((id) => { const no = Q.jobLock(g, id); const x = Q.JOBS[id]; const n = Q.jobTurns(g, id); return <button key={id} className={`way ${job === id ? 'on' : ''} ${no ? 'no' : ''}`} aria-pressed={job === id} onClick={() => { sfx(no ? 'cancel' : 'tap'); setJob(id); if (!q.team.length && !no) setTeam(best(id)); }}><Mark k={x.kinds[0]!} size={30} /><span><b>{x.name}</b><small>{no ?? `${Q.kindNames(Q.jobKinds(g, id))}${n ? `　${n}ターン` : ''}`}</small></span></button>; })}</div>
    <p className="way-desc">{j.desc}。</p>
    <Team g={g} title="行く者" note={`${Q.kindNames(Q.jobKinds(g, job))}の心得があると、うまくいきます。人数が多いほど楽です`} go="行く" stay="残る" ids={can} kinds={Q.jobKinds(g, job)} team={team} set={setTeam} />
    <div className="go"><button className="btn main" disabled={!ck || st.busy} onClick={() => { sfx('confirm'); void sendSquad(job, team); }}><b>{why ?? `${team.length}人を行かせる`}</b>{ck && <small>成功の目 {ck.rate}%　{nameOf(ck.who)}の{KINDS[ck.kind].name}</small>}</button></div>
    <button className="btn ghost" onClick={closeSquad}>やめておく</button></Sheet>;
}

/** 罠が働いた。どう切り抜けるかを、その場で選ぶ */
export function Brace() {
  const st = useUI(); const g = st.game!; const b = st.brace!; const list = guardsFor(g, b.trap); const [s, setS] = useState('');
  return <Sheet title={<><small>罠が働いた</small>{trapTitle(b.trap)}だ！</>} cls="river"><p className="hint">どう切り抜けますか。心得のある技能ごとに、手が増えます。</p>
    <div className="ways">{list.map((x) => <button key={x.d.id} className="way" onClick={() => { sfx('confirm'); b.end(x); }}><Mark k={x.check.kind} size={30} /><span><b>{x.d.name}</b><small>{nameOf(x.check.who)}　{x.d.desc}</small></span><em>{x.check.rate}<small>%</small></em></button>)}</div>
    <form className="free" onSubmit={(e) => { e.preventDefault(); braceBy(s); }}><input value={s} onChange={(e) => setS(e.target.value)} placeholder="とっさの手を書く" maxLength={60} aria-label="とっさの手" enterKeyHint="send" /><button type="submit" disabled={!s.trim()} aria-label="この手で挑む"><Icon n="send" /></button></form></Sheet>;
}

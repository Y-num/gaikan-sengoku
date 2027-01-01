/** 隊を分ける画面と、罠が働いた瞬間の画面 */
import { useState } from 'react';
import type { Game, JobId, Kind } from '../saga/types';
import * as Q from '../saga/squad';
import { guardsFor, trapTitle } from '../saga/hands';
import { partLock } from '../saga/band';
import { meeting } from '../saga/trip';
import { KINDS } from '../saga/kinds';
import { nameOf } from '../saga/people';
import { sheetOf } from '../saga/grow';
import { useUI } from '../play/store';
import { braceBy, closeSquad, march, sendSquad } from '../play/field';
import { sfx } from '../audio/sfx';
import { Face, Icon, Mark, Sheet } from './bits';

/** だれを行かせるか。その用事に合うスキルのうち、いちばん高いものを見せる */
export const Team = ({ g, title, note, go, stay, ids, kinds, team, set }: { g: Game; title: string; note: string; go: string; stay: string; ids: string[]; kinds: Kind[]; team: string[]; set: (t: string[]) => void }) => <div className="split"><p><b>{title}</b><small>{note}</small></p><div>{ids.map((id) => { const s = sheetOf(g.members[id]!).skills; const k = [...kinds].sort((a, b) => (s[b] ?? 0) - (s[a] ?? 0))[0]!; const on = team.includes(id); return <button key={id} className={on ? 'on' : ''} aria-pressed={on} onClick={() => { sfx('tap'); set(on ? team.filter((x) => x !== id) : [...team, id]); }}><Face id={id} size={44} /><b>{nameOf(id)}</b><small>{s[k] ? `${KINDS[k].name}${s[k]}` : 'スキルなし'}</small><i>{on ? go : stay}</i></button>; })}</div></div>;

/** 隊の分け方。盤の上で2つの隊を動かすか、用事をたのんで送り出すか */
export function Squad() {
  const st = useUI(); const g = st.game!; const q = st.squad!; const face = !!meeting(g.trip!); const [how, setHow] = useState<'march' | 'job'>(!face && (q.job === 'march' || !q.job) ? 'march' : 'job');
  return <Sheet title={<><small>{face ? '敵の前で' : '二手に分かれる'}</small>隊を分ける</>} onClose={closeSquad} cls="river">{!face && <div className="seg"><button className={how === 'march' ? 'on' : ''} onClick={() => { sfx('tap'); setHow('march'); }}>2つの隊で進む</button><button className={how === 'job' ? 'on' : ''} onClick={() => { sfx('tap'); setHow('job'); }}>用事をたのむ</button></div>}{how === 'march' ? <March g={g} first={q.team} /> : <Errand />}</Sheet>;
}
const MARCH_KINDS: Kind[] = ['lore', 'sneak', 'swim', 'climb', 'build', 'lock', 'trap', 'talk', 'aid'];
function March({ g, first }: { g: Game; first: string[] }) {
  const st = useUI(); const [team, setTeam] = useState<string[]>(first); const ids = g.party.filter((id) => g.members[id]!.lp > 0); const why = partLock(g, team);
  return <><p className="hint">どちらの隊も、盤の上を自分で動かせます。<b>両方が1回ずつ動いて1ターン</b>なので、同じ期限で2倍動けます。</p>
    <ul className="tryit"><li><b>挟みうち</b>敵と会ったとき、となりのマスにいる隊が駆けつけ、先に動けます</li><li><b>合流</b>同じマスに入ると、1つの隊にもどります</li><li><b>危うさ</b>離れていると、その場の者だけで戦います。{nameOf(g.hero)}のいない隊が敗れると、傷だらけで逃げもどります</li></ul>
    <Team g={g} title="別の隊に入る者" note="川や錠に合うスキルの者を、それぞれの隊に入れておくと安心です" go="別の隊" stay="いまの隊" ids={ids} kinds={MARCH_KINDS} team={team} set={setTeam} />
    <div className="go"><button className="btn main" disabled={!!why || st.busy} onClick={() => void march(team)}><b>{why ?? `${team.length}人と${ids.length - team.length}人に分かれる`}</b></button></div><button className="btn ghost" onClick={closeSquad}>やめておく</button></>;
}
function Errand() {
  const st = useUI(); const g = st.game!; const q = st.squad!; const face = !!meeting(g.trip!); const jobs = Q.jobsNow(g); const can = Q.eligible(g); const [job, setJob] = useState<JobId>((q.job === 'march' ? null : q.job) ?? jobs.find((j) => !Q.jobLock(g, j)) ?? jobs[0]!);
  const best = (j: JobId) => [...can].sort((a, b) => Q.jobCheck(g, j, [b]).rate - Q.jobCheck(g, j, [a]).rate).slice(0, 1); const [team, setTeam] = useState<string[]>(q.team.length ? q.team : best(job)); const why = Q.jobLock(g, job, team); const ck = why ? null : Q.jobCheck(g, job, team); const j = Q.JOBS[job];
  return <>
    <p className="hint">{face ? '分かれた者がしくじると、残りの者だけで戦います。' : `離れている間は、残りの者だけで進み、戦います。${nameOf(g.hero)}は残ります。`}</p>
    <div className="ways">{jobs.map((id) => { const no = Q.jobLock(g, id); const x = Q.JOBS[id]; const n = Q.jobTurns(g, id); return <button key={id} className={`way ${job === id ? 'on' : ''} ${no ? 'no' : ''}`} aria-pressed={job === id} onClick={() => { sfx(no ? 'cancel' : 'tap'); setJob(id); if (!q.team.length && !no) setTeam(best(id)); }}><Mark k={x.kinds[0]!} size={30} /><span><b>{x.name}</b><small>{no ?? `${Q.kindNames(Q.jobKinds(g, id))}${n ? `　${n}ターン` : ''}`}</small></span></button>; })}</div>
    <p className="way-desc">{j.desc}。</p>
    <Team g={g} title="行く者" note={`${Q.kindNames(Q.jobKinds(g, job))}のスキルがあると、うまくいきます。人数が多いほど楽です`} go="行く" stay="残る" ids={can} kinds={Q.jobKinds(g, job)} team={team} set={setTeam} />
    <div className="go"><button className="btn main" disabled={!ck || st.busy} onClick={() => { sfx('confirm'); void sendSquad(job, team); }}><b>{why ?? `${team.length}人を行かせる`}</b>{ck && <small>成功の目 {ck.rate}%　{nameOf(ck.who)}の{KINDS[ck.kind].name}</small>}</button></div>
    <button className="btn ghost" onClick={closeSquad}>やめておく</button></>;
}

/** 罠が働いた。どう切り抜けるかを、その場で選ぶ */
export function Brace() {
  const st = useUI(); const g = st.game!; const b = st.brace!; const list = guardsFor(g, b.trap); const [s, setS] = useState('');
  return <Sheet title={<><small>罠が働いた</small>{trapTitle(b.trap)}だ！</>} cls="river"><p className="hint">どう切り抜けますか。スキルのあるスキルごとに、手が増えます。</p>
    <div className="ways">{list.map((x) => <button key={x.d.id} className="way" onClick={() => { sfx('confirm'); b.end(x); }}><Mark k={x.check.kind} size={30} /><span><b>{x.d.name}</b><small>{nameOf(x.check.who)}　{x.d.desc}</small></span><em>{x.check.rate}<small>%</small></em></button>)}</div>
    <form className="free" onSubmit={(e) => { e.preventDefault(); braceBy(s); }}><input value={s} onChange={(e) => setS(e.target.value)} placeholder="とっさの手を書く" maxLength={60} aria-label="とっさの手" enterKeyHint="send" /><button type="submit" disabled={!s.trim()} aria-label="この手で挑む"><Icon n="send" /></button></form></Sheet>;
}

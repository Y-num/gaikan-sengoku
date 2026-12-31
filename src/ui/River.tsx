/** 川の渡り方と、天賦の選びとり */
import { useState } from 'react';
import type { Game, WayId } from '../saga/types';
import * as R from '../saga/river';
import { alive } from '../saga/trip';
import { KINDS } from '../saga/kinds';
import { nameOf } from '../saga/people';
import { sheetOf } from '../saga/grow';
import { needXp } from '../saga/gifts';
import { useUI } from '../play/store';
import { closeRiver, crossBy, redraw, takeGift } from '../play/field';
import { sfx } from '../audio/sfx';
import { Face, Level, Mark, Sheet, Tip } from './bits';
import { GiftCard } from './Gear';

const cost = (id: WayId) => { const w = R.WAYS[id]; return [w.log ? `木材${w.log}` : '', w.rope ? `縄${w.rope}` : '', `${w.turns}ターン`].filter(Boolean).join('　'); };
export function River() {
  const st = useUI(); const g = st.game!; const { cell, way } = st.river!; const c = g.trip!.cells[cell]!; const [on, setOn] = useState<WayId | null>(way); const crew = alive(g); const [team, setTeam] = useState<string[]>(() => { const a = R.able(g, 'rope'); return a ? [a.m.id] : []; });
  const list = [...R.WAY_IDS].sort((a, b) => Number(!!R.lock(g, a)) - Number(!!R.lock(g, b))); const pick = on ? R.WAYS[on] : null; const split = on === 'rope'; const why = on ? R.lock(g, on, split ? team : undefined) : null; const ck = on && !why ? R.wayCheck(g, c, on, split ? team : undefined) : null;
  return (
    <Sheet title={<><small>木材 {g.bag.log}　縄 {g.bag.rope}</small>川を渡る</>} onClose={closeRiver} cls="river">
      <p className="hint">難度 <Level n={c.lv} />　渡るには、手ごとに決まった技能がいります。技能のない手は選べません。</p>
      <div className="ways">{list.map((id) => { const w = R.WAYS[id]; const no = R.lock(g, id); const k = no ? null : R.wayCheck(g, c, id, id === 'rope' ? team.length && !R.lock(g, id, team) ? team : undefined : undefined); return <button key={id} className={`way ${on === id ? 'on' : ''} ${no ? 'no' : ''}`} aria-pressed={on === id} onClick={() => { sfx(no ? 'cancel' : 'tap'); setOn(id); }}><Mark k={k?.kind ?? w.needs[0]!.k} size={30} /><span><b>{w.name}</b><small>{no ?? `${nameOf(k!.who)}　${cost(id)}`}</small></span>{k ? <em>{k.rate}<small>%</small></em> : <em className="lock">不可</em>}</button>; })}</div>
      {pick && <p className="way-desc">{pick.desc}。<small>いる技能：{R.needText(pick.id)}　かかるもの：{cost(pick.id)}</small></p>}
      {split && crew.length > 1 && !R.lock(g, 'rope') && <Split g={g} team={team} flip={(id) => { sfx('tap'); setTeam(team.includes(id) ? team.filter((x) => x !== id) : [...team, id]); }} />}
      <button className="btn main" disabled={!ck || st.busy} onClick={() => { sfx('confirm'); void crossBy(cell, on!, split ? team : undefined); }}><b>{!on ? '渡り方を選ぶ' : why ? why : `${pick!.name}${split ? `（先に${team.length}人）` : ''}`}</b>{ck && <small>成功の目 {ck.rate}%　{nameOf(ck.who)}の{KINDS[ck.kind].name}</small>}</button>
      <button className="btn ghost" onClick={closeRiver}>別の道を行く</button>
    </Sheet>
  );
}
/** だれを先に渡らせるか */
const Split = ({ g, team, flip }: { g: Game; team: string[]; flip: (id: string) => void }) => <div className="split"><p><b>先に渡る者</b><small>多いほど岸の戦いは楽ですが、渡るのはむずかしくなります</small></p><div>{alive(g).map((m) => { const lv = sheetOf(m).skills.climb ?? 0; return <button key={m.id} className={team.includes(m.id) ? 'on' : ''} aria-pressed={team.includes(m.id)} onClick={() => flip(m.id)}><Face id={m.id} size={44} /><b>{nameOf(m.id)}</b><small>{lv ? `登攀${lv}` : '登攀なし'}</small><i>{team.includes(m.id) ? '先に渡る' : '岸に残る'}</i></button>; })}</div></div>;

/** 経験がたまると開く。3枚から1枚 */
export function Draft() {
  const st = useUI(); const g = st.game!; const d = g.trip!.draft!; const [i, setI] = useState<number | null>(null);
  return (
    <Sheet title={<><small>この旅で{g.trip!.lv}つ目</small>天賦を選ぶ</>} cls="draft">
      <Tip id="gift">旅の経験がたまるたびに、力を1つ選べます。効き目はこの旅のあいだだけ。無事に帰ると、1つだけ身に刻んで残せます。</Tip>
      <div className="gifts">{d.cards.map((c, k) => <GiftCard key={`${c.gift.id}${c.who}`} gift={c.gift} who={c.who} on={i === k} onClick={() => { sfx('tap'); setI(k); }} />)}</div>
      <div className="row"><button className="btn" disabled={d.again <= 0 || st.busy} onClick={() => { setI(null); redraw(); }}>引き直す<small>のこり{d.again}回</small></button><button className="btn main" disabled={i === null || st.busy} onClick={() => { if (i !== null) void takeGift(i); }}><b>{i === null ? '1枚を選ぶ' : '身につける'}</b></button></div>
    </Sheet>
  );
}
export const XpBar = ({ g }: { g: Game }) => { const t = g.trip!; const n = needXp(t); return <div className="xp" title="経験がたまると、天賦を1つ選べます"><small>経験</small><span className="bar"><i style={{ width: `${Math.min(100, (t.xp / n) * 100)}%` }} /></span></div>; };

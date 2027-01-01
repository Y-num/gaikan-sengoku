/** 障害の越え方と、タレントの選びとり */
import { useState } from 'react';
import type { Game } from '../saga/types';
import * as R from '../saga/ways';
import { alive } from '../saga/trip';
import { BLOCK, KINDS } from '../saga/kinds';
import { nameOf } from '../saga/people';
import { needXp } from '../saga/gifts';
import { useUI } from '../play/store';
import { closeRiver, crossBy, redraw, takeGift, writeWay } from '../play/field';
import { sfx } from '../audio/sfx';
import { Icon, Level, Mark, Sheet, Tip } from './bits';
import { Team } from './Squad';
import { GiftCard } from './Gear';

/** 障害の越え方を選ぶ。使える手を見込みの高い順に並べ、使えない手は理由つきでたたんでおく */
export function River() {
  const st = useUI(); const g = st.game!; const { cell, way, own } = st.river!; const c = g.trip!.cells[cell]!; const type = c.block!.type; const [on, setOn] = useState<R.WayRef | null>(own ?? way ?? R.bestWay(g, c)); const [all, setAll] = useState(false); const [team, setTeam] = useState<string[]>(() => (on ? R.teamFor(g, on) ?? [] : []));
  const pick = on ? R.wayAt(on) : null; const split = !!pick?.split; const why = pick ? R.lock(g, pick, split ? team : undefined) : null; const ck = pick && !why ? R.wayCheck(g, c, pick, split ? team : undefined) : null; const [s, setS] = useState('');
  const rows = [...(own ? [own] : []), ...R.waysOn(type).map((id) => R.WAYS[id]!)].map((w) => { const no = R.lock(g, w); return { w, no, k: no ? null : R.wayCheck(g, c, w) }; }).sort((a, b) => Number(b.w === own) - Number(a.w === own) || (b.k?.rate ?? -1) - (a.k?.rate ?? -1)); const open = rows.filter((x) => !x.no || x.w.id === pick?.id); const shut = rows.filter((x) => !open.includes(x)); const choose = (w: R.Way, no: string | null) => { sfx(no ? 'cancel' : 'tap'); setOn(w); setTeam(R.teamFor(g, w) ?? []); };
  const row = ({ w, no, k }: (typeof rows)[number]) => <button key={w.id} className={`way ${pick?.id === w.id ? 'on' : ''} ${no ? 'no' : ''}`} aria-pressed={pick?.id === w.id} onClick={() => choose(w, no)}><Mark k={k?.kind ?? w.needs[0]!.k} size={30} /><span><b>{w.name}</b><small>{no ?? `${nameOf(k!.who)}　${R.costText(w)}`}</small></span>{k ? <em>{k.rate}<small>%</small></em> : <em className="lock">不可</em>}</button>;
  return (
    <Sheet title={<><small>木材 {g.bag.log}　ロープ {g.bag.rope}　布 {g.bag.cloth}　鉄 {g.bag.iron}</small>{BLOCK[type].name}を越える</>} onClose={closeRiver} cls="river">
      <p className="hint">難度 <Level n={c.lv} />　{type === 'water' ? '渡るには、手ごとに決まったスキルがいります。' : 'スキルのある者がいるほど、選べる手が増えます。'}</p>
      <div className="ways">{open.map(row)}{!open.length && <p className="hint">いまの隊に、使える手がありません。</p>}</div>
      {pick && <p className="way-desc">{pick.desc}。<small>いるスキル：{R.needText(pick)}　かかるもの：{R.costText(pick)}</small></p>}
      {split && alive(g).length > 1 && !R.lock(g, pick!) && <Team g={g} title="先に行く者" note="多いほど、先で敵に会っても楽ですが、越えるのはむずかしくなります" go="先に行く" stay="残る" ids={alive(g).map((m) => m.id)} kinds={pick!.needs.map((n) => n.k)} team={team} set={setTeam} />}
      <div className="go"><button className="btn main" disabled={!ck || st.busy} onClick={() => { sfx('confirm'); void crossBy(cell, pick!, split ? team : undefined); }}><b>{!pick ? '手を選ぶ' : why ? why : `${pick.name}${split ? `（先に${team.length}人）` : ''}`}</b>{ck && <small>成功の目 {ck.rate}%　{nameOf(ck.who)}の{KINDS[ck.kind].name}</small>}</button></div>
      <form className="free" onSubmit={(e) => { e.preventDefault(); if (!s.trim() || st.busy) return; writeWay(cell, s); }}><input value={s} onChange={(e) => setS(e.target.value)} placeholder="ほかの越え方を書く" maxLength={60} aria-label="ほかの越え方" enterKeyHint="send" /><button type="submit" disabled={!s.trim()} aria-label="この手を試す"><Icon n="send" /></button></form>
      {shut.length > 0 && <button className="link" onClick={() => { sfx('tap'); setAll(!all); }}>{all ? '使えない手をたたむ' : `いまは使えない手 ${shut.length}つと、その理由`}</button>}{all && <div className="ways">{shut.map(row)}</div>}
      <button className="btn ghost" onClick={closeRiver}>別の道を行く</button>
    </Sheet>
  );
}

/** 経験がたまると開く。3枚から1枚 */
export function Draft() {
  const st = useUI(); const g = st.game!; const d = g.trip!.draft!; const [i, setI] = useState<number | null>(null);
  return (
    <Sheet title={<><small>この旅で{g.trip!.lv}つ目</small>タレントを選ぶ</>} cls="draft">
      <Tip id="gift">旅の経験がたまるたびに、力を1つ選べます。効き目はこの旅のあいだだけ。無事に帰ると、1つだけ身に刻んで残せます。</Tip>
      <div className="gifts">{d.cards.map((c, k) => <GiftCard key={`${c.gift.id}${c.who}`} gift={c.gift} who={c.who} on={i === k} onClick={() => { sfx('tap'); setI(k); }} />)}</div>
      <div className="row"><button className="btn" disabled={d.again <= 0 || st.busy} onClick={() => { setI(null); redraw(); }}>引き直す<small>のこり{d.again}回</small></button><button className="btn main" disabled={i === null || st.busy} onClick={() => { if (i !== null) void takeGift(i); }}><b>{i === null ? '1枚を選ぶ' : '身につける'}</b></button></div>
    </Sheet>
  );
}
export const XpBar = ({ g }: { g: Game }) => { const t = g.trip!; const n = needXp(t); return <div className="xp" title="経験がたまると、タレントを1つ選べます"><small>経験</small><span className="bar"><i style={{ width: `${Math.min(100, (t.xp / n) * 100)}%` }} /></span></div>; };

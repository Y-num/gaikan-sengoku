import { useEffect, useMemo, useState } from 'react';
import { bestFit, sheetOf } from '../saga/grow';
import { ALL_KINDS, GROUP, KINDS, STAT, STATS } from '../saga/kinds';
import { PERSON } from '../saga/people';
import { heroOf, takeThanks, reroll, rerollCost, setPanel } from '../saga/game';
import { GIFT_MAX, keepGift } from '../saga/gifts';
import { modText } from '../saga/gear';
import { bump, goOn, keep, toTitle, toast, useUI } from '../play/store';
import { afterGrowth } from '../play/field';
import { sfx } from '../audio/sfx';
import { Bust, HexBoard, Mark, Tip, bonusText, slotName } from './bits';
import { Pic } from './glyph';
import { GearMark, GearText, GiftCard } from './Gear';
import { Mastery } from './Learn';

/** 冒険のあとの成長。4枚から1枚を選び、開いているスロットのどこかにはめる。辞退はできない */
export function Growth() {
  const st = useUI(); const g = st.game!; const id = g.reward?.queue[0] ?? null; const offers = id ? g.reward!.offers[id]! : []; const m = id ? g.members[id]! : null; const [i, setI] = useState<number | null>(null); const [slot, setSlot] = useState<number | null>(null); const best = useMemo(() => (m && offers.length ? bestFit(m, offers) : null), [id, g.reward?.re]); // eslint-disable-line
  useEffect(() => { setI(null); setSlot(null); }, [id, g.reward?.re]); useEffect(() => { if (!g.reward) void afterGrowth(); }, [g.reward]); // eslint-disable-line
  if (g.reward?.mastery) return <Mastery />; if (g.reward?.thanks) return <Thank />; if (g.reward && !id && g.reward.keep.length) return <Engrave key={g.reward.keep.length} />; if (!m || !id) return <div className="screen growth" />;
  const a = sheetOf(m); const next = i !== null && slot !== null ? m.board.map((x, k) => (k === slot ? offers[i]! : x)) : null; const b = next ? sheetOf(m, next) : null; const rows = [{ n: '最大HP', x: a.max, y: b?.max ?? a.max }, ...STATS.map((k) => ({ n: STAT[k].name, x: a.stats[k], y: b?.stats[k] ?? a.stats[k] }))]; const skills = ALL_KINDS.map((k) => ({ k, x: a.skills[k] ?? 0, y: b ? b.skills[k] ?? 0 : a.skills[k] ?? 0 })).filter((x) => x.x || x.y); const total = Object.keys(g.reward!.offers).length;
  const done = () => { if (i === null || slot === null) return; sfx('panel'); setPanel(g, id, offers[i]!, slot); keep(); bump(); };
  return (
    <div className="screen growth">
      <header className="growth-head"><div className="growth-bust"><Bust id={id} key={id} /></div><div><small>成長　のこり{total}人</small><h1>{PERSON[id]!.name}</h1><p>パネルを選び、スロットにはめる</p></div></header>
      <div className="growth-body">
        <Tip id="growth">はめたパネルは、スキルと、そのスロットの能力を伸ばします。前のパネルには上書きされます。同じ色が一列にそろうと1.5倍、三角にそろうと1.25倍です。</Tip>
        <div className="offers">{offers.map((p, k) => <button key={k} className={`offer ${i === k ? 'on' : ''}`} onClick={() => { sfx('tap'); setI(k); }} style={{ '--c': GROUP[KINDS[p.kind].group].color } as React.CSSProperties}><Mark k={p.kind} size={40} /><b>{KINDS[p.kind].name}</b><small>{'●'.repeat(p.lv)}</small>{p.mod && <i>{modText(p.mod)}</i>}</button>)}</div>
        <p className="offer-desc">{i !== null ? `${KINDS[offers[i]!.kind].desc}${offers[i]!.mod ? `　銘：${modText(offers[i]!.mod!)}` : ''}` : 'よく使ったスキルが出やすくなっています'}</p>
        <div className={`board-row ${m.open.length ? 'tall' : ''}`}><HexBoard board={m.board} open={m.open} ghost={i !== null && slot !== null ? { slot, panel: offers[i]! } : null} pick={slot} size={m.open.length ? 330 : 214} onPick={(k) => { sfx('tap'); setSlot(k); }} />
          <dl className="diff">{rows.map((r) => <div key={r.n} className={r.y > r.x ? 'up' : r.y < r.x ? 'down' : ''}><dt>{r.n}</dt><dd>{r.x}{r.y !== r.x && <b>{r.y}</b>}</dd></div>)}</dl></div>
        <p className="bonus-text">{bonusText(next ?? m.board) || '　'}</p>
        <ul className="skill-diff">{skills.map((s) => <li key={s.k} className={s.y > s.x ? 'up' : s.y < s.x ? 'down' : ''}><Mark k={s.k} size={20} />{KINDS[s.k].name}<b>{s.x}{s.y !== s.x && ` → ${s.y}`}</b></li>)}</ul>
      </div>
      <footer className="row"><button className="btn" onClick={() => { if (reroll(g, id)) { sfx('flip'); keep(); bump(); } else { sfx('cancel'); toast('お金が足りません'); } }}>引き直す<small>{rerollCost(g) || '無料'}</small></button><button className="btn" onClick={() => { if (best) { sfx('tap'); setI(best.panel); setSlot(best.slot); } }}>おすすめ</button><button className="btn main" disabled={i === null || slot === null} onClick={done}><b>{i === null ? 'パネルを選ぶ' : slot === null ? 'スロットを選ぶ' : `${slotName(slot)}にはめる`}</b></button></footer>
    </div>
  );
}
/** お礼を1つ選ぶ */
function Thank() {
  const g = useUI().game!; const list = g.reward!.thanks!; const [i, setI] = useState<number | null>(null); const take = () => { if (i === null) return; const x = list[i]!; takeThanks(g, i); sfx('capture'); keep(); bump(); toast(x.t === 'gear' ? '品を受け取った。仲間の画面で身につけられます' : x.t === 'book' ? 'スキルブックを受け取った。仲間の画面で身につけられます' : 'お金と荷を受け取った'); };
  return <div className="screen growth"><header className="growth-head plain"><div><small>冒険のお礼</small><h1>1つを選ぶ</h1><p>選ばなかった物は、手に入りません</p></div></header>
    <div className="growth-body"><div className="thanks">{list.map((x, k) => <button key={k} className={`row gear ${i === k ? 'on' : ''}`} aria-pressed={i === k} onClick={() => { sfx('tap'); setI(k); }}>{x.t === 'gear' ? <><GearMark w={x.w} /><GearText w={x.w} /></> : x.t === 'book' ? <><Mark k={x.k} size={30} /><span className="gear-text"><b>「{KINDS[x.k].name}」のスキルブック</b><small>{KINDS[x.k].desc}　読んだ者が身につける</small></span></> : <><span className="wear-mark" style={{ width: 30, height: 30 }}><Pic n="tool" size={24} /></span><span className="gear-text"><b>お金{x.gold}と旅の荷</b><small>傷薬{x.salve}つ、砥石{x.whet}つ{x.orb ? '、拡張の宝珠1つ' : ''}</small></span></>}</button>)}</div></div>
    <footer className="solo"><button className="btn main" disabled={i === null} onClick={take}><b>{i === null ? '1つを選ぶ' : '受け取る'}</b></button></footer></div>;
}
/** 旅で得たタレントから、1つだけを身に刻む */
function Engrave() {
  const g = useUI().game!; const list = g.reward!.keep; const [i, setI] = useState<number | null>(null); const c = i === null ? null : list[i]!; const m = c ? g.members[c.who] : null; const old = m && m.gifts.length >= GIFT_MAX ? m.gifts[0]! : null; const end = (k: number | null) => { sfx(k === null ? 'cancel' : 'panel'); keepGift(g, k); keep(); bump(); };
  return <div className="screen growth"><header className="growth-head plain"><div><small>旅の終わりに</small><h1>身に刻む</h1><p>この旅で得たタレントから、{(g.reward!.keepN ?? 1) > 1 ? `あと${g.reward!.keepN}つ` : '1つだけ'}残せる</p></div></header>
    <div className="growth-body"><div className="gifts">{list.map((x, k) => <GiftCard key={k} gift={x.gift} who={x.who} on={i === k} onClick={() => { sfx('tap'); setI(k); }} />)}</div><p className="offer-desc">{old ? `${PERSON[c!.who]!.name}はもう${GIFT_MAX}つ刻んでいます。いちばん古い「${old.name}」が消えます。` : c ? `${PERSON[c.who]!.name}の身に残ります（いま${m!.gifts.length}/${GIFT_MAX}）。` : '選ばなかったタレントは、旅とともに消えます。'}</p></div>
    <footer className="row"><button className="btn" onClick={() => end(null)}>何も刻まない</button><button className="btn main" disabled={i === null} onClick={() => end(i)}><b>{i === null ? '1つを選ぶ' : '身に刻む'}</b></button></footer></div>;
}
export function Ending() {
  const g = useUI().game!; const h = heroOf(g); const r = g.record;
  return <div className="screen ending"><div className="ending-bust"><Bust id={g.hero} /></div><div className="ending-in"><small>{PERSON[g.hero]!.name}の物語</small><h1>{h.title}</h1><p>{h.end}</p><dl><div><dt>果たした冒険</dt><dd>{r.tales}</dd></div><div><dt>勝った戦い</dt><dd>{r.wins}</dd></div><div><dt>最大の連携</dt><dd>{r.chain}</dd></div><div><dt>ひらめいた技</dt><dd>{r.arts}</dd></div></dl><button className="btn main" onClick={() => { sfx('confirm'); goOn(); }}><b>旅を続ける</b><small>百層の迷宮と、物語の語り直しへ</small></button><button className="btn ghost" onClick={() => { sfx('confirm'); toTitle(); }}>題字へもどる</button></div></div>;
}

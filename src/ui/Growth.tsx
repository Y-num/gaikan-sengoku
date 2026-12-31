import { useEffect, useMemo, useState } from 'react';
import { bestFit, sheetOf } from '../saga/grow';
import { ALL_KINDS, GROUP, KINDS, STAT, STATS } from '../saga/kinds';
import { PERSON } from '../saga/people';
import { heroOf, setPanel } from '../saga/game';
import { bump, goOn, keep, toTitle, useUI } from '../play/store';
import { afterGrowth } from '../play/field';
import { sfx } from '../audio/sfx';
import { Bust, HexBoard, Mark, Tip, bonusText, slotName } from './bits';

/** 冒険のあとの成長。4枚から1枚を選び、7つの穴のどこかにはめる。辞退はできない */
export function Growth() {
  const st = useUI(); const g = st.game!; const id = g.reward?.queue[0] ?? null; const offers = id ? g.reward!.offers[id]! : []; const m = id ? g.members[id]! : null; const [i, setI] = useState<number | null>(null); const [slot, setSlot] = useState<number | null>(null); const best = useMemo(() => (m && offers.length ? bestFit(m, offers) : null), [id]); // eslint-disable-line
  useEffect(() => { setI(null); setSlot(null); }, [id]); useEffect(() => { if (!g.reward) void afterGrowth(); }, [g.reward]); // eslint-disable-line
  if (!m || !id) return <div className="screen growth" />;
  const a = sheetOf(m); const next = i !== null && slot !== null ? m.board.map((x, k) => (k === slot ? offers[i]! : x)) : null; const b = next ? sheetOf(m, next) : null; const rows = [{ n: '最大HP', x: a.max, y: b?.max ?? a.max }, ...STATS.map((k) => ({ n: STAT[k].name, x: a.stats[k], y: b?.stats[k] ?? a.stats[k] }))]; const skills = ALL_KINDS.map((k) => ({ k, x: a.skills[k] ?? 0, y: b ? b.skills[k] ?? 0 : a.skills[k] ?? 0 })).filter((x) => x.x || x.y); const total = Object.keys(g.reward!.offers).length;
  const done = () => { if (i === null || slot === null) return; sfx('panel'); setPanel(g, id, offers[i]!, slot); keep(); bump(); };
  return (
    <div className="screen growth">
      <header className="growth-head"><div className="growth-bust"><Bust id={id} key={id} /></div><div><small>成長　のこり{total}人</small><h1>{PERSON[id]!.name}</h1><p>札を1枚選び、盤の穴にはめる</p></div></header>
      <div className="growth-body">
        <Tip id="growth">はめた札は、技能と、その穴の能力を伸ばします。前の札には上書きされます。同じ色が一列にそろうと1.5倍、三角にそろうと1.25倍です。</Tip>
        <div className="offers">{offers.map((p, k) => <button key={k} className={`offer ${i === k ? 'on' : ''}`} onClick={() => { sfx('tap'); setI(k); }} style={{ '--c': GROUP[KINDS[p.kind].group].color } as React.CSSProperties}><Mark k={p.kind} size={40} /><b>{KINDS[p.kind].name}</b><small>{'●'.repeat(p.lv)}</small></button>)}</div>
        <p className="offer-desc">{i !== null ? KINDS[offers[i]!.kind].desc : 'この冒険でよく使った技能の札が出やすくなっています'}</p>
        <div className="board-row"><HexBoard board={m.board} ghost={i !== null && slot !== null ? { slot, panel: offers[i]! } : null} pick={slot} size={214} onPick={(k) => { sfx('tap'); setSlot(k); }} />
          <dl className="diff">{rows.map((r) => <div key={r.n} className={r.y > r.x ? 'up' : r.y < r.x ? 'down' : ''}><dt>{r.n}</dt><dd>{r.x}{r.y !== r.x && <b>{r.y}</b>}</dd></div>)}</dl></div>
        <p className="bonus-text">{bonusText(next ?? m.board) || '　'}</p>
        <ul className="skill-diff">{skills.map((s) => <li key={s.k} className={s.y > s.x ? 'up' : s.y < s.x ? 'down' : ''}><Mark k={s.k} size={20} />{KINDS[s.k].name}<b>{s.x}{s.y !== s.x && ` → ${s.y}`}</b></li>)}</ul>
      </div>
      <footer className="row"><button className="btn" onClick={() => { if (best) { sfx('tap'); setI(best.panel); setSlot(best.slot); } }}>おすすめ</button><button className="btn main" disabled={i === null || slot === null} onClick={done}><b>{i === null ? '札を選ぶ' : slot === null ? '穴を選ぶ' : `${slotName(slot)}にはめる`}</b></button></footer>
    </div>
  );
}
export function Ending() {
  const g = useUI().game!; const h = heroOf(g); const r = g.record;
  return <div className="screen ending"><div className="ending-bust"><Bust id={g.hero} /></div><div className="ending-in"><small>{PERSON[g.hero]!.name}の物語</small><h1>{h.title}</h1><p>{h.end}</p><dl><div><dt>果たした冒険</dt><dd>{r.tales}</dd></div><div><dt>勝った戦い</dt><dd>{r.wins}</dd></div><div><dt>最大の連携</dt><dd>{r.chain}</dd></div><div><dt>ひらめいた技</dt><dd>{r.arts}</dd></div></dl><button className="btn main" onClick={() => { sfx('confirm'); goOn(); }}><b>旅を続ける</b><small>百層の迷宮へ。仲間も武器もそのまま</small></button><button className="btn ghost" onClick={() => { sfx('confirm'); toTitle(); }}>題字へもどる</button></div></div>;
}

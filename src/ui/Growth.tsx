import { useEffect, useMemo, useState } from 'react';
import { bestFit, bonusOf, sheetOf } from '../saga/grow';
import { openSlots, slotStat } from '../saga/rank';
import { count, peak } from '../saga/meta';
import { honors, jot } from '../play/fame';
import { ALL_KINDS, GROUP, KINDS, STAT, STATS } from '../saga/kinds';
import { PERSON } from '../saga/people';
import { heroOf, takeThanks, reroll, rerollCost, setPanel } from '../saga/game';
import { PROOF_MAX, canTake, carve } from '../saga/proofs';
import { modText } from '../saga/gear';
import { bump, goOn, keep, toTitle, toast, useUI } from '../play/store';
import { afterGrowth } from '../play/field';
import { sfx } from '../audio/sfx';
import { Bust, Face, Chains, HexBoard, Mark, bonusText, slotName, type Omen } from './bits';
import { Pic } from './glyph';
import { GearMark, GearText, ProofCard } from './Gear';
import { Mastery } from './Learn';

/** 冒険のあとの成長。4枚から1枚を選び、開いているスロットのどこかにはめる。辞退はできない */
export function Growth() {
  const st = useUI(); const g = st.game!; const id = g.reward?.queue[0] ?? null; const offers = id ? g.reward!.offers[id]! : []; const m = id ? g.members[id]! : null; const [i, setI] = useState<number | null>(null); const [slot, setSlot] = useState<number | null>(null); const best = useMemo(() => (m && offers.length ? bestFit(m, offers) : null), [id, g.reward?.re]); // eslint-disable-line
  useEffect(() => { setI(null); setSlot(null); }, [id, g.reward?.re]); useEffect(() => { if (!g.reward) void afterGrowth(); }, [g.reward]); // eslint-disable-line
  if (g.reward?.mastery) return <Mastery />; if (g.reward?.thanks) return <Thank />; if (g.reward && !id && g.reward.keep.length) return <Engrave key={g.reward.keep.length} />; if (!m || !id) return <div className="screen growth" />;
  const panel = i !== null ? offers[i]! : null; const put = (k: number) => m.board.map((x, n) => (n === k ? panel : x)); const a = sheetOf(m); const next = panel && slot !== null ? put(slot) : null; const b = next ? sheetOf(m, next) : null; const total = Object.keys(g.reward!.offers).length;
  const rows = [{ n: '最大HP', x: a.max, y: b?.max ?? a.max }, ...STATS.map((k) => ({ n: STAT[k].name, x: a.stats[k], y: b?.stats[k] ?? a.stats[k] }))]; const skills = ALL_KINDS.map((k) => ({ k, x: a.skills[k] ?? 0, y: b ? b.skills[k] ?? 0 : a.skills[k] ?? 0 })).filter((x) => x.x || x.y).sort((x, y) => Number(y.x !== y.y) - Number(x.x !== x.y)); const old = slot !== null ? m.board[slot] : null;
  // 札を選んだ時点で、どのスロットなら何が増えるかを盤に出す
  const omens: (Omen | null)[] | undefined = panel ? m.board.map((_, k) => { if (!openSlots(m).includes(k)) return null; const t = put(k); const s = sheetOf(m, t); const on = slotStat(k); const d = on === 'hp' ? s.max - a.max : s.stats[on] - a.stats[on]; return { text: `${on === 'hp' ? 'HP' : STAT[on].name}${d >= 0 ? '+' : '−'}${Math.abs(d)}`, up: d >= 0, chain: s.bonus.chains.find((c) => c.slots.includes(k))?.slots.length ?? 0 }; }) : undefined;
  const done = () => { if (!panel || slot === null) return; sfx('panel'); const up = [...rows, ...skills.map((s) => ({ n: KINDS[s.k].name, x: s.x, y: s.y }))].filter((r) => r.x !== r.y).map((r) => `${r.n}${r.y > r.x ? '+' : '−'}${Math.abs(r.y - r.x)}`); setPanel(g, id, panel, slot); const links = m.board.length ? bonusOf(m.board).chains[0]?.slots.length ?? 0 : 0; jot((x) => { peak(x, 'chainset', links); count(x, 'panels'); }); toast(`${PERSON[id]!.name}　${up.join('　') || '変化なし'}`); keep(); honors(); bump(); };
  /* 迷宮では、残りの全員をまとめて任せられる */ const rest = () => { sfx('panel'); let n = 0; for (const who of [...(g.reward?.queue ?? [])]) { const o = g.reward!.offers[who]!; const k = bestFit(g.members[who]!, o); setPanel(g, who, o[k.panel]!, k.slot); n++; } jot((x) => count(x, 'panels', n)); keep(); honors(); bump(); };
  return (
    <div className="screen growth">
      <header className="growth-head"><div className="growth-bust"><Bust id={id} key={id} /></div><div><small>成長　のこり{total}人</small><h1>{PERSON[id]!.name}</h1><p>パネルを選び、スロットにはめる</p></div></header>
      <div className="growth-body">
        
        <div className="offers">{offers.map((p, k) => <button key={k} className={`offer ${i === k ? 'on' : ''}`} onClick={() => { sfx('tap'); setI(k); }} style={{ '--c': GROUP[KINDS[p.kind].group].color } as React.CSSProperties}><Mark k={p.kind} size={40} /><b>{KINDS[p.kind].name}</b><small>{'●'.repeat(p.lv)}</small>{p.mod && <i>{modText(p.mod)}</i>}</button>)}</div>
        <p className="offer-desc">{panel ? (slot !== null ? <>{slotName(slot)}のスロット：<b>{old ? `${KINDS[old.kind].name}${old.lv}` : '空き'}</b> → <b>{KINDS[panel.kind].name}{panel.lv}</b></> : `${KINDS[panel.kind].desc}${panel.mod ? `　銘：${modText(panel.mod)}` : ''}`) : ''}</p>
        <div className={`board-row ${m.open.length ? 'tall' : ''}`}><HexBoard board={m.board} open={m.open} ghost={panel && slot !== null ? { slot, panel } : null} pick={slot} omens={omens} size={m.open.length ? 320 : 206} onPick={(k) => { sfx('tap'); setSlot(k); }} />
          <dl className="gain">{rows.map((r) => { const d = r.y - r.x; return <div key={r.n} className={d > 0 ? 'up' : d < 0 ? 'down' : next ? 'same' : ''}><dt>{r.n}</dt><dd>{d !== 0 && <s>{r.x}</s>}<b>{r.y}</b>{d !== 0 && <em>{d > 0 ? '▲' : '▼'}{Math.abs(d)}</em>}</dd></div>; })}</dl></div>
        <Chains board={next ?? m.board} was={next ? m.board : undefined} />{bonusText(next ?? m.board) && <p className="bonus-text">{bonusText(next ?? m.board)}</p>}
        <ul className="skill-gain">{skills.map((s) => <li key={s.k} className={s.y > s.x ? 'up' : s.y < s.x ? 'down' : next ? 'same' : ''}><Mark k={s.k} size={20} />{KINDS[s.k].name}{s.y !== s.x && <s>{s.x}</s>}<b>{s.y}</b>{s.y !== s.x && <em>{s.y > s.x ? '▲' : '▼'}{Math.abs(s.y - s.x)}</em>}</li>)}</ul>{g.run && <button className="link" onClick={rest}>のこり{total}人を、まとめておすすめで育てる</button>}
      </div>
      <footer className="row"><button className="btn" onClick={() => { if (reroll(g, id)) { sfx('flip'); keep(); bump(); } else { sfx('cancel'); toast('お金が足りません'); } }}>引き直す<small>{rerollCost(g) || '無料'}</small></button><button className="btn" onClick={() => { if (best) { sfx('tap'); setI(best.panel); setSlot(best.slot); } }}>おすすめ</button><button className="btn main" disabled={i === null || slot === null} onClick={done}><b>{i === null ? 'パネルを選ぶ' : slot === null ? 'スロットを選ぶ' : `${slotName(slot)}にはめる`}</b></button></footer>
    </div>
  );
}
/** お礼を1つ選ぶ */
function Thank() {
  const g = useUI().game!; const list = g.reward!.thanks!; const [i, setI] = useState<number | null>(null); const take = () => { if (i === null) return; const x = list[i]!; takeThanks(g, i); sfx('capture'); keep(); bump(); toast(x.t === 'gear' ? '品を受け取った。仲間の画面で身につけられます' : x.t === 'book' ? 'スキルブックを受け取った。仲間の画面で身につけられます' : 'お金と荷を受け取った'); };
  return <div className="screen growth"><header className="growth-head plain"><div><small>冒険のお礼</small><h1>1つを選ぶ</h1></div></header>
    <div className="growth-body"><div className="thanks">{list.map((x, k) => <button key={k} className={`row gear ${i === k ? 'on' : ''}`} aria-pressed={i === k} onClick={() => { sfx('tap'); setI(k); }}>{x.t === 'gear' ? <><GearMark w={x.w} /><GearText w={x.w} /></> : x.t === 'book' ? <><Mark k={x.k} size={30} /><span className="gear-text"><b>「{KINDS[x.k].name}」のスキルブック</b><small>{KINDS[x.k].desc}　読んだ者が身につける</small></span></> : <><span className="wear-mark" style={{ width: 30, height: 30 }}><Pic n="tool" size={24} /></span><span className="gear-text"><b>お金{x.gold}と旅の荷</b><small>ポーション{x.salve}つ、砥石{x.whet}つ{x.orb ? '、拡張の宝珠1つ' : ''}</small></span></>}</button>)}</div></div>
    <footer className="solo"><button className="btn main" disabled={i === null} onClick={take}><b>{i === null ? '1つを選ぶ' : '受け取る'}</b></button></footer></div>;
}
/** 旅の証を、仲間のひとりに刻む。いっぱいなら、入れかえるものを選ぶ */
function Engrave() {
  const g = useUI().game!; const list = g.reward!.keep; const [i, setI] = useState<number | null>(null); const [who, setWho] = useState<string | null>(null); const [off, setOff] = useState<number | null>(null); const c = i === null ? null : list[i]!; const m = who ? g.members[who]! : null; const full = !!m && m.gifts.length >= PROOF_MAX; const ready = !!c && !!m && canTake(g, who!, c.id) && (!full || off !== null);
  const end = (k: number | null) => { if (!carve(g, k, who ?? '', off ?? 0)) return; sfx(k === null ? 'cancel' : 'panel'); keep(); bump(); }; const take = (k: number) => { sfx('tap'); setI(k); if (who && !canTake(g, who, list[k]!.id)) { setWho(null); setOff(null); } };
  return <div className="screen growth"><header className="growth-head plain"><div><small>旅の終わりに</small><h1>証を刻む{(g.reward!.keepN ?? 1) > 1 && <small>　あと{g.reward!.keepN}つ</small>}</h1></div></header>
    <div className="growth-body"><div className="gifts">{list.map((x, k) => <ProofCard key={x.id} gift={x} why on={i === k} onClick={() => take(k)} />)}</div>
      {c && <div className="carve-who">{g.party.map((id) => <button key={id} className={who === id ? 'on' : ''} aria-pressed={who === id} disabled={!canTake(g, id, c.id)} onClick={() => { sfx('tap'); setWho(id); setOff(null); }}><Face id={id} size={52} /><b>{PERSON[id]!.name}</b><small>{g.members[id]!.gifts.length}/{PROOF_MAX}</small></button>)}</div>}
      {c && full && <><h3>入れかえる</h3><div className="gifts">{m!.gifts.map((x, k) => <ProofCard key={k} gift={x} on={off === k} onClick={() => { sfx('tap'); setOff(k); }} />)}</div></>}</div>
    <footer className="row"><button className="btn" onClick={() => end(null)}>何も刻まない</button><button className="btn main" disabled={!ready} onClick={() => end(i)}><b>{c ? '刻む' : '1つを選ぶ'}</b></button></footer></div>;
}
export function Ending() {
  const g = useUI().game!; const h = heroOf(g); const r = g.record;
  return <div className="screen ending"><div className="ending-bust"><Bust id={g.hero} /></div><div className="ending-in"><small>{PERSON[g.hero]!.name}の物語</small><h1>{h.title}</h1><p>{h.end}</p><dl><div><dt>果たした冒険</dt><dd>{r.tales}</dd></div><div><dt>勝った戦い</dt><dd>{r.wins}</dd></div><div><dt>最大の連携</dt><dd>{r.chain}</dd></div><div><dt>ひらめいた技</dt><dd>{r.arts}</dd></div></dl><button className="btn main" onClick={() => { sfx('confirm'); goOn(); }}><b>旅を続ける</b><small>百層の迷宮と、物語の語り直しへ</small></button><button className="btn ghost" onClick={() => { sfx('confirm'); toTitle(); }}>題字へもどる</button></div></div>;
}

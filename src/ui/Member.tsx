/** 仲間のくわしい紙。盤・能力・技・武器 */
import { useState, type ReactNode } from 'react';
import type { Game } from '../saga/types';
import { ARTS } from '../saga/arts';
import { arm, putOn } from '../saga/game';
import { artsFor, canHold, dressUp, fitOf, sheetOf, spare, spareWear, weaponOf } from '../saga/grow';
import { progress } from '../saga/learn';
import { PROOF_MAX } from '../saga/proofs';
import { WEAR_SLOT } from '../saga/gear';
import { ALL_KINDS, APT, KINDS, STAT, STATS } from '../saga/kinds';
import { PERSON } from '../saga/people';
import { bump, keep, toast, useUI } from '../play/store';
import { forkAt, pathOf, soloArt } from '../saga/paths';
import { PathBody, SoloCard } from './Path';
import { leanText } from '../saga/parley';
import { sfx } from '../audio/sfx';
import { ORB_MAX, RANKS, RANK_TOP, bestOpen, keysOf, meritNeed, openSlot, rankFee, rankLock, rankUp, slotsFull, useOrb } from '../saga/rank';
import { Bar, Bust, Chains, Face, HexBoard, Lp, Mark, Sheet, bonusText, slotName } from './bits';
import { Pic } from './glyph';
import { TOWER } from '../saga/spire';
import { SEAT, knowsTower, leadTo, seatOf } from '../saga/tower';
import { SPELL_MAX, canUse, forget, madeLv, teach } from '../saga/lab';
import { RECIPE, RECIPES, artId, keyOf, nameOfRecipe } from '../saga/weave';
import { townName } from '../saga/towns';
import { honors, pursue } from '../play/fame';
import { GearRow, GiftCard, ProofCard } from './Gear';
import { HeartTalk, Loves } from './Heart';
import { known } from '../play/unveil';

export function MemberSheet({ g, id, onClose, go, more: extra }: { g: Game; id: string; onClose: () => void; go?: (id: string) => void; more?: ReactNode }) {
  const m = g.members[id]!; const p = PERSON[id]!; const s = sheetOf(m); const [slot, setSlot] = useState<0 | 1 | null>(null); const [worn, setWorn] = useState<0 | 1 | null>(null); const arts = artsFor(g, m); const near = progress(m).slice(0, 5); const more = bonusText(m.board); const [part, setPart] = useState(0); const { busy } = useUI();
  const put = (wid: number | null) => { arm(g, m, slot!, wid); sfx('confirm'); setSlot(null); keep(); bump(); }; const wear = (wid: number | null) => { putOn(g, m, worn!, wid); sfx('confirm'); setWorn(null); keep(); bump(); }; const skills = ALL_KINDS.filter((k) => s.skills[k]);
  const best = () => { const n = dressUp(g, m); m.hp = g.trip || g.run ? Math.min(m.hp, sheetOf(m).max) : sheetOf(m).max; m.lp = g.trip || g.run ? Math.min(m.lp, sheetOf(m).maxLp) : sheetOf(m).maxLp; sfx(n ? 'confirm' : 'cancel'); toast(n ? `装備を${n}つ替えた` : 'いまの装備がいちばん合っています'); setSlot(null); setWorn(null); keep(); bump(); };
  const pry = (i: number) => { if (!openSlot(m, i)) return; if (!g.trip && !g.run) m.hp = sheetOf(m).max; sfx('panel'); toast(`${slotName(i)}のスロットが開いた`); keep(); bump(); };
  return (
    <Sheet title={<><small>{p.epithet}</small>{p.name}</>} onClose={onClose}>
      {go && g.party.length > 1 && <div className="tabs-face">{g.party.map((x) => <button key={x} className={x === id ? 'on' : ''} onClick={() => { sfx('tap'); setSlot(null); setWorn(null); go(x); }} aria-label={PERSON[x]!.name}><Face id={x} size={38} /></button>)}</div>}
      <div className="seg">{['能力', '装備', '技', '物語', '仲'].map((x, i) => (i < 3 || (i === 3 ? known(g, 'path') : !g.run && known(g, 'bond'))) && <button key={x} className={part === i ? 'on' : ''} onClick={() => { sfx('tap'); setPart(i); }}>{x}{i === 3 && forkAt(m) >= 0 && <i className="news-dot" />}</button>)}</div>
      {part === 3 && <div className="member-path"><h3>{pathOf(id)?.title}</h3><PathBody g={g} id={id} busy={busy} out={!!g.trip || !!g.dive} /></div>}
      {part === 4 && !g.run && (id === g.hero ? <Loves g={g} go={go} /> : <HeartTalk key={id} g={g} id={id} busy={busy} />)}
      {part === 0 && <><div className="member-hero"><div className="member-bust"><Bust id={id} key={id} /></div><div className="member-intro"><p className="bio">{p.bio}</p>{extra}{leanText(id).length > 0 && <ul className="leans" aria-label="話の得手不得手">{leanText(id).map((x) => <li key={x}>{x}</li>)}</ul>}</div></div>
      <div className="vital"><span>HP</span><Bar v={m.hp} max={s.max} /><b>{Math.round(m.hp)}<small>/{s.max}</small></b><span>LP</span><Lp v={m.lp} max={s.maxLp} /><b>{m.lp}<small>/{s.maxLp}</small></b></div>
      <Ranks g={g} id={id} />
      {m.tower && <Spire g={g} id={id} />}
      <div className={`board-row ${m.open.length || keysOf(m) ? 'tall' : ''}`}><HexBoard board={m.board} open={m.open} onOpen={keysOf(m) ? pry : undefined} size={m.open.length || keysOf(m) ? 320 : 196} /><dl className="stats">{STATS.map((k) => <div key={k}><dt title={STAT[k].desc}>{STAT[k].name}</dt><dd>{s.stats[k]}</dd><small>のび{APT[p.apt[k]]}</small></div>)}</dl></div>
      <Chains board={m.board} />{more && <p className="bonus-text">{more}</p>}
      <ul className="skill-list">{skills.map((k) => <li key={k}><Mark k={k} size={20} />{KINDS[k].name}<b>{s.skills[k]}</b>{!!m.know[k] && <i>習得</i>}</li>)}</ul>
      
      {near.length > 0 && <><h3>たまっている熟練度</h3><ul className="near">{near.map((x) => <li key={x.k}><Mark k={x.k} size={22} /><span>{KINDS[x.k].name}</span><Bar v={x.have} max={x.need} /><small>{x.have >= x.need ? '果たせば身につく' : `あと${x.need - x.have}`}</small></li>)}</ul></>}
      {m.boost.length > 0 && <><h3>この旅のタレント</h3><div className="gifts">{m.boost.map((x, i) => <GiftCard key={i} gift={x} who={id} />)}</div></>}
      {m.gifts.length > 0 && <><h3>刻んだ証　<small>{m.gifts.length}/{PROOF_MAX}</small></h3><div className="gifts">{m.gifts.map((x, i) => <ProofCard key={i} gift={x} />)}</div></>}</>}
      {part === 1 && <><div className="h3-row"><h3>武器</h3><button className="btn" onClick={best}>おすすめを装備</button></div>
      {([0, 1] as const).map((i) => { const w = weaponOf(g, m.arms[i]); const tail = slot === i ? 'やめる' : '替える'; const press = () => { sfx('tap'); setWorn(null); setSlot(slot === i ? null : i); }; return <div key={i} className="equip">{w ? <GearRow w={w} on={slot === i} onClick={press} right={tail} /> : <button className={`row ${slot === i ? 'on' : ''}`} onClick={press}><span><b>素手</b><small>何も持っていない</small></span><em>{tail}</em></button>}
        {slot === i && <div className="options">{p.claw && <p className="hint">手で武器を握れないので、爪の武器だけを着けられます。</p>}{spare(g).filter((x) => canHold(id, x)).length === 0 && <p className="hint">余っている武器がありません。</p>}{spare(g).filter((x) => canHold(id, x)).sort((a, b) => fitOf(m, b) - fitOf(m, a)).map((x) => <GearRow key={x.id} w={x} onClick={() => put(x.id)} />)}{w && <button className="row" onClick={() => put(null)}><span><b>はずす</b></span></button>}</div>}</div>; })}
      <h3>防具と飾り</h3>
      {([0, 1] as const).map((i) => { const w = g.wears.find((x) => x.id === m.wear[i]); const tail = worn === i ? 'やめる' : '替える'; const press = () => { sfx('tap'); setSlot(null); setWorn(worn === i ? null : i); }; const o = spareWear(g, i); return <div key={i} className="equip">{w ? <GearRow w={w} on={worn === i} onClick={press} right={tail} /> : <button className={`row ${worn === i ? 'on' : ''}`} onClick={press}><span><b>{WEAR_SLOT[i]}なし</b><small>{o.length ? `予備が${o.length}つある` : '何も身につけていない'}</small></span><em>{tail}</em></button>}
        {worn === i && <div className="options">{o.length === 0 && <p className="hint">余っている{WEAR_SLOT[i]}がありません。</p>}{o.sort((a, b) => fitOf(m, b) - fitOf(m, a)).map((x) => <GearRow key={x.id} w={x} onClick={() => wear(x.id)} />)}{w && <button className="row" onClick={() => wear(null)}><span><b>はずす</b></span></button>}</div>}</div>; })}
      </>}
      {part === 2 && <Spells g={g} id={id} />}{part === 2 && soloArt(m) && <SoloCard id={id} got />}{part === 2 && <ul className="arts-list">{arts.map((a) => { const d = ARTS[a.art]!; return <li key={a.art}><Mark k={d.kind} size={22} /><b>{d.name}</b><small>{d.desc}</small></li>; })}</ul>}
      
    </Sheet>
  );
}

/** 所属する塔。術士になった仲間は、塔への道も知っている */
function Spire({ g, id }: { g: Game; id: string }) {
  const m = g.members[id]!; const t = TOWER[m.tower!.id]; const known = knowsTower(g, t.id); const away = !!g.trip || !!g.dive;
  return <section className="ranks spire-card" style={{ '--c': t.color } as React.CSSProperties}><div className="rank-row"><span className="wear-mark orb" style={{ width: 38, height: 38 }}><Pic n="orb" size={30} /></span><span><b>{t.name}の{SEAT[seatOf(m)]}</b><small>{known ? `${townName(t.at)}に立つ` : 'どこに立つかは、まだ聞いていない'}</small></span>{!known && !away && <button className="btn" onClick={() => { const { land } = leadTo(g, t.id); sfx('capture'); toast(`${land ? `${land}への道がひらけた。` : ''}${t.name}は${townName(t.at)}にある`); pursue('found'); keep(); bump(); honors(); }}>道を聞く</button>}</div></section>;
}
/** つくった魔法のうち、この者が唱えられるもの。街にいれば付けかえられる */
function Spells({ g, id }: { g: Game; id: string }) {
  const m = g.members[id]!; const away = !!g.trip || !!g.dive; const list = RECIPES.map(keyOf).filter((k) => madeLv(g, k) && (m.spells.includes(k) || (!away && canUse(m, k)))); if (!list.length) return null;
  const flip = (k: string) => { if (m.spells.includes(k)) { forget(m, k); sfx('cancel'); } else if (teach(g, m, k)) sfx('confirm'); else { sfx('cancel'); toast(`覚えられる魔法は1人${SPELL_MAX}つまでです`); return; } keep(); bump(); };
  return <><h3>つくった魔法　<small>{m.spells.length}/{SPELL_MAX}</small></h3><div className="spell-pick">{list.map((k) => { const on = m.spells.includes(k); const r = RECIPE[k]!; return <button key={k} className={`row ${on ? 'on' : ''}`} disabled={away} aria-pressed={on} onClick={() => flip(k)}><Mark k={r.el} size={26} /><span><b>{nameOfRecipe(r)}</b><small>{ARTS[artId(k, Math.max(1, madeLv(g, k)))]!.desc}</small></span><em>{on ? '覚えている' : '覚える'}</em></button>; })}</div><h3>技</h3></>;
}
/** 冒険者ランクと拡張の宝珠。どちらでもスキルスロットが1つ増える */
function Ranks({ g, id }: { g: Game; id: string }) {
  const m = g.members[id]!; const keys = keysOf(m); const top = m.rank >= RANK_TOP; const need = meritNeed(m); const away = !!g.trip || (!!g.dive && !g.run); const why = away ? (g.run ? '踊り場で上げられます' : '街にいるときに上げられます') : rankLock(g, m);
  const up = () => { if (rankUp(g, m)) { sfx('spark'); toast(`ランク${RANKS[m.rank]}に上がった。スロットを1つ開けられます`); keep(); bump(); } else { sfx('cancel'); toast(why ?? ''); } };
  const orb = () => { if (useOrb(g, m)) { sfx('spark'); toast('宝珠が光った。スロットを1つ開けられます'); keep(); bump(); } else { sfx('cancel'); toast(m.orbs >= ORB_MAX || slotsFull(m) ? 'この仲間には、もう使えません' : '拡張の宝珠を持っていません'); } };
  const seen = m.merit > 0 || m.rank > 0; const orbs = g.bag.orb > 0 || m.orbs > 0; if (!seen && !orbs && !keys) return null;
  return <section className="ranks">{seen && <div className="rank-row"><b className={`rank r${m.rank}`} aria-label={`ランク${RANKS[m.rank]}`}>{RANKS[m.rank]}</b><span><small>冒険者ランク</small>{top ? <small>いちばん上のランクです</small> : <><Bar v={m.merit} max={need} /><small>功績 {m.merit}/{need}</small></>}</span><button className={`btn ${!why ? 'main' : ''}`} disabled={top || away} onClick={up}>ランクアップ<small>{top ? '完了' : `お金${rankFee(m)}`}</small></button></div>}
    {orbs && <div className="rank-row"><span className="wear-mark orb" style={{ width: 38, height: 38 }}><Pic n="orb" size={30} /></span><span><b>拡張の宝珠</b><small>持っている数 {g.bag.orb}　使った数 {m.orbs}/{ORB_MAX}</small></span><button className="btn" disabled={!g.bag.orb || m.orbs >= ORB_MAX || slotsFull(m)} onClick={orb}>使う</button></div>}
    {keys > 0 ? <p className="keys"><span>スロットをあと<b>{keys}つ</b>開けられます</span><button className="btn" onClick={() => { const i = bestOpen(m, PERSON[id]!.apt); if (openSlot(m, i)) { if (!g.trip && !g.run) m.hp = sheetOf(m).max; sfx('panel'); toast(`${slotName(i)}のスロットが開いた`); keep(); bump(); } }}>おまかせ</button></p> : <p className="hint">スキルスロット　{7 + m.open.length}</p>}</section>;
}

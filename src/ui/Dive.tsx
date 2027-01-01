/** 迷宮の踊り場。支度、遺物、仲間を選び、帰るか、次の道を選んで下りる */
import { useState } from 'react';
import { DOORS, paceOf } from '../saga/dive';
import { FLOORS, SLABS, isLord, slabAt } from '../saga/depths';
import { aheadOf } from '../saga/run';
import { hardOf } from '../saga/cells';
import { bookPrice, buy, buyBook, buyGear, gearPrice, price, repair, repairCost } from '../saga/game';
import { ITEMS } from '../saga/goods';
import { weaponName } from '../saga/gear';
import { KINDS } from '../saga/kinds';
import type { Game, Kit, Mate } from '../saga/types';
import { bump, keep, toast, useUI } from '../play/store';
import { sheetOf } from '../saga/grow';
import { PERSON, figMade, nameOf } from '../saga/people';
import { personOf } from '../saga/make';
import { chooseCurio, chooseKit, chooseMate, descendBy, goUp } from '../play/field';
import { sfx } from '../audio/sfx';
import { Bar, Face, Mark } from './bits';
import { Pic } from './glyph';
import { GearRow } from './Gear';
import { CurioCard, CurioRow } from './Curio';
import { Danger } from './Trek';
import { MenuButton } from './Menu';
import { Pips } from './Path';

const deal = (ok: boolean, text: string) => { if (ok) { sfx('capture'); keep(); bump(); toast(text); } else { sfx('cancel'); toast('お金が足りません'); } };
/** 踊り場の店。迷宮の中のお金で買う */
function Stall({ g }: { g: Game }) {
  const worn = g.weapons.filter((w) => g.party.some((id) => g.members[id]!.arms.includes(w.id)) && repairCost(g, w.id) > 0); const fix = worn.reduce((n, w) => n + repairCost(g, w.id), 0);
  return <><h3>踊り場の店</h3>{g.stock.map((w) => <GearRow key={w.id} w={w} disabled={gearPrice(g, w) > g.gold} right={gearPrice(g, w)} onClick={() => { const it = buyGear(g, w); deal(!!it, it ? `${weaponName(it)}を買った` : ''); }} />)}{g.shelf.map((k) => <button key={k} className="row" disabled={bookPrice(g) > g.gold} onClick={() => deal(buyBook(g, k), `「${KINDS[k].name}」のスキルブックを買った`)}><Mark k={k} size={26} /><span className="gear-text"><b>「{KINDS[k].name}」のスキルブック</b><small>{KINDS[k].desc}</small></span><em>{bookPrice(g)}</em></button>)}
    <div className="stall">{(['salve', 'elixir', 'whet', 'smoke', 'orb'] as const).map((id) => <button key={id} className="btn" disabled={price(g, id) > g.gold} onClick={() => deal(buy(g, id), `${ITEMS[id].name}を買った`)}>{ITEMS[id].name}<small>{price(g, id)}　持ち{g.bag[id]}</small></button>)}<button className="btn" disabled={!fix || fix > g.gold} onClick={() => deal(worn.every((w) => repair(g, w.id)), '武器を直した')}>武器を直す<small>{fix || 'どれも万全'}</small></button></div></>;
}
const withText = (k: Kit) => { const w = k.with; return w.t === 'gold' ? `お金${w.n}` : w.t === 'gear' ? weaponName(w.w) : w.t === 'orb' ? `拡張の宝珠${w.n}つ` : w.t === 'book' ? `「${KINDS[w.k].name}」のスキルブック` : w.t === 'salve' ? `ポーション${w.n}つ` : `タレント${w.n}つ`; };
function Kits({ g, busy, onMenu }: { g: Game; busy: boolean; onMenu: () => void }) {
  const [i, setI] = useState<number | null>(null); return <div className="screen growth dive"><header className="growth-head plain"><div><small>第{g.run!.from}層から</small><h1>支度を1つ選ぶ</h1></div><MenuButton g={g} onClick={onMenu} /></header><div className="growth-body"><div className="curios">{g.run!.kits!.map((k, n) => <CurioCard key={n} id={k.curio} on={i === n} onClick={() => { sfx('tap'); setI(n); }} extra={<em className="with">＋ {withText(k)}</em>} />)}</div><CurioRow ids={g.run!.curios} /></div>
    <footer className="solo"><button className="btn main" disabled={i === null || busy} onClick={() => void chooseKit(i!)}><b>{i === null ? '1つを選ぶ' : '潜る'}</b></button></footer></div>;
}
function Picks({ g, busy }: { g: Game; busy: boolean }) {
  const [i, setI] = useState<number | null>(null); return <div className="screen growth dive"><header className="growth-head plain"><div><small>第{g.dive!.floor}層</small><h1>遺物を1つ選ぶ</h1></div></header><div className="growth-body"><div className="curios">{g.run!.picks!.map((id, n) => <CurioCard key={id} id={id} on={i === n} onClick={() => { sfx('tap'); setI(n); }} />)}</div><CurioRow ids={g.run!.curios} spent={g.run!.spent} /></div>
    <footer className="solo"><button className="btn main" disabled={i === null || busy} onClick={() => void chooseCurio(i!)}><b>{i === null ? '1つを選ぶ' : '手に取る'}</b></button></footer></div>;
}
function Mates({ g, busy }: { g: Game; busy: boolean }) {
  const [i, setI] = useState<number | null>(null); const look = (m: Mate) => (m.id ? PERSON[m.id]! : personOf(m.made!)); return <div className="screen growth dive"><header className="growth-head plain"><div><small>第{g.dive!.floor}層</small><h1>仲間を1人迎える</h1></div></header><div className="growth-body"><div className="mates">{g.run!.mates!.map((m, n) => { const p = look(m); return <button key={n} className={`row mate ${i === n ? 'on' : ''}`} aria-pressed={i === n} onClick={() => { sfx('tap'); setI(n); }}><Face id={m.id ?? figMade(m.made!)} size={56} /><span><b>{p.name}<small>{p.epithet}</small></b><span className="mate-skills">{p.board.filter((x) => x).slice(0, 4).map((x, k) => <i key={k}><Mark k={x!.kind} size={18} />{KINDS[x!.kind].name}</i>)}</span>{m.id && <Pips n={(JSON.parse(g.run!.home) as Game).members[m.id]?.path.ch ?? 0} />}</span></button>; })}</div></div>
    <footer className="row"><button className="btn" disabled={busy} onClick={() => void chooseMate(null)}>だれも迎えない</button><button className="btn main" disabled={i === null || busy} onClick={() => void chooseMate(i)}><b>{i === null ? '1人を選ぶ' : '迎える'}</b></button></footer></div>;
}
export function Dive({ onMenu }: { onMenu: () => void }) {
  const st = useUI(); const g = st.game!; const r = g.run; const c = g.dive!; const [d, setD] = useState<number | null>(null); if (!r) return null; if (r.kits) return <Kits g={g} busy={st.busy} onMenu={onMenu} />; if (r.picks) return <Picks g={g} busy={st.busy} />; if (r.mates) return <Mates g={g} busy={st.busy} />;
  const ways = r.ways ?? []; const next = c.floor + 1; const last = c.floor >= FLOORS;
  return <div className="screen growth dive"><header className="growth-head plain"><div><small>百層の迷宮{c.trial ? `　試練${c.trial}段` : ''}　つづけて{c.n}層</small><h1>第{c.floor}層を踏破</h1></div><MenuButton g={g} onClick={onMenu} /></header>
    <div className="growth-body">
      <dl className="purse"><div><dt>迷宮のお金</dt><dd>{g.gold}</dd></div><div><dt>持ち帰るお金</dt><dd>{c.gold}</dd></div><div><dt>持ち帰る名声</dt><dd>{c.fame}</dd></div></dl>
      <CurioRow ids={r.curios} spent={r.spent} />
      <ul className="line-up">{g.party.map((id) => { const m = g.members[id]!; const s = sheetOf(m); return <li key={id}><Face id={id} size={34} /><span><b>{nameOf(id)}</b><Bar v={m.hp} max={s.max} cls={m.hp < s.max * 0.3 ? 'low' : ''} /></span><small className={m.lp <= s.maxLp * 0.4 ? 'low' : ''}>LP {Math.max(0, m.lp)}/{s.maxLp}</small></li>; })}{r.lost.map((id) => <li key={id} className="lost"><Face id={id} size={34} /><span><b>{nameOf(id)}</b></span><small>倒れた</small></li>)}</ul>
      {slabAt(c.floor) && <blockquote className="slab"><small>壁の石板　{c.floor / 5}/{SLABS.length}</small><p>{slabAt(c.floor)}</p></blockquote>}{r.shop && !last && <Stall g={g} />}
      {!last && <><h3>第{next}層への道　<small>分け前{paceOf(c.n + 1)}倍</small></h3>
        <div className="doors">{ways.map((w, i) => { const x = DOORS[w.door]; const t = aheadOf(g, w); return <button key={i} className={`door ${d === i ? 'on' : ''}`} aria-pressed={d === i} onClick={() => { sfx('tap'); setD(i); }}><i aria-hidden><Pic n={x.mark} size={26} /></i><span><b>{x.name}</b><small>{x.desc}</small><span className="ahead-line"><em>{t.title.replace(/^第\d+層　/, '')}</em><small>{t.goal.text}　{t.turns}ターン</small>{isLord(next) ? <i className="lord-tag">主</i> : <Danger n={Math.round(hardOf(t))} max={10} />}</span></span></button>; })}</div></>}</div>
    <footer className="row"><button className={`btn ${last ? 'main' : ''}`} disabled={st.busy} onClick={() => { sfx('confirm'); void goUp(); }}><b>地上へ帰る</b><small>分け前を受け取る</small></button>{!last && <button className="btn main" disabled={d === null || st.busy} onClick={() => void descendBy(d!)}><b>{d === null ? '道を選ぶ' : '下りる'}</b>{d !== null && <small>第{next}層へ</small>}</button>}</footer></div>;
}

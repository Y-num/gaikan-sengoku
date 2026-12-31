import { useEffect, useRef, useState } from 'react';
import type { Game, ItemId } from '../saga/types';
import * as T from '../saga/trip';
import { BLOCK, KINDS } from '../saga/kinds';
import { FOES } from '../saga/foes';
import { ITEMS, ITEM_IDS } from '../saga/goods';
import { nameOf } from '../saga/people';
import { neighbors } from '../saga/board';
import { sheetOf } from '../saga/grow';
import { stage } from '../three/stage';
import { BoardView } from '../three/boardView';
import { bump, keep, say, toast, useUI, views } from '../play/store';
import * as P from '../play/field';
import { sfx } from '../audio/sfx';
import { Face, Icon, Mark, Sheet, Tip, Who, useInset } from './bits';
import { MemberSheet } from './Member';

interface Deed { id: string; name: string; check?: T.Check; note?: string; hot?: boolean; run: () => void }
/** いまの札でできること。その場だけの行動を先に並べる */
function deeds(g: Game): Deed[] {
  const t = g.trip!; const c = T.here(t); const out: Deed[] = []; const b = c.chest;
  if (b && !b.open) { if (!b.locked) out.push({ id: 'open', name: '宝箱を開ける', note: b.read ? (b.trap ? '罠がある' : '罠はない') : '罠があるかも', hot: true, run: () => void P.doChest('open') }); if (b.locked) out.push({ id: 'lock', name: '錠を開ける', check: T.chestCheck(g, 'lock'), hot: true, run: () => void P.doChest('lock') }); if (!b.read || b.trap) out.push({ id: 'trap', name: '箱の罠を外す', check: T.chestCheck(g, 'trap'), hot: true, run: () => void P.doChest('trap') }); if (!b.read) out.push({ id: 'look', name: '中身を見きわめる', check: T.chestCheck(g, 'look'), hot: true, run: () => void P.doChest('look') }); if (b.locked) out.push({ id: 'smash', name: 'たたき割る', check: T.chestCheck(g, 'smash'), hot: true, run: () => void P.doChest('smash') }); }
  for (const x of P.nearBlocks(g)) out.push({ id: `b${x.id}`, name: `${BLOCK[x.block!.type].name}を${BLOCK[x.block!.type].verb}`, check: T.blockCheck(g, x), hot: true, run: () => void P.breach(x.id) });
  const trap = P.nearTrap(g); if (trap) out.push({ id: 'dis', name: `${trap.name}を外す`, check: T.disarmCheck(g, t.cells[trap.id]!.trap!), hot: true, run: () => void P.doDisarm(trap.id) });
  const spring = c.kind === 'spring' && !c.done; out.push({ id: 'rest', name: spring ? 'わき水で休む' : '休む', note: spring ? 'HP大回復 LP+1' : 'HPが少しもどる', hot: spring, run: () => void P.doRest() }, { id: 'scout', name: '調べる', check: T.scoutCheck(g), run: () => void P.doScout() }, { id: 'aid', name: '手当て', check: T.aidCheck(g), run: () => void P.doAid() }); return out;
}
const DeedButton = ({ d, off }: { d: Deed; off: boolean }) => <button className={`deed ${d.hot ? 'hot' : ''}`} disabled={off} onClick={d.run}>{d.check && <Mark k={d.check.kind} size={26} />}<span><b>{d.name}</b><small>{d.check ? `${nameOf(d.check.who)}　${KINDS[d.check.kind].name}` : d.note}</small></span>{d.check && <em className={d.check.rate < 40 ? 'low' : d.check.rate >= 65 ? 'high' : ''}>{d.check.rate}<small>%</small></em>}</button>;

export function FreeText({ hint, off }: { hint: string; off: boolean }) {
  const { thinking } = useUI(); const [s, setS] = useState('');
  return <form className="free" onSubmit={(e) => { e.preventDefault(); if (off || !s.trim()) return; (document.activeElement as HTMLElement | null)?.blur(); void P.ponder(s); setS(''); }}><input value={s} onChange={(e) => setS(e.target.value)} placeholder={thinking ? 'GMが考えています……' : hint} maxLength={120} disabled={thinking} aria-label="自由な行動" enterKeyHint="send" /><button type="submit" disabled={off || !s.trim()} aria-label="行動する"><Icon n="send" /></button></form>;
}

export function Field({ onSettings, onHelp }: { onSettings: () => void; onHelp: () => void }) {
  const st = useUI(); const g = st.game!; const t = g.trip!; const root = useRef<HTMLDivElement>(null); const tags = useRef<HTMLDivElement>(null); const top = useRef<HTMLDivElement>(null); const foot = useRef<HTMLDivElement>(null); const [wide, setWide] = useState(false); const [bag, setBag] = useState(false); const [who, setWho] = useState<string | null>(null);
  useEffect(() => { const v = new BoardView(tags.current!, root.current!); views.board = v; v.onTap = (id) => { setWide(false); v.setWide(false); P.tapCell(id); }; v.sync(g.trip!, g.hero); stage.show(root.current!, v); void P.resume(); return () => { views.board = null; stage.hide(v); }; }, []); // eslint-disable-line
  useInset(top, foot, (a, b) => views.board?.inset(a, b));
  const meet = T.meeting(t); const free = !st.busy && !st.event && !st.over && !st.propose; useEffect(() => { views.board?.setPicks(free && !meet ? neighbors(t.cells, T.here(t)).filter((c) => c.seen).map((c) => c.id) : []); });
  const left = T.left(t); const need = t.tale.goal.need;
  return (
    <div className="screen field" ref={root}><div className="tags" ref={tags} />
      <div className="hud field-hud" ref={top}><div className="hud-row"><div><small>{t.tale.title}</small><h2>{t.tale.goal.text}{need && t.tale.goal.kind === 'gather' ? `（${t.got}/${need}）` : ''}</h2></div><button className="ico" onClick={() => { sfx('tap'); views.board?.setWide(!wide); setWide(!wide); }} aria-label={wide ? '近くを見る' : '全体を見る'}><Icon n={wide ? 'in' : 'map'} /></button><button className="ico" onClick={onHelp} aria-label="あそびかた"><Icon n="help" /></button><button className="ico" onClick={onSettings} aria-label="設定"><Icon n="gear" /></button></div>
        <div className={`clock ${left <= 6 ? 'low' : ''}`}><span className="bar"><i style={{ width: `${(left / t.tale.turns) * 100}%` }} /></span><b>あと{left}<small>ターン</small></b></div></div>
      <div className="foot" ref={foot}>
        <Tip id="field">光っている札を押すと1つ進み、1ターンすぎます。敵のコマも動きます。伏せた札は、となりまで行くとめくれます。</Tip>
        {st.note && <p key={st.note.key} className={`note ${st.note.tone}`} role="status">{st.note.text}</p>}
        <div className="crewline">{g.party.map((id) => <Who key={id} m={g.members[id]!} onClick={() => { sfx('tap'); setWho(id); }} />)}<button className="bagbtn" onClick={() => { sfx('tap'); setBag(true); }}>道具<small>{ITEM_IDS.reduce((s, i) => s + g.bag[i], 0)}</small></button></div>
        {meet ? <Meet g={g} off={!free} /> : <><div className="deeds">{deeds(g).map((d) => <DeedButton key={d.id} d={d} off={!free} />)}</div><FreeText hint="自由に行動する（例：木に登って道を探す）" off={!free} /></>}
      </div>
      {bag && <Bag g={g} onClose={() => setBag(false)} />}{who && <MemberSheet g={g} id={who} go={setWho} onClose={() => setWho(null)} />}
    </div>
  );
}
function Meet({ g, off }: { g: Game; off: boolean }) {
  const t = g.trip!; const k = T.meeting(t)!; const d = T.meetDiff(g, k); const names = [...new Set(k.foes)].map((f) => { const n = k.foes.filter((x) => x === f).length; return FOES[f]!.name + (n > 1 ? `×${n}` : ''); }).join('、'); const sneak = T.check(g, 'sneak', d, ''); const talk = T.check(g, 'talk', d, '');
  return (
    <div className="meet"><header>{[...new Set(k.foes)].slice(0, 3).map((f) => <Face key={f} id={f} size={44} />)}<div><small>{k.boss ? '目的の相手' : '敵と出会った'}{k.weak ? '（弱っている）' : ''}</small><h2>{names}</h2></div></header>
      {!k.boss && <Tip id="meet">戦わずに済ませることもできます。しくじると、そのまま戦いになります。</Tip>}
      <div className="deeds"><button className="deed fight" disabled={off} onClick={() => void P.fight()}><span><b>戦う</b><small>{k.boss ? '準備はいいですか' : `手ごわさ ${Math.max(...k.foes.map((f) => FOES[f]!.rank))}`}</small></span></button>
        {!k.boss && <DeedButton off={off} d={{ id: 's', name: 'やりすごす', check: sneak, run: () => void P.slip('sneak') }} />}{!k.boss && T.talkative(k) && <DeedButton off={off} d={{ id: 't', name: k.foes.every((f) => FOES[f]!.sort === 'beast') ? 'なだめる' : '話をつける', check: talk, run: () => void P.slip('talk') }} />}{!k.boss && g.bag.smoke > 0 && <DeedButton off={off} d={{ id: 'k', name: '煙玉を投げる', note: `必ず離れる　残り${g.bag.smoke}`, run: () => void P.smoke() }} />}</div>
      <FreeText hint={k.boss ? '先手を取る工夫を書く' : '自由に切り抜ける（例：干し肉を投げる）'} off={off} /></div>
  );
}
function Bag({ g, onClose }: { g: Game; onClose: () => void }) {
  const [it, setIt] = useState<ItemId>('salve'); const use = (id: string) => { const n = T.useItem(g, it, id); if (!n) { sfx('cancel'); toast('いまは使う必要がありません'); return; } sfx('heal'); say(n); toast(n.text); keep(); bump(); };
  return (
    <Sheet title="道具" onClose={onClose}><p className="hint">道具を使ってもターンはすぎません。</p><div className="seg">{ITEM_IDS.map((i) => <button key={i} className={it === i ? 'on' : ''} onClick={() => { sfx('tap'); setIt(i); }}>{ITEMS[i].name}<small>{g.bag[i]}</small></button>)}</div><p>{ITEMS[it].desc}</p>
      {it === 'smoke' ? <p className="hint">敵と出会ったときに使えます。</p> : g.party.map((id) => { const m = g.members[id]!; const s = sheetOf(m); return <button key={id} className="row" disabled={!g.bag[it]} onClick={() => use(id)}><Face id={id} size={38} /><span><b>{nameOf(id)}</b><small>HP {Math.round(m.hp)}/{s.max}　LP {m.lp}/{s.maxLp}</small></span><em>使う</em></button>; })}</Sheet>
  );
}
/** 物語の途中の出来事 */
export function EventCard() {
  const st = useUI(); const g = st.game!; const e = st.event!; const off = st.busy || !!st.propose;
  return (
    <div className="veil low"><div className="sheet event" role="dialog" aria-modal="true" aria-label={e.it.title}><header><h2>{e.it.title}</h2></header><div className="sheet-body">
      {e.result ? <><p className={`result ${e.result.tone}`}>{e.result.text.split('\n').map((x, i) => <span key={i} className={i ? 'gain' : ''}>{x}</span>)}</p><button className="btn main" disabled={st.busy} onClick={() => { sfx('tap'); void P.closeEvent(); }}><b>先へ進む</b></button></>
        : <><div className="lines">{e.it.lines.map(([w, x], i) => (w ? <div key={i} className="said"><Face id={w} size={40} /><p><b>{nameOf(w)}</b>{x}</p></div> : <p key={i}>{x}</p>))}</div>
          <div className="choices">{e.it.choices.map((c) => { const k = T.choiceCheck(g, c); return <DeedButton key={c.label} off={off} d={{ id: c.label, name: c.label, check: k, run: () => void P.chooseEvent(c) }} />; })}</div><FreeText hint="ほかの手を自由に書く" off={off} /><button className="btn ghost" disabled={off} onClick={() => { sfx('cancel'); void P.passEvent(); }}>かかわらずに進む</button></>}
    </div></div></div>
  );
}
/** 自由に書いた行動の見立て */
export function Propose() {
  const p = useUI().propose!; const c = p.check;
  return <div className="veil low"><div className="sheet propose" role="dialog" aria-modal="true"><header><h2>{p.ai ? 'AI-GMの裁定' : 'GMの裁定'}</h2></header><div className="sheet-body"><blockquote>{p.text}</blockquote><p className="judge"><Face id={c.who} size={46} /><span><b>{nameOf(c.who)}</b>が<b>{KINDS[c.kind].name}</b>で挑みます。<small>成功の目 {c.rate}%　むずかしさ {c.diff}</small></span><Mark k={c.kind} size={34} /></p><div className="row"><button className="btn" onClick={() => { sfx('cancel'); P.unpropose(); }}>書き直す</button><button className="btn main" onClick={() => { sfx('confirm'); void P.tryIt(); }}><b>やってみる</b></button></div></div></div></div>;
}

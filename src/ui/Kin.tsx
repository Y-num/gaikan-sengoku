/** 町の家々と、そこに住む人との付き合い */
import { useEffect, useRef, useState } from 'react';
import type { Game } from '../saga/types';
import { heatOf, loreOf } from '../saga/dark';
import { EMPTY_HH, adult, homeOfKin, homesOf, kinOf, relText, type Home, type Kin } from '../saga/kin';
import { ACT, WAY, actBar, actCheck, actsFor, bondOf, bondText, doAct, emptyCost, fineOf, giftName, giftsFor, gone, heatText, homePrice, inHome, loves, mateOf, mine, nearText, outed, payFine, readAsk, ringCost, takeHome, tieOf, traitText, wayBar, wayCheck, waysInto, type Act, type Gift, type Said, type Way } from '../saga/life';
import { envy } from '../saga/heart';
import { roll } from '../play/field';
import { honors, tally } from '../play/fame';
import { act, bump, keep, toast } from '../play/store';
import { sfx } from '../audio/sfx';
import { Bar, Icon } from './bits';
import { BeginRite } from './Crystal';

import { known, meet } from '../play/unveil';
const STAT_OF: Partial<Record<Act, string>> = { woo: 'woo', rift: 'rift', steal: 'rob', wed: 'wedkin', pick: 'pick', threat: 'threat', gift: 'gift' };
const settle = (x: Said, stat?: string) => { if (x.ok && stat) tally(stat); if (x.up) toast(x.up); sfx(x.up ? 'victory' : x.bad ? 'crit' : x.ok ? (x.got ? 'capture' : 'page') : 'slip'); keep(); bump(); honors(); };
type Word = Said & { q: string };
const Reply = ({ x }: { x: Word }) => <div className="reply" aria-live="polite" key={x.q + x.lines.join()}><p className="you">{x.q}</p>{x.lines.map((l, i) => <p key={i}>{l}</p>)}{x.got && <p className="got">{x.got}</p>}</div>;

/** 1人との付き合い。bare なら、あいさつと自由入力を出さない（場所の話の下に続けて置くとき） */
export function KinTalk({ g, k, busy, bare = false }: { g: Game; k: Kin; busy: boolean; bare?: boolean }) {
  const [said, setSaid] = useState<Word | null>(null); const [s, setS] = useState(''); const [pick, setPick] = useState(false); const t = tieOf(g, k.id); const m = mateOf(g, k); const acts = actsFor(g, k).filter((a) => (!bare || a !== 'talk') && (!ACT[a].bad || known(g, 'vice')) && (a !== 'woo' || t.love >= 12)); const grown = adult(k); const h = homeOfKin(g, k);
  const put = (q: string, x: Said, stat?: string) => { setSaid({ ...x, q }); settle(x, stat); };
  const go = (a: Act, gift?: Gift) => act(async () => { setPick(false); const no = actBar(g, k, a); if (no) { setSaid({ ok: false, q: ACT[a].name, lines: [`いまはできない。${no}。`] }); sfx('cancel'); return; } const c = actCheck(g, k, a); setSaid(null); const was = tieOf(g, k.id).st; const r = c ? await roll(c) : 'good'; const x = doAct(g, k, a, r, gift); if (x.up) { const hurt = envy(g, k.id); if (hurt) x.lines.push(hurt); } put(gift ? `${giftName(gift)}を贈る` : ACT[a].name, x, STAT_OF[a]); if (!was && a === 'woo' && tieOf(g, k.id).st === 'lover') { tally('lover'); honors(); } });
  const way = (w: Way) => act(async () => { const no = wayBar(g, h, w); if (no) { setSaid({ ok: false, q: WAY[w], lines: [`いまはできない。${no}。`] }); sfx('cancel'); return; } const c = wayCheck(g, h, w); setSaid(null); put(WAY[w], takeHome(g, h, w, c ? await roll(c) : 'good'), 'house'); });
  const write = () => { const q = s.trim(); if (!q || busy) return; setS(''); const x = readAsk(g, k, q); if (!x) { setSaid({ ok: false, q, lines: [`${k.name}は、続きを待っている。`] }); sfx('page'); return; } if (x.t === 'act') { if (x.a !== 'talk' && !grown && x.a !== 'gift') { setSaid({ ok: false, q, lines: [`「……おうちの人、呼んでくる」。${k.name}は走っていった。`] }); sfx('slip'); return; } if (ACT[x.a].bad) meet('vice'); void go(x.a, x.gift); } else if (x.t === 'way') { if (waysInto(g, h).includes(x.w)) { meet(x.w === 'con' || x.w === 'oust' ? 'vice' : 'house'); void way(x.w); } else setSaid({ ok: false, q, lines: ['だれも答えなかった。'] }); } else setSaid({ ok: false, q, lines: [grown ? `${k.name}は半歩さがった。「……いま、なんて？」` : `${k.name}は走っていった。`] }); };
  if (gone(g, k.id)) return <div className="chat"><p>{k.name}は、もうここにはいない。</p></div>;
  return <div className={`chat kin ${bare ? 'bare' : ''}`}><p className="kin-line"><b>{nearText(g, k)}</b>{traitText(k)}{m && <span>{m.name}と{bondText(bondOf(g, k))}</span>}{outed(g, k) && <span>宿ぐらし</span>}</p>{grown && <div className="love"><Bar v={t.love} max={100} cls="heart" />{t.fear > 0 && <Bar v={t.fear} max={100} cls="fear" />}</div>}
    {said ? <Reply x={said} /> : !bare && <p className="hi">「{k.hi}」</p>}
    <div className="asks">{acts.map((a) => { const no = actBar(g, k, a); const c = no ? null : actCheck(g, k, a); return <button key={a} className={`btn ${ACT[a].bad ? 'bad' : ''} ${a === 'gift' && pick ? 'on' : ''}`} disabled={busy || !!no} onClick={() => { if (a === 'gift') { sfx('tap'); setPick(!pick); } else void go(a); }}>{ACT[a].name}{(no || c || a === 'wed') && <small>{no ?? (c ? `成功の目 ${c.rate}%` : `お金 ${ringCost(g)}`)}</small>}</button>; })}{grown && loreOf(g) >= 3 && <BeginRite g={g} id={k.id} name={k.name} busy={busy} done={(x) => setSaid({ ok: x.ok, q: '結晶にする', lines: [x.text] })} />}</div>
    {pick && <div className="asks gifts">{giftsFor(g, k).map((x) => <button key={x.t + x.id} className={`btn ${loves(k, x) ? 'like' : ''}`} onClick={() => void go('gift', x)}>{giftName(x)}</button>)}</div>}
    {!bare && <form className="free" onSubmit={(e) => { e.preventDefault(); write(); }}><input value={s} onChange={(e) => setS(e.target.value)} placeholder="自由に話す・する" maxLength={60} aria-label={`${k.name}に話すこと、すること`} enterKeyHint="send" /><button type="submit" disabled={!s.trim()} aria-label="伝える"><Icon n="send" /></button></form>}</div>;
}
/** 家を手に入れる手 */
function Ways({ g, h, busy }: { g: Game; h: Home | null; busy: boolean }) {
  const [said, setSaid] = useState<Word | null>(null); const list: Way[] = (h ? waysInto(g, h) : (['empty'] as Way[])).filter((w) => (w !== 'con' && w !== 'oust') || known(g, 'vice'));
  const go = (w: Way) => act(async () => { if (wayBar(g, h, w)) return; const c = h && wayCheck(g, h, w); setSaid(null); const x = takeHome(g, h, w, c ? await roll(c) : 'good'); setSaid({ ...x, q: WAY[w] }); settle(x, 'house'); });
  return <>{said && <Reply x={said} />}{!mine(g) && <div className="asks">{list.map((w) => { const no = wayBar(g, h, w); const c = h && !no ? wayCheck(g, h, w) : null; return <button key={w} className={`btn ${w === 'con' || w === 'oust' ? 'bad' : ''}`} disabled={busy || !!no} onClick={() => void go(w)}>{!h ? '空き家を買う' : WAY[w]}<small>{no && no !== 'お金が足りない' ? no : c ? `成功の目 ${c.rate}%` : w === 'buy' ? `お金 ${homePrice(g, h!)}` : !h ? `お金 ${emptyCost(g)}` : ''}</small></button>; })}</div>}</>;
}
/** 街の家々 */
export function Houses({ g, busy, first = null }: { g: Game; busy: boolean; /** はじめから話しかけている人 */ first?: string | null }) {
  const f = first ? kinOf(g, first) : null; const [open, setOpen] = useState<number | null>(f?.hh ?? null); const [who, setWho] = useState<string | null>(first); const m = mine(g); const heat = heatOf(g, g.at); const fine = fineOf(g); const at = useRef<HTMLDivElement>(null); useEffect(() => { if (first) at.current?.scrollIntoView({ block: 'start' }); }, [first]);
  return <>{heat > 0 && <div className="heat"><span><b>{heatText(heat)}</b><Bar v={heat} max={100} cls="fear" /></span><button className="btn" disabled={g.gold < fine} onClick={() => { const x = payFine(g); toast(x.lines[0]!); settle(x, 'fine-paid'); }}>罰金を払う<small>お金 {fine}</small></button></div>}
    <h3>家々</h3>{homesOf(g, g.at).map((h) => { const on = open === h.hh; const l = inHome(g, h); const own = m?.hh === h.hh; const sel = l.find((k) => k.id === who) ?? l[0]; return <div key={h.hh} ref={f?.hh === h.hh ? at : undefined} className={`folk ${on ? 'open' : ''}`}><button className="row" aria-expanded={on} onClick={() => { sfx('tap'); setOpen(on ? null : h.hh); }}><span><b>{h.name}</b><small>{l.length ? l.map((k) => k.name).join('・') : 'だれもいない'}</small></span><em><small className={own ? 'can' : ''}>{own ? '自分の家' : ''}</small></em></button>
      {on && <div className="house">{l.length > 0 && <div className="kin-tabs">{l.map((k) => <button key={k.id} className={`${sel === k ? 'on' : ''} ${tieOf(g, k.id).st ?? ''}`} aria-pressed={sel === k} onClick={() => { sfx('tap'); setWho(k.id); }}><b>{k.name}</b><small>{relText(h, k)}　{k.role}　{k.age}歳</small></button>)}</div>}{sel && <KinTalk key={sel.id} g={g} k={sel} busy={busy} />}{known(g, 'house') && <Ways key={`w${h.hh}`} g={g} h={h} busy={busy} />}</div>}</div>; })}
    {known(g, 'house') && (!m || m.hh === EMPTY_HH) && <div className={`folk ${open === EMPTY_HH ? 'open' : ''}`}><button className="row" aria-expanded={open === EMPTY_HH} onClick={() => { sfx('tap'); setOpen(open === EMPTY_HH ? null : EMPTY_HH); }}><span><b>空き家</b><small>{m ? '自分の家' : 'だれもいない'}</small></span></button>{open === EMPTY_HH && !m && <div className="house"><Ways g={g} h={null} busy={busy} /></div>}</div>}</>;
}

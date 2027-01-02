/** 仲間との仲。話す、贈る、口説く、出かける、求婚する。恋仲がふたり以上いると、修羅場になる */
import { useState } from 'react';
import type { Game } from '../saga/types';
import { ARTS } from '../saga/arts';
import { MATE_HP } from '../saga/dark';
import { MOVES, adores, ageText, closeText, courts, doMove, envy, giftsTo, moveBar, moveCheck, movesFor, readHeart, rowCheck, rowNow, rowScene, rowWays, settleRow, sweethearts, wild, type Deed, type Move, type Way } from '../saga/heart';
import { STAT } from '../saga/kinds';
import { giftName, ringCost, tieOf, type Gift } from '../saga/life';
import { nameOf } from '../saga/people';
import { HEART_ARTS } from '../saga/secret';
import { roll } from '../play/field';
import { honors, tally } from '../play/fame';
import { act, bump, keep, talk, toast, useUI } from '../play/store';
import { sfx } from '../audio/sfx';
import { Bar, Face, Icon, Mark, Sheet } from './bits';

type Word = Deed & { q: string };
const Reply = ({ x }: { x: Word }) => <div className="reply" aria-live="polite" key={x.q + x.lines.join()}><p className="you">{x.q}</p>{x.lines.map((l, i) => <p key={i}>{l}</p>)}{x.got && <p className="got">{x.got}</p>}</div>;
const ring = (x: Deed) => { if (x.up) toast(x.up); sfx(x.up ? 'victory' : x.bad ? 'crit' : x.ok ? (x.got ? 'capture' : 'page') : 'slip'); keep(); bump(); honors(); };
const ArtRow = ({ a }: { a: keyof typeof HEART_ARTS }) => { const d = ARTS[HEART_ARTS[a].id]!; return <li><Mark k={d.kind} size={22} /><b>{d.name}</b><small>{d.desc}</small></li>; };

/** ひとりの仲間との仲 */
export function HeartTalk({ g, id, busy }: { g: Game; id: string; busy: boolean }) {
  const [said, setSaid] = useState<Word | null>(null); const [s, setS] = useState(''); const [open, setOpen] = useState(false); const t = tieOf(g, id); const name = nameOf(id); const mate = g.life?.mate?.id === id ? g.life.mate : null; const love = courts(g, id);
  const go = (a: Move, gift?: Gift, q = gift ? `${giftName(gift)}を贈る` : MOVES[a]) => act(async () => {
    setOpen(false); const no = moveBar(g, id, a); if (no) { setSaid({ ok: false, q, lines: [`いまはできない。${no}。`] }); sfx('cancel'); return; } const c = moveCheck(g, id, a); setSaid(null); const was = t.st; const r = c ? await roll(c) : 'good'; const x = doMove(g, id, a, r, gift);
    if (x.ok && a === 'gift') tally('gift'); if (x.ok && a === 'woo') tally('woo'); if (x.ok && a === 'date') tally('date'); if (x.ok && a === 'wed') tally('wedkin'); if (!was && tieOf(g, id).st === 'lover') { tally('pal'); tally('lover'); } if (x.up) { const hurt = envy(g, id); if (hurt) x.lines.push(hurt); }
    keep(); if (x.scene) await talk(x.scene.lines, x.scene.title); setSaid({ ...x, q }); ring(x);
  });
  const write = () => { const q = s.trim(); if (!q || busy) return; setS(''); const x = readHeart(g, id, q); if (!x) { setSaid({ ok: false, q, lines: [wild(id) ? `${name}は、首をかしげた。` : `${name}は、続きを待っている。`] }); sfx('page'); return; } void go(movesFor(g, id).includes(x.a) ? x.a : 'talk', x.gift, q); };
  return <div className="chat kin pal"><p className="kin-line"><b>{closeText(g, id)}</b>{ageText(id) && <span>{ageText(id)}</span>}{mate && <span>全員の最大HP+{MATE_HP}　{STAT[mate.stat].name}+3</span>}</p><div className="love"><Bar v={t.love} max={100} cls="heart" />{t.fear > 0 && <Bar v={t.fear} max={100} cls="fear" />}</div>
    {said && <Reply x={said} />}
    <div className="asks">{movesFor(g, id).map((a) => { const no = moveBar(g, id, a); const c = no ? null : moveCheck(g, id, a); return <button key={a} className={`btn ${a === 'gift' && open ? 'on' : ''}`} disabled={busy || !!no} onClick={() => { if (a === 'gift') { sfx('tap'); setOpen(!open); } else void go(a); }}>{MOVES[a]}{(no || c || a === 'wed') && <small>{no ?? (c ? `成功の目 ${c.rate}%` : `お金 ${ringCost(g)}`)}</small>}</button>; })}</div>
    {open && <div className="asks gifts">{giftsTo(g, id).map((x) => <button key={x.t + x.id} className={`btn ${adores(id, x) ? 'like' : ''}`} onClick={() => void go('gift', x)}>{giftName(x)}</button>)}</div>}
    <form className="free" onSubmit={(e) => { e.preventDefault(); write(); }}><input value={s} onChange={(e) => setS(e.target.value)} placeholder="自由に話す・する" maxLength={60} aria-label={`${name}に話すこと、すること`} enterKeyHint="send" /><button type="submit" disabled={!s.trim()} aria-label="伝える"><Icon n="send" /></button></form>
    {love && t.st && <ul className="arts-list"><ArtRow a="lover" />{t.st === 'wed' && <ArtRow a="wed" />}</ul>}</div>;
}
/** 主人公の紙には、恋仲の仲間を並べる */
export function Loves({ g, go }: { g: Game; go?: (id: string) => void }) { const l = sweethearts(g); return l.length ? <div className="pal-list">{l.map((id) => <button key={id} className="row" disabled={!go || !g.party.includes(id)} onClick={() => { sfx('tap'); go?.(id); }}><Face id={id} size={40} /><span><b>{nameOf(id)}</b><small>{closeText(g, id)}</small></span><em>♥ {tieOf(g, id).love}</em></button>)}</div> : <p className="hint">恋仲の仲間はいません。</p>; }

/** 修羅場。仲間の一覧に、知らせとして出る */
export function LoveRow({ g }: { g: Game }) {
  const { busy } = useUI(); const now = rowNow(g); const [pair, setPair] = useState<[string, string] | null>(null); const [said, setSaid] = useState<Word | null>(null); if (!now && !pair) return null; const who = pair ?? now!;
  const open = () => act(async () => { sfx('page'); await talk(rowScene(g, who), '修羅場'); setSaid(null); setPair(who); });
  const choose = (w: Way, label: string) => act(async () => { const c = rowCheck(g, w); const x = settleRow(g, who, w, c ? await roll(c) : 'good'); if (x.ok && w !== 'flee') tally('row'); setSaid({ ...x, q: label }); ring(x); });
  return <>{now && !pair && <button className="row call" disabled={busy} onClick={() => void open()}><span><b>修羅場</b><small>{who.map(nameOf).join('と')}</small></span><em>戸を開ける</em></button>}
    {pair && <Sheet title="修羅場" onClose={() => setPair(null)}><div className="row-pair">{pair.map((id) => <span key={id}><Face id={id} size={64} /><b>{nameOf(id)}</b></span>)}</div>{said ? <><div className="chat pal"><Reply x={said} /></div><button className="btn main wide" onClick={() => { sfx('tap'); setPair(null); }}>戸を閉める</button></> : <div className="asks">{rowWays(pair).map(([w, n]) => { const c = rowCheck(g, w); return <button key={w} className="btn" disabled={busy} onClick={() => void choose(w, n)}>{n}{c && <small>成功の目 {c.rate}%</small>}</button>; })}</div>}</Sheet>}</>;
}

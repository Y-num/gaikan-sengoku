/** 酒場の遊び。店ごとに、見た目も操作も別のもの */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Game } from '../saga/types';
import * as P from '../saga/pub';
import { irand, pick } from '../saga/rng';
import { sfx, tone } from '../audio/sfx';
import { Icon } from './bits';

export interface PlayProps { g: Game; end: (score: number, extra?: { brew?: number; pot?: number; sin?: [number, number] }) => void }
/** 画面を閉じたら止まる時計 */
function useLater() { const ids = useRef<number[]>([]); useEffect(() => { const l = ids.current; return () => l.forEach((x) => window.clearTimeout(x)); }, []); return (fn: () => void, ms: number) => { ids.current.push(window.setTimeout(fn, ms)); }; }
const Say = ({ children }: { children: ReactNode }) => <p className="pub-say" aria-live="polite">{children}</p>;
const Dots = ({ n, of }: { n: number; of: number }) => <i className="pub-dots" aria-label={`${n}/${of}`}>{Array.from({ length: of }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</i>;

/* 砦：腕相撲 */
function Arm({ end }: PlayProps) {
  const [i, setI] = useState(0); const [bar, setBar] = useState(0); const [t, setT] = useState(() => P.armTurn(0)); const [line, setLine] = useState(P.RIVALS[0]!.say); const foe = P.RIVALS[i]!;
  const go = (me: P.Arm) => {
    const w = P.armWins(me, t.move); const n = bar + w; const did = { push: '押してきた', hold: 'こらえた', twist: 'ひねってきた' }[t.move]; sfx(w > 0 ? 'hit' : w < 0 ? 'slip' : 'tap');
    if (n >= 2) { if (i === 2) { sfx('victory'); end(3); return; } sfx('capture'); setI(i + 1); setBar(0); setT(P.armTurn(i + 1)); setLine(`${foe.name}の手が樽についた。次は、${P.RIVALS[i + 1]!.name}。${P.RIVALS[i + 1]!.say}`); return; } if (n <= -2) { end(i); return; }
    setBar(n); setT(P.armTurn(i)); setLine(`${foe.name}は${did}。${w > 0 ? '腕が、向こうへかたむく。' : w < 0 ? '腕が、こちらへかたむく。' : '腕は動かない。'}`);
  };
  return <div className="pub arm"><Dots n={i} of={3} /><b className="pub-foe">{foe.name}</b><div className="arm-view" style={{ '--a': `${bar * 26}deg` } as CSSProperties}><Grip /></div><Say>{line}</Say><p className="tell" key={`${i}${bar}${t.tell}${line}`}>{t.tell}</p><div className="pub-row">{P.ARMS.map(([id, name]) => <button key={id} className="btn" onClick={() => go(id)}>{name}</button>)}</div></div>;
}
const Grip = () => <svg viewBox="0 0 200 138" aria-hidden><g stroke="#2a1a12" strokeWidth="2.5" strokeLinejoin="round"><path d="M14 138 40 104 62 122 50 138Z" fill="#7d3030" /><path d="M186 138 160 104 138 122 150 138Z" fill="#35506e" /><path d="M36 108 82 52 104 70 60 124Z" fill="#d9a079" /><path d="M164 108 118 52 96 70 140 124Z" fill="#a8704c" /><path d="M78 24q14-12 30-6 18 2 20 18 2 18-10 30-14 10-28 4-16-6-18-22-2-14 6-24Z" fill="#d9a079" /><path d="M128 32q-14-4-26 2-10 6-8 16 2 12 12 18 10 2 16-6 10-12 6-30Z" fill="#a8704c" /><path d="M104 37q12-5 24-3M99 47q14-5 29-2M102 58q10-4 21-2M78 30q10 0 20 6" fill="none" /></g></svg>;
/* 船着き場：聞き耳 */
function Ear({ end }: PlayProps) {
  const [x] = useState(P.earGame); const [beat, setBeat] = useState(-1); const [at, setAt] = useState(1); const [q, setQ] = useState(0); const [ok, setOk] = useState(0); const later = useLater(); const over = beat >= x.beats.length;
  useEffect(() => { if (!over) later(() => setBeat((b) => b + 1), beat < 0 ? 900 : 2900); }, [beat]);
  if (over) { const a = x.asks[q]!; return <div className="pub ear"><Say>霧が晴れ、卓はもう空いている。……{a.q}?</Say><div className="pub-col">{a.list.map((s) => <button key={s} className="btn" onClick={() => { const n = ok + Number(s === a.ans); sfx('tap'); if (q === 2) end(n); else { setOk(n); setQ(q + 1); } }}>{s}</button>)}</div></div>; }
  const line = (d: number) => x.beats[beat]?.[d] ?? '……'; return <div className="pub ear"><div className="desks">{[0, 1, 2].map((d) => { const hush = beat >= 0 && line(d).startsWith('「'); return <button key={d} aria-pressed={at === d} className={`${at === d ? 'on' : ''} ${hush ? 'hush' : ''}`} onClick={() => { sfx('tap'); setAt(d); }} aria-label={`${d + 1}番目の卓`}><i /><small key={beat}>{beat < 0 ? '' : hush ? 'ひそひそ' : 'がやがや'}</small></button>; })}</div><p className="heard" key={`${beat}${at}`} aria-live="polite">{beat < 0 ? '' : line(at)}</p></div>;
}
/* 森：樹液を混ぜる */
function Sap({ end }: PlayProps) {
  const [goal] = useState(P.sapGoal); const [mix, setMix] = useState<number[]>([]); const [log, setLog] = useState<{ mix: number[]; ear: number; nose: number }[]>([]);
  const pour = () => { const r = P.sapTaste(goal, mix); const n = log.length + 1; sfx('heal'); setLog([...log, { mix, ...r }]); setMix([]); if (r.ear === 3) end(n <= 3 ? 3 : n <= 5 ? 2 : 1, { brew: goal[0] }); else if (n >= 7) end(0); };
  const cup = (l: number[]) => <span className="sap-cup">{[0, 1, 2].map((i) => <i key={i} style={{ background: l[i] === undefined ? undefined : P.SAPS[l[i]!]!.color }} />)}</span>;
  return <div className="pub sap"><ol className="sap-log">{log.map((l, i) => <li key={i}>{cup(l.mix)}<span>{l.ear ? `耳が${l.ear}回` : ''}{l.ear && l.nose ? '、' : ''}{l.nose ? `鼻が${l.nose}回` : ''}{l.ear || l.nose ? '動いた' : 'ぴくりともしない'}</span></li>)}</ol><div className="sap-now">{cup(mix)}<button className="btn main" disabled={mix.length < 3} onClick={pour}>飲ませる</button></div><div className="sap-jars">{P.SAPS.map((s, i) => <button key={s.id} onClick={() => { sfx('tap'); setMix(mix.length >= 3 ? [i] : [...mix, i]); }}><i style={{ background: s.color }} />{s.name}</button>)}</div></div>;
}
/* 港：猫の札 */
function Card({ end }: PlayProps) {
  const [deck] = useState(P.catDeck); const [n, setN] = useState(0); const later = useLater(); const open = deck.slice(0, n); const pot = open.reduce((a, c) => a + c.n * 9 + 6, 0); const bust = n > 0 && open.slice(0, -1).some((c) => c.cat === open[n - 1]!.cat);
  const draw = () => { const c = deck[n]!; const out = open.some((o) => o.cat === c.cat); setN(n + 1); sfx(out ? 'crit' : 'page'); if (out) later(() => end(0), 1300); };
  return <div className="pub cats"><div className="cat-hand">{open.map((c, i) => <span key={i} className={`cat c${c.cat} ${bust && c.cat === open[n - 1]!.cat ? 'twin' : ''}`}><Cat /><b>{P.CATS[c.cat]}</b></span>)}</div><p className="pot">{bust ? '同じ猫' : <>お金 <b>{pot}</b></>}</p><div className="pub-row"><button className="btn" disabled={bust} onClick={draw}>めくる</button><button className="btn main" disabled={!n || bust} onClick={() => end(n >= 5 ? 3 : n >= 3 ? 2 : 1, { pot })}>やめる</button></div></div>;
}
const Cat = () => <svg viewBox="0 0 40 40" aria-hidden><path d="M8 16 9 5l8 6h6l8-6 1 11c2 3 2 7 0 10-3 6-21 6-24 0-2-3-2-7 0-10Z" /><circle cx="15" cy="20" r="2" /><circle cx="25" cy="20" r="2" /></svg>;
/* 坑道：支柱抜き */
function Prop({ end }: PlayProps) {
  const [load, setLoad] = useState<(number | null)[]>(() => P.propGame().load); const [n, setN] = useState(0); const [down, setDown] = useState(false); const later = useLater(); const score = (k: number) => Math.min(3, Math.max(0, k - 1));
  const go = (i: number) => { const r = P.pull(load, i); setLoad(r.load); if (r.fall) { setDown(true); sfx('crit'); later(() => end(0), 1200); return; } sfx('hit'); setN(n + 1); if (P.bestPull(r.load) === 0) later(() => end(score(n + 1)), 700); };
  return <div className={`pub props ${down ? 'down' : ''}`}><div className="roof" /><div className="pillars">{load.map((w, i) => <button key={i} disabled={w === null || down} onClick={() => go(i)} className={w === null ? 'gone' : w >= P.PROP_MAX ? 'red' : w >= 5 ? 'hot' : ''} aria-label={w === null ? '抜いた所' : `重さ${w}の支柱`}>{w !== null && <><i style={{ width: `${10 + w * 3}px` }} /><b>{w}</b></>}</button>)}</div><div className="floor" /><div className="pub-row"><span className="pub-n">{n}本</span><button className="btn main" disabled={n < 2 || down} onClick={() => end(score(n))}>ここでやめる</button></div></div>;
}
/* 関所：手形改め */
function PassBook({ end }: PlayProps) {
  const [list] = useState(P.passGame); const [i, setI] = useState(0); const [ok, setOk] = useState(0); const [mark, setMark] = useState<number | null>(null); const later = useLater(); const x = list[i]!;
  const go = (k: number) => { if (mark !== null) return; const hit = k === x.bad; setMark(k); sfx(hit ? 'success' : 'slip'); later(() => { const n = ok + Number(hit); if (i === 3) { end(Math.max(0, n - 1)); return; } setOk(n); setI(i + 1); setMark(null); }, 1300); };
  return <div className="pub pass"><div className="paper" key={i}><header><small>通行手形</small><b>{x.name}</b></header><dl>{x.fields.map(([a, b], k) => <button key={a} onClick={() => go(k)} className={mark === null ? '' : k === x.bad ? 'bad' : k === mark ? 'miss' : ''}><dt>{a}</dt><dd>{b}</dd></button>)}</dl>{mark !== null && <i className="stamp">{mark === x.bad ? (x.bad < 0 ? '可' : '偽') : '…'}</i>}</div><p className="tell">{x.talk}</p><button className="btn" disabled={mark !== null} onClick={() => go(-1)}>通す</button></div>;
}
/* 大聖堂：告解 */
function Sin({ g, end }: PlayProps) { const [i] = useState(() => P.sinOf(g)); const s = P.SINS[i]!; return <div className="pub sin"><div className="grille"><p>{s.text}</p></div><div className="pub-col">{s.say.map(([a], k) => <button key={a} className="btn" onClick={() => { sfx('gong'); end(1, { sin: [i, k] }); }}>{a}</button>)}</div></div>; }
/* 城：眠る杯 */
function Cups({ end }: PlayProps) {
  const [n, setN] = useState(0); const [x, setX] = useState(() => P.cupGame(3)); const [cup, setCup] = useState<number | null>(null); const later = useLater();
  const go = (i: number) => { if (cup !== null) return; setCup(i); const ok = i === x.ans; sfx(ok ? 'heal' : 'slip'); later(() => { if (!ok) { end(n); return; } if (n === 2) { end(3); return; } setN(n + 1); setX(P.cupGame(n === 1 ? 4 : 3)); setCup(null); }, 1100); };
  return <div className="pub cups"><Dots n={n} of={3} /><Say>「本当のことが書いてある札は、{x.truth}枚だけ」</Say><div className={`cup-row n${x.says.length}`}>{x.says.map((s, i) => <button key={`${n}${i}`} onClick={() => go(i)} className={cup === i ? (i === x.ans ? 'ok' : 'ng') : ''}><svg viewBox="0 0 40 52" aria-hidden><path d="M6 4h28c0 16-4 22-11 24v14l8 5v2H9v-2l8-5V28C10 26 6 20 6 4Z" /></svg><small>{s}</small></button>)}</div></div>;
}
/* 北の里：凍った言葉 */
function Ice({ end }: PlayProps) {
  const [list] = useState(P.iceGame); const [i, setI] = useState(0); const [got, setGot] = useState<number[]>([]); const [miss, setMiss] = useState(0); const [bad, setBad] = useState<number | null>(null); const later = useLater(); const x = list[i]!; const full = got.length === x.word.length;
  const go = (k: number) => { if (got.includes(k) || full) return; if (x.mix[k] !== [...x.word][got.length]) { const m = miss + 1; setMiss(m); setBad(k); sfx('slip'); later(() => setBad(null), 350); if (m >= 7) later(() => end(0), 500); return; } const o = [...got, k]; setGot(o); tone(520 + o.length * 70, 0.25); if (o.length === x.word.length) later(() => { if (i === 2) end(miss <= 1 ? 3 : miss <= 3 ? 2 : 1); else { setI(i + 1); setGot([]); } }, 900); };
  return <div className="pub ice"><Say>「{x.hint}」</Say><p className="thaw">{[...x.word].map((_, k) => <span key={k}>{got[k] === undefined ? '' : x.mix[got[k]!]}</span>)}</p><div className="shards">{x.mix.map((c, k) => <button key={`${i}${k}`} disabled={got.includes(k)} className={bad === k ? 'bad' : ''} style={{ '--t': `${((k * 37) % 17) - 8}deg` } as CSSProperties} onClick={() => go(k)}>{c}</button>)}</div><i className="fire" style={{ '--f': 1 - miss / 7 } as CSSProperties} aria-label={`まちがい ${miss}回`} /></div>;
}
/* 鯨の浜：骨の歌 */
const NOTE = [196, 247, 294, 370, 440];
function Song({ end }: PlayProps) {
  const [r, setR] = useState(0); const [seq, setSeq] = useState<number[]>([]); const [lit, setLit] = useState<number | null>(null); const [at, setAt] = useState(-1); const later = useLater();
  useEffect(() => { const s = Array.from({ length: [3, 5, 7][r]! }, () => irand(0, 4)); setSeq(s); setAt(-1); const gap = [620, 520, 430][r]!; s.forEach((k, i) => { later(() => { tone(NOTE[k]!, 0.6); setLit(k); }, 700 + i * gap); later(() => setLit(null), 700 + i * gap + gap * 0.7); }); later(() => setAt(0), 700 + s.length * gap); }, [r]);
  const hit = (k: number) => { if (at < 0) return; tone(NOTE[k]!, 0.6); setLit(k); later(() => setLit(null), 180); if (seq[at] !== k) { setAt(-1); sfx('slip'); later(() => end(r), 700); return; } if (at + 1 < seq.length) { setAt(at + 1); return; } setAt(-1); if (r === 2) later(() => end(3), 600); else later(() => setR(r + 1), 700); };
  return <div className="pub song"><Dots n={r} of={3} /><div className={`ribs ${at >= 0 ? 'mine' : ''}`}>{NOTE.map((_, k) => <button key={k} className={lit === k ? 'lit' : ''} onPointerDown={() => hit(k)} aria-label={`${k + 1}番目の骨`} style={{ height: `${176 - k * 22}px` }} />)}</div><p className="pub-n">{at < 0 ? '……' : `${at}/${seq.length}`}</p></div>;
}
/* 砂の海：最後のひと口 */
function Sip({ end }: PlayProps) {
  const [x] = useState(P.sipGame); const [left, setLeft] = useState(x.left); const [turn, setTurn] = useState<'ask' | 'me' | 'he' | 'end'>('ask'); const [line, setLine] = useState(`「1度に飲めるのは、${x.most}口まで。……先に飲むかね、あとにするかね」`); const later = useLater();
  const he = (n: number) => { setTurn('he'); later(() => { const k = P.sipMove(n, x.most); const m = n - k; sfx('heal'); setLeft(m); setLine(`ラシードは、${k}口飲んだ。`); if (m <= 0) { setTurn('end'); later(() => end(2), 900); } else setTurn('me'); }, 950); };
  const me = (k: number) => { const m = left - k; sfx('heal'); setLeft(m); if (m <= 0) { setTurn('end'); setLine('水さしは、からになった。'); later(() => end(0), 900); return; } setLine('ラシードは、水さしをながめている。'); he(m); };
  return <div className="pub sip"><div className="jug" aria-label={`のこり${left}口`}><i style={{ height: `${(left / 19) * 100}%` }} /><b>{left}</b></div><Say>{line}</Say>{turn === 'ask' ? <div className="pub-row"><button className="btn" onClick={() => { setTurn('me'); setLine('「では、どうぞ」'); }}>先に飲む</button><button className="btn" onClick={() => { setLine('「では、わたしから」'); he(left); }}>あとにする</button></div> : <div className="pub-row">{Array.from({ length: x.most }, (_, i) => i + 1).map((k) => <button key={k} className="btn" disabled={turn !== 'me' || k > left} onClick={() => me(k)}>{k}口</button>)}</div>}</div>;
}
/* 王たちの谷：死者あて */
const Mum = ({ t }: { t: boolean[] }) => <svg viewBox="0 0 48 64" aria-hidden><path d="M12 20c0-8 5-13 12-13s12 5 12 13l3 20-5 20H14L9 40Z" fill="#b9a884" /><path d="M11 30h26M10 38h28M12 46h24M13 54h22" stroke="#7d6d4e" strokeWidth="1.6" /><path d="M10 17 13 4h22l3 13c-8-4-20-4-28 0Z" fill={t[0] ? '#e6b93c' : '#4f78c8'} /><circle cx="19" cy="20" r="1.7" fill="#2a2018" /><circle cx="29" cy="20" r="1.7" fill="#2a2018" /><path d={t[3] ? 'M19 25q5 5 10 0' : 'M19 27q5-4 10 0'} fill="none" stroke="#2a2018" strokeWidth="1.8" /><path d={t[2] ? 'M10 34 30 42M38 34 18 42' : 'M10 33 7 52M38 33 41 52'} stroke="#e0d2ae" strokeWidth="4" strokeLinecap="round" />{t[4] && <path d="M44 62V24q0-6-5-5" fill="none" stroke="#d09a3c" strokeWidth="2.6" />}{t[1] && <path d="M2 62v-8l1-4 2 2h3l2-2 1 4v8Z" fill="#33304a" />}</svg>;
function Dead({ end }: PlayProps) {
  const [x] = useState(P.deadGame); const [asked, setAsked] = useState<number[]>([]); const [on, setOn] = useState<number | null>(null); const [open, setOpen] = useState(false); const later = useLater(); const who = x.list[x.ans]!; const say = (k: number) => (who.traits[k] ? P.TRAITS[k]![1] : P.TRAITS[k]![2]);
  const go = () => { setOpen(true); const ok = on === x.ans; sfx(ok ? 'capture' : 'slip'); later(() => end(ok ? Math.max(1, 6 - Math.max(3, asked.length)) : 0), 1100); };
  return <div className="pub tombs"><div className="coffins">{x.list.map((m, i) => <button key={i} className={`${on === i ? 'on' : ''} ${open && i === x.ans ? 'up' : ''}`} disabled={open} onClick={() => { sfx('tap'); setOn(i); }} aria-label={m.traits.map((v, k) => P.TRAITS[k]![v ? 1 : 2]).join('、')}><Mum t={m.traits} /></button>)}</div><Say>{asked.length ? `「${asked.map(say).join('。')}」` : '「何をお聞きになりますか」'}</Say><div className="pub-row ask5">{P.TRAITS.map(([a], k) => <button key={a} className="btn" disabled={asked.includes(k) || open} onClick={() => { sfx('page'); setAsked([...asked, k]); }}>{a}</button>)}</div><button className="btn main" disabled={on === null || open} onClick={go}>このふたをあける</button></div>;
}
/* 珊瑚の港：ほら吹きさいころ */
const Die = ({ n, hide }: { n: number; hide?: boolean }) => <i className={`die ${hide ? 'hide' : ''}`} aria-label={hide ? '伏せたさいころ' : `${n}`}>{hide ? '' : Array.from({ length: 9 }, (_, i) => <i key={i} className={{ 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[n]!.includes(i) ? 'on' : ''} />)}</i>;
function Bluff({ end }: PlayProps) {
  const deal = () => ({ me: P.dice(), ann: P.dice() }); const [h, setH] = useState(deal); const [bid, setBid] = useState<P.Bid | null>(null); const [mine, setMine] = useState<P.Bid>({ n: 2, face: 1 }); const [turn, setTurn] = useState<'me' | 'ann' | 'show'>('me'); const [line, setLine] = useState('「お先にどうぞ」'); const [w, setW] = useState([0, 0]); const later = useLater(); const name = (b: P.Bid) => `${b.face}の目が${b.n}つ`; const last = useRef(false);
  const show = (b: P.Bid, by: 'me' | 'ann') => { const c = P.countOf(h.me, h.ann, b.face); const real = c >= b.n; const win = (by === 'me') === real; sfx(win ? 'capture' : 'slip'); setTurn('show'); last.current = win; setW([w[0]! + Number(win), w[1]! + Number(!win)]); setLine(`${b.face}の目は、${c}つ。${win ? '「……やるじゃないか」' : '「いただき」'}`); };
  const next = () => { if (w[0]! + w[1]! >= 3 || w[1]! >= 2) { end(w[0]! >= 3 ? 3 : w[0]! === 2 ? 2 : 0); return; } const d = deal(); setH(d); setBid(null); setMine({ n: 2, face: 1 }); if (last.current) { setTurn('ann'); setLine('アンヌが、椀の中をのぞいた。'); ann(d.ann, null); } else { setTurn('me'); setLine('「お先にどうぞ」'); } };
  const ann = (hand: number[], b: P.Bid | null) => later(() => { const a = P.annBid(hand, b); if (!a) { if (b) show(b, 'me'); return; } sfx('page'); setBid(a); setTurn('me'); setLine(`「${name(a)}」`); setMine(a.face < 6 ? { n: a.n, face: a.face + 1 } : { n: Math.min(8, a.n + 1), face: 1 }); }, 1100);
  const say = () => { setBid(mine); setTurn('ann'); setLine(`あなたは言った。「${name(mine)}」`); ann(h.ann, mine); }; const ok = P.over(mine, bid) && mine.n <= 8; const step = (k: 'n' | 'face', d: number) => { const v = mine[k] + d; if (v < 1 || v > (k === 'n' ? 8 : 6)) return; sfx('tap'); setMine({ ...mine, [k]: v }); };
  return <div className="pub bluff"><div className="pub-score"><span>あなた<b>{w[0]}</b></span><span>アンヌ<b>{w[1]}</b></span></div><div className="dice">{h.ann.map((n, i) => <Die key={i} n={n} hide={turn !== 'show'} />)}</div><Say>{line}</Say><div className="dice me">{h.me.map((n, i) => <Die key={i} n={n} />)}</div>{turn === 'show' ? <button className="btn main" onClick={next}>椀をふせる</button> : <><div className="bid"><span><button onClick={() => step('face', -1)} aria-label="目を下げる">−</button><Die n={mine.face} /><button onClick={() => step('face', 1)} aria-label="目を上げる">＋</button></span><span><button onClick={() => step('n', -1)} aria-label="数を減らす">−</button><b>{mine.n}つ</b><button onClick={() => step('n', 1)} aria-label="数を増やす">＋</button></span></div><div className="pub-row"><button className="btn main" disabled={turn !== 'me' || !ok} onClick={say}>言う</button><button className="btn" disabled={turn !== 'me' || !bid} onClick={() => show(bid!, 'ann')}>「うそだ」</button></div></>}</div>;
}
/* 火の里：熱い席 */
const STEAM: string[][] = [['石は、まだぬるい。', 'ガドが鼻歌をうたっている。'], ['背中に、汗がつたう。', 'ガドの鼻歌が、止まった。'], ['椅子が、低くうなりだした。', 'ひげの先が、ちりちりする。'], ['石の目が、赤く光った。', '足もとの水たまりが、消えた。']];
function Heat({ end }: PlayProps) {
  const [m] = useState(() => ({ top: 7000 + irand(0, 6500), gad: 0.58 + irand(0, 26) / 100, say: STEAM.map((l) => pick(l)) })); const [ms, setMs] = useState(0); const done = useRef(false); const from = useRef(0);
  useEffect(() => { from.current = performance.now(); const id = window.setInterval(() => { const t = performance.now() - from.current; setMs(t); if (t >= m.top && !done.current) { done.current = true; sfx('crit'); end(0); } }, 60); return () => window.clearInterval(id); }, []);
  const k = ms / m.top; const i = k < 0.38 ? 0 : k < 0.66 ? 1 : k < 0.86 ? 2 : 3; const up = k > m.gad; const stand = () => { if (done.current) return; done.current = true; const v = (performance.now() - from.current) / m.top; sfx('success'); end(v >= 0.88 ? 3 : v > m.gad ? 2 : v >= 0.45 ? 1 : 0); };
  return <div className="pub steam" style={{ '--k': Math.min(1, k) } as CSSProperties}><div className="stones"><span className={up ? 'gone' : ''}><i />ガド</span><span><i />あなた</span></div><p className="tell" key={i}>{m.say[i]}</p>{up && <Say>「……おれは、ここまでだ」</Say>}<button className="btn main big" onClick={stand}>立つ</button></div>;
}
/* 雲の上：問答 */
function Zen({ g, end }: PlayProps) {
  const [list] = useState(() => P.zenGame(g)); const [i, setI] = useState(0); const [ok, setOk] = useState(0); const [s, setS] = useState(''); const [line, setLine] = useState<string | null>(null); const later = useLater(); const [q, re, ans] = list[i]!;
  const go = (text: string) => { if (line !== null) return; const hit = !!text && re.test(text); sfx(hit ? 'success' : 'slip'); setLine(hit ? '雲が、1枚めくれた。' : `「……${ans}」`); later(() => { const n = ok + Number(hit); setS(''); setLine(null); if (i === 2) end(n); else { setOk(n); setI(i + 1); } }, 1500); };
  return <div className="pub zen"><Dots n={i} of={3} /><p className="koan" key={i}>{q}</p>{line ? <Say>{line}</Say> : <form className="free" onSubmit={(e) => { e.preventDefault(); if (s.trim()) go(s.trim()); }}><input value={s} onChange={(e) => setS(e.target.value)} maxLength={30} aria-label="答え" enterKeyHint="done" /><button type="submit" disabled={!s.trim()} aria-label="答える"><Icon n="send" /></button></form>}<button className="btn" disabled={line !== null} onClick={() => go('')}>黙っている</button></div>;
}
/* 夕暮れの街：影の入れかえ */
function Shade({ end }: PlayProps) {
  const [r, setR] = useState(0); const [spot, setSpot] = useState([0, 1, 2, 3]); const [me, setMe] = useState(1); const [step, setStep] = useState<'look' | 'move' | 'pick' | 'open'>('look'); const [pickd, setPickd] = useState<number | null>(null); const later = useLater(); const ms = [560, 400, 290][r]!;
  useEffect(() => { const mine = irand(0, 3); setMe(mine); setStep('look'); setPickd(null); let cur = [0, 1, 2, 3]; setSpot(cur); const n = [5, 7, 9][r]!; later(() => setStep('move'), 1300); for (let i = 0; i < n; i++) later(() => { const a = irand(0, 3); const b = (a + irand(1, 3)) % 4; cur = cur.map((x, k) => (k === a ? cur[b]! : k === b ? cur[a]! : x)); setSpot(cur); sfx('page'); }, 1500 + i * ms); later(() => setStep('pick'), 1600 + n * ms); }, [r]);
  const go = (i: number) => { if (step !== 'pick') return; setPickd(i); setStep('open'); const ok = i === me; sfx(ok ? 'capture' : 'slip'); later(() => { if (!ok) end(r); else if (r === 2) end(3); else setR(r + 1); }, 1100); };
  return <div className="pub shade"><Dots n={r} of={3} /><div className={`shades ${step}`} style={{ '--ms': `${ms * 0.9}ms` } as CSSProperties}>{[0, 1, 2, 3].map((i) => <button key={i} style={{ left: `${spot[i]! * 25}%` }} className={`${(step === 'look' || step === 'open') && i === me ? 'me' : ''} ${pickd === i ? 'on' : ''}`} disabled={step !== 'pick'} onClick={() => go(i)} aria-label={`${spot[i]! + 1}番目の影`}><svg viewBox="0 0 40 60" aria-hidden><path d="M20 4a8 8 0 0 1 5 14c7 3 9 10 9 20l-5 2-2 18H13l-2-18-5-2C6 28 8 21 15 18a8 8 0 0 1 5-14Z" /></svg></button>)}</div></div>;
}
export const PLAY: Record<P.PubId, (p: PlayProps) => ReactNode> = { arm: Arm, ear: Ear, sap: Sap, card: Card, prop: Prop, pass: PassBook, sin: Sin, cups: Cups, frost: Ice, song: Song, sip: Sip, dead: Dead, bluff: Bluff, heat: Heat, zen: Zen, shade: Shade };

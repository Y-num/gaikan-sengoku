/** 目押しのリール。12の目が上から下へ流れ、止めた所の目が結果になる */
import { useEffect, useRef, useState } from 'react';
import type { Eye } from '../saga/types';
import { EYES } from '../saga/reel';
import { KINDS } from '../saga/kinds';
import { nameOf } from '../saga/people';
import { closeReel, ui, type ReelAsk } from '../play/store';
import { sfx } from '../audio/sfx';
import { Face, Mark } from './bits';

const FIELD: Record<number, { mark: string; name: string; cls: string }> = { 3: { mark: '◎', name: '大成功', cls: 'great' }, 2: { mark: '○', name: '成功', cls: 'good' }, 1: { mark: '×', name: '失敗', cls: 'miss' }, 0: { mark: '爆', name: '大失敗', cls: 'bomb' } };
const face = (e: Eye, battle: boolean) => (battle ? { mark: `${e}`, name: `LV${e}`, cls: `lv${e}` } : FIELD[e]!);
const RATE = { slow: 4.4, normal: 7, fast: 11 } as const; 
// 12の目を2周ぶん巻いた大きな筒。曲がりがゆるく、前後3つ先まで読める
const FACES = EYES * 2; const STEP = 360 / FACES; const VIEW = 1500;
const sizeOf = (battle: boolean) => { const short = window.innerHeight <= 700; const h = short ? 40 : 46; const rows = battle ? 5 : 7; const r = h / 2 / Math.tan(Math.PI / FACES); const half = (rows / 2) * STEP * (Math.PI / 180); const back = r * (1 - Math.cos(half)); return { h, r, tall: Math.round(2 * r * Math.sin(half) * (VIEW / (VIEW + back))) }; };

export function Reel({ ask }: { ask: ReelAsk }) {
  const battle = ask.mode === 'battle'; const [{ h: H, r: DEPTH, tall }] = useState(() => sizeOf(battle)); const drum = useRef<HTMLDivElement>(null); const strip = useRef<HTMLDivElement>(null); const [out, setOut] = useState<Eye | null>(null); const [note, setNote] = useState('');
  const st = useRef({ a: Math.random() * EYES, mode: 'spin' as 'spin' | 'glide' | 'done', from: 0, to: 0, t: 0, len: 0, link: false, slip: false, last: -1 });
  useEffect(() => {
    let raf = 0; let prev = performance.now(); let end = 0; const s = st.current; const rate = RATE[ui.opt.reel];
    const paint = () => { if (drum.current) drum.current.style.transform = `translateZ(${-DEPTH}px) rotateX(${(-s.a * STEP).toFixed(2)}deg)`; const i = ((Math.round(s.a) % EYES) + EYES) % EYES; if (i !== s.last) { s.last = i; strip.current?.querySelectorAll('i').forEach((x, k) => x.classList.toggle('on', k === i)); if (s.mode === 'spin') sfx('reel'); } };
    const done = () => { s.mode = 'done'; const eye = ask.eyes[((Math.round(s.a) % EYES) + EYES) % EYES]!; setOut(eye); if (battle) sfx('reelStop'); end = window.setTimeout(() => closeReel(eye, s.link), ui.opt.quick ? (battle ? 260 : 520) : battle ? 420 : 900); };
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
      if (s.mode === 'spin') s.a += dt * rate;
      else if (s.mode === 'glide') { s.t += dt; const k = Math.min(1, Math.max(0, s.t) / s.len); s.a = s.from + (s.to - s.from) * (1 - (1 - k) ** 2); if (k >= 1) { if (s.slip) { s.slip = false; s.from = s.to; s.to += 1; s.t = -0.24; s.len = 0.24; setNote('すべった'); window.setTimeout(() => sfx('slip'), 240); } else done(); } }
      paint(); if (s.mode !== 'done') raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop); return () => { cancelAnimationFrame(raf); window.clearTimeout(end); };
  }, [ask, battle, DEPTH]);
  const stop = (link: boolean) => { const s = st.current; if (s.mode !== 'spin') return; s.mode = 'glide'; s.link = link; s.from = s.a; s.to = Math.round(s.a); s.t = 0; s.len = 0.09; s.slip = !battle && Math.random() < 0.5; if (!battle) sfx('reelStop'); };
  const key = useRef(stop); key.current = stop;
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.repeat) return; if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); key.current(false); } else if (e.key === 'ArrowRight' && ask.next) { e.preventDefault(); key.current(true); } }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, [ask]);
  const res = out === null ? null : face(out, battle);
  return (
    <div className={`reel ${battle ? 'battle' : ''} ${res ? `end ${res.cls}` : ''}`} role="dialog" aria-label={`${ask.title}のリール`}>
      <div className="reel-head"><Face id={ask.who} size={46} /><div><small>{nameOf(ask.who)}　{KINDS[ask.kind].name}</small><h2>{ask.title}</h2></div><Mark k={ask.kind} size={30} />{battle ? (ask.held > 0 && <b className="held">{ask.held}つないだ</b>) : <b className="rate"><small>成功の目</small>{ask.rate}<small>%</small></b>}</div>
      <div className="window" style={{ height: tall, perspective: VIEW }}><div className="drum" ref={drum}>{[...ask.eyes, ...ask.eyes].map((e, i) => { const f = face(e, battle); return <div key={i} className={`eye ${f.cls}`} style={{ height: H, marginTop: -H / 2, transform: `rotateX(${i * STEP}deg) translateZ(${DEPTH}px)` }}>{battle && <small>LV</small>}<b>{f.mark}</b>{!battle && <small>{f.name}</small>}</div>; })}</div>{!battle && !res && <span className="slip" style={{ height: H, marginTop: -H * 1.5 }}><small>すべると<br />ここ</small></span>}<span className="line" style={{ height: H + 2 }} /></div>
      <div className="strip" ref={strip} aria-hidden>{ask.eyes.map((e, i) => <i key={i} className={face(e, battle).cls} />)}</div>
      {res ? <p className={`verdict ${res.cls}`} role="status">{note && !battle ? <small>{note}……</small> : null}{res.name}{battle && st.current.link ? '、つなぐ' : ''}</p>
        : <div className="reel-act">{ask.next && <button className="btn link" onPointerDown={(e) => { e.preventDefault(); stop(true); }} onClick={() => stop(true)}><b>止めて、つなぐ</b><small>次は{ask.next}　<em className={ask.danger >= 45 ? 'hot' : ''}>割り込まれる恐れ {ask.danger}%</em></small></button>}
          <button className="btn main" autoFocus onPointerDown={(e) => { e.preventDefault(); stop(false); }} onClick={() => stop(false)}><b>{battle ? '止めて、放つ' : '止める'}</b>{battle ? <small>{ask.held ? `${ask.held + 1}連携で放つ` : '数字が大きいほど強い'}</small> : <small>止めたあと、半分の確率で1目すべる</small>}</button></div>}
    </div>
  );
}

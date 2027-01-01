/** 研究の専用画面。魔法陣に結晶を置いて、溶け合わせて、連鎖させる */
import { useEffect, useRef, useState } from 'react';
import type { Elem } from '../saga/types';
import { ELEM, KINDS } from '../saga/kinds';
import * as R from '../saga/rite';
import { mate, madeLv, rise, schoolHard, schoolLv, study, studyHard, type Study } from '../saga/lab';
import { LEVELS, keyOf, nameOfRecipe } from '../saga/weave';
import { schoolSeat, seatOf, spellSeat } from '../saga/tower';
import { skillOf } from '../saga/grow';
import { refresh } from '../saga/game';
import { PERSON } from '../saga/people';
import { RiteView } from '../three/riteView';
import { stage } from '../three/stage';
import { honors, jot, tally } from '../play/fame';
import { peak } from '../saga/meta';
import { bump, keep, set, toast, useUI } from '../play/store';
import { sfx } from '../audio/sfx';
import { Face, Icon, Mark, useInset } from './bits';

const TOOLS: [R.Tool, string, string][] = [['swap', '入れかえ', 'fast'], ['lift', '昇華', 'up'], ['wipe', '浄化', 'send']];
const nameOf = (s: R.Stone) => (s.el === 'wild' ? '虹' : s.el === 'mud' ? '濁り' : ELEM[s.el].name);
export const Glow = ({ n }: { n: number }) => <i className="glow-row" aria-label={`冴え${n}`}>{Array.from({ length: R.FINE_MAX }, (_, i) => <i key={i} className={i < n ? 'on' : ''}>✦</i>)}</i>;

export function Rite({ onHelp }: { onHelp: () => void }) {
  const st = useUI(); const g = st.game!; const ask = st.rite!; const el: Elem = ask.el; const rec = ask.r; const who = useRef(mate(g, el, rec ? spellSeat(madeLv(g, keyOf(rec))) : schoolSeat(schoolLv(g, el)))).current; const was = useRef(rec ? madeLv(g, keyOf(rec)) : schoolLv(g, el)).current; const title = rec ? nameOfRecipe(rec) : `${ELEM[el].name}の盤の魔法`;
  const rite = useRef<R.Rite | null>(null); rite.current ??= R.startRite({ el, mix: rec?.mix ?? 'none', form: rec?.form ?? 'ward', hard: R.clampHard(rec ? studyHard(g, rec) : schoolHard(g, el)), skill: skillOf(who, el), seat: seatOf(who) }); const r = rite.current;
  const root = useRef<HTMLDivElement>(null); const tags = useRef<HTMLDivElement>(null); const top = useRef<HTMLDivElement>(null); const foot = useRef<HTMLDivElement>(null); const view = useRef<RiteView | null>(null); const live = useRef(true); const lock = useRef(false);
  const [, tick] = useState(0); const draw = () => tick((n) => n + 1); const [sel, setSel] = useState(0); const [tool, setTool] = useState<R.Tool | null>(null); const [from, setFrom] = useState(-1); const [shown, setShown] = useState(0); const [hot, setHot] = useState(0); const [busy, setBusy] = useState(true); const [res, setRes] = useState<(Study & { fine: number; best: number; score: number }) | null>(null); const [quit, setQuit] = useState(false);

  /* 先読みの印を出す */
  const guide = (i = sel, t = tool, a = from) => { const v = view.current; if (!v || r.over || r.draft) { v?.show([]); return; } v.show(t ? r.cells.map(() => null) : r.cells.map((c, k) => (c ? null : R.foresee(r, i, k))), t && a >= 0 ? [a] : []); };
  const end = async () => {
    const v = view.current; const grade = R.riteGrade(r); const fine = R.fineOf(r); if (r.over === 'boom') await v?.burst(); else if (r.over === 'done') await v?.bloom(fine); else await v?.fade(); if (!live.current) return;
    const x = rec ? study(g, rec, grade, fine) : rise(g, el, grade); if (x.up) { refresh(g); toast(x.up); } if (x.ok) tally('study'); if (x.boom) tally('boom'); jot((m) => { peak(m, 'links', r.best); if (x.ok && rec) peak(m, 'bright', fine); }); sfx(x.ok ? 'victory' : 'slip'); keep(); setRes({ ...x, fine, best: r.best, score: r.score }); honors();
  };
  const run = async (ev: R.RiteEv[]) => {
    if (!ev.length || lock.current) return; lock.current = true; setBusy(true); let now = shown; await view.current?.play(ev, (e) => { if (e.t === 'fuse' || e.t === 'clean') { now += e.gain; setShown(now); if (e.t === 'fuse') setHot(e.chain); } }); if (!live.current) return; lock.current = false; setShown(r.score); setHot(0); setTool(null); setFrom(-1); view.current?.sync(r); if (r.hand.length <= sel) setSel(0);
    if (r.draft) sfx('spark'); if (r.over) { lock.current = true; draw(); await end(); return; } setBusy(false); guide(sel, null, -1); draw();
  };
  const pick = useRef<(k: number) => void>(() => {}); pick.current = (k) => {
    if (lock.current || r.over || r.draft || quit) return; const s = r.cells[k];
    if (tool === 'swap') { if (from < 0 || !R.NEAR[from]!.includes(k)) { if (!s) return; sfx('tap'); setFrom(k); guide(sel, tool, k); return; } void run(R.useTool(r, 'swap', from, k)); return; }
    if (tool) { const ev = R.useTool(r, tool, k); if (ev.length) void run(ev); else sfx('cancel'); return; }
    if (s) { sfx('cancel'); return; } void run(R.place(r, sel, k));
  };
  useEffect(() => { live.current = true; const v = new RiteView(tags.current!, el); view.current = v; v.onPick = (k) => pick.current(k); v.sync(r); stage.show(root.current!, v); const t = window.setTimeout(() => { setBusy(false); guide(); }, 500); return () => { live.current = false; window.clearTimeout(t); view.current = null; stage.hide(v); }; }, []); // eslint-disable-line
  useInset(top, foot, (a, b) => view.current?.inset(a + 4, b + 4));
  const choose = (id: string) => { sfx('confirm'); const ev = R.choose(r, id); setShown(r.score); view.current?.sync(r); if (ev.length) void run(ev); else if (r.over) { lock.current = true; setBusy(true); draw(); void end(); } else { if (r.hand.length <= sel) setSel(0); guide(); draw(); } };
  const close = () => { sfx('page'); set({ rite: null }); bump(); };
  const leave = () => { if (r.fused || r.left < 1) { setQuit(true); sfx('tap'); } else close(); };
  const giveUp = () => { setQuit(false); if (lock.current) return; lock.current = true; r.over = 'short'; setBusy(true); void end(); };
  const done = () => { if (lock.current) return; R.finish(r); if (!r.over) return; lock.current = true; setBusy(true); draw(); void end(); };

  const ratio = shown / r.goal; const full = R.FINE[R.FINE_MAX - 1]!; const fine = R.FINE.filter((n) => ratio >= n).length; const free = r.cells.filter((c) => !c).length; const past = ratio >= 1; const s = r.hand[sel]; const shownEl = s && s.el !== 'mud' && s.el !== 'wild' ? s.el : null;
  return <div className="screen rite" ref={root} style={{ '--c': ELEM[el].color } as React.CSSProperties}><div className="rite-tags" ref={tags} />
    <div className="rite-top" ref={top}>
      <header><Face id={who.id} size={38} /><span><small>{PERSON[who.id]!.name}の研究</small><b>{title}</b></span><button className="ico" onClick={onHelp} aria-label="あそびかた"><Icon n="help" /></button><button className="btn" disabled={busy || !!res} onClick={leave}>やめる</button></header>
      <div className={`rite-goal ${past ? 'past' : ''}`}><b className={hot ? 'hit' : ''} key={hot ? shown : 'still'}>{shown}</b><small>{past ? `冴え ${fine}` : `あと ${Math.max(0, r.goal - shown)}`}</small><div className="rite-bar"><i style={{ width: `${Math.min(100, past ? 46 + ((ratio - 1) / (full - 1)) * 54 : ratio * 46)}%` }} /><em style={{ left: '46%' }} className={past ? 'on' : ''}>◆</em>{R.FINE.map((n, i) => <em key={n} style={{ left: `${46 + ((n - 1) / (full - 1)) * 54}%` }} className={fine > i ? 'on' : ''}>✦</em>)}</div></div>
    </div>
    <div className={`rite-foot ${res ? 'gone' : ''}`} ref={foot}>
      <ul className="rite-flow" aria-label="生まれる順">{R.FLOW.map((e) => <li key={e} style={{ '--c': ELEM[e].color } as React.CSSProperties} className={e === shownEl ? 'on' : shownEl && e === R.nextOf(shownEl) ? 'next' : ''}><Mark k={e} size={26} /></li>)}</ul>
      <div className="rite-stat"><span>のこり<b className={r.left <= 3 ? 'low' : ''}>{r.left}</b>手</span><span className="mudrow" aria-label={`濁り ${r.mud}/${r.mudMax}`}>濁り{Array.from({ length: r.mudMax }, (_, i) => <i key={i} className={i < r.mud ? 'on' : ''} />)}</span><span className={free <= 4 ? 'alarm' : ''}>空き<b>{free}</b></span></div>
      <div className="rite-hand">{r.hand.map((x, i) => <button key={x.id} className={`${i === sel && !tool ? 'on' : ''} ${x.el}`} style={{ '--c': x.el === 'mud' || x.el === 'wild' ? '#c8b0ff' : ELEM[x.el].color } as React.CSSProperties} disabled={busy} aria-pressed={i === sel && !tool} aria-label={`${nameOf(x)}の結晶 ${x.lv}段`} onClick={() => { sfx('tap'); setTool(null); setFrom(-1); setSel(i); guide(i, null, -1); }}>{x.el === 'wild' || x.el === 'mud' ? <b className="wild">虹</b> : <Mark k={x.el} size={38} />}{x.lv > 1 && <em>{x.lv}</em>}</button>)}</div>
      <div className="rite-tools">{TOOLS.map(([id, name]) => <button key={id} className={`btn ${tool === id ? 'on' : ''}`} aria-pressed={tool === id} disabled={busy || r.tools[id] <= 0} onClick={() => { sfx('tap'); const t = tool === id ? null : id; setTool(t); setFrom(-1); guide(sel, t, -1); }}>{name}<small>{r.tools[id]}</small></button>)}<button className="btn main" disabled={busy || !past} onClick={done}>仕上げる</button></div>
    </div>
    {r.perks.length > 0 && <ul className="rite-perks" style={{ top: (top.current?.offsetHeight ?? 110) + 2 }}>{[...new Set(r.perks)].map((p) => <li key={p}>{R.PERK[p]!.name}{r.perks.filter((q) => q === p).length > 1 ? `×${r.perks.filter((q) => q === p).length}` : ''}</li>)}</ul>}
    {r.draft && !busy && <div className="rite-pick"><h2>ひらめき</h2>{r.draft.map((id) => <button key={id} onClick={() => choose(id)}><b>{R.PERK[id]!.name}</b><small>{R.PERK[id]!.text}</small></button>)}</div>}
    {quit && <div className="rite-pick"><h2>研究をやめる？</h2><p>魔素は半分だけもどり、手がかりが残る</p><button onClick={giveUp}><b>やめる</b></button><button onClick={() => { sfx('tap'); setQuit(false); }}><b>続ける</b></button></div>}
    {res && <div className={`rite-end ${res.ok ? 'ok' : 'ng'}`} role="dialog" aria-label="研究の結果"><small>{res.ok ? (rec ? (was >= LEVELS ? '磨き直し' : was ? '深まった魔法' : '新しい魔法') : '究めた術') : res.boom ? '大爆発' : '未完成'}</small><h2>{title}</h2>{res.ok && rec && <Glow n={res.fine} />}<p>{res.text}</p><dl><div><dt>点</dt><dd>{res.score}</dd></div><div><dt>最大の連鎖</dt><dd>{res.best}</dd></div><div><dt>{KINDS[el].name}</dt><dd>{PERSON[who.id]!.name}</dd></div></dl><button className="btn main" onClick={close}><b>塔にもどる</b></button></div>}
  </div>;
}

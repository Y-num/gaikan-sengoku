/** 研究所。属性・形・混ぜる力を選んで魔法をつくり、盤の魔法を究める */
import { useState, type ReactNode } from 'react';
import type { Elem, Game } from '../saga/types';
import { ARTS } from '../saga/arts';
import { ELEM, KINDS } from '../saga/kinds';
import { LABS, SCHOOL_MAX, SPELL_MAX, buyMote, canUse, costOf, forget, lack, madeLv, motePrice, rise, scholar, schoolCheck, schoolCost, schoolLv, schoolText, skillNow, study, studyCheck, teach, type Cost, type Study } from '../saga/lab';
import { FORM, FORMS, LEVELS, MIXES, RECIPE, RECIPES, artId, keyOf, nameOfRecipe, readIdea, type Recipe } from '../saga/weave';
import { SCHOOLS } from '../saga/spells';
import { PERSON, nameOf } from '../saga/people';
import { refresh } from '../saga/game';
import { roll } from '../play/field';
import { honors, tally } from '../play/fame';
import { act, bump, keep, toast } from '../play/store';
import { sfx } from '../audio/sfx';
import { Face, Icon, Mark } from './bits';

const PARTS = ['魔法をつくる', '魔導書', '盤の魔法'] as const;
const Pips = ({ n, of }: { n: number; of: number }) => <i className="close-by pips" aria-label={`${n}/${of}段`}>{Array.from({ length: of }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</i>;
const Price = ({ g, c, el }: { g: Game; c: Cost; el: Elem }) => <ul className="lab-cost"><li className={skillNow(g, el) < c.need ? 'no' : ''}><Mark k={el} size={18} />{KINDS[el].name} {c.need}</li>{SCHOOLS.filter((e) => c.motes[e]).map((e) => <li key={e} className={g.lab.motes[e] < c.motes[e]! ? 'no' : ''}><i className="mote" style={{ background: ELEM[e].color }} />{ELEM[e].name}の魔素 {c.motes[e]}</li>)}<li className={g.gold < c.gold ? 'no' : ''}>お金 {c.gold}</li></ul>;
/** next があれば、段を上げたときの威力も並べる */
const Spell = ({ k, lv, next }: { k: string; lv: number; next?: boolean }) => { const a = ARTS[artId(k, Math.max(1, lv))]!; const b = next && lv ? ARTS[artId(k, lv + 1)] : undefined; const pow = (n: number) => Math.round(n * 100); return <><p>{a.desc}</p><small>{a.aid && a.aid !== 'heal' && a.also !== 'heal' ? '' : `威力 ${pow(a.power)}${b ? `→${pow(b.power)}` : ''}${a.hits > 1 ? `×${a.hits}回` : ''}　`}{a.lp > 1 ? `LPを削る力 ${a.lp}　` : ''}使うHP {a.cost}</small></>; };

export function Lab({ g, busy }: { g: Game; busy: boolean }) {
  const lab = LABS[g.at]!; const [part, setPart] = useState(0); const [r, setR] = useState<Recipe>(() => ({ el: [...SCHOOLS].sort((a, b) => skillNow(g, b) - skillNow(g, a))[0]!, form: 'bolt', mix: 'none' })); const [s, setS] = useState(''); const [word, setWord] = useState<{ q: string; text: string; bad?: boolean; /** 結果を出す場所 */ at?: string } | null>(null); const fruit = (at: string) => word?.at === at && <p key={word.text + g.lab.motes[r.el]} className={`fruit ${word.bad ? 'bad' : ''}`} aria-live="polite">{word.text}</p>; const pickR = (x: Partial<Recipe>) => { sfx('tap'); setWord(null); setR((q) => ({ ...q, ...x })); };
  const show = (at: string, q: string, x: Study) => { if (x.up) { refresh(g); toast(x.up); } if (x.boom) tally('boom'); sfx(x.ok ? 'victory' : x.boom ? 'crit' : 'slip'); setWord({ q, text: x.text, bad: !x.ok, at }); keep(); bump(); honors(); };
  const make = () => act(async () => { if (lack(g, r.el, costOf(g, r))) return; setWord(null); const c = studyCheck(g, r); const x = study(g, r, await roll(c)); if (x.ok) tally('study'); show('bench', c.title, x); });
  const deepen = (el: Elem) => act(async () => { if (schoolLv(g, el) >= SCHOOL_MAX || lack(g, el, schoolCost(g, el))) return; setWord(null); const c = schoolCheck(g, el); const x = rise(g, el, await roll(c)); if (x.ok) tally('study'); show(el, c.title, x); });
  const write = () => { const q = s.trim(); if (!q || busy) return; setS(''); const x = readIdea(q); setPart(0); if (!x) { sfx('page'); setWord({ q, text: `${lab.host}は首をかしげた。「火、雷、水、風、土。その話でないと、わたしの専門じゃないな」` }); return; } sfx('scheme'); const el = x.el ?? (x.mix && x.mix !== 'none' && !x.form ? x.mix : r.el); const form = x.form ?? 'bolt'; const next: Recipe = { el, form, mix: x.mix ?? 'none' }; setR(next); setWord({ q, text: `${lab.host}「${nameOfRecipe(next)}、というところかな」` }); };
  const buy = (el: Elem) => { if (buyMote(g, el)) { sfx('capture'); keep(); bump(); } else { sfx('cancel'); toast(g.gold < motePrice(g, el) ? 'お金が足りません' : 'これ以上は持てません'); } };
  return <>
    <div className="town-card inn-card"><header><Mark k={lab.el} size={40} /><span><b>{lab.name}</b><small>{lab.host}</small></span><em>{ELEM[lab.el].name}が得意</em></header><p>「{lab.hi}」</p></div>
    <div className="motes">{SCHOOLS.map((el) => <button key={el} onClick={() => buy(el)} style={{ '--c': ELEM[el].color } as React.CSSProperties} aria-label={`${ELEM[el].name}の魔素を買う`}><small>{ELEM[el].name}の魔素</small><b>{g.lab.motes[el]}</b><em>＋1　{motePrice(g, el)}</em></button>)}</div>
    <form className="free" onSubmit={(e) => { e.preventDefault(); write(); }}><input value={s} onChange={(e) => setS(e.target.value)} placeholder="つくりたい魔法を自由に書く" maxLength={60} aria-label="つくりたい魔法" enterKeyHint="send" /><button type="submit" disabled={!s.trim() || busy} aria-label="伝える"><Icon n="send" /></button></form>
    {word && !word.at && <div className="chat inn-word" key={word.q + word.text}><div className="reply" aria-live="polite"><p className="you">{word.q}</p><p>{word.text}</p></div></div>}
    <div className="seg lab-seg">{PARTS.map((x, i) => <button key={x} className={part === i ? 'on' : ''} onClick={() => { sfx('tap'); setPart(i); }}>{x}</button>)}</div>
    {part === 0 && <Bench g={g} r={r} busy={busy} pick={pickR} make={() => void make()} res={fruit('bench')} />}
    {part === 1 && <Tome g={g} open={(x) => { sfx('tap'); setWord(null); setR(x); setPart(0); }} />}
    {part === 2 && SCHOOLS.map((el) => { const lv = schoolLv(g, el); const top = lv >= SCHOOL_MAX; const c = schoolCost(g, el); const no = top ? null : lack(g, el, c); return <div key={el} className="school-card"><header><Mark k={el} size={30} /><b>{ELEM[el].name}</b><Pips n={lv} of={SCHOOL_MAX} /></header><ol>{Array.from({ length: SCHOOL_MAX }, (_, i) => <li key={i} className={i < lv ? 'on' : i === lv ? 'next' : ''}>{schoolText(el, i + 1)}</li>)}</ol>{fruit(el)}{!top && <><Price g={g} c={c} el={el} /><button className="btn main" disabled={busy || !!no} onClick={() => void deepen(el)}>研究する<small>{no ?? `${nameOf(scholar(g, el).id)}　成功の目 ${schoolCheck(g, el).rate}%`}</small></button></>}</div>; })}</>;
}
/** 作業台。3つを選ぶと、できあがる魔法がその場でわかる */
function Bench({ g, r, busy, pick, make, res }: { g: Game; r: Recipe; busy: boolean; pick: (x: Partial<Recipe>) => void; make: () => void; res: ReactNode }) {
  const key = keyOf(r); const lv = madeLv(g, key); const top = lv >= LEVELS; const c = costOf(g, r); const no = top ? null : lack(g, r.el, c); const who = scholar(g, r.el);
  return <div className="bench">
    <h3>属性</h3><div className="schools">{SCHOOLS.map((el) => <button key={el} className={r.el === el ? 'on' : ''} aria-pressed={r.el === el} style={{ '--c': ELEM[el].color } as React.CSSProperties} onClick={() => pick({ el })}><Mark k={el} size={22} /><b>{ELEM[el].name}</b></button>)}</div>
    <h3>形</h3><div className="shapes">{FORMS.map((f) => <button key={f.id} className={r.form === f.id ? 'on' : ''} aria-pressed={r.form === f.id} onClick={() => pick({ form: f.id })}>{f.name}</button>)}</div>
    <h3>混ぜる力</h3><div className="shapes six">{MIXES.map((m) => <button key={m} className={r.mix === m ? 'on' : ''} aria-pressed={r.mix === m} onClick={() => pick({ mix: m })}>{m === 'none' ? 'なし' : <><i className="mote" style={{ background: ELEM[m].color }} />{ELEM[m].name}</>}</button>)}</div>
    <div className="brew" style={{ '--c': ELEM[r.el].color } as React.CSSProperties}><header><b>{nameOfRecipe(r)}</b><Pips n={lv} of={LEVELS} /></header><Spell k={key} lv={lv} next={!top} />{res}
      {top ? <p className="done">極めた魔法</p> : <><Price g={g} c={c} el={r.el} /><button className="btn main" disabled={busy || !!no} onClick={make}>{lv ? `${lv + 1}段へ研究する` : '研究する'}<small>{no ?? `${nameOf(who.id)}　成功の目 ${studyCheck(g, r).rate}%`}</small></button></>}
      {lv > 0 && <Learners g={g} k={key} />}</div></div>;
}
/** その魔法を、だれが覚えているか。押すと覚える・忘れる */
function Learners({ g, k }: { g: Game; k: string }) {
  const r = RECIPE[k]!; const list = Object.values(g.members).filter((m) => canUse(m, k) || m.spells.includes(k)).sort((a, b) => Number(g.party.includes(b.id)) - Number(g.party.includes(a.id))); const flip = (id: string) => { const m = g.members[id]!; if (m.spells.includes(k)) { forget(m, k); sfx('cancel'); } else if (teach(g, m, k)) sfx('confirm'); else { sfx('cancel'); toast(`覚えられる魔法は1人${SPELL_MAX}つまでです`); return; } keep(); bump(); };
  return <div className="learners">{list.length ? list.map((m) => { const on = m.spells.includes(k); return <button key={m.id} className={on ? 'on' : ''} aria-pressed={on} onClick={() => flip(m.id)}><Face id={m.id} size={32} /><span><b>{PERSON[m.id]!.name}</b><small>{on ? '覚えている' : '覚える'}　{m.spells.length}/{SPELL_MAX}</small></span></button>; }) : <small>唱えるには{KINDS[r.el].name} {FORM[r.form].need}がいる</small>}</div>;
}
/** つくった魔法の一覧 */
function Tome({ g, open }: { g: Game; open: (r: Recipe) => void }) {
  const list = RECIPES.filter((r) => madeLv(g, keyOf(r)));
  return <><h3>つくった魔法　<small>{list.length}/{RECIPES.length}</small></h3>{!list.length && <p className="hint">まだありません。</p>}{list.map((r) => { const k = keyOf(r); const lv = madeLv(g, k); return <div key={k} className="brew tome" style={{ '--c': ELEM[r.el].color } as React.CSSProperties}><header><Mark k={r.el} size={26} /><b>{nameOfRecipe(r)}</b><Pips n={lv} of={LEVELS} /></header><Spell k={k} lv={lv} /><Learners g={g} k={k} />{lv < LEVELS && <button className="btn" onClick={() => open(r)}>段を上げる</button>}</div>; })}</>;
}

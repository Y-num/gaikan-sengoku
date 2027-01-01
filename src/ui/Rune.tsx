/** 鍛冶場での付与。つくった魔法を品に宿し、強め、はがし、移す */
import { useState } from 'react';
import type { Elem, Game, Rune, Weapon } from '../saga/types';
import { ARTS } from '../saga/arts';
import { ELEM, KINDS } from '../saga/kinds';
import { ITEMS } from '../saga/goods';
import { weaponName } from '../saga/gear';
import { madeLv, scholar, skillNow } from '../saga/lab';
import { RUNE_CAST, RUNE_MAX, WHEN, boost, boostCheck, boostCost, choices, homes, imbue, imbueCost, move, moveCost, peel, placeOf, runeArt, runeLack, runeName, runeRate, runesOf, slotsOf, type RuneCost } from '../saga/rune';
import { RECIPE, artId, nameOfRecipe } from '../saga/weave';
import { SCHOOLS } from '../saga/spells';
import { nameOf } from '../saga/people';
import { roll } from '../play/field';
import { honors, tally } from '../play/fame';
import { act, bump, keep, toast } from '../play/store';
import { sfx } from '../audio/sfx';
import { Mark } from './bits';

const tone = (k: string) => ({ '--c': ELEM[RECIPE[k]!.el].color } as React.CSSProperties);
const Pips = ({ n }: { n: number }) => <i className="close-by pips" aria-label={`${n}/${RUNE_MAX}段`}>{Array.from({ length: RUNE_MAX }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</i>;
const Price = ({ g, c, el }: { g: Game; c: RuneCost; el: Elem }) => <ul className="lab-cost"><li className={skillNow(g, el) < c.need ? 'no' : ''}><Mark k={el} size={18} />{KINDS[el].name} {c.need}</li>{SCHOOLS.filter((e) => c.motes[e]).map((e) => <li key={e} className={g.lab.motes[e] < c.motes[e]! ? 'no' : ''}><i className="mote" style={{ background: ELEM[e].color }} />{ELEM[e].name}の魔素 {c.motes[e]}</li>)}<li className={g.bag[c.mat] < c.n ? 'no' : ''}>{ITEMS[c.mat].name} {c.n}</li><li className={g.gold < c.gold ? 'no' : ''}>お金 {c.gold}</li></ul>;
/** いつ、どれだけの見込みで、何が起きるか */
const Works = ({ w, r, next }: { w: Weapon; r: Rune; next?: boolean }) => { const p = placeOf(w); return <p>{WHEN[p]} <b className="odds">{runeRate(p, r.lv)}%{next && `→${runeRate(p, r.lv + 1)}%`}</b>　{ARTS[artId(r.k, runeArt(r))]!.desc}</p>; };

export function Runes({ g, w, busy, want }: { g: Game; w: Weapon; busy: boolean; /** 頼まれた魔法 */ want: string | null }) {
  const [sel, setSel] = useState<string | null>(want); const [wide, setWide] = useState(!!want); const [sure, setSure] = useState<string | null>(null); const [going, setGoing] = useState<string | null>(null); const [word, setWord] = useState<{ k: string; text: string; bad: boolean } | null>(null);
  const list = runesOf(w); /* 拾い物は、移すか、はがすだけ */ const free = w.shop ? slotsOf(w) - list.length : 0; const can = choices(g, w); const pick = sel && can.includes(sel) ? sel : null; const done = (snd: 'capture' | 'panel' | 'victory') => { sfx(snd); keep(); bump(); honors(); };
  const put = () => { if (!pick || !imbue(g, w, pick)) { sfx('cancel'); return; } tally('imbue'); setWord({ k: pick, text: `「${nameOfRecipe(RECIPE[pick]!)}」が宿った。`, bad: false }); setSel(null); setWide(false); done('victory'); };
  const raise = (r: Rune) => act(async () => { if (r.lv >= RUNE_MAX || runeLack(g, RECIPE[r.k]!.el, boostCost(g, w, r))) return; setWord(null); const x = boost(g, w, r, await roll(boostCheck(g, r))); if (x.ok) tally('temper'); setWord({ k: r.k, text: x.text, bad: !x.ok }); sfx(x.ok ? 'victory' : x.boom ? 'crit' : 'slip'); keep(); bump(); honors(); });
  const off = (r: Rune) => { if (r.lv > 1 && madeLv(g, r.k) && sure !== r.k) { sfx('tap'); setSure(r.k); return; } setSure(null); const n = runeName(r); const { fresh } = peel(g, w, r); if (fresh) tally('copied'); setWord(null); done('panel'); toast(fresh ? `「${n}」を魔導書に写した` : `「${n}」をはがし、魔素にもどした`); };
  const send = (r: Rune, to: Weapon) => { if (!move(g, w, r, to)) { sfx('cancel'); toast('お金が足りません'); return; } setGoing(null); setWord(null); done('panel'); toast(`「${runeName(r)}」を${weaponName(to)}へ移した`); };
  return <div className="runes"><h4>宿した魔法　<small>{list.length}/{slotsOf(w)}</small></h4>
    {list.map((r) => { const el = RECIPE[r.k]!.el; const c = boostCost(g, w, r); const top = r.lv >= RUNE_MAX; const no = top ? null : runeLack(g, el, c); const to = going === r.k ? homes(g, w, r) : []; return <div key={r.k} className="brew rune" style={tone(r.k)}><header><Mark k={el} size={24} /><b>{runeName(r)}</b><Pips n={r.lv} /></header><Works w={w} r={r} next={!top && w.shop} />{placeOf(w) === 0 && <small>{r.lv >= RUNE_CAST ? '自分の手でも放てる' : `${RUNE_CAST}段で、自分の手でも放てる`}</small>}
      {word?.k === r.k && <p className={`fruit ${word.bad ? 'bad' : ''}`} aria-live="polite">{word.text}</p>}
      {!w.shop ? null : top ? <p className="done">極めた付与</p> : <><Price g={g} c={c} el={el} /><button className="btn main" disabled={busy || !!no} onClick={() => void raise(r)}>{r.lv + 1}段へ強める<small>{no ?? `${nameOf(scholar(g, el).id)}　成功の目 ${boostCheck(g, r).rate}%`}</small></button></>}
      <div className="row3"><button className="btn" aria-expanded={going === r.k} onClick={() => { sfx('tap'); setGoing(going === r.k ? null : r.k); }}>移す<small>{moveCost(g, r)}</small></button><button className="btn" onClick={() => off(r)}>{madeLv(g, r.k) ? sure === r.k ? <>本当にはがす<small>{r.lv}段が消える</small></> : <>はがす<small>魔素にもどる</small></> : <>写す<small>魔導書に残る</small></>}</button></div>
      {going === r.k && <div className="homes">{to.length ? to.map((x) => <button key={x.id} className="btn" onClick={() => send(r, x)}>{weaponName(x)}</button>) : <small>空きのある品がない</small>}</div>}</div>; })}
    {free > 0 && !wide && <button className="btn" onClick={() => { sfx('tap'); setWide(true); }}>魔法を付ける</button>}
    {free > 0 && wide && <><div className="spells">{can.length ? can.map((k) => <button key={k} className={pick === k ? 'on' : ''} aria-pressed={pick === k} style={tone(k)} onClick={() => { sfx('tap'); setSel(k); }}><Mark k={RECIPE[k]!.el} size={17} /><b>{nameOfRecipe(RECIPE[k]!)}</b></button>) : <small>付けられる魔法が、魔導書にない</small>}</div>
      {pick && (() => { const el = RECIPE[pick]!.el; const c = imbueCost(g, w, pick); const no = runeLack(g, el, c); return <div className="brew rune" style={tone(pick)}><header><Mark k={el} size={24} /><b>{nameOfRecipe(RECIPE[pick]!)}</b></header><Works w={w} r={{ k: pick, lv: 1 }} /><Price g={g} c={c} el={el} /><button className="btn main" disabled={busy || !!no} onClick={put}>付ける{no && <small>{no}</small>}</button></div>; })()}</>}
  </div>;
}
/** 品の下に出す、宿した魔法の名札 */
export const RuneTags = ({ w }: { w: Weapon }) => (w.runes?.length ? <span className="rune-tags">{w.runes.map((r) => <i key={r.k} style={tone(r.k)}>{runeName(r)}<b>{r.lv}</b></i>)}</span> : null);

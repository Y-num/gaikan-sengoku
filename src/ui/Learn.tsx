/** スキルが身につく場面。スキルブックを誰に渡すかを選ぶ紙と、冒険のあとの一覧 */
import { useState } from 'react';
import type { Game, Kind } from '../saga/types';
import { KNOW_MAX, bestPupil, knows, readBook } from '../saga/learn';
import { sheetOf } from '../saga/grow';
import { GROUP, KINDS } from '../saga/kinds';
import { nameOf } from '../saga/people';
import { bump, keep, set, toast, useUI } from '../play/store';
import { tally } from '../play/fame';
import { sfx } from '../audio/sfx';
import { Bar, Face, Mark, Sheet } from './bits';

/** いまと、身につけたあとのスキルの高さ */
const after = (g: Game, id: string, k: Kind) => { const m = g.members[id]!; return [sheetOf(m).skills[k] ?? 0, sheetOf({ ...m, know: { ...m.know, [k]: Math.min(KNOW_MAX, knows(m, k) + 1) } }).skills[k] ?? 0] as const; };
export function Lesson() {
  const g = useUI().game!; const k = useUI().lesson!; const best = bestPupil(g, k).id; const list = g.trip ? g.party : [...g.party, ...Object.keys(g.members).filter((id) => !g.party.includes(id))]; const close = () => { sfx('cancel'); set({ lesson: null }); };
  const take = (id: string) => { if (!readBook(g, k, id)) { sfx('cancel'); toast('もうきわめています'); return; } sfx('panel'); tally('skills'); keep(); set({ lesson: null }); toast(`${nameOf(id)}は「${KINDS[k].name}」を身につけた`); };
  return <Sheet title={<><small>スキルブック</small>{KINDS[k].name}</>} onClose={close}><div className="lesson-top"><Mark k={k} size={44} /><p>{KINDS[k].desc}<small>身につけたスキルは、パネルを替えても残ります。</small></p></div><h3>だれが身につけますか</h3>
    {list.map((id) => { const [a, b] = after(g, id, k); const full = knows(g.members[id]!, k) >= KNOW_MAX; return <button key={id} className="row" disabled={full} onClick={() => take(id)}><Face id={id} size={38} /><span><b>{nameOf(id)}</b><small>{full ? 'もうきわめている' : id === best ? 'おすすめ' : a ? 'スキルがある' : 'まだスキルがない'}</small></span><em>{full ? a : b > a ? `${a} → ${b}` : `${a}（いまは変わらない）`}</em></button>; })}
    <button className="btn" onClick={close}>あとで決める</button></Sheet>;
}
/** 手もとのスキルブック。押すと、誰に渡すかを選ぶ */
export function Books({ g }: { g: Game }) {
  const list = [...new Set(g.books)]; if (!list.length) return null;
  return <><h3>スキルブック</h3>{list.map((k) => { const n = g.books.filter((x) => x === k).length; return <button key={k} className="row" onClick={() => { sfx('page'); set({ lesson: k }); }}><Mark k={k} size={30} /><span><b>{KINDS[k].name}{n > 1 && `×${n}`}</b><small>{KINDS[k].desc}</small></span><em>身につける</em></button>; })}</>;
}
/** 冒険を果たしたあと、たまった熟練度がスキルになる */
export function Mastery() {
  const g = useUI().game!; const { got, near } = g.reward!.mastery!; const [all, setAll] = useState(false); const show = all ? near : near.slice(0, 6); const done = () => { sfx('confirm'); delete g.reward!.mastery; keep(); bump(); };
  return <div className="screen growth"><header className="growth-head plain"><div><small>この冒険の行いから</small><h1>{got.length ? 'スキルが身についた' : '熟練度がたまった'}</h1><p>{got.length ? 'パネルを替えても、ずっと残ります' : '一定までたまると、冒険を果たしたときに身につきます'}</p></div></header>
    <div className="growth-body">{got.length > 0 && <ul className="gained">{got.map((x) => <li key={x.who + x.k} style={{ '--c': GROUP[KINDS[x.k].group].color } as React.CSSProperties}><Face id={x.who} size={42} /><span className="what"><small>{nameOf(x.who)}</small><b>{KINDS[x.k].name}<i>{'●'.repeat(x.lv)}</i></b><small>{KINDS[x.k].desc}</small></span><Mark k={x.k} size={36} /></li>)}</ul>}
      {near.length > 0 && <><h3>たまっている熟練度</h3><ul className="near">{show.map((x) => <li key={x.who + x.k}><Mark k={x.k} size={22} /><span>{nameOf(x.who)}の{KINDS[x.k].name}</span><Bar v={x.have} max={x.need} /><small>あと{Math.max(1, x.need - x.have)}</small></li>)}</ul>{near.length > show.length && <button className="link" onClick={() => setAll(true)}>ほかも見る</button>}</>}</div>
    <footer className="solo"><button className="btn main" onClick={done}><b>成長のパネルを選ぶ</b></button></footer></div>;
}

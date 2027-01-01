/** キャラメイク。姿・育ち・得意を選ぶと、その場で駒が組み上がる */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Arms, Kind, Look, Made } from '../saga/types';
import { ALL_KINDS, ARMS, GROUP, KINDS, STAT, STATS, type Group } from '../saga/kinds';
import { enlist, restyle, townPlace } from '../saga/game';
import { DYES, HAIRS, MADE_MAX, MASKS, NATURES, ORIGINS, PAINTS, SKILLS, TINTS, WEARS, madeCost, originOf, personOf, randomMade, randomName } from '../saga/make';
import { MADE, PERSON } from '../saga/people';
import { stage } from '../three/stage';
import { Diorama } from '../three/diorama';
import { bump, keep, talk, toast, useUI } from '../play/store';
import { sfx } from '../audio/sfx';
import { Mark } from './bits';

const TABS = ['姿', '育ち', '得意'] as const;
const Chips = ({ list, on, pick }: { list: [string, string][]; on: string; pick: (k: string) => void }) => <div className="chips">{list.map(([k, n]) => <button key={k} className={on === k ? 'on' : ''} aria-pressed={on === k} onClick={() => { sfx('tap'); pick(k); }}>{n}</button>)}</div>;
const Dots = ({ name, list, on, pick }: { name: string; list: string[]; on: number; pick: (i: number) => void }) => <div className="dots"><span>{name}</span>{list.map((c, i) => <button key={c} className={on === i ? 'on' : ''} style={{ background: c }} aria-label={`${name}${i + 1}`} aria-pressed={on === i} onClick={() => { sfx('tap'); pick(i); }} />)}</div>;

/** id があれば、その仲間の見た目だけを変える */
export function Maker({ id, onClose }: { id?: string; onClose: () => void }) {
  const g = useUI().game!; const edit = id ? MADE[id] ?? null : null; const [m, setM] = useState<Made>(() => (edit ? structuredClone(edit) : randomMade())); const [tab, setTab] = useState(0); const box = useRef<HTMLDivElement>(null); const view = useRef<Diorama | null>(null); const place = townPlace(g).id;
  useEffect(() => { const v = new Diorama({ up: 0.24, spread: 1.05 }); v.inset(0.16, 0.05); view.current = v; stage.show(box.current!, v); return () => { view.current = null; stage.hide(v); }; }, []);
  const fig = `look:${JSON.stringify(m.look)}`; useEffect(() => { view.current?.show(place, [{ id: fig, x: 0, z: 0, turn: 0.3, size: 1 }], { solo: true }); }, [fig, place]);
  const dress = (p: Partial<Look>) => setM({ ...m, look: { ...m.look, ...p } }); const p = useMemo(() => personOf(m), [m]); const cost = madeCost(g); const full = !edit && g.made.length >= MADE_MAX;
  const born = (o: string) => { const x = originOf(o); setM({ ...m, origin: o, skills: [...x.skills], look: { ...m.look, arms: x.arms } }); };
  const flip = (k: Kind) => { sfx('tap'); if (m.skills.includes(k)) setM({ ...m, skills: m.skills.filter((x) => x !== k) }); else if (m.skills.length >= SKILLS) toast(`得意は${SKILLS}つまでです。先に1つ外してください`); else setM({ ...m, skills: [...m.skills, k] }); };
  const done = () => {
    if (edit) { restyle(g, edit.id, m.look); sfx('confirm'); keep(); bump(); toast(`${m.name}の見た目を変えた`); onClose(); return; }
    const why = enlist(g, m); if (why) { sfx('cancel'); toast(why); return; } const made = g.made[g.made.length - 1]!; sfx('victory'); keep(); bump(); onClose(); void talk([[made.id, PERSON[made.id]!.say.join]], g.party.includes(made.id) ? '仲間が加わった' : '仲間が街で待っている');
  };
  return (
    <div className="screen maker">
      <div className="view maker-view" ref={box}><header className="hud"><button className="btn ghost" onClick={() => { sfx('cancel'); onClose(); }}>もどる</button><div><h2>{edit ? '見た目を変える' : '仲間をつくる'}</h2></div>{!edit && <button className="btn" onClick={() => { sfx('reelStop'); const r = randomMade(); setM({ ...r, name: m.name === r.name ? randomName(m.name) : r.name }); }}>おまかせ</button>}</header></div>
      <div className="maker-name">{edit ? <b>{m.name}</b> : <><label>名前<input value={m.name} maxLength={8} onChange={(e) => setM({ ...m, name: e.target.value })} /></label><label>二つ名<input value={m.epithet} maxLength={12} placeholder={originOf(m.origin).name} onChange={(e) => setM({ ...m, epithet: e.target.value })} /></label></>}</div>
      {!edit && <nav className="tabs">{TABS.map((n, i) => <button key={n} className={tab === i ? 'on' : ''} onClick={() => { sfx('tap'); setTab(i); }}>{n}</button>)}</nav>}
      <div className="maker-body" key={tab}>
        {(edit || tab === 0) && <><h3>兜と襟巻き</h3><Chips list={MASKS} on={m.look.mask} pick={(mask) => dress({ mask })} /><h3>髪とかぶり物</h3><Chips list={HAIRS} on={m.look.hair} pick={(hair) => dress({ hair })} /><h3>衣</h3><Chips list={WEARS} on={m.look.wear} pick={(wear) => dress({ wear })} /><h3>色</h3><Dots name="衣" list={TINTS} on={m.look.c1} pick={(c1) => dress({ c1 })} /><Dots name="髪" list={DYES} on={m.look.c2} pick={(c2) => dress({ c2 })} /><Dots name="面" list={PAINTS} on={m.look.c3} pick={(c3) => dress({ c3 })} /></>}
        {!edit && tab === 1 && <><h3>育ち</h3><div className="origins">{ORIGINS.map((o) => <button key={o.id} className={m.origin === o.id ? 'on' : ''} aria-pressed={m.origin === o.id} onClick={() => { sfx('tap'); born(o.id); }}><b>{o.name}</b><small>{o.desc}</small><em>HP{o.hp}　LP{o.lp}</em></button>)}</div><h3>気質</h3><Chips list={NATURES.map((n) => [n.id, `${n.name}　${STAT[n.stat].name}+2`])} on={m.nature} pick={(nature) => setM({ ...m, nature })} /><dl className="six">{STATS.map((k) => <div key={k}><dt>{STAT[k].name}</dt><dd>{p.base[k]}</dd><small>のび{'EDCBA'[p.apt[k] - 1]}</small></div>)}</dl></>}
        {!edit && tab === 2 && <><h3>得物</h3><Chips list={ARMS.map((k) => [k, KINDS[k].name])} on={m.look.arms} pick={(k) => dress({ arms: k as Arms })} /><h3>得意なスキル（{m.skills.length}/{SKILLS}）</h3><p className="hint">選んだスキルのパネルが、はじめから盤にはまります。</p>{(Object.keys(GROUP) as Group[]).map((x) => <div key={x} className="skill-pick">{ALL_KINDS.filter((k) => KINDS[k].group === x).map((k) => <button key={k} className={m.skills.includes(k) ? 'on' : ''} aria-pressed={m.skills.includes(k)} onClick={() => flip(k)}><Mark k={k} size={24} />{KINDS[k].name}</button>)}</div>)}</>}
      </div>
      <footer><button className="btn main" disabled={full || (!edit && !m.name.trim())} onClick={done}><b>{edit ? 'この見た目にする' : 'この仲間を迎える'}</b>{!edit && <small>{full ? `つくれるのは${MADE_MAX}人までです` : cost ? `支度金 ${cost}（お金 ${g.gold}）` : '1人目は無料'}</small>}</button></footer>
    </div>
  );
}

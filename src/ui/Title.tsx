import { useEffect, useRef, useState } from 'react';
import { HEROES } from '../saga/tales';
import { PERSON } from '../saga/people';
import { winners } from '../saga/game';
import { heroOf } from '../saga/game';
import { stage } from '../three/stage';
import { Diorama } from '../three/diorama';
import { open, set, start, ui, useUI } from '../play/store';
import { sfx } from '../audio/sfx';
import { Hall } from './Hall';
import { Face, Sheet } from './bits';

export function Title({ onSettings, onHelp }: { onSettings: () => void; onHelp: () => void }) {
  const { saved } = useUI(); const box = useRef<HTMLDivElement>(null); const [flat, setFlat] = useState(false); const [hall, setHall] = useState(false); const { meta } = useUI();
  useEffect(() => { const v = new Diorama({ cards: true, up: 0.4, spread: 2.1 }); v.inset(0.33, 0.27); v.show('fort', [{ id: 'noa', x: 0, z: 0.95, turn: 0.12, size: 0.94 }, { id: 'tsubame', x: -1.25, z: 0.35, turn: 0.42 }, { id: 'melchi', x: 1.25, z: 0.35, turn: -0.34 }], { site: true }); stage.show(box.current!, v); setFlat(stage.broken); return () => stage.hide(v); }, []);
  const h = saved ? heroOf(saved) : null; const t = saved ? h!.tales[saved.chapter] ?? null : null; const over = !!saved?.ended && !saved.after; const what = !saved ? '' : over ? h!.title : t ? `第${saved.chapter + 1}話「${t.title}」` : '旅のつづき';
  return (
    <div className="screen title"><div className="view" ref={box} />
      <header className="logo"><h1>灰狼の王冠</h1><p lang="en">CROWN OF THE GREY WOLF</p></header>
      <div className="title-menu">
        {flat && <p className="note bad">この端末では3Dの絵を表示できません。ブラウザの設定でWebGL（ハードウェアの描画）を有効にしてください。</p>}
        {saved && <button className={`btn ${over ? '' : 'main'}`} onClick={() => { sfx('confirm'); open(saved); }}><b>{over ? '結びから続ける' : 'つづきから'}</b><small>{PERSON[saved.hero]!.name}　{saved.run ? `迷宮に潜っている　第${saved.trip?.tale.floor ?? saved.dive?.floor ?? 1}層` : what}{!saved.run && saved.deep > 0 ? `　迷宮${saved.deep}層` : ''}</small></button>}
        <button className={`btn ${saved && !over ? '' : 'main'}`} onClick={() => { sfx('confirm'); set({ screen: 'pick' }); }}><b>はじめから</b></button>
        <div className="row">{meta.total > 0 && <button className="btn ghost" onClick={() => { sfx('page'); setHall(true); }}>記録</button>}<button className="btn ghost" onClick={onHelp}>あそびかた</button><button className="btn ghost" onClick={onSettings}>設定</button></div>
      </div>
      {hall && <Sheet title="記録" onClose={() => setHall(false)}><Hall /></Sheet>}
    </div>
  );
}

export function Pick() {
  const [i, setI] = useState(0); const [ask, setAsk] = useState(false); const h = HEROES[i]!; const p = PERSON[h.id]!; const box = useRef<HTMLDivElement>(null); const view = useRef<Diorama | null>(null); const won = winners();
  useEffect(() => { const v = new Diorama({ up: 0.3, spread: 1.75 }); v.inset(0.14, 0.5); view.current = v; stage.show(box.current!, v); return () => { view.current = null; stage.hide(v); }; }, []);
  useEffect(() => { const rest = h.party.slice(1, 3); view.current?.show(h.start, [{ id: h.id, x: 0, z: 0.7, turn: 0.1, size: 1 }, ...rest.map((id, k) => ({ id, x: k ? 1.2 : -1.2, z: -0.1, turn: k ? -0.35 : 0.35, size: 0.78 }))]); }, [h]);
  const go = () => { sfx('gong'); start(h.id); };
  return (
    <div className="screen pick"><div className="view" ref={box} />
      <header className="pick-head"><button className="btn ghost" onClick={() => { sfx('cancel'); set({ screen: 'title' }); }}>もどる</button><h2>だれの物語を進めますか</h2></header>
      <div className="pick-card">
        <div className="pick-tabs">{HEROES.map((x, k) => <button key={x.id} className={k === i ? 'on' : ''} onClick={() => { sfx('tap'); setI(k); }}><Face id={x.id} size={48} /><b>{PERSON[x.id]!.name}</b>{won.includes(x.id) && <small>読了</small>}</button>)}</div>
        <small className="level">{h.level}</small><h1>{h.title}</h1><p className="pick-name">{p.epithet} {p.name}　全5話</p><p>{h.intro}</p>
        <button className="btn main" onClick={() => { if (ui.saved && (!ui.saved.ended || ui.saved.after || ui.saved.deep > 0 || ui.saved.made.length > 0)) { sfx('tap'); setAsk(true); } else go(); }}><b>この物語をはじめる</b></button>
      </div>
      {ask && <Sheet title="いまの記録があります" onClose={() => setAsk(false)}><p>{PERSON[ui.saved!.hero]!.name}の物語（第{Math.min(5, ui.saved!.chapter + 1)}話まで{ui.saved!.deep > 0 ? `、迷宮${ui.saved!.deep}層` : ''}{ui.saved!.made.length > 0 ? `、つくった仲間${ui.saved!.made.length}人` : ''}）は消えて、新しい物語が始まります。名声、実績、石碑、レリック、図鑑は残ります。</p><div className="row"><button className="btn" onClick={() => setAsk(false)}>やめておく</button><button className="btn danger" onClick={go}>消してはじめる</button></div></Sheet>}
    </div>
  );
}

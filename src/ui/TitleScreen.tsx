import { useEffect, useRef, useState } from 'react';
import { continueSave, setUI, startNew, useUI } from '../store/game';
import { WORLD } from '../data/world';
import { stage } from '../three/stage';
import { TitleView } from '../three/titleView';
import { sfx } from '../audio/sfx';

export function TitleScreen({ onSettings }: { onSettings: () => void }) {
  const ui = useUI(); const [sure, setSure] = useState(false); const host = useRef<HTMLDivElement>(null);
  useEffect(() => { const v = new TitleView(); stage.show(host.current!, v); return () => stage.hide(v); }, []);
  return (
    <div className="title">
      <div className="title-art" ref={host} />
      <h1>{WORLD.title}<small>{WORLD.subtitle}</small></h1>
      <nav className="title-menu">
        <p className="lead">思いついた作戦を、何でも実行できる。<br />30日で8つの島を味方にしろ。</p>
        {ui.hasSave && <button className="btn primary" onClick={() => { sfx('confirm'); continueSave(); }}>続きから</button>}
        <button className={`btn ${ui.hasSave ? '' : 'primary'}`} onClick={() => { sfx('confirm'); if (ui.hasSave && !sure) setSure(true); else startNew(); }}>{sure ? '今の記録を消して始める' : 'はじめから'}</button>
        <div className="grid2"><button className="btn ghost" onClick={() => { sfx('tap'); setUI({ help: true }); }}>あそびかた</button><button className="btn ghost" onClick={onSettings}>設定・セーブ</button></div>
      </nav>
    </div>
  );
}

import { useEffect, useState } from 'react';
import type { Line } from '../saga/types';
import { nameOf } from '../saga/people';
import { closeTalk } from '../play/store';
import { sfx } from '../audio/sfx';
import { Bust } from './bits';

/** 会話。画面のどこを押しても進む */
export function Talk({ lines, title }: { lines: Line[]; title: string }) {
  const [i, setI] = useState(0); const [who, text] = lines[i]!;
  const next = () => { sfx('page'); if (i + 1 < lines.length) setI(i + 1); else closeTalk(); };
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) next(); } }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); });
  return (
    <div className={`talk ${who ? '' : 'narr'}`} role="dialog" aria-label={title || '会話'} onClick={next}>
      <button className="skip" onClick={(e) => { e.stopPropagation(); sfx('cancel'); closeTalk(); }}>とばす</button>
      {title && <h2 className="talk-title">{title}</h2>}
      {who && <div className="talk-bust" key={who}><Bust id={who} /></div>}
      <div className="talk-box"><div className="talk-in" key={i}>{who && <b className="talk-name">{nameOf(who)}</b>}<p>{text}</p></div><span className="talk-count" aria-hidden>{i + 1}／{lines.length}</span></div>
    </div>
  );
}

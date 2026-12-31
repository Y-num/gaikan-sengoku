/** 百層の迷宮。10の地帯を上から順に下りていく */
import { useState } from 'react';
import type { Game } from '../saga/types';
import { FLOORS, ZONE, bestDepth, floorTale, zoneOf, zonePlace } from '../saga/depths';
import { LAND } from '../three/world';
import { forgeTop } from '../saga/game';
import { sfx } from '../audio/sfx';
import { Trek } from './Town';

export function Depths({ g, busy }: { g: Game; busy: boolean }) {
  const top = bestDepth(g.deep); const [n, setN] = useState(top); const [z, setZ] = useState(zoneOf(top)); const p = zonePlace(z); const open = z * ZONE + 1 <= top;
  return <>
    <div className="deep-head"><span><small>たどり着いた深さ</small><b>{g.deep}</b>/ {FLOORS}層</span><small>10層ごとに主がいて、はじめて倒すと名のある武器が手に入ります。鍛冶で鍛えられるのは、いま+{forgeTop(g)}まで。</small></div>
    <nav className="zones" aria-label="地帯">{Array.from({ length: 10 }, (_, i) => { const l = LAND[zonePlace(i).terrain]; const far = i * ZONE + 1 > top; return <button key={i} className={`${z === i ? 'on' : ''} ${far ? 'far' : ''}`} style={{ '--a': l.a, '--b': l.rock } as React.CSSProperties} onClick={() => { sfx('tap'); setZ(i); if (!far) setN(Math.min(top, i * ZONE + ZONE)); }} aria-label={`${i * ZONE + 1}層から${i * ZONE + ZONE}層`}>{i * ZONE + 1}<small>〜{i * ZONE + ZONE}</small></button>; })}</nav>
    <h2 className="zone-name">{open ? p.name : 'まだ見ぬ地帯'}</h2><p className="hint">{open ? p.desc : `第${z * ZONE}層の主を倒すと、道がひらけます。`}</p>
    <div className="floors">{Array.from({ length: ZONE }, (_, i) => { const f = z * ZONE + i + 1; const lord = i === ZONE - 1; return <button key={f} disabled={f > top} className={`${n === f ? 'on' : ''} ${f <= g.deep ? 'done' : ''} ${lord ? 'lord' : ''}`} onClick={() => { sfx('tap'); setN(f); }} aria-label={`第${f}層${lord ? '　主がいる' : ''}${f <= g.deep ? '　踏破ずみ' : ''}`}><b>{f}</b>{lord && <small>主</small>}</button>; })}</div>
    {open && zoneOf(n) === z && <Trek t={floorTale(n)} main={n === top && n > g.deep} busy={busy} />}
  </>;
}

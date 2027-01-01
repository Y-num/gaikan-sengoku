/** 百層の迷宮。10の地帯を上から順に下りていく */
import { useState } from 'react';
import type { Game } from '../saga/types';
import { FLOORS, ZONE, bestDepth, floorTale, zoneOf, zonePlace } from '../saga/depths';
import { LAND } from '../three/world';
import { forgeTop } from '../saga/game';
import { sfx } from '../audio/sfx';
import { useUI } from '../play/store';
import { TRIAL_MAX } from '../saga/dive';
import { Trek } from './Trek';

let lastTrial = 0;
export function Depths({ g, busy }: { g: Game; busy: boolean }) {
  const { meta } = useUI(); const [lv, setLv] = useState(Math.min(lastTrial, meta.trial)); const step = (k: number) => { sfx('tap'); lastTrial = Math.max(0, Math.min(meta.trial, lv + k)); setLv(lastTrial); };
  const top = bestDepth(g.deep); const [n, setN] = useState(top); const [z, setZ] = useState(zoneOf(top)); const p = zonePlace(z); const open = z * ZONE + 1 <= top;
  return <>
    <div className="deep-head"><span><small>たどり着いた深さ</small><b>{g.deep}</b>/ {FLOORS}層</span><small>層を果たすたびに、帰るか、そのまま下りるかを選べます。続けるほど分け前が増えます。10層ごとの主をはじめて倒すと、名のある武器が手に入ります。鍛冶で鍛えられるのは、いま+{forgeTop(g)}まで。</small></div>
    <nav className="zones" aria-label="地帯">{Array.from({ length: 10 }, (_, i) => { const l = LAND[zonePlace(i).terrain]; const far = i * ZONE + 1 > top; return <button key={i} className={`${z === i ? 'on' : ''} ${far ? 'far' : ''}`} style={{ '--a': l.a, '--b': l.rock } as React.CSSProperties} onClick={() => { sfx('tap'); setZ(i); if (!far) setN(Math.min(top, i * ZONE + ZONE)); }} aria-label={`${i * ZONE + 1}層から${i * ZONE + ZONE}層`}>{i * ZONE + 1}<small>〜{i * ZONE + ZONE}</small></button>; })}</nav>
    <h2 className="zone-name">{open ? p.name : 'まだ見ぬ地帯'}</h2><p className="hint">{open ? p.desc : `第${z * ZONE}層の主を倒すと、道がひらけます。`}</p>
    <div className="floors">{Array.from({ length: ZONE }, (_, i) => { const f = z * ZONE + i + 1; const lord = i === ZONE - 1; return <button key={f} disabled={f > top} className={`${n === f ? 'on' : ''} ${f <= g.deep ? 'done' : ''} ${lord ? 'lord' : ''}`} onClick={() => { sfx('tap'); setN(f); }} aria-label={`第${f}層${lord ? '　主がいる' : ''}${f <= g.deep ? '　踏破ずみ' : ''}`}><b>{f}</b>{lord && <small>主</small>}</button>; })}</div>
    {meta.trial > 0 && <div className="trial"><span><b>試練{lv}段</b><small>{lv ? `敵の強さ+${lv * 16}%、名声+${lv * 40}%、お金+${lv * 20}%、エリートが増える` : '主を倒したので、敵を強くして名声を増やせます'}{lv === meta.trial && meta.trial < TRIAL_MAX ? '。この段で主を倒すと、次の段がひらく' : ''}</small></span><button className="btn" disabled={lv <= 0} onClick={() => step(-1)} aria-label="試練を下げる">−</button><button className="btn" disabled={lv >= meta.trial} onClick={() => step(1)} aria-label="試練を上げる">+</button></div>}
    {open && zoneOf(n) === z && <Trek t={floorTale(n, lv)} main={n === top && n > g.deep} busy={busy} />}
  </>;
}

import { useEffect, useRef, useState } from 'react';
import type { DiceInfo } from '../core/types';
import { OUTCOME_LABEL, STAT_LABEL } from '../core/dice';
import { successRate, rateTone } from '../core/guide';
import { finishDice } from '../store/game';
import { sfx } from '../audio/sfx';
import { Die } from './bits';

export function DiceOverlay({ dice }: { dice: DiceInfo }) {
  const [face, setFace] = useState<[number, number]>([3, 4]);
  const [stop, setStop] = useState(false);
  const done = useRef(false);
  const close = () => { if (!done.current) { done.current = true; finishDice(); } };

  useEffect(() => {
    let n = 0;
    const roll = setInterval(() => { setFace([1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)]); if (n++ % 3 === 0) sfx('dice'); }, 70);
    const halt = setTimeout(() => {
      clearInterval(roll); setFace([dice.d1, dice.d2]); setStop(true); sfx('diceStop');
      setTimeout(() => sfx(dice.outcome === 'critical' ? 'critical' : dice.outcome === 'fumble' ? 'fumble' : dice.outcome === 'failure' ? 'fail' : 'success'), 130);
    }, 950);
    return () => { clearInterval(roll); clearTimeout(halt); };
  }, [dice]);
  useEffect(() => {
    if (!stop) return;
    const t = setTimeout(close, dice.outcome === 'critical' || dice.outcome === 'fumble' ? 2100 : 1500);
    return () => clearTimeout(t);
  });

  const bonus = dice.mod + dice.bonus; const rate = successRate(bonus, dice.dc);
  return (
    <div className={`dice-veil ${stop ? dice.outcome : ''}`} onClick={() => stop && close()}>
      <div className="dice-box">
        <p className="dice-title"><b>{dice.actor}</b>が挑戦！ <em className={`rate ${rateTone(rate)}`}><small>成功</small>{rate}%</em></p>
        <p className="dice-reason">{dice.reason}</p>
        <div className={`dice-row ${stop ? 'stop' : 'roll'}`}><Die n={face[0]} /><Die n={face[1]} /></div>
        <p className="dice-math">{stop ? <>出目<b>{dice.d1 + dice.d2}</b>＋{STAT_LABEL[dice.stat]}<b>{bonus}</b>＝<strong>{dice.total}</strong></> : <>サイコロ＋{STAT_LABEL[dice.stat]}{bonus}</>}</p>
        <p className="dice-goal">{dice.dc}以上で成功</p>
        <p className={`dice-result ${stop ? 'show' : ''}`}>{stop ? OUTCOME_LABEL[dice.outcome] : '…'}</p>
      </div>
    </div>
  );
}

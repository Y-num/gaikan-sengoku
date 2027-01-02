/** 酒場。店ごとに、まるでちがう遊びと、そこでしか聞けない話がある */
import { useState } from 'react';
import type { Game } from '../saga/types';
import { mainTale, rankNow, refresh } from '../saga/game';
import { CLUES, INNS, VALUE_MAX, buyDen, denHere, denPrice, drinkCost, talkOf, talker } from '../saga/tavern';
import { PUB, canRetry, endPub, played, retry, sinNews, sit, type PubEnd } from '../saga/pub';
import { ask, folkOf, readWish } from '../saga/folk';
import { nameOf } from '../saga/people';
import { weaponName } from '../saga/grow';
import { honors, jot, pursue, tally } from '../play/fame';
import { peak } from '../saga/meta';
import { aboutTower, mageOf } from '../saga/mages';
import { bump, keep, toast } from '../play/store';
import { sfx } from '../audio/sfx';
import { Face, Icon } from './bits';
import { GearRow } from './Gear';
import { meet } from '../play/unveil';
import { Gots } from './Gots';
import { PLAY, type PlayProps, Rules } from './Pub';

/** 情報の価値 */
export const Worth = ({ n }: { n: number }) => <span className="worth" aria-label={`情報の価値${n}`}>{Array.from({ length: VALUE_MAX }, (_, i) => <i key={i} className={i < n ? 'on' : ''}>★</i>)}</span>;
const poor = () => { sfx('cancel'); toast('お金が足りません'); }; const done = () => { keep(); bump(); honors(); };

export function Tavern({ g, busy, show }: { g: Game; busy: boolean; show: (id: string) => void }) {
  const inn = INNS[g.at]!; const pub = PUB[g.at]!; const den = denHere(g); const Play = PLAY[pub.id]; const [on, setOn] = useState(0); const [out, setOut] = useState<{ score: number; text: string; r: PubEnd } | null>(null); const [word, setWord] = useState<{ q: string; lines: string[] } | null>(null); const [s, setS] = useState(''); const [late] = useState(() => (pub.id === 'sin' ? sinNews(g) : null)); const again = canRetry(g);
  const start = () => { sfx('gong'); sit(g); keep(); setOut(null); setWord(null); setOn(on + 1); };
  const end: PlayProps['end'] = (score, extra) => { const r = endPub(g, score, rankNow(g), mainTale(g), extra); setOn(0); setOut({ score, text: extra?.sin ? '小窓のむこうで、長い息がひとつ。足音が、遠ざかっていった。' : score > 0 ? pub.win : pub.lose, r }); if (score > 0) { sfx(r.got.some((x) => x.tag === '伝説のありか' || x.land) ? 'victory' : 'capture'); tally('inn'); jot((m) => peak(m, 'mouth', r.v)); for (const x of r.got) { if (['賞金首', '隠し場', '新しい場所'].includes(x.tag)) { tally('found'); pursue('found'); } if (x.tag === '相場が動いた' || x.tag === '特産品') meet('wares'); } } else sfx('cancel'); if (r.up) toast(r.up); refresh(g); done(); };
  const write = () => { const q = s.trim(); if (!q || busy) return; setS(''); const say = (...lines: string[]) => { sfx('page'); setWord({ q, lines }); }; if (aboutTower(q)) { const m = mageOf(g); meet('mage'); say(`${inn.host}「塔のことなら、${m.role}の${m.name}に聞きな。${m.room}にいる」`); return; }
    const w = readWish(q); if (w && w.t !== 'self') { const f = folkOf(g.at).find((y) => y.know !== (w.t === 'road' ? 'place' : 'road'))!; const r = ask(g, f.id, w, rankNow(g)); if (r.spent) { sfx('capture'); tally('chat'); } say(`となりで飲んでいた${f.role}の${f.name}が、顔を上げた。`, ...r.lines); done(); return; } say(`${inn.host}は、グラスをふく手を止めた。「……${inn.hi}」`); };
  return <>
    <div className="town-card inn-card"><header><Face id={talker(g)} size={42} /><span><b>{inn.name}</b><small>{inn.host}</small></span><em>{nameOf(talker(g))}　話術{talkOf(g)}</em></header>{g.clues > 0 && <div className="inn-state"><span>伝説の手がかり<b>{g.clues}/{CLUES}</b></span></div>}</div>
    {late && !on && !out && <p className="pub-late">{late}</p>}
    {on > 0 ? <div className="pub-box"><header><b>{pub.name}</b></header><Rules id={pub.id} /><Play key={on} g={g} end={end} /></div> : out ? <div className="pub-out" aria-live="polite"><p>{out.text}</p>{out.score > 0 && out.r.v > 0 && <Worth n={out.r.v} />}<Gots list={out.r.got} show={show} /></div> : <div className={`pub-door p-${pub.id}`}><p>{played(g) ? `「${inn.hi}」` : pub.scene}</p>{!played(g) && <><h3>{pub.name}</h3><Rules id={pub.id} open /><button className="btn main" disabled={busy} onClick={start}><b>{pub.call}</b></button></>}</div>}
    {!on && again && !out && <Rules id={pub.id} />}{!on && again && <button className="btn" disabled={busy} onClick={() => { if (!retry(g)) { poor(); return; } start(); }}>{inn.drink}をおごって、もう1度<small>お金 {drinkCost(g)}</small></button>}
    {!on && den && <><h3>闇市　<small>あと{den.till - g.day}日</small></h3>{!den.stock.length && <p className="hint">売り切れです。</p>}{den.stock.map((w) => { const n = denPrice(g, w); return <GearRow key={w.id} w={w} onClick={() => { const got = buyDen(g, w); if (!got) { poor(); return; } sfx('capture'); tally('dens'); if (got.rar === 4) tally('legend'); toast(`${weaponName(got)}を買った`); done(); }} right={<span className={g.gold < n ? 'no' : ''}>{n}</span>} />; })}</>}
    {!on && word && <div className="chat inn-word" key={word.q + word.lines.join()}><div className="reply" aria-live="polite"><p className="you">{word.q}</p>{word.lines.map((x, i) => <p key={i}>{x}</p>)}</div></div>}
    {!on && <form className="free" onSubmit={(e) => { e.preventDefault(); write(); }}><input value={s} onChange={(e) => setS(e.target.value)} placeholder="自由に話しかける" maxLength={60} aria-label="酒場で言うこと" enterKeyHint="send" /><button type="submit" disabled={!s.trim() || busy} aria-label="言う"><Icon n="send" /></button></form>}</>;
}

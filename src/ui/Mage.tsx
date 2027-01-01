/** 街の術士。仲良くなると、塔への紹介状を書いてくれる */
import { useState } from 'react';
import type { Game } from '../saga/types';
import { ELEM } from '../saga/kinds';
import { buyMote, motePrice } from '../saga/lab';
import { BOND, GIFT_MOTES, bondOf, chat, debate, didToday, giftWare, loreCheck, mageOf, pen, penLack, present, readMage, towerOfMage, whereIs, type Word } from '../saga/mages';
import { REGIONS } from '../saga/sites';
import { nameOf } from '../saga/people';
import { townName } from '../saga/towns';
import { WARE } from '../saga/wares';
import { refresh } from '../saga/game';
import { roll } from '../play/field';
import { honors, pursue, tally } from '../play/fame';
import { act, bump, keep, toast } from '../play/store';
import { sfx } from '../audio/sfx';
import { Icon, Mark } from './bits';

export function MageRow({ g, on, flip, busy, show }: { g: Game; on: boolean; flip: () => void; busy: boolean; show: (id: string) => void }) {
  const x = mageOf(g); const t = towerOfMage(x); const n = bondOf(g); const held = g.letters[t.id] ?? 0;
  return <div className={`folk mage ${on ? 'open' : ''}`}><button className="row" aria-expanded={on} onClick={flip}><span className="folk-pic"><Mark k={x.el} size={28} /></span><span><b>{x.name}<small>{x.role}</small></b><small>{t.name}の術士</small></span><em>{held > 0 ? <small className="deep">紹介状 {held}通</small> : <small className={didToday(g, 'talk') ? '' : 'can'}>{didToday(g, 'talk') ? 'きょうは話した' : '話せる'}</small>}<i className="close-by" aria-label={`なじみ ${n}/${BOND}`}>{Array.from({ length: BOND }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</i></em></button>{on && <Chat g={g} busy={busy} show={show} />}</div>;
}
function Chat({ g, busy, show }: { g: Game; busy: boolean; show: (id: string) => void }) {
  const x = mageOf(g); const el = ELEM[x.el].name; const [said, setSaid] = useState<(Word & { q: string }) | null>(null); const [s, setS] = useState(''); const ware = giftWare(g); const no = penLack(g); const c = loreCheck(g);
  const tell = (q: string, r: Word) => { setSaid({ ...r, q }); sfx(r.letter ? 'victory' : r.got ? 'capture' : r.ok ? 'page' : 'cancel'); if (r.letter) tally('letter'); if (r.got) pursue('found'); refresh(g); keep(); bump(); honors(); };
  const argue = (q = '魔法の話をした') => act(async () => { if (didToday(g, 'lore')) { tell(q, debate(g, 'miss')); return; } setSaid(null); tell(q, debate(g, await roll(loreCheck(g)))); });
  const buy = () => { if (buyMote(g, x.el)) { sfx('capture'); keep(); bump(); } else { sfx('cancel'); toast(g.gold < motePrice(g, x.el) ? 'お金が足りません' : 'これ以上は持てません'); } };
  const write = () => { const q = s.trim(); if (!q || busy) return; setS(''); const to = readMage(q); if (to === 'pen') tell(q, pen(g)); else if (to === 'where') tell(q, whereIs(g)); else if (to === 'lore') void argue(q); else if (to === 'gift') tell(q, present(g, ware && q.includes(WARE[ware]!.name) ? ware : g.lab.motes[x.el] >= GIFT_MOTES ? undefined : ware)); else if (to === 'motes') { const n = g.lab.motes[x.el]; buy(); setSaid({ q, ok: true, lines: [g.lab.motes[x.el] > n ? `「${el}の魔素だ。1つ${motePrice(g, x.el)}でいい」` : `「${el}の魔素なら、1つ${motePrice(g, x.el)}だよ」`] }); } else if (to === 'talk') tell(q, chat(g)); else tell(q, { ok: false, lines: [`${x.name}は首をかしげた。`, '「魔法のことか、塔のことなら、いくらでも話せるんだが」'] }); };
  return <div className="chat">{said ? <div className="reply" aria-live="polite" key={said.q + said.lines.join()}><p className="you">{said.q}</p>{said.lines.map((l, i) => <p key={i}>{l}</p>)}{said.letter && <div className="newland"><small>紹介状</small><b>{said.letter.name}</b></div>}{said.land && <div className="newland"><small>地図が広がった</small><b>{said.land}</b>{REGIONS.filter((r) => r.name === said.land).map((r) => <p key={r.id}>{r.say}</p>)}</div>}{said.got && <button className="btn main" onClick={() => { sfx('page'); show(said.got!); }}><b>「{townName(said.got)}」を地図で見る</b></button>}</div> : <p className="hi">「{x.hi}」</p>}
    <div className="asks"><button className="btn" disabled={busy || didToday(g, 'talk')} onClick={() => tell('話をした', chat(g))}>話をする<small>{didToday(g, 'talk') ? 'きょうは話した' : x.room}</small></button>
      <button className="btn" disabled={busy || didToday(g, 'lore')} onClick={() => void argue()}>魔法談義<small>{didToday(g, 'lore') ? 'きょうは語った' : `${nameOf(c.who)}　${c.rate}%`}</small></button>
      <button className="btn" disabled={busy || didToday(g, 'gift') || g.lab.motes[x.el] < GIFT_MOTES} onClick={() => tell(`${el}の魔素を贈った`, present(g))}>魔素を贈る<small>{didToday(g, 'gift') ? 'きょうは贈った' : `${el} ${g.lab.motes[x.el]}/${GIFT_MOTES}`}</small></button>
      {ware && !didToday(g, 'gift') && <button className="btn" disabled={busy} onClick={() => tell(`${WARE[ware]!.name}を贈った`, present(g, ware))}>{WARE[ware]!.name}を贈る<small>喜ばれる品</small></button>}
      <button className="btn" disabled={busy || g.gold < motePrice(g, x.el)} onClick={buy}>魔素を買う<small>{el} 所持{g.lab.motes[x.el]}　{motePrice(g, x.el)}金</small></button></div>
    <button className="btn main" disabled={busy || !!no} onClick={() => tell('紹介状をたのんだ', pen(g))}><b>紹介状を書いてもらう</b>{no && <small>{no}</small>}</button>
    <form className="free" onSubmit={(e) => { e.preventDefault(); write(); }}><input value={s} onChange={(e) => setS(e.target.value)} placeholder="自由に話す" maxLength={60} aria-label={`${x.name}に話すこと`} enterKeyHint="send" /><button type="submit" disabled={!s.trim() || busy} aria-label="話す"><Icon n="send" /></button></form></div>;
}

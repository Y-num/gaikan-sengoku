import { useEffect, useRef, useState } from 'react';
import type { Game, Tale } from '../saga/types';
import { ITEMS, ITEM_IDS, WEAPON } from '../saga/goods';
import { PLACES } from '../saga/places';
import { ELEM, ELEMS, KINDS } from '../saga/kinds';
import { PERSON } from '../saga/people';
import { PARTY, buy, discount, forge, forgeCost, heroOf, mainTale, price, repair, repairCost, sell, toggleParty, townPlace, worthOf } from '../saga/game';
import { sheetOf, weaponName, weaponPower } from '../saga/grow';
import { stage } from '../three/stage';
import { Diorama } from '../three/diorama';
import { bump, keep, toast, useUI } from '../play/store';
import { setOut } from '../play/field';
import { sfx } from '../audio/sfx';
import { Bar, Face, Icon, Mark, Tip } from './bits';
import { MemberSheet } from './Member';

type Tab = 'go' | 'shop' | 'forge' | 'crew';
const TABS: [Tab, string][] = [['go', '旅立つ'], ['shop', '店'], ['forge', '鍛冶'], ['crew', '仲間']];
export const Danger = ({ n }: { n: number }) => <span className="danger-dots" aria-label={`手ごわさ${n}`}>{Array.from({ length: 6 }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</span>;
const owner = (g: Game, wid: number) => Object.values(g.members).find((m) => m.arms.includes(wid))?.id;
const deal = (ok: boolean, text: string) => { if (ok) { sfx('capture'); keep(); bump(); toast(text); } else { sfx('cancel'); toast('お金が足りません'); } };

export function Town({ onSettings, onHelp }: { onSettings: () => void; onHelp: () => void }) {
  const { game, busy } = useUI(); const g = game!; const [tab, setTab] = useState<Tab>('go'); const [who, setWho] = useState<string | null>(null); const box = useRef<HTMLDivElement>(null); const place = townPlace(g); const h = heroOf(g); const main = mainTale(g); const crowd = g.party.join();
  useEffect(() => { const v = new Diorama({ up: 0.38, spread: 2.0 }); v.inset(0.16, 0.06); const list = crowd.split(','); v.show(place.id, list.map((id, i) => ({ id, x: [0, -1.05, 1.05, -1.95, 1.95][i]!, z: [0.95, 0.5, 0.5, -0.1, -0.1][i]!, turn: [0.1, 0.35, -0.3, 0.5, -0.45][i]!, size: i ? 0.76 : 0.86 })), { site: true }); stage.show(box.current!, v); return () => stage.hide(v); }, [place.id, crowd]);
  return (
    <div className="screen town">
      <div className="view town-view" ref={box}><header className="hud"><div><small>{h.title}　第{g.chapter + 1}話</small><h2>{place.name}の町</h2></div><span className="gold"><small>お金</small>{g.gold}</span><button className="ico" onClick={onHelp} aria-label="あそびかた"><Icon n="help" /></button><button className="ico" onClick={onSettings} aria-label="設定"><Icon n="gear" /></button></header></div>
      <nav className="tabs">{TABS.map(([k, n]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => { sfx('tap'); setTab(k); }}>{n}</button>)}</nav>
      <div className="town-body" key={tab}>
        {tab === 'go' && <><Tip id="town">赤い札が物語の続きです。手ごわいと感じたら、寄り道で札とお金を集めてから進みましょう。町にいる間に、HPとLPはすべてもどります。</Tip>{main && <Trek t={main} main busy={busy} />}<h3>寄り道</h3>{g.subs.map((t) => <Trek key={t.id} t={t} busy={busy} />)}</>}
        {tab === 'shop' && <>
          {discount(g) < 1 && <p className="hint">話術の札のおかげで、{Math.round((1 - discount(g)) * 100)}%引きになっています。</p>}<h3>道具</h3>
          {ITEM_IDS.map((id) => <button key={id} className="row" onClick={() => deal(buy(g, id), `${ITEMS[id].name}を買った`)}><span><b>{ITEMS[id].name}</b><small>{ITEMS[id].desc}　持っている数 {g.bag[id]}</small></span><em className={g.gold < price(g, id) ? 'no' : ''}>{price(g, id)}</em></button>)}
          <h3>武器</h3>{!g.stock.length && <p className="hint">売り切れです。冒険から帰ると、品ぞろえが変わります。</p>}
          {g.stock.map((id) => { const d = WEAPON[id]!; const best = Math.max(0, ...g.party.flatMap((m) => g.members[m]!.arms).map((w) => g.weapons.find((x) => x.id === w)).filter((w) => w && WEAPON[w.def]!.kind === d.kind).map((w) => weaponPower(w!))); return <button key={id} className="row" onClick={() => deal(buy(g, id), `${d.name}を買った。仲間の画面で持ちかえられます`)}><Mark k={d.kind} /><span><b>{d.name}</b><small>{KINDS[d.kind].name}　威力{d.power}{best ? `（いま${best}）` : ''}　{d.dur}回　{d.desc}</small></span><em className={g.gold < price(g, id) ? 'no' : ''}>{price(g, id)}</em></button>; })}
        </>}
        {tab === 'forge' && <><p className="hint">武器は使うたびに減り、0になると折れます。直すか、鍛えて威力を12%ずつ上げられます（+5まで）。</p>
          {[...g.weapons].sort((a, b) => Number(!owner(g, a.id)) - Number(!owner(g, b.id))).map((w) => { const d = WEAPON[w.def]!; const o = owner(g, w.id); const fix = repairCost(g, w.id); return <div key={w.id} className="smith"><div className="smith-top"><Mark k={d.kind} /><span><b>{weaponName(w)}</b><small>{o ? PERSON[o]!.name : '予備'}　威力{weaponPower(w)}</small></span><span className="dur"><Bar v={w.dur} max={d.dur} cls={w.dur < d.dur * 0.3 ? 'low' : ''} /><small>残り{w.dur}/{d.dur}</small></span></div>
            <div className="row3"><button className="btn" disabled={!fix} onClick={() => deal(repair(g, w.id), `${d.name}を直した`)}>{fix ? <>直す<small>{fix}</small></> : '傷なし'}</button><button className="btn" disabled={w.plus >= 5} onClick={() => deal(forge(g, w.id), `${weaponName(w)}になった`)}>{w.plus >= 5 ? '最高' : <>鍛える<small>{forgeCost(g, w.id)}</small></>}</button>{!o && <button className="btn" onClick={() => { const n = worthOf(g, w.id); sell(g, w.id); deal(true, `${n}で売れた`); }}>売る<small>+{worthOf(g, w.id)}</small></button>}</div></div>; })}</>}
        {tab === 'crew' && <><p className="hint">いっしょに旅立てるのは{PARTY}人まで。いま{g.party.length}人です。押すと、盤と武器を見られます。</p>
          {Object.values(g.members).sort((a, b) => Number(!g.party.includes(a.id)) - Number(!g.party.includes(b.id))).map((m) => { const s = sheetOf(m); const p = PERSON[m.id]!; const inn = g.party.includes(m.id); return <div key={m.id} className={`crew ${inn ? 'in' : ''}`}><button className="crew-main" onClick={() => { sfx('tap'); setWho(m.id); }}><Face id={m.id} size={48} /><span><b>{p.name}<small>{p.epithet}</small></b><small>HP{s.max}　LP{s.maxLp}</small><span className="marks">{m.board.map((x, i) => (x ? <Mark key={i} k={x.kind} size={19} /> : null))}</span></span></button>{m.id === g.hero ? <span className="lead">主人公</span> : <button className="btn" onClick={() => { if (toggleParty(g, m.id)) { sfx('confirm'); keep(); bump(); } else { sfx('cancel'); toast(`旅立てるのは${PARTY}人までです`); } }}>{inn ? '休ませる' : '連れていく'}</button>}</div>; })}</>}
      </div>
      {who && <MemberSheet g={g} id={who} onClose={() => setWho(null)} />}
    </div>
  );
}
function Trek({ t, main = false, busy }: { t: Tale; main?: boolean; busy: boolean }) {
  const p = PLACES[t.place]!; const top = [...ELEMS].sort((a, b) => p.elems[b] - p.elems[a]).slice(0, 2);
  return (
    <article className={`trek ${main ? 'main' : ''}`}><header><small>{main ? '物語' : '寄り道'}　{p.name}</small><h2>{t.title}</h2></header><p>{t.brief}</p>
      <dl><div><dt>目的</dt><dd>{t.goal.text}</dd></div><div><dt>期限</dt><dd>{t.turns}ターン</dd></div><div><dt>手ごわさ</dt><dd><Danger n={t.rank} /></dd></div><div><dt>強い術</dt><dd>{top.map((e) => <i key={e} className="el" style={{ color: ELEM[e].color }}>{ELEM[e].name}</i>)}</dd></div><div><dt>お礼</dt><dd>{t.gold}</dd></div></dl>
      <button className={`btn ${main ? 'main' : ''}`} disabled={busy} onClick={() => { sfx('confirm'); void setOut(t); }}><b>旅立つ</b></button></article>
  );
}

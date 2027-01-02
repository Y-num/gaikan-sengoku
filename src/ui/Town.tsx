import { useEffect, useRef, useState } from 'react';
import { ITEMS, ITEM_IDS } from '../saga/goods';
import { KINDS } from '../saga/kinds';
import { taught } from '../saga/learn';
import { bookPrice, buyBook, buy, buyGear, buyPart, discount, gearPrice, heroOf, mainTale, partPrice, price, townPlace } from '../saga/game';
import { partsOn } from '../saga/shop';
import { PART, ROADS } from '../saga/parts';
import { weaponName } from '../saga/grow';
import { stage } from '../three/stage';
import { TownView, type Hit, type SpotId } from '../three/townView';
import { findsOf, pickUp } from '../saga/finds';
import { hashStr } from '../saga/rng';
import { HOUR, KEEPERS, fairOf, hourOf, type Keeper } from '../saga/fair';
import { bump, keep, set, toast, ui, useUI } from '../play/store';
import { pursue } from '../play/fame';
import { sfx } from '../audio/sfx';
import { Mark } from './bits';
import { GearRow } from './Gear';
import { Smithy } from './Smith';
import { Pic } from './glyph';
import { Depths } from './Depths';
import { greet, known, meet as learn } from '../play/unveil';

import { MenuButton } from './Menu';
import { townName } from '../saga/towns';
import { came } from './Trek';
import { Market, Board, MapTab, TownShop, aimAt, aimed } from './World';
import { Voices } from './Voices';
import { Tavern } from './Tavern';
import { Lab, desk } from './Lab';
import { Calls } from './Path';
import { callsAt } from '../saga/calls';
import { nameOf } from '../saga/people';
import { towerAt } from '../saga/tower';
import { canDeep, folkOf } from '../saga/folk';
import { yarnReady } from '../saga/yarn';
import { Hearth } from './Hearth';
import { Terrarium } from './Crystal';
import { isGlass } from '../saga/dark';
import { folkKin } from '../saga/kin';
import { gone, mine, strollers, tending } from '../saga/life';

type Tab = SpotId;
/** 街のメニュー。同じ系統のものは1つの場所にまとめ、中で切り替える。塔の立つ街だけ、塔が加わる */
const TABS: [Tab, string, string][] = [['go', '旅立つ', 'road'], ['inn', '酒場', 'talk'], ['shop', '店', 'chest'], ['forge', '鍛冶', 'heavy']];
const STILL: [Tab, string, string][] = [['go', '旅立つ', 'road'], ['inn', 'テラリウム', 'orb']];
const WAYS = ['地図', '百層の迷宮'] as const; const ROOMS = ['店の中', '街の人', '掲示板'] as const;
const Seg = ({ list, at, set: to, dot = [] }: { list: readonly string[]; at: number; set: (i: number) => void; dot?: boolean[] }) => list.length < 2 ? null : <div className="seg">{list.map((x, i) => <button key={x} className={at === i ? 'on' : ''} onClick={() => { sfx('tap'); to(i); }}>{x}{dot[i] && <i className="news-dot" />}</button>)}</div>;
/** 店の棚 */
const GOODS = ['道具', '武具', '本', '特産品', '出資'] as const;
const deal = (ok: boolean, text: string) => { if (ok) { sfx('capture'); keep(); bump(); toast(text); } else { sfx('cancel'); toast('お金が足りません'); } };

/** 店や鍛冶場の主人 */
const Host = ({ k, sub }: { k: Keeper; /** 主人のいない間の店番 */ sub?: { name: string; hi: string } | null }) => <div className="host"><b>{k.sign}</b><small>{sub?.name ?? k.name}</small><p>「{sub?.hi ?? k.hi}」</p></div>;
/** 街。はじめは通りを歩いて回り、建物に入ると店やメニューが開く。上にメインメニューへの入口 */
export function Town({ onMenu }: { onMenu: (page?: 'quest') => void }) {
  const [tab, setTab] = useState<Tab>(() => { return desk.back ? 'lab' : 'go'; }); const [open, setOpen] = useState(() => desk.back || aimed() || (came.floor && ui.game!.deep > 0)); const [talk, setTalk] = useState<string | null>(null); useEffect(() => { desk.back = false; }, []); const [way, setWay] = useState(() => (came.floor && ui.game!.deep > 0 ? 1 : 0)); const [room, setRoom] = useState(0); const onMap = (id: string) => { aimAt(id); setWay(0); setTab('go'); setOpen(true); }; const [goods, setGoods] = useState<(typeof GOODS)[number]>('道具');
  const { game, busy, talk: said, fin, rite } = useUI(); const talking = !!said || !!fin || !!rite; const g = game!; const box = useRef<HTMLDivElement>(null); const place = townPlace(g); const h = heroOf(g); const main = mainTale(g); const crowd = g.party.join(); const people = folkOf(g.at); const finds = findsOf(g); const left = useRef(finds); left.current = finds; const spire = towerAt(g); const glass = isGlass(g, g.at); const home = mine(g); const tabs: typeof TABS = [...(glass ? STILL : TABS), ...(spire ? [['lab', spire.name, 'orb'] as (typeof TABS)[number]] : []), ...(home ? [['home', '家', 'rest'] as (typeof TABS)[number]] : [])]; if (!tabs.some(([k]) => k === tab)) setTab('go'); const away = people.map((f) => glass || gone(g, folkKin(g, f.id)?.id ?? '')); const street = glass ? [] : strollers(g); const streetKey = `${street.map((k) => k.id).join()}|${away.join()}|${home?.hh ?? ''}`; const chat = !glass && folkOf(g.at).some((f) => canDeep(g, f.id) || yarnReady(g, f.id));
  const calls = known(g, 'path') ? callsAt(g) : []; const hour = hourOf(g); const fair = fairOf(g); const view = useRef<TownView | null>(null); const shown = tab === 'lab' && !spire ? 'go' : tab; const color = spire?.color; const fairId = fair?.id ?? null; const seed = hashStr(g.seed) % 1000 + g.day * 13;
  const pins = useRef<Record<string, HTMLElement | null>>({}); const enter = (k: Tab) => { setTalk(null); setTab(k); setOpen(true); }; const pick = (i: number) => { const got = pickUp(ui.game!, i); if (!got) return; pursue('pick'); view.current?.take(i); sfx('capture'); keep(); bump(); toast(got); };
  const meet = (i: number) => { const f = people[i]; if (!f) return; setRoom(1); setTalk(f.id); setTab('inn'); setOpen(true); }; const call = (h: Hit) => { const v = view.current; if (!v) return; if (h.t === 'ground') { sfx('tap'); v.goTo(h.at); return; } if (h.t === 'walk') { const k = street[h.i]; if (!k) return; sfx('tap'); v.visit(h, () => { learn('homes'); setRoom(1); setTalk(k.id); setTab('inn'); setOpen(true); }); return; } if (h.t === 'folk' && away[h.i]) return; if (h.t === 'spot' && !tabs.some(([k]) => k === h.id)) return; sfx('tap'); v.visit(h, () => (h.t === 'spot' ? enter(h.id) : meet(h.i))); }; const arrive = useRef(pick); arrive.current = pick;
  useEffect(() => { const v = new TownView({ place: place.id, hour, fair: fairId, party: crowd.split(','), spire: color, seed, finds: left.current, glass, away, street: street.map((k) => ({ look: hashStr(k.id) % 997, kid: k.age < 14 })), home: home ? home.hh : null, onFind: (i) => arrive.current(i) }); v.pins = pins.current; view.current = v; stage.show(box.current!, v); return () => { view.current = null; stage.hide(v); }; }, [place.id, crowd, hour, fairId, color, seed, glass, streetKey]);
  useEffect(() => { view.current?.focus(open ? shown : null, open && shown === 'inn' && talk ? (talk.includes('.') ? -2 - Math.max(-1, street.findIndex((k) => k.id === talk)) : people.findIndex((f) => f.id === talk)) : -1); }, [open, shown, talk, place.id, crowd, hour, fairId, color, seed, glass, streetKey]);
  /* 街に着くたび、旅から帰るたびに、新しい出会いがあるかもしれない */
  useEffect(() => { const t = window.setTimeout(() => void greet(), 700); return () => window.clearTimeout(t); }, [g.at, g.day, busy, talking, open]);
  const ways = known(g, 'deep') ? WAYS : WAYS.slice(0, 1); const rooms = known(g, 'board') ? ROOMS : ROOMS.slice(0, 2); const goodsNow = GOODS.filter((x) => (x === '本' ? known(g, 'book') : x === '特産品' ? known(g, 'wares') : x === '出資' ? known(g, 'invest') : true)); const shelf = goodsNow.includes(goods) ? goods : '道具';
  const was = useRef(g.at); useEffect(() => { if (was.current !== g.at) { was.current = g.at; setOpen(false); setTalk(null); } }, [g.at]);
  /* 1本の指で街を動かし、2本で寄り引きする。動かさずに離すと、そこへ歩く */
  const touch = useRef<{ at: Map<number, { x: number; y: number }>; far: number; x: number; y: number }>({ at: new Map(), far: 0, x: 0, y: 0 });
  const down = (e: React.PointerEvent<HTMLDivElement>) => { if ((e.target as HTMLElement).closest('button')) return; const q = touch.current; if (!q.at.size) { q.far = 0; q.x = e.clientX; q.y = e.clientY; } else q.far = 99; q.at.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 合成された操作 */ } };
  const move = (e: React.PointerEvent<HTMLDivElement>) => { const q = touch.current; const p = q.at.get(e.pointerId); const v = view.current; if (!p || !v) return; const o = [...q.at.entries()].find(([k]) => k !== e.pointerId)?.[1]; const dx = e.clientX - p.x; const dy = e.clientY - p.y; q.far = Math.max(q.far, Math.hypot(e.clientX - q.x, e.clientY - q.y)); if (!open && q.far > 7) { if (o) v.pinch(Math.hypot(e.clientX - o.x, e.clientY - o.y) / Math.max(20, Math.hypot(p.x - o.x, p.y - o.y))); v.drag(o ? dx / 2 : dx, o ? dy / 2 : dy); } p.x = e.clientX; p.y = e.clientY; };
  const up = (e: React.PointerEvent<HTMLDivElement>, off = false) => { const q = touch.current; if (!q.at.delete(e.pointerId) || q.at.size || off || q.far > 7) return; const r = e.currentTarget.getBoundingClientRect(); const h = view.current?.hit(e.clientX - r.left, e.clientY - r.top); if (!h) return; if (!open) { call(h); return; } sfx('tap'); if (h.t === 'spot' && h.id !== tab) enter(h.id); else setOpen(false); };
  const news = (i: number) => { const f = people[i]!; return canDeep(g, f.id) || yarnReady(g, f.id); };
  return (
    <div className={`screen town ${open ? 'open' : 'walk'}`}>
      <div className="view town-view" ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={(e) => up(e)} onPointerCancel={(e) => up(e, true)} onWheel={(e) => { if (!open) view.current?.pinch(Math.exp(-e.deltaY * 0.0016)); }}><header className="hud"><div><small>{h.title}　{main ? `第${g.chapter + 1}話` : '結びのあと'}</small><h2>{place.name}</h2><p className="town-day">{HOUR[hour]}{fair && !glass && <b>{fair.name}{(fair.id !== 'feast' || known(g, 'wares')) && <i>{fair.what}</i>}</b>}</p></div><span className="gold"><small>お金</small>{g.gold}</span><MenuButton g={g} onClick={() => onMenu()} /></header>
        {!open && <div className="town-pins">{tabs.map(([k, n, pic]) => <button key={k} ref={(el) => { pins.current[k] = el; }} className="town-pin" onClick={() => call({ t: 'spot', id: k })}><Pic n={pic} size={16} /><span>{n}</span>{k === 'inn' && calls.length > 0 && <i className="news-dot" />}</button>)}{people.map((f, i) => !away[i] && <button key={f.id} ref={(el) => { pins.current[`folk${i}`] = el; }} className={`town-pin who ${news(i) ? 'new' : ''}`} onClick={() => call({ t: 'folk', i })}>{news(i) && <Pic n="talk" size={15} />}<span>{f.name}</span></button>)}</div>}</div>
      <div className="town-main">
      <nav className="rail" aria-label="街のメニュー"><button className={open ? '' : 'on'} onClick={() => { sfx('tap'); setOpen(false); view.current?.focus(null); }}><Pic n="build" size={24} /><span>街</span></button>{tabs.map(([k, n, pic]) => <button key={k} className={open && tab === k ? 'on' : ''} onClick={() => { sfx('tap'); enter(k); }}><Pic n={pic} size={24} /><span className={n.length > 4 ? 'long' : ''}>{n}</span>{k === 'inn' && (chat || calls.length > 0) && <i className="news-dot" />}</button>)}</nav>
      {open && <div className="town-body" key={tab}>
        {tab === 'go' && <><Seg list={ways} at={way} set={setWay} />{way === 0 || ways.length < 2 ? <><MapTab key={g.at} g={g} busy={busy} />{main && main.place !== g.at && <button className="row call" onClick={() => onMenu('quest')}><span><small>メインクエスト　{townName(main.place)}</small><b>{main.title}</b></span><em>見る</em></button>}{calls.length > 0 && <button className="row call" onClick={() => { sfx('tap'); enter('inn'); }}><span><small>仲間の物語</small><b>{calls.map((m) => nameOf(m.id)).join('・')}に話がある</b></span><em>聞く</em></button>}</> : <Depths g={g} busy={busy} />}</>}
        {tab === 'inn' && glass && <Terrarium g={g}>{known(g, 'path') && <Calls g={g} busy={busy} />}</Terrarium>}{tab === 'home' && home && <Hearth key={g.at} g={g} busy={busy} />}
        {tab === 'inn' && !glass && <>{known(g, 'path') && <Calls g={g} busy={busy} />}<Seg list={rooms} at={room} set={(i) => { setRoom(i); setTalk(null); }} dot={[false, chat]} />{room === 0 && <Tavern key={g.at} g={g} busy={busy} show={onMap} />}{room === 1 && <Voices key={`${g.at}${talk ?? ''}`} first={talk} g={g} busy={busy} show={onMap} />}{room === 2 && rooms.length > 2 && <Board g={g} busy={busy} open={() => onMenu('quest')} />}</>}
        {tab === 'shop' && <><Host k={KEEPERS[g.at]![0]} sub={tending(g, 'shop')} /><div className="seg">{goodsNow.map((x) => <button key={x} className={shelf === x ? 'on' : ''} onClick={() => { sfx('tap'); setGoods(x); }}>{x}</button>)}</div>{shelf === '特産品' && <Market g={g} />}{shelf === '出資' && <TownShop g={g} />}
          {Math.round(discount(g) * 100) !== 100 && shelf !== '特産品' && shelf !== '出資' && <p className="hint">いま{discount(g) < 1 ? `${Math.round((1 - discount(g)) * 100)}%引き` : `${Math.round((discount(g) - 1) * 100)}%高い`}</p>}
          {shelf === '道具' && ITEM_IDS.filter((id) => id !== 'orb' || g.bag.orb > 0 || g.record.tales >= 3).map((id) => <button key={id} className="row" onClick={() => deal(buy(g, id), `${ITEMS[id].name}を買った`)}><span><b>{ITEMS[id].name}</b><small>{ITEMS[id].desc}　所持{g.bag[id]}</small></span><em className={g.gold < price(g, id) ? 'no' : ''}>{price(g, id)}</em></button>)}
          {shelf === '道具' && known(g, 'forge') && partsOn(g).length > 0 && <><h3>鍛える素材</h3>{partsOn(g).map((id) => <button key={id} className="row" onClick={() => deal(buyPart(g, id), `${PART[id]!.name}を買った`)}><span><b>{PART[id]!.name}</b><small>{ROADS[PART[id]!.road].word}系　{PART[id]!.desc}　所持{g.parts[id] ?? 0}</small></span><em className={g.gold < partPrice(g, id) ? 'no' : ''}>{partPrice(g, id)}</em></button>)}</>}
          {shelf === '本' && <>{!g.shelf.length && <p className="hint">売り切れです。</p>}{g.shelf.map((k) => <button key={k} className="row" onClick={() => { const ok = buyBook(g, k); deal(ok, `「${KINDS[k].name}」のスキルブックを買った`); if (ok) { taught.length = 0; set({ lesson: k }); } }}><Mark k={k} size={30} /><span><b>{KINDS[k].name}</b><small>{KINDS[k].desc}</small></span><em className={g.gold < bookPrice(g) ? 'no' : ''}>{bookPrice(g)}</em></button>)}</>}
          {shelf === '武具' && <>{!g.stock.length && <p className="hint">売り切れです。</p>}
          {g.stock.map((w) => <GearRow key={w.id} w={w} onClick={() => deal(!!buyGear(g, w), `${weaponName(w)}を買った。仲間の画面で身につけられます`)} right={<span className={g.gold < gearPrice(g, w) ? 'no' : ''}>{gearPrice(g, w)}</span>} />)}</>}
        </>}
        {tab === 'forge' && <><Host k={KEEPERS[g.at]![1]} sub={tending(g, 'forge')} /><Smithy key={g.at} g={g} busy={busy} /></>}
        {tab === 'lab' && spire && <Lab key={g.at} g={g} busy={busy} />}
      </div>}
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { ITEMS, ITEM_IDS } from '../saga/goods';
import { KINDS } from '../saga/kinds';
import { taught } from '../saga/learn';
import { bookPrice, buyBook, buy, buyGear, buyPart, discount, gearPrice, heroOf, mainTale, partPrice, price, rankNow, townPlace } from '../saga/game';
import { partsOn } from '../saga/shop';
import { PART, ROADS } from '../saga/parts';
import { weaponName } from '../saga/grow';
import { stage } from '../three/stage';
import { TownView } from '../three/townView';
import { hashStr } from '../saga/rng';
import { HOUR, KEEPERS, fairOf, hourOf, type Keeper } from '../saga/fair';
import { bump, keep, set, toast, ui, useUI } from '../play/store';
import { sfx } from '../audio/sfx';
import { Mark } from './bits';
import { GearRow } from './Gear';
import { Smithy } from './Smith';
import { Pic } from './glyph';
import { Depths } from './Depths';

import { MenuButton } from './Menu';
import { townName } from '../saga/towns';
import { came } from './Trek';
import { Market, Board, MapTab, TownShop, aimAt } from './World';
import { Voices } from './Voices';
import { Tavern } from './Tavern';
import { Lab, desk } from './Lab';
import { Calls } from './Path';
import { callsAt } from '../saga/calls';
import { nameOf } from '../saga/people';
import { towerAt } from '../saga/tower';
import { askedToday, canDeep, folkOf, hasRoad } from '../saga/folk';

type Tab = 'go' | 'inn' | 'shop' | 'forge' | 'lab';
/** 街のメニュー。同じ系統のものは1つの場所にまとめ、中で切り替える。塔の立つ街だけ、塔が加わる */
const TABS: [Tab, string, string][] = [['go', '旅立つ', 'road'], ['inn', '酒場', 'talk'], ['shop', '店', 'chest'], ['forge', '鍛冶', 'heavy']];
const WAYS = ['地図', '百層の迷宮'] as const; const ROOMS = ['酒場の客', '街の人', '掲示板'] as const;
const Seg = ({ list, at, set: to, dot = [] }: { list: readonly string[]; at: number; set: (i: number) => void; dot?: boolean[] }) => <div className="seg">{list.map((x, i) => <button key={x} className={at === i ? 'on' : ''} onClick={() => { sfx('tap'); to(i); }}>{x}{dot[i] && <i className="news-dot" />}</button>)}</div>;
/** 店の棚 */
const GOODS = ['道具', '武具', '本', '特産品', '出資'] as const;
const deal = (ok: boolean, text: string) => { if (ok) { sfx('capture'); keep(); bump(); toast(text); } else { sfx('cancel'); toast('お金が足りません'); } };

/** 店や鍛冶場の主人 */
const Host = ({ k }: { k: Keeper }) => <div className="host"><b>{k.sign}</b><small>{k.name}</small><p>「{k.hi}」</p></div>;
/** 街。左に街のメニュー、上にメインメニューへの入口 */
export function Town({ onMenu }: { onMenu: (page?: 'quest') => void }) {
  const [tab, setTab] = useState<Tab>(() => { const t = desk.back; desk.back = false; return t ? 'lab' : 'go'; }); const [way, setWay] = useState(() => (came.floor && ui.game!.deep > 0 ? 1 : 0)); const [room, setRoom] = useState(0); const onMap = (id: string) => { aimAt(id); setWay(0); setTab('go'); }; const [goods, setGoods] = useState<(typeof GOODS)[number]>('道具');
  const { game, busy } = useUI(); const g = game!; const box = useRef<HTMLDivElement>(null); const place = townPlace(g); const h = heroOf(g); const main = mainTale(g); const crowd = g.party.join(); const spire = towerAt(g); const tabs = spire ? [...TABS, ['lab', spire.name, 'orb'] as (typeof TABS)[number]] : TABS; if (tab === 'lab' && !spire) setTab('go'); const chat = folkOf(g.at).some((f) => canDeep(g, f.id) || (f.know !== 'place' && !askedToday(g, f.id) && hasRoad(g, g.at, rankNow(g))));
  const calls = callsAt(g); const hour = hourOf(g); const fair = fairOf(g); const view = useRef<TownView | null>(null); const shown = tab === 'lab' && !spire ? 'go' : tab; const color = spire?.color; const fairId = fair?.id ?? null; const seed = hashStr(g.seed) % 1000 + g.day * 13;
  useEffect(() => { const v = new TownView({ place: place.id, hour, fair: fairId, party: crowd.split(','), spire: color, seed }); view.current = v; stage.show(box.current!, v); return () => { view.current = null; stage.hide(v); }; }, [place.id, crowd, hour, fairId, color, seed]);
  useEffect(() => { view.current?.focus(shown); }, [shown, place.id, crowd, hour, fairId, color, seed]);
  const tap = (e: React.MouseEvent<HTMLDivElement>) => { if ((e.target as HTMLElement).closest('button')) return; const r = e.currentTarget.getBoundingClientRect(); const id = view.current?.hit(e.clientX - r.left, e.clientY - r.top); if (!id || id === tab) return; sfx('tap'); setTab(id); };
  return (
    <div className="screen town">
      <div className="view town-view" ref={box} onClick={tap}><header className="hud"><div><small>{h.title}　{main ? `第${g.chapter + 1}話` : '結びのあと'}</small><h2>{place.name}</h2><p className="town-day">{HOUR[hour]}{fair && <b>{fair.name}<i>{fair.what}</i></b>}</p></div><span className="gold"><small>お金</small>{g.gold}</span><MenuButton g={g} onClick={() => onMenu()} /></header></div>
      <div className="town-main">
      <nav className="rail" aria-label="街のメニュー">{tabs.map(([k, n, pic]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => { sfx('tap'); setTab(k); }}><Pic n={pic} size={24} /><span>{n}</span>{k === 'inn' && (chat || calls.length > 0) && <i className="news-dot" />}</button>)}</nav>
      <div className="town-body" key={tab}>
        {tab === 'go' && <><Seg list={WAYS} at={way} set={setWay} />{way === 0 ? <><MapTab key={g.at} g={g} busy={busy} />{main && main.place !== g.at && <button className="row call" onClick={() => onMenu('quest')}><span><small>メインクエスト　{townName(main.place)}</small><b>{main.title}</b></span><em>見る</em></button>}{calls.length > 0 && <button className="row call" onClick={() => { sfx('tap'); setTab('inn'); }}><span><small>仲間の物語</small><b>{calls.map((m) => nameOf(m.id)).join('・')}に話がある</b></span><em>聞く</em></button>}</> : <Depths g={g} busy={busy} />}</>}
        {tab === 'inn' && <><Calls g={g} busy={busy} /><Seg list={ROOMS} at={room} set={setRoom} dot={[false, chat]} />{room === 0 && <Tavern key={g.at} g={g} busy={busy} show={onMap} />}{room === 1 && <Voices key={g.at} g={g} busy={busy} show={onMap} />}{room === 2 && <Board g={g} busy={busy} open={() => onMenu('quest')} />}</>}
        {tab === 'shop' && <><Host k={KEEPERS[g.at]![0]} /><div className="seg">{GOODS.map((x) => <button key={x} className={goods === x ? 'on' : ''} onClick={() => { sfx('tap'); setGoods(x); }}>{x}</button>)}</div>{goods === '特産品' && <Market g={g} />}{goods === '出資' && <TownShop g={g} />}
          {discount(g) < 1 && goods !== '特産品' && goods !== '出資' && <p className="hint">いま{Math.round((1 - discount(g)) * 100)}%引き</p>}
          {goods === '道具' && ITEM_IDS.map((id) => <button key={id} className="row" onClick={() => deal(buy(g, id), `${ITEMS[id].name}を買った`)}><span><b>{ITEMS[id].name}</b><small>{ITEMS[id].desc}　所持{g.bag[id]}</small></span><em className={g.gold < price(g, id) ? 'no' : ''}>{price(g, id)}</em></button>)}
          {goods === '道具' && partsOn(g).length > 0 && <><h3>鍛える素材</h3>{partsOn(g).map((id) => <button key={id} className="row" onClick={() => deal(buyPart(g, id), `${PART[id]!.name}を買った`)}><span><b>{PART[id]!.name}</b><small>{ROADS[PART[id]!.road].word}系　{PART[id]!.desc}　所持{g.parts[id] ?? 0}</small></span><em className={g.gold < partPrice(g, id) ? 'no' : ''}>{partPrice(g, id)}</em></button>)}</>}
          {goods === '本' && <>{!g.shelf.length && <p className="hint">売り切れです。</p>}{g.shelf.map((k) => <button key={k} className="row" onClick={() => { const ok = buyBook(g, k); deal(ok, `「${KINDS[k].name}」のスキルブックを買った`); if (ok) { taught.length = 0; set({ lesson: k }); } }}><Mark k={k} size={30} /><span><b>{KINDS[k].name}</b><small>{KINDS[k].desc}</small></span><em className={g.gold < bookPrice(g) ? 'no' : ''}>{bookPrice(g)}</em></button>)}</>}
          {goods === '武具' && <>{!g.stock.length && <p className="hint">売り切れです。</p>}
          {g.stock.map((w) => <GearRow key={w.id} w={w} onClick={() => deal(!!buyGear(g, w), `${weaponName(w)}を買った。仲間の画面で身につけられます`)} right={<span className={g.gold < gearPrice(g, w) ? 'no' : ''}>{gearPrice(g, w)}</span>} />)}</>}
        </>}
        {tab === 'forge' && <><Host k={KEEPERS[g.at]![1]} /><Smithy key={g.at} g={g} busy={busy} /></>}
        {tab === 'lab' && spire && <Lab key={g.at} g={g} busy={busy} />}
      </div>
      </div>
    </div>
  );
}

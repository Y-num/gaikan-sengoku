import { useEffect, useRef, useState } from 'react';
import type { Game } from '../saga/types';
import { ITEMS, ITEM_IDS } from '../saga/goods';
import { KINDS } from '../saga/kinds';
import { PERSON } from '../saga/people';
import { taught } from '../saga/learn';
import { bookPrice, buyBook, buy, buyGear, carve, discount, engraveCost, forge, forgeCost, forgeTop, gearPrice, heroOf, mainTale, price, reforge, repair, repairCost, retuneCost, sell, townPlace, worthOf } from '../saga/game';
import { spare, spareWear, weaponName } from '../saga/grow';
import { RAR_MAX, isWear, modText } from '../saga/gear';
import { stage } from '../three/stage';
import { Diorama } from '../three/diorama';
import { bump, keep, set, toast, ui, useUI } from '../play/store';
import { sfx } from '../audio/sfx';
import { Bar, Icon, Mark } from './bits';
import { GearMark, GearRow, GearText } from './Gear';
import { Runes } from './Rune';
import { Pic } from './glyph';
import { melt, melted, moteText, readOrder, runesOf } from '../saga/rune';
import { RECIPE, nameOfRecipe } from '../saga/weave';
import { Depths } from './Depths';

import { MenuButton } from './Menu';
import { rankNow } from '../saga/game';
import { townName } from '../saga/towns';
import { TOWN } from '../saga/wares';
import { honors, tally } from '../play/fame';
import { came } from './Trek';
import { Brand, Market, Board, MapTab, TownShop, aimAt } from './World';
import { Voices } from './Voices';
import { Tavern } from './Tavern';
import { Lab, desk } from './Lab';
import { askedToday, canDeep, folkOf, hasRoad } from '../saga/folk';

type Tab = 'go' | 'inn' | 'shop' | 'forge' | 'lab';
/** 街のメニュー。同じ系統のものは1つの場所にまとめ、中で切り替える */
const TABS: [Tab, string, string][] = [['go', '旅立つ', 'road'], ['inn', '酒場', 'talk'], ['shop', '店', 'chest'], ['forge', '鍛冶', 'heavy'], ['lab', '魔術師塔', 'orb']];
const WAYS = ['地図', '百層の迷宮'] as const; const ROOMS = ['酒場の客', '街の人', '掲示板'] as const;
const Seg = ({ list, at, set: to, dot = [] }: { list: readonly string[]; at: number; set: (i: number) => void; dot?: boolean[] }) => <div className="seg">{list.map((x, i) => <button key={x} className={at === i ? 'on' : ''} onClick={() => { sfx('tap'); to(i); }}>{x}{dot[i] && <i className="news-dot" />}</button>)}</div>;
/** 店の棚 */
const GOODS = ['道具', '武具', '本', '特産品'] as const;
const owner = (g: Game, wid: number) => Object.values(g.members).find((m) => m.arms.includes(wid) || m.wear.includes(wid))?.id;
const deal = (ok: boolean, text: string) => { if (ok) { sfx('capture'); keep(); bump(); toast(text); } else { sfx('cancel'); toast('お金が足りません'); } };

/** 街。左に街のメニュー、上にメインメニューへの入口 */
export function Town({ onMenu }: { onMenu: (page?: 'quest') => void }) {
  const [tab, setTab] = useState<Tab>(() => { const t = desk.back; desk.back = false; return t ? 'lab' : 'go'; }); const [way, setWay] = useState(() => (came.floor && ui.game!.deep > 0 ? 1 : 0)); const [room, setRoom] = useState(0); const onMap = (id: string) => { aimAt(id); setWay(0); setTab('go'); }; const [goods, setGoods] = useState<(typeof GOODS)[number]>('道具');
  const { game, busy } = useUI(); const g = game!; const box = useRef<HTMLDivElement>(null); const place = townPlace(g); const h = heroOf(g); const main = mainTale(g); const crowd = g.party.join(); const chat = folkOf(g.at).some((f) => canDeep(g, f.id) || (f.know !== 'place' && !askedToday(g, f.id) && hasRoad(g, g.at, rankNow(g))));
  useEffect(() => { const v = new Diorama({ up: 0.38, spread: 2.0 }); v.inset(0.16, 0.06); const list = crowd.split(','); v.show(place.id, list.map((id, i) => ({ id, x: [0, -1.05, 1.05, -1.95, 1.95][i]!, z: [0.95, 0.5, 0.5, -0.1, -0.1][i]!, turn: [0.1, 0.35, -0.3, 0.5, -0.45][i]!, size: i ? 0.76 : 0.86 })), { site: true }); stage.show(box.current!, v); return () => stage.hide(v); }, [place.id, crowd]);
  return (
    <div className="screen town">
      <div className="view town-view" ref={box}><header className="hud"><div><small>{h.title}　{main ? `第${g.chapter + 1}話` : '結びのあと'}</small><h2>{place.name}の街</h2></div><span className="gold"><small>お金</small>{g.gold}</span><MenuButton g={g} onClick={() => onMenu()} /></header></div>
      <div className="town-main">
      <nav className="rail" aria-label="街のメニュー">{TABS.map(([k, n, pic]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => { sfx('tap'); setTab(k); }}><Pic n={pic} size={24} /><span>{n}</span>{k === 'inn' && chat && <i className="news-dot" />}</button>)}</nav>
      <div className="town-body" key={tab}>
        {tab === 'go' && <><Seg list={WAYS} at={way} set={setWay} />{way === 0 ? <><MapTab key={g.at} g={g} busy={busy} />{main && main.place !== g.at && <button className="row call" onClick={() => onMenu('quest')}><span><small>メインクエスト　{townName(main.place)}</small><b>{main.title}</b></span><em>見る</em></button>}</> : <Depths g={g} busy={busy} />}</>}
        {tab === 'inn' && <><Seg list={ROOMS} at={room} set={setRoom} dot={[false, chat]} />{room === 0 && <Tavern key={g.at} g={g} busy={busy} show={onMap} />}{room === 1 && <Voices key={g.at} g={g} show={onMap} />}{room === 2 && <Board g={g} busy={busy} open={() => onMenu('quest')} />}</>}
        {tab === 'shop' && <><TownShop g={g} /><div className="seg">{GOODS.map((x) => <button key={x} className={goods === x ? 'on' : ''} onClick={() => { sfx('tap'); setGoods(x); }}>{x}</button>)}</div>{goods === '特産品' && <Market g={g} />}
          {discount(g) < 1 && <p className="hint">いま{Math.round((1 - discount(g)) * 100)}%引き</p>}
          {goods === '道具' && ITEM_IDS.map((id) => <button key={id} className="row" onClick={() => deal(buy(g, id), `${ITEMS[id].name}を買った`)}><span><b>{ITEMS[id].name}</b><small>{ITEMS[id].desc}　持っている数 {g.bag[id]}</small></span><em className={g.gold < price(g, id) ? 'no' : ''}>{price(g, id)}</em></button>)}
          {goods === '本' && <>{!g.shelf.length && <p className="hint">売り切れです。</p>}{g.shelf.map((k) => <button key={k} className="row" onClick={() => { const ok = buyBook(g, k); deal(ok, `「${KINDS[k].name}」のスキルブックを買った`); if (ok) { taught.length = 0; set({ lesson: k }); } }}><Mark k={k} size={30} /><span><b>{KINDS[k].name}</b><small>{KINDS[k].desc}</small></span><em className={g.gold < bookPrice(g) ? 'no' : ''}>{bookPrice(g)}</em></button>)}</>}
          {goods === '武具' && <>{!g.stock.length && <p className="hint">売り切れです。</p>}
          {g.stock.map((w) => <GearRow key={w.id} w={w} onClick={() => deal(!!buyGear(g, w), `${weaponName(w)}を買った。仲間の画面で身につけられます`)} right={<span className={g.gold < gearPrice(g, w) ? 'no' : ''}>{gearPrice(g, w)}</span>} />)}</>}
        </>}
        {tab === 'forge' && <Smithy key={g.at} g={g} busy={busy} />}
        {tab === 'lab' && <Lab key={g.at} g={g} busy={busy} />}
      </div>
      </div>
    </div>
  );
}
/** 鍛冶。直す・鍛えるのほかに、効果を打ち直し、刻み足す */
function Smithy({ g, busy }: { g: Game; busy: boolean }) {
  const [said, setSaid] = useState(''); const [reply, setReply] = useState<{ q: string; text: string; n: number } | null>(null); const [want, setWant] = useState<string | null>(null); const [sure, setSure] = useState<number | null>(null); const card = useRef<HTMLDivElement>(null); useEffect(() => { if (reply) card.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [reply]);
  const ask = () => { const q = said.trim(); if (!q || busy) return; setSaid(''); const x = readOrder(g, q, (id) => PERSON[id]!.name); const n = (reply?.n ?? 0) + 1; if (!x) { sfx('page'); setReply({ q, text: '「すまん、どの品をどうするのか、もう一度たのむ」', n }); return; } sfx('scheme'); const name = weaponName(x.w); setSide(isWear(x.w) ? 'wear' : 'arms'); setOpen(x.w.id); setWant(x.k); setReply({ q, n, text: x.unknown ? `「${name}だな。だが、その魔法は魔導書にないぞ」` : x.k && runesOf(x.w).some((r) => r.k === x.k) ? `「${name}には、もう「${nameOfRecipe(RECIPE[x.k]!)}」が宿っている」` : x.k ? `「${name}に「${nameOfRecipe(RECIPE[x.k]!)}」だな」` : `「${name}を${{ imbue: '魔法の品に', boost: '強める', peel: 'はがす', move: '移す', melt: 'とかす', forge: '鍛える', retune: '打ち直す', carve: '刻む', repair: '直す', sell: '売る' }[x.job]}んだな」`.replace('魔法の品にんだな', '魔法の品にするんだな') }); };
  const [open, setOpen] = useState<number | null>(null); const [side, setSide] = useState<'arms' | 'wear'>('arms'); const list = [...(side === 'arms' ? g.weapons : g.wears)].sort((a, b) => Number(!owner(g, a.id)) - Number(!owner(g, b.id)) || b.rar - a.rar); const junk = [...spare(g), ...spareWear(g)].filter((w) => w.rar === 0); const sum = junk.reduce((n, w) => n + worthOf(g, w.id), 0);
  return <><p className="hint strong">{townName(g.at)}の鍛冶：{{ forge: '鍛えるのが3割引き', retune: '打ち直しが3割引き', carve: '刻むのが3割引き', repair: '直すのが3割引き' }[TOWN[g.at]!.smith]}　刻印「{TOWN[g.at]!.seal}」</p>
    <form className="free" onSubmit={(e) => { e.preventDefault(); ask(); }}><input value={said} onChange={(e) => setSaid(e.target.value)} placeholder="鍛冶屋への頼みを自由に書く" maxLength={60} aria-label="鍛冶屋への頼み" enterKeyHint="send" /><button type="submit" disabled={!said.trim() || busy} aria-label="伝える"><Icon n="send" /></button></form>{reply && <div className="chat inn-word" key={reply.n}><div className="reply" aria-live="polite"><p className="you">{reply.q}</p><p>{reply.text}</p></div></div>}
    <div className="seg"><button className={side === 'arms' ? 'on' : ''} onClick={() => { sfx('tap'); setSide('arms'); }}>武器<small>{g.weapons.length}</small></button><button className={side === 'wear' ? 'on' : ''} onClick={() => { sfx('tap'); setSide('wear'); }}>防具と飾り<small>{g.wears.length}</small></button></div>
    {junk.length > 1 && <button className="row" onClick={() => { junk.forEach((w) => sell(g, w.id)); deal(true, `並の予備${junk.length}つが${sum}で売れた`); }}><span><b>並の予備をまとめて売る</b><small>だれも身につけていない並の品 {junk.length}つ</small></span><em>+{sum}</em></button>}
    {!list.length && <p className="hint">まだ持っていません。</p>}
    {list.map((w) => { const o = owner(g, w.id); const fix = isWear(w) ? 0 : repairCost(g, w.id); const on = open === w.id; return <div key={w.id} ref={on ? card : undefined} className={`smith ${on ? 'open' : ''}`}><button className="smith-top" aria-expanded={on} onClick={() => { sfx('tap'); setWant(null); setReply(null); setSure(null); setOpen(on ? null : w.id); }}><GearMark w={w} /><GearText w={w} extra={`　${o ? PERSON[o]!.name : '予備'}`} />{!isWear(w) && <Bar v={w.dur} max={w.top} cls={w.dur < w.top * 0.3 ? 'low' : ''} />}</button>
      {(on || fix > 0) && <div className="row3">{!isWear(w) && <button className="btn" disabled={!fix} onClick={() => deal(repair(g, w.id), `${weaponName(w)}を直した`)}>{fix ? <>直す<small>{fix}</small></> : '傷なし'}</button>}{on && <><button className="btn" disabled={w.plus >= forgeTop(g)} onClick={() => deal(forge(g, w.id), `${weaponName(w)}になった`)}>{w.plus >= forgeTop(g) ? '最高' : <>鍛える<small>{forgeCost(g, w.id)}</small></>}</button><button className="btn" onClick={() => deal(reforge(g, w.id), `${weaponName(w)}に生まれ変わった`)}>打ち直す<small>{retuneCost(g, w.id)}</small></button><button className="btn" disabled={w.rar >= RAR_MAX} onClick={() => { const m = carve(g, w.id); deal(!!m, m ? `${modText(m)}　を刻んだ` : ''); }}>{w.rar >= RAR_MAX ? '伝説' : <>刻む<small>{engraveCost(g, w.id)}</small></>}</button>{!o && <button className="btn" onClick={() => { const n = worthOf(g, w.id); sell(g, w.id); deal(true, `${n}で売れた`); }}>売る<small>+{worthOf(g, w.id)}</small></button>}</>}</div>}{on && !o && <button className="btn melt" onClick={() => { if ((w.rar >= 2 || w.plus > 1 || w.runes) && sure !== w.id) { sfx('tap'); setSure(w.id); return; } setSure(null); const t = moteText(melted(g, w)); const n = weaponName(w); if (!melt(g, w)) return; tally('melt'); honors(); deal(true, `${n}をとかした　${t}`); }}>{sure === w.id ? '本当にとかす' : 'とかす'}<small>{moteText(melted(g, w))}</small></button>}{on && <Runes key={`${w.id}${want ?? ''}${reply?.n ?? 0}`} g={g} w={w} busy={busy} want={want} />}{on && <Brand g={g} wid={w.id} />}</div>; })}</>;
}

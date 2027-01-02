import { lawMark } from '../saga/laws';
import { ELITES } from '../saga/elites';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Game, ItemId, Mat } from '../saga/types';
import * as T from '../saga/trip';
import * as R from '../saga/ways';
import { JOBS, jobsNow } from '../saga/squad';
import * as L from '../saga/parley';
import * as N from '../saga/noise';
import * as Z from '../saga/snipe';
import { aloft, hurtOf, sapsOf } from '../saga/edge';
import { answers, traitsOfFoe } from '../saga/traits';
import { odds } from '../saga/odds';
import { AIL } from '../saga/fight';
import * as M from '../saga/spells';
import { crewNow } from '../saga/band';
import { chestHands, tricks } from '../saga/hands';
import { BLOCK, KINDS } from '../saga/kinds';
import { FOES } from '../saga/foes';
import { BOON, CELL } from '../saga/cells';
import { WORKS } from '../saga/works';
import { gearPrice, price } from '../saga/game';
import { MEAL, fresh as uneaten, perkText } from '../saga/bento';
import { ideas } from '../gm/deeds';
import { Books } from './Learn';
import { ITEMS, ITEM_IDS, MATS, MAT_FROM } from '../saga/goods';
import { nameOf } from '../saga/people';
import { neighbors } from '../saga/board';
import { sheetOf } from '../saga/grow';
import { stage } from '../three/stage';
import { BoardView } from '../three/boardView';
import { bump, keep, say, toast, useUI, views } from '../play/store';
import * as P from '../play/field';
import { sfx } from '../audio/sfx';
import { Face, Icon, Level, Mark, Sheet, Who, useInset } from './bits';
import { MemberSheet } from './Member';
import { MenuButton } from './Menu';
import { GearRow } from './Gear';
import { XpBar } from './River';
import { CurioRow } from './Curio';
import { present } from '../saga/crew';
import { trace } from '../play/fame';
import { known } from '../play/unveil';

interface Deed { small?: boolean; id: string; name: string; check?: T.Check; note?: string; hot?: boolean; run: () => void }
/** いまのマスでできること。その場だけの行動を先に並べる */
function deeds(g: Game, shop: () => void): Deed[] {
  const t = g.trip!; const c = T.here(t); const out: Deed[] = []; const b = c.chest;
  if (b && !b.open && b.price) { const c = T.nabCheck(g); out.push({ id: 'pay', name: '払って開ける', note: `お金 ${b.price}`, hot: true, run: () => void P.doBuyBox() }, { id: 'nab', name: 'かっぱらう', check: c, hot: true, run: () => void P.doNabBox() }); }
  if (b && !b.open && !b.price) { if (!b.locked) out.push({ id: 'open', name: '宝箱を開ける', note: b.read ? (b.trap ? '罠がある' : '罠はない') : '罠があるかも', hot: true, run: () => void P.doChest('open') }); if (b.locked) out.push({ id: 'lock', name: '錠を開ける', check: T.chestCheck(g, 'lock'), hot: true, run: () => void P.doChest('lock') }); if (!b.read || b.trap) out.push({ id: 'trap', name: '箱の罠を外す', check: T.chestCheck(g, 'trap'), hot: true, run: () => void P.doChest('trap') }); if (!b.read) out.push({ id: 'look', name: '中身を見きわめる', check: T.chestCheck(g, 'look'), hot: true, run: () => void P.doChest('look') }); if (b.locked) out.push({ id: 'smash', name: 'たたき割る', check: T.chestCheck(g, 'smash'), hot: true, run: () => void P.doChest('smash') }); for (const h of chestHands(g)) out.push({ id: `h${h.id}`, name: h.name, check: h.check, run: () => void P.doChestHand(h) }); }
  for (const x of P.nearBlocks(g)) if (T.rideOver(t, x)) out.push({ id: `b${x.id}`, name: `${T.riding(t)!.name}で越える`, note: `${BLOCK[x.block!.type].name}の先へ`, hot: true, run: () => P.tapCell(x.id) }); else { const on = x.block!.type; const n = R.openWays(g, on).length; const boat = on === 'water' && R.boatReady(g); out.push({ id: `b${x.id}`, name: boat ? '舟で川を渡る' : `${BLOCK[on].name}を越える`, note: boat ? '判定なしで渡れる' : n ? `使える手 ${n}つ` : '合うスキルがない', hot: true, run: () => (boat ? void P.rowOver(x.id) : P.openRiver(x.id)) }); }
  if (T.canLight(t)) out.push({ id: 'lit', name: '灯をともす', note: T.shutDoor(t) ? `奥の扉まで、あと${T.shutDoor(t)}つ` : 'まわりが見えるようになる', hot: true, run: () => void P.doLight() });
  if (c.kind === 'engine' && !c.done) out.push({ id: 'fix', name: '装置を直す', check: T.engineCheck(g), hot: true, run: () => void P.doFix() });
  if (T.nearDoor(t)) out.push({ id: 'pry', name: '奥の扉をこじ開ける', check: T.doorCheck(g), hot: true, run: () => void P.doPry() });
  const trap = P.nearTrap(g); if (trap) out.push({ id: 'dis', name: `${trap.name}を外す`, check: T.disarmCheck(g, t.cells[trap.id]!.trap!), hot: true, run: () => void P.doDisarm(trap.id) });
  if (c.kind === 'shop') out.push({ id: 'shop', name: '品物を見る', note: 'ターンはすぎない', hot: true, run: shop }); for (const q of P.quicks(g)) out.push({ id: `q${q.name}`, name: q.name, check: q.check, hot: true, run: () => void P.doQuick(q) });
  const own = M.schools(g); if (own.length) { const n = own.reduce((s, el) => s + M.aims(g, el).length, 0); if (n) out.push({ id: 'cast', name: '魔法を使う', note: `${own.map((el) => M.elemName(el)).join('・')}　ねらえるマス${n}`, run: () => P.startCast() }); }
  if (known(g, 'snipe') && Z.marks(g).length) out.push({ id: 'snipe', name: '遠くから狙い撃つ', note: `ねらえる敵 ${Z.marks(g).length}組`, run: P.startSnipe });
  if (known(g, 'toss') && N.farthest(g) && N.inSight(t).length) out.push({ id: 'toss', name: '石を投げて気をそらす', note: t.noise ? `いまの音は、あと${t.noise.left}ターン` : `${N.farthest(g)}枚先までとどく`, run: P.startToss });
  const spring = c.kind === 'spring' && !c.done; const camp = c.kind === 'camp' && !c.done; if (spring || camp) out.push({ id: 'rest', name: spring ? 'わき水で休む' : '火をおこして休む', note: spring ? 'HP大回復 LP+1' : 'HP大回復と、温かい食事', hot: true, run: () => void P.doRest() });
  return out;
}
/** どこでもできること */
function basics(g: Game): Deed[] {
  const c = T.here(g.trip!); const big = (c.kind === 'spring' || c.kind === 'camp') && !c.done; return [...(big ? [] : [{ id: 'rest', small: true, name: '休む', note: 'HP少し回復', run: () => void P.doRest() }]), { id: 'scout', small: true, name: '調べる', check: T.scoutCheck(g), run: () => void P.doScout() }, { id: 'aid', small: true, name: '手当て', check: T.aidCheck(g), run: () => void P.doAid() }, ...(g.trip!.away ? [{ id: 'back', small: true, name: '呼びもどす', note: `別働隊 あと${g.trip!.away.left}`, run: () => void P.callBack() }] : known(g, 'part') && T.alive(g).length > 1 && !g.trip!.band ? [{ id: 'part', small: true, name: '隊を分ける', note: '二手に進む', run: () => P.openSquad() }] : [])];
}
const DeedButton = ({ d, off }: { d: Deed; off: boolean }) => <button className={`deed ${d.hot ? 'hot' : ''} ${d.small ? 'small' : ''}`} disabled={off} onClick={d.run}>{d.check && !d.small && <Mark k={d.check.kind} size={26} />}<span><b>{d.name}</b><small>{d.check ? (d.small ? `成功の目 ${d.check.rate}%` : `${nameOf(d.check.who)}　${KINDS[d.check.kind].name}`) : d.note}</small></span>{d.check && !d.small && <em className={d.check.rate < 40 ? 'low' : d.check.rate >= 65 ? 'high' : ''}>{d.check.rate}<small>%</small></em>}</button>;

export function FreeText({ hint, off }: { hint: string; off: boolean }) {
  const { thinking } = useUI(); const [s, setS] = useState('');
  return <form className="free" onSubmit={(e) => { e.preventDefault(); if (off || !s.trim()) return; (document.activeElement as HTMLElement | null)?.blur(); void P.ponder(s); setS(''); }}><input value={s} onChange={(e) => setS(e.target.value)} placeholder={thinking ? 'GMが考えています……' : hint} maxLength={120} disabled={thinking} aria-label="自由な行動" enterKeyHint="send" /><button type="submit" disabled={off || !s.trim()} aria-label="行動する"><Icon n="send" /></button></form>;
}

/** 書き方の例。押すと、そのままGMに見立てを頼む */
function Ideas({ g, off }: { g: Game; off: boolean }) {
  const t = g.trip!; const k = T.meeting(t); const [n, setN] = useState(0); const key = `${t.at}:${k?.id ?? 0}:${t.turn}`; useEffect(() => setN(0), [key]); const all = ideas(g, k, 12); const list = Array.from({ length: Math.min(3, all.length) }, (_, i) => all[(n * 3 + i) % all.length]!);
  return <div className="ideas"><button className="more" onClick={() => { sfx('tap'); setN(n + 1); }} aria-label="ほかの例を見る">ほかの例</button>{list.map((s) => <button key={s} disabled={off} onClick={() => void P.ponder(s)}>{s}</button>)}</div>;
}
/** 続いている効き目 */
const Boons = ({ g }: { g: Game }) => { const b = g.trip!.boons; const works = g.trip!.works ?? []; const meal = g.bento?.eaten && g.bento.left > 0 ? g.bento : null; const law = lawMark(g.trip!); return b.length + works.length || meal || law ? <ul className="boons">{law && <li className="law"><b>{law.name}</b>{law.v && <em>{law.v}</em>}</li>}{meal && <li style={{ '--c': '#f08aa4' } as React.CSSProperties} title={perkText(meal)}><b>お弁当</b><em>{meal.left}回</em></li>}{works.map((w) => <li key={`w${w.at}`} style={{ '--c': w.lv ? WORKS[w.id].color : '#6a6472' } as React.CSSProperties} title={WORKS[w.id].desc}><b>{w.name}</b>{w.lv > 1 && `${w.lv}段`}<em>あと{w.wait}</em></li>)}{b.map((x) => <li key={x.id} style={{ '--c': BOON[x.id].color } as React.CSSProperties} title={BOON[x.id].desc}><b>{BOON[x.id].name}</b>{x.name !== BOON[x.id].name && x.name}<em>{x.left}{BOON[x.id].unit}</em></li>)}</ul> : null; };
/** いま立っているマス */
function Where({ g }: { g: Game }) { const c = T.here(g.trip!); const d = CELL[c.kind]; const plain = c.done && c.kind !== 'start'; return <p className={`where ${plain ? '' : d.tone}`}><b>{d.name}</b>{c.kind !== 'start' && <Level n={c.lv} />}<small>{plain ? 'もう済んだ' : c.chest?.price ? '値札がついている' : d.desc}</small></p>; }
function Shop({ g, onClose }: { g: Game; onClose: () => void }) {
  const row = (id: ItemId, name: string, desc: string) => <button key={id} className="row" onClick={() => P.shopBuy(id, name)}><span><b>{name}</b><small>{desc}</small></span><em className={g.gold < price(g, id) ? 'no' : ''}>{price(g, id)}</em></button>;
  return <Sheet title={<><small>お金 {g.gold}</small>行商人の荷</>} onClose={onClose}>{ITEM_IDS.map((i) => row(i, ITEMS[i].name, `${ITEMS[i].desc}　持っている数 ${g.bag[i]}`))}{g.stock.filter((_, i) => i % 2 === 0).map((w) => <GearRow key={w.id} w={w} onClick={() => P.shopGear(w)} right={<span className={g.gold < gearPrice(g, w) ? 'no' : ''}>{gearPrice(g, w)}</span>} />)}</Sheet>;
}

export function Field({ onMenu }: { onMenu: () => void }) {
  const st = useUI(); const g = st.game!; const t = g.trip!; const root = useRef<HTMLDivElement>(null); const tags = useRef<HTMLDivElement>(null); const top = useRef<HTMLDivElement>(null); const foot = useRef<HTMLDivElement>(null); const [wide, setWide] = useState(false); const [bag, setBag] = useState(false); const [who, setWho] = useState<string | null>(null); const [shop, setShop] = useState(false); const [meal, setMeal] = useState(false);
  useEffect(() => { const v = new BoardView(tags.current!, root.current!); views.board = v; v.onTap = (id) => { setWide(false); v.setWide(0); P.tapCell(id); }; v.sync(g.trip!, ...P.leads(g)); stage.show(root.current!, v); void P.resume(); return () => { views.board = null; stage.hide(v); }; }, []); // eslint-disable-line
  useInset(top, foot, (a, b) => views.board?.inset(a, b));
  const aiming = !!st.cast || st.toss || st.snipe; useEffect(() => { if (aiming) { views.board?.setWide(0.55); setWide(false); } else views.board?.setWide(0); }, [aiming]);
  const meet = T.meeting(t); const free = !st.busy && !st.event && !st.over && !st.propose && !st.river && !st.squad && !st.parley && !t.draft; useEffect(() => { views.board?.setPicks(st.cast && free ? M.aims(g, st.cast.el, st.cast.only).map((a) => a.cell) : st.snipe && free ? Z.marks(g).map((k) => k.at) : st.toss && free ? N.targets(g) : free && !meet ? neighbors(t.cells, T.here(t)).filter((c) => c.seen).map((c) => c.id) : [], st.cast ? M.SPELL_COLOR[st.cast.el][0] : st.snipe ? '#ff9a7a' : st.toss ? '#8fd0ff' : undefined); });
  useEffect(() => { if (!free || meet) return; const w = window.setTimeout(() => void trace(), 600); return () => window.clearTimeout(w); }, [free, meet, t.turn]);
  const left = T.left(t); const need = t.tale.goal.need;
  return (
    <div className="screen field" ref={root}><div className="tags" ref={tags} />
      <div className="hud field-hud" ref={top}><div className="hud-row"><div><small>{t.tale.title}</small><h2>{t.tale.goal.text}{need && t.tale.goal.kind === 'gather' ? `（${t.got}/${need}）` : ''}</h2></div><button className="ico" onClick={() => { sfx('tap'); views.board?.setWide(wide ? 0 : 1); setWide(!wide); }} aria-label={wide ? '近くを見る' : '全体を見る'}><Icon n={wide ? 'in' : 'map'} /></button><MenuButton g={g} onClick={onMenu} /></div>
        <div className={`clock ${left <= 6 ? 'low' : ''}`}><span className="bar"><i style={{ width: `${(left / t.tale.turns) * 100}%` }} /></span>{g.run && left <= 0 ? <b className="dusk">闇がせまる</b> : <b>あと{left}<small>ターン</small></b>}</div>{g.run && <CurioRow ids={g.run.curios} spent={g.run.spent} />}{t.door && <p className={`door-line ${T.shutDoor(t) ? '' : 'open'}`}><span>{Array.from({ length: t.door.need }, (_, i) => <i key={i} className={i < t.door!.lit ? 'on' : ''} />)}</span>{T.shutDoor(t) ? `奥の扉　消えた灯 あと${T.shutDoor(t)}つ` : '奥の扉はひらいた'}</p>}<XpBar g={g} /><Boons g={g} /></div>
      <div className="foot" ref={foot}>
        
        {st.note && <p key={st.note.key} className={`note ${st.note.tone}`} role="status">{st.note.text}</p>}
        <div className="crewline">{g.party.map((id) => <Who key={id} m={g.members[id]!} away={!present(t, id)} onClick={() => { sfx('tap'); setWho(id); }} />)}<div className={`packs ${uneaten(g) ? 'two' : ''}`}>{uneaten(g) && <button className="bagbtn meal" onClick={() => { sfx('tap'); setMeal(true); }}>お弁当</button>}<button className="bagbtn" onClick={() => { sfx('tap'); setBag(true); }}>道具<small>{ITEM_IDS.reduce((s, i) => s + g.bag[i], 0)}</small></button></div></div>
        {t.band && !meet && <Bands g={g} off={!free} />}
        {st.cast && !meet ? <Casting g={g} off={!free} /> : st.snipe && !meet ? <div className="tossing"><p><b>どの敵をねらいますか</b></p><button className="btn" onClick={P.stopSnipe}>やめる</button></div> : st.toss ? <div className="tossing"><p><b>どのマスへ投げますか</b></p><button className="btn" onClick={P.stopToss}>やめる</button></div> : meet ? <Meet g={g} off={!free} /> : <><Where g={g} /><div className="deeds">{deeds(g, () => { sfx('page'); setShop(true); }).map((d) => <DeedButton key={d.id} d={d} off={!free} />)}</div><div className="deeds basics">{basics(g).map((d) => <DeedButton key={d.id} d={d} off={!free} />)}</div><Ideas g={g} off={!free} /><FreeText hint="思いついたことを何でも書く" off={!free} /></>}
      </div>
      {shop && <Shop g={g} onClose={() => setShop(false)} />}{bag && <Bag g={g} onClose={() => setBag(false)} />}{meal && <Lunch g={g} off={!free} onClose={() => setMeal(false)} />}{who && <MemberSheet g={g} id={who} go={setWho} onClose={() => setWho(null)} />}
    </div>
  );
}
/** 盤の魔法。属性を選び、光ったマスか、並んだ使い道を押す */
function Casting({ g, off }: { g: Game; off: boolean }) {
  const c = useUI().cast!; const own = M.schools(g); const list = M.aims(g, c.el, c.only); const t = g.trip!; const where = (id: number) => { const x = t.cells[id]!; return !x.seen ? '伏せたマス' : t.tokens.some((k) => k.at === id && T.shown(t, k)) && ['scorch', 'stun', 'hold', 'push', 'wall', 'kfire', 'kstun', 'kchill', 'kgas', 'kcrack'].includes(list.find((a) => a.cell === id)!.use.id) ? FOES[t.tokens.find((k) => k.at === id)!.foes[0]!]!.name : x.block ? BLOCK[x.block.type].name : CELL[x.kind].name; };
  return <div className="casting"><header><b>どの魔法を、どこへ</b><small>1ターンと、唱えた者のHP{M.tollOf(g, c.el)}を使います</small><button className="btn" onClick={P.stopCast}>やめる</button></header>
    <div className="schools">{own.map((el) => { const n = M.aims(g, el).length; return <button key={el} className={c.el === el ? 'on' : ''} style={{ '--c': M.SPELL_COLOR[el][0] } as React.CSSProperties} onClick={() => P.startCast(el)}><Mark k={el} size={24} /><b>{M.elemName(el)}</b><small>{n}</small></button>; })}</div>
    <div className="uses">{list.length ? list.slice(0, 14).map((a) => <button key={a.cell} className="use" disabled={off} onMouseEnter={() => views.board?.point(a.cell)} onClick={() => void P.castAt(a.cell)}><span><b>{a.use.name}</b><small>{where(a.cell)}　{a.use.gives}</small></span><em className={a.check.rate < 40 ? 'low' : a.check.rate >= 65 ? 'high' : ''}>{a.check.rate}<small>%</small></em></button>) : <p className="hint">いまとどく所に、この魔法で変えられる物がありません。</p>}</div></div>;
}
/** 2つの隊のうち、どちらを動かしているか */
function Bands({ g, off }: { g: Game; off: boolean }) {
  const b = g.trip!.band!; const line = (ids: string[]) => ids.map(nameOf).join('・'); return <div className="bands"><span><small>いま動かす隊</small><b>{line(crewNow(g))}</b></span><button className="btn" disabled={off} onClick={P.switchBand}><small>{b.hold ? '待っている' : b.owe > 0 ? `あと${b.owe}ターン動けない` : '入れかえる'}</small>{line(b.who)}</button><button className={`btn ${b.hold ? 'on' : ''}`} disabled={off} aria-pressed={!!b.hold} onClick={P.holdBand}>{b.hold ? '待たせ中' : '待たせる'}</button></div>;
}
function Meet({ g, off }: { g: Game; off: boolean }) {
  const t = g.trip!; const k = T.meeting(t)!; const d = T.meetDiff(g, k); const ahead = t.split; const names = [...new Set(k.foes)].map((f) => { const n = k.foes.filter((x) => x === f).length; return FOES[f]!.name + (n > 1 ? `×${n}` : ''); }).join('、'); const more = tricks(g); const part = known(g, 'part') && !ahead && T.alive(g).length > 1; const [all, setAll] = useState(false); const elite = k.elite ? ELITES[k.elite] : null; const show = all ? more : more.slice(0, part ? 3 : 4); const sneak = T.check(g, 'sneak', d, ''); const talk = L.talkCheck(g, k, d, ''); const pal = L.mark1(g, k); const deaf = L.deaf(g, k, pal); const woo = deaf ? null : L.pitches(g, k, pal)[0]; const see = useMemo(() => odds(g), [k.id, t.turn, k.hurt, t.away, t.split, g.bento?.left]); const cut = Math.round(hurtOf(k) * 100); const edge = [...(cut ? [`敵のHP-${cut}%`] : []), ...sapsOf(k).map((a) => `敵が${AIL[a].name}`), ...(aloft(t) ? ['空から襲う'] : []), ...(t.edge === 'ally' ? ['先手'] : t.edge === 'foe' ? ['敵が先手'] : [])]; const kinds = [...new Map(k.foes.flatMap(traitsOfFoe).map((x) => [x.id, x])).values()];
  return (
    <div className="meet"><header>{[...new Set(k.foes)].slice(0, 3).map((f) => <Face key={f} id={f} size={44} />)}<div><small>{k.boss ? '目的の相手' : elite ? 'エリートの敵と出会った' : '敵と出会った'}</small><h2>{names}</h2>{elite && <small className="elite">{elite.name}の者が率いている：{elite.desc}。倒せば必ず良い品が手に入る</small>}</div><span className={`odds-tag ${see.tone}`}><small>勝算</small><b>{see.name}</b></span></header>
      {edge.length > 0 && <p className="edge-row">{edge.map((x) => <i key={x}>{x}</i>)}</p>}{kinds.length > 0 && <ul className="trait-row">{kinds.map((x) => <li key={x.id} className={answers(g, x) ? 'ok' : ''}><b>{x.name}</b><span>{x.what}</span><small>{x.how}</small></li>)}</ul>}
      {ahead && <p className="ahead">ここにいるのは<b>{ahead.map(nameOf).join('と')}</b>だけ。ほかの者は、まだ追いついていない。</p>}{t.away && <p className="ahead"><b>{t.away.who.map(nameOf).join('と')}</b>は別働隊に出ていて、戦えない。</p>}
      {t.rally && <p className="ahead good"><b>{t.rally.map(nameOf).join('と')}</b>が駆けつけ、挟みうちになった。こちらが先に動く。</p>}
      
      <div className="deeds"><button className="deed fight" disabled={off} onClick={() => void P.fight()}><span><b>戦う</b><small>{k.boss ? '準備はいいですか' : `手ごわさ ${Math.max(...k.foes.map((f) => FOES[f]!.rank))}`}</small></span></button>
        {!k.boss && <DeedButton off={off} d={{ id: 's', name: 'やりすごす', check: sneak, run: () => void P.slip('sneak') }} />}{!k.boss && T.talkative(k) && <DeedButton off={off} d={{ id: 't', name: k.foes.every((f) => FOES[f]!.sort === 'beast') ? 'なだめる' : '話をつける', check: talk, run: () => void P.slip('talk') }} />}{k.boss && !ahead && <DeedButton off={off} d={{ id: 'b', name: '引き返す', note: '戦わずに下がる', run: () => void P.stepBack() }} />}{!k.boss && g.bag.smoke > 0 && <DeedButton off={off} d={{ id: 'k', name: 'けむり玉を投げる', note: `必ず離れる　残り${g.bag.smoke}`, run: () => void P.smoke() }} />}
        {known(g, 'sway') && <DeedButton off={off || !!deaf} d={{ id: 'j', name: '仲間に誘う', check: woo?.check, note: deaf ?? '', run: () => P.openParley() }} />}{part && <DeedButton off={off} d={{ id: 'p', name: '隊を分ける', note: jobsNow(g).map((j) => (j === 'pincer' ? '挟みうち' : JOBS[j].id === 'decoy' ? 'おとり' : '')).join('・'), run: () => P.openSquad() }} />}{show.map((x) => <DeedButton key={x.id} off={off} d={{ id: x.id, name: x.name, check: x.check, run: () => void P.doTrick(x.choice, x.check) }} />)}</div>{more.length > show.length && <button className="link" onClick={() => { sfx('tap'); setAll(true); }}>ほかの手も見る（{more.length - show.length}）</button>}
      <Ideas g={g} off={off} /><FreeText hint={k.boss ? '先手を取る工夫を書く' : 'どう切り抜けるか、自由に書く'} off={off} /></div>
  );
}
/** 敵を仲間に誘う画面。だれが話すかで、成功の目が変わる */
export function Parley() {
  const st = useUI(); const g = st.game!; const k = T.meeting(g.trip!); const [foe, setFoe] = useState(st.parley!.foe); const [gift, setGift] = useState(st.parley!.gift); const why = k ? L.deaf(g, k, foe) : ''; const list = k && !why ? L.pitches(g, k, foe, gift) : []; const [who, setWho] = useState<string | null>(null); if (!k) return null; const p = list.find((x) => x.who === who) ?? list[0]; const f = FOES[foe]!; const o = L.offerFor(foe); const can = L.canOffer(g, foe); const sides = [...new Set(k.foes)];
  return <Sheet title={<><small>戦わずに</small>仲間に誘う</>} onClose={P.closeParley} cls="river">
    {sides.length > 1 && <div className="seg">{sides.map((x) => <button key={x} className={x === foe ? 'on' : ''} onClick={() => { sfx('tap'); setFoe(x); setGift(false); setWho(null); }}>{FOES[x]!.name}</button>)}</div>}
    <p className="judge"><Face id={foe} size={52} /><span><b>{f.name}</b>{L.KIN[foe] && !why ? `　${L.KIN[foe]!.skills.map((x) => KINDS[x].name).join('・')}が得意` : ''}<small>{why ? '' : `${L.skillWords(foe)}のスキルで話が通じる`}</small></span></p>
    {why || !p ? <><p className="ahead"><b>誘えません。</b>{why || '力の差がありすぎて、相手にされない'}。</p></> : <>
      <div className="ways">{list.map((x) => <button key={x.who} className={`way ${x === p ? 'on' : ''}`} aria-pressed={x === p} onClick={() => { sfx('tap'); setWho(x.who); }}><Face id={x.who} size={38} /><span><b>{nameOf(x.who)}</b><small>{x.raw ? `${L.skillWords(foe)}のスキルがない` : KINDS[x.check.kind].name}</small></span><em className={x.check.rate < 40 ? 'low' : x.check.rate >= 65 ? 'high' : ''}>{x.check.rate}<small>%</small></em></button>)}</div>
      <ul className="why">{p.bits.map((b) => <li key={b.text} className={b.n > 0 ? 'bad' : 'good'}><b>{b.n > 0 ? '難' : '易'}</b>{b.text}</li>)}</ul>
      {o && <button className={`row ${gift ? 'on' : ''}`} disabled={!can} aria-pressed={gift} onClick={() => { sfx('tap'); setGift(!gift); }}><span><b>{o === 'food' ? '食べ物をわたす' : '支度金をわたす'}</b><small>{o === 'food' ? `食材1（手持ち${g.bag.food}）` : `お金${L.offerCost(foe)}（手持ち${g.gold}）`}　断られても返ってこない</small></span><em>{gift ? 'わたす' : can ? 'わたさない' : '足りない'}</em></button>}
      
      <div className="go"><button className="btn main" disabled={st.busy} onClick={() => { sfx('confirm'); void P.persuade(foe, p, gift); }}><b>{nameOf(p.who)}が誘う</b><small>成功の目 {p.check.rate}%</small></button></div></>}
    <button className="btn ghost" onClick={P.closeParley}>やめておく</button></Sheet>;
}
/** 伴侶のお弁当 */
function Lunch({ g, off, onClose }: { g: Game; off: boolean; onClose: () => void }) {
  const b = uneaten(g); if (!b) return null;
  return <Sheet title={<><small>{b.name}のお弁当</small>{b.dish}</>} onClose={onClose}><div className="said">{g.members[b.by] && <Face id={b.by} size={48} />}<p><b>{b.name}</b>「{b.say}」</p></div>
    <dl className="defs"><div><dt>体力</dt><dd>全員のHPがすべてもどる。LP+{MEAL.lp}</dd></div><div><dt>{MEAL.fights}回の戦い</dt><dd>{perkText(b)}</dd></div></dl>
    <button className="btn main wide" disabled={off} onClick={() => { onClose(); void P.eatMeal(); }}><b>みんなで食べる</b></button></Sheet>;
}
function Bag({ g, onClose }: { g: Game; onClose: () => void }) {
  const [it, setIt] = useState<ItemId>('salve'); const use = (id: string) => { const n = T.useItem(g, it, id); if (!n) { sfx('cancel'); toast('いまは使う必要がありません'); return; } sfx('heal'); say(n); toast(n.text); keep(); bump(); };
  return (
    <Sheet title="道具" onClose={onClose}><div className="seg bagseg">{ITEM_IDS.map((i) => <button key={i} className={it === i ? 'on' : ''} onClick={() => { sfx('tap'); setIt(i); }}>{ITEMS[i].name}<small>{g.bag[i]}</small></button>)}</div><p>{ITEMS[it].desc}</p>
      {it === 'smoke' ? <p className="hint">敵と出会ったときに使えます。</p> : (MATS as ItemId[]).includes(it) ? <p className="hint">{MAT_FROM[it as Mat]}店や宝箱にもあります。</p> : g.party.map((id) => { const m = g.members[id]!; const s = sheetOf(m); return <button key={id} className="row" disabled={!g.bag[it]} onClick={() => use(id)}><Face id={id} size={38} /><span><b>{nameOf(id)}</b><small>HP {Math.round(m.hp)}/{s.max}　LP {m.lp}/{s.maxLp}</small></span><em>使う</em></button>; })}<Books g={g} /></Sheet>
  );
}
/** 物語の途中の出来事 */
export function EventCard() {
  const st = useUI(); const g = st.game!; const e = st.event!; const off = st.busy || !!st.propose;
  return (
    <div className="veil low"><div className="sheet event" role="dialog" aria-modal="true" aria-label={e.it.title}><header><h2>{e.cell === null && !e.result && <small>行いの続き</small>}{e.it.title}</h2></header><div className="sheet-body">
      {e.result ? <><p className={`result ${e.result.tone}`}>{e.result.text.split('\n').map((x, i) => <span key={i} className={i ? 'gain' : ''}>{x}</span>)}</p><button className="btn main" disabled={st.busy} onClick={() => { sfx('tap'); void P.closeEvent(); }}><b>{e.result.next ? 'その続きを見る' : '先へ進む'}</b></button></>
        : <><div className="lines">{e.it.lines.map(([w, x], i) => (w ? <div key={i} className="said"><Face id={w} size={40} /><p><b>{nameOf(w)}</b>{x}</p></div> : <p key={i}>{x}</p>))}</div>
          <div className="choices">{e.it.choices.map((c) => { const k = T.eventCheck(g, c); return <DeedButton key={c.label} off={off} d={{ id: c.label, name: c.label, check: k, run: () => void P.chooseEvent(c) }} />; })}</div><FreeText hint="ほかの手を自由に書く" off={off} /><button className="btn ghost" disabled={off} onClick={() => { sfx('cancel'); void P.passEvent(); }}>かかわらずに進む</button></>}
    </div></div></div>
  );
}
/** 自由に書いた行動の見立て */
export function Propose() {
  const p = useUI().propose!; const c = p.check; const g = useUI().game!; const [more, setMore] = useState(false); useEffect(() => setMore(false), [p]);
  const need = p.choice.need; const mats = T.matsOf(g, p.choice); const poor = T.lacking(g, p.choice); const has = sheetOf(g.members[c.who]!).skills[c.kind] ?? 0; const good = T.foretell(g, poor ? p.choice.crude!.good : p.choice.good); const bad = [...T.foretell(g, p.choice.bad), ...(mats.length && !poor ? ['素材をうしなう'] : [])]; const ev = !!useUI().event; const asks = (!p.sure || more) && p.options.length > 0;
  return <div className="veil low"><div className="sheet propose" role="dialog" aria-modal="true"><header><h2>{asks ? 'ねらいを教えてください' : p.ai ? 'AI-GMの裁定' : 'GMの裁定'}</h2></header><div className="sheet-body"><blockquote>{p.text}</blockquote>
    {asks ? <><div className="aims">{p.options.map((a) => <button key={a.id} className="btn" onClick={() => P.reread(a.id)}>{a.name}</button>)}</div><div className="row"><button className="btn" onClick={() => { sfx('cancel'); P.unpropose(); }}>書き直す</button>{p.sure && <button className="btn" onClick={() => { sfx('tap'); setMore(false); }}>もどる</button>}</div></>
    : <><p className="took"><span>GMの読み：<b>{p.read}</b></span>{p.options.length > 0 && <button className="link" onClick={() => { sfx('tap'); setMore(true); }}>ねらいがちがう</button>}</p>
      {need && (need.lv > 0 || mats.length > 0) && <ul className="needs">{need.lv > 0 && <li className={has >= need.lv ? 'ok' : 'no'}><b>{KINDS[c.kind].name}{need.lv}</b><small>{has >= need.lv ? `${nameOf(c.who)}は${has}` : has ? `${nameOf(c.who)}は${has}。成功しにくい` : 'もつ者がいない。まず成功しない'}</small></li>}{mats.map((m) => <li key={m.id} className={m.have >= m.need ? 'ok' : 'no'}><b>{m.name}{m.need}</b><small>{m.have >= m.need ? `手持ち${m.have}` : `手持ち${m.have}。足りない`}</small></li>)}</ul>}
      {!ev && <dl className={`fate ${poor ? 'poor' : ''}`}><dt>{poor ? '素材不足で成功すると' : 'うまくいくと'}</dt><dd>{good.join('、') || (poor ? '役に立たない、ひどいものができる' : '話が進む')}</dd><dt className="ng">大失敗すると</dt><dd>{bad.join('、') || '何も起きない'}</dd></dl>}
      <p className="judge"><Face id={c.who} size={46} /><span><b>{nameOf(c.who)}</b>が<b>{KINDS[c.kind].name}</b>で挑みます。<small>成功の目 {c.rate}%　むずかしさ {c.diff}</small></span><Mark k={c.kind} size={34} /></p><div className="row"><button className="btn" onClick={() => { sfx('cancel'); P.unpropose(); }}>書き直す</button><button className="btn main" onClick={() => { sfx('confirm'); void P.tryIt(); }}><b>やってみる</b></button></div></>}
  </div></div></div>;
}

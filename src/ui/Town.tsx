import { useEffect, useRef, useState } from 'react';
import type { Game } from '../saga/types';
import { ITEMS, ITEM_IDS } from '../saga/goods';
import { KINDS } from '../saga/kinds';
import { PERSON } from '../saga/people';
import { taught } from '../saga/learn';
import { Books } from './Learn';
import { PARTY, bookPrice, buyBook, buy, buyGear, carve, discount, dismiss, engraveCost, forge, forgeCost, forgeTop, gearPrice, heroOf, mainTale, price, reforge, repair, repairCost, retuneCost, sell, toggleParty, townPlace, worthOf } from '../saga/game';
import { sheetOf, spare, spareWear, weaponName } from '../saga/grow';
import { RAR_MAX, isWear, modText } from '../saga/gear';
import { stage } from '../three/stage';
import { Diorama } from '../three/diorama';
import { bump, keep, set, talk, toast, useUI } from '../play/store';
import { sfx } from '../audio/sfx';
import { Bar, Face, Icon, Mark, Sheet } from './bits';
import { RANKS, keysOf, rankLock } from '../saga/rank';
import { MemberSheet } from './Member';
import { Maker } from './Maker';
import { GearMark, GearRow, GearText } from './Gear';
import { Runes } from './Rune';
import { Pic } from './glyph';
import { melt, melted, moteText, readOrder, runesOf } from '../saga/rune';
import { RECIPE, nameOfRecipe } from '../saga/weave';
import { Depths } from './Depths';
import { bestDepth } from '../saga/depths';
import { MADE_MAX, madeCost } from '../saga/make';
import { DEEDS } from '../gm/deeds';

import { Hall } from './Hall';
import { rankNow, refresh } from '../saga/game';
import { BONDS, bondsNow } from '../saga/bonds';
import { townName } from '../saga/towns';
import { TOWN } from '../saga/wares';
import { ready } from '../saga/quests';
import { honors, tally } from '../play/fame';
import { came, Trek } from './Trek';
import { Brand, Market, MapTab, QuestTab, TownShop, aimAt } from './World';
import { Voices } from './Voices';
import { Tavern } from './Tavern';
import { Lab } from './Lab';
import { askedToday, canDeep, folkOf, hasRoad } from '../saga/folk';

type Tab = 'go' | 'talk' | 'inn' | 'quest' | 'deep' | 'shop' | 'forge' | 'lab' | 'crew' | 'hall';
const TABS: [Tab, string][] = [['go', '地図'], ['talk', '会話'], ['inn', '酒場'], ['quest', '依頼'], ['deep', '百層'], ['crew', '仲間'], ['shop', '店'], ['forge', '鍛冶'], ['lab', '研究'], ['hall', '記録']];
/** メニューのしるし */
const PIC: Record<Tab, string> = { go: 'road', talk: 'talk', inn: 'moon', quest: 'lore', deep: 'skull', crew: 'party', shop: 'chest', forge: 'heavy', lab: 'orb', hall: 'ring' };
const owner = (g: Game, wid: number) => Object.values(g.members).find((m) => m.arms.includes(wid) || m.wear.includes(wid))?.id;
const deal = (ok: boolean, text: string) => { if (ok) { sfx('capture'); keep(); bump(); toast(text); } else { sfx('cancel'); toast('お金が足りません'); } };

/** 街の見た目と、仲間をつくる画面を行き来する */
export function Town(p: { onSettings: () => void; onHelp: () => void }) {
  const g = useUI().game!; const [make, setMake] = useState<{ id?: string } | null>(null); const [tab, setTab] = useState<Tab>(() => (came.floor && g.deep > 0 ? 'deep' : 'go')); return make ? <Maker id={make.id} onClose={() => { setTab('crew'); setMake(null); }} /> : <Streets {...p} tab={tab} setTab={setTab} make={(id) => { sfx('page'); setMake({ id }); }} />;
}
function Streets({ onSettings, onHelp, tab, setTab, make }: { onSettings: () => void; onHelp: () => void; tab: Tab; setTab: (t: Tab) => void; make: (id?: string) => void }) {
  const { game, busy } = useUI(); const g = game!; const [book, setBook] = useState(false); const [bye, setBye] = useState<string | null>(null); const [who, setWho] = useState<string | null>(null); const box = useRef<HTMLDivElement>(null); const place = townPlace(g); const h = heroOf(g); const main = mainTale(g); const crowd = g.party.join();
  useEffect(() => { const v = new Diorama({ up: 0.38, spread: 2.0 }); v.inset(0.16, 0.06); const list = crowd.split(','); v.show(place.id, list.map((id, i) => ({ id, x: [0, -1.05, 1.05, -1.95, 1.95][i]!, z: [0.95, 0.5, 0.5, -0.1, -0.1][i]!, turn: [0.1, 0.35, -0.3, 0.5, -0.45][i]!, size: i ? 0.76 : 0.86 })), { site: true }); stage.show(box.current!, v); return () => stage.hide(v); }, [place.id, crowd]);
  return (
    <div className="screen town">
      <div className="view town-view" ref={box}><header className="hud"><div><small>{h.title}　{main ? `第${g.chapter + 1}話` : '結びのあと'}</small><h2>{place.name}の街</h2></div><span className="gold"><small>お金</small>{g.gold}</span><button className="ico" onClick={onHelp} aria-label="あそびかた"><Icon n="help" /></button><button className="ico" onClick={onSettings} aria-label="設定"><Icon n="gear" /></button></header></div>
      <div className="town-main">
      <nav className="rail" aria-label="街のメニュー">{TABS.map(([k, n]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => { sfx('tap'); setTab(k); }}><Pic n={PIC[k]} size={21} /><span>{n}</span>{k === 'talk' && folkOf(g.at).some((f) => canDeep(g, f.id) || (f.know !== 'place' && !askedToday(g, f.id) && hasRoad(g, g.at, rankNow(g)))) && <i className="news-dot" />}{k === 'quest' && g.quests.some((q) => ready(g, q)) && <i className="news-dot" />}{k === 'crew' && bondsNow(g).length > 0 && <i className="news-dot" />}</button>)}</nav>
      <div className="town-body" key={tab}>
        {tab === 'quest' && <><QuestTab g={g} busy={busy} /><h3>急ぎの依頼</h3>{g.subs.map((t) => <Trek key={t.id} t={t} busy={busy} />)}</>}
        {tab === 'talk' && <Voices key={g.at} g={g} show={(id) => { aimAt(id); setTab('go'); }} />}
        {tab === 'inn' && <Tavern key={g.at} g={g} busy={busy} show={(id) => { aimAt(id); setTab('go'); }} />}
        {tab === 'go' && <><MapTab key={g.at} g={g} busy={busy} />{main && main.place !== g.at && <><h3>物語の続き　<small>{townName(main.place)}</small></h3><Trek t={main} main busy={busy} /></>}{!main && <p className="hint strong">物語は結ばれました。</p>}
          {!g.made.length && <button className="row call" onClick={() => make()}><span><b>自分だけの仲間をつくる</b><small>1人目は無料</small></span><em>つくる</em></button>}
          <button className="row call" onClick={() => { sfx('tap'); setTab('deep'); }}><span><b>百層の迷宮</b><small>{g.deep ? `第${g.deep}層まで踏破` : 'まだ挑んでいない'}</small></span><em>第{bestDepth(g.deep)}層へ</em></button></>}
        {tab === 'hall' && <><Hall /><button className="row" onClick={() => { sfx('page'); setBook(true); }}><span><b>行動記録</b></span><em>{g.feats.length}/{DEEDS.length + 1}</em></button></>}
        {tab === 'deep' && <Depths g={g} busy={busy} />}
        {tab === 'shop' && <><TownShop g={g} /><Market g={g} />
          {discount(g) < 1 && <p className="hint">いま{Math.round((1 - discount(g)) * 100)}%引き</p>}<h3>道具</h3>
          {ITEM_IDS.map((id) => <button key={id} className="row" onClick={() => deal(buy(g, id), `${ITEMS[id].name}を買った`)}><span><b>{ITEMS[id].name}</b><small>{ITEMS[id].desc}　持っている数 {g.bag[id]}</small></span><em className={g.gold < price(g, id) ? 'no' : ''}>{price(g, id)}</em></button>)}
          <h3>スキルブック</h3>{!g.shelf.length && <p className="hint">売り切れです。</p>}{g.shelf.map((k) => <button key={k} className="row" onClick={() => { const ok = buyBook(g, k); deal(ok, `「${KINDS[k].name}」のスキルブックを買った`); if (ok) { taught.length = 0; set({ lesson: k }); } }}><Mark k={k} size={30} /><span><b>{KINDS[k].name}</b><small>{KINDS[k].desc}</small></span><em className={g.gold < bookPrice(g) ? 'no' : ''}>{bookPrice(g)}</em></button>)}
          <h3>武器・防具・飾り</h3>{!g.stock.length && <p className="hint">売り切れです。</p>}
          {g.stock.map((w) => <GearRow key={w.id} w={w} onClick={() => deal(!!buyGear(g, w), `${weaponName(w)}を買った。仲間の画面で身につけられます`)} right={<span className={g.gold < gearPrice(g, w) ? 'no' : ''}>{gearPrice(g, w)}</span>} />)}
        </>}
        {tab === 'forge' && <Smithy key={g.at} g={g} busy={busy} />}
        {tab === 'lab' && <Lab key={g.at} g={g} busy={busy} />}
        {tab === 'crew' && <><p className="hint">旅立つ仲間　{g.party.length}/{PARTY}人</p><Books g={g} /><Bonds g={g} />
          <button className="row call" disabled={g.made.length >= MADE_MAX} onClick={() => make()}><span><b>仲間をつくる</b><small>いま{g.made.length}/{MADE_MAX}人　{madeCost(g) ? `支度金 ${madeCost(g)}` : '1人目は無料'}</small></span><em>つくる</em></button>
          {Object.values(g.members).sort((a, b) => Number(!g.party.includes(a.id)) - Number(!g.party.includes(b.id))).map((m) => { const s = sheetOf(m); const p = PERSON[m.id]!; const inn = g.party.includes(m.id); return <div key={m.id} className={`crew ${inn ? 'in' : ''}`}><button className="crew-main" onClick={() => { sfx('tap'); setWho(m.id); }}><Face id={m.id} size={48} /><span><b>{p.name}<small>{p.epithet}</small></b><small><i className={`rank mini r${m.rank}`}>{RANKS[m.rank]}</i>HP{s.max}　LP{s.maxLp}{(keysOf(m) > 0 || !rankLock(g, m)) && <em className="news">{keysOf(m) ? 'スロットを開けられる' : 'ランクアップできる'}</em>}</small><span className="marks">{m.board.map((x, i) => (x ? <Mark key={i} k={x.kind} size={19} /> : null))}</span></span></button>{m.id === g.hero ? <span className="lead">主人公</span> : <button className="btn" onClick={() => { if (toggleParty(g, m.id)) { sfx('confirm'); keep(); bump(); } else { sfx('cancel'); toast(`旅立てるのは${PARTY}人までです`); } }}>{inn ? '休ませる' : '連れていく'}</button>}</div>; })}</>}
      </div>
      </div>
      {who && <MemberSheet g={g} id={who} onClose={() => setWho(null)} more={g.made.some((m) => m.id === who) && <div className="row made-act">{!g.made.find((m) => m.id === who)?.foe && <button className="btn" onClick={() => { const id = who; setWho(null); make(id); }}>見た目を変える</button>}<button className="btn danger" onClick={() => { sfx('tap'); setBye(who); setWho(null); }}>別れる</button></div>} />}
      {bye && <Sheet title={`${PERSON[bye]?.name}と別れますか`} onClose={() => setBye(null)}><p>この仲間は記録から消え、もとにはもどせません。持っていた武器は手もとに残ります。</p><div className="row"><button className="btn" onClick={() => setBye(null)}>やめておく</button><button className="btn danger" onClick={() => { const n = PERSON[bye]!.name; setBye(null); dismiss(g, bye); sfx('cancel'); keep(); bump(); toast(`${n}は旅立っていった`); }}>別れる</button></div></Sheet>}
      {book && <Book g={g} onClose={() => setBook(false)} />}
    </div>
  );
}
/** 仲間どうしの会話。聞き終えると、隊にずっと残る力になる */
function Bonds({ g }: { g: Game }) { const list = bondsNow(g); if (!g.bonds.length && !list.length) return null; return <div className="bonds"><h3>仲間の会話　<small>{g.bonds.length}/{BONDS.length}</small></h3>{list.map((b) => <button key={b.id} className="row call" onClick={async () => { sfx('page'); await talk(b.lines, b.title); g.bonds.push(b.id); refresh(g); sfx('spark'); keep(); bump(); honors(); toast(`「${b.title}」　隊の全員に${modText(b.mod)}`); }}><span><b>{b.title}</b><small>{b.who.map((id) => PERSON[id]!.name).join('と')}</small></span><em>聞く</em></button>)}{g.bonds.length > 0 && <p className="hint">聞いた会話の力：{BONDS.filter((b) => g.bonds.includes(b.id)).map((b) => modText(b.mod)).join('、')}</p>}</div>; }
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
/** 自由な行動の記録 */
function Book({ g, onClose }: { g: Game; onClose: () => void }) {
  const part = (title: string, list: { id: string; name: string }[]) => <><h3>{title}</h3><ul className="feats">{list.map((d) => <li key={d.id} className={g.feats.includes(d.id) ? 'on' : ''}>{g.feats.includes(d.id) ? d.name : '？？？'}</li>)}</ul></>;
  return <Sheet title={<><small>{g.feats.length}/{DEEDS.length + 1}</small>行動記録</>} onClose={onClose}>{part('旅の行い', DEEDS.filter((d) => d.mode !== 'meet'))}{part('敵を前にした行い', DEEDS.filter((d) => d.mode === 'meet'))}{part('とんでもない行い', [{ id: 'moon', name: '月に手をのばす' }])}</Sheet>;
}

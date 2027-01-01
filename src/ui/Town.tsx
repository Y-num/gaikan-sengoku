import { useEffect, useRef, useState } from 'react';
import type { Game, Tale } from '../saga/types';
import { ITEMS, ITEM_IDS } from '../saga/goods';
import { PLACES } from '../saga/places';
import { ELEM, ELEMS, KINDS } from '../saga/kinds';
import { PERSON } from '../saga/people';
import { taught } from '../saga/learn';
import { Books } from './Learn';
import { PARTY, bookPrice, buyBook, buy, buyGear, carve, discount, dismiss, engraveCost, forge, forgeCost, forgeTop, gearPrice, heroOf, mainTale, price, reforge, repair, repairCost, retuneCost, sell, toggleParty, townPlace, worthOf } from '../saga/game';
import { sheetOf, spare, spareWear, weaponName } from '../saga/grow';
import { RAR_MAX, isWear, modText } from '../saga/gear';
import { stage } from '../three/stage';
import { Diorama } from '../three/diorama';
import { bump, keep, set, toast, useUI } from '../play/store';
import { setOut } from '../play/field';
import { sfx } from '../audio/sfx';
import { Bar, Face, Icon, Mark, Sheet, Tip } from './bits';
import { RANKS, keysOf, rankLock } from '../saga/rank';
import { MemberSheet } from './Member';
import { Maker } from './Maker';
import { GearMark, GearRow, GearText } from './Gear';
import { Depths } from './Depths';
import { hardOf } from '../saga/cells';
import { bestDepth } from '../saga/depths';
import { MADE_MAX, madeCost } from '../saga/make';
import { DEEDS } from '../gm/deeds';

import { Hall, Stars } from './Hall';
import { RELIC } from '../saga/meta';
import { echoOf } from '../saga/game';

type Tab = 'go' | 'deep' | 'shop' | 'forge' | 'crew' | 'hall';
const TABS: [Tab, string][] = [['go', '旅立つ'], ['deep', '百層'], ['crew', '仲間'], ['shop', '店'], ['forge', '鍛冶'], ['hall', '記録']];
export const Danger = ({ n, max = 6 }: { n: number; max?: number }) => <span className="danger-dots" aria-label={`手ごわさ${n}`}>{Array.from({ length: max }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</span>;
const owner = (g: Game, wid: number) => Object.values(g.members).find((m) => m.arms.includes(wid) || m.wear.includes(wid))?.id;
const deal = (ok: boolean, text: string) => { if (ok) { sfx('capture'); keep(); bump(); toast(text); } else { sfx('cancel'); toast('お金が足りません'); } };

/** 町の見た目と、仲間をつくる画面を行き来する */
export function Town(p: { onSettings: () => void; onHelp: () => void }) {
  const g = useUI().game!; const [make, setMake] = useState<{ id?: string } | null>(null); const [tab, setTab] = useState<Tab>(() => (lastFloor && g.deep > 0 ? 'deep' : 'go')); return make ? <Maker id={make.id} onClose={() => { setTab('crew'); setMake(null); }} /> : <Streets {...p} tab={tab} setTab={setTab} make={(id) => { sfx('page'); setMake({ id }); }} />;
}
/** 迷宮から帰ったら、迷宮の画面から続ける */
let lastFloor = false;
function Streets({ onSettings, onHelp, tab, setTab, make }: { onSettings: () => void; onHelp: () => void; tab: Tab; setTab: (t: Tab) => void; make: (id?: string) => void }) {
  const { game, busy } = useUI(); const g = game!; const [book, setBook] = useState(false); const [bye, setBye] = useState<string | null>(null); const [who, setWho] = useState<string | null>(null); const box = useRef<HTMLDivElement>(null); const place = townPlace(g); const h = heroOf(g); const main = mainTale(g); const crowd = g.party.join();
  useEffect(() => { const v = new Diorama({ up: 0.38, spread: 2.0 }); v.inset(0.16, 0.06); const list = crowd.split(','); v.show(place.id, list.map((id, i) => ({ id, x: [0, -1.05, 1.05, -1.95, 1.95][i]!, z: [0.95, 0.5, 0.5, -0.1, -0.1][i]!, turn: [0.1, 0.35, -0.3, 0.5, -0.45][i]!, size: i ? 0.76 : 0.86 })), { site: true }); stage.show(box.current!, v); return () => stage.hide(v); }, [place.id, crowd]);
  return (
    <div className="screen town">
      <div className="view town-view" ref={box}><header className="hud"><div><small>{h.title}　{main ? `第${g.chapter + 1}話` : '結びのあと'}</small><h2>{place.name}の町</h2></div><span className="gold"><small>お金</small>{g.gold}</span><button className="ico" onClick={onHelp} aria-label="あそびかた"><Icon n="help" /></button><button className="ico" onClick={onSettings} aria-label="設定"><Icon n="gear" /></button></header></div>
      <nav className="tabs">{TABS.map(([k, n]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => { sfx('tap'); setTab(k); }}>{n}</button>)}</nav>
      <div className="town-body" key={tab}>
        {tab === 'go' && <>{main && <Tip id="town">赤い枠が物語の続きです。手ごわいと感じたら、寄り道や百層の迷宮で強くなってから進みましょう。町にいる間に、HPとLPはすべてもどります。</Tip>}{main ? <Trek t={main} main busy={busy} /> : <p className="hint strong">物語は結ばれました。まだ、足の下に百層が残っています。</p>}
          {!g.made.length && <button className="row call" onClick={() => make()}><span><b>自分だけの仲間をつくる</b><small>姿も育ちも得意も選べます。1人目は無料</small></span><em>つくる</em></button>}
          <button className="row call" onClick={() => { sfx('tap'); setTab('deep'); }}><span><b>百層の迷宮</b><small>{g.deep ? `第${g.deep}層まで踏破` : '物語とは別に、いつでも挑めます'}</small></span><em>第{bestDepth(g.deep)}層へ</em></button><h3>寄り道</h3>{g.subs.map((t) => <Trek key={t.id} t={t} busy={busy} />)}{g.chapter > 0 && <Echoes g={g} busy={busy} />}</>}
        {tab === 'hall' && <><Hall /><button className="row" onClick={() => { sfx('page'); setBook(true); }}><span><b>行動記録</b><small>自由な行動で果たしたことが、ここに残ります</small></span><em>{g.feats.length}/{DEEDS.length + 1}</em></button></>}
        {tab === 'deep' && <Depths g={g} busy={busy} />}
        {tab === 'shop' && <>
          {discount(g) < 1 && <p className="hint">話術のパネルのおかげで、{Math.round((1 - discount(g)) * 100)}%引きになっています。</p>}<h3>道具</h3>
          {ITEM_IDS.map((id) => <button key={id} className="row" onClick={() => deal(buy(g, id), `${ITEMS[id].name}を買った`)}><span><b>{ITEMS[id].name}</b><small>{ITEMS[id].desc}　持っている数 {g.bag[id]}</small></span><em className={g.gold < price(g, id) ? 'no' : ''}>{price(g, id)}</em></button>)}
          <h3>スキルブック</h3><p className="hint">読んだ者が、そのスキルを身につけます。冒険から帰るたびに入れかわります。</p>{!g.shelf.length && <p className="hint">売り切れです。</p>}{g.shelf.map((k) => <button key={k} className="row" onClick={() => { const ok = buyBook(g, k); deal(ok, `「${KINDS[k].name}」のスキルブックを買った`); if (ok) { taught.length = 0; set({ lesson: k }); } }}><Mark k={k} size={30} /><span><b>{KINDS[k].name}</b><small>{KINDS[k].desc}</small></span><em className={g.gold < bookPrice(g) ? 'no' : ''}>{bookPrice(g)}</em></button>)}
          <h3>武器・防具・飾り</h3><p className="hint">同じ名の品でも、出来と効果は1つずつちがいます。冒険から帰るたびに入れかわります。</p>{!g.stock.length && <p className="hint">売り切れです。</p>}
          {g.stock.map((w) => <GearRow key={w.id} w={w} onClick={() => deal(!!buyGear(g, w), `${weaponName(w)}を買った。仲間の画面で身につけられます`)} right={<span className={g.gold < gearPrice(g, w) ? 'no' : ''}>{gearPrice(g, w)}</span>} />)}
        </>}
        {tab === 'forge' && <Smithy g={g} />}
        {tab === 'crew' && <><p className="hint">いっしょに旅立てるのは{PARTY}人まで。いま{g.party.length}人です。押すと、スキルと武器を見られます。</p><Books g={g} />
          <button className="row call" disabled={g.made.length >= MADE_MAX} onClick={() => make()}><span><b>仲間をつくる</b><small>いま{g.made.length}/{MADE_MAX}人　{madeCost(g) ? `支度金 ${madeCost(g)}` : '1人目は無料'}</small></span><em>つくる</em></button>
          {Object.values(g.members).sort((a, b) => Number(!g.party.includes(a.id)) - Number(!g.party.includes(b.id))).map((m) => { const s = sheetOf(m); const p = PERSON[m.id]!; const inn = g.party.includes(m.id); return <div key={m.id} className={`crew ${inn ? 'in' : ''}`}><button className="crew-main" onClick={() => { sfx('tap'); setWho(m.id); }}><Face id={m.id} size={48} /><span><b>{p.name}<small>{p.epithet}</small></b><small><i className={`rank mini r${m.rank}`}>{RANKS[m.rank]}</i>HP{s.max}　LP{s.maxLp}{(keysOf(m) > 0 || !rankLock(g, m)) && <em className="news">{keysOf(m) ? 'スロットを開けられる' : 'ランクアップできる'}</em>}</small><span className="marks">{m.board.map((x, i) => (x ? <Mark key={i} k={x.kind} size={19} /> : null))}</span></span></button>{m.id === g.hero ? <span className="lead">主人公</span> : <button className="btn" onClick={() => { if (toggleParty(g, m.id)) { sfx('confirm'); keep(); bump(); } else { sfx('cancel'); toast(`旅立てるのは${PARTY}人までです`); } }}>{inn ? '休ませる' : '連れていく'}</button>}</div>; })}</>}
      </div>
      {who && <MemberSheet g={g} id={who} onClose={() => setWho(null)} more={g.made.some((m) => m.id === who) && <div className="row made-act">{!g.made.find((m) => m.id === who)?.foe && <button className="btn" onClick={() => { const id = who; setWho(null); make(id); }}>見た目を変える</button>}<button className="btn danger" onClick={() => { sfx('tap'); setBye(who); setWho(null); }}>別れる</button></div>} />}
      {bye && <Sheet title={`${PERSON[bye]?.name}と別れますか`} onClose={() => setBye(null)}><p>この仲間は記録から消え、もとにはもどせません。持っていた武器は手もとに残ります。</p><div className="row"><button className="btn" onClick={() => setBye(null)}>やめておく</button><button className="btn danger" onClick={() => { const n = PERSON[bye]!.name; setBye(null); dismiss(g, bye); sfx('cancel'); keep(); bump(); toast(`${n}は旅立っていった`); }}>別れる</button></div></Sheet>}
      {book && <Book g={g} onClose={() => setBook(false)} />}
    </div>
  );
}
/** 終えた物語を語り直して、星を集める */
function Echoes({ g, busy }: { g: Game; busy: boolean }) {
  const { meta } = useUI(); const [n, setN] = useState<number | null>(null); const list = heroOf(g).tales.slice(0, g.chapter);
  return <><h3>語り直し</h3><p className="hint">終えた話にもう一度挑めます。敵は強くなっています。星が増えると、レリックが育ち、名声が手に入ります。</p>{list.map((t, i) => <div key={t.id}><button className="row" aria-expanded={n === i} onClick={() => { sfx('tap'); setN(n === i ? null : i); }}><span><b>第{i + 1}話　{t.title}</b><small>レリック「{RELIC[t.id]?.name}」</small></span><em><Stars n={meta.relics[t.id] ?? 0} /></em></button>{n === i && <Trek t={echoOf(g, i)} busy={busy} />}</div>)}</>;
}
/** 鍛冶。直す・鍛えるのほかに、効果を打ち直し、刻み足す */
function Smithy({ g }: { g: Game }) {
  const [open, setOpen] = useState<number | null>(null); const [side, setSide] = useState<'arms' | 'wear'>('arms'); const list = [...(side === 'arms' ? g.weapons : g.wears)].sort((a, b) => Number(!owner(g, a.id)) - Number(!owner(g, b.id)) || b.rar - a.rar); const junk = [...spare(g), ...spareWear(g)].filter((w) => w.rar === 0); const sum = junk.reduce((n, w) => n + worthOf(g, w.id), 0);
  return <><p className="hint">鍛えると効き目が12%ずつ上がります（いまは+{forgeTop(g)}まで）。打ち直すと効果がすべて入れかわり、刻むと効果が1つ増えて希少度が上がります。</p>
    <div className="seg"><button className={side === 'arms' ? 'on' : ''} onClick={() => { sfx('tap'); setSide('arms'); }}>武器<small>{g.weapons.length}</small></button><button className={side === 'wear' ? 'on' : ''} onClick={() => { sfx('tap'); setSide('wear'); }}>防具と飾り<small>{g.wears.length}</small></button></div>
    {junk.length > 1 && <button className="row" onClick={() => { junk.forEach((w) => sell(g, w.id)); deal(true, `並の予備${junk.length}つが${sum}で売れた`); }}><span><b>並の予備をまとめて売る</b><small>だれも身につけていない並の品 {junk.length}つ</small></span><em>+{sum}</em></button>}
    {!list.length && <p className="hint">まだ持っていません。店か宝箱、敵から手に入ります。</p>}
    {list.map((w) => { const o = owner(g, w.id); const fix = isWear(w) ? 0 : repairCost(g, w.id); const on = open === w.id; return <div key={w.id} className={`smith ${on ? 'open' : ''}`}><button className="smith-top" aria-expanded={on} onClick={() => { sfx('tap'); setOpen(on ? null : w.id); }}><GearMark w={w} /><GearText w={w} extra={`　${o ? PERSON[o]!.name : '予備'}`} />{!isWear(w) && <Bar v={w.dur} max={w.top} cls={w.dur < w.top * 0.3 ? 'low' : ''} />}</button>
      {(on || fix > 0) && <div className="row3">{!isWear(w) && <button className="btn" disabled={!fix} onClick={() => deal(repair(g, w.id), `${weaponName(w)}を直した`)}>{fix ? <>直す<small>{fix}</small></> : '傷なし'}</button>}{on && <><button className="btn" disabled={w.plus >= forgeTop(g)} onClick={() => deal(forge(g, w.id), `${weaponName(w)}になった`)}>{w.plus >= forgeTop(g) ? '最高' : <>鍛える<small>{forgeCost(g, w.id)}</small></>}</button><button className="btn" onClick={() => deal(reforge(g, w.id), `${weaponName(w)}に生まれ変わった`)}>打ち直す<small>{retuneCost(g, w.id)}</small></button><button className="btn" disabled={w.rar >= RAR_MAX} onClick={() => { const m = carve(g, w.id); deal(!!m, m ? `${modText(m)}　を刻んだ` : ''); }}>{w.rar >= RAR_MAX ? '伝説' : <>刻む<small>{engraveCost(g, w.id)}</small></>}</button>{!o && <button className="btn" onClick={() => { const n = worthOf(g, w.id); sell(g, w.id); deal(true, `${n}で売れた`); }}>売る<small>+{worthOf(g, w.id)}</small></button>}</>}</div>}</div>; })}</>;
}
/** 自由な行動の記録 */
function Book({ g, onClose }: { g: Game; onClose: () => void }) {
  const part = (title: string, list: { id: string; name: string }[]) => <><h3>{title}</h3><ul className="feats">{list.map((d) => <li key={d.id} className={g.feats.includes(d.id) ? 'on' : ''}>{g.feats.includes(d.id) ? d.name : '？？？'}</li>)}</ul></>;
  return <Sheet title={<><small>{g.feats.length}/{DEEDS.length + 1}</small>行動記録</>} onClose={onClose}><p className="hint">冒険の入力欄に、したいことを自由に書いてください。はじめての種類を果たすたびに、名前が書きこまれ、お金が15増えます。</p>{part('旅の行い', DEEDS.filter((d) => d.mode !== 'meet'))}{part('敵を前にした行い', DEEDS.filter((d) => d.mode === 'meet'))}{part('とんでもない行い', [{ id: 'moon', name: '月に手をのばす' }])}</Sheet>;
}
export function Trek({ t, main = false, busy }: { t: Tale; main?: boolean; busy: boolean }) {
  const p = PLACES[t.place]!; const top = [...ELEMS].sort((a, b) => p.elems[b] - p.elems[a]).slice(0, 2);
  return (
    <article className={`trek ${main ? 'main' : ''}`}><header><small>{t.floor ? '百層の迷宮' : main ? '物語' : t.echo ? '語り直し' : '寄り道'}　{p.name}</small><h2>{t.title}</h2></header><p>{t.brief}</p>
      <dl><div><dt>目的</dt><dd>{t.goal.text}</dd></div><div><dt>期限</dt><dd>{t.turns}ターン</dd></div><div><dt>手ごわさ</dt><dd>{t.floor ? <Danger n={Math.round(hardOf(t))} max={10} /> : <Danger n={t.rank} />}</dd></div><div><dt>強い魔法</dt><dd>{top.map((e) => <i key={e} className="el" style={{ color: ELEM[e].color }}>{ELEM[e].name}</i>)}</dd></div><div><dt>お礼</dt><dd>{t.gold}</dd></div>{(t.main || t.echo) && <div className="wide"><dt>星</dt><dd>目的を果たす、期限を3割残す、だれも倒れない</dd></div>}</dl>
      <button className={`btn ${main ? 'main' : ''}`} disabled={busy} onClick={() => { sfx('confirm'); lastFloor = !!t.floor; void setOut(t); }}><b>旅立つ</b></button></article>
  );
}

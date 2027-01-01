/** メインメニュー。仲間・持ち物・受けた依頼・記録・設定をまとめる。街でも冒険の途中でも、上のボタンから開く */
import { useState } from 'react';
import type { Game } from '../saga/types';
import { ITEMS, ITEM_IDS } from '../saga/goods';
import { ELEM } from '../saga/kinds';
import { PERSON, nameOf } from '../saga/people';
import { PARTY, dismiss, heroOf, mainTale, refresh, toggleParty, townPlace } from '../saga/game';
import { sheetOf } from '../saga/grow';
import { MOD, modText } from '../saga/gear';
import { RANKS, keysOf, rankLock } from '../saga/rank';
import { BONDS, bondsNow } from '../saga/bonds';
import { MADE_MAX, madeCost } from '../saga/make';
import { QUEST_MAX, haveOf, ready } from '../saga/quests';
import { townName } from '../saga/towns';
import { WARES, wareTier } from '../saga/wares';
import { SCHOOLS } from '../saga/spells';
import { DEEDS } from '../gm/deeds';
import { honors } from '../play/fame';
import { bump, keep, talk, toast, useUI } from '../play/store';
import { sfx } from '../audio/sfx';
import { Bar, Face, Lp, Mark, Sheet } from './bits';
import { GearRow } from './Gear';
import { Pic } from './glyph';
import { Hall } from './Hall';
import { Books } from './Learn';
import { MemberSheet } from './Member';

export type Page = 'home' | 'crew' | 'bag' | 'quest' | 'hall';
const NAME: Record<Page, string> = { home: 'メインメニュー', crew: '仲間', bag: '持ち物', quest: '受けた依頼', hall: '記録' };
/** 仲間のことで、できることがあるか */
const crewNews = (g: Game) => bondsNow(g).length > 0 || g.party.some((id) => keysOf(g.members[id]!) > 0 || (!g.trip && !rankLock(g, g.members[id]!)));
export const MenuButton = ({ g, onClick }: { g: Game; onClick: () => void }) => <button className="menu-btn" onClick={onClick}><svg width="17" height="17" viewBox="0 0 17 17" aria-hidden><path d="M2 4h13M2 8.5h13M2 13h13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg><span>メインメニュー</span>{crewNews(g) && <i className="news-dot" />}</button>;

export function MainMenu({ first, onClose, onHelp, onSettings, make }: { first: Page; onClose: () => void; onHelp: () => void; onSettings: () => void; make: (id?: string) => void }) {
  const g = useUI().game!; const out = !!g.trip || !!g.dive; const [page, setPage] = useState<Page>(first); const [who, setWho] = useState<string | null>(null); const [bye, setBye] = useState<string | null>(null); const [book, setBook] = useState(false); const main = mainTale(g); const go = (p: Page) => { sfx('page'); setPage(p); };
  const items: [Page, string, string, boolean][] = [['crew', 'party', `${Object.keys(g.members).length}人`, crewNews(g)], ['bag', 'chest', `道具 ${ITEM_IDS.reduce((n, i) => n + g.bag[i], 0)}　武具 ${g.weapons.length + g.wears.length}`, false], ['quest', 'lore', `${g.quests.length}/${QUEST_MAX}`, g.quests.some((q) => ready(g, q))], ['hall', 'ring', '実績・石碑・レリック・図鑑', false]];
  return <div className="screen main-menu" role="dialog" aria-label="メインメニュー">
    <header className="menu-head">{page !== 'home' && <button className="btn back" onClick={() => { sfx('cancel'); setPage('home'); }}>もどる</button>}<h2>{NAME[page]}</h2><button className="btn" onClick={() => { sfx('cancel'); onClose(); }}>閉じる</button></header>
    <div className="menu-body" key={page}>
      {page === 'home' && <>
        <p className="menu-sum"><span><small>{out ? '冒険の途中' : 'いまいる街'}</small><b>{out ? g.trip?.tale.title ?? '百層の迷宮' : townPlace(g).name}</b></span><span><small>お金</small><b className="num">{g.gold}</b></span></p>
        <div className="party-cards">{g.party.map((id) => { const m = g.members[id]!; const s = sheetOf(m); return <button key={id} onClick={() => { sfx('tap'); setWho(id); }}><Face id={id} size={54} /><span><b>{nameOf(id)}<i className={`rank mini r${m.rank}`}>{RANKS[m.rank]}</i></b><span className="hpline"><small>HP</small><Bar v={m.hp} max={s.max} cls={m.hp < s.max * 0.3 ? 'low' : ''} /><em>{Math.round(m.hp)}/{s.max}</em></span><span className="hpline"><small>LP</small><Lp v={m.lp} max={s.maxLp} /><em>{m.lp}/{s.maxLp}</em></span></span></button>; })}</div>
        <nav className="menu-list" aria-label="メインメニュー">{items.map(([p, pic, sub, news]) => <button key={p} onClick={() => go(p)}><Pic n={pic} size={30} /><span><b>{NAME[p]}</b><small>{sub}</small></span>{news && <i className="news-dot" />}</button>)}</nav>
        <div className="row menu-foot"><button className="btn" onClick={onHelp}>あそびかた</button><button className="btn" onClick={onSettings}>設定</button></div></>}
      {page === 'crew' && <><h3>旅立つ仲間　<small>{g.party.length}/{PARTY}人</small></h3>
          {Object.values(g.members).sort((a, b) => Number(!g.party.includes(a.id)) - Number(!g.party.includes(b.id))).filter((m) => !out || g.party.includes(m.id)).map((m) => { const s = sheetOf(m); const p = PERSON[m.id]!; const inn = g.party.includes(m.id); return <div key={m.id} className={`crew ${inn ? 'in' : ''}`}><button className="crew-main" onClick={() => { sfx('tap'); setWho(m.id); }}><Face id={m.id} size={48} /><span><b>{p.name}<small>{p.epithet}</small></b><small><i className={`rank mini r${m.rank}`}>{RANKS[m.rank]}</i>HP{s.max}　LP{s.maxLp}{(keysOf(m) > 0 || !rankLock(g, m)) && <em className="news">{keysOf(m) ? 'スロットを開けられる' : 'ランクアップできる'}</em>}</small><span className="marks">{m.board.map((x, i) => (x ? <Mark key={i} k={x.kind} size={19} /> : null))}</span></span></button>{m.id === g.hero ? <span className="lead">主人公</span> : out ? null : <button className="btn" onClick={() => { if (toggleParty(g, m.id)) { sfx('confirm'); keep(); bump(); } else { sfx('cancel'); toast(`旅立てるのは${PARTY}人までです`); } }}>{inn ? '休ませる' : '連れていく'}</button>}</div>; })}
          {!out && <><button className="row call" disabled={g.made.length >= MADE_MAX} onClick={() => make()}><span><b>仲間をつくる</b><small>いま{g.made.length}/{MADE_MAX}人　{madeCost(g) ? `支度金 ${madeCost(g)}` : '1人目は無料'}</small></span><em>つくる</em></button><Books g={g} /><Bonds g={g} /></>}</>}
      {page === 'bag' && <Holdings g={g} open={setWho} />}
      {page === 'quest' && <><h3>物語　<small>{heroOf(g).title}</small></h3><div className="quest saga"><header><b>{main ? main.title : '物語は結ばれた'}</b>{main && <small>{townName(main.place)}</small>}</header>{main && <p>{main.goal.text}</p>}</div>
        <h3>受けた依頼　<small>{g.quests.length}/{QUEST_MAX}</small></h3>{!g.quests.length && <p className="hint">まだありません。</p>}{g.quests.map((q) => <div key={q.id} className={`quest ${ready(g, q) ? 'ready' : ''}`}><header><b>{q.title}</b><small>{townName(q.at)}</small></header><p>{q.text}</p><div className="quest-bar"><Bar v={haveOf(g, q)} max={q.need} /><em>{haveOf(g, q)}/{q.need}</em></div></div>)}</>}
      {page === 'hall' && <><Hall /><button className="row" onClick={() => { sfx('page'); setBook(true); }}><span><b>行動記録</b></span><em>{g.feats.length}/{DEEDS.length + 1}</em></button></>}
    </div>
      {who && <MemberSheet g={g} id={who} go={g.party.includes(who) ? setWho : undefined} onClose={() => setWho(null)} more={!out && g.made.some((m) => m.id === who) && <div className="row made-act">{!g.made.find((m) => m.id === who)?.foe && <button className="btn" onClick={() => { const id = who; setWho(null); make(id); }}>見た目を変える</button>}<button className="btn danger" onClick={() => { sfx('tap'); setBye(who); setWho(null); }}>別れる</button></div>} />}
      {bye && <Sheet title={`${PERSON[bye]?.name}と別れますか`} onClose={() => setBye(null)}><p>この仲間は記録から消え、もとにはもどせません。持っていた武器は手もとに残ります。</p><div className="row"><button className="btn" onClick={() => setBye(null)}>やめておく</button><button className="btn danger" onClick={() => { const n = PERSON[bye]!.name; setBye(null); dismiss(g, bye); sfx('cancel'); keep(); bump(); toast(`${n}は旅立っていった`); }}>別れる</button></div></Sheet>}
      {book && <Book g={g} onClose={() => setBook(false)} />}
  </div>;
}
/** 持ち物。道具と素材、武具、特産品 */
function Holdings({ g, open }: { g: Game; open: (id: string) => void }) {
  const [p, setP] = useState(0); const owner = (wid: number) => Object.values(g.members).find((m) => m.arms.includes(wid) || m.wear.includes(wid))?.id; const gear = [...(p === 1 ? g.weapons : g.wears)].sort((a, b) => Number(!owner(a.id)) - Number(!owner(b.id)) || b.rar - a.rar); const wares = WARES.filter((w) => g.goods[w.id]);
  return <><div className="seg">{['道具', '武器', '防具と飾り', '特産品'].map((x, i) => <button key={x} className={p === i ? 'on' : ''} onClick={() => { sfx('tap'); setP(i); }}>{x}</button>)}</div>
    {p === 0 && <><ul className="holds">{ITEM_IDS.map((i) => <li key={i} className={g.bag[i] ? '' : 'none'}><span><b>{ITEMS[i].name}</b><small>{ITEMS[i].desc}</small></span><em>{g.bag[i]}</em></li>)}</ul><h3>魔素</h3><ul className="holds motes-row">{SCHOOLS.map((e) => <li key={e}><i className="mote" style={{ background: ELEM[e].color }} /><b>{ELEM[e].name}</b><em>{g.lab.motes[e]}</em></li>)}</ul></>}
    {(p === 1 || p === 2) && (gear.length ? gear.map((w) => { const o = owner(w.id); return <GearRow key={w.id} w={w} onClick={() => { if (!o) return; sfx('tap'); open(o); }} right={o ? PERSON[o]!.name : '予備'} />; }) : <p className="hint">まだ持っていません。</p>)}
    {p === 3 && (wares.length ? <ul className="holds">{wares.map((w) => { const k = wareTier(g.goods[w.id]!); return <li key={w.id}><span><b>{w.name}</b><small>{townName(w.town)}の名産{k ? `　${MOD[w.mod]!.text(w.tiers[k - 1]!)}` : ''}</small></span><em>{g.goods[w.id]}</em></li>; })}</ul> : <p className="hint">まだ持っていません。</p>)}</>;
}
/** 仲間どうしの会話。聞き終えると、隊にずっと残る力になる */
function Bonds({ g }: { g: Game }) { const list = bondsNow(g); if (!g.bonds.length && !list.length) return null; return <div className="bonds"><h3>仲間の会話　<small>{g.bonds.length}/{BONDS.length}</small></h3>{list.map((b) => <button key={b.id} className="row call" onClick={async () => { sfx('page'); await talk(b.lines, b.title); g.bonds.push(b.id); refresh(g); sfx('spark'); keep(); bump(); honors(); toast(`「${b.title}」　隊の全員に${modText(b.mod)}`); }}><span><b>{b.title}</b><small>{b.who.map((id) => PERSON[id]!.name).join('と')}</small></span><em>聞く</em></button>)}{g.bonds.length > 0 && <p className="hint">聞いた会話の力：{BONDS.filter((b) => g.bonds.includes(b.id)).map((b) => modText(b.mod)).join('、')}</p>}</div>; }
/** 自由な行動の記録 */
function Book({ g, onClose }: { g: Game; onClose: () => void }) {
  const part = (title: string, list: { id: string; name: string }[]) => <><h3>{title}</h3><ul className="feats">{list.map((d) => <li key={d.id} className={g.feats.includes(d.id) ? 'on' : ''}>{g.feats.includes(d.id) ? d.name : '？？？'}</li>)}</ul></>;
  return <Sheet title={<><small>{g.feats.length}/{DEEDS.length + 1}</small>行動記録</>} onClose={onClose}>{part('旅の行い', DEEDS.filter((d) => d.mode !== 'meet'))}{part('敵を前にした行い', DEEDS.filter((d) => d.mode === 'meet'))}{part('とんでもない行い', [{ id: 'moon', name: '月に手をのばす' }])}</Sheet>;
}

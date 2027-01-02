/** メインメニュー。仲間・持ち物・クエスト・記録・設定をまとめる。街でも冒険の途中でも、上のボタンから開く */
import { useState } from 'react';
import type { Game, Made } from '../saga/types';
import { ITEMS, ITEM_IDS } from '../saga/goods';
import { OWN_PARTS, PART, ROADS } from '../saga/parts';
import { ELEM } from '../saga/kinds';
import { PERSON, figMade, nameOf } from '../saga/people';
import { PARTY, dismiss, enlist, mainTale, refresh, toggleParty, townPlace } from '../saga/game';
import { sheetOf } from '../saga/grow';
import { MOD, modText } from '../saga/gear';
import { RANKS, keysOf, rankLock } from '../saga/rank';
import { forkAt } from '../saga/paths';
import { BONDS, bondsNow } from '../saga/bonds';
import { MADE_MAX, madeCost, originOf } from '../saga/make';
import { away } from '../saga/legacy';
import { ready } from '../saga/quests';
import { townName } from '../saga/towns';
import { WARES, wareTier } from '../saga/wares';
import { SCHOOLS } from '../saga/spells';
import { DEEDS } from '../gm/deeds';
import { honors, jot } from '../play/fame';
import { Pips } from './Path';
import { bump, keep, talk, toast, useUI } from '../play/store';
import { sfx } from '../audio/sfx';
import { Bar, Face, Mark, Sheet } from './bits';
import { GearRow } from './Gear';
import { Pic } from './glyph';
import { Hall, hallParts } from './Hall';
import { QuestLog } from './World';
import { Books } from './Learn';
import { MemberSheet } from './Member';
import { CurioRow } from './Curio';
import { LoveRow } from './Heart';
import { rowNow } from '../saga/heart';
import { tieOf } from '../saga/life';
import { known } from '../play/unveil';

export type Page = 'home' | 'crew' | 'bag' | 'quest' | 'hall';
const NAME: Record<Page, string> = { home: 'メインメニュー', crew: '仲間', bag: '持ち物', quest: 'クエスト', hall: '記録' };
/** 仲間のことで、できることがあるか */
const crewNews = (g: Game) => bondsNow(g).length > 0 || !!rowNow(g) || Object.values(g.members).some((m) => forkAt(m) >= 0) || g.party.some((id) => keysOf(g.members[id]!) > 0 || (!g.trip && !rankLock(g, g.members[id]!)));
export const MenuButton = ({ g, onClick }: { g: Game; onClick: () => void }) => <button className="menu-btn" onClick={onClick}><svg width="17" height="17" viewBox="0 0 17 17" aria-hidden><path d="M2 4h13M2 8.5h13M2 13h13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg><span>メインメニュー</span>{(crewNews(g) || (!g.trip && !g.run && g.quests.some((q) => ready(g, q)))) && <i className="news-dot" />}</button>;

export function MainMenu({ first, onClose, onHelp, onSettings, make, onMap }: { onMap: (id: string) => void; first: Page; onClose: () => void; onHelp: () => void; onSettings: () => void; make: (id?: string) => void }) {
  const { game, busy, meta } = useUI(); const g = game!; const out = !!g.trip || !!g.dive; const [page, setPage] = useState<Page>(first); const [who, setWho] = useState<string | null>(null); const [bye, setBye] = useState<string | null>(null); const main = g.run ? undefined : mainTale(g); const go = (p: Page) => { sfx('page'); setPage(p); };
  const items = ([['quest', 'lore', `メイン「${main?.title ?? '結び'}」${known(g, 'board') ? `　サブ ${g.quests.length}` : ''}${known(g, 'path') ? '　仲間の物語' : ''}`, g.quests.some((q) => ready(g, q))], ['crew', 'party', `${Object.keys(g.members).length}人`, crewNews(g)], ['bag', 'chest', `道具 ${ITEM_IDS.reduce((n, i) => n + g.bag[i], 0)}　武具 ${g.weapons.length + g.wears.length}`, false], ['hall', 'ring', hallParts(meta, g.feats.length > 0).join('・'), false]] as [Page, string, string, boolean][]).filter(([p]) => !g.run || p !== 'quest');
  return <div className="screen main-menu" role="dialog" aria-label="メインメニュー">
    <header className="menu-head">{page !== 'home' && <button className="btn back" onClick={() => { sfx('cancel'); setPage('home'); }}>もどる</button>}<h2>{NAME[page]}</h2><button className="btn" onClick={() => { sfx('cancel'); onClose(); }}>閉じる</button></header>
    <div className="menu-body" key={page}>
      {page === 'home' && <>
        <p className="menu-sum"><span><small>{g.run ? '迷宮の中' : out ? '冒険の途中' : 'いまいる街'}</small><b>{out ? g.trip?.tale.title ?? `第${g.dive?.floor ?? 0}層の踊り場` : townPlace(g).name}</b></span><span><small>お金</small><b className="num">{g.gold}</b></span></p>
        <div className="party-strip">{g.party.map((id) => { const m = g.members[id]!; const s = sheetOf(m); return <button key={id} aria-label={`${nameOf(id)}　HP${Math.round(m.hp)}/${s.max}　LP${m.lp}/${s.maxLp}`} onClick={() => { sfx('tap'); setWho(id); }}><Face id={id} size={50} /><i className={`rank mini r${m.rank}`}>{RANKS[m.rank]}</i>{forkAt(m) >= 0 && <i className="news-dot" />}<b>{nameOf(id)}</b><Bar v={m.hp} max={s.max} cls={m.hp < s.max * 0.3 ? 'low' : ''} /><small>{Math.round(m.hp)}/{s.max}</small><small className="lp">LP{m.lp}/{s.maxLp}</small></button>; })}</div>
        {g.run && <CurioRow ids={g.run.curios} spent={g.run.spent} />}
        <nav className="menu-list" aria-label="メインメニュー">{items.map(([p, pic, sub, news]) => <button key={p} onClick={() => go(p)}><Pic n={pic} size={30} /><span><b>{NAME[p]}</b><small>{sub}</small></span>{news && <i className="news-dot" />}</button>)}</nav>
        <div className="row menu-foot"><button className="btn" onClick={onHelp}>あそびかた</button><button className="btn" onClick={onSettings}>設定</button></div></>}
      {page === 'crew' && <><LoveRow g={g} /><h3>旅立つ仲間　<small>{g.party.length}/{PARTY}人</small></h3>
          {Object.values(g.members).sort((a, b) => Number(!g.party.includes(a.id)) - Number(!g.party.includes(b.id))).filter((m) => !out || g.party.includes(m.id)).map((m) => { const s = sheetOf(m); const p = PERSON[m.id]!; const inn = g.party.includes(m.id); return <div key={m.id} className={`crew ${inn ? 'in' : ''}`}><button className="crew-main" onClick={() => { sfx('tap'); setWho(m.id); }}><Face id={m.id} size={48} /><span><b className={tieOf(g, m.id).st ?? ''}>{p.name}<small>{p.epithet}</small></b><small><i className={`rank mini r${m.rank}`}>{RANKS[m.rank]}</i>HP{s.max}　LP{s.maxLp}{(keysOf(m) > 0 || !rankLock(g, m)) && <em className="news">{keysOf(m) ? 'スロットを開けられる' : 'ランクアップできる'}</em>}</small><span className="marks">{m.board.map((x, i) => (x ? <Mark key={i} k={x.kind} size={19} /> : null))}</span></span></button>{m.id === g.hero ? <span className="lead">主人公</span> : out ? null : <button className="btn" onClick={() => { if (toggleParty(g, m.id)) { sfx('confirm'); keep(); bump(); } else { sfx('cancel'); toast(`旅立てるのは${PARTY}人までです`); } }}>{inn ? '休ませる' : '連れていく'}</button>}</div>; })}
          {!out && <>{(known(g, 'maker') || away(meta.crew, g).length > 0) && <><button className="row call" disabled={g.made.length >= MADE_MAX} onClick={() => make()}><span><b>仲間をつくる</b><small>いま{g.made.length}/{MADE_MAX}人　{madeCost(g) ? `支度金 ${madeCost(g)}` : '1人目は無料'}</small></span><em>つくる</em></button><Roster g={g} /></>}<Bonds g={g} /></>}</>}
      {page === 'bag' && <Holdings g={g} open={setWho} />}
      {page === 'quest' && <QuestLog g={g} busy={busy} out={out} show={onMap} />}
      {page === 'hall' && <Hall deeds={g.feats.length > 0 ? <Book g={g} /> : undefined} />}
    </div>
      {who && <MemberSheet g={g} id={who} go={g.party.includes(who) ? setWho : undefined} onClose={() => setWho(null)} more={!out && g.made.some((m) => m.id === who) && <div className="row made-act">{!g.made.find((m) => m.id === who)?.foe && <button className="btn" onClick={() => { const id = who; setWho(null); make(id); }}>見た目を変える</button>}<button className="btn danger" onClick={() => { sfx('tap'); setBye(who); setWho(null); }}>別れる</button></div>} />}
      {bye && <Sheet title={`${PERSON[bye]?.name}と別れますか`} onClose={() => setBye(null)}><p>{PERSON[bye] && g.made.find((m) => m.id === bye)?.foe && !g.members[bye]?.path.ch ? 'この仲間は、もう呼びもどせません。' : '物語の進みと姿は名簿に残り、また呼べます。パネルやランクは消えます。'}持っていた武器は手もとに残ります。</p><div className="row"><button className="btn" onClick={() => setBye(null)}>やめておく</button><button className="btn danger" onClick={() => { const n = PERSON[bye]!.name; setBye(null); dismiss(g, bye); sfx('cancel'); keep(); bump(); toast(`${n}は旅立っていった`); }}>別れる</button></div></Sheet>}
  </div>;
}
/** 前の周回や、別れた仲間の名簿。物語の進みと生き方をおぼえたまま、また隊に加わる */
function Roster({ g }: { g: Game }) {
  const { meta } = useUI(); const list = away(meta.crew, g); const [drop, setDrop] = useState<string | null>(null); const cost = madeCost(g); const full = g.made.length >= MADE_MAX; if (!list.length) return null;
  const call = (made: Made) => { const why = enlist(g, made); if (why) { sfx('cancel'); toast(why); return; } sfx('victory'); keep(); bump(); toast(`${made.name}がもどってきた`); };
  return <><h3>名簿　<small>{list.length}人</small></h3>{list.map(({ key, made, path }) => <div key={key} className="crew"><div className="crew-main"><Face id={figMade(made)} size={48} /><span><b>{made.name}<small>{made.epithet || originOf(made.origin).name}</small></b><Pips n={path.ch} /></span></div><span className="roster-act"><button className="btn" disabled={full} onClick={() => call(made)}>呼ぶ<small>{cost ? `お金${cost}` : '無料'}</small></button><button className="btn ghost" aria-label={`${made.name}を名簿から消す`} onClick={() => { sfx('tap'); setDrop(key); }}>消す</button></span></div>)}
    {drop && meta.crew[drop] && <Sheet title={`${meta.crew[drop]!.made!.name}を名簿から消しますか`} onClose={() => setDrop(null)}><p>物語の進みも消え、もとにはもどせません。</p><div className="row"><button className="btn" onClick={() => setDrop(null)}>やめておく</button><button className="btn danger" onClick={() => { const k = drop; setDrop(null); jot((m) => { delete m.crew[k]; }); sfx('cancel'); bump(); }}>消す</button></div></Sheet>}</>;
}
/** 持ち物。道具と素材、武具、特産品 */
function Holdings({ g, open }: { g: Game; open: (id: string) => void }) {
  const [p, setP] = useState(0); const owner = (wid: number) => Object.values(g.members).find((m) => m.arms.includes(wid) || m.wear.includes(wid))?.id; const gear = [...g.weapons, ...g.wears].sort((a, b) => Number(!owner(a.id)) - Number(!owner(b.id)) || b.rar - a.rar); const wares = WARES.filter((w) => g.goods[w.id]); const tabs = ['道具', '武具', '本', '特産品'].map((x, i) => [x, i] as const).filter(([, i]) => i < 2 || (i === 2 ? known(g, 'book') : known(g, 'wares') || wares.length > 0)); const items = ITEM_IDS.filter((i) => g.bag[i] > 0); const motes = SCHOOLS.filter((e) => g.lab.motes[e] > 0);
  return <><div className="seg">{tabs.map(([x, i]) => <button key={x} className={p === i ? 'on' : ''} onClick={() => { sfx('tap'); setP(i); }}>{x}</button>)}</div>
    {p === 0 && <>{!items.length && <p className="hint">まだ持っていません。</p>}<ul className="holds">{items.map((i) => <li key={i}><span><b>{ITEMS[i].name}</b><small>{ITEMS[i].desc}</small></span><em>{g.bag[i]}</em></li>)}</ul>{known(g, 'forge') && OWN_PARTS.some((k) => g.parts[k]) && <><h3>鍛える素材</h3><ul className="holds">{OWN_PARTS.filter((k) => g.parts[k]).map((k) => <li key={k}><span><b>{PART[k]!.name}</b><small>{ROADS[PART[k]!.road].word}系　{PART[k]!.desc}</small></span><em>{g.parts[k]}</em></li>)}</ul></>}{known(g, 'mage') && motes.length > 0 && <><h3>魔素</h3><ul className="holds motes-row">{motes.map((e) => <li key={e}><i className="mote" style={{ background: ELEM[e].color }} /><b>{ELEM[e].name}</b><em>{g.lab.motes[e]}</em></li>)}</ul></>}</>}
    {p === 1 && (gear.length ? gear.map((w) => { const o = owner(w.id); return <GearRow key={w.id} w={w} onClick={() => { if (!o) return; sfx('tap'); open(o); }} right={o ? PERSON[o]!.name : '予備'} />; }) : <p className="hint">まだ持っていません。</p>)}
    {p === 2 && (g.books.length ? <Books g={g} /> : <p className="hint">まだ持っていません。</p>)}
    {p === 3 && (wares.length ? <ul className="holds">{wares.map((w) => { const k = wareTier(g.goods[w.id]!); return <li key={w.id}><span><b>{w.name}</b><small>{townName(w.town)}の名産{k ? `　${MOD[w.mod]!.text(w.tiers[k - 1]!)}` : ''}</small></span><em>{g.goods[w.id]}</em></li>; })}</ul> : <p className="hint">まだ持っていません。</p>)}</>;
}
/** 仲間どうしの会話。聞き終えると、隊にずっと残る力になる */
function Bonds({ g }: { g: Game }) { const list = bondsNow(g); if (!g.bonds.length && !list.length) return null; return <div className="bonds"><h3>仲間の会話　<small>{g.bonds.length}</small></h3>{list.map((b) => <button key={b.id} className="row call" onClick={async () => { sfx('page'); await talk(b.lines, b.title); g.bonds.push(b.id); refresh(g); sfx('spark'); keep(); bump(); honors(); toast(`「${b.title}」　隊の全員に${modText(b.mod)}`); }}><span><b>{b.title}</b><small>{b.who.map((id) => PERSON[id]!.name).join('と')}</small></span><em>聞く</em></button>)}{g.bonds.length > 0 && <p className="hint">聞いた会話の力：{BONDS.filter((b) => g.bonds.includes(b.id)).map((b) => modText(b.mod)).join('、')}</p>}</div>; }
/** 自由な行動の記録 */
function Book({ g }: { g: Game }) {
  const part = (title: string, all: { id: string; name: string }[]) => { const list = all.filter((d) => g.feats.includes(d.id)); return list.length > 0 && <><h3>{title}</h3><ul className="feats">{list.map((d) => <li key={d.id} className="on">{d.name}</li>)}</ul></>; };
  return <><h3>自由な行い　<small>{g.feats.length}</small></h3>{part('旅の行い', DEEDS.filter((d) => d.mode !== 'meet'))}{part('敵を前にした行い', DEEDS.filter((d) => d.mode === 'meet'))}{part('とんでもない行い', [{ id: 'moon', name: '月に手をのばす' }])}</>;
}

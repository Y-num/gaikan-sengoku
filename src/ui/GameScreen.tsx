import { useEffect, useRef, useState } from 'react';
import { nextTurn, performAction, refill, selectBase, setUI, useUI } from '../store/game';
import { MapRenderer, MAP_H } from '../render/mapRenderer';
import { LW } from '../render/surface';
import { BASES } from '../data/bases';
import { APPROACHES, INTENT } from '../data/intents';
import { PLAYER, STANCE_LABEL, WORLD } from '../data/world';
import { baseName, captives, enemiesAt, factionInfo, factionName, foodUpkeep, isReachable, pacifiedCount } from '../core/state';
import { nextStep, odds, preview, rateTone, type GuideTab, type Step } from '../core/guide';
import { forceRatio } from '../core/battle';
import { isMuted, setMuted, sfx } from '../audio/sfx';
import type { GameState } from '../core/types';
import { Badges, DiceLine, PixelPortrait, Tags } from './bits';
import { MarchPanel, BagPanel, OfficerPanel, DomesticPanel } from './Panels';

type Tab = GuideTab | 'bag';

export function StatusBar({ g, onSettings }: { g: GameState; onSettings: () => void }) {
  const [mute, setM] = useState(isMuted());
  const eat = foodUpkeep(g); const low = g.food < eat * 2;
  return (
    <header className="status">
      <div className="status-top">
        <span className="day">{g.endless ? g.turn : Math.min(g.turn, WORLD.deadline)}<small>日目{g.endless ? '' : ` / ${WORLD.deadline}日`}</small></span>
        <span className="ap" aria-label={`行動 あと${g.ap}回`}><small>行動</small>{Array.from({ length: Math.max(g.maxAp, g.ap) }, (_, i) => <i key={i} className={i < g.ap ? 'on' : ''} />)}<small>あと{g.ap}回</small></span>
        <span className="grow" />
        <button className="icon help-btn" onClick={() => { sfx('tap'); setUI({ help: true }); }} aria-label="あそびかた">？</button>
        <button className="icon" onClick={() => { setMuted(!mute); setM(!mute); if (mute) sfx('tap'); }} aria-label={mute ? '音を出す' : '消音'}>{mute ? '🔇' : '🔊'}</button>
        <button className="icon" onClick={onSettings} aria-label="設定">⚙</button>
      </div>
      <div className="status-res">
        <span>金<b>{g.gold}</b></span><span className={low ? 'warn' : ''}>食料<b>{g.food}</b><small>1日{eat}消費</small></span><span>控えの兵<b>{g.troops}</b></span>
        <span className="goal">味方の拠点<b>{pacifiedCount(g)}/{BASES.length}</b></span>
      </div>
    </header>
  );
}

function GuideBar({ g, go }: { g: GameState; go: (s: Step) => void }) {
  const busy = !!useUI().busy; const st = nextStep(g);
  return (
    <div className="guide"><div>{busy ? <b className="thinking">結果を判定中<i>．</i><i>．</i><i>．</i></b> : <b><em>つぎは</em>{st.text}</b>}<small>{busy ? 'サイコロの結果で物語が決まります' : st.why}</small></div><button className="btn primary" disabled={busy} onClick={() => go(st)}>{st.button}</button></div>
  );
}

function MapView() {
  const { game, selected } = useUI(); const g = game!;
  const ref = useRef<HTMLCanvasElement>(null); const r = useRef<MapRenderer | null>(null);
  useEffect(() => { const m = new MapRenderer(ref.current!); r.current = m; return () => m.destroy(); }, []);
  useEffect(() => { r.current?.update(g, selected); });
  return (
    <div className="map">
      <div className="map-in">
        <canvas ref={ref} aria-hidden />
        {BASES.map((b) => <button key={b.id} className="spot" style={{ left: `${(b.x / LW) * 100}%`, top: `${((b.y + 3) / MAP_H) * 100}%` }} onClick={() => selectBase(b.id)} aria-pressed={selected === b.id} aria-label={`${b.name}（${factionName(g.bases[b.id]!.owner, g)}）`} />)}
        {g.coalition > 0 && <div className="ribbon">全勢力が手を組んで攻めてくる！ あと{g.coalition}日</div>}
      </div>
    </div>
  );
}

/** 選んでいる拠点が「誰のもので、いま攻めたらどうなるか」 */
function BaseCard({ g, id, tab, onMarch }: { g: GameState; id: string; tab: Tab; onMarch: () => void }) {
  const b = g.bases[id]!; const f = factionInfo(g, b.owner); const mine = b.owner === PLAYER; const here = mine ? [] : enemiesAt(g, id);
  const boss = here.find((c) => c.lord) ?? here[0]; const reach = isReachable(g, id); const o = mine ? null : odds(forceRatio(g, id)); const st = g.factions[b.owner]?.stance ?? 'neutral';
  return (
    <div className="basecard">
      <PixelPortrait id={mine ? 'noa' : boss?.sprite ?? `mob:${b.owner}:guard`} size={48} lord={boss?.lord} />
      <div className="basecard-main">
        <p><b>{baseName(id)}</b><span style={{ color: f.color }}>{mine ? '自分の拠点' : f.name}</span>{!mine && <span className={`rel ${st}`}>{STANCE_LABEL[st]}</span>}</p>
        <p className="sub2">{mine ? `守りの兵${b.garrison}・城の守り${b.defense}` : `敵兵${b.garrison}${here.length ? `＋将${here.length}人（${here.map((c) => `${c.lord ? '★' : ''}${c.name}`).join('、')}）` : '・将はいない'}`}</p>
        {b.tags.length > 0 && <p className="badges"><Tags tags={b.tags} /></p>}
      </div>
      {o && (reach ? <button className={`attack ${o.tone}`} aria-label={`${baseName(id)}を攻める。${o.label}`} disabled={tab === 'march'} onClick={onMarch}><b>{o.mark}{o.label}</b><small>{tab === 'march' ? '下で編成' : '攻める ⚔'}</small></button> : <span className="far">まだ道が<br />つながって<br />いない</span>)}
    </div>
  );
}

function Log() {
  const { game, busy } = useUI(); const g = game!; const ref = useRef<HTMLDivElement>(null); const shown = useRef(false); const last = g.log.at(-1)?.id;
  useEffect(() => { const el = ref.current; if (!el) return; const e = el.querySelector<HTMLElement>('[data-last]'); el.scrollTo({ top: busy || !e ? el.scrollHeight : Math.max(0, Math.min(e.offsetTop - 34, el.scrollHeight)), behavior: shown.current ? 'smooth' : 'auto' }); shown.current = true; }, [last, busy]);
  const list = g.log.slice(-60);
  return (
    <div className="log" ref={ref} tabIndex={0} aria-label="セッションログ" aria-live="polite">
      {list.map((l, i) => (
        <article key={l.id} className={`entry ${l.kind}`} {...(i === list.length - 1 ? { 'data-last': '' } : {})}>
          {l.title && <h4>{l.title}</h4>}
          {l.dice && <DiceLine d={l.dice} />}
          <Badges list={l.badges} />
          <p>{l.text}</p>
        </article>
      ))}
      {busy && <div className="thinking">結果を判定中<i>．</i><i>．</i><i>．</i></div>}
    </div>
  );
}

function ActPanel() {
  const { game, busy, selected } = useUI(); const g = game!;
  const [text, setText] = useState(''); const [tag, setTag] = useState<string | null>(null);
  const it = tag ? INTENT[tag]! : null;
  const sel = selected ?? 'ferry';
  const own = g.bases[sel]!.owner === PLAYER;
  const go = () => {
    const t = text.trim() || (it ? (it.id === 'independ' ? '独立を宣言し、新たな旗を掲げる' : `${it.scope === 'own' ? (own ? baseName(sel) : baseName(g.factions[PLAYER]?.capital ?? 'fort')) : baseName(sel)}で${it.label}を仕掛ける`) : '');
    if (!t) return;
    void performAction(t, { tag }); setText(''); setTag(null); (document.activeElement as HTMLElement | null)?.blur();
  };
  const draft = text.trim() || (it ? `${baseName(sel)}で${it.label}` : '');
  const look = draft ? preview(g, draft, tag, sel) : null;
  return (
    <div className="act">
      <div className="suggest">
        <p className="cap">{own ? 'おすすめの作戦' : `${baseName(sel)}への作戦`}<small>押すとすぐ実行（行動1回）</small></p>
        {(g.suggestions.length > 3 ? g.suggestions.filter((_, i) => i !== 2) : g.suggestions).map((s) => { const p = preview(g, s.text, s.tag, sel); return <button key={s.text} disabled={!!busy || g.ap < 1} onClick={() => void performAction(s.text, { tag: s.tag })}><span>{p?.icon ?? '✦'}</span><div>{s.text}{p && <small>→ {p.effect}</small>}</div>{p && <Rate p={p.rate} />}</button>; })}
      </div>
      <div className="compose">
        {look ? <p className="look"><b>{look.icon}{look.label}</b><span>{look.effect}</span><small>{look.actor}が担当</small><Rate p={look.rate} /></p>
          : <p className="cap">自分で考える<small>やり方を選ぶか、文章で書く</small></p>}
        <div className="chips">{APPROACHES.map((a) => { const i = INTENT[a]!; return <button key={a} className={tag === a ? 'on' : ''} aria-pressed={tag === a} onPointerDown={(e) => e.preventDefault()} onClick={() => { sfx('tap'); setTag(tag === a ? null : a); }}>{i.icon}{i.label}</button>; })}</div>
        <form onSubmit={(e) => { e.preventDefault(); go(); }}>
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={300} enterKeyHint="send" aria-label="自由に書く作戦" placeholder={it ? `${it.label}のやり方（書かなくてもOK）` : '例：井戸に眠り薬を入れる'} />
          <button className="btn primary" disabled={!!busy || g.ap < 1 || (!text.trim() && !tag)}>実行</button>
        </form>
      </div>
    </div>
  );
}
const Rate = ({ p }: { p: number }) => <em className={`rate ${rateTone(p)}`}><small>成功</small>{p}%</em>;

export function GameScreen({ onSettings }: { onSettings: () => void }) {
  const ui = useUI(); const g = ui.game!; const [tab, setTab] = useState<Tab>('act');
  const caps = captives(g).length; const id = ui.selected ?? 'fort';
  const tabs: [Tab, string, string, number][] = [['act', '作戦', '💡', 0], ['march', '攻める', '⚔', 0], ['home', '国づくり', '🏯', 0], ['officers', '仲間', '👥', caps], ['bag', '情報', '📜', 0]];
  const go = (s: Step) => {
    if (s.go === 'next') { nextTurn(); return; }
    if (s.go === 'refill') { refill(); return; }
    sfx('confirm'); if (s.go.base) selectBase(s.go.base); setTab(s.go.tab);
  };
  return (
    <main className={`game tab-${tab}`}>
      <StatusBar g={g} onSettings={onSettings} />
      <GuideBar g={g} go={go} />
      <MapView />
      <BaseCard g={g} id={id} tab={tab} onMarch={() => { sfx('tap'); setTab('march'); }} />
      <Log />
      <div className="panel">
        {tab === 'act' ? <ActPanel /> : tab === 'march' ? <MarchPanel /> : tab === 'home' ? <DomesticPanel /> : tab === 'officers' ? <OfficerPanel /> : <BagPanel />}
      </div>
      <nav className="tabs">
        {tabs.map(([t, label, icon, n]) => <button key={t} className={tab === t ? 'on' : ''} aria-current={tab === t} onClick={() => { sfx('tap'); setTab(t); }}><span>{icon}</span>{label}{n > 0 && <em>{n}</em>}</button>)}
        <button className={`end ${g.ap <= 0 ? 'glow' : ''}`} disabled={!!ui.busy} onClick={nextTurn}><span>🌙</span>次の日へ</button>
      </nav>
    </main>
  );
}

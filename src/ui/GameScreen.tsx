import { useEffect, useRef, useState } from 'react';
import type * as React from 'react';
import { nextTurn, performAction, refill, selectBase, setUI, useUI } from '../store/game';
import { stage } from '../three/stage';
import { MapView as Diorama } from '../three/mapView';
import { BASES } from '../data/bases';
import { APPROACHES, INTENT } from '../data/intents';
import { PLAYER, STANCE_LABEL, WORLD } from '../data/world';
import { baseName, captives, enemiesAt, factionInfo, factionName, foodUpkeep, isReachable, pacifiedCount } from '../core/state';
import { attackable, nextStep, odds, preview, rateTone, type GuideTab, type Step } from '../core/guide';
import { forceRatio } from '../core/battle';
import { isMuted, setMuted, sfx } from '../audio/sfx';
import type { GameState } from '../core/types';
import { dailyGrowth, growthBonus, stageName, stageOf, STAGES, toNext } from '../core/growth';
import { gardenOf } from '../core/strategy';
import { Face, Icon, Leaves, Tags } from './bits';
import { MarchPanel, BagPanel, OfficerPanel, DomesticPanel } from './Panels';

type Tab = GuideTab | 'bag';

function StatusBar({ g, onSettings }: { g: GameState; onSettings: () => void }) {
  const [mute, setM] = useState(isMuted());
  const eat = foodUpkeep(g); const low = g.food < eat * 2;
  return (
    <header className="status">
      <div className="status-top">
        <span className="day"><b>{g.endless ? g.turn : Math.min(g.turn, WORLD.deadline)}</b>日目{!g.endless && <small>全{WORLD.deadline}日</small>}</span>
          <span className="ap" aria-label={`行動 あと${g.ap}回`}>{Array.from({ length: Math.max(g.maxAp, g.ap) }, (_, i) => <i key={i} className={i < g.ap ? 'on' : ''} />)}<small>行動あと{g.ap}回</small></span>
        <span className="grow" />
        <button className="icon" onClick={() => { sfx('tap'); setUI({ help: true }); }} aria-label="あそびかた"><Icon n="help" /></button>
        <button className="icon" onClick={() => { setMuted(!mute); setM(!mute); if (mute) sfx('tap'); }} aria-label={mute ? '音を出す' : '消音'}><Icon n={mute ? 'mute' : 'sound'} /></button>
        <button className="icon" onClick={onSettings} aria-label="設定"><Icon n="gear" /></button>
      </div>
      <div className="status-res">
        <span>金<b>{g.gold}</b></span><span className={low ? 'warn' : ''}>食料<b>{g.food}</b><small>毎日-{eat}</small></span><span>控えの兵<b>{g.troops}</b></span><span className="goal">味方の島<b>{pacifiedCount(g)}</b>/{BASES.length}</span>
      </div>
    </header>
  );
}

function GuideBar({ g, tab, id, go }: { g: GameState; tab: Tab; id: string; go: (s: Step) => void }) {
  const busy = !!useUI().busy; const st = nextStep(g);
  // もうその画面を開いているなら、同じ行き先のボタンは出さない
  const here = typeof st.go === 'object' && st.go.tab === tab && (!st.go.base || st.go.base === id);
  return (
    <div className="guide"><div>{busy ? <b className="thinking">結果を判定中<i>．</i><i>．</i><i>．</i></b> : <b>{st.text}</b>}<small>{busy ? 'サイコロの結果で物語が決まります' : st.why}</small></div>{!here && <button className="btn primary" disabled={busy} onClick={() => go(st)}>{st.button}</button>}</div>
  );
}

/** 近くで見ている島の育ち具合 */
function GardenBar({ g, id, own, onClose }: { g: GameState; id: string; own: boolean; onClose?: () => void }) {
  const b = g.bases[id]!; const list = BASES.filter((q) => !own || g.bases[q.id]!.owner === PLAYER).map((q) => q.id); const at = list.indexOf(id); const go = (d: number) => selectBase(list[(at + d + list.length) % list.length]!);
  const st = stageOf(b.growth); const last = useRef({ id, st }); const [up, setUp] = useState(0); const day = dailyGrowth(g, b); const rest = toNext(b.growth);
  useEffect(() => { const was = last.current; last.current = { id, st }; if (was.id !== id || st <= was.st) return; setUp(st); sfx('success'); const t = setTimeout(() => setUp(0), 2200); return () => clearTimeout(t); }, [id, st]);
  return (
    <>
      {up > 0 && <p className="grown" key={up}>「{STAGES[up]}」に育った</p>}
      <div className="garden">
        {list.length > 1 && <button className="icon" onClick={() => go(-1)} aria-label="前の島"><Icon n="left" /></button>}
        <div><p><b>{baseName(id)}</b><em>{stageName(b.growth)}</em><Leaves v={b.growth} /></p><small>{[rest ? `あと${rest}で${STAGES[st + 1]}` : 'いちばん育った姿', day ? `毎朝${day > 0 ? '+' : ''}${day}` : '', b.owner === PLAYER && growthBonus(b.growth) ? `収入+${growthBonus(b.growth)}%` : ''].filter(Boolean).join('・')}</small></div>
        {list.length > 1 && <button className="icon" onClick={() => go(1)} aria-label="次の島"><Icon n="right" /></button>}
        {onClose && <button className="icon" onClick={onClose} aria-label="地図に戻る"><Icon n="close" /></button>}
      </div>
    </>
  );
}

function MapView({ near, own, onNear }: { near: string | null; own: boolean; onNear: (on: boolean) => void }) {
  const { game, selected, scene, report, help, dice } = useUI(); const g = game!; const hold = !!(scene || report || help || dice || g.pendingEvent || g.pendingAttack || g.ending);
  const host = useRef<HTMLDivElement>(null); const view = useRef<Diorama | null>(null); const notes = useRef<Record<string, HTMLButtonElement | null>>({});
  useEffect(() => { const v = new Diorama(BASES.map((b) => ({ id: b.id, name: b.name, el: notes.current[b.id]! }))); view.current = v; stage.show(host.current!, v); return () => stage.hide(v); }, []);
  useEffect(() => { view.current?.update(g, selected, near, hold); });
  const open = new Set(attackable(g));
  return (
    <div className={`world ${near ? 'near' : ''}`} ref={host}>
      {BASES.map((b) => { const st = g.bases[b.id]!; const f = factionInfo(g, st.owner); const mine = st.owner === PLAYER; const o = open.has(b.id) ? odds(forceRatio(g, b.id)) : null; return (
        <button key={b.id} ref={(e) => { notes.current[b.id] = e; }} className={`place ${mine ? 'mine' : ''} ${g.pendingAttack?.baseId === b.id ? 'alarm' : ''}`} style={{ '--c': f.color } as React.CSSProperties} onClick={() => selectBase(b.id)} aria-pressed={selected === b.id} tabIndex={near ? -1 : 0} aria-label={`${b.name}（${factionName(st.owner, g)}）兵${st.garrison}${o ? ` ${o.label}` : ''}`}>
          <span><b>{b.name}</b>{st.garrison}</span>{o && <em className={o.tone}>{o.label}</em>}
        </button>); })}
      {near ? <GardenBar g={g} id={near} own={own} onClose={own ? undefined : () => { sfx('tap'); onNear(false); }} /> : <button className="look-near" onClick={() => { sfx('tap'); onNear(true); }} aria-label={`${baseName(selected ?? 'fort')}を近くで見る`}><Icon n="zoom" /></button>}
      {g.coalition > 0 && <div className="ribbon">全勢力が手を組んで攻めてくる。あと{g.coalition}日</div>}
    </div>
  );
}

/** 選んでいる拠点が「誰のもので、いま攻めたらどうなるか」 */
function BaseCard({ g, id, tab, onMarch }: { g: GameState; id: string; tab: Tab; onMarch: () => void }) {
  const b = g.bases[id]!; const f = factionInfo(g, b.owner); const mine = b.owner === PLAYER; const here = mine ? [] : enemiesAt(g, id);
  const boss = here.find((c) => c.lord) ?? here[0]; const reach = isReachable(g, id); const o = mine ? null : odds(forceRatio(g, id)); const st = g.factions[b.owner]?.stance ?? 'neutral';
  return (
    <div className="basecard">
      <Face id={mine ? 'noa' : boss?.sprite ?? `mob:${b.owner}:guard`} size={50} lord={boss?.lord} />
      <div className="basecard-main">
        <p><b>{baseName(id)}</b><span style={{ color: f.color }}>{mine ? '自分の拠点' : f.name}</span>{!mine && <span className={`rel ${st}`}>{STANCE_LABEL[st]}</span>}<span className="grew">{stageName(b.growth)}<Leaves v={b.growth} /></span></p>
        <p className="sub2">{mine ? `守りの兵${b.garrison}・城の守り${b.defense}` : `敵兵${b.garrison}${here.length ? `＋将${here.length}人（${here.map((c) => `${c.lord ? '★' : ''}${c.name}`).join('、')}）` : '・将はいない'}`}</p>
        {b.tags.length > 0 && <p className="badges"><Tags tags={b.tags} /></p>}
      </div>
      {o && (reach ? <button className={`attack ${o.tone}`} aria-label={`${baseName(id)}を攻める。${o.label}`} disabled={tab === 'march'} onClick={onMarch}><b>{tab === 'march' ? '下で編成' : '攻める'}</b><small>{o.label}</small></button> : <span className="far">まだ道が<br />つながって<br />いない</span>)}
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
        {(g.suggestions.length > 3 ? g.suggestions.filter((_, i) => i !== 2) : g.suggestions).map((s) => { const p = preview(g, s.text, s.tag, sel); return <button key={s.text} disabled={!!busy || g.ap < 1} onClick={() => void performAction(s.text, { tag: s.tag })}><div>{s.text}{p && <small>{p.effect}</small>}</div>{p && <Rate p={p.rate} />}</button>; })}
      </div>
      <div className="compose">
        {look ? <p className="look"><b>{look.label}</b><span>{look.effect}</span><small>{look.actor}が担当</small><Rate p={look.rate} /></p> : null}
        <div className="chips">{APPROACHES.map((a) => { const i = INTENT[a]!; return <button key={a} className={tag === a ? 'on' : ''} aria-pressed={tag === a} onPointerDown={(e) => e.preventDefault()} onClick={() => { sfx('tap'); setTag(tag === a ? null : a); }}>{i.label}</button>; })}</div>
        <form onSubmit={(e) => { e.preventDefault(); go(); }}>
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={300} enterKeyHint="send" aria-label="自由に書く作戦" placeholder={it ? `${it.label}のやり方（なくてもOK）` : '自由に書く　例：井戸に眠り薬'} />
          <button className="btn primary" disabled={!!busy || g.ap < 1 || (!text.trim() && !tag)}>実行</button>
        </form>
      </div>
    </div>
  );
}
const Rate = ({ p }: { p: number }) => <em className={`rate ${rateTone(p)}`}><small>成功</small>{p}%</em>;

export function GameScreen({ onSettings }: { onSettings: () => void }) {
  const ui = useUI(); const g = ui.game!; const [tab, setTab] = useState<Tab>('act'); const [close, setClose] = useState(false);
  const caps = captives(g).length; const id = ui.selected ?? 'fort';
  // 国づくりの間は、育てる島を近くで映す
  const near = tab === 'home' ? (g.bases[id]!.owner === PLAYER ? id : gardenOf(g)) : close ? id : null;
  const tabs: [Tab, string, number][] = [['act', '作戦', 0], ['march', '攻める', 0], ['home', '国づくり', 0], ['officers', '仲間', caps], ['bag', '記録', 0]];
  const go = (s: Step) => {
    if (s.go === 'next') { nextTurn(); return; }
    if (s.go === 'refill') { refill(); return; }
    sfx('confirm'); if (s.go.base) selectBase(s.go.base); setTab(s.go.tab);
  };
  return (
    <main className={`game tab-${tab}`}>
      <StatusBar g={g} onSettings={onSettings} />
      <MapView near={near} own={tab === 'home'} onNear={setClose} />
      <section className="desk">
        <GuideBar g={g} tab={tab} id={id} go={go} />
        {(tab === 'act' || tab === 'march') && <BaseCard g={g} id={id} tab={tab} onMarch={() => { sfx('tap'); setTab('march'); }} />}
        <div className="panel">
          {tab === 'act' ? <ActPanel /> : tab === 'march' ? <MarchPanel /> : tab === 'home' ? <DomesticPanel /> : tab === 'officers' ? <OfficerPanel /> : <BagPanel />}
        </div>
      </section>
      <nav className="tabs">
        {tabs.map(([t, label, n]) => <button key={t} className={tab === t ? 'on' : ''} aria-current={tab === t} onClick={() => { sfx('tap'); setTab(t); }}><Icon n={t} />{label}{n > 0 && <em>{n}</em>}</button>)}
        <button className={`end ${g.ap <= 0 ? 'glow' : ''}`} disabled={!!ui.busy} onClick={nextTurn}><Icon n="next" />次の日へ</button>
      </nav>
    </main>
  );
}

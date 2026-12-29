import { useEffect, useRef, useState } from 'react';
import { nextTurn, performAction, selectBase, useUI } from '../store/game';
import { MapRenderer, MAP_H } from '../render/mapRenderer';
import { LW } from '../render/surface';
import { BASES } from '../data/bases';
import { APPROACHES, INTENT } from '../data/intents';
import { PLAYER, STANCE_LABEL, WORLD } from '../data/world';
import { baseName, captives, enemiesAt, factionInfo, factionName, foodUpkeep, hasTag, pacifiedCount } from '../core/state';
import { karmaLabel } from '../core/reputation';
import { isMuted, setMuted, sfx } from '../audio/sfx';
import { isConfigured } from '../gm/providers';
import type { GameState } from '../core/types';
import { Badges, DiceLine, Tags } from './bits';
import { MarchPanel, BagPanel, OfficerPanel, DomesticPanel } from './Panels';

type Tab = 'act' | 'march' | 'home' | 'officers' | 'bag';

export function StatusBar({ g, onSettings }: { g: GameState; onSettings: () => void }) {
  const [mute, setM] = useState(isMuted());
  const low = g.food < foodUpkeep(g) * 2;
  return (
    <header className="status">
      <div className="status-top">
        <span className="day">{g.endless ? g.turn : Math.min(g.turn, WORLD.deadline)}<small>{g.endless ? '日目' : `/${WORLD.deadline}日`}</small></span>
        <span className="ap" aria-label={`行動力 ${g.ap}`}>{Array.from({ length: Math.max(g.maxAp, g.ap) }, (_, i) => <i key={i} className={i < g.ap ? 'on' : ''} />)}</span>
        <span className="epithet">{g.suzerain ? `【${factionInfo(g, g.suzerain).short}傘下】` : ''}{g.factions[PLAYER]?.name && g.factions[PLAYER]!.name !== '灰狼衆' ? `《${g.factions[PLAYER]!.name}》` : ''}{g.title}</span>
        <button className="icon" onClick={() => { setMuted(!mute); setM(!mute); if (mute) sfx('tap'); }} aria-label={mute ? '音を出す' : '消音'}>{mute ? '🔇' : '🔊'}</button>
        <button className="icon" onClick={onSettings} aria-label="設定">⚙</button>
      </div>
      <div className="status-res">
        <span>金<b>{g.gold}</b></span><span className={low ? 'warn' : ''}>糧<b>{g.food}</b></span><span>兵<b>{g.troops}</b></span>
        <span className={g.karma >= 25 ? 'good' : g.karma <= -25 ? 'evil' : ''}>業<b>{g.karma > 0 ? '+' : ''}{g.karma}</b><small>{karmaLabel(g.karma)}</small></span>
        <span>平定<b>{pacifiedCount(g)}/{BASES.length}</b></span>
      </div>
    </header>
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
        {g.coalition > 0 && <div className="ribbon">灰狼討伐連合 あと{g.coalition}日</div>}
      </div>
    </div>
  );
}

export function BaseLine({ g, id }: { g: GameState; id: string }) {
  const b = g.bases[id]!; const f = factionInfo(g, b.owner); const here = enemiesAt(g, id);
  return (
    <div className="baseline">
      <b>{baseName(id)}</b><span style={{ color: f.color }}>{f.short}{b.owner !== PLAYER && g.factions[b.owner] && `・${STANCE_LABEL[g.factions[b.owner]!.stance]}`}</span>
      {here.length > 0 && <span>将：{here.map((c) => `${c.name}${hasTag(c, '弱点看破') ? '◎' : ''}`).join('、')}</span>}<Tags tags={b.tags} />
    </div>
  );
}

function Log() {
  const { game, busy } = useUI(); const g = game!; const ref = useRef<HTMLDivElement>(null); const last = g.log.at(-1)?.id;
  useEffect(() => { const el = ref.current; if (!el) return; const e = el.querySelector<HTMLElement>('[data-last]'); el.scrollTo({ top: busy || !e ? el.scrollHeight : Math.max(0, Math.min(e.offsetTop - 34, el.scrollHeight)), behavior: 'smooth' }); }, [last, busy]);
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
      {busy && <div className="thinking">GMが裁定中<i>．</i><i>．</i><i>．</i></div>}
    </div>
  );
}

function ActPanel() {
  const { game, busy, selected, llm } = useUI(); const g = game!;
  const [text, setText] = useState(''); const [tag, setTag] = useState<string | null>(null);
  const it = tag ? INTENT[tag]! : null;
  const sel = selected ?? 'ferry';
  const go = () => {
    const own = g.bases[sel]!.owner === PLAYER;
    const t = text.trim() || (it ? (it.id === 'independ' ? '独立を宣言し、新たな旗を掲げる' : `${it.scope === 'own' ? (own ? baseName(sel) : baseName(g.factions[PLAYER]?.capital ?? 'fort')) : baseName(sel)}で${it.label}を仕掛ける`) : '');
    if (!t) return;
    void performAction(t, { tag }); setText(''); setTag(null); (document.activeElement as HTMLElement | null)?.blur();
  };
  return (
    <div className="act">
      <div className="suggest">{g.suggestions.map((s) => <button key={s.text} disabled={!!busy} onClick={() => void performAction(s.text, { tag: s.tag })}><span>{INTENT[s.tag]?.icon ?? '✦'}</span>{s.text}</button>)}</div>
      <div className="compose">
        <div className="chips">{APPROACHES.map((a) => { const i = INTENT[a]!; return <button key={a} className={tag === a ? 'on' : ''} aria-pressed={tag === a} onPointerDown={(e) => e.preventDefault()} onClick={() => { sfx('tap'); setTag(tag === a ? null : a); }}>{i.icon}{i.label}</button>; })}</div>
        <form onSubmit={(e) => { e.preventDefault(); go(); }}>
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={300} enterKeyHint="send" aria-label="自由行動" placeholder={it ? `${baseName(sel)}に${it.label}…どうやって？` : isConfigured(llm) ? '何でも宣言できる（AI-GM）' : '何でも宣言できる'} />
          <button className="btn primary" disabled={!!busy || (!text.trim() && !tag)}>実行</button>
        </form>
      </div>
    </div>
  );
}

export function GameScreen({ onSettings }: { onSettings: () => void }) {
  const ui = useUI(); const g = ui.game!; const [tab, setTab] = useState<Tab>('act');
  const caps = captives(g).length; const mods = g.battleMods.length;
  const tabs: [Tab, string, string, number][] = [['act', '策', '✒', 0], ['march', '出陣', '⚔', mods], ['home', '内政', '🏯', 0], ['officers', '武将', '👥', caps], ['bag', '軍議', '📜', 0]];
  return (
    <main className={`game tab-${tab}`}>
      <StatusBar g={g} onSettings={onSettings} />
      <MapView />
      <BaseLine g={g} id={ui.selected ?? 'fort'} />
      <Log />
      <div className="panel">
        {tab === 'act' ? <ActPanel /> : tab === 'march' ? <MarchPanel /> : tab === 'home' ? <DomesticPanel /> : tab === 'officers' ? <OfficerPanel /> : <BagPanel />}
      </div>
      <nav className="tabs">
        {tabs.map(([id, label, icon, n]) => <button key={id} className={tab === id ? 'on' : ''} aria-current={tab === id} onClick={() => { sfx('tap'); setTab(id); }}><span>{icon}</span>{label}{n > 0 && <em>{n}</em>}</button>)}
        <button className={`end ${g.ap <= 0 ? 'glow' : ''}`} disabled={!!ui.busy} onClick={nextTurn}><span>🌙</span>夜を明かす</button>
      </nav>
    </main>
  );
}

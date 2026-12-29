import { useState } from 'react';
import { performAction, refill, runCommand, setFormation, startAttack, treat, useUI } from '../store/game';
import { COMMANDS, coalitionPressure } from '../core/strategy';
import { forceRatio, reserveSquads, RESERVE_UNIT } from '../core/battle';
import { allies, baseName, basesOf, captives, charDef, factionInfo, factionName, foodUpkeep, hasTag, isReachable, totalTroops } from '../core/state';
import { PLAYER, STANCE_LABEL } from '../data/world';
import { BASE } from '../data/bases';
import { CLASSES } from '../data/classes';
import { SKILLS } from '../data/skills';
import { REP_LABEL } from '../core/reputation';
import { STAT_LABEL } from '../core/dice';
import type { CharState, GameState, RepKey, StatKey } from '../core/types';
import { sfx } from '../audio/sfx';
import { Meter, PixelPortrait, PixelSprite, Sheet, Tags } from './bits';

/* ───── 出陣 ───── */
const odds = (r: number): [string, string] => (r >= 1.7 ? ['圧倒的優勢', 'good'] : r >= 1.15 ? ['優勢', 'good'] : r >= 0.85 ? ['互角', ''] : r >= 0.6 ? ['劣勢', 'warn'] : ['無謀', 'bad']);

export function MarchPanel() {
  const ui = useUI(); const g = ui.game!; const id = ui.selected; const [slot, setSlot] = useState<number | null>(null);
  const target = id && g.bases[id]!.owner !== PLAYER ? id : null; const reach = target ? isReachable(g, target) : false;
  const mods = g.battleMods.filter((m) => !target || m.baseId === null || m.baseId === target);
  const [label, tone] = target ? odds(forceRatio(g, target)) : ['', ''];
  const place = (cid: string | null) => {
    if (slot === null) return;
    const f = [...g.formation]; const from = cid ? f.indexOf(cid) : -1;
    if (from >= 0) f[from] = f[slot] ?? null;
    f[slot] = cid; setFormation(f); setSlot(null);
  };
  const st = target ? g.factions[g.bases[target]!.owner]!.stance : 'war';
  return (
    <div className="march">
      <div className="march-head">
        {target ? <><b>{baseName(target)}</b><span>守備兵{g.bases[target]!.garrison}・防御{g.bases[target]!.defense}</span><span className={`odds ${tone}`}>{label}</span></> : <span>地図で攻める拠点を選ぶ</span>}
        <button className="btn primary" disabled={!target || !reach || g.ap < 2 || !!ui.busy} onClick={() => target && startAttack(target)}>{target && !reach ? '街道が未接続' : '出陣 AP2'}</button>
      </div>
      {target && reach && st !== 'war' && <p className="hint">{STANCE_LABEL[st]}の相手です。攻めれば{st === 'neutral' ? '宣戦布告' : '裏切り'}になります。</p>}
      {mods.length > 0 && <div className="badges">{mods.map((m) => <span key={m.id} className={`badge ${m.type === 'alert' || m.type === 'ambushed' ? 'bad' : 'good'}`}>{m.label}{!target && m.baseId ? `＠${baseName(m.baseId)}` : ''}</span>)}</div>}
      <div className="form-grid">
        {[3, 0, 4, 1, 5, 2].map((i) => { const c = g.formation[i] ? g.chars[g.formation[i]!] : null; return (
          <button key={i} className={`cell ${slot === i ? 'on' : ''}`} onClick={() => { sfx('tap'); setSlot(slot === i ? null : i); }} aria-label={`${i < 3 ? '前衛' : '後衛'}${(i % 3) + 1} ${c?.name ?? '空き'}`}>
            <small>{i < 3 ? '前衛' : '後衛'}</small>{c ? <><PixelPortrait id={c.sprite} size={36} lord={c.lord} /><span>{c.name}<em>{c.troops}/{c.maxTroops}</em></span></> : <span className="empty">＋</span>}
          </button>); })}
      </div>
      <div className="row"><button className="btn" onClick={refill}>全隊に補充</button><span className="hint">空き枠には予備兵が{RESERVE_UNIT}人ずつ入る（今は{reserveSquads(g)}隊）</span></div>
      {slot !== null && <Sheet title={`${slot < 3 ? '前衛' : '後衛'}に置く`} onClose={() => setSlot(null)}>
        <p className="hint">前衛は後衛を近接攻撃から守る。近接職を後衛に置くと力が落ちる。</p>
        <div className="cards">{allies(g).map((c) => <button key={c.id} className="card" onClick={() => place(c.id)}><PixelPortrait id={c.sprite} size={44} lord={c.lord} /><div><b>{c.name}</b><small>{CLASSES[c.cls].name}・{CLASSES[c.cls].row === 'front' ? '前衛向き' : '後衛向き'}</small><small>兵{c.troops}/{c.maxTroops}</small></div></button>)}
          {g.formation[slot] && <button className="btn" onClick={() => place(null)}>外す</button>}</div>
      </Sheet>}
    </div>
  );
}

/* ───── 内政 ───── */
export function DomesticPanel() {
  const ui = useUI(); const g = ui.game!;
  const otherFactions = Object.values(g.factions).filter((f) => f.id !== PLAYER);
  return (
    <div className="home">
      {g.suzerain && g.factions[g.suzerain]?.alive && (
        <div className="suzerain-bar">
          <span>《{factionName(g.suzerain, g)}》に臣従中（毎朝貢納）</span>
          <button className="btn primary" disabled={!!ui.busy || g.ap < 1} onClick={() => void performAction(`宗主${factionName(g.suzerain!, g)}に反旗を翻して独立する`, { tag: 'independ' })}>反旗・独立 AP1</button>
        </div>
      )}
      <div className="cmds">{COMMANDS.map((c) => { const no = c.can(g); return <button key={c.id} className="cmd" disabled={!!ui.busy || g.ap < c.ap || !!no} onClick={() => runCommand(c.id)}><span>{c.icon}</span><b>{c.label}</b><small>{no ?? c.desc}</small></button>; })}</div>
      <p className="hint">勢力《{factionName(PLAYER, g)}》・領地{basesOf(g, PLAYER).length}・総兵力{totalTroops(g)}・兵糧消費{foodUpkeep(g)}/日</p>
      <h3>諸勢力</h3>
      <ul className="factions">{otherFactions.map((s) => { const f = factionInfo(g, s.id); return <li key={s.id} className={s.alive ? '' : 'dead'}><i style={{ background: f.color }} /><b>{f.name}{g.suzerain === s.id ? '（宗主）' : ''}</b><span>{s.alive ? STANCE_LABEL[s.stance] : '滅亡'}{s.stanceTtl > 0 && s.alive ? `（${s.stanceTtl}日）` : ''}</span><span className={s.relation >= 0 ? 'good' : 'bad'}>{s.alive ? `友好${s.relation}` : ''}</span></li>; })}</ul>
    </div>
  );
}

/* ───── 武将 ───── */
export function OfficerPanel() {
  const g = useUI().game!; const caps = captives(g);
  const [view, setView] = useState<'ally' | 'captive' | 'enemy'>(caps.length ? 'captive' : 'ally'); const [open, setOpen] = useState<string | null>(null);
  const list = view === 'ally' ? allies(g) : view === 'captive' ? caps : Object.values(g.chars).filter((c) => c.status === 'enemy' || c.status === 'free');
  return (
    <div>
      <div className="seg">{([['ally', `味方 ${allies(g).length}`], ['captive', `捕虜 ${caps.length}`], ['enemy', '人物録']] as const).map(([k, l]) => <button key={k} className={view === k ? 'on' : ''} onClick={() => { sfx('tap'); setView(k); }}>{l}</button>)}</div>
      {!list.length && <p className="hint">{view === 'captive' ? '捕虜はいない。敵将を戦で倒すか、攫ってくるといい。' : '該当者なし'}</p>}
      <div className="cards two">{list.map((c) => <button key={c.id} className="card" onClick={() => { sfx('tap'); setOpen(c.id); }}><PixelPortrait id={c.sprite} size={42} lord={c.lord} /><div><b>{c.lord ? '★' : ''}{c.name}</b><small>{CLASSES[c.cls].name} Lv{c.level}</small><small style={{ color: factionInfo(g, c.faction).color }}>{c.status === 'enemy' ? `${factionName(c.faction, g)}・${c.baseId ? baseName(c.baseId) : ''}` : c.status === 'free' ? '在野' : c.id === 'noa' ? '当主' : `忠誠${c.loyalty}`}</small></div></button>)}</div>
      {open && g.chars[open] && <Officer g={g} c={g.chars[open]!} onClose={() => setOpen(null)} />}
    </div>
  );
}

function Officer({ g, c, onClose }: { g: GameState; c: CharState; onClose: () => void }) {
  const d = charDef(c.id); const [sure, setSure] = useState(false); const busy = !!useUI().busy;
  const act = (text: string, tag?: string) => { onClose(); void performAction(text, { tag, charId: c.id }); };
  const done = (how: 'ransom' | 'release' | 'execute') => { onClose(); treat(c.id, how); };
  return (
    <Sheet title={<><small>{c.epithet}</small>{c.name}</>} onClose={onClose}>
      <div className="officer">
        <div className="officer-art">
          <PixelPortrait id={c.sprite} size={86} lord={c.lord} />
          <PixelSprite id={c.sprite} size={52} />
        </div>
        <dl>{(Object.keys(STAT_LABEL) as StatKey[]).map((k) => <div key={k}><dt>{STAT_LABEL[k]}</dt><dd>{c.stats[k]}</dd></div>)}</dl>
      </div>
      <p className="prose">{d?.bio ?? '灰の野からふらりと現れた。過去は語らない。'}</p>
      {hasTag(c, '弱点看破') && d?.hint && <p className="hint strong">弱み：{d.hint}</p>}
      <div className="badges"><Tags tags={c.tags} /></div>
      <Meter label="兵数" v={c.troops} max={c.maxTroops} tone="good" />
      {c.id !== 'noa' && <><Meter label="忠誠" v={c.loyalty} tone="info" /><Meter label="好感" v={c.affection} tone="love" /><Meter label="恐怖" v={c.fear} tone="dark" /></>}
      <ul className="skills">{c.skills.map((s) => SKILLS[s] && <li key={s}><b>{SKILLS[s]!.name}</b>{SKILLS[s]!.desc}</li>)}</ul>
      {c.status === 'captive' && <div className="stack">
        <h3>処遇を決める</h3>
        <div className="grid2">
          <button className="btn primary" disabled={busy || g.ap < 1} onClick={() => act(`${c.name}に胸襟を開き、灰狼への登用を説く`, 'persuade')}>登用する<small>AP1・魅力</small></button>
          <button className="btn" disabled={busy || g.ap < 1} onClick={() => act(`${c.name}を脅し、恐怖で従わせる`, 'threaten')}>脅迫する<small>AP1・武勇</small></button>
          <button className="btn" disabled={busy || g.ap < 1} onClick={() => act(`${c.name}と牢で酒を酌み交わす`, 'feast')}>懐柔する<small>AP1・魅力</small></button>
          <button className="btn" disabled={busy} onClick={() => done('ransom')}>身代金を取る<small>敵に戻る</small></button>
          <button className="btn" disabled={busy} onClick={() => done('release')}>解放する<small>名声と恩</small></button>
          <button className="btn danger" disabled={busy} onClick={() => (sure ? done('execute') : setSure(true))}>{sure ? '本当に処刑する' : '処刑する'}<small>恐怖が広がる</small></button>
        </div></div>}
      {c.status === 'enemy' && <div className="grid2">
        {([['infiltrate', '弱みを探る', `${c.name}の身辺を探り、弱みを掴む`], ['bribe', '買収する', `${c.name}に金貨を積んで買収する`], ['persuade', '引き抜く', `${c.name}に密書を送り、引き抜く`], ...(!c.lord ? [['independ', '独立を促す', `${c.name}を焚きつけ、${factionName(c.faction, g)}から独立させる`]] as const : [['kidnap', '攫う', `${c.name}を夜陰に紛れて攫う`]] as const)] as const).map(([t, l, x]) => <button key={t} className="btn" disabled={busy || g.ap < 1} onClick={() => act(x, t)}>{l}<small>AP1</small></button>)}
      </div>}
      {c.status === 'ally' && c.id !== 'noa' && <div className="grid2">
        <button className="btn" disabled={busy || g.ap < 1} onClick={() => act(`${c.name}に領地を与えて分家独立させる`, 'independ')}>独立させる<small>AP1・新勢力化</small></button>
        <button className="btn ghost" disabled={busy || g.ap < 1} onClick={() => act(`${c.name}を軍から追放する`)}>追放する<small>AP1・離脱</small></button>
      </div>}
      {c.status === 'free' && <button className="btn primary" disabled={busy || g.ap < 1} onClick={() => act(`在野の${c.name}を探し出し、仲間に誘う`, 'persuade')}>仲間に誘う<small>AP1・魅力</small></button>}
    </Sheet>
  );
}

/* ───── 軍議（所持品・仕込み・評判） ───── */
export function BagPanel() {
  const ui = useUI(); const g = ui.game!; const pressure = Math.min(100, (coalitionPressure(g) / 48) * 100);
  return (
    <div>
      <div className="row"><button className="btn" disabled={!!ui.busy} onClick={() => void performAction('次の一手を教えて')}>軍師に相談<small>AP不要</small></button></div>
      <h3>仕込み済みの策</h3>
      {g.battleMods.length ? <ul className="mods">{g.battleMods.map((m) => <li key={m.id}><b>{m.label}</b><span>{m.baseId ? BASE[m.baseId]?.name : '次の戦'}</span></li>)}</ul> : <p className="hint">まだない。「策」で敵を崩せば、次の戦いの開幕に発動する。</p>}
      <h3>所持品</h3>
      {g.items.length ? <ul className="mods">{g.items.map((i) => <li key={i.id}><b>{i.name}{i.qty > 1 ? ` ×${i.qty}` : ''}</b><span>{i.desc}</span></li>)}</ul> : <p className="hint">なし</p>}
      <p className="hint">品名を行動文に書くと、判定+2（使うとなくなる）。</p>
      <h3>世評</h3>
      {(Object.keys(REP_LABEL) as RepKey[]).map((k) => <Meter key={k} label={REP_LABEL[k]} v={g.rep[k]} tone={{ hero: 'good', tyrant: 'bad', schemer: 'info', villain: 'dark' }[k]} />)}
      <Meter label="包囲網" v={g.coalition > 0 ? 100 : pressure} tone="bad" />
      <p className="hint">包囲網が満ちると、諸勢力が討伐連合を組む。英雄の名声が抑えになる。</p>
    </div>
  );
}

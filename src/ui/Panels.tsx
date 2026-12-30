import { useState } from 'react';
import { performAction, refill, runCommand, setFormation, startAttack, treat, useUI } from '../store/game';
import { COMMANDS, coalitionPressure, gardenOf } from '../core/strategy';
import { STAGES, stageOf } from '../core/growth';
import { forces, reserveSquads, RESERVE_UNIT } from '../core/battle';
import { allies, baseName, basesOf, captives, charDef, factionInfo, factionName, foodUpkeep, hasTag, isReachable, totalTroops } from '../core/state';
import { PLAYER, STANCE_LABEL } from '../data/world';
import { BASE } from '../data/bases';
import { CLASSES } from '../data/classes';
import { SKILLS } from '../data/skills';
import { odds, preview } from '../core/guide';
import { MOD_HINT } from '../data/hints';
import { REP_LABEL, karmaLabel } from '../core/reputation';
import { STAT_LABEL } from '../core/dice';
import type { CharState, GameState, RepKey, StatKey } from '../core/types';
import { sfx } from '../audio/sfx';
import { Bust, Meter, Face, Sheet, Tags, plain } from './bits';

/* ───── 出陣 ───── */

export function MarchPanel() {
  const ui = useUI(); const g = ui.game!; const id = ui.selected; const [slot, setSlot] = useState<number | null>(null);
  const target = id && g.bases[id]!.owner !== PLAYER ? id : null; const reach = target ? isReachable(g, target) : false;
  const mods = g.battleMods.filter((m) => !target || m.baseId === null || m.baseId === target);
  const f2 = target ? forces(g, target) : null; const o = f2 ? odds(f2.mine / f2.theirs) : null;
  const place = (cid: string | null) => {
    if (slot === null) return;
    const f = [...g.formation]; const from = cid ? f.indexOf(cid) : -1;
    if (from >= 0) f[from] = f[slot] ?? null;
    f[slot] = cid; setFormation(f); setSlot(null);
  };
  const st = target ? g.factions[g.bases[target]!.owner]!.stance : 'war';
  return (
    <div className="march">
      {target && f2 && o ? <>
        <div className="versus"><span>味方の強さ<b>{f2.mine}</b></span><em className={o.tone}>{o.label}</em><span>敵の強さ<b>{f2.theirs}</b></span></div>
        {mods.length > 0 && <div className="badges">{mods.map((m) => <span key={m.id} className={`badge ${m.type === 'alert' || m.type === 'ambushed' ? 'bad' : 'good'}`}>{m.label}：{MOD_HINT[m.type]}</span>)}</div>}
        {reach && st !== 'war' && <p className="hint strong">{st === 'neutral' ? '今は中立の相手です。攻めると戦争になります。' : `${STANCE_LABEL[st]}中の相手です。攻めると裏切りになり、悪人に近づきます。`}</p>}
        <button className="btn primary wide" disabled={!reach || g.ap < 2 || !!ui.busy} onClick={() => startAttack(target)}>{!reach ? 'まだ道がつながっていない' : g.ap < 2 ? '行動が2回必要（次の日へ）' : `${baseName(target)}に攻め込む`}{reach && g.ap >= 2 && <small>行動を2回使う</small>}</button>
      </> : <p className="hint strong">地図で、攻めたい拠点を押してください。</p>}
      <h3>部隊の編成<small>枠を押すと入れかえられる</small></h3>
      <div className="form-grid">
        {[3, 0, 4, 1, 5, 2].map((i) => { const c = g.formation[i] ? g.chars[g.formation[i]!] : null; return (
          <button key={i} className={`cell ${slot === i ? 'on' : ''}`} onClick={() => { sfx('tap'); setSlot(slot === i ? null : i); }} aria-label={`${i < 3 ? '前列' : '後列'}${(i % 3) + 1} ${c?.name ?? '空き'}`}>
            <small>{i < 3 ? '前列' : '後列'}</small>{c ? <><Face id={c.sprite} size={36} lord={c.lord} /><span>{c.name}<em>{c.troops}/{c.maxTroops}</em></span></> : <span className="empty">＋</span>}
          </button>); })}
      </div>
      <div className="row"><button className="btn" onClick={refill}>兵を補充する</button><span className="hint">行動は減りません。空いた枠には控えの兵が{RESERVE_UNIT}人ずつ入ります（今は{reserveSquads(g)}部隊）</span></div>
      {slot !== null && <Sheet title={`${slot < 3 ? '前列' : '後列'}に置く仲間`} onClose={() => setSlot(null)}>
        <p className="hint">前列がいる間、後列は剣や槍で狙われません。剣や槍の仲間は前列、弓や術の仲間は後列が得意です。</p>
        <div className="cards">{allies(g).map((c) => <button key={c.id} className="card" onClick={() => place(c.id)}><Face id={c.sprite} size={44} lord={c.lord} /><div><b>{c.name}</b><small>{CLASSES[c.cls].name}・{CLASSES[c.cls].row === 'front' ? '前列が得意' : '後列が得意'}</small><small>兵{c.troops}/{c.maxTroops}</small></div></button>)}
          {g.formation[slot] && <button className="btn" onClick={() => place(null)}>外す</button>}</div>
      </Sheet>}
    </div>
  );
}

/* ───── 内政 ───── */
export function DomesticPanel() {
  const ui = useUI(); const g = ui.game!;
  const otherFactions = Object.values(g.factions).filter((f) => f.id !== PLAYER); const plot = g.bases[gardenOf(g, ui.selected)]!; const grow = COMMANDS.find((c) => c.id === 'grow')!; const noGrow = grow.can(g); const next = stageOf(Math.min(100, plot.growth + 16));
  return (
    <div className="home">
      {g.suzerain && g.factions[g.suzerain]?.alive && (
        <div className="suzerain-bar">
          <span>《{factionName(g.suzerain, g)}》に臣従中（毎日お金を納める）</span>
          <button className="btn primary" disabled={!!ui.busy || g.ap < 1} onClick={() => void performAction(`宗主${factionName(g.suzerain!, g)}に反旗を翻して独立する`, { tag: 'independ' })}>独立する（行動1回）</button>
        </div>
      )}
      <button className="btn sprout wide" disabled={!!ui.busy || g.ap < 1 || !!noGrow} onClick={() => runCommand('grow')}>{baseName(plot.id)}を育てる<small>{noGrow ?? `金40・育ち+16${next > stageOf(plot.growth) ? `で「${STAGES[next]}」になる` : ''}`}</small></button>
      <div className="cmds">{COMMANDS.filter((c) => c !== grow).map((c) => { const no = c.can(g); return <button key={c.id} className="cmd" disabled={!!ui.busy || g.ap < c.ap || !!no} onClick={() => runCommand(c.id)}><b>{c.label}</b><small>{no ?? c.desc}</small></button>; })}</div>
      <p className="hint">どれも行動1回。兵は全部で{totalTroops(g)}人、食料は1日{foodUpkeep(g)}減ります（拠点{basesOf(g, PLAYER).length}つからの収入は毎朝入り、島が育つほど増えます）。</p>
      <h3>ほかの勢力<small>友好が80をこえた同盟相手は味方に数える</small></h3>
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
      <div className="seg">{([['ally', `味方 ${allies(g).length}`], ['captive', `捕虜 ${caps.length}`], ['enemy', '敵・その他']] as const).map(([k, l]) => <button key={k} className={view === k ? 'on' : ''} onClick={() => { sfx('tap'); setView(k); }}>{l}</button>)}</div>
      {!list.length && <p className="hint">{view === 'captive' ? '捕虜はいません。戦いで敵の将を倒すと捕まえられます。' : 'だれもいません'}</p>}
      <div className="cards two">{list.map((c) => <button key={c.id} className="card" onClick={() => { sfx('tap'); setOpen(c.id); }}><Face id={c.sprite} size={42} lord={c.lord} /><div><b>{c.lord ? '★' : ''}{c.name}</b><small>{CLASSES[c.cls].name} Lv{c.level}</small><small style={{ color: factionInfo(g, c.faction).color }}>{c.status === 'enemy' ? `${factionName(c.faction, g)}・${c.baseId ? baseName(c.baseId) : ''}` : c.status === 'free' ? 'どこにも属さない' : c.id === 'noa' ? 'あなた' : `忠誠${c.loyalty}`}</small></div></button>)}</div>
      {open && g.chars[open] && <Officer g={g} c={g.chars[open]!} onClose={() => setOpen(null)} />}
    </div>
  );
}

function Officer({ g, c, onClose }: { g: GameState; c: CharState; onClose: () => void }) {
  const d = charDef(c.id); const [sure, setSure] = useState(false); const busy = !!useUI().busy;
  const act = (text: string, tag?: string) => { onClose(); void performAction(text, { tag, charId: c.id }); };
  const chanceOf = (text: string, tag: string) => { const p = preview(g, text, tag, null, c.id); return `行動1回・成功${p?.rate ?? 100}%`; };
  const done = (how: 'ransom' | 'release' | 'execute') => { onClose(); treat(c.id, how); };
  return (
    <Sheet title={<><small>{c.epithet}</small>{c.name}</>} onClose={onClose}>
      <div className="officer">
        <div className="officer-art">
          <Bust id={c.sprite} />
        </div>
        <dl>{(Object.keys(STAT_LABEL) as StatKey[]).map((k) => <div key={k}><dt>{STAT_LABEL[k]}</dt><dd>{c.stats[k]}</dd></div>)}</dl>
      </div>
      <p className="prose">{d?.bio ?? '灰の野からふらりと現れた。過去は語らない。'}</p>
      {hasTag(c, '弱点看破') && d?.hint && <p className="hint strong">弱み：{d.hint}</p>}
      <div className="badges"><Tags tags={c.tags} /></div>
      <Meter label="兵の数" v={c.troops} max={c.maxTroops} tone="good" />
      {c.id !== 'noa' && <><Meter label="忠誠" v={c.loyalty} tone="info" /><Meter label="好感" v={c.affection} tone="love" /><Meter label="恐怖" v={c.fear} tone="dark" /></>}
      <ul className="skills">{c.skills.map((s) => SKILLS[s] && <li key={s}><b>{SKILLS[s]!.name}</b>{SKILLS[s]!.desc}</li>)}</ul>
      {c.status === 'captive' && <div className="stack">
        <h3>この捕虜をどうする？</h3>
        <div className="grid2">
          <button className="btn primary" disabled={busy || g.ap < 1} onClick={() => act(`${c.name}に胸襟を開き、灰狼への登用を説く`, 'persuade')}>仲間に誘う<small>{chanceOf(`${c.name}に胸襟を開き、灰狼への登用を説く`, 'persuade')}</small></button>
          <button className="btn" disabled={busy || g.ap < 1} onClick={() => act(`${c.name}を脅し、恐怖で従わせる`, 'threaten')}>脅して従わせる<small>{chanceOf(`${c.name}を脅し、恐怖で従わせる`, 'threaten')}</small></button>
          <button className="btn" disabled={busy || g.ap < 1} onClick={() => act(`${c.name}と牢で酒を酌み交わす`, 'feast')}>酒で仲良くなる<small>{chanceOf(`${c.name}と牢で酒を酌み交わす`, 'feast')}</small></button>
          <button className="btn" disabled={busy} onClick={() => done('ransom')}>お金と交換<small>敵に戻る</small></button>
          <button className="btn" disabled={busy} onClick={() => done('release')}>逃がしてあげる<small>善人に近づく</small></button>
          <button className="btn danger" disabled={busy} onClick={() => (sure ? done('execute') : setSure(true))}>{sure ? '本当に処刑する' : '処刑する'}<small>悪人に近づく</small></button>
        </div></div>}
      {c.status === 'enemy' && <div className="grid2">
        {([['infiltrate', '弱みを探る', `${c.name}の身辺を探り、弱みを掴む`], ['bribe', '買収する', `${c.name}に金貨を積んで買収する`], ['persuade', '引き抜く', `${c.name}に密書を送り、引き抜く`], ...(!c.lord ? [['independ', '独立を促す', `${c.name}を焚きつけ、${factionName(c.faction, g)}から独立させる`]] as const : [['kidnap', '攫う', `${c.name}を夜陰に紛れて攫う`]] as const)] as const).map(([t, l, x]) => <button key={t} className="btn" disabled={busy || g.ap < 1} onClick={() => act(x, t)}>{l}<small>{chanceOf(x, t)}</small></button>)}
      </div>}
      {c.status === 'ally' && c.id !== 'noa' && <div className="grid2">
        <button className="btn" disabled={busy || g.ap < 1} onClick={() => act(`${c.name}に領地を与えて分家独立させる`, 'independ')}>独立させる<small>行動1回・別の勢力になる</small></button>
        <button className="btn ghost" disabled={busy || g.ap < 1} onClick={() => act(`${c.name}を軍から追放する`)}>追放する<small>行動1回・いなくなる</small></button>
      </div>}
      {c.status === 'free' && <button className="btn primary" disabled={busy || g.ap < 1} onClick={() => act(`在野の${c.name}を探し出し、仲間に誘う`, 'persuade')}>仲間に誘う<small>{chanceOf(`在野の${c.name}を探し出し、仲間に誘う`, 'persuade')}</small></button>}
    </Sheet>
  );
}

/* ───── 記録（所持品・仕込み・評判・出来事） ───── */
export function BagPanel() {
  const ui = useUI(); const g = ui.game!; const pressure = Math.min(100, (coalitionPressure(g) / 48) * 100);
  return (
    <div>
      <div className="row"><button className="btn" disabled={!!ui.busy} onClick={() => void performAction('次の一手を教えて')}>軍師に相談する<small>行動は減りません</small></button></div>
      <h3>次の戦いで発動する作戦</h3>
      {g.battleMods.length ? <ul className="mods">{g.battleMods.map((m) => <li key={m.id}><b>{m.label}</b><span>{m.baseId ? BASE[m.baseId]?.name : '次の戦い'}：{MOD_HINT[m.type]}</span></li>)}</ul> : <p className="hint">まだありません。「作戦」が成功すると、次の戦いが始まる時に発動します。</p>}
      <h3>持ち物</h3>
      {g.items.length ? <ul className="mods">{g.items.map((i) => <li key={i.id}><b>{i.name}{i.qty > 1 ? ` ×${i.qty}` : ''}</b><span>{i.desc}</span></li>)}</ul> : <p className="hint">なし</p>}
      <p className="hint">作戦の文章に持ち物の名前を書くと、成功しやすくなります（使うとなくなる）。</p>
      <h3>あなたの評判<small>「{g.title}」と呼ばれている・{karmaLabel(g.karma)}（善悪{g.karma > 0 ? '+' : ''}{g.karma}）</small></h3>
      {(Object.keys(REP_LABEL) as RepKey[]).map((k) => <Meter key={k} label={REP_LABEL[k]} v={g.rep[k]} tone={{ hero: 'good', tyrant: 'bad', schemer: 'info', villain: 'dark' }[k]} />)}
      <Meter label="警戒度" v={g.coalition > 0 ? 100 : pressure} tone="bad" />
      <p className="hint">警戒度がいっぱいになると、全勢力が手を組んで攻めてきます。英雄の評判が高いと上がりにくくなります。</p>
      <h3>これまでの出来事</h3>
      <ul className="history">{[...g.log].reverse().slice(0, 24).map((l) => <li key={l.id}><b>{l.title ? plain(l.title) : 'あなた'}</b>{l.text}</li>)}</ul>
    </div>
  );
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { battleGM, commitBattle, concludeBattle, getUI, showDice, toast, useUI } from '../store/game';
import { BattleView, STATUS_ICON } from '../three/battleView';
import { stage } from '../three/stage';
import { BASE } from '../data/bases';
import { factionInfo } from '../core/state';
import { act, alive, applyIntro, applyTrick, chooseAction, currentUnit, legalTargets, needsTarget, retreat, type BattleAction } from '../core/battle';
import type { BattleEvent, BattleState, StatusKey } from '../core/types';
import { OUTCOME_LABEL, STAT_LABEL, rollDice } from '../core/dice';
import { SKILLS } from '../data/skills';
import { CLASSES } from '../data/classes';
import { TRICKS } from '../gm/localGM';
import { sfx } from '../audio/sfx';
import { Face } from './bits';

type Mode = { k: 'menu' } | { k: 'target'; skill: string | null } | { k: 'trick' };

export function BattleScreen({ onSettings }: { onSettings: () => void }) {
  const ui = useUI(); const g = ui.game!; const b = g.battle!;
  const host = useRef<HTMLDivElement>(null); const over = useRef<HTMLDivElement>(null); const rend = useRef<BattleView | null>(null); const logEl = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false); const [busy, setBusy] = useState(false); const [auto, setAuto] = useState(false); const [fast, setFast] = useState(false);
  const [mode, setMode] = useState<Mode>({ k: 'menu' }); const [free, setFree] = useState(''); const [log, setLog] = useState<string[]>(b.log);
  const running = useRef(false); const mounted = useRef(true);
  const say = useCallback((t: string) => setLog((l) => [...l.slice(-60), t]), []);

  useEffect(() => {
    mounted.current = true;
    const r = new BattleView(over.current!); rend.current = r; const now = getUI().game!; r.sync(now.battle!, now.bases[now.battle!.baseId]!.growth); stage.show(host.current!, r); setReady(true);
    return () => { mounted.current = false; stage.hide(r); };
  }, []);
  useEffect(() => { if (rend.current) rend.current.speed = fast ? 2.4 : 1.15; }, [fast]);
  useEffect(() => { logEl.current?.scrollTo({ top: logEl.current.scrollHeight }); }, [log]);

  /** ルールを進めて保存 → 演出を再生 → 表示を同期 */
  const run = useCallback(async (fn: (b: BattleState) => BattleEvent[], patch?: unknown) => {
    if (running.current) return;
    const cur = getUI().game?.battle; if (!cur || !rend.current) return;
    running.current = true; setBusy(true); setMode({ k: 'menu' }); rend.current.highlight(null, []);
    const next = structuredClone(cur); const ev = fn(next);
    next.log = [...next.log, ...ev.filter((e) => e.t === 'log').map((e) => (e as { text: string }).text)].slice(-30);
    commitBattle(next, patch);
    await rend.current.play(ev, (t) => { if (mounted.current) say(t); });
    running.current = false;
    if (!mounted.current) return;
    rend.current.sync(next); setBusy(false);
  }, [say]);

  const unit = currentUnit(b);
  const mine = !!unit && unit.side === 'ally' && !auto && !unit.status.stun;

  // 敵・オート・行動不能ユニットは自動で進める
  useEffect(() => {
    if (!ready || busy || ui.busy || ui.dice || running.current) return;
    if (!b.introDone) { void run(applyIntro); return; }
    if (b.result) return;
    if (unit && !mine) void run((x) => act(x, chooseAction(x)));
  }, [ready, busy, ui.busy, ui.dice, b, unit, mine, run]);

  const skill = mode.k === 'target' && mode.skill ? SKILLS[mode.skill]! : null;
  const targets = mine && !busy && mode.k === 'target' && unit ? legalTargets(b, unit, skill) : [];
  useEffect(() => { if (rend.current) rend.current.onPick = hit; rend.current?.highlight(mine && !busy ? unit!.uid : null, targets.map((t) => t.uid)); });

  const use = (id: string | null) => {
    sfx('tap'); const sk = id ? SKILLS[id]! : null;
    if (needsTarget(sk)) setMode({ k: 'target', skill: id });
    else void run((x) => act(x, { type: 'skill', skill: id! }));
  };
  const hit = (uid: string) => {
    if (mode.k !== 'target') return; sfx('confirm');
    const a: BattleAction = mode.skill ? { type: 'skill', skill: mode.skill, target: uid } : { type: 'attack', target: uid };
    void run((x) => act(x, a));
  };

  const trick = async (kind: string, text: string) => {
    if (!unit || busy || running.current) return;
    sfx('confirm'); running.current = true; setBusy(true); setMode({ k: 'menu' });
    const label = text || TRICKS[kind]!.label; say(`▶ ${unit.name}「${label}」`);
    const ctx = { state: g, battle: b, actorUid: unit.uid, text: label, trick: kind };
    try {
      const gm = battleGM(); const j = await gm.judgeBattle(ctx);
      const dice = rollDice({ stat: j.stat, statValue: unit.stats[j.stat], bonus: j.bonus, dc: j.dc, actor: unit.name, reason: j.reason });
      const [r] = await Promise.all([gm.resolveBattle(ctx, j, dice), showDice(dice)]);
      if (!mounted.current) return;
      say(`【${OUTCOME_LABEL[dice.outcome]}】${STAT_LABEL[dice.stat]} ${dice.total}（${dice.dc}以上で成功）`); say(r.narration); running.current = false;
      const cut: BattleEvent[] = ['critical', 'success', 'partial'].includes(dice.outcome)
        ? [{ t: 'cutin', sprite: unit.sprite, name: unit.name, text: j.reason, side: unit.side }]
        : [];
      await run((x) => [...cut, ...applyTrick(x, r.effects)], r.patch);
    } catch (e) { running.current = false; if (mounted.current) { setBusy(false); toast(`ひらめきを実行できませんでした：${e instanceof Error ? e.message : e}`); } }
  };

  const next = b.order.slice(b.turnIdx).map((id) => b.units.find((u) => u.uid === id && !u.out)).filter((u) => !!u).slice(0, 6);
  const foes = alive(b, 'enemy').reduce((a, u) => a + u.troops, 0); const us = alive(b, 'ally').reduce((a, u) => a + u.troops, 0);
  return (
    <main className="game battle">
      <div className="world bt" ref={host} role="group" aria-label={`味方の兵${us} 敵の兵${foes}`}>
        <div className="field-ui" ref={over} />
        <div className="versus-bar"><p><b>灰狼衆</b>{us}</p><p className="mid">{BASE[b.baseId]!.name}<small>{b.round}ターン目</small></p><p><b>{factionInfo(g, b.faction).name}</b>{foes}</p><div style={{ background: factionInfo(g, b.faction).color }}><i style={{ width: `${(us / Math.max(1, us + foes)) * 100}%` }} /></div></div>
      </div>
      <section className="desk">
      <div className="blog" ref={logEl} tabIndex={0} aria-label="戦況" aria-live="polite">{log.map((l, i) => <p key={i} className={l.startsWith('▶') ? 'me' : l.startsWith('【') ? 'big' : ''}>{l}</p>)}</div>
      <div className="panel bpanel">
        {b.result && !busy ? <button className="btn primary wide" onClick={concludeBattle}>{b.result === 'win' ? '勝った！ 結果を見る' : b.result === 'lose' ? '負けた……結果を見る' : '引きあげる'}</button>
          : mine && !busy && unit ? <>
            <div className="turn"><Face id={unit.sprite} size={44} lord={unit.lord} /><div><b>{unit.name}</b><small>{CLASSES[unit.cls].name}・兵{unit.troops}/{unit.maxTroops}　どうする？</small></div>
              <div className="badges">{(Object.keys(unit.status) as StatusKey[]).map((s) => <span key={s} className={`badge ${STATUS_ICON[s].tone}`}>{STATUS_ICON[s].label}</span>)}</div>{mode.k !== 'menu' && <button className="back" onClick={() => { sfx('tap'); setMode({ k: 'menu' }); }}>戻る</button>}</div>
            {mode.k === 'menu' && <div className="cmdgrid">
              <button className="btn primary" onClick={() => use(null)}>攻撃<small>敵を1人選んで攻撃</small></button>
              {unit.skills.map((s) => SKILLS[s] && <button key={s} className="btn" disabled={(unit.cds[s] ?? 0) > 0} onClick={() => use(s)}>{SKILLS[s]!.name}<small>{(unit.cds[s] ?? 0) > 0 ? `あと${unit.cds[s]}手` : SKILLS[s]!.desc}</small></button>)}
              <button className="btn" onClick={() => { sfx('tap'); void run((x) => act(x, { type: 'guard' })); }}>守る<small>受けるダメージ半分</small></button>
              <button className="btn trick" onClick={() => { sfx('tap'); setMode({ k: 'trick' }); }}>ひらめき<small>降伏・捕縛・自由に書く</small></button>
            </div>}
            {mode.k === 'target' && <div className="stack"><p className="hint">{skill ? skill.name : '攻撃'}の相手を選ぶ（赤い印の駒を押してもOK）</p><div className="cmdgrid">{targets.map((t) => <button key={t.uid} className="btn" onClick={() => hit(t.uid)}>{t.lord ? '★' : ''}{t.name}<small>兵{t.troops}・{t.slot < 3 ? '前列' : '後列'}</small></button>)}</div></div>}
            {mode.k === 'trick' && <div className="stack"><div className="cmdgrid">{Object.entries(TRICKS).filter(([k]) => k !== 'free').map(([k, t]) => <button key={k} className="btn" onClick={() => void trick(k, '')}>{t.label}<small>{t.desc}</small></button>)}</div>
              <form className="free" onSubmit={(e) => { e.preventDefault(); const t = free.trim(); if (t) { setFree(''); (document.activeElement as HTMLElement | null)?.blur(); void trick('free', t); } }}><input value={free} onChange={(e) => setFree(e.target.value)} maxLength={200} placeholder="例：敵の副将に「主君は逃げた」と叫ぶ" aria-label="戦闘中の自由行動" enterKeyHint="send" /><button className="btn primary" disabled={!free.trim()}>実行</button></form></div>}
          </> : <div className="waiting"><p>{auto ? 'おまかせで戦っています' : 'このあとの順番'}</p><ol className="queue">{next.map((u) => <li key={u.uid} className={u.side}><Face id={u.sprite} size={44} /><small>{u.name}</small></li>)}</ol></div>}
      </div>
      </section>
      <nav className="tabs btabs">
        <button className={auto ? 'on' : ''} aria-pressed={auto} onClick={() => { sfx('tap'); setAuto(!auto); setMode({ k: 'menu' }); }}>おまかせ{auto ? ' 中' : ''}</button>
        <button className={fast ? 'on' : ''} aria-pressed={fast} onClick={() => { sfx('tap'); setFast(!fast); }}>早送り{fast ? ' 中' : ''}</button>
        <button disabled={busy || !!b.result || !b.introDone || b.kind === 'defense'} onClick={() => { sfx('cancel'); void run((x) => { retreat(x); return [{ t: 'log', text: '撤退の角笛が鳴る。' }]; }); }}>にげる</button>
        <button onClick={onSettings}>設定</button>
      </nav>
    </main>
  );
}

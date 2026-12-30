import { backToTitle, bestAlly, chooseEvent, goEndless, respondAttack, setUI, startNew, useUI, type UIState } from '../store/game';
import { EVENT } from '../data/events';
import { MOD_HINT } from '../data/hints';
import { tagDesc } from '../data/tags';
import { ENDINGS, type BattleReport } from '../core/strategy';
import { statMod } from '../core/dice';
import { successRate } from '../core/guide';
import { baseName, basesOf, factionInfo, factionName, PLAYER } from '../core/state';
import { karmaLabel } from '../core/reputation';
import type { StatePatch } from '../core/types';
import { OUTCOME_LABEL } from '../core/dice';
import { Badges, PixelBust, PixelPortrait, PixelSprite, Sheet } from './bits';

/** 行動の結果を、人物の絵つきの会話画面のように見せる */
export function SceneModal({ scene }: { scene: NonNullable<UIState['scene']> }) {
  const g = useUI().game!; const l = g.log.find((x) => x.id === scene.log); const close = () => setUI({ scene: null });
  if (!l) return <Sheet title="……"><button className="btn primary" onClick={close}>つづける</button></Sheet>;
  const o = l.dice?.outcome;
  // 専門用語のバッジ（[内通者] や ⚔裏門 開放）には意味を添える
  const notes = [...new Map((l.badges ?? []).flatMap((b): [string, string][] => {
    const tag = /\[(.+)\]$/.exec(b.text)?.[1]; if (tag) return [[tag, tagDesc(tag)]];
    const mod = b.text.startsWith('⚔') ? g.battleMods.find((m) => m.label === b.text.slice(1)) : null;
    return mod ? [[mod.label, `次の戦いで発動。${MOD_HINT[mod.type]}`]] : [];
  }))].slice(0, 4);
  return (
    <div className="scene" role="dialog" aria-modal="true" onClick={close}>
      <div className="scene-cast">{scene.left && <PixelBust id={scene.left} />}{scene.right && <PixelBust id={scene.right} flip />}</div>
      <div className="scene-box">
        <header>{l.title && <h2>{l.title}</h2>}{o && <em className={`verdict ${o}`}>{OUTCOME_LABEL[o]}</em>}</header>
        {!!l.badges?.length && <div className="scene-result"><small>変わったこと</small><Badges list={l.badges} />{notes.length > 0 && <ul>{notes.map(([k, v]) => <li key={k}><b>{k}</b>{v}</li>)}</ul>}</div>}
        <p className="prose">{l.text}</p>
        <button className="btn primary wide" autoFocus onClick={close}>つづける</button>
      </div>
    </div>
  );
}

/** 選択肢の結果のうち、数字で言えるものを短く並べる */
function gains(p: StatePatch): string {
  const r = p.resources ?? {}; const n = (label: string, v?: number) => (v ? [`${label}${v > 0 ? '+' : ''}${v}`] : []);
  return [...n('金', r.gold), ...n('食料', r.food), ...n('控えの兵', r.troops), ...(r.karma ? [r.karma > 0 ? '善人に近づく' : '悪人に近づく'] : []),
    ...(p.factions ?? []).flatMap((f) => (f.relation ? [`${factionName(f.id)}と${f.relation > 0 ? '仲良くなる' : '仲が悪くなる'}`] : [])),
    ...(p.items?.add?.length ? ['道具が手に入る'] : []), ...(p.newChars?.length ? ['新しい仲間'] : []), ...(p.battleMods?.length ? ['次の戦いに影響'] : [])].join('・');
}

export function EventModal() {
  const ui = useUI(); const g = ui.game!; const e = EVENT[g.pendingEvent!];
  // 旧バージョンのセーブ等でイベントが見つからなければ静かに閉じる
  if (!e) return <Sheet title="風の噂"><p className="prose">噂は、風に消えた。</p><button className="btn primary" onClick={() => setUI({ game: { ...g, pendingEvent: null } })}>先へ進む</button></Sheet>;
  return (
    <Sheet title={e.title} tone="event">
      <p className="prose">{e.text}</p>
      <div className="stack">
        {e.choices.map((c, i) => {
          const cost = -(c.patch.resources?.gold ?? 0); const poor = !c.check && cost > g.gold;
          const a = c.check ? bestAlly(g, c.check.stat) : null;
          return <button key={i} className="btn choice" disabled={!!ui.busy || poor} onClick={() => void chooseEvent(i)}>{c.label}{c.check && a && <small>{a.name}が挑戦・成功{successRate(statMod(a.stats[c.check.stat]), c.check.dc)}%</small>}{gains(c.patch) && <small className="gain">{c.check ? '成功すると：' : ''}{gains(c.patch)}</small>}{poor && <small>お金が足りない</small>}</button>;
        })}
      </div>
    </Sheet>
  );
}

export function AttackModal() {
  const g = useUI().game!; const at = g.pendingAttack!; const cost = Math.min(g.gold, 80 + g.turn * 4); const last = basesOf(g, PLAYER).length <= 1;
  return (
    <Sheet title={<><small>敵が攻めてきた！</small>{baseName(at.baseId)}</>} tone="danger">
      <div className="row center"><PixelSprite id={`mob:${at.faction}:sword`} size={56} /><PixelSprite id={`mob:${at.faction}:guard`} size={56} /><PixelSprite id={`mob:${at.faction}:archer`} size={56} /></div>
      <p className="prose">見張りの角笛が夜明けを裂いた。<b style={{ color: factionInfo(g, at.faction).color }}>{factionName(at.faction, g)}</b>の軍旗が、{baseName(at.baseId)}へ押し寄せてくる。</p>
      <div className="stack">
        <button className="btn primary" onClick={() => respondAttack('fight')}>戦って守る</button>
        <button className="btn" disabled={g.gold < 60} onClick={() => respondAttack('tribute')}>お金を払って帰ってもらう（金-{cost}）</button>
        <button className="btn ghost" onClick={() => respondAttack('abandon')}>{last ? '砦を捨てる（ゲームオーバー）' : '拠点をあきらめる'}</button>
      </div>
    </Sheet>
  );
}

export function ReportModal({ report }: { report: BattleReport }) {
  const g = useUI().game!;
  return (
    <Sheet title={report.title} tone={report.result === 'win' ? 'win' : 'danger'}>
      {[...report.captured, ...report.joined].length > 0 && <div className="row center">{[...report.captured, ...report.joined].map((id) => <figure key={id}><PixelPortrait id={g.chars[id]!.sprite} size={64} lord={g.chars[id]!.lord} /><figcaption>{g.chars[id]!.name}<small>{report.captured.includes(id) ? '捕まえた' : '仲間になった'}</small></figcaption></figure>)}</div>}
      <ul className="report">{report.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
      {report.captured.length > 0 && <p className="hint">捕虜は「仲間」タブで、仲間に誘ったり逃がしたりできます。</p>}
      <button className="btn primary" onClick={() => setUI({ report: null })}>続ける</button>
    </Sheet>
  );
}

export function EndingModal() {
  const g = useUI().game!; const e = g.customEnding ?? ENDINGS[g.ending!] ?? ENDINGS.neutral!;
  return (
    <Sheet title={e.title} tone={e.win ? 'win' : 'danger'}>
      <div className="row center">{g.formation.filter((x): x is string => !!x && !!g.chars[x]).map((id) => <PixelPortrait key={id} id={g.chars[id]!.sprite} size={48} lord={g.chars[id]!.lord} />)}</div>
      <p className="prose">{e.text}</p>
      <dl className="score">
        <div><dt>通り名</dt><dd>{g.title}</dd></div><div><dt>到達</dt><dd>{g.turn}日目</dd></div><div><dt>善悪</dt><dd>{g.karma}（{karmaLabel(g.karma)}）</dd></div>
        <div><dt>戦績</dt><dd>{g.stats.battles}戦{g.stats.wins}勝</dd></div><div><dt>巡らせた策</dt><dd>{g.stats.schemes}</dd></div><div><dt>捕らえた将</dt><dd>{g.stats.captured}</dd></div>
        <div><dt>大成功</dt><dd>{g.stats.crits}</dd></div><div><dt>大失敗</dt><dd>{g.stats.fumbles}</dd></div>
      </dl>
      <div className="stack">
        <button className="btn primary" onClick={startNew}>別の生き方で、もう一度</button>
        {g.ending === 'deadline' && <button className="btn" onClick={goEndless}>運命に抗い、続ける</button>}
        <button className="btn ghost" onClick={backToTitle}>タイトルへ</button>
      </div>
    </Sheet>
  );
}

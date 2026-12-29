import { backToTitle, bestAlly, chooseEvent, goEndless, respondAttack, setUI, startNew, useUI } from '../store/game';
import { EVENT } from '../data/events';
import { ENDINGS, type BattleReport } from '../core/strategy';
import { STAT_LABEL } from '../core/dice';
import { baseName, basesOf, factionInfo, factionName, PLAYER } from '../core/state';
import { karmaLabel } from '../core/reputation';
import { PixelPortrait, PixelSprite, Sheet } from './bits';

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
          return <button key={i} className="btn choice" disabled={!!ui.busy || poor} onClick={() => void chooseEvent(i)}>{c.label}{c.check && a && <small>{a.name}が{STAT_LABEL[c.check.stat]}で判定・目標{c.check.dc}</small>}{poor && <small>金が足りない</small>}</button>;
        })}
      </div>
    </Sheet>
  );
}

export function AttackModal() {
  const g = useUI().game!; const at = g.pendingAttack!; const cost = Math.min(g.gold, 80 + g.turn * 4); const last = basesOf(g, PLAYER).length <= 1;
  return (
    <Sheet title={`敵襲！ ${baseName(at.baseId)}`} tone="danger">
      <div className="row center"><PixelSprite id={`mob:${at.faction}:sword`} size={56} /><PixelSprite id={`mob:${at.faction}:guard`} size={56} /><PixelSprite id={`mob:${at.faction}:archer`} size={56} /></div>
      <p className="prose">見張りの角笛が夜明けを裂いた。<b style={{ color: factionInfo(g, at.faction).color }}>{factionName(at.faction, g)}</b>の軍旗が、{baseName(at.baseId)}へ押し寄せてくる。</p>
      <div className="stack">
        <button className="btn primary" onClick={() => respondAttack('fight')}>迎え撃つ</button>
        <button className="btn" disabled={g.gold < 60} onClick={() => respondAttack('tribute')}>貢物で帰ってもらう（金-{cost}）</button>
        <button className="btn ghost" onClick={() => respondAttack('abandon')}>{last ? '砦を捨てる（滅亡）' : '拠点を捨てて退く'}</button>
      </div>
    </Sheet>
  );
}

export function ReportModal({ report }: { report: BattleReport }) {
  const g = useUI().game!;
  return (
    <Sheet title={report.title} tone={report.result === 'win' ? 'win' : 'danger'}>
      {[...report.captured, ...report.joined].length > 0 && <div className="row center">{[...report.captured, ...report.joined].map((id) => <figure key={id}><PixelPortrait id={g.chars[id]!.sprite} size={64} lord={g.chars[id]!.lord} /><figcaption>{g.chars[id]!.name}<small>{report.captured.includes(id) ? '捕獲' : '加入'}</small></figcaption></figure>)}</div>}
      <ul className="report">{report.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
      {report.captured.length > 0 && <p className="hint">捕虜の処遇は「武将」タブで決められる。</p>}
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
        <div><dt>通り名</dt><dd>{g.title}</dd></div><div><dt>到達</dt><dd>{g.turn}日目</dd></div><div><dt>カルマ</dt><dd>{g.karma}（{karmaLabel(g.karma)}）</dd></div>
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

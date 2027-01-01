import { useEffect, useRef, useState } from 'react';
import type { Fighter, Game } from '../saga/types';
import * as F from '../saga/fight';
import { ARTS } from '../saga/arts';
import { KINDS, isElem } from '../saga/kinds';
import { ELEM, ELEMS } from '../saga/kinds';
import { FOES } from '../saga/foes';
import { sheetOf, weaponOf } from '../saga/grow';
import { battleEyes } from '../saga/reel';
import { PERSON } from '../saga/people';
import { stage } from '../three/stage';
import { BattleView } from '../three/battleView';
import { setOpt, toast, useUI, views } from '../play/store';
import * as P from '../play/battle';
import { sfx } from '../audio/sfx';
import { Bar, Face, Icon, Mark, Sheet, StarRow, useInset } from './bits';
import { GearRow } from './Gear';
import { AIL } from '../saga/fight';
import { foresee, gainOf } from '../saga/kata';
import { ELITES } from '../saga/elites';

const mean = (g: Game, f: Fighter, art: string) => { const e = battleEyes(sheetOf(g.members[f.ref]!).skills[ARTS[art]!.kind] ?? 0, art); return e.reduce<number>((s, x) => s + x, 0) / e.length; };
export function Battle({ onHelp }: { onHelp: () => void }) {
  const st = useUI(); const g = st.game!; const b = st.battle!; const root = useRef<HTMLDivElement>(null); const tags = useRef<HTMLDivElement>(null); const top = useRef<HTMLDivElement>(null); const foot = useRef<HTMLDivElement>(null);
  const al = F.side(b, 'ally'); const able = al.filter((f) => !f.ail.stun); const [sel, setSel] = useState<string | null>(null); const [aid, setAid] = useState<{ art: string; weapon: number | null } | null>(null); const [info, setInfo] = useState<string | null>(null);
  const cur = able.find((f) => f.uid === sel) ?? able[0] ?? null; const planning = st.phase === 'plan' && !st.busy && !st.over && !st.spoils; const full = st.plan.length >= F.ACTS; const show = st.phase === 'run' && !st.reel && !st.over && !st.spoils;
  useEffect(() => { const v = new BattleView(tags.current!); views.battle = v; v.speed = st.opt.quick ? 1.8 : 1.15; v.sync(b); stage.show(root.current!, v); v.onPick = (uid) => { if (uid.startsWith('a:')) setSel(uid); else { P.aim(uid); setInfo((x) => (x === uid ? null : uid)); } }; return () => { views.battle = null; stage.hide(v); }; }, []); // eslint-disable-line
  useInset(top, foot, (a, c) => views.battle?.inset(a + (window.innerHeight < 700 ? -36 : 4), c + (window.innerHeight < 700 ? 30 : 34))); useEffect(() => { if (views.battle) views.battle.speed = st.opt.quick ? 1.8 : 1.15; }, [st.opt.quick]); useEffect(() => { if (st.phase === 'plan') { views.battle?.mark(cur?.uid ?? null, st.focus); setAid(null); } }, [st.phase, st.focus, cur?.uid]); useEffect(() => { setSel(null); setInfo(null); }, [b.round]);
  const pick = (art: string, weapon: number | null) => { if (!cur) return; if (full) { toast('5つ決まりました。取り消すか、始めてください'); return; } if (ARTS[art]!.aid && ARTS[art]!.all) { P.addPlan(cur.uid, art, weapon, cur.uid); return; } if (ARTS[art]!.aid) { sfx('tap'); setAid({ art, weapon }); return; } P.addPlan(cur.uid, art, weapon); };
  const foes = F.side(b, 'foe'); const runs: (typeof st.plan)[] = []; st.plan.forEach((p, i) => { if (i && F.canLink(st.plan[i - 1], p)) runs[runs.length - 1]!.push(p); else runs.push([p]); }); const weak = new Set(foes.flatMap((f) => FOES[f.ref]?.weak ?? [])); const forms = [...new Set(runs.flatMap((r) => foresee(r.map((p) => ({ who: p.who, kind: ARTS[p.art]!.kind })), weak)))]; const danger = foes.some(F.charging);
  const foe = info ? F.find(b, info) : null; const def = foe ? FOES[foe.ref] : null; const rest = al.filter((f) => !st.plan.some((p) => p.who === f.uid));
  return (
    <div className="screen battle" ref={root}><div className="tags" ref={tags} />
      <div className="hud battle-hud" ref={top}><div className="hud-row"><div><small>{b.boss ? '目的の戦い' : '戦い'}</small><h2>{b.round}ターン目</h2></div><span className="elems" aria-label="この場の属性の強さ">{ELEMS.map((e) => <i key={e} style={{ '--c': ELEM[e].color, '--v': b.elems[e] / 9 } as React.CSSProperties}><b>{ELEM[e].name}</b></i>)}</span><button className={`ico ${st.opt.quick ? 'on' : ''}`} onClick={() => { sfx('tap'); setOpt({ quick: !st.opt.quick }); }} aria-label="早送り" aria-pressed={st.opt.quick}><Icon n="fast" /></button><button className="ico" onClick={onHelp} aria-label="あそびかた"><Icon n="help" /></button></div>
        {st.ticker && !show && <p className="ticker" key={st.ticker} role="status">{st.ticker}</p>}{planning && foe && def && !foe.out && <p className="foe-info"><b>{foe.name}</b>　守り{foe.def}{def.weak ? <>　弱点 <i style={{ color: ELEM[def.weak].color }}>{ELEM[def.weak].name}</i></> : ''}{F.movesOf(foe) > 1 ? `　1ターンに${F.movesOf(foe)}回動く` : ''}{foe.elite && ELITES[foe.elite] ? `　エリート：${ELITES[foe.elite]!.desc}` : ''}</p>}
        {planning && <ul className="aims" aria-label="敵のねらい">{foes.map((f) => <li key={f.uid}><button className={f.uid === st.focus ? 'on' : ''} onClick={() => P.aim(f.uid)}><b>{f.name}</b>{f.ail.stun ? <i>動けない</i> : F.intents(f).map((x, i) => <i key={i} className={x.big ? 'big' : x.all ? 'all' : ''}>{x.big ? `渾身の${x.name}` : x.name}{x.all ? '・全体' : ''}{x.ail && !x.big ? `・${AIL[x.ail].name}` : ''}</i>)}</button></li>)}</ul>}{planning && danger && <p className="warn">大技が来る</p>}</div>
      <div className={`foot battle-foot ${st.phase}`} ref={foot}>
        
        <ol className="slots">{Array.from({ length: F.ACTS }, (_, i) => { const p = st.plan[i]; const link = F.canLink(st.plan[i - 1], p); return <li key={i} className={`${p ? 'set' : ''} ${link ? 'link' : ''} ${st.phase === 'run' ? (i < st.at ? 'done' : i === st.at ? 'now' : '') : ''}`}>{p ? <button disabled={!planning} onClick={() => P.cutPlan(i)} aria-label={`${i + 1}番目：${F.find(b, p.who).name}の${ARTS[p.art]!.name}。押すと取り消す`}><Face id={F.find(b, p.who).ref} size={34} /><small>{ARTS[p.art]!.name}</small></button> : <span>{i + 1}</span>}</li>; })}</ol>
        {st.phase === 'plan' && forms.length > 0 && <p className="forms">{forms.map((k) => <span key={k.id}>コンボ<b>{k.name}</b>{gainOf(k)}</span>)}</p>}
        {show && <p className="scene" key={st.ticker} role="status">{st.ticker}</p>}
        {st.phase === 'plan' && <><div className="ally-tabs">{al.map((f) => <button key={f.uid} className={`who ${cur?.uid === f.uid ? 'on' : ''}`} disabled={!!f.ail.stun} onClick={() => { sfx('tap'); setAid(null); setSel(f.uid); }}><Face id={f.ref} size={36} /><Bar v={f.hp} max={f.max} cls={f.hp < f.max * 0.3 ? 'low' : ''} /><small>{f.ail.stun ? '動けない' : PERSON[f.ref]!.name}</small></button>)}</div>
          {aid ? <div className="aid-pick"><p><b>{ARTS[aid.art]!.name}</b>をだれに使いますか</p><div className="row">{al.map((f) => <button key={f.uid} className="btn" onClick={() => { P.addPlan(cur!.uid, aid.art, aid.weapon, f.uid); setAid(null); }}>{f.name}<small>HP{Math.round(f.hp)}</small></button>)}<button className="btn ghost" onClick={() => setAid(null)}>やめる</button></div></div>
            : <div className="arts">{cur && P.artsOfUid(g, cur.uid).map((a) => { const d = ARTS[a.art]!; const w = weaponOf(g, a.weapon); return <button key={a.art} className="art" disabled={!planning} onClick={() => pick(a.art, a.weapon)}><Mark k={d.kind} size={24} /><span><b>{d.name}</b><small>{d.desc}</small></span><em>{w && isElem(d.kind) ? '武器から' : `HP-${d.cost}`}<small>{w ? `残り${w.dur}${w.dur < w.top * 0.2 ? '！' : ''}` : `LV${mean(g, cur, a.art).toFixed(1)}`}</small></em></button>; })}</div>}
          <div className="battle-go"><button className="btn" disabled={!planning || !st.plan.length} onClick={P.undo}>取り消す</button><button className="btn" disabled={!planning || full} onClick={P.auto}>おまかせ</button><button className="btn main" disabled={!planning || !st.plan.length} onClick={() => { sfx('confirm'); setInfo(null); void P.go(); }}><b>始める</b>{st.plan.length > 0 && rest.length > 0 && <small>休む{rest.length}人はHP回復</small>}</button></div></>}
      </div>
      {st.spoils && <Sheet title="勝ち"><StarRow list={st.spoils.stars} /><dl className="spoils"><div><dt>お金</dt><dd>+{st.spoils.gold}</dd></div><div><dt>{ELEM[st.spoils.mote.el].name}の魔素</dt><dd>+{st.spoils.mote.n}</dd></div>{st.spoils.item && <div><dt>拾った物</dt><dd>{st.spoils.item}</dd></div>}{st.spoils.book && <div><dt>スキルブック</dt><dd>{KINDS[st.spoils.book].name}</dd></div>}{st.spoils.best > 1 && <div><dt>最大の連携</dt><dd>{st.spoils.best}</dd></div>}{st.spoils.kata.length > 0 && <div><dt>新しいコンボ</dt><dd>{st.spoils.kata.join('、')}</dd></div>}{st.spoils.grew.length > 0 && <div><dt>最大HPがのびた</dt><dd>{st.spoils.grew.join('、')}</dd></div>}</dl>{st.spoils.gear && <GearRow w={st.spoils.gear} right="戦利品" />}<blockquote>{PERSON[g.hero]!.say.win}</blockquote><button className="btn main" disabled={st.busy} onClick={() => { sfx('confirm'); void P.leave(); }}><b>冒険にもどる</b></button></Sheet>}
    </div>
  );
}

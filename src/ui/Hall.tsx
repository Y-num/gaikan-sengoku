/** 記録の間。実績、石碑、レリック、コンボと敵の図鑑。主人公をまたいで残る */
import { useState } from 'react';
import { GROUPS, HONORS, HONOR_ALL, haveOf, type Honor, LORE_AT, LORE_UP, RELIC, RELIC_IDS, STELES, carveStele, honorsDone, loreOf, relicMods, shelfOf, steleCost, tellerOf, toggleRelic } from '../saga/meta';
import { KATA, gainOf } from '../saga/kata';
import { FOES } from '../saga/foes';
import { empower, jot } from '../play/fame';
import { bump, keep, toast, useUI } from '../play/store';
import { sfx } from '../audio/sfx';
import { Bar, Face, Tip } from './bits';
import { Mods } from './Gear';

const PARTS = ['実績', '石碑', 'レリック', '図鑑'] as const;
export const Stars = ({ n, max = 3 }: { n: number; max?: number }) => <span className="stars" aria-label={`星${n}つ`}>{'★'.repeat(n)}<i>{'★'.repeat(max - n)}</i></span>;
export function Hall({ first = 0 }: { first?: number }) {
  const { meta: m } = useUI(); const [p, setP] = useState(first);
  return <><div className="deep-head"><span><small>名声</small><b>{m.fame}</b><small>これまでに{m.total}　実績{honorsDone(m)}/{HONOR_ALL}</small></span><small>ここにあるものは、どの主人公で始めても残ります。名声は、実績・物語の星・迷宮の踏破でたまります。</small></div>
    <div className="seg">{PARTS.map((x, i) => <button key={x} className={p === i ? 'on' : ''} onClick={() => { sfx('tap'); setP(i); }}>{x}</button>)}</div>
    {p === 0 && <Honors />}{p === 1 && <Steles />}{p === 2 && <Relics />}{p === 3 && <Atlas />}</>;
}
/** 実績。数が多いので、組ごとに分け、あと少しのものを先に出す */
function Honors() {
  const { meta: m } = useUI(); const [gr, setGr] = useState<(typeof GROUPS)[number] | null>(null); const row = (x: Honor) => { const got = Math.min(m.got[x.id] ?? 0, x.steps.length); const full = got >= x.steps.length; const i = Math.min(got, x.steps.length - 1); const have = haveOf(m, x); return { x, got, full, i, have, near: full ? -1 : have / x.steps[i]! }; };
  const line = ({ x, got, full, i, have }: ReturnType<typeof row>) => <li key={x.id} className={full ? 'full' : ''}><span><b>{x.name}</b><i>{'●'.repeat(got)}{'○'.repeat(x.steps.length - got)}</i></span><small>{x.text(x.steps[i]!)}</small>{full ? <em>すべて達成</em> : <><Bar v={Math.min(have, x.steps[i]!)} max={x.steps[i]!} /><em>{Math.min(have, x.steps[i]!)}/{x.steps[i]!}　名声+{x.fame[i]!}</em></>}</li>;
  const part = (q: string) => { const l = HONORS.filter((x) => x.group === q); return [l.reduce((s, x) => s + Math.min(m.got[x.id] ?? 0, x.steps.length), 0), l.reduce((s, x) => s + x.steps.length, 0)] as const; }; const near = HONORS.map(row).filter((r) => r.near > 0).sort((a, b) => b.near - a.near).slice(0, 6);
  if (gr) return <><button className="btn back" onClick={() => { sfx('cancel'); setGr(null); }}>実績の一覧へ</button><h3>{gr}　<small>{part(gr).join('/')}</small></h3><ul className="honors">{HONORS.filter((x) => x.group === gr).map(row).sort((a, b) => b.near - a.near).map(line)}</ul></>;
  return <>{near.length > 0 && <><h3>あと少し</h3><ul className="honors">{near.map(line)}</ul></>}<h3>すべての実績</h3><div className="honor-parts">{GROUPS.map((q) => { const [a, b] = part(q); return <button key={q} onClick={() => { sfx('page'); setGr(q); }}><b>{q}</b><em>{a}/{b}</em><Bar v={a} max={b} /></button>; })}</div></>;
}
function Steles() {
  const { meta: m } = useUI(); const cut = (id: string, name: string) => { let ok = false; jot((x) => { ok = carveStele(x, id); }); if (!ok) { sfx('cancel'); toast('名声が足りません'); return; } sfx('panel'); empower(); keep(); toast(`${name}に刻んだ`); };
  return <><Tip id="stele">名声を使って石碑に刻むと、隊の全員にずっと効きます。新しい主人公で始めても消えません。</Tip>{STELES.map((s) => { const n = m.stele[s.id] ?? 0; const cost = steleCost(m, s); return <button key={s.id} className="row" disabled={cost === null} onClick={() => cut(s.id, s.name)}><span><b>{s.name}　<i className="pips">{'●'.repeat(n)}{'○'.repeat(s.cost.length - n)}</i></b><small>{n ? `いま：${s.desc(n * s.per)}` : 'まだ刻んでいない'}{cost !== null && `　次：${s.desc((n + 1) * s.per)}`}</small></span><em className={cost !== null && m.fame < cost ? 'no' : ''}>{cost ?? '満ちた'}</em></button>; })}</>;
}
function Relics() {
  const { meta: m, game } = useUI(); const top = shelfOf(m); const out = !!game?.trip || !!game?.dive; const hold = (id: string) => { if (out) { sfx('cancel'); toast('レリックは、街でだけ持ちかえられます'); return; } let ok = false; jot((x) => { ok = toggleRelic(x, id); }); if (!ok) { sfx('cancel'); toast(`持てるのは${top}つまでです`); return; } sfx('confirm'); empower(); if (game) keep(); bump(); };
  return <><p className="hint">物語を1話果たすたびに、レリックが1つ手に入ります。持って旅に出ると、隊の全員に効きます（いま{m.carry.length}/{top}）。終えた話を語り直して星を増やすと、レリックも強くなります。</p>{RELIC_IDS.map((id) => { const n = m.relics[id] ?? 0; const r = RELIC[id]!; const w = tellerOf(id)!; return n ? <button key={id} className={`row ${m.carry.includes(id) ? 'held' : ''}`} aria-pressed={m.carry.includes(id)} onClick={() => hold(id)}><span><b>{r.name}　<Stars n={n} /></b><small>{r.desc}</small><Mods list={relicMods(id, n)} /></span><em>{m.carry.includes(id) ? '持っている' : '持つ'}</em></button> : <div key={id} className="row unknown"><span><b>？？？</b><small>{w.hero}の物語　第{w.n}話を果たすと手に入る</small></span></div>; })}</>;
}
function Atlas() {
  const { meta: m } = useUI(); const foes = Object.keys(FOES); const seen = foes.filter((f) => m.foes[f]);
  return <><h3>コンボ　{m.kata.length}/{KATA.length}</h3><p className="hint">つないだ技の並びが形になると、名前がついて強くなります。重なれば、効き目も足されます。</p><dl className="defs">{KATA.map((k) => <div key={k.id} className={m.kata.includes(k.id) ? '' : 'dim'}><dt>{k.name}</dt><dd>{k.how}<br /><b>{gainOf(k)}</b></dd></div>)}</dl>
    <h3>敵　{seen.length}/{foes.length}</h3><p className="hint">{LORE_AT.join('・')}体たおすごとに、その敵への傷が{LORE_UP.join('・')}%増えます。</p><ul className="atlas">{foes.map((f) => { const n = m.foes[f] ?? 0; const lv = loreOf(n); return <li key={f} className={n ? '' : 'dim'}>{n ? <Face id={f} size={40} /> : <span className="blank" />}<span><b>{n ? FOES[f]!.name : '？？？'}</b><small>{n ? `${n}体　${lv ? `傷+${LORE_UP[lv - 1]}%` : `あと${LORE_AT[0]! - n}体`}` : ''}</small></span></li>; })}</ul></>;
}

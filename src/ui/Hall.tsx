/** 記録の間。実績、石碑、レリック、コンボと敵の図鑑。主人公をまたいで残る */
import { useState, type ReactNode } from 'react';
import { GROUPS, HONORS, haveOf, type Honor, type Meta, LORE_AT, LORE_UP, RELIC, RELIC_IDS, STELES, carveStele, honorsDone, loreOf, relicMods, shelfOf, steleCost, toggleRelic } from '../saga/meta';
import { KATA, gainOf } from '../saga/kata';
import { REACTS, reactGain } from '../saga/tactics';
import { FOES } from '../saga/foes';
import { empower, jot } from '../play/fame';
import { bump, keep, toast, useUI } from '../play/store';
import { sfx } from '../audio/sfx';
import { Bar, Face } from './bits';
import { Mods } from './Gear';

const PARTS = ['実績', '石碑', 'レリック', '図鑑', '行い'] as const;
/** 触れたことのあるものだけを並べる。残りの数は出さない */
export const hallParts = (m: Meta, deeds = false) => PARTS.filter((x) => (x === '石碑' ? m.total > 0 : x === 'レリック' ? Object.keys(m.relics).length > 0 : x === '図鑑' ? m.kata.length > 0 || Object.keys(m.foes).length > 0 : x === '行い' ? deeds : true));
const dug = (m: Meta) => (m.stats.plunge ?? 0) > 0 || (m.stats.deep ?? 0) > 0; const touched = (m: Meta, x: Honor) => (m.got[x.id] ?? 0) > 0 || haveOf(m, x) > 0;
export const Stars = ({ n, max = 3 }: { n: number; max?: number }) => <span className="stars" aria-label={`星${n}つ`}>{'★'.repeat(n)}<i>{'★'.repeat(max - n)}</i></span>;
export function Hall({ first = 0, deeds }: { first?: number; /** 自由な行いの記録。冒険を始めているときだけ */ deeds?: ReactNode }) {
  const { meta: m } = useUI(); const [p, setP] = useState<(typeof PARTS)[number]>(PARTS[first]!);
  return <><div className="deep-head"><span><small>名声</small><b>{m.fame}</b><small>これまでに{m.total}　実績{honorsDone(m)}</small></span></div>
    <div className="seg">{hallParts(m, !!deeds).map((x) => <button key={x} className={p === x ? 'on' : ''} onClick={() => { sfx('tap'); setP(x); }}>{x}</button>)}</div>
    {p === '実績' && <Honors />}{p === '石碑' && <Steles />}{p === 'レリック' && <Relics />}{p === '図鑑' && <Atlas />}{p === '行い' && deeds}</>;
}
/** 実績。数が多いので、組ごとに分け、あと少しのものを先に出す */
function Honors() {
  const { meta: m } = useUI(); const [gr, setGr] = useState<(typeof GROUPS)[number] | null>(null); const row = (x: Honor) => { const got = Math.min(m.got[x.id] ?? 0, x.steps.length); const full = got >= x.steps.length; const i = Math.min(got, x.steps.length - 1); const have = haveOf(m, x); return { x, got, full, i, have, near: full ? -1 : have / x.steps[i]! }; };
  const line = ({ x, got, full, i, have }: ReturnType<typeof row>) => <li key={x.id} className={full ? 'full' : ''}><span><b>{x.name}</b><i>{'●'.repeat(got)}{'○'.repeat(x.steps.length - got)}</i></span><small>{x.text(x.steps[i]!)}</small>{full ? <em>すべて達成</em> : <><Bar v={Math.min(have, x.steps[i]!)} max={x.steps[i]!} /><em>{Math.min(have, x.steps[i]!)}/{x.steps[i]!}　名声+{x.fame[i]!}</em></>}</li>;
  const part = (q: string) => HONORS.reduce((s, x) => s + (x.group === q ? Math.min(m.got[x.id] ?? 0, x.steps.length) : 0), 0); const groups = GROUPS.filter((q) => HONORS.some((x) => x.group === q && touched(m, x))); const near = HONORS.map(row).filter((r) => r.near > 0).sort((a, b) => b.near - a.near).slice(0, 6);
  if (gr) return <><button className="btn back" onClick={() => { sfx('cancel'); setGr(null); }}>実績の一覧へ</button><h3>{gr}　<small>{part(gr)}</small></h3><ul className="honors">{HONORS.filter((x) => x.group === gr && touched(m, x)).map(row).sort((a, b) => b.near - a.near).map(line)}</ul></>;
  return <>{near.length > 0 && <><h3>あと少し</h3><ul className="honors">{near.map(line)}</ul></>}{groups.length > 0 ? <><h3>これまでの実績</h3><div className="honor-parts">{groups.map((q) => <button key={q} onClick={() => { sfx('page'); setGr(q); }}><b>{q}</b><em>{part(q)}</em></button>)}</div></> : <p className="hint">まだありません。</p>}</>;
}
function Steles() {
  const { meta: m } = useUI(); const cut = (id: string, name: string) => { let ok = false; jot((x) => { ok = carveStele(x, id); }); if (!ok) { sfx('cancel'); toast('名声が足りません'); return; } sfx('panel'); empower(); keep(); toast(`${name}に刻んだ`); };
  return <>{STELES.filter((s) => (m.stele[s.id] ?? 0) > 0 || (['breath', 'rope'].includes(s.id) ? dug(m) : s.id === 'shelf' ? Object.keys(m.relics).length > 1 : true)).map((s) => { const n = m.stele[s.id] ?? 0; const cost = steleCost(m, s); return <button key={s.id} className="row" disabled={cost === null} onClick={() => cut(s.id, s.name)}><span><b>{s.name}　<i className="pips">{'●'.repeat(n)}{'○'.repeat(s.cost.length - n)}</i></b><small>{n ? `いま：${s.desc(n * s.per)}` : 'まだ刻んでいない'}{cost !== null && `　次：${s.desc((n + 1) * s.per)}`}</small></span><em className={cost !== null && m.fame < cost ? 'no' : ''}>{cost ?? '満ちた'}</em></button>; })}</>;
}
function Relics() {
  const { meta: m, game } = useUI(); const top = shelfOf(m); const out = !!game?.trip || !!game?.dive; const hold = (id: string) => { if (out) { sfx('cancel'); toast('レリックは、街でだけ持ちかえられます'); return; } let ok = false; jot((x) => { ok = toggleRelic(x, id); }); if (!ok) { sfx('cancel'); toast(`持てるのは${top}つまでです`); return; } sfx('confirm'); empower(); if (game) keep(); bump(); };
  return <>{RELIC_IDS.filter((id) => m.relics[id]).map((id) => { const n = m.relics[id] ?? 0; const r = RELIC[id]!; return <button key={id} className={`row ${m.carry.includes(id) ? 'held' : ''}`} aria-pressed={m.carry.includes(id)} onClick={() => hold(id)}><span><b>{r.name}　<Stars n={n} /></b><small>{r.desc}</small><Mods list={relicMods(id, n)} /></span><em>{m.carry.includes(id) ? '持っている' : '持つ'}</em></button>; })}</>;
}
function Atlas() {
  const { meta: m } = useUI(); const foes = Object.keys(FOES); const seen = foes.filter((f) => m.foes[f]);
  return <>{m.kata.length > 0 && <><h3>コンボ　{m.kata.length}</h3><dl className="defs">{KATA.filter((k) => m.kata.includes(k.id)).map((k) => <div key={k.id}><dt>{k.name}</dt><dd>{k.how}<br /><b>{gainOf(k)}</b></dd></div>)}</dl></>}
    {(m.stats['w:react'] ?? 0) > 0 && <><h3>反応</h3><dl className="defs">{REACTS.map((r) => <div key={r.id}><dt>{r.name}</dt><dd>{r.how}<br /><b>{reactGain(r)}</b></dd></div>)}</dl></>}
    {seen.length > 0 && <><h3>敵　{seen.length}</h3><ul className="atlas">{seen.map((f) => { const n = m.foes[f] ?? 0; const lv = loreOf(n); return <li key={f}><Face id={f} size={40} /><span><b>{FOES[f]!.name}</b><small>{`${n}体　${lv ? `傷+${LORE_UP[lv - 1]}%` : `あと${LORE_AT[0]! - n}体`}`}</small></span></li>; })}</ul></>}</>;
}

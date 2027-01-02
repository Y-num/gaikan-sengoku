/** 結晶の術の画面。研究・結晶の使い道・施設・人の結晶・街の結晶。塔の釜と、自分の家の両方から開く */
import { useState, type ReactNode } from 'react';
import type { Elem, Game, Grade, Stat } from '../saga/types';
import { GEM, PLANT_IDS, PLANT_TOP, SIZES, darkOf, gemPts, loreOf, plantOf } from '../saga/dark';
import { FEED_HP, FEED_UP, LORES, MELT, OPEN_COST, PINS, PLANTS, STEPS, absorb, beginRite, build, display, dropRite, fedOf, feed, feedCap, feedCost, hush, loreCheck, loreLack, loreNeeds, meltGain, meltGem, nextLore, openTown, pinChecks, pinLack, pinNeeds, pinTown, pinsOf, plantLack, plantNeeds, research, riteCheck, riteLack, riteNeeds, sellGem, sellSoul, shown, showRoom, soulPrice, soulRoom, stepLack, stepName, stepRite, wake, wakeCost, type Deed, type Gain, type Need } from '../saga/gem';
import { ELEM, ELEMS, KINDS, STAT, STATS } from '../saga/kinds';
import { nameOf } from '../saga/people';
import { PARTY } from '../saga/make';
import { kinOf } from '../saga/kin';
import { townName } from '../saga/towns';
import { roll } from '../play/field';
import { honors, tally } from '../play/fame';
import { act, bump, keep, toast } from '../play/store';
import { sfx } from '../audio/sfx';
import { Face, Sheet } from './bits';
import { Pic } from './glyph';

export const Needs = ({ list }: { list: Need[] }) => <ul className="lab-cost">{list.map(([n, a, b]) => <li key={n} className={a < b ? 'no' : ''}>{n} {n === 'お金' ? b : `${a}/${b}`}</li>)}</ul>;
/** したことの結果を、音と記録に残す */
export function settleDeed(x: Deed, stat?: string, loud = false) { if (x.ok && stat) tally(stat); if (x.boom) tally('boom'); sfx(x.ok ? (loud ? 'victory' : 'capture') : x.boom ? 'crit' : 'slip'); if (x.up) toast(x.up); keep(); bump(); honors(); }
const Out = ({ x }: { x: Deed | null }) => x && <p className={`fruit ${x.ok ? '' : 'bad'}`} aria-live="polite">{x.text}</p>;
export const Pips = ({ n, of }: { n: number; of: number }) => <i className="close-by pips" aria-label={`${n}/${of}`}>{Array.from({ length: of }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</i>;
/** 結晶の絵。大きさで、色と形が変わる */
const HUE = { s: '#9fb6c8', m: '#7fd0e8', l: '#b79bf0', k: '#ffd479' } as const;
export const Gem = ({ c, size = 26 }: { c: string; size?: number }) => <svg className="gem-pic" width={size} height={size} viewBox="0 0 24 24" aria-hidden><path d="M12 1.5 19.5 8 16 21 8 21 4.500 8Z" fill={c} /><path d="M12 1.5 9 8.500 12 21 8 21 4.500 8Z" fill="#ffffff" opacity=".28" /><path d="M12 1.5 15 8.500 12 21 16 21 19.500 8Z" fill="#000000" opacity=".16" /></svg>;
export const GemLine = ({ g }: { g: Game }) => <ul className="gem-line">{SIZES.map((k) => <li key={k} className={darkOf(g).gems[k] ? '' : 'none'}><Gem c={HUE[k]} size={20} /><small>{GEM[k].name}</small><b>{darkOf(g).gems[k]}</b></li>)}</ul>;

/* ───── 研究 ───── */
export function LoreDesk({ g, busy }: { g: Game; busy: boolean }) {
  const [res, setRes] = useState<Deed | null>(null); const x = nextLore(g); const no = loreLack(g); const n = loreOf(g);
  const go = () => act(async () => { if (loreLack(g)) return; setRes(null); const r = research(g, await roll(loreCheck(g))); setRes(r); settleDeed(r, 'lore', true); });
  return <div className="brew crystal"><header><Gem c="#8fdcf2" /><b>{x ? x.name : '結晶の術'}</b></header>{x && <p>{x.gives}</p>}<Out x={res} />
    {x && <><Needs list={loreNeeds(g, x)} /><button className="btn main" disabled={busy || !!no} onClick={() => void go()}>研究する<small>{no ?? `${nameOf(loreCheck(g).who)}　成功の目 ${loreCheck(g).rate}%`}</small></button></>}
    {n > 0 && <ul className="lore-list">{LORES.slice(0, n).map((l) => <li key={l.name}><b>{l.name}</b><small>{l.gives}</small></li>)}</ul>}</div>;
}

/* ───── 結晶の使い道 ───── */
export function GemUse({ g }: { g: Game }) {
  const all = Object.values(g.members); const [id, setId] = useState(g.hero); const m = g.members[id] ?? g.members[g.hero]!; const cost = feedCost(m); const full = fedOf(m) >= feedCap(g); const pts = gemPts(g);
  const take = (k: Stat | 'hp') => { const r = feed(g, m.id, k); if (r.ok) toast(r.text); settleDeed(r, 'feed'); }; const put = (r: Deed) => { if (!r.ok) toast(r.text); settleDeed(r); };
  const added = (k: Gain) => m.gem?.add[k] ?? 0;
  return <><GemLine g={g} />
    <h3>取りこむ</h3><div className="entrants">{all.map((x) => <button key={x.id} className={x.id === m.id ? 'on' : ''} aria-pressed={x.id === m.id} onClick={() => { sfx('tap'); setId(x.id); }}><Face id={x.id} size={44} /><small>{nameOf(x.id)}</small></button>)}</div>
    <div className="brew crystal"><header><b>{nameOf(m.id)}</b><em>{fedOf(m)}/{feedCap(g)}回</em></header><Needs list={[['結晶の重さ', pts, cost]]} /><div className="shapes feed">{STATS.map((k) => <button key={k} disabled={full || pts < cost} onClick={() => take(k)}>{STAT[k].name}<small>+{FEED_UP}{added(k) > 0 && `（計${added(k)}）`}</small></button>)}<button disabled={full || pts < cost} onClick={() => take('hp')}>最大HP<small>+{FEED_HP}{added('hp') > 0 && `（計${added('hp')}）`}</small></button></div></div>
    <h3>売る</h3>{SIZES.map((k) => { const n = darkOf(g).gems[k]; return <div key={k} className="gem-sell"><Gem c={HUE[k]} /><span><b>{GEM[k].name}</b><small>1つ {GEM[k].gold}　持っている数 {n}</small></span><button className="btn" disabled={!n} onClick={() => put(sellGem(g, k))}>1つ</button><button className="btn" disabled={n < 2} onClick={() => put(sellGem(g, k, n))}>全部</button></div>; })}
    <h3>魔素にする</h3><div className="schools">{ELEMS.map((e: Elem) => <button key={e} disabled={pts < MELT} style={{ '--c': ELEM[e].color } as React.CSSProperties} onClick={() => put(meltGem(g, e))}><b>{KINDS[e].name}</b><small>+{meltGain(g)}</small></button>)}</div></>;
}

/* ───── 施設 ───── */
export function Plants({ g }: { g: Game }) {
  return <><GemLine g={g} />{PLANT_IDS.filter((id) => plantOf(g, id) > 0 || loreOf(g) >= (id === 'cellar' ? 2 : id === 'case' ? 3 : 1)).map((id) => { const p = PLANTS[id]; const n = plantOf(g, id); const no = plantLack(g, id); const top = n >= PLANT_TOP[id]; return <div key={id} className="brew crystal plant"><header><b>{p.name}</b><em><Pips n={n} of={PLANT_TOP[id]} /></em></header>{n > 0 && <p>{p.what(n)}</p>}{!top && <><p className="next">{n + 1}段　{p.what(n + 1)}</p><Needs list={plantNeeds(g, id)} /><button className="btn" disabled={!!no} onClick={() => { const r = build(g, id); toast(r.text); settleDeed(r, 'plant', true); }}>{n ? '大きくする' : '建てる'}{no && <small>{no}</small>}</button></>}</div>; })}</>;
}

/* ───── 人の結晶 ───── */
/** 結晶にする支度をはじめる釦。町の人にも仲間にも使う */
export function BeginRite({ g, id, name, busy, done }: { g: Game; id: string; name: string; busy: boolean; done?: (x: Deed) => void }) {
  const [sure, setSure] = useState(false); const no = riteLack(g, id); const go = () => act(async () => { setSure(false); if (riteLack(g, id)) return; const r = beginRite(g, id, await roll(riteCheck(g, id, 0))); settleDeed(r); if (done) done(r); else toast(r.text); });
  return <><button className="btn bad" disabled={busy || !!no} onClick={() => { sfx('tap'); setSure(true); }}>結晶にする{no && <small>{no}</small>}</button>{sure && <Sheet title={`${name}を結晶にしますか`} onClose={() => setSure(false)}><Needs list={riteNeeds(g)} /><p>{STEPS.map((_, i) => stepName(id, i)).join(' → ')}</p><div className="row"><button className="btn" onClick={() => setSure(false)}>やめておく</button><button className="btn main" onClick={() => void go()}>{stepName(id, 0)}<small>成功の目 {riteCheck(g, id, 0).rate}%</small></button></div></Sheet>}</>;
}
export function Souls({ g, busy }: { g: Game; busy: boolean }) {
  const d = darkOf(g); const r = d.rite; const [res, setRes] = useState<Deed | null>(null); const [open, setOpen] = useState<string | null>(null); const [eat, setEat] = useState<string | null>(null); const [mate, setMate] = useState<string | null>(null); const no = stepLack(g); const name = r ? (g.members[r.id] ? nameOf(r.id) : kinOf(g, r.id)?.name ?? '') : ''; const rest = Object.values(g.members).filter((m) => m.id !== g.hero); const here = d.base === g.at;
  const put = (x: Deed, stat?: string) => { setRes(x); settleDeed(x, stat); }; const step = () => act(async () => { const q = d.rite; if (!q || stepLack(g)) return; setRes(null); const last = q.step === STEPS.length - 1; const own = !!g.members[q.id]; const x = stepRite(g, await roll(riteCheck(g, q.id, q.step))); if (x.ok && last) { const w = own ? hush(g, `${q.id}${g.day}`) : null; if (w) x.text += `\n${w}`; if (own) tally('soulmate'); } put(x, last ? 'soul' : undefined); });
  return <><Out x={res} />
    {r && <div className="brew crystal"><header><b>{name}</b></header><ol className="rite-steps">{STEPS.map((_, i) => <li key={i} className={i < r.step ? 'done' : i === r.step ? 'now' : ''}>{stepName(r.id, i)}</li>)}</ol><button className="btn main" disabled={busy || !!no} onClick={() => void step()}>{stepName(r.id, r.step)}<small>{no ?? `${nameOf(riteCheck(g, r.id, r.step).who)}　成功の目 ${riteCheck(g, r.id, r.step).rate}%`}</small></button><button className="btn ghost" disabled={busy} onClick={() => { dropRite(g); setRes(null); sfx('cancel'); keep(); bump(); }}>放してやる</button></div>}
    <h3>地下室　<small>{d.souls.length}/{soulRoom(g)}{showRoom(g) > 0 && `　飾り棚 ${shown(g)}/${showRoom(g)}`}</small></h3>
    {d.souls.map((s) => { const on = open === s.id; return <div key={s.id} className={`folk ${on ? 'open' : ''}`}><button className="row" aria-expanded={on} onClick={() => { sfx('tap'); setEat(null); setOpen(on ? null : s.id); }}><span className="folk-pic"><Gem c={s.member ? '#ffd479' : '#e59ac0'} size={24} /></span><span><b>{s.name}<small>{s.role}</small></b><small>{townName(s.at)}　{STAT[s.stat].name}の結晶</small></span><em><small>{s.show ? '飾っている' : ''}</small><Pips n={s.pow} of={5} /></em></button>{on && <div className="chat">{!here && <p>{d.base ? `${townName(d.base)}の地下室にある。` : ''}</p>}<div className="asks"><button className="btn" disabled={!here} onClick={() => put(display(g, s.id))}>{s.show ? '棚から下ろす' : '飾る'}<small>全員の{STAT[s.stat].name}+{2 * s.pow}</small></button><button className="btn" disabled={!here} onClick={() => { sfx('tap'); setEat(eat ? null : s.id); }}>取りこむ<small>{STAT[s.stat].name}+{3 * s.pow}　最大HP+{15 * s.pow}</small></button><button className="btn" disabled={!here} onClick={() => put(sellSoul(g, s.id), 'soulsale')}>売る<small>お金+{soulPrice(s)}</small></button><button className="btn" disabled={!here || gemPts(g) < wakeCost(s)} onClick={() => put(wake(g, s.id, PARTY), 'wake')}>もとに戻す<small>結晶の重さ {gemPts(g)}/{wakeCost(s)}</small></button></div>{eat === s.id && <div className="entrants">{Object.values(g.members).map((m) => <button key={m.id} onClick={() => { setEat(null); put(absorb(g, s.id, m.id), 'absorb'); }}><Face id={m.id} size={44} /><small>{nameOf(m.id)}</small></button>)}</div>}</div>}</div>; })}
    {here && !r && rest.length > 0 && <><h3>仲間</h3><div className="entrants">{rest.map((m) => <button key={m.id} className={mate === m.id ? 'on' : ''} aria-pressed={mate === m.id} onClick={() => { sfx('tap'); setMate(mate === m.id ? null : m.id); }}><Face id={m.id} size={44} /><small>{nameOf(m.id)}</small></button>)}</div>{mate && g.members[mate] && <BeginRite g={g} id={mate} name={nameOf(mate)} busy={busy} done={(x) => { setMate(null); setRes(x); }} />}</>}</>;
}

/* ───── 街の結晶 ───── */
export function TownPins({ g, busy }: { g: Game; busy: boolean }) {
  const [res, setRes] = useState<Deed | null>(null); const [sure, setSure] = useState(false); const n = pinsOf(g); const no = pinLack(g); const list = pinChecks(g); const last = n >= PINS.length;
  const go = () => act(async () => { setSure(false); if (pinLack(g)) return; setRes(null); const grades: Grade[] = []; for (const c of list) { const q = await roll(c); grades.push(q); if (q === 'miss' || q === 'bomb') break; } const r = pinTown(g, grades); setRes(r); if (r.ok && last) toast(r.text); settleDeed(r, last ? 'glass' : 'pin', last); });
  return <div className="brew crystal"><header><Gem c="#ffd479" /><b>{townName(g.at)}を結晶にする</b><em><Pips n={n} of={PINS.length} /></em></header><Out x={res} /><ol className="rite-steps">{PINS.map((p, i) => <li key={p} className={i < n ? 'done' : i === n ? 'now' : ''}>{p}の楔</li>)}<li className={last ? 'now' : ''}>閉じる儀</li></ol><Needs list={pinNeeds(g)} /><button className="btn main" disabled={busy || !!no} onClick={() => (last ? (sfx('tap'), setSure(true)) : void go())}>{last ? '街を閉じる' : `${PINS[n]}に楔を打つ`}<small>{no ?? list.map((c) => `${nameOf(c.who)} ${c.rate}%`).join('　')}</small></button>
    {sure && <Sheet title={`${townName(g.at)}を結晶にしますか`} onClose={() => setSure(false)}><p>店も鍛冶場も酒場も、人々ごと、ガラスのなかで止まります。</p><div className="row"><button className="btn" onClick={() => setSure(false)}>やめておく</button><button className="btn main" onClick={() => void go()}>閉じる</button></div></Sheet>}</div>;
}
/** ガラスのなかの街 */
export function Terrarium({ g, children }: { g: Game; children?: ReactNode }) {
  const d = darkOf(g); const [sure, setSure] = useState(false); const open = () => { setSure(false); const r = openTown(g); toast(r.text); settleDeed(r, 'unglass', true); };
  return <><div className="town-card inn-card glass-card"><header><Gem c="#8fdcf2" size={34} /><span><b>{townName(g.at)}</b><small>手のひらの街　{Math.max(0, g.day - d.glass[g.at]!)}日目</small></span></header></div><ul className="holds"><li><Gem c={HUE.m} /><span><b>{GEM.m.name}のしずく</b><small>1日に1つ</small></span></li><li><Pic n="charm" size={24} /><span><b>街の誇り</b><small>隊の全員が、いつも受ける</small></span></li></ul><GemLine g={g} />{children}<button className="btn wide" disabled={gemPts(g) < OPEN_COST} onClick={() => { sfx('tap'); setSure(true); }}>ガラスを割る<small>結晶の重さ {gemPts(g)}/{OPEN_COST}</small></button>{sure && <Sheet title={`${townName(g.at)}をもとに戻しますか`} onClose={() => setSure(false)}><div className="row"><button className="btn" onClick={() => setSure(false)}>やめておく</button><button className="btn main" onClick={open}>戻す</button></div></Sheet>}</>;
}

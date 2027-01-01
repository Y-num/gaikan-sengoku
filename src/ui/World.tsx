/** 地図と街。行き先をえらび、依頼を受け、特産品を商う */
import { useState } from 'react';
import type { Game, Quest, Tale } from '../saga/types';
import { MOD, modText } from '../saga/gear';
import { brandPrice, echoOf, gearOf, heroOf, mainTale, moveTo, refresh, stamp, townsOpen } from '../saga/game';
import { BRAND_WARES, PERKS, SITE_TOP, brandMods, buyRate, buyWare, carried, carryTop, invest, investCost, lvOf, nextTrust, onSale, rateOf, sellRate, sellWare, siteLv, siteTale, sitesOf, townName, trustOf } from '../saga/towns';
import { SHOP_TOP, TOWN, TOWNS, TRUST_AT, WARE, WARES, wareTier } from '../saga/wares';
import { QUEST_MAX, dropQuest, giftText, haveOf, ready, report, sagaNow, siteOfQuest, takeQuest, takeSaga, SAGAS } from '../saga/quests';
import { RELIC, earn } from '../saga/meta';
import { honors, jot, tally } from '../play/fame';
import { bump, keep, talk, toast, useUI } from '../play/store';
import { sfx } from '../audio/sfx';
import { Bar, Tip } from './bits';
import { Pic } from './glyph';
import { Mods } from './Gear';
import { Stars } from './Hall';
import { Trek } from './Trek';

const done = () => { keep(); bump(); honors(); };
export const Level = ({ n }: { n: number }) => <span className="shop-lv" aria-label={`店の段${n}`}>{Array.from({ length: SHOP_TOP }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</span>;
/** 店が上がったときの知らせ */
const risen = (g: Game, at: string, up: number | null) => { if (!up) return ''; refresh(g); return `\n${townName(at)}の店が${up}段になった${up >= SHOP_TOP ? `。「${TOWN[at]!.prideName}」を贈られた` : ''}`; };

/* ───── 地図 ───── */
/** 等高線の描かれた地図。街を押すと、その街の冒険地が出る */
function Chart({ g, at, onPick }: { g: Game; at: string; onPick: (id: string) => void }) {
  const open = townsOpen(g); const main = mainTale(g); const roads = TOWNS.flatMap((t) => t.roads.filter((r) => r > t.id || !TOWN[r]!.roads.includes(t.id)).map((r) => [t, TOWN[r]!] as const));
  return <svg className="chart" viewBox="0 0 350 246" role="group" aria-label="地図">
    <defs><radialGradient id="land" cx="46%" cy="52%" r="66%"><stop offset="0" stopColor="#4a4636" /><stop offset=".62" stopColor="#322f2a" /><stop offset="1" stopColor="#171a24" /></radialGradient><filter id="rough"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="4" seed="7" /><feColorMatrix values="0 0 0 0 .72  0 0 0 0 .62  0 0 0 0 .42  0 0 0 .55 -.17" /><feComposite in2="SourceGraphic" operator="in" /></filter></defs>
    <rect width="350" height="246" fill="#121826" /><path className="coast" d="M22 92C14 64 40 34 78 24c34-9 58 6 92-6 40-14 92-10 124 18 30 26 44 62 32 98-10 32-42 40-66 62-26 24-64 40-104 34-36-5-62 2-92-18C36 194 30 138 22 92Z" /><path className="grain" d="M22 92C14 64 40 34 78 24c34-9 58 6 92-6 40-14 92-10 124 18 30 26 44 62 32 98-10 32-42 40-66 62-26 24-64 40-104 34-36-5-62 2-92-18C36 194 30 138 22 92Z" />
    {[[246, 150, 44], [246, 150, 30], [246, 150, 17], [150, 122, 42], [150, 122, 28], [300, 74, 34], [300, 74, 21], [84, 176, 30], [204, 44, 26]].map(([x, y, r], i) => <path key={i} className="contour" d={`M${x! - r!} ${y}c${r! * 0.1} ${-r! * 0.8} ${r! * 0.9} ${-r! * 1.0} ${r! * 1.3} ${-r! * 0.5}s${r! * 0.7} ${r! * 0.9} ${r! * 0.1} ${r! * 1.1}s${-r! * 1.5} ${r! * 0.3} ${-r! * 1.4} ${-r! * 0.6}Z`} />)}
    <path className="river" d="M170 22c-4 26-24 40-22 66s-30 34-44 46-40 8-66 30" />
    {roads.map(([a, b]) => { const on = open.includes(a.id) && open.includes(b.id); const mx = (a.x + b.x) / 2 + (b.y - a.y) * 0.1; const my = (a.y + b.y) / 2 - (b.x - a.x) * 0.1; return <path key={a.id + b.id} className={`road ${on ? 'on' : ''}`} d={`M${a.x} ${a.y}Q${mx} ${my} ${b.x} ${b.y}`} />; })}
    {TOWNS.map((t) => { const on = open.includes(t.id); const here = g.at === t.id; const q = g.quests.some((x) => x.at === t.id); const left = t.x < 60; const right = t.x > 286; return <g key={t.id} className={`spot ${on ? '' : 'shut'} ${here ? 'here' : ''} ${at === t.id ? 'on' : ''}`} transform={`translate(${t.x} ${t.y})`} role="button" tabIndex={0} aria-label={`${townName(t.id)}${on ? '' : '（まだ行けない）'}${here ? '（いまいる街）' : ''}`} aria-pressed={at === t.id} onClick={() => onPick(t.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onPick(t.id); }}>
      <circle r="24" className="hit" />{at === t.id && <circle r="15" className="ringed" />}<path className="hex" d="M0-10 8.7-5V5L0 10-8.7 5V-5Z" />{on ? <g transform="scale(.62)"><Inner n={MARK[t.id]!} /></g> : <text className="lock" y="4">？</text>}{main?.place === t.id && <path className="flag" d="M6-9V-24L18-20 6-16" />}{q && <circle cx="-9" cy="-9" r="4" className="qdot" />}
      <text className="name" y="23" textAnchor={left ? 'start' : right ? 'end' : 'middle'} x={left ? -24 : right ? 24 : 0}>{on ? townName(t.id) : '？？？'}</text></g>; })}</svg>;
}
const MARK: Record<string, string> = { fort: 'sword', ferry: 'swim', forest: 'wood', port: 'charm', mine: 'build', gate: 'key', cathedral: 'fire', castle: 'moon' };
const Inner = ({ n }: { n: string }) => <foreignObject x="-11" y="-11" width="22" height="22"><Pic n={n} size={22} /></foreignObject>;

export function MapTab({ g, busy }: { g: Game; busy: boolean }) {
  const [at, setAt] = useState(g.at); const [look, setLook] = useState<string | null>(null); const open = townsOpen(g); const on = open.includes(at); const q = TOWN[at]!; const main = mainTale(g); const ware = WARE[q.ware]!;
  const pick = (id: string) => { sfx('tap'); setAt(id); setLook(null); };
  return <><Tip id="map2">街を押すと、その街のまわりの冒険地が出ます。冒険地は何度でも行けて、果たすたびに1段上がります。赤い旗が、物語の続きです。</Tip>
    <Chart g={g} at={at} onPick={pick} />
    {!on ? <div className="town-card"><b>まだ行けない街</b><p>物語を進めると、道がひらけます。</p></div> : <>
      <div className="town-card"><header><b>{townName(at)}</b><Level n={lvOf(g, at)} />{g.at === at ? <em>いまいる街</em> : <button className="btn" onClick={() => { if (moveTo(g, at)) { sfx('march'); done(); toast(`${townName(at)}に着いた`); } }}>この街へ移る</button>}</header><p>{q.trait}。名産は{ware.name}。</p></div>
      {main?.place === at && <Trek t={main} main busy={busy} />}
      <h3>冒険地　<small>何度でも行ける</small></h3>
      {sitesOf(at).map((x) => { const top = siteLv(g, x.id); const had = g.sites[x.id]; const open2 = look === x.id; return <div key={x.id}><button className="row site" aria-expanded={open2} onClick={() => { sfx('tap'); setLook(open2 ? null : x.id); }}><span><b>{x.name}</b><small>{x.what}{had ? `　踏破${Math.round(had.seen * 100)}%　${had.n}回` : '　まだ行っていない'}</small></span><em>{had ? <Stars n={had.stars} /> : null}<small>{(had?.lv ?? 0) >= SITE_TOP ? '最高の段' : `${top}段`}</small></em></button>{open2 && <SiteCard g={g} id={x.id} top={top} busy={busy} />}</div>; })}
      {g.chapter > 0 && heroOf(g).tales.slice(0, g.chapter).some((t) => t.place === at) && <><h3>語り直し　<small>終えた物語に、もう一度</small></h3>{heroOf(g).tales.slice(0, g.chapter).map((t, i) => (t.place === at ? <Echo key={t.id} g={g} t={t} i={i} on={look === t.id} flip={() => { sfx('tap'); setLook(look === t.id ? null : t.id); }} busy={busy} /> : null))}</>}</>}</>;
}
function Echo({ g, t, i, on, flip, busy }: { g: Game; t: Tale; i: number; on: boolean; flip: () => void; busy: boolean }) { const { meta } = useUI(); return <div><button className="row" aria-expanded={on} onClick={flip}><span><b>第{i + 1}話　{t.title}</b><small>レリック「{RELIC[t.id]?.name}」　目標{(g.medals[t.id] ?? []).length}/3</small></span><em><Stars n={meta.relics[t.id] ?? 0} /></em></button>{on && <Trek t={echoOf(g, i)} busy={busy} />}</div>; }
/** 段をえらんで旅立つ */
function SiteCard({ id, top, busy }: { g: Game; id: string; top: number; busy: boolean }) {
  const [lv, setLv] = useState(top); const [tales] = useState<Record<number, Tale>>({}); const t = (tales[lv] ??= siteTale(id, lv));
  return <>{top > 1 && <div className="lv-pick" role="group" aria-label="段をえらぶ">{Array.from({ length: top }, (_, i) => i + 1).map((n) => <button key={n} className={lv === n ? 'on' : ''} aria-pressed={lv === n} onClick={() => { sfx('tap'); setLv(n); }}>{n}</button>)}<small>段</small></div>}<Trek t={t} busy={busy} /></>;
}

/* ───── クエスト ───── */
export function QuestTab({ g, busy }: { g: Game; busy: boolean }) {
  const posts = g.posts[g.at] ?? []; const saga = sagaNow(g, g.at); const n = g.sagas[g.at] ?? 0; const full = g.quests.length >= QUEST_MAX;
  const take = (ok: boolean) => { if (!ok) { sfx('cancel'); toast(`引き受けられるのは${QUEST_MAX}つまでです`); return; } sfx('confirm'); done(); };
  const turn = async (q: Quest) => { const r = report(g, q.id); if (!r) { sfx('cancel'); return; } sfx('victory'); jot((m) => earn(m, q.fame)); tally('quest'); tally(`qf:${q.form}`); tally(`qt:${q.at}`); refresh(g); const s = q.saga !== undefined ? SAGAS[q.at]![q.saga]! : null; if (s) await talk(s.close, s.title); done(); toast(`「${q.title}」　お金+${q.gold}　名声+${q.fame}${q.gift ? `　${giftText(q)}` : ''}${r.prize ? '　名のある品を手に入れた' : ''}${risen(g, q.at, r.up)}`); };
  return <><Tip id="quest">引き受けたクエストは、冒険の中で自動で進みます。果たしたら「報告する」を押すと、お礼と街の信用が手に入ります。</Tip>
    <h3>引き受けたもの　{g.quests.length}/{QUEST_MAX}</h3>{!g.quests.length && <p className="hint">まだありません。下の掲示板から選べます。</p>}
    {g.quests.map((q) => { const have = haveOf(g, q); const ok = ready(g, q); const away = !!q.ware && q.at !== g.at; const site = siteOfQuest(q); return <div key={q.id} className={`quest ${ok ? 'ready' : ''} ${q.saga !== undefined ? 'saga' : ''}`}><header><b>{q.title}</b><small>{townName(q.at)}　{q.who}</small></header><p>{q.text}</p><div className="quest-bar"><Bar v={have} max={q.need} /><em>{have}/{q.need}</em></div><Pay q={q} /><div className="row">{ok ? <button className="btn main" disabled={away} onClick={() => void turn(q)}><b>{away ? `${townName(q.at)}で渡す` : q.ware ? '渡す' : '報告する'}</b></button> : site ? <small className="hint">地図の{townName(site.at)}から行けます</small> : null}<button className="btn" onClick={() => { sfx('cancel'); dropQuest(g, q.id); done(); }}>断る</button></div></div>; })}
    {saga && <><h3>{townName(g.at)}の物語　{n + 1}/3</h3><div className="quest saga"><header><b>{saga.title}</b><small>{saga.who}</small></header><p>{saga.text}</p>{n === 2 && <small className="hint">結びには、名のある品が贈られます</small>}<button className="btn main" disabled={full || busy} onClick={async () => { const x = takeSaga(g, g.at); if (!x) { take(false); return; } sfx('page'); await talk(saga.open, saga.title); take(true); }}><b>話を聞く</b></button></div></>}
    {!saga && n >= 3 && <p className="hint">{townName(g.at)}の物語は、結びまで聞きました。</p>}
    <h3>{townName(g.at)}の掲示板</h3><p className="hint">冒険から帰るたびに入れかわります。</p>{!posts.length && <p className="hint">貼り紙はもうありません。</p>}
    {posts.map((q) => <div key={q.id} className="quest"><header><b>{q.title}</b><small>{q.who}</small></header><p>{q.text}</p><Pay q={q} /><button className="btn" disabled={full} onClick={() => take(takeQuest(g, q.id))}>引き受ける</button></div>)}</>;
}
const Pay = ({ q }: { q: Quest }) => <div className="pay"><span>お金 <b>{q.gold}</b></span><span>信用 <b>+{q.trust}</b></span><span>名声 <b>+{q.fame}</b></span>{q.gift && <span>{giftText(q)}</span>}</div>;

/* ───── 街の店の段と、特産品 ───── */
export function TownShop({ g }: { g: Game }) {
  const lv = lvOf(g); const next = nextTrust(g); const have = trustOf(g); const base = TRUST_AT[lv - 1]!; const cost = investCost(g); const t = TOWN[g.at]!;
  return <div className="town-card shop"><header><b>{townName(g.at)}の店</b><Level n={lv} /></header>{next !== null ? <><Bar v={have - base} max={next - base} /><p>信用{have}/{next}。次の段で：{PERKS[lv + 1 <= SHOP_TOP ? lv + 1 : SHOP_TOP]}</p><button className="btn" onClick={() => { const r = invest(g); if (!r.ok) { sfx('cancel'); toast('お金が足りません'); return; } sfx('capture'); tally('invest'); toast(`${townName(g.at)}に出資した。信用+12${risen(g, g.at, r.up)}`); done(); }}>出資する<small>{cost}</small></button></> : <p>いちばん上の段です。「{t.prideName}」の力（{modText(t.pride)}）が、ずっと隊に効いています。</p>}</div>;
}
const tag = (r: number) => (r < 0.75 ? ['とても安い', 'low'] : r < 0.95 ? ['安い', 'low'] : r < 1.15 ? ['ふつう', ''] : r < 1.4 ? ['高い', 'high'] : ['とても高い', 'high']) as [string, string];
export function Market({ g }: { g: Game }) {
  const sale = onSale(g); const mine = WARES.filter((w) => g.goods[w.id]); const list = [...sale.map((id) => WARE[id]!), ...mine.filter((w) => !sale.includes(w.id))]; const n = carried(g); const top = carryTop(g); const best = (id: string) => townsOpen(g).filter((a) => a !== g.at).map((a) => ({ a, r: rateOf(g, id, a) })).sort((x, y) => y.r - x.r)[0];
  const buy = (id: string) => { const r = buyWare(g, id); if (r !== 'ok') { sfx('cancel'); toast(r === 'full' ? `荷車がいっぱいです（${top}まで）` : 'お金が足りません'); return; } sfx('capture'); tally('trade'); refresh(g); done(); }; const sell = (id: string) => { const r = sellWare(g, id); if (!r) return; sfx('confirm'); tally('trade'); tally(`sold:${id}`); tally('gain', Math.max(0, r.gain)); refresh(g); toast(`${WARE[id]!.name}を${r.got}で売った${r.gain > 0 ? `　もうけ+${r.gain}` : ''}${risen(g, g.at, r.up)}`); done(); };
  return <><h3>特産品　<small>荷車 {n}/{top}</small></h3><p className="hint">安い街で買い、遠い街で売るともうかります。1・3・6つ持っていると、隊の全員に効きます。</p>
    {list.map((w) => { const have = g.goods[w.id] ?? 0; const k = wareTier(have); const [word, cls] = tag(rateOf(g, w.id)); const b = best(w.id); const c = g.costs[w.id]; return <div key={w.id} className="ware"><div><b>{w.name}{have > 0 && <i>{have}</i>}</b><small>{townName(w.town)}の名産　ここでは<em className={cls}>{word}</em>{b && townsOpen(g).length > 1 ? `　高い街：${townName(b.a)}` : ''}</small><small className="ware-mod">{w.tiers.map((v, i) => <span key={i} className={k === i + 1 ? 'on' : ''}>{[1, 3, 6][i]}つ {MOD[w.mod]!.text(v)}</span>)}</small></div><div className="ware-act">{sale.includes(w.id) && <button className="btn" onClick={() => buy(w.id)}>買う<small>{buyRate(g, w.id)}</small></button>}{have > 0 && <button className="btn" onClick={() => sell(w.id)}>売る<small>{sellRate(g, w.id)}</small></button>}{have > 0 && c && c.sum > 0 && <small>仕入れ {Math.round(c.sum / c.n)}</small>}</div></div>; })}</>;
}
/** 鍛冶で街の刻印を押す */
export function Brand({ g, wid }: { g: Game; wid: number }) {
  const w = gearOf(g, wid); const t = TOWN[g.at]!; const ware = WARE[t.ware]!; const have = g.goods[t.ware] ?? 0; const cost = brandPrice(g, wid);
  return <div className="brand"><p><b>{t.seal}</b><small>{ware.name}{BRAND_WARES}つ（いま{have}）とお金{cost}。{w.brand ? `いまの${TOWN[w.brand.at]!.seal}と入れかわります` : '1つの品に1つだけ押せます'}</small></p><div>{brandMods(g).map((m, i) => <button key={m.id} className="btn" onClick={() => { const r = stamp(g, wid, i); if (r !== 'ok') { sfx('cancel'); toast(r === 'gold' ? 'お金が足りません' : `${ware.name}が${BRAND_WARES}つ要ります`); return; } sfx('panel'); tally('brand'); tally(`seal:${g.at}`); done(); toast(`${t.seal}を押した　${modText(m)}`); }}><Mods list={[m]} bare /></button>)}</div></div>;
}

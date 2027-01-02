/** 地図と街。行き先をえらび、依頼を受け、特産品を商う */
import { useEffect, useState } from 'react';
import type { Game, Quest, Tale } from '../saga/types';
import { MOD, modText } from '../saga/gear';
import { brandPrice, echoOf, gearOf, heroOf, mainTale, moveTo, refresh, stamp, townsOpen } from '../saga/game';
import { BRAND_WARES, GUILD_AT, GUILD_TOP, PERKS, SITE_TOP, WARE_TOP, brandMods, buyRate, buyWare, carried, carryTop, guildLv, invest, investCost, lvOf, nextTrust, onSale, rateOf, sellRate, sellWare, siteLv, siteTale, townName, trustOf, wareLv } from '../saga/towns';
import { restage } from '../saga/shop';
import { FAR_GIFT, FAR_SITES, FAR_TOWN, baseSites, cleared, farDone, farHeld, farName, farOpen, farSites, secretsOf, siteOf, wildsOf, type Site } from '../saga/sites';
import { waiting } from '../saga/folk';
import { rumors } from '../saga/trails';
import { prizeText } from '../saga/tavern';
import { SHOP_TOP, TOWN, TRUST_AT, WARE, WARES, wareTier } from '../saga/wares';
import { QUEST_MAX, dropQuest, giftText, haveOf, ready, report, sagaNow, siteOfQuest, taken, takeQuest, takeSaga, SAGAS } from '../saga/quests';
import { RELIC, earn } from '../saga/meta';
import { honors, jot, tally } from '../play/fame';
import { bump, keep, talk, toast, ui, useUI } from '../play/store';
import { sfx } from '../audio/sfx';
import { TOWERS } from '../saga/spire';
import { ELEM } from '../saga/kinds';
import { Pic } from './glyph';
import { Bar, Face } from './bits';
import { Chart } from './Chart';
import { Mods } from './Gear';
import { Stars } from './Hall';
import { Trek } from './Trek';
import { PathList } from './Path';
import { forkAt } from '../saga/paths';
import { callsAt } from '../saga/calls';
import { known, meet } from '../play/unveil';

const done = () => { keep(); bump(); honors(); };
export const Level = ({ n }: { n: number }) => <span className="shop-lv" aria-label={`流通レベル${n}`}>{Array.from({ length: SHOP_TOP }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</span>;
/** 店が上がったときの知らせ */
const risen = (g: Game, at: string, up: number | null) => { if (!up) return ''; meet('invest'); refresh(g); return `\n${townName(at)}の流通レベルが${up}になった${up >= SHOP_TOP ? `。「${TOWN[at]!.prideName}」を贈られた` : ''}`; };

/* ───── 地図 ───── */
/** 最後に見ていた果ての地。旅から帰っても、同じ所から続ける */
let camp = '';
const SHOW = 5;
/** 会話で聞いた所を、地図で開く */
let aim = ''; export const aimAt = (id: string) => { aim = id; };
/** 地図で見たい場所が決まっているか */
export const aimed = () => !!aim;
export function MapTab({ g, busy }: { g: Game; busy: boolean }) {
  const [goal] = useState(() => { const id = aim; const x = siteOf(id); return { at: x ? (x.far ? `far:${x.far}` : x.at) : id, look: x ? id : null }; }); useEffect(() => { aim = ''; }, []);
  const [at, setAt] = useState(() => goal.at || (camp && g.at === FAR_TOWN && Number(camp.slice(4)) <= farOpen(g) ? camp : g.at)); const [look, setLook] = useState<string | null>(goal.look); const [all, setAll] = useState(!!goal.look); const open = townsOpen(g); const far = at.startsWith('far:') ? Number(at.slice(4)) : 0; const main = mainTale(g); const n = cleared(g); const fresh = open.reduce((a, id) => a + waiting(g, id).length, 0);
  const go = (id: string) => { camp = id.startsWith('far:') ? id : ''; setAt(id); }; const pick = (id: string) => { sfx('tap'); go(id); setLook(null); setAll(false); }; const site = (x: Site) => { sfx('tap'); go(x.far ? `far:${x.far}` : x.at); setAll(true); setLook(x.id); };
  const row = (x: Site) => { const top = siteLv(g, x.id); const had = g.sites[x.id]; const on = look === x.id; return <div key={x.id}><button className="row site" aria-expanded={on} onClick={() => { sfx('tap'); setLook(on ? null : x.id); }}><span><b>{x.name}</b><small>{x.what}{had ? `　踏破${Math.round(had.seen * 100)}%　${had.n}回` : '　まだ行っていない'}</small></span><em>{had ? <Stars n={had.stars} /> : null}<small>{(had?.lv ?? 0) >= SITE_TOP ? '最高の段' : `${top}段`}</small></em></button>{on && <>{x.inn && !had?.lv && <p className="prize"><small>はじめてのほうび</small>{prizeText(x)}</p>}<SiteCard id={x.id} top={top} busy={busy} /></>}</div>; };
  return <>
    <Chart g={g} at={at} look={look} onPick={pick} onSite={site}><p className="tally">果たした地 <b>{n}</b>　まだの地 <b>{fresh}</b></p></Chart>
    {far ? <FarLand g={g} k={far} row={row} /> : open.includes(at) ? <Around key={at} g={g} at={at} main={main} row={row} all={all} setAll={setAll} look={look} setLook={setLook} busy={busy} /> : <div className="town-card"><b>名前も知らない街</b></div>}</>;
}
/** 果ての地。6か所をすべて果たすと、隊がずっと少し強くなる */
function FarLand({ g, k, row }: { g: Game; k: number; row: (x: Site) => React.ReactNode }) {
  const done2 = farDone(g, k); const held = Math.min(FAR_GIFT, farHeld(g));
  return <><div className="town-card"><header><b>{farName(g, k)}</b><em>果ての地　{k}つ目</em></header>{held > 0 && <p>隊の最大HPと与える傷　+{held}%</p>}</div><h3>冒険地　<small>{done2}/{FAR_SITES}</small></h3>{farSites(g, k).map(row)}</>;
}
function Around({ g, at, main, row, all, setAll, look, setLook, busy }: { g: Game; at: string; main: Tale | undefined; row: (x: Site) => React.ReactNode; all: boolean; setAll: (x: boolean) => void; look: string | null; setLook: (x: string | null) => void; busy: boolean }) {
  const q = TOWN[at]!; const friends = known(g, 'path') ? callsAt(g, at) : []; const spire = TOWERS.find((x) => x.at === at); const ware = WARE[q.ware]!; const wilds = wildsOf(g, at).reverse(); const secrets = secretsOf(g, at); const told = heroOf(g).tales.slice(0, g.chapter).map((t, i) => ({ t, i })).filter((x) => x.t.place === at);
  return <><div className="town-card"><header><b>{townName(at)}</b>{known(g, 'invest') && <Level n={lvOf(g, at)} />}{g.at === at ? <em>いまいる街</em> : <button className="btn" onClick={() => { if (moveTo(g, at)) { sfx('march'); done(); toast(`${townName(at)}に着いた`); } }}>この街へ移る</button>}</header><p>{q.trait}。名産は{ware.name}。</p>{spire && <p className="spire-line" style={{ '--c': spire.color } as React.CSSProperties}><Pic n="orb" size={18} /><b>{spire.name}</b>{spire.els.map((e) => ELEM[e].name).join('・')}の魔素</p>}{friends.length > 0 && <p className="friend-line">{friends.map((m) => <Face key={m.id} id={m.id} size={28} />)}<span>仲間の物語</span></p>}</div>
    {main?.place === at && <Trek t={main} main busy={busy} />}
    {rumors(g, at).length > 0 && <><h3>気になる話</h3><ul className="rumor">{rumors(g, at).map((x) => <li key={x.id}>「{x.say}」</li>)}</ul></>}
    {secrets.length > 0 && <><h3>酒場で聞いた場所　<small>{secrets.length}か所</small></h3>{secrets.map(row)}</>}
    <h3>冒険地</h3>{baseSites(g, at).map(row)}
    <h3>見つけた場所　<small>{wilds.length}か所</small></h3>{(all ? wilds : wilds.slice(0, SHOW)).map(row)}{!all && wilds.length > SHOW && <button className="btn" onClick={() => { sfx('tap'); setAll(true); }}>ほかの{wilds.length - SHOW}か所も見る</button>}
    {told.length > 0 && <><h3>語り直し</h3>{told.map(({ t, i }) => <Echo key={t.id} g={g} t={t} i={i} on={look === t.id} flip={() => { sfx('tap'); setLook(look === t.id ? null : t.id); }} busy={busy} />)}</>}</>;
}
function Echo({ g, t, i, on, flip, busy }: { g: Game; t: Tale; i: number; on: boolean; flip: () => void; busy: boolean }) { const { meta } = useUI(); return <div><button className="row" aria-expanded={on} onClick={flip}><span><b>第{i + 1}話　{t.title}</b><small>レリック「{RELIC[t.id]?.name}」　目標{(g.medals[t.id] ?? []).length}/3</small></span><em><Stars n={meta.relics[t.id] ?? 0} /></em></button>{on && <Trek t={echoOf(g, i)} busy={busy} />}</div>; }
/** 段をえらんで旅立つ */
function SiteCard({ id, top, busy }: { id: string; top: number; busy: boolean }) {
  const [lv, setLv] = useState(top); const [tales] = useState<Record<number, Tale>>({}); const t = (tales[lv] ??= siteTale(id, lv));
  return <>{top > 1 && <div className="lv-pick" role="group" aria-label="段をえらぶ">{Array.from({ length: top }, (_, i) => i + 1).map((n) => <button key={n} className={lv === n ? 'on' : ''} aria-pressed={lv === n} onClick={() => { sfx('tap'); setLv(n); }}>{n}</button>)}<small>段</small></div>}<Trek t={t} busy={busy} /></>;
}

/* ───── クエスト ───── */
/** 掲示板。ここで引き受けたものは、メインメニューの「クエスト」に入る */
export function Board({ g, busy, open }: { g: Game; busy: boolean; open: () => void }) {
  const posts = g.posts[g.at] ?? []; const saga = sagaNow(g, g.at); const n = g.sagas[g.at] ?? 0; const full = taken(g) >= QUEST_MAX;
  const take = (ok: boolean) => { if (!ok) { sfx('cancel'); toast(`引き受けられるのは${QUEST_MAX}つまでです`); return; } sfx('confirm'); done(); };
  return <>
    <button className="row call" onClick={open}><span><b>受けたクエスト</b><small>{taken(g)}/{QUEST_MAX}{g.quests.some((q) => ready(g, q)) ? '　報告できるものがある' : ''}</small></span><em>見る</em></button>
    {saga && <><h3>{townName(g.at)}の物語　{n + 1}/3</h3><div className="quest saga"><header><b>{saga.title}</b><small>{saga.who}</small></header><p>{saga.text}</p><button className="btn main" disabled={full || busy} onClick={async () => { const x = takeSaga(g, g.at); if (!x) { take(false); return; } sfx('page'); await talk(saga.open, saga.title); take(true); }}><b>話を聞く</b></button></div></>}
    {!saga && n >= 3 && <p className="hint">{townName(g.at)}の物語は、結びまで聞きました。</p>}
    <h3>{townName(g.at)}の掲示板</h3>{!posts.length && <p className="hint">貼り紙はもうありません。</p>}
    {posts.map((q) => <div key={q.id} className="quest"><header><b>{q.title}</b><small>{q.who}</small></header><p>{q.text}</p><Pay q={q} /><button className="btn" disabled={full} onClick={() => take(takeQuest(g, q.id))}>引き受ける</button></div>)}
    {g.subs.length > 0 && <><h3>すぐに旅立つ仕事</h3>{g.subs.map((t) => <Trek key={t.id} t={t} busy={busy} />)}</>}</>;
}
/** 受けたクエスト。メインとサブに分けて、ここだけで見る */
export function QuestLog({ g, busy, out, show }: { g: Game; busy: boolean; out: boolean; show: (id: string) => void }) {
  const [part, setPart] = useState(() => (g.quests.some((q) => ready(g, q)) ? 1   : known(g, 'path') && Object.values(g.members).some((m) => forkAt(m) >= 0) ? 2 : 0)); const side = part === 1; const main = mainTale(g); const h = heroOf(g);
  const turn = async (q: Quest) => { const r = report(g, q.id); if (!r) { sfx('cancel'); return; } sfx('victory'); jot((m) => earn(m, q.fame)); tally('quest'); tally(`qf:${q.form}`); tally(`qt:${q.at}`); refresh(g); const s = q.saga !== undefined ? SAGAS[q.at]![q.saga]! : null; if (s) await talk(s.close, s.title); done(); toast(`「${q.title}」　お金+${q.gold}　名声+${q.fame}${q.gift ? `　${giftText(q)}` : ''}${q.road ? `　${townName(q.road)}への道を教わった` : ''}${r.prize ? '　名のある品を手に入れた' : ''}${risen(g, q.at, r.up)}`); };
  return <><div className="seg">{['メイン', `サブ　${g.quests.length}`, '仲間の物語'].map((x, i) => (i === 0 || (i === 1 ? known(g, 'board') : known(g, 'path'))) && <button key={i} className={part === i ? 'on' : ''} onClick={() => { sfx('tap'); setPart(i); }}>{x}</button>)}</div>{part === 2 && <PathList g={g} busy={busy} out={out} show={show} />}
    {part === 0 && <><h3>{h.title}　<small>{g.chapter}/{h.tales.length}話</small></h3>{main ? out ? <div className="quest saga"><header><b>{main.title}</b><small>{townName(main.place)}</small></header><p>{main.goal.text}</p></div> : <Trek t={main} main busy={busy} /> : <p className="hint strong">物語は結ばれました。</p>}
      {g.chapter > 0 && <><h3>果たした話</h3><ol className="told">{h.tales.slice(0, g.chapter).map((t, i) => <li key={t.id}><small>第{i + 1}話</small><b>{t.title}</b><small>{townName(t.place)}</small></li>)}</ol></>}</>}
    {side && <>{!g.quests.length && <p className="hint">まだありません。</p>}
    {[...g.quests].sort((a, b) => Number(ready(g, b)) - Number(ready(g, a))).map((q) => { const have = haveOf(g, q); const ok = ready(g, q); const away = !!q.ware && q.at !== g.at; const site = siteOfQuest(q); return <div key={q.id} className={`quest ${ok ? 'ready' : ''} ${q.saga !== undefined ? 'saga' : ''}`}><header><b>{q.title}</b><small>{townName(q.at)}　{q.who}</small></header><p>{q.text}</p><div className="quest-bar"><Bar v={have} max={q.need} /><em>{have}/{q.need}</em></div><Pay q={q} /><div className="row">{out ? null : ok ? <button className="btn main" disabled={away || busy} onClick={() => void turn(q)}><b>{away ? `${townName(q.at)}で渡す` : q.ware ? '渡す' : '報告する'}</b></button> : site ? <button className="btn" onClick={() => show(site.id)}>{townName(site.at)}を地図で見る</button> : null}{!out && <button className="btn" onClick={() => { sfx('cancel'); dropQuest(g, q.id); done(); }}>やめる</button>}</div></div>; })}
    </>}</>;
}
const Pay = ({ q }: { q: Quest }) => <div className="pay"><span>お金 <b>{q.gold}</b></span>{known(ui.game!, 'invest') && <span>信用 <b>+{q.trust}</b></span>}<span>名声 <b>+{q.fame}</b></span>{q.gift && <span>{giftText(q)}</span>}{q.road && <span><b>{townName(q.road)}</b>への道</span>}</div>;

/* ───── 街の流通と商会、特産品 ───── */
export function TownShop({ g }: { g: Game }) {
  const lv = lvOf(g); const next = nextTrust(g); const have = trustOf(g); const base = TRUST_AT[lv - 1]!; const cost = investCost(g); const t = TOWN[g.at]!; const guild = guildLv(g);
  return <div className="town-card shop"><header><b>{townName(g.at)}の流通</b><em>武具の段 {wareLv(g)}/{WARE_TOP}</em></header><div className="trade"><span>流通レベル <b>{lv}</b></span><Level n={lv} /><span>商会レベル <b>{guild}</b></span>{guild < GUILD_TOP ? <Bar v={g.guild - GUILD_AT[guild - 1]!} max={GUILD_AT[guild]! - GUILD_AT[guild - 1]!} /> : <small>最高</small>}</div>{next !== null ? <><Bar v={have - base} max={next - base} /><p>信用{have}/{next}。次の流通レベルで：{PERKS[lv + 1 <= SHOP_TOP ? lv + 1 : SHOP_TOP]}</p><button className="btn" onClick={() => { const r = invest(g); if (!r.ok) { sfx('cancel'); toast('お金が足りません'); return; } sfx('capture'); tally('invest'); restage(g); toast(`${townName(g.at)}に出資した。信用+12${risen(g, g.at, r.up)}`); done(); }}>出資する<small>{cost}</small></button></> : <p>「{t.prideName}」　{modText(t.pride)}</p>}</div>;
}
const tag = (r: number) => (r < 0.75 ? ['とても安い', 'low'] : r < 0.95 ? ['安い', 'low'] : r < 1.15 ? ['ふつう', ''] : r < 1.4 ? ['高い', 'high'] : ['とても高い', 'high']) as [string, string];
export function Market({ g }: { g: Game }) {
  const sale = onSale(g); const mine = WARES.filter((w) => g.goods[w.id]); const list = [...sale.map((id) => WARE[id]!), ...mine.filter((w) => !sale.includes(w.id))]; const n = carried(g); const top = carryTop(g); const best = (id: string) => townsOpen(g).filter((a) => a !== g.at).map((a) => ({ a, r: rateOf(g, id, a) })).sort((x, y) => y.r - x.r)[0];
  const buy = (id: string) => { const r = buyWare(g, id); if (r !== 'ok') { sfx('cancel'); toast(r === 'full' ? `荷車がいっぱいです（${top}まで）` : 'お金が足りません'); return; } sfx('capture'); tally('trade'); restage(g); refresh(g); done(); }; const sell = (id: string) => { const r = sellWare(g, id); if (!r) return; sfx('confirm'); tally('trade'); tally(`sold:${id}`); tally('gain', Math.max(0, r.gain)); restage(g); refresh(g); toast(`${WARE[id]!.name}を${r.got}で売った${r.gain > 0 ? `　もうけ+${r.gain}` : ''}${risen(g, g.at, r.up)}`); done(); };
  return <><h3>特産品　<small>荷車 {n}/{top}</small></h3>
    {list.map((w) => { const have = g.goods[w.id] ?? 0; const k = wareTier(have); const [word, cls] = tag(rateOf(g, w.id)); const b = best(w.id); const c = g.costs[w.id]; return <div key={w.id} className="ware"><div><b>{w.name}{have > 0 && <i>{have}</i>}</b><small>{townName(w.town)}の名産　ここでは<em className={cls}>{word}</em>{b && townsOpen(g).length > 1 ? `　高い街：${townName(b.a)}` : ''}</small><small className="ware-mod">{w.tiers.map((v, i) => <span key={i} className={k === i + 1 ? 'on' : ''}>{[1, 3, 6][i]}つ {MOD[w.mod]!.text(v)}</span>)}</small></div><div className="ware-act">{sale.includes(w.id) && <button className="btn" onClick={() => buy(w.id)}>買う<small>{buyRate(g, w.id)}</small></button>}{have > 0 && <button className="btn" onClick={() => sell(w.id)}>売る<small>{sellRate(g, w.id)}</small></button>}{have > 0 && c && c.sum > 0 && <small>仕入れ {Math.round(c.sum / c.n)}</small>}</div></div>; })}</>;
}
/** 鍛冶で街の刻印を押す */
export function Brand({ g, wid }: { g: Game; wid: number }) {
  const w = gearOf(g, wid); const t = TOWN[g.at]!; const ware = WARE[t.ware]!; const have = g.goods[t.ware] ?? 0; const cost = brandPrice(g, wid);
  return <div className="brand"><p><b>{t.seal}</b><small>{ware.name}{BRAND_WARES}つ（いま{have}）とお金{cost}。{w.brand ? `いまの${TOWN[w.brand.at]!.seal}と入れかわる` : ''}</small></p><div>{brandMods(g).map((m, i) => <button key={m.id} className="btn" onClick={() => { const r = stamp(g, wid, i); if (r !== 'ok') { sfx('cancel'); toast(r === 'gold' ? 'お金が足りません' : `${ware.name}が${BRAND_WARES}つ要ります`); return; } sfx('panel'); tally('brand'); tally(`seal:${g.at}`); done(); toast(`${t.seal}を押した　${modText(m)}`); }}><Mods list={[m]} bare /></button>)}</div></div>;
}

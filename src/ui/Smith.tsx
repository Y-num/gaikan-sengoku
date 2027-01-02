/** 鍛冶。直す、素材を選んで鍛える、打ち直す、とかす。拾い物は、直すか、とかすか、売るだけ */
import { useEffect, useRef, useState } from 'react';
import type { Game, Mod, Weapon } from '../saga/types';
import { PERSON } from '../saga/people';
import { forge, forgeCost, forgeLack, forgeNeed, forgeTop, forged, reforge, repair, repairCost, retuneCost, retuneLack, sell, worthOf } from '../saga/game';
import { spare, spareWear, weaponName } from '../saga/grow';
import { dull, fullPower, isWear, modsOf, needOf, ripe, roadOfGear, stepFor, weightOf } from '../saga/gear';
import { PARTS, PART, ROADS, ROAD_AT, haulText, partHave } from '../saga/parts';
import { melt, melted, moteText, readOrder, runesOf, scraps } from '../saga/rune';
import { RECIPE, nameOfRecipe } from '../saga/weave';
import { TOWN } from '../saga/wares';
import { bump, keep, toast } from '../play/store';
import { honors, tally } from '../play/fame';
import { sfx } from '../audio/sfx';
import { Bar, Icon } from './bits';
import { GearMark, GearText, Mods } from './Gear';
import { Runes } from './Rune';
import { Brand } from './World';
import { FORMS, bodyOf, coresOf, formName, order, orderCost, readBespoke, type Form } from '../saga/bespoke';
import { known, meet, type Veil } from '../play/unveil';

const ownerOf = (g: Game, wid: number) => Object.values(g.members).find((m) => m.arms.includes(wid) || m.wear.includes(wid))?.id;
const deal = (ok: boolean, text: string, snd: 'capture' | 'panel' = 'capture') => { if (ok) { sfx(snd); keep(); bump(); honors(); toast(text); } else { sfx('cancel'); toast('お金が足りません'); } };
const OFF_NEEDS: Partial<Record<string, Veil>> = { carve: 'brand' };
const OFF = { forge: '鍛えるのが3割引き', retune: '打ち直しが3割引き', carve: '刻印が3割引き', repair: '直すのが3割引き' } as const;
/** 頼みの言葉から、先に出会う仕組み */
const MEETS: Partial<Record<string, Veil>> = { forge: 'forge', retune: 'forge', brand: 'brand', imbue: 'rune', boost: 'rune', peel: 'rune', move: 'rune', melt: 'melt' };
const ASKED = { imbue: '魔法の品にする', boost: '強める', peel: 'はがす', move: '移す', melt: 'とかす', forge: '鍛える', retune: '打ち直す', brand: '刻印を押す', repair: '直す', sell: '売る' } as const;
/** 鍛える前と後で、変わる効果だけ */
const gainOf = (a: Weapon, b: Weapon): Mod[] => { const was = new Map(modsOf(a).map((x) => [x.id, x.n])); return modsOf(b).filter((x) => was.get(x.id) !== x.n); };
const Num = ({ name, a, b, bad }: { name: string; a: number; b: number; bad?: boolean }) => <span>{name} {a === b ? <b>{a}</b> : <>{a}<i>→</i><b className={(b > a) !== !!bad ? 'up' : 'down'}>{b}</b></>}</span>;

/** 素材を選んで、1段鍛える */
function Anvil({ g, w, want }: { g: Game; w: Weapon; /** 頼まれた素材 */ want?: string }) {
  const need = forgeNeed(w); const usable = PARTS.filter((x) => stepFor(w, x)); const mine = usable.filter((x) => partHave(g, x.id) > 0); const [all, setAll] = useState(false); const [sel, setSel] = useState<string | null>(want ?? null);
  const list = [...(all ? usable : usable.filter((x) => mine.includes(x) || x.id === sel))].sort((a, b) => Number(partHave(g, b.id) >= need) - Number(partHave(g, a.id) >= need) || a.tier - b.tier); const at = roadOfGear(w); const stop = forgeLack(g, w); const lack = sel ? forgeLack(g, w, sel) : stop;
  return <div className="anvil"><h4>素材で鍛える　<small>{w.plus}/{forgeTop(g)}段{at ? `　${ROADS[at.road].word}系 ${at.n}` : ''}</small></h4>
    {list.map((x) => { const to = forged(w, x.id); const r = roadOfGear(to)!; const on = sel === x.id; const have = partHave(g, x.id); const opens = r.lv > (at?.road === r.road ? at.lv : 0); return <button key={x.id} className={`stuff ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => { sfx('tap'); setSel(on ? null : x.id); }}>
      <span className="stuff-top"><b>{x.name}</b><small>{ROADS[x.road].word}系</small><em className={have < need ? 'no' : ''}>{have}/{need}</em></span>
      <span className="stuff-num">{!isWear(w) && <><Num name="威力" a={fullPower(w)} b={fullPower(to)} /><Num name="強度" a={w.top} b={to.top} /></>}{(weightOf(w) !== 0 || weightOf(to) !== 0) && <Num name="重さ" a={weightOf(w)} b={weightOf(to)} bad />}</span><Mods list={gainOf(w, to)} />{opens && <span className="stuff-road">「{ROADS[r.road].name}」がひらく</span>}</button>; })}
    {!list.length && <p className="hint">使える素材を持っていません。</p>}
    {!all && mine.length < usable.length && <button className="btn" onClick={() => { sfx('tap'); setAll(true); }}>ほかの素材も見る</button>}
    <button className="btn main" disabled={!sel || !!lack} onClick={() => { const x = sel!; const ok = forge(g, w.id, x); const r = roadOfGear(w); if (ok) tally('smithed'); deal(ok, `${weaponName(w)}になった${ok && r && (ROAD_AT as readonly number[]).includes(r.n) && PART[x]!.road === r.road ? `。「${ROADS[r.road].name}」がひらいた` : ''}`, 'panel'); if (ok) setSel(null); }}>{sel ? `${PART[sel]!.name}で鍛える` : '鍛える'}<small>{lack ?? (sel ? `お金 ${forgeCost(g, w.id)}` : '素材を選ぶ')}</small></button></div>;
}

/** 形と芯をえらんで、1から打たせる */
function Bespoke({ g, want }: { g: Game; want: Form | null }) {
  const [form, setForm] = useState<Form>(want ?? 'sword'); const [core, setCore] = useState<string | null>(null); const [got, setGot] = useState<Weapon | null>(null); const cost = orderCost(g, form); const poor = g.gold < cost;
  return <div className="bespoke"><div className="forms">{FORMS.map((f) => <button key={f} className={f === form ? 'on' : ''} aria-pressed={f === form} onClick={() => { sfx('tap'); setForm(f); setCore(null); setGot(null); }}>{formName(f)}</button>)}</div>
    {got ? <div className="smith open"><div className="smith-top"><GearMark w={got} /><GearText w={got} /></div></div> : <h4>{bodyOf(g, form).name}</h4>}
    <div className="cores">{coresOf(g, form).map((m) => <button key={m.id} className={`stuff ${core === m.id ? 'on' : ''}`} aria-pressed={core === m.id} onClick={() => { sfx('tap'); setCore(core === m.id ? null : m.id); }}><Mods list={[m]} /></button>)}</div>
    <button className="btn main" disabled={!core || poor} onClick={() => { const w = order(g, form, core!); if (w) { setGot(w); setCore(null); } deal(!!w, w ? `${weaponName(w)}が打ちあがった` : '', 'panel'); }}>打たせる<small className={poor ? 'no' : ''}>お金 {cost}</small></button></div>;
}

export function Smithy({ g, busy }: { g: Game; busy: boolean }) {
  const [said, setSaid] = useState(''); const [reply, setReply] = useState<{ q: string; text: string; n: number } | null>(null); const [want, setWant] = useState<string | null>(null); const [part, setPart] = useState<string | undefined>(); const [sure, setSure] = useState<number | null>(null); const card = useRef<HTMLDivElement>(null); useEffect(() => { if (reply) card.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [reply]);
  const ask = () => { const q = said.trim(); if (!q || busy) return; setSaid(''); const b = readBespoke(q); if (b) { sfx('scheme'); meet('order'); setForm(b === 'any' ? null : b); setSide('order'); setReply({ q, n: (reply?.n ?? 0) + 1, text: b === 'any' ? '「注文だな。形と、芯を決めてくれ」' : `「${formName(b)}だな。芯を決めてくれ」` }); return; } const x = readOrder(g, q, (id) => PERSON[id]!.name); const n = (reply?.n ?? 0) + 1; if (!x) { sfx('page'); setReply({ q, text: '「すまん、どの品をどうするのか、もう一度たのむ」', n }); return; } sfx('scheme'); const first = MEETS[x.job]; if (first) meet(first); const name = weaponName(x.w); setSide(isWear(x.w) ? 'wear' : 'arms'); setOpen(x.w.id); setWant(x.k); setPart(x.part && stepFor(x.w, PART[x.part]!) ? x.part : undefined);
    const barred = !x.w.shop && ['forge', 'retune', 'brand', 'imbue', 'boost'].includes(x.job); setReply({ q, n, text: barred ? `「${name}は拾い物だな。こいつは、もう打てん。とかせば、いい素材になる」` : x.unknown ? `「${name}だな。だが、その魔法は魔導書にないぞ」` : x.k && runesOf(x.w).some((r) => r.k === x.k) ? `「${name}には、もう「${nameOfRecipe(RECIPE[x.k]!)}」が宿っている」` : x.k ? `「${name}に「${nameOfRecipe(RECIPE[x.k]!)}」だな」` : x.part ? `「${name}に、${PART[x.part]!.name}だな」` : `「${name}を${ASKED[x.job]}んだな」`.replace('を刻印を押すんだな', 'に刻印を押すんだな') }); };
  const [open, setOpen] = useState<number | null>(null); const [side, setSide] = useState<'arms' | 'wear' | 'order'>('arms'); const [form, setForm] = useState<Form | null>(null); const list = [...(side === 'arms' ? g.weapons : side === 'wear' ? g.wears : [])].sort((a, b) => Number(!ownerOf(g, a.id)) - Number(!ownerOf(g, b.id)) || Number(!!b.shop) - Number(!!a.shop) || b.plus - a.plus || b.rar - a.rar);
  const junk = [...spare(g), ...spareWear(g)].filter((w) => !w.shop && w.rar <= 1 && !w.runes); const hurt = g.weapons.filter((w) => ownerOf(g, w.id) && repairCost(g, w.id) > 0); const bill = hurt.reduce((n, w) => n + repairCost(g, w.id), 0);
  return <>{[...(known(g, OFF_NEEDS[TOWN[g.at]!.smith] ?? 'forge') || TOWN[g.at]!.smith === 'repair' ? [OFF[TOWN[g.at]!.smith]] : []), ...(known(g, 'brand') ? [`刻印「${TOWN[g.at]!.seal}」`] : [])].map((x, i, a) => i === 0 && <p key={x} className="hint strong">{a.join('　')}</p>)}
    <form className="free" onSubmit={(e) => { e.preventDefault(); ask(); }}><input value={said} onChange={(e) => setSaid(e.target.value)} placeholder="鍛冶屋への頼みを自由に書く" maxLength={60} aria-label="鍛冶屋への頼み" enterKeyHint="send" /><button type="submit" disabled={!said.trim() || busy} aria-label="伝える"><Icon n="send" /></button></form>{reply && <div className="chat inn-word" key={reply.n}><div className="reply" aria-live="polite"><p className="you">{reply.q}</p><p>{reply.text}</p></div></div>}
    <div className="seg"><button className={side === 'arms' ? 'on' : ''} onClick={() => { sfx('tap'); setSide('arms'); }}>武器<small>{g.weapons.length}</small></button><button className={side === 'wear' ? 'on' : ''} onClick={() => { sfx('tap'); setSide('wear'); }}>防具と飾り<small>{g.wears.length}</small></button>{known(g, 'order') && <button className={side === 'order' ? 'on' : ''} onClick={() => { sfx('tap'); setForm(null); setSide('order'); }}>注文</button>}</div>{side === 'order' && <Bespoke key={`${form ?? ''}${reply?.n ?? 0}`} g={g} want={form} />}
    {side !== 'order' && hurt.length > 1 && <button className="row" onClick={() => { if (g.gold < bill) { deal(false, ''); return; } hurt.forEach((w) => repair(g, w.id)); deal(true, `武器${hurt.length}つを直した`); }}><span><b>使っている武器をまとめて直す</b><small>{hurt.length}つ</small></span><em className={g.gold < bill ? 'no' : ''}>{bill}</em></button>}
    {side !== 'order' && known(g, 'melt') && junk.length > 1 && <button className="row" onClick={() => { const got: Record<string, number> = {}; for (const w of junk) { const h = scraps(w); if (!melt(g, w)) continue; tally('melt'); for (const [id, n] of Object.entries(h)) got[id] = (got[id] ?? 0) + n; } deal(true, `${junk.length}つをとかした　${haulText(got)}`); }}><span><b>予備の拾い物をまとめてとかす</b><small>だれも使っていない、並と良品　{junk.length}つ</small></span><em>とかす</em></button>}
    {side !== 'order' && !list.length && <p className="hint">まだ持っていません。</p>}
    {list.map((w) => { const o = ownerOf(g, w.id); const fix = isWear(w) ? 0 : repairCost(g, w.id); const on = open === w.id; const use = Math.min(needOf(w), w.used ?? 0); const undo = retuneLack(g, w); return <div key={w.id} ref={on ? card : undefined} className={`smith ${on ? 'open' : ''}`}><button className="smith-top" aria-expanded={on} onClick={() => { sfx('tap'); setWant(null); setPart(undefined); setReply(null); setSure(null); setOpen(on ? null : w.id); }}><GearMark w={w} /><GearText w={w} bare extra={`　${o ? PERSON[o]!.name : '予備'}`} />
      <span className="gauges">{!isWear(w) && <span className={dull(w) ? 'dry' : ''}><small>強度</small><Bar v={w.dur} max={w.top} cls={w.dur < w.top * 0.3 ? 'low' : ''} /><small>{dull(w) ? '刃が立たない' : `${w.dur}/${w.top}`}</small></span>}{w.shop && known(g, 'forge') && <span className={ripe(w) ? 'ripe' : ''}><small>使い込み</small><Bar v={ripe(w) ? 1 : use} max={ripe(w) ? 1 : needOf(w)} cls="used" /><small>{w.plus >= forgeTop(g) ? '炉の限界' : ripe(w) ? '鍛えられる' : `${use}/${needOf(w)}`}</small></span>}</span></button>
      {(on || fix > 0) && <div className="row3">{!isWear(w) && <button className="btn" disabled={!fix} onClick={() => deal(repair(g, w.id), `${weaponName(w)}を直した`)}>{fix ? <>直す<small>{fix}</small></> : '傷なし'}</button>}{on && w.shop && !!w.steps?.length && <button className="btn" disabled={!!undo && undo !== 'お金が足りない'} onClick={() => deal(reforge(g, w.id), `${weaponName(w)}にもどした。別の素材で鍛えられます`)}>打ち直す<small>{undo && undo !== 'お金が足りない' ? undo : `1段ほどく　${retuneCost(g, w.id)}`}</small></button>}{on && !o && <button className="btn" onClick={() => { const n = worthOf(g, w.id); sell(g, w.id); deal(true, `${n}で売れた`); }}>売る<small>+{worthOf(g, w.id)}</small></button>}</div>}
      {on && !o && known(g, 'melt') && <button className="btn melt" onClick={() => { if ((w.rar >= 2 || w.plus > 0 || w.runes) && sure !== w.id) { sfx('tap'); setSure(w.id); return; } setSure(null); const t = [haulText(scraps(w)), moteText(melted(g, w))].filter(Boolean).join('、'); const n = weaponName(w); if (!melt(g, w)) return; tally('melt'); deal(true, `${n}をとかした　${t}`); }}>{sure === w.id ? '本当にとかす' : 'とかす'}<small>{haulText(scraps(w))}　{moteText(melted(g, w))}</small></button>}
      {on && w.shop && known(g, 'forge') && <Anvil key={`${w.id}${part ?? ''}${reply?.n ?? 0}`} g={g} w={w} want={part} />}{on && (w.shop ? known(g, 'rune') : runesOf(w).length > 0) && <Runes key={`r${w.id}${want ?? ''}${reply?.n ?? 0}`} g={g} w={w} busy={busy} want={want} />}{on && w.shop && known(g, 'brand') && <Brand g={g} wid={w.id} />}</div>; })}</>;
}

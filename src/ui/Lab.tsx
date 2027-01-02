/** 魔術師塔。世界に3つ。所属すると、その塔の魔素で魔法の研究と錬金術ができる。属性・形・混ぜる力を選んで魔法をつくり、盤の魔法を究める */
import { useEffect, useState, type ReactNode } from 'react';
import type { Elem, Game, Member } from '../saga/types';
import { ARTS } from '../saga/arts';
import { ELEM, KINDS } from '../saga/kinds';
import { FINE_UP, SCHOOL_MAX, fineNow, SPELL_MAX, buyMote, canUse, costOf, forget, lack, madeLv, motePrice, rise, mate, schoolCheck, schoolCost, schoolLv, schoolText, study, studyCheck, teach, type Cost, type Study } from '../saga/lab';
import { FORM, FORMS, LEVELS, MIXES, RECIPE, RECIPES, artId, keyOf, nameOfRecipe, readIdea, type Recipe } from '../saga/weave';
import { SCHOOLS } from '../saga/spells';
import { skillOf } from '../saga/grow';
import { PERSON, nameOf } from '../saga/people';
import { refresh } from '../saga/game';
import { roll } from '../play/field';
import { honors, tally } from '../play/fame';
import { act, bump, keep, set, toast } from '../play/store';
import { sfx } from '../audio/sfx';
import { Bar, Face, Icon, Mark, Sheet } from './bits';
import { MAGES, TOWER, towerOf } from '../saga/spire';
import { BOND, bondOf } from '../saga/mages';
import { knows } from '../saga/sites';
import { townName } from '../saga/towns';
import { DUES, SEAT, SEAT_AT, seatText, barred, enter, enterLack, fellows, handles, knowsTower, passOf, seatHere, seatOf, schoolSeat, seatNeed, spellSeat, towerAt } from '../saga/tower';
import { FINE_MAX } from '../saga/rite';
import { Glow } from './Rite';
import { FUSE_AT, brewsAt, readBrew } from '../saga/alchemy';
import { Alchemy, type Pot } from './Alchemy';
import { known, meet } from '../play/unveil';

/** 研究の画面から戻ったときに、もとの机へ座り直す */
export const desk: { back: boolean; part: number; r: Recipe | null } = { back: false, part: 0, r: null };
const PARTS = ['魔法', '錬金術', '盤の魔法', '魔導書', '門下'] as const;
const Pips = ({ n, of }: { n: number; of: number }) => <i className="close-by pips" aria-label={`${n}/${of}段`}>{Array.from({ length: of }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</i>;
const Price = ({ g, c, el, n }: { g: Game; c: Cost; el: Elem; n: number }) => <ul className="lab-cost"><li className={n < c.need ? 'no' : ''}><Mark k={el} size={18} />{KINDS[el].name} {c.need}</li>{SCHOOLS.filter((e) => c.motes[e]).map((e) => <li key={e} className={g.lab.motes[e] < c.motes[e]! ? 'no' : ''}><i className="mote" style={{ background: ELEM[e].color }} />{ELEM[e].name}の魔素 {c.motes[e]}</li>)}<li className={g.gold < c.gold ? 'no' : ''}>お金 {c.gold}</li></ul>;
/** next があれば、段を上げたときの威力も並べる */
const Spell = ({ k, lv, next, fine = 0 }: { k: string; lv: number; next?: boolean; fine?: number }) => { const a = ARTS[artId(k, Math.max(1, lv))]!; const b = next && lv ? ARTS[artId(k, lv + 1)] : undefined; const pow = (n: number) => Math.round(n * 100 * (1 + fine * FINE_UP)); return <><p>{a.desc}</p><small>{a.aid && a.aid !== 'heal' && a.also !== 'heal' ? '' : `威力 ${pow(a.power)}${b ? `→${pow(b.power)}` : ''}${a.hits > 1 ? `×${a.hits}回` : ''}　`}{a.lp > 1 ? `LPを削る力 ${a.lp}　` : ''}使うHP {a.cost}</small></>; };

/** 塔。所属する仲間がいれば、研究室が開く */
export function Lab({ g, busy }: { g: Game; busy: boolean }) { return fellows(g).length ? <Rooms g={g} busy={busy} /> : <Entry g={g} busy={busy} alone />; }
const Front = ({ g, children }: { g: Game; children?: ReactNode }) => { const t = towerAt(g)!; return <div className="town-card inn-card spire-card" style={{ '--c': t.color } as React.CSSProperties}><header><Mark k={t.els[0]!} size={40} /><span><b>{t.name}</b><small>{t.els.map((e) => ELEM[e].name).join('・')}の魔素をあつかう</small></span>{seatHere(g) > 0 && <em>{SEAT[seatHere(g)]}</em>}</header>{children}</div>; };
/** 入門。術士の紹介と寄付金がいる。導師の仲間がいれば、その場で入れる */
function Entry({ g, busy, alone = false }: { g: Game; busy: boolean; alone?: boolean }) {
  const t = towerAt(g)!; const [said, setSaid] = useState(''); const [sure, setSure] = useState(false); const all = Object.values(g.members); const rest = all.filter((m) => !m.tower); const fit = (m: Member) => Math.max(...t.els.map((e) => skillOf(m, e))); const [pickWho, setWho] = useState(() => [...rest].sort((a, b) => fit(b) - fit(a))[0]?.id ?? ''); const who = rest.some((m) => m.id === pickWho) ? pickWho : rest[0]?.id; const pass = passOf(g); const held = g.letters[t.id] ?? 0; const no = who ? enterLack(g, who) : null; const near = Object.values(MAGES).filter((x) => t.els.includes(x.el) && knows(g, x.at));
  const join = () => { setSure(false); if (!who) return; const x = enter(g, who); if (!x.ok) { sfx('cancel'); toast(x.text); return; } setSaid(x.text); tally('enroll'); toast(`${nameOf(who)}が${t.name}の見習いになった`); sfx('victory'); keep(); bump(); honors(); };
  return <>{alone && <Front g={g}><p>{t.master}「{t.hi}」</p></Front>}
    {!alone && <><h3>{t.name}の仲間</h3>{fellows(g).map((m) => { const need = seatNeed(m); const r = seatOf(m); return <div key={m.id} className="mate"><Face id={m.id} size={40} /><span><b>{PERSON[m.id]!.name}<em>{SEAT[r]}</em></b>{need !== null && <Bar v={m.tower!.pts - SEAT_AT[r]!} max={need - SEAT_AT[r]!} />}<small>{need === null ? 'いちばん上の位' : `${SEAT[r + 1]}まで　功績 ${m.tower!.pts}/${need}`}</small></span></div>; })}</>}
    {said && <p className="fruit" aria-live="polite">{said}</p>}
    {who && <><h3>入門する仲間</h3><div className="entrants">{rest.map((m) => <button key={m.id} className={m.id === who ? 'on' : ''} aria-pressed={m.id === who} onClick={() => { sfx('tap'); setSaid(''); setWho(m.id); }}><Face id={m.id} size={44} /><small>{PERSON[m.id]!.name}</small></button>)}</div>
      <ul className="lab-cost"><li className={pass ? '' : 'no'}>{pass?.who ? `${SEAT[seatOf(g.members[pass.who]!)]}${nameOf(pass.who)}の紹介` : `術士の紹介状 ${held}/1`}</li><li className={pass?.by !== 'master' && g.gold < DUES ? 'no' : ''}>{pass?.by === 'master' ? '寄付金なし' : `寄付金 ${DUES}`}</li></ul>
      <button className="btn main wide" disabled={busy || !!no} onClick={() => { sfx('tap'); setSure(true); }}><b>{nameOf(who)}が入門する</b>{no && <small>{no}</small>}</button>
      {!pass && <><h3>{t.name}の術士がいる街</h3><ul className="holds">{near.map((x) => <li key={x.at}><Mark k={x.el} size={24} /><span><b>{townName(x.at)}</b><small>{x.role}の{x.name}</small></span><em>{bondOf(g, x.at)}/{BOND}</em></li>)}</ul>{!near.length && <p className="hint">まだ知りません。</p>}</>}</>}
    {all.some((m) => m.tower && m.tower.id !== t.id) && <><h3>ほかの塔の仲間</h3><ul className="holds">{all.filter((m) => m.tower && m.tower.id !== t.id).map((m) => <li key={m.id}><Face id={m.id} size={32} /><span><b>{nameOf(m.id)}</b><small>{TOWER[m.tower!.id].name}　{SEAT[seatOf(m)]}</small></span></li>)}</ul></>}
    <h3>位</h3><ol className="seats">{SEAT.slice(0, seatHere(g) + 2).map((n, i) => { const pots = !known(g, 'brew') ? [] : [...brewsAt(t.id).filter((x) => x.seat === i).map((x) => x.name), ...(t.id === FUSE_AT && i === 2 ? ['品の錬成'] : [])]; return i > 0 && <li key={n}><b>{n}</b><small>{seatText(i, known(g, 'school'))}{pots.length > 0 && `　錬金：${pots.join('、')}`}</small></li>; })}</ol>{alone && Object.keys(g.lab.made).length > 0 && <Tome g={g} />}
    {sure && who && <Sheet title={`${nameOf(who)}を${t.name}に入門させますか`} onClose={() => setSure(false)}><p>1人が所属できる塔は1つだけです。あとから、ほかの塔には移れません。</p><div className="row"><button className="btn" onClick={() => setSure(false)}>やめておく</button><button className="btn main" onClick={join}>入門する</button></div></Sheet>}</>;
}
function Rooms({ g, busy }: { g: Game; busy: boolean }) {
  const lab = towerAt(g)!; const mine = lab.els; const [pot, setPot] = useState<Pot>(brewsAt(lab.id)[0]!.id);
  const [part, setPart] = useState(desk.part); const [r, setR] = useState<Recipe>(() => (desk.r && handles(g, desk.r.el) ? desk.r : null) ?? ({ el: [...mine].sort((a, b) => skillOf(mate(g, b, 1), b) - skillOf(mate(g, a, 1), a))[0]!, form: 'bolt', mix: 'none' })); const [s, setS] = useState(''); const [word, setWord] = useState<{ q: string; text: string; bad?: boolean; /** 結果を出す場所 */ at?: string } | null>(null); const fruit = (at: string) => word?.at === at && <p key={word.text + g.lab.motes[r.el]} className={`fruit ${word.bad ? 'bad' : ''}`} aria-live="polite">{word.text}</p>; const pickR = (x: Partial<Recipe>) => { sfx('tap'); setWord(null); setR((q) => ({ ...q, ...x })); };
  const show = (at: string, q: string, x: Study) => { if (x.up) { refresh(g); toast(x.up); } if (x.boom) tally('boom'); sfx(x.ok ? 'victory' : x.boom ? 'crit' : 'slip'); setWord({ q, text: x.text, bad: !x.ok, at }); keep(); bump(); honors(); };
  useEffect(() => { desk.part = part; desk.r = r; }, [part, r]); const parts = PARTS.map((x, i) => [x, i] as const).filter(([x]) => (x === '錬金術' ? known(g, 'brew') : x === '盤の魔法' ? known(g, 'school') : x === '魔導書' ? Object.keys(g.lab.made).length > 0 : true)); useEffect(() => { if (!parts.some(([, i]) => i === part)) setPart(0); }); const open = (el: Elem, x: Recipe | null) => { sfx('gong'); desk.back = true; set({ rite: { el, r: x } }); };
  const make = () => act(async () => { if (barred(g, spellSeat(madeLv(g, keyOf(r))), r.el, r.mix) || lack(g, r.el, costOf(g, r), mate(g, r.el, spellSeat(madeLv(g, keyOf(r)))))) return; setWord(null); const c = studyCheck(g, r); const x = study(g, r, await roll(c)); if (x.ok) tally('study'); show('bench', c.title, x); });
  const deepen = (el: Elem) => act(async () => { if (schoolLv(g, el) >= SCHOOL_MAX || barred(g, schoolSeat(schoolLv(g, el)), el) || lack(g, el, schoolCost(g, el), mate(g, el, schoolSeat(schoolLv(g, el))))) return; setWord(null); const c = schoolCheck(g, el); const x = rise(g, el, await roll(c)); if (x.ok) tally('study'); show(el, c.title, x); });
  const write = () => { const q = s.trim(); if (!q || busy) return; setS(''); const y = readBrew(q); const far = y?.t === 'brew' ? y.b.at : y?.t === 'fuse' ? FUSE_AT : lab.id; if (y && far !== lab.id) { sfx('page'); setWord({ q, text: `${lab.master}「それは${TOWER[far].name}の仕事だ。うちの釜では、できないよ」` }); return; } if (y?.t === 'gem' && !known(g, 'gem')) { sfx('page'); setWord({ q, text: `${lab.master}の顔から、笑みが消えた。「その言葉を、どこで聞いた。……この塔では、二度と口にしないことだ」` }); return; } if (y) { meet('brew'); sfx('scheme'); setPart(1); setPot(y.t === 'brew' ? y.b.id : y.t); setWord({ q, text: `${lab.master}「${y.t === 'brew' ? y.b.name : y.t === 'fuse' ? '品の錬成' : y.t === 'gem' ? '結晶の術' : '魔素の変成'}なら、釜はそっちだ」` }); return; } const x = readIdea(q); setPart(0); if (!x) { sfx('page'); setWord({ q, text: `${lab.master}は首をかしげた。「${mine.map((e) => ELEM[e].name).join('か')}の魔法か、錬金術。その話なら聞こう」` }); return; } sfx('scheme'); const el = x.el ?? (x.mix && x.mix !== 'none' && !x.form ? x.mix : r.el); if (!handles(g, el)) { setWord({ q, text: `${lab.master}「${ELEM[el].name}の魔素は、${towerOf(el).name}であつかう。うちは${mine.map((e) => ELEM[e].name).join('と')}だけだ」` }); return; } const form = x.form ?? 'bolt'; const next: Recipe = { el, form, mix: x.mix ?? 'none' }; setR(next); setWord({ q, text: `${lab.master}「${nameOfRecipe(next)}、というところかな」` }); };
  const buy = (el: Elem) => { if (buyMote(g, el)) { sfx('capture'); keep(); bump(); } else { sfx('cancel'); toast(g.gold < motePrice(g, el) ? 'お金が足りません' : 'これ以上は持てません'); } };
  return <>
    <Front g={g} />
    <div className="motes">{SCHOOLS.filter((el) => handles(g, el) || g.lab.motes[el] > 0).map((el) => <button key={el} disabled={!handles(g, el)} onClick={() => buy(el)} style={{ '--c': ELEM[el].color } as React.CSSProperties} aria-label={`${ELEM[el].name}の魔素を買う`}><small>{ELEM[el].name}の魔素</small><b>{g.lab.motes[el]}</b><em>{handles(g, el) ? `＋1　${motePrice(g, el)}` : knowsTower(g, towerOf(el).id) ? towerOf(el).name : ''}</em></button>)}</div>
    <form className="free" onSubmit={(e) => { e.preventDefault(); write(); }}><input value={s} onChange={(e) => setS(e.target.value)} placeholder="つくりたい魔法や物を自由に書く" maxLength={60} aria-label="つくりたい魔法や物" enterKeyHint="send" /><button type="submit" disabled={!s.trim() || busy} aria-label="伝える"><Icon n="send" /></button></form>
    {word && !word.at && <div className="chat inn-word" key={word.q + word.text}><div className="reply" aria-live="polite"><p className="you">{word.q}</p><p>{word.text}</p></div></div>}
    <div className="seg lab-seg">{parts.map(([x, i]) => <button key={x} className={part === i ? 'on' : ''} onClick={() => { sfx('tap'); setPart(i); }}>{x}</button>)}</div>
    {part === 0 && <Bench g={g} r={r} busy={busy} pick={pickR} open={() => open(r.el, r)} make={() => void make()} res={fruit('bench')} />}
    {part === 1 && <Alchemy g={g} busy={busy} pot={pot} setPot={(x) => { sfx('tap'); setWord(null); setPot(x); }} />}
    {part === 4 && <Entry g={g} busy={busy} />}
    {part === 3 && <Tome g={g} open={(x) => { sfx('tap'); setWord(null); setR(x); setPart(0); }} can={(x) => handles(g, x.el)} />}
    {part === 2 && mine.map((el) => { const lv = schoolLv(g, el); const top = lv >= SCHOOL_MAX; const c = schoolCost(g, el); const no = top ? null : barred(g, schoolSeat(lv), el) ?? lack(g, el, c, mate(g, el, schoolSeat(lv))); return <div key={el} className="school-card"><header><Mark k={el} size={30} /><b>{ELEM[el].name}</b><Pips n={lv} of={SCHOOL_MAX} /></header><ol>{Array.from({ length: Math.min(SCHOOL_MAX, lv + 1) }, (_, i) => <li key={i} className={i < lv ? 'on' : i === lv ? 'next' : ''}>{schoolText(el, i + 1)}</li>)}</ol>{fruit(el)}{!top && <><Price g={g} c={c} el={el} n={skillOf(mate(g, el, schoolSeat(lv)), el)} /><button className="btn main" disabled={busy || !!no} onClick={() => open(el, null)}><b>研究する</b><small>{no ?? nameOf(mate(g, el, schoolSeat(lv)).id)}</small></button>{!no && <button className="btn" disabled={busy} onClick={() => void deepen(el)}>助手にまかせる<small>成功の目 {schoolCheck(g, el).rate}%</small></button>}</>}</div>; })}</>;
}
/** 作業台。3つを選ぶと、できあがる魔法がその場でわかる */
function Bench({ g, r, busy, pick, open, make, res }: { g: Game; r: Recipe; busy: boolean; pick: (x: Partial<Recipe>) => void; open: () => void; make: () => void; res: ReactNode }) {
  const key = keyOf(r); const lv = madeLv(g, key); const top = lv >= LEVELS; const fine = fineNow(g, key); const peak = top && fine >= FINE_MAX; const c = costOf(g, r); const no = peak ? null : barred(g, spellSeat(lv), r.el, r.mix) ?? lack(g, r.el, c, mate(g, r.el, spellSeat(lv))); const who = mate(g, r.el, spellSeat(lv));
  return <div className="bench">
    <h3>属性</h3><div className="schools">{towerAt(g)!.els.map((el) => <button key={el} className={r.el === el ? 'on' : ''} aria-pressed={r.el === el} style={{ '--c': ELEM[el].color } as React.CSSProperties} onClick={() => pick({ el })}><Mark k={el} size={22} /><b>{ELEM[el].name}</b></button>)}</div>
    <h3>形</h3><div className="shapes">{FORMS.map((f) => <button key={f.id} className={r.form === f.id ? 'on' : ''} aria-pressed={r.form === f.id} onClick={() => pick({ form: f.id })}>{f.name}</button>)}</div>
    {known(g, 'mix') && <><h3>混ぜる力</h3><div className="shapes six">{MIXES.filter((m) => m === 'none' || r.mix === m || handles(g, m) || fellows(g, towerOf(m).id).length > 0).map((m) => <button key={m} className={r.mix === m ? 'on' : ''} aria-pressed={r.mix === m} onClick={() => pick({ mix: m })}>{m === 'none' ? 'なし' : <><i className="mote" style={{ background: ELEM[m].color }} />{ELEM[m].name}</>}</button>)}</div></>}
    <div className="brew" style={{ '--c': ELEM[r.el].color } as React.CSSProperties}><header><b>{nameOfRecipe(r)}</b><Pips n={lv} of={LEVELS} /></header><Spell k={key} lv={lv} next={!top} fine={fine} />{lv > 0 && <Glow n={fine} />}{res}
      {peak ? <p className="done">極めた魔法</p> : <><Price g={g} c={c} el={r.el} n={skillOf(who, r.el)} /><button className="btn main" disabled={busy || !!no} onClick={open}><b>{top ? '冴えを磨く' : lv ? `${lv + 1}段へ研究する` : '研究する'}</b><small>{no ?? nameOf(who.id)}</small></button>{!top && !no && <button className="btn" disabled={busy} onClick={make}>助手にまかせる<small>成功の目 {studyCheck(g, r).rate}%</small></button>}</>}
      {lv > 0 && <Learners g={g} k={key} />}</div></div>;
}
/** その魔法を、だれが覚えているか。押すと覚える・忘れる */
function Learners({ g, k }: { g: Game; k: string }) {
  const r = RECIPE[k]!; const list = Object.values(g.members).filter((m) => canUse(m, k) || m.spells.includes(k)).sort((a, b) => Number(g.party.includes(b.id)) - Number(g.party.includes(a.id))); const flip = (id: string) => { const m = g.members[id]!; if (m.spells.includes(k)) { forget(m, k); sfx('cancel'); } else if (teach(g, m, k)) sfx('confirm'); else { sfx('cancel'); toast(`覚えられる魔法は1人${SPELL_MAX}つまでです`); return; } keep(); bump(); };
  return <div className="learners">{list.length ? list.map((m) => { const on = m.spells.includes(k); return <button key={m.id} className={on ? 'on' : ''} aria-pressed={on} onClick={() => flip(m.id)}><Face id={m.id} size={32} /><span><b>{PERSON[m.id]!.name}</b><small>{on ? '覚えている' : '覚える'}　{m.spells.length}/{SPELL_MAX}</small></span></button>; }) : <small>唱えるには{KINDS[r.el].name} {FORM[r.form].need}がいる</small>}</div>;
}
/** つくった魔法の一覧 */
function Tome({ g, open, can = () => true }: { g: Game; open?: (r: Recipe) => void; can?: (r: Recipe) => boolean }) {
  const list = RECIPES.filter((r) => madeLv(g, keyOf(r)));
  return <><h3>つくった魔法　<small>{list.length}</small></h3>{!list.length && <p className="hint">まだありません。</p>}{list.map((r) => { const k = keyOf(r); const lv = madeLv(g, k); return <div key={k} className="brew tome" style={{ '--c': ELEM[r.el].color } as React.CSSProperties}><header><Mark k={r.el} size={26} /><b>{nameOfRecipe(r)}</b><Pips n={lv} of={LEVELS} /></header><Spell k={k} lv={lv} fine={fineNow(g, k)} /><Glow n={fineNow(g, k)} /><Learners g={g} k={k} />{open && can(r) && (lv < LEVELS || fineNow(g, k) < FINE_MAX) && <button className="btn" onClick={() => open(r)}>{lv < LEVELS ? '段を上げる' : '冴えを磨く'}</button>}</div>; })}</>;
}

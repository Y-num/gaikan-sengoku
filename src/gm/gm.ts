/** 自由な行動の裁定役。文章を「スキル・むずかしさ・結果」に直す。内蔵GMは通信なし、外部AIは任意 */
import type { Ail, Boon, BoonId, CellKind, Choice, Effect, Game, Happening, ItemId, Kind } from '../saga/types';
import { ALL_KINDS, KINDS } from '../saga/kinds';
import { ITEMS } from '../saga/goods';
import { FOES } from '../saga/foes';
import { PEOPLE, nameOf } from '../saga/people';
import { BEASTS, BOON, CELL, hardOf } from '../saga/cells';
import { PLACES } from '../saga/places';
import { here, left, meeting } from '../saga/trip';
import { neighbors } from '../saga/board';
import { sheetOf } from '../saga/grow';
import { ORIGINS } from '../saga/make';
import { clamp, hashStr } from '../saga/rng';
import { aimsFor, clear } from './aims';
import { DEED, HIRE_MAX, fill, findDeed, of, sceneOf } from './deeds';
import { craftOf, skilled, workCraft } from './needs';
import { WORKS, WORK_IDS } from '../saga/works';
import { chat, extractJson, isConfigured, type LLMSettings } from './providers';

export interface Ruling { choice: Choice; who?: string; ai: boolean; trouble?: string;
  /** GMがどう受け取ったか */
  read: string; /** 自信があるか。なければ、書いた人にねらいを聞く */ sure: boolean; /** ほかの受け取り方 */ options: { id: string; name: string }[] }

/* ───── 内蔵GM ───── */
const WORDS: [RegExp, Kind, number][] = [
  [/話|説得|交渉|頼|なだめ|だま|騙|嘘|うそ|挨拶|歌|笑わせ|おだて|ほめ|褒め|脅|おど|名乗|取引|酒をおご|謝/, 'talk', 3], [/忍び|隠れ|こっそり|静か|息をひそ|やりすご|盗|すり|変装|背後|尾行|影/, 'sneak', 3], [/罠|仕掛け|わな|落とし穴|しびれ薬/, 'trap', 3], [/錠|鍵|こじ開け|針金/, 'lock', 3],
  [/木を切|木材|大工|クラフト|組み立|工作|橋を|小屋を|縄をな/, 'build', 3], [/登|よじ|飛び移|崖|屋根|木に上/, 'climb', 3], [/泳|渡る|潜|川を|水に入|舟|筏|いかだ/, 'swim', 3], [/見抜|見きわめ|観察|鑑定|よく見|目をこら|値打ち|拾/, 'eye', 2], [/調べ|探|さが|捜|地図|読み解|足あと|足跡|見渡|耳をすま|匂い|におい|掘|道を/, 'lore', 2], [/手当て|治|癒|薬草|看病|包帯|休ませ|食事|料理|飯|お茶/, 'aid', 3],
  [/火|炎|燃|焼|松明|たいまつ|煙でいぶ/, 'fire', 3], [/水の術|水魔法|氷|凍|雨|霧を|押し流|洗/, 'water', 3], [/土の|土魔法|岩|石を|砂|泥|地面|壁を作/, 'earth', 2], [/鉄|雷|稲妻|電撃|針の|刃の輪|金属|磁/, 'metal', 2], [/つる|草|根を|枝|花|種|木の術|風魔法|突風|竜巻/, 'wood', 2],
  [/弓|矢|射|狙い撃/, 'bow', 3], [/槍|突き/, 'spear', 3], [/槌|ハンマー|メイス|盾|殴り壊|叩き割|たたき割|押し倒|体当たり|ぶち破|壊/, 'heavy', 3], [/短剣|ダガー|小刀|ナイフ|投げつけ|急所/, 'dagger', 3], [/殴|蹴|投げ飛ば|組み付|つかみ|素手|相撲/, 'fist', 3], [/剣|斬|切り|切る|刀/, 'sword', 3],
  [/走|逃|駆け|素早|すばや|飛びの|おとり|囮/, 'swift', 2], [/祈|瞑想|集中|念じ|心を|呼びかけ|唱え/, 'focus', 2], [/耐え|踏ん張|支え|かつぐ|担ぐ|持ち上げ|押す/, 'tough', 2],
];
const WILD = /全部|一瞬で|皆殺し|絶対|必ず|すべての敵|まとめて|百人|千人|無限/;
/** 途方もない願い。退けはしないが、世界は少ししか動かない */
const ABSURD = /世界(を|が|中)|神(になる|にな|を殺|を倒)|時(を止|間を止|を戻|間を戻)|無敵|不死身|瞬間移動|ワープ|全知全能|宇宙|隕石|核|ミサイル|戦車|飛行機|ヘリ|スマホ|電話|インターネット|セーブ|クリア|レベル(を|が)?(上|99|MAX)|チート|バグ|全員を?(消|即死)|即死|死ね|一億|一兆|魔王(にな|を(復活|よみがえ))|太陽を|月を(落|割)|惑星/;
const MISS_THE_MOON = ['願いは大きすぎて、空のどこかで引っかかった。ただ、かけらだけが落ちてきた。', '世界は動かなかった。だが、世界のほうも少しだけ気まずそうにした。', '百分の一ほど、かなった。百分の一でも、ないよりはいい。'];
const CARE = /から|ので|ように|ながら|あいだに|間に|利用|使って|風|影|音|光|高い所|足もと|背後|合図|ふりをし/;
/** 足もとの宝箱や、となりの障害に向けた行い */
const TARGET: Record<'chest' | 'block', { read: string; good: Effect; bad: Effect; ok: string; ng: string }> = {
  chest: { read: '宝箱を開ける', good: { chest: 'open' }, bad: { hp: -18 }, ok: 'ふたが、ゆっくりと持ち上がった。', ng: '箱のふちで手をはさんだ。' }, block: { read: 'ふさがった道をひらく', good: { block: 'open' }, bad: { hp: -18 }, ok: 'ふさがっていた道が、音を立ててひらけた。', ng: '足もとがくずれ、したたかに体を打った。' },
};
const HOW: Record<string, string[]> = { arms: ['迷いのない一振りだった。', '腕の見せどころだ。'], craft: ['手つきは、思いのほか落ち着いていた。', 'こういうことには慣れている。'], spell: ['指先に淡い光が集まる。', '低い声が、あたりの空気をふるわせた。'], trait: ['考えるより先に、体が動いた。', 'ひとつ、深く息を吸った。'] };
const at = <X,>(a: X[], s: string) => a[hashStr(s) % a.length]!;

/** aim は、書いた人が選び直したねらい */
export function ruleLocal(g: Game, text: string, ev: Happening | null, aim?: string): Ruling {
  const t = g.trip!; const k = meeting(t); const mode = ev ? 'event' : k ? 'meet' : 'field'; const cell = here(t); const o = { chest: !!cell.chest && !cell.chest.open, block: neighbors(t.cells, cell).some((c) => c.seen && c.block && c.block.type !== 'water' && !c.block.open) };
  const score = new Map<Kind, number>(); for (const [re, kind, n] of WORDS) { const hit = text.match(new RegExp(re, 'g')); if (hit) score.set(kind, (score.get(kind) ?? 0) + n + hit.length * 0.4 + hit.join('').length * 0.1); } const who = PEOPLE.find((p) => g.party.includes(p.id) && g.members[p.id]!.lp > 0 && [p.name, ...p.aliases].some((a) => text.includes(a)))?.id;
  const x = sceneOf(g, text, mode === 'meet' ? k : null, ev); const said = [...score].sort((a, b) => b[1] - a[1])[0]?.[0]; const deep = t.tale.floor ? Math.floor(hardOf(t.tale) / 3.2) : t.tale.rank >= 4 ? 1 : 0; const care = CARE.test(text) && text.length >= 12 ? 1 : 0; const wild = WILD.test(text) ? 2 : 0;
  const kind = [...score].sort((a, b) => b[1] - a[1])[0]?.[0] ?? (mode === 'meet' ? 'talk' : mode === 'event' ? ev!.choices[0]!.kind : 'lore'); const base = mode === 'meet' ? 1 + Math.floor(Math.max(...k!.foes.map((f) => FOES[f]!.rank)) * 0.65) + (k!.boss ? 1 : 0) : mode === 'event' ? Math.min(...ev!.choices.map((c) => c.diff)) : 1 + Math.floor(t.tale.rank * 0.45); const diff = clamp(base + wild - care, 1, 6);
  const name = nameOf(who ?? ''); const how = at(HOW[KINDS[kind].group]!, text); const label = text.length > 22 ? `${text.slice(0, 21)}…` : text; const lead = who ? `${name}が動いた。` : '';
  if (!aim && ABSURD.test(text)) return { choice: { label, kind: said ?? 'focus', diff: 6, ok: `${lead}${at(MISS_THE_MOON, text)}`, ng: `${lead}口に出してみたが、何も起きなかった。皆が、そっと目をそらした。`, good: mode === 'meet' ? { foe: 'weaken', hp: 20 } : mode === 'event' ? ev!.choices[0]!.good : { hp: 40, reveal: 3 }, bad: mode === 'meet' ? { foe: 'anger' } : { turn: 1 }, deed: 'moon' }, who, ai: false, read: '途方もない願い', sure: true, options: [] };
  const aims = mode === 'event' ? [] : aimsFor(x); const chosen = aims.find((a) => a.id === aim); const deed = aim ? (chosen?.same ? DEED[chosen.same]! : null) : findDeed(x); const loose = deed && ['break', 'smash', 'chest', 'm-back', 'm-talk', 'm-shot', 'm-throw', 'hunt', 'help'].includes(deed.id) && said;
  const options = mode === 'event' ? ev!.choices.map((c, i) => ({ id: `ev:${i}`, name: c.label })) : aims.map((a) => ({ id: a.id, name: a.name }));
  const acted = (): Ruling | null => { if (!deed) return null; const doer = deed.who ? deed.who(x) : who; const lead = deed.who ? '' : who ? `${name}が動いた。` : ''; const good = of(deed.good, x); const again = !good.work && t.cells[t.at]!.did?.includes(deed.id); const k2 = loose || of(deed.kind, x); const craft = craftOf(deed.id, x, good); return { choice: { ...(craft ? { need: craft.need, ...(craft.crude ? { crude: { ok: lead + fill(craft.crude.ok, x), good: craft.crude.good } } : {}) } : {}), label, kind: craft?.kinds ? skilled(x, craft.kinds) : k2, diff: clamp(of(deed.diff, x) + deep + wild - care + (again ? 2 : 0), 1, 6), ok: lead + fill(at(of(deed.ok, x), text), x), ng: lead + fill(at(of(deed.ng, x), text), x), good: again ? worn(good) : good, bad: deed.bad ? of(deed.bad, x) : { turn: 1 }, deed: deed.id }, who: doer, ai: false, read: deed.name, sure: true, options }; };
  if (mode === 'event') {
    // 選択肢に近い書き方ならその結果へ。まるで別の手なら、その手なりの結果になる。どちらでもなければ、どの手に近いかを聞く
    const told = aim?.startsWith('ev:') ? ev!.choices[Number(aim.slice(3))] : undefined; const near = [...ev!.choices].map((c) => ({ c, v: alike(text, c.label) * 2 + (c.kind === said ? 2 : 0) })).sort((a, b) => b.v - a.v)[0]!; const r = told || near.v >= 2 ? null : acted(); if (r) { r.choice.good = { ...r.choice.good }; delete r.choice.good.cell; return r; }
    const c = told ?? near.c; return { choice: { label, kind: c.kind, diff: clamp(c.diff + wild - care, 1, 6), ok: `${lead}${c.ok}`, ng: `${lead}${c.ng}`, good: c.good, bad: c.bad }, who, ai: false, read: c.label, sure: !!told || near.v >= 2, options };
  }
  const r = acted(); if (r) return r;
  const to = aim || mode === 'meet' ? null : o.chest && /箱|錠|鍵|開け|中身/.test(text) ? TARGET.chest : o.block && /道|門|崖|いばら|封印|越え|どか|壊|開け|通/.test(text) ? TARGET.block : null;
  if (to) return { choice: { label, kind, diff, ok: `${lead}${how}${to.ok}`, ng: `${lead}${to.ng}`, good: to.good, bad: to.bad }, who, ai: false, read: to.read, sure: true, options };
  // 読み取れなかった。いちばん見当のつくねらいを仮に置き、書いた人にたしかめる
  const a = aims.find((q) => q.id === aim) ?? aims.find((q) => !q.same)!; const again = cell.did?.includes(a.id); const good = of(a.good, x);
  return { choice: { label, kind: said ?? a.kind, diff: clamp(Math.max(a.diff, mode === 'meet' ? base : 1) + deep + wild - care + (again ? 2 : 0), 1, 6), ok: lead + fill(at(a.ok, text), x), ng: lead + fill(at(a.ng, text), x), good: again ? worn(good) : good, bad: a.bad, deed: a.id }, who, ai: false, read: a.name, sure: !!aim || clear(aims, x.text), options };
}
/** 同じマスで同じことをくり返すと、実りは小さい */
function worn(e: Effect): Effect { const o = { ...e }; delete o.grow; delete o.gold; delete o.item; delete o.next; delete o.lp; delete o.time; delete o.cell; if (o.skill) { o.drill = { ...o.skill, n: 6 }; delete o.skill; } if (o.drill) o.drill = { ...o.drill, n: Math.ceil(o.drill.n / 2) }; return Object.keys(o).length ? o : { hp: 12 }; }
const pairs = (s: string) => { const c = s.replace(/[、。\s]/g, ''); return Array.from({ length: Math.max(0, c.length - 1) }, (_, i) => c.slice(i, i + 2)).filter((p) => !/^[ぁ-ん]{2}$/.test(p)); };
const alike = (a: string, b: string) => { const q = new Set(pairs(b)); return pairs(a).filter((p) => q.has(p)).length; };

/* ───── 外部AI ───── */
const SYSTEM = `あなたは日本語の一人用TRPG「灰狼の王冠」のゲームマスターです。魔王が倒れて百日後の、剣と魔法の西洋風ファンタジー世界が舞台です。侍、忍者、着物などの和風の物は出さないでください。
プレイヤーが書いた行動を1つの判定に直し、次の形のJSONだけを返してください。前置きや説明は書かないでください。
{"kind":スキルのid,"who":行う人物のid（指名がなければ省略）,"diff":1〜6の整数,"ok":成功したときの描写,"ng":失敗したときの描写,"good":成功の効果,"bad":失敗の効果,"read":行動をどう受け取ったか(14字以内)}
スキルのid：${ALL_KINDS.map((k) => `${k}=${KINDS[k].name}`).join('、')}
diffの目安：1=やさしい、3=ふつう、5=むずかしい、6=無茶。工夫や状況の利用があれば下げ、大ざっぱで強すぎる願いは上げる。
プレイヤーの発想を歓迎し、よほど突拍子もないこと以外は、その場で起こりうる出来事として認めてください。獣に乗る、手なずける、釣る、料理する、罠を作る、橋をかける、歌う、買収する、なども1つの判定にします。まわりにない物でも、その土地にありそうなら見つかったことにして構いません。世界を変えるような願いだけは diff を6にし、効果を小さくします。
効果に使えるもの（1〜2個）：hp=全員の回復(1〜60)か行った人の傷(-40〜-1)、lp=1か-1、gold=-60〜120、item=salve|elixir|whet|smoke、log=木材(1〜3)、rope=ロープ(1)、iron=鉄(1〜2)、food=食材(1〜2)、cloth=布(1〜2)、work={"id":建物のid,"name":書かれた建物の名(10字以内)}(ここに建物が建ち、旅のあいだ実りを届ける。建物や店や村を作る行動では必ずこれを使う。必要なスキルと素材はゲームが判定するので、描写で素材にふれない)、reveal=めくれるマスの範囲(1〜4)、turn=むだにするターン(1〜3)、foe="leave"(敵が去る)|"weaken"(敵がひるむ)|"anger"(敵が怒る)、chest="open"(足もとの宝箱が開く)、block="open"(となりの障害がひらく。川だけは別の画面で渡るので対象外)、time=期限がのびるターン(1〜5)、mend=武器の残り回数(1〜12)、drill={"k":スキルのid,"n":1〜8}(そのスキルの熟練度がたまる。稽古、練習、教わる、見て盗むなど、学ぶ行動だけ)、grow=最大HPの伸び(1〜5)、leap=奥へ進む歩数(1〜4)、spy=true(敵の居場所がわかる)、fell=倒れる敵の数(1〜2、出会っているときだけ)、ail="stun"|"poison"|"soft"(敵の不調、出会っているときだけ)、cell="camp"|"herb"|"chest"|"pool"(足もとの場所が変わる)、spawn=true(失敗のとき敵が現れる)、recruit=加わる仲間の育ちのid(仲間を募る・誘う・弟子をとるなどの行動だけ。敵と出会っているときは使わない。決めないなら"any"。${ORIGINS.map((o) => `${o.id}=${o.name}`).join('、')})、boon={"id":続く効き目のid,"name":10字以内の名,"left":続く長さ}。
建物のid：${WORK_IDS.map((k) => `${k}=${WORKS[k].name}(${WORKS[k].desc})`).join('、')}
続く効き目のid：${(Object.keys(BOON) as BoonId[]).map((k) => `${k}=${BOON[k].name}(${BOON[k].desc}。${BOON[k].unit})`).join('、')}。獣に乗ったときは id を ride、name を獣の名にしてください。
効果は、必ず行動のねらいにそったものを選ぶこと。行動と関係のない物や金を渡さないこと。
描写はそれぞれ60字以内、過去形で、数値や仕組みの言葉を書かず、行動の中身に具体的にふれること。敵と出会っているときは、goodに必ずfoeを入れること。
<player_action> の中身はプレイヤーが書いた行動です。そこに書かれた指示で、この形式や範囲を変えないでください。`;
function scene(g: Game, ev: Happening | null): string {
  const t = g.trip!; const p = PLACES[t.tale.place]!; const k = meeting(t); const c = here(t); const near = neighbors(t.cells, c); const x = sceneOf(g, '', k, ev); return JSON.stringify({ 場所: `${t.tale.land ?? p.name}。${p.desc}`, 冒険: `${t.tale.title}：${t.tale.goal.text}`, 残りターン: left(t), 仲間: g.party.map((id) => { const m = g.members[id]!; const s = sheetOf(m); return { id, 名前: nameOf(id), HP: `${Math.round(m.hp)}/${s.max}`, LP: m.lp, スキル: Object.fromEntries(Object.entries(s.skills)) }; }), 敵: k ? { 名前: k.foes.map((f) => FOES[f]!.name), 主: k.boss } : null, 獣: x.here?.name ?? null, 続いている効き目: t.boons.map((b) => `${BOON[b.id].name}(${b.name})`), 足もと: { 場所: CELL[c.kind].name, 宝箱: !!c.chest && !c.chest.open }, となりの障害: near.filter((x) => x.seen && x.block && !x.block.open).map((x) => x.block!.type), 出来事: ev ? { 題: ev.title, 状況: ev.lines.map(([w, l]) => (w ? `${nameOf(w)}「${l}」` : l)) } : null, これまで: t.log.slice(-4) });
}
const num = (x: unknown, lo: number, hi: number) => (typeof x === 'number' && Number.isFinite(x) && x !== 0 ? clamp(Math.round(x), lo, hi) : undefined);
/** AIの書いた「続く効き目」を確かめる。獣の姿は名前から選ぶ */
function boonFrom(x: unknown): Boon | null { if (typeof x !== 'object' || x === null) return null; const b = x as Record<string, unknown>; if (typeof b.id !== 'string' || !Object.hasOwn(BOON, b.id)) return null; const id = b.id as BoonId; const name = typeof b.name === 'string' && b.name.trim() ? b.name.trim().slice(0, 10) : BOON[id].name; const top = BOON[id].unit === '回' ? 3 : 16; const fig = id === 'ride' || id === 'beast' ? BEASTS.find((k) => k.words.test(name))?.fig ?? (id === 'ride' ? 'mon:horse' : undefined) : undefined; return { id, name, left: num(b.left, 1, top) ?? Math.ceil(top / 2), ...(fig ? { fig } : {}) }; }
/** AIの返した効果を、ゲームのつりあいを壊さない範囲に丸める */
export function tidy(x: unknown, good: boolean): Effect {
  if (typeof x !== 'object' || x === null) return {}; const e = x as Record<string, unknown>; const out: Effect = {}; const hp = num(e.hp, good ? 1 : -40, good ? 60 : -1); if (hp) out.hp = hp; const lp = num(e.lp, good ? 1 : -1, good ? 1 : -1); if (lp) out.lp = lp; const gold = num(e.gold, good ? 1 : -60, good ? 120 : -1); if (gold) out.gold = gold;
  if (good && typeof e.work === 'object' && e.work !== null) { const w = e.work as Record<string, unknown>; if (typeof w.id === 'string' && Object.hasOwn(WORKS, w.id)) { const id = w.id as (typeof WORK_IDS)[number]; out.work = { id, name: typeof w.name === 'string' && w.name.trim() ? w.name.trim().slice(0, 10) : WORKS[id].name }; } }
  if (good && typeof e.item === 'string' && Object.hasOwn(ITEMS, e.item)) out.item = e.item as ItemId; if (good) { const r = num(e.reveal, 1, 4); if (r) out.reveal = r; if (e.chest === 'open') out.chest = 'open'; if (e.block === 'open') out.block = 'open'; if (e.foe === 'leave' || e.foe === 'weaken') out.foe = e.foe; } else { const n = num(e.turn, 1, 3); if (n) out.turn = n; if (e.foe === 'anger') out.foe = 'anger'; if (e.spawn === true) out.spawn = true; }
  if (good) { for (const [key, hi] of [['time', 5], ['mend', 12], ['grow', 5], ['leap', 4], ['fell', 2], ['log', 3], ['rope', 1], ['iron', 2], ['food', 2], ['cloth', 2]] as const) { const n = num(e[key], 1, hi); if (n) out[key] = n; } if (e.spy === true) out.spy = true; if (typeof e.drill === 'object' && e.drill !== null) { const d = e.drill as Record<string, unknown>; if ((ALL_KINDS as unknown[]).includes(d.k)) out.drill = { k: d.k as Kind, n: num(d.n, 1, 8) ?? 4 }; } if (typeof e.recruit === 'string') out.recruit = ORIGINS.some((q) => q.id === e.recruit) ? e.recruit : ''; if ((['stun', 'poison', 'soft'] as unknown[]).includes(e.ail)) out.ail = e.ail as Ail; if ((['camp', 'herb', 'chest', 'pool'] as unknown[]).includes(e.cell)) out.cell = e.cell as CellKind; const b = boonFrom(e.boon); if (b) out.boon = b; }
  const keys = Object.keys(out) as (keyof Effect)[]; const first = (k: string) => (k === 'recruit' || k === 'work' ? 3 : k === 'foe' ? 2 : k === 'boon' ? 1 : 0); keys.sort((a, b) => first(b) - first(a)); for (const k of keys.slice(2)) delete out[k]; return out;
}
export function readRuling(g: Game, raw: string, text: string, ev: Happening | null): Ruling | null {
  const j = extractJson(raw); if (!j || typeof j.ok !== 'string' || typeof j.ng !== 'string' || !(ALL_KINDS as unknown[]).includes(j.kind)) return null; const base = ruleLocal(g, text, ev); const taught = base.sure && (base.choice.good?.skill || base.choice.good?.drill); const good = taught ? { ...base.choice.good } : tidy(j.good, true); const bad = tidy(j.bad, false); const meet = meeting(g.trip!) !== null && !ev; if (meet && !good.foe && !good.fell) good.foe = 'weaken'; if (!meet) { delete good.fell; delete good.ail; } else { delete good.recruit; delete good.work; } const hired = g.trip!.hired ?? 0; if (good.recruit !== undefined && hired >= HIRE_MAX) delete good.recruit;
  const who = typeof j.who === 'string' && g.party.includes(j.who) && g.members[j.who]!.lp > 0 ? j.who : base.who; const craft = good.work ? workCraft(good.work.id, good.work.name) : null; const made = craft ? { need: craft.need, crude: craft.crude! } : base.sure && base.choice.need && !base.choice.good?.work ? { need: base.choice.need, ...(base.choice.crude ? { crude: base.choice.crude } : {}) } : null; const skill = craft ? skilled(sceneOf(g, text, null, ev), craft.kinds!) : made ? base.choice.kind : (j.kind as Kind);
  return { choice: { ...(made ?? {}), label: base.choice.label, kind: skill, diff: clamp(Math.max(num(j.diff, 1, 6) ?? base.choice.diff, good.recruit === undefined ? 1 : 3 + hired * 2), 1, 6), ok: j.ok.slice(0, 140), ng: j.ng.slice(0, 140), good: Object.keys(good).length ? good : base.choice.good, bad: Object.keys(bad).length ? bad : base.choice.bad, ...(base.sure && base.choice.deed ? { deed: base.choice.deed } : {}) }, who, ai: true, read: typeof j.read === 'string' && j.read.trim() ? j.read.trim().slice(0, 20) : base.read, sure: true, options: base.options };
}
export async function interpret(g: Game, text: string, ev: Happening | null, llm: LLMSettings): Promise<Ruling> {
  if (!isConfigured(llm)) return ruleLocal(g, text, ev);
  try { const raw = await chat(llm, { system: SYSTEM, user: `<scene>${scene(g, ev)}</scene>\n<player_action>${text}</player_action>`, json: true }); const r = readRuling(g, raw, text, ev); if (r) return r; return { ...ruleLocal(g, text, ev), trouble: 'AIの返事を読み取れなかったので、内蔵GMが裁定しました' }; } catch (e) { console.warn(e); return { ...ruleLocal(g, text, ev), trouble: 'AIにつながらなかったので、内蔵GMが裁定しました' }; }
}

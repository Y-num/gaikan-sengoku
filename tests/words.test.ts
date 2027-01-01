/** 自由に書いた言葉が、書いた人のねらいどおりに受け取られるか */
import { beforeEach, describe, expect, it } from 'vitest';
import { newGame, depart, revive } from '../src/saga/game';
import { MADE_MAX, PARTY, randomMade, welcome } from '../src/saga/make';
import { floorTale } from '../src/saga/depths';
import { HAPPENINGS } from '../src/saga/happenings';
import { PERSON } from '../src/saga/people';
import { mulberry32, setRandom } from '../src/saga/rng';
import { AIMS } from '../src/gm/aims';
import { HIRE_MAX } from '../src/gm/deeds';
import { readRuling, ruleLocal, tidy } from '../src/gm/gm';
import * as T from '../src/saga/trip';
import { WORKS, WORK_IDS, WORK_MAX, readWork } from '../src/saga/works';
import { sheetOf } from '../src/saga/grow';
import { SHAPES } from '../src/three/works';
import type { Kind } from '../src/saga/types';

const out = (seed = 5) => { setRandom(mulberry32(seed)); const g = newGame('noa'); depart(g, floorTale(3)); return g; };
const facing = () => { const g = out(); const t = g.trip!; t.meet = t.tokens.find((k) => !k.boss)!.id; return g; };
const read = (text: string, g = out()) => ruleLocal(g, text, null);
const doIt = (g: ReturnType<typeof out>, text: string) => { const r = read(text, g); return T.choose(g, r.choice, 'good', T.choiceCheck(g, r.choice, r.who), true); };
beforeEach(() => setRandom(mulberry32(1)));

describe('仲間を募る', () => {
  it('いろいろな言い方で、仲間をむかえる行いになる', () => { for (const s of ['新たな仲間を募る', '仲間を集める', '旅人を誘って仲間にする', '弟子をとる', '誰か一緒に来ないか声をかける', '強い仲間がほしい', '新メンバー募集の貼り紙をする', '人を増やしたい', '旅の道連れを見つける', 'なかまになって', '兵を集める']) { const r = read(s); expect(r.choice.deed, s).toBe('recruit'); expect(r.sure, s).toBe(true); } });
  it('成功すると、本当に仲間が増える。保存しても残る', () => { const g = out(); const n = Object.keys(g.members).length; const p = g.party.length; const r = doIt(g, '新たな仲間を募る'); expect(r.joined).toBeTruthy(); expect(Object.keys(g.members)).toHaveLength(n + 1); expect(g.party).toHaveLength(Math.min(PARTY, p + 1)); expect(r.text).toContain(PERSON[r.joined!]!.name); const b = revive(JSON.parse(JSON.stringify(g)))!; expect(b.members[r.joined!]).toBeTruthy(); expect(b.party).toEqual(g.party); });
  it('失敗すると、誰も来ない', () => { const g = out(); const c = read('新たな仲間を募る', g).choice; const r = T.choose(g, c, 'miss', T.choiceCheck(g, c), true); expect(r.joined).toBeNull(); expect(g.made).toHaveLength(0); });
  it('さがした育ちの人が来る', () => { for (const [s, o] of [['魔法使いをスカウトする', 'mage'], ['回復できる人を仲間にしたい', 'healer'], ['忍者を仲間に加える', 'shadow'], ['大工を探して仲間にする', 'carpenter']] as const) { const g = out(); doIt(g, s); expect(g.made[0]!.origin, s).toBe(o); } });
  it('隊がいっぱいなら町で待ち、名簿がいっぱいなら助っ人になる', () => { const g = out(); while (g.party.length < PARTY) welcome(g, randomMade()); const r = doIt(g, '新たな仲間を募る'); expect(g.party).toHaveLength(PARTY); expect(g.party).not.toContain(r.joined); expect(r.text).toContain('街で待っている'); while (g.made.length < MADE_MAX) welcome(g, randomMade()); const q = doIt(g, '新たな仲間を募る'); expect(q.joined).toBeNull(); expect(T.meeting(g.trip!)).toBeNull(); expect(g.trip!.boons.some((b) => b.id === 'beast')).toBe(true); });
  it('1つの旅で際限なく増えはしない', () => { const g = out(); for (let i = 0; i < 6; i++) doIt(g, '新たな仲間を募る'); expect(g.made).toHaveLength(HIRE_MAX); });
  it('仲間への言葉を、募集と取りちがえない', () => { for (const s of ['仲間と肩を組んで歌う', '仲間に礼を言う', '仲間の話を聞く', '仲間とけんかする', '仲間を助ける', '用心棒を雇う']) expect(read(s).choice.deed, s).not.toBe('recruit'); });
});

describe('言葉の受け取り方', () => {
  it('さまざまな言い回しが、それぞれの行いになる', () => {
    const want = `宿に泊まる=village|近くの村を訪ねる=village|敵の情報を集める=intel|旅人から金を奪う=steal|新しい技を編み出す=study|武器に毒を塗る=coat|呪いを解く=curse|斥候を出す=listen|小屋を建てる=camp|泣く=heart|王になると宣言する=banner|引き返す=back|洞窟に入る=explore|運だめしをする=fortune|宝くじを買う=fortune|仲直りする=cheer|結婚を申し込む=love|落とし物を探す=help|喉がかわいた=draw|腹が減ったので何か食べる=cook|パンを焼く=cook|寒いので火を起こす=camp|傷口をしばる=aid|歯を磨く=groom|怪しいボタンを押す=hidden|宝箱を探す=treasure|商人と交渉して安くしてもらう=trade|犬とじゃれる=tame|鳥のまねをする=disguise|火の玉を出す=magic|雷を落とす=magic|お経をとなえる=pray|魔王について調べる=intel|悪い領主をこらしめる=assault|戦わずに通り抜ける=hide|森を焼きはらう=burn|一休みして地図を見直す=map|来た道に目印を残す=map|伝令を送る=letter|弓の弦を張り替える=mend|新しい剣を作る=smith|一発芸をする=cheer|過去を思い出す=think|老婆の荷物を持ってあげる=help`;
    const odd: string[] = []; for (const w of want.split('|')) { const [s, id] = w.split('='); const got = read(s!).choice.deed; if (got !== id) odd.push(`${s}：${id}→${got}`); } expect(odd).toEqual([]);
  });
  it('敵の前でも同じ', () => {
    const want = `弱点を探る=m-read|挑発する=m-taunt|幻を見せる=m-phantom|怪我を手当てしてやる=m-mercy|戦う=m-shot|首をはねる=m-shot|仲間を呼ばれる前に倒す=m-shot|将軍だと名乗る=m-scare|泣いて許しを乞う=m-talk|金で解決する=m-bribe|部下にする=m-join|雷を落とす=m-cast|逃げる=m-run|人質をとる=m-bind`;
    const odd: string[] = []; for (const w of want.split('|')) { const [s, id] = w.split('='); const got = read(s!, facing()).choice.deed; if (got !== id) odd.push(`${s}：${id}→${got}`); } expect(odd).toEqual([]);
  });
  it('結果の文と効き目が、書いたことに合う', () => {
    expect(read('いらない物を売る').choice.good?.gold).toBeGreaterThan(0); expect(read('行商人から買う').choice.good).toMatchObject({ gold: -10 }); expect(read('石を投げつけて遊ぶ').choice.ok).not.toMatch(/積|印になる/); expect(read('石を拾う').choice.good?.boon?.id).toBe('guard'); expect(read('猫をなでる').choice.good?.boon?.name).toBe('猫');
  });
});

describe('読み取れなかったとき', () => {
  const vague = ['あああ', 'どうにかする', 'がんばる', 'ぬるぽ', '適当に', 'よろしく'];
  it('当てずっぽうの褒美を渡さず、ねらいを聞く', () => { for (const s of vague) for (let i = 1; i <= 12; i++) { const r = read(s, out(i)); expect(r.sure, s).toBe(false); expect(r.options.length, s).toBeGreaterThanOrEqual(5); expect(JSON.stringify(r.choice)).not.toMatch(/小石|思いつき/); } });
  it('選んだねらいのとおりに裁く', () => { for (const g of [out(), facing()]) for (const o of read('あああ', g).options) { const r = ruleLocal(g, 'あああ', null, o.id); expect(r.sure).toBe(true); const a = AIMS.find((q) => q.id === o.id)!; if (a.same) expect(r.choice.deed).toBe(a.same); else { expect(r.read).toBe(a.name); expect(r.choice.deed).toBe(a.id); } expect(T.foretell(g, r.choice.good).length).toBeGreaterThan(0); } });
  it('読み取れた行動も、ねらいを選び直せる', () => { const g = out(); expect(ruleLocal(g, '石を拾う', null, 'aim:haste').choice.good?.leap).toBe(2); });
  it('ねらいは手帖に数えない', () => { const g = out(); const r = ruleLocal(g, 'あああ', null, 'aim:scout'); T.choose(g, r.choice, 'good', T.choiceCheck(g, r.choice), true); expect(g.feats).toEqual([]); });
  it('出来事の最中は、どの手に近いかを聞く', () => { const ev = HAPPENINGS[0]!; const g = out(); const r = ruleLocal(g, 'ぬるぽ', ev); expect(r.sure).toBe(false); expect(r.options.map((o) => o.name)).toEqual(ev.choices.map((c) => c.label)); ev.choices.forEach((c, i) => { const q = ruleLocal(g, 'ぬるぽ', ev, `ev:${i}`); expect(q.sure).toBe(true); expect(q.choice.good).toEqual(c.good); }); });
});

describe('結果の予告と外部AI', () => {
  it('予告に、空の言葉や内部の値がまざらない', () => { const g = out(); for (const s of ['新たな仲間を募る', '魔法使いをスカウトする', '馬に乗る', '薬草を摘む', '木を切る', '武器を研ぐ', '新しい剣を作る', '用心棒を雇う']) { const c = read(s, g).choice; for (const e of [c.good, c.bad]) for (const w of T.foretell(g, e)) { expect(w.trim(), s).not.toBe(''); expect(w, s).not.toMatch(/undefined|NaN|null/); } } });
  it('AIも仲間を加えられる。知らない育ちは、おまかせになる', () => { expect(tidy({ recruit: 'mage' }, true)).toEqual({ recruit: 'mage' }); expect(tidy({ recruit: 'constructor' }, true)).toEqual({ recruit: '' }); expect(tidy({ recruit: 'mage' }, false)).toEqual({}); expect(tidy({ recruit: 3 }, true)).toEqual({}); });
});

describe('物づくり', () => {
  const rich = (g = out()) => { g.bag.log = 9; g.bag.rope = 9; g.bag.iron = 9; return g; };
  /** 隊の全員から、その技能の札を外す */
  const unlearn = (g: ReturnType<typeof out>, ...ks: Kind[]) => { for (const m of Object.values(g.members)) m.board = m.board.map((p) => (p && ks.includes(p.kind) ? null : p)); return g; };
  const go = (g: ReturnType<typeof out>, text: string, grade: 'good' | 'great' | 'miss' | 'bomb' = 'good') => { const c = read(text, g).choice; return T.choose(g, c, grade, T.choiceCheck(g, c), true); };
  it('言葉から建物を読む。建てる話でなければ読まない', () => {
    for (const [s, id, name] of [['工場をつくる', 'factory', '工場'], ['ここに大きなパン工場を建てる', 'factory', '大きなパン工場'], ['店を開く', 'shop', '店'], ['とんかつ屋を開く', 'shop', 'とんかつ屋'], ['学校を作る', 'school', '学校'], ['国を作る', 'village', '国'], ['研究所を作る', 'school', '研究所'], ['映画館を建てる', 'school', '映画館'], ['仲間と砦を作って敵にそなえる', 'fort', '砦'], ['病院を建てる', 'inn', '病院']] as const) expect(readWork(s), s).toEqual({ id, name });
    for (const s of ['工場で働く', '敵の工場を壊す', '村を訪ねる', '宿に泊まる', '店の人と話を始める', '城の門を開ける', '足場を組む', '部屋を作る', '椅子を作る', 'ラーメンを作る', '罠を作る', '道を作る']) expect(readWork(s), s).toBeNull();
  });
  it('技能と素材があれば建ち、素材が減り、実りが届く。保存しても残る', () => {
    const g = rich(); const before = { ...g.bag }; const r = go(g, '工場をつくる'); expect(r.text).toContain('「工場」が建った'); const w = g.trip!.works![0]!; expect(w).toMatchObject({ id: 'factory', lv: 1, at: g.trip!.at }); expect(g.bag.log).toBe(before.log - 2); expect(g.bag.iron).toBe(before.iron - 2);
    expect(revive(JSON.parse(JSON.stringify(g)))!.trip!.works).toEqual(g.trip!.works); g.trip!.tokens = []; const salve = g.bag.salve; for (let i = 0; i < 4; i++) expect(T.tick(g).news).toHaveLength(0); const n = T.tick(g).news; expect(n).toHaveLength(1); expect(n[0]!.text).toContain('工場から品物が届いた'); expect(g.bag.salve).toBe(salve + 1);
  });
  it('素材がないと、成功してもひどいものになり、やがて崩れる', () => {
    const g = out(); g.bag.log = 0; g.bag.iron = 0; const c = read('工場をつくる', g).choice; expect(T.lacking(g, c)).toBe(true); const r = go(g, '工場をつくる'); expect(r.text).toContain('ひどい工場'); expect(g.trip!.works![0]!.lv).toBe(0); expect(g.feats).not.toContain('work'); g.trip!.tokens = []; g.trip!.tale.turns = 99; for (let i = 0; i < 15; i++) T.tick(g); expect(g.trip!.works).toHaveLength(0);
    const h = out(); h.bag.iron = 0; h.bag.log = 0; const n = h.weapons.length; go(h, '新しい剣を作る'); expect(h.weapons).toHaveLength(n + 1); expect(h.weapons.at(-1)).toMatchObject({ rar: 0, q: 0.5, dur: 6 });
  });
  it('ひどいものは、素材をそろえれば建て直せる', () => { const g = out(); g.bag.log = 0; go(g, '店を開く'); expect(g.trip!.works![0]!.lv).toBe(0); rich(g); go(g, '店を開く'); expect(g.trip!.works).toHaveLength(1); expect(g.trip!.works![0]).toMatchObject({ lv: 1, name: '店' }); });
  it('技能をもつ者がいないと、まず成功しない', () => { const g = rich(unlearn(out(), 'build')); const c = read('工場をつくる', g).choice; expect(T.choiceCheck(g, c).rate).toBeLessThan(10); const h = rich(); const k = T.choiceCheck(h, read('工場をつくる', h).choice); expect(sheetOf(h.members[k.who]!).skills.build).toBeGreaterThan(0); expect(k.rate).toBeGreaterThan(15); });
  it('大失敗すると素材をうしない、ただの失敗なら残る', () => { const g = rich(); go(g, '店を開く', 'miss'); expect(g.bag.log).toBe(9); go(g, '店を開く', 'bomb'); expect(g.bag.log).toBe(7); expect(g.trip!.works).toHaveLength(0); });
  it('同じ札で重ねると大きくなり、数には限りがある', () => { const g = rich(); g.bag.log = 99; for (let i = 0; i < 5; i++) go(g, '店を開く'); expect(g.trip!.works).toHaveLength(1); expect(g.trip!.works![0]!.lv).toBe(3); for (const c of [1, 2, 3, 4]) { g.trip!.at = c; go(g, '店を開く'); } expect(g.trip!.works).toHaveLength(WORK_MAX); });
  it('どの建物にも姿と、読める言葉と、実りがある', () => { for (const id of WORK_IDS) { expect(SHAPES).toContain(id); expect(readWork(`${WORKS[id].name}を作る`)?.id, id).toBe(id); for (let n = 0; n < 4; n++) expect(T.foretell(out(), WORKS[id].give(n)).length, id).toBeGreaterThan(0); } });
  it('料理には食材、服には布が要り、なければひどいものになる', () => {
    const g = out(); expect(g.bag.food).toBeGreaterThan(0); const food = g.bag.food; const r = go(g, '鍋を作って皆で食べる'); expect(r.text).toContain('食材-1'); expect(g.bag.food).toBe(food - 1); g.bag.food = 0; expect(go(g, '料理をする').text).toContain('味は、湯だった'); expect(read('料理をする', g).choice.good?.boon?.id).toBe('feast');
    const h = rich(); h.bag.cloth = 2; const n = h.wears.length; go(h, '服を作る'); expect(h.wears).toHaveLength(n + 1); expect(h.wears.at(-1)!.def).toBe('vest'); expect(h.wears.at(-1)!.q).toBeGreaterThan(0.8); expect(h.bag.cloth).toBe(0); go(h, '服を縫う'); expect(h.wears.at(-1)).toMatchObject({ def: 'vest', q: 0.5, rar: 0 });
    const b = revive(JSON.parse(JSON.stringify(h)))!; expect(b.bag).toEqual(h.bag); expect(b.wears).toEqual(h.wears);
  });
  it('食材と布は、旅の途中で手に入る', () => { for (const [s, m] of [['魚を釣る', 'food'], ['獲物を狩る', 'food'], ['布を織る', 'cloth'], ['獲物を狩る', 'cloth']] as const) { const g = out(); const n = g.bag[m]; go(g, s); expect(g.bag[m], s).toBeGreaterThan(n); } expect(read('魚を釣って焼いて食べる').choice.good?.boon?.id).toBe('feast'); });
  it('読みと、要る素材が合う', () => { for (const [s, id, mats] of [['ラーメンを作る', 'cook', { food: 1 }], ['ごはんを食べる', 'cook', { food: 1 }], ['ごちそうを作る', 'cook', { food: 2 }], ['酒を造る', 'drink', { food: 1 }], ['マントを縫う', 'sew', { cloth: 2 }], ['帽子を作る', 'sew', { cloth: 1 }], ['毛皮の服を作る', 'sew', { cloth: 3 }], ['鎧を作る', 'sew', { iron: 3 }], ['袋を作る', 'make', { cloth: 1 }], ['盾を作る', 'smith', { iron: 2 }], ['魚を焼く', 'cook', { food: 1 }], ['火をおこして肉を焼く', 'cook', { food: 1 }], ['宴を開く', 'cook', { food: 2 }], ['仲間に服を作ってあげる', 'sew', { cloth: 2 }]] as const) { const c = read(s).choice; expect(c.deed, s).toBe(id); expect(c.need?.mats, s).toEqual(mats); } expect(read('食材を買う').choice.good).toMatchObject({ food: 2 }); expect(read('布を買う').choice.good).toMatchObject({ cloth: 1 }); expect(read('食材を集める').choice.deed).toBe('gather'); expect(read('猫にごはんをあげる').choice.deed).toBe('tame'); for (const s of ['服を着替える', '服を直す', '一杯やる']) expect(read(s).choice.need, s).toBeUndefined(); });
  it('AIの裁定でも、技能と素材の決まりは同じ', () => { const g = out(); g.bag.iron = 0; const raw = JSON.stringify({ kind: 'talk', diff: 1, ok: 'できた', ng: 'だめだった', good: { work: { id: 'factory', name: '歯車工場' } }, bad: { turn: 1 }, read: '工場づくり' }); const r = readRuling(g, raw, '歯車でいっぱいの夢をかなえる', null)!; expect(r.choice.good).toEqual({ work: { id: 'factory', name: '歯車工場' } }); expect(r.choice.kind).toBe('build'); expect(r.choice.need?.lv).toBe(2); expect(T.lacking(g, r.choice)).toBe(true); expect(tidy({ work: { id: 'constructor' } }, true)).toEqual({}); });
});

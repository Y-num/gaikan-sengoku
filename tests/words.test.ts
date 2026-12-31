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
import { ruleLocal, tidy } from '../src/gm/gm';
import * as T from '../src/saga/trip';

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
  it('隊がいっぱいなら町で待ち、名簿がいっぱいなら助っ人になる', () => { const g = out(); while (g.party.length < PARTY) welcome(g, randomMade()); const r = doIt(g, '新たな仲間を募る'); expect(g.party).toHaveLength(PARTY); expect(g.party).not.toContain(r.joined); expect(r.text).toContain('町で待っている'); while (g.made.length < MADE_MAX) welcome(g, randomMade()); const q = doIt(g, '新たな仲間を募る'); expect(q.joined).toBeNull(); expect(T.meeting(g.trip!)).toBeNull(); expect(g.trip!.boons.some((b) => b.id === 'beast')).toBe(true); });
  it('1つの旅で際限なく増えはしない', () => { const g = out(); for (let i = 0; i < 6; i++) doIt(g, '新たな仲間を募る'); expect(g.made).toHaveLength(HIRE_MAX); });
  it('仲間への言葉を、募集と取りちがえない', () => { for (const s of ['仲間と肩を組んで歌う', '仲間に礼を言う', '仲間の話を聞く', '仲間とけんかする', '仲間を助ける', '用心棒を雇う']) expect(read(s).choice.deed, s).not.toBe('recruit'); });
});

describe('言葉の受け取り方', () => {
  it('さまざまな言い回しが、それぞれの行いになる', () => {
    const want = `宿に泊まる=village|近くの村を訪ねる=village|敵の情報を集める=intel|旅人から金を奪う=steal|新しい技を編み出す=study|武器に毒を塗る=coat|呪いを解く=curse|斥候を出す=listen|城を築く=camp|泣く=heart|王になると宣言する=banner|引き返す=back|洞窟に入る=explore|運だめしをする=fortune|宝くじを買う=fortune|仲直りする=cheer|結婚を申し込む=love|落とし物を探す=help|喉がかわいた=draw|腹が減ったので何か食べる=cook|パンを焼く=cook|寒いので火を起こす=camp|傷口をしばる=aid|歯を磨く=groom|怪しいボタンを押す=hidden|宝箱を探す=treasure|商人と交渉して安くしてもらう=trade|犬とじゃれる=tame|鳥のまねをする=disguise|火の玉を出す=magic|雷を落とす=magic|お経をとなえる=pray|魔王について調べる=intel|悪い領主をこらしめる=assault|戦わずに通り抜ける=hide|森を焼きはらう=burn|一休みして地図を見直す=map|来た道に目印を残す=map|伝令を送る=letter|弓の弦を張り替える=mend|新しい剣を作る=smith|一発芸をする=cheer|過去を思い出す=think|老婆の荷物を持ってあげる=help`;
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

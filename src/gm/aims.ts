/** 言葉を読み取れなかったとき、または読みちがえたときに、書いた人へ「ねらい」を聞くための一覧。
 *  結果はねらいだけで決まる。言葉と関係のないものを、当てずっぽうで渡さない */
import type { Boon, Effect, Kind } from '../saga/types';
import { DEED, type Of, type Scene } from './deeds';

export interface Aim { id: string; name: string; mode: 'field' | 'meet'; kind: Kind; diff: number; good: Of<Effect>; bad: Effect; ok: string[]; ng: string[]; /** 書いた言葉から見当をつける */ hint: RegExp; /** 同じ中身の行い */ same?: string }
const boon = (id: Boon['id'], name: string, left: number): Effect => ({ boon: { id, name, left } }); const soft = (x: Scene, e: Effect): Effect => (x.meet!.boss ? { foe: 'weaken' } : e);
export const AIMS: Aim[] = [
  { id: 'aim:join', name: '仲間をふやす', mode: 'field', kind: 'talk', diff: 3, good: {}, bad: { turn: 1 }, ok: [], ng: [], hint: /仲間|なかま|味方|人を|連れ|誘/, same: 'recruit' },
  { id: 'aim:folk', name: '人の力を借りる', mode: 'field', kind: 'talk', diff: 2, good: boon('guide', '力を貸す人', 10), bad: { turn: 1 }, ok: ['事情を話すと、ひとりがうなずいた。「この先なら知っている。少し、つきあおう」。'], ng: ['話は聞いてもらえた。聞いてもらえただけだった。'], hint: /人|頼|聞|話|会|訪|村|町|者/ },
  { id: 'aim:rest', name: '元気を出す', mode: 'field', kind: 'focus', diff: 2, good: { hp: 30 }, bad: { turn: 1 }, ok: ['やっているうちに、肩の力が抜けていた。皆の顔にも、色がもどっている。'], ng: ['かえって落ち着かず、疲れだけが残った。'], hint: /食|飲|休|楽|遊|歌|笑|気分|心|励|眠|癒|治/ },
  { id: 'aim:scout', name: 'まわりを調べる', mode: 'field', kind: 'lore', diff: 2, good: { reveal: 3, spy: true }, bad: { turn: 1 }, ok: ['小さな手がかりがつながった。この先に何があるか、おおよその見当がつく。'], ng: ['手がかりは途中でとぎれていた。同じ所を、もう1度まわった。'], hint: /見|調|探|さが|聞|知|読|確か|覗|のぞ/ },
  { id: 'aim:gain', name: '役に立つ物を得る', mode: 'field', kind: 'eye', diff: 3, good: (x) => (x.seed % 3 === 0 ? { item: 'salve', gold: 15 } : { gold: 45 }), bad: { hp: -10 }, ok: ['手間をかけたぶんは、きちんと形になった。荷物がひとつ、ありがたく重くなる。'], ng: ['手に残ったのは、すり傷だけだった。'], hint: /金|物|得|取|拾|集|作|稼|売|宝|掘/ },
  { id: 'aim:ready', name: '戦いに備える', mode: 'field', kind: 'tough', diff: 2, good: boon('feast', '備え', 1), bad: { turn: 1 }, ok: ['仕度はととのった。次に会う相手は、少し運が悪い。'], ng: ['備えたつもりが、ほどけていた。はじめからやり直しだ。'], hint: /敵|戦|武器|剣|倒|攻|備|勝|強/ },
  { id: 'aim:hide', name: '敵を避ける', mode: 'field', kind: 'sneak', diff: 2, good: boon('hide', '敵よけ', 8), bad: { foe: 'anger' }, ok: ['気配を消して動く。遠くの足音は、こちらに気づかないまま離れていった。'], ng: ['気をつけていた。気をつけている音がした。'], hint: /逃|避|隠|静|こっそり|そっと|気づ/ },
  { id: 'aim:haste', name: '先へ急ぐ', mode: 'field', kind: 'swift', diff: 3, good: { leap: 2 }, bad: { hp: -14 }, ok: ['迷わず進んだ。気がつくと、ずいぶん奥まで来ている。'], ng: ['急いだ足が、もつれた。'], hint: /進|急|走|行く|向か|早|速|飛|越/ },
  { id: 'aim:grow', name: '腕をみがく', mode: 'field', kind: 'focus', diff: 3, good: { grow: 2, drill: { k: 'own', n: 3 } }, bad: { turn: 1 }, ok: ['すぐには分からない。だが、昨日より少しだけ、体が思いどおりに動く。'], ng: ['頭では分かった。頭では。'], hint: /学|練|鍛|覚|教|習|強く|試/ },
  { id: 'aim:m-talk', name: '戦わずに済ませる', mode: 'meet', kind: 'talk', diff: 3, good: (x) => soft(x, { foe: 'leave' }), bad: { foe: 'anger' }, ok: ['しばらく見つめあい、{f}のほうが先に目をそらした。張りつめた空気がほどけていく。'], ng: ['通じなかった。通じなかったことだけが、はっきり伝わった。'], hint: /話|頼|あげ|渡|謝|友|仲|優し|助|歌/ },
  { id: 'aim:m-run', name: '逃げる・やりすごす', mode: 'meet', kind: 'swift', diff: 3, good: (x) => soft(x, { foe: 'leave' }), bad: { foe: 'anger' }, ok: ['そのすきに、横をすりぬけた。{f}の声が、後ろで小さくなる。'], ng: ['一歩目で、小枝を踏んだ。'], hint: /逃|隠|避|去|離|無視|通/ },
  { id: 'aim:m-shake', name: 'すきをつくる', mode: 'meet', kind: 'tough', diff: 2, good: { foe: 'weaken', ail: 'soft' }, bad: { foe: 'anger' }, ok: ['思わぬ一手に、{f}の足が止まった。攻めるなら今だ。'], ng: ['ねらいを読まれていた。先に動いたのは{f}だった。'], hint: /./ },
  { id: 'aim:m-hit', name: '先に痛手をあたえる', mode: 'meet', kind: 'sword', diff: 4, good: { fell: 1 }, bad: { hp: -12, foe: 'anger' }, ok: ['ためらわなかった。{f}がひとつ、声もなく崩れる。'], ng: ['届かなかった。届いたのは、向こうの返しだった。'], hint: /倒|殺|攻|打|撃|刺|斬|燃|壊|やっつけ/ },
  { id: 'aim:m-join', name: '味方につける', mode: 'meet', kind: 'talk', diff: 4, good: {}, bad: { foe: 'anger' }, ok: [], ng: [], hint: /仲間|味方|誘|一緒|飼|手なず/, same: 'm-join' },
];
const guess = (a: Aim, text: string) => (a.hint.source === '.' ? 0.5 : (text.match(new RegExp(a.hint.source, 'g'))?.length ?? 0));
/** 見当のつく順に並べる */
export const aimsFor = (x: Scene): Aim[] => AIMS.filter((a) => a.mode === (x.meet ? 'meet' : 'field') && (!a.same || !DEED[a.same]!.when || DEED[a.same]!.when!(x))).sort((a, b) => guess(b, x.text) - guess(a, x.text));
/** ねらいが1つにしぼれるか。しぼれないときは、書いた人に聞く */
export const clear = (list: Aim[], text: string) => { const [a, b] = list; return !!a && !a.same && guess(a, text) >= 1 && guess(a, text) > (b ? guess(b, text) : 0); };

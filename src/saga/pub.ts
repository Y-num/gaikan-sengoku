/** 酒場の遊び。16の店に、16のちがう遊びがある。問題づくりと勝ち負けは、ここで決まる */
import type { Game, Tale } from './types';
import type { Deal } from './yarn';
import { chance, clamp, hashPick, irand, pick, shuffle } from './rng';
import { TOWN } from './wares';
import { OWN_PARTS, PARTS, addPart } from './parts';
import { partsOn } from './shop';
import { drinkCost, nightOf, talkOf, train, valueAt } from './tavern';
import { gearGift, giveGift, pocket, tell, canTrade, type Got } from './gift';

export type PubId = 'arm' | 'ear' | 'sap' | 'card' | 'prop' | 'pass' | 'sin' | 'cups' | 'frost' | 'song' | 'sip' | 'dead' | 'bluff' | 'heat' | 'zen' | 'shade';
export interface Pub { id: PubId; name: string; /** 店のようすと、さそいの言葉 */ scene: string; call: string; win: string; lose: string }
const p = (id: PubId, name: string, scene: string, call: string, win: string, lose: string): Pub => ({ id, name, scene, call, win, lose });
export const PUB: Record<string, Pub> = {
  fort: p('arm', '腕相撲', '大きな樽をかこんで、傭兵たちが腕をまくっている。負けた者は、知っていることを1つ話す決まりだ。', '樽にひじをつく', '男は腕をさすりながら、声を落とした。', 'ひじをさすりながら、あなたは樽を下りた。'),
  ferry: p('ear', '聞き耳', '霧が店の中まで入りこみ、となりの卓の顔も見えない。声だけが、とぎれとぎれに届く。', '声に耳をすます', 'ばらばらの声が、1つの話につながった。', '話は、霧の中で混ざってしまった。'),
  forest: p('sap', '樹液の一杯', '熊のバウが、からの器を置いた。「客が自分で混ぜる。わしは、飲んで耳を動かすだけだ」', '樹液を選ぶ', 'バウは目を細め、同じものを水筒にいっぱいつめてくれた。', 'バウは、ゆっくりと外へ出ていき、しばらく帰ってこなかった。'),
  port: p('card', '猫の札', '双子の給仕が、裏向きの札を山につむ。「めくるほど、もうかる」「同じ猫が出るまでは」', '1枚目をめくる', '「引きぎわの、いいお客」「きらいだね」', '「また来てね」「お金を持って」'),
  mine: p('prop', '支柱抜き', '卓の上に、坑道の小さな模型。つるはしのモーナが言う。「崩さずに、何本抜ける? 坑夫の度胸と、算数だよ」', '支柱に手をかける', 'モーナは模型の床板をはずし、下から古い図面を出した。', '天井は、とてもいい音で落ちた。'),
  gate: p('pass', '手形改め', '元衛兵のダリオが、古い手形を束で出してきた。「おれが見のがした4人だ。あんたなら、気づいたかね」', '1枚目を見る', '「……おれより、いい目だ。なら、この話も本物かどうか、わかるな」', '「はは。おれと同じところで、だまされた」'),
  cathedral: p('sin', '告解の小部屋', '店のすみに、教会から払い下げた告解の小部屋がある。ペトロが手まねきした。「今夜は、あんたが聞く番だ」', '小窓の前に座る', '', ''),
  castle: p('cups', '3つの杯', 'セレナが、音もなく杯を並べた。「毒は1つも入っていません。……眠るものなら、いくつか」', '札を読む', '「お見事です。眠った方々の忘れ物を、おひとつ」', '目がさめると、毛布がかけてあった。'),
  whale: p('song', '骨の歌', 'オーラが、銛の柄で、あばらの骨を1本ずつ鳴らした。店が、低くうなる。「同じに、返してごらん」', '耳をすます', '最後の音に、海のほうから返事があった。', '骨が、いやそうにきしんだ。'),
  oasis: p('sip', '最後のひと口', 'ラシードが、水さしを卓のまんなかに置いた。「かわるがわる飲む。最後のひと口を飲んだ者が、今夜の払いをもつ」', '杯を出す', 'ラシードは最後のひと口を飲みほし、財布のひもをといた。', '最後のひと口は、ふしぎと、いちばんうまい。'),
  tomb: p('dead', '死者あて', 'ネフが、8つの小さな棺をならべた。「1つだけ、今夜起きています。……たたかずに、当ててください」', '棺をながめる', 'ふたが少しだけあいて、かわいた声が、ありかを1つささやいた。', '「……ちがいます」。別の棺の中から、笑い声がした。'),
  reef: p('bluff', 'ほら吹きさいころ', '船を降りたアンヌが、さいころを椀でふせた。「目の数は、2人ぶん合わせて数える。ほらを吹くのは、自由だよ」', '椀をふる', 'アンヌは大笑いして、椀の底の書きつけをくれた。', '「顔に、ぜんぶ書いてあるよ」'),
  ember: p('heat', '熱い席', '炉の前に、石の椅子が2つ。火消しのガドが、先に座っている。「沸く前に立てば、あんたの勝ち。長いほど、えらい」', '椅子に座る', 'ガドは、まっ赤な顔で立ち上がり、炉のそばの箱をあけた。', '椅子が、じゅっと鳴った。'),
  cloud: p('zen', '問答', '破戒僧のミンが、杯をさかさに置いた。「3つ聞く。答えは、あんたの言葉でいい。時間は、雲が切れるまで」', '問いを聞く', 'ミンは黙って頭を下げ、衣の下から巻物を出した。', '「よい答えだ。ちがうがな」'),
  dusk: p('shade', '影の入れかえ', 'うすい店主が、灯を4つにした。「お客さまの影は、どれでしょう。……少し、動きますよ」', '自分の影を見る', '影は、あなたの足もとへもどり、ついでに、だれかの秘密を1つ連れてきた。', '今夜は、知らない人の影で帰ることになった。'),
};
PUB.frost = p('frost', '凍った言葉', '外で言った言葉は、凍って落ちる。グンナが、ひろってきた言葉のかけらを、火のそばに広げた。「まざっちまった。つないでくれるかい」', 'かけらを並べる', '言葉がとけて、声になった。だれかが吹雪の中で言った、場所の話だ。', '言葉は水になって、床にしみこんだ。');

/** 遊びの決まり。始める前と、遊んでいる間に読める */
export interface Rule { goal: string; how: string[]; prize: string }
const r = (goal: string, how: string[], prize: string): Rule => ({ goal, how, prize });
export const RULES: Record<PubId, Rule> = {
  arm: r('3人のうち、1人でも倒せば勝ち。3人抜きをねらう', ['相手のしぐさを読んで、次の手を当てる', '押すは「ひねる」に勝つ。ひねるは「こらえる」に勝つ。こらえるは「押す」に勝つ', '勝つと腕が向こうへ1つ、負けるとこちらへ1つかたむく。先に2つかたむけたほうの勝ち', '同じしぐさは、いつも同じ手。見たしぐさは、下に書きとめられる'], '倒した人数が多いほど、よい賞金首の話が聞ける'),
  ear: r('ひそひそ話から「だれが・どこに・いつ」を聞きとる', ['3つの卓が、1度ずつ、全部で6回しゃべる', '「ひそひそ」と出た卓を押すと、その声が読める', '「去年の話だ」と打ち消された名前は、うそ', '最後に3つ聞かれるので、答えをえらぶ'], '当てた数だけ、次の冒険地の下調べが深くなる'),
  sap: r('バウの好きな3杯の並びを当てる', ['6つの樹液から3つえらんで、飲ませる。同じものを2つ入れてもよい', '◎は、種類も順番も合っている数。○は、種類だけ合っている数', '7回のうちに、◎を3つそろえれば勝ち'], '早く当てるほど、次の旅で長く効く酒がもらえる'),
  card: r('同じ猫が2枚出る前に、やめる', ['札は、6種類の猫が3枚ずつ。全部で18枚', '1枚めくるたびに、お金がたまる', '前に出たのと同じ猫が出たら負け。たまったお金は、なくなる', '「やめる」を押せば、そこまでのお金がもらえる'], 'たまったお金。5枚以上めくれば、闇市の場所も'),
  prop: r('天井を落とさずに、支柱を2本以上抜く', ['数字は、その支柱が支えている重さ', '1本抜くと、重さが半分ずつ、左右の支柱へ移る', '重さが8以上になった支柱があると、天井が落ちて負け', '支柱を押すと、移ったあとの重さが見える。もう1度押すと抜く'], '4本抜けば、いちばんよい隠し場の図面'),
  pass: r('手形と、本人の話の食いちがいを見つける', ['4人を、順に調べる', '手形の4つの行と、下の「本人の話」をくらべる', '話と合わない行があれば、その行を押す', 'ぜんぶ合っていれば「通す」を押す'], '2人以上見ぬけば勝ち。よその街の相場が聞ける'),
  sin: r('告解を聞いて、ひとこと返す', ['3つの返事から、1つえらぶ', '勝ち負けはない。返事で、もらえる物が変わる', '相手がその後どうなったかは、次に来た日にわかる'], '返事ごとにちがう'),
  cups: r('眠り薬の入っていない杯を、3度つづけて当てる', ['安全な杯は、いつも1つだけ', '杯の札には、本当の札と、うその札がある', '本当の札が何枚かは、セレナが教えてくれる。その数に合う杯をえらぶ'], '当てた回数が多いほど、よい武具か防具'),
  frost: r('ばらばらの文字を、もとの言葉にもどす', ['上の手がかりから、言葉を考える', '文字を、はじめの1字から順に押す', '3つの言葉をもどせば勝ち。7回まちがえると、火が消えて負け'], 'まちがいが少ないほど、多くの場所がわかる'),
  song: r('骨が鳴った順番を、そのまま返す', ['光った骨と、音の順番をおぼえる', '「返す番」になったら、同じ順に骨を押す', '3つ、5つ、7つと長くなる。まちがえると、そこで終わり'], '2つ返せばスキルブック、1つなら熟練'),
  sip: r('最後の1口を、相手に飲ませる', ['水さしの水を、かわりばんこに飲む', '1度に飲む口数は、決められた数までなら自由', '最後の1口を飲んだほうが負け'], 'お金と、よその街の相場'),
  dead: r('起きているミイラを1体、当てる', ['ネフに、帽子・猫・手・口・杖のことを聞く', '答えに合わないミイラは、暗くなる', '1体えらんで、ふたをあける。当たれば勝ち'], '聞いた数が少ないほど、よい伝説の手がかり'),
  bluff: r('うそを見ぬいて、先に2回勝つ', ['さいころは、あなたが4つ、アンヌが4つ。全部で8つ', '「3の目が2つ」のように、8つの中にある数を言い合う。前より大きく言わなければならない', '多すぎると思ったら「うそだ」。椀をあけて数える', '言った数だけ本当にあれば、言ったほうの勝ち。足りなければ「うそだ」のほうの勝ち'], 'この街の特産品。2回とも勝てば、賞金首の話も'),
  heat: r('ガドより長く座り、石が沸く前に立つ', ['石は、だんだん熱くなる。下の目盛りと、石の色でわかる', 'ガドより先に立つと負け。ガドが立ったあとに「立つ」を押せば勝ち', '沸くまで座っていると負け。沸く時は、毎回ちがう'], '長く座るほど、鍛える素材が増える'),
  zen: r('なぞなぞを3つ解く', ['ミンの問いが指している物を考える', '答えを、ひとことで書く。ひらがなでもよい', 'わからなければ「黙っている」で次へ進む'], '当てた数だけ、腕がみがかれる'),
  shade: r('自分の影を、見うしなわない', ['はじめに光るのが、自分の影', '4つの影が、場所を入れかえる。目で追う', '止まったら、自分の影を押す。3回つづけて当てる'], '当てた回数が多いほど、闇市の品がよくなる'),
};

/* ───── 腕相撲 ───── */
export type Arm = 'push' | 'hold' | 'twist'; export const ARMS: [Arm, string][] = [['push', '押す'], ['hold', 'こらえる'], ['twist', 'ひねる']];
/** 相手が次に出す手と、そのしぐさ。push には hold、hold には twist、twist には push で勝つ */
export const armWins = (me: Arm, foe: Arm) => (me === foe ? 0 : (foe === 'push' && me === 'hold') || (foe === 'hold' && me === 'twist') || (foe === 'twist' && me === 'push') ? 1 : -1);
export const RIVALS: { name: string; say: string; tell: Record<Arm, string[]> }[] = [
  { name: '大声のボルク', say: '「小細工はなしだ!」', tell: { push: ['大きく息を吸った', '歯を食いしばった'], hold: ['足を踏んばった', '息を止めた'], twist: ['手首がむずむずしている', '指をにぎり直した'] } },
  { name: 'あまのじゃくのヘルガ', say: '「あたしは、いつも逆さ」', tell: { push: ['足を踏んばって見せた', '「もう、動けないねえ」'], hold: ['指をにぎり直して見せた', '「ひねろうかな」と言った'], twist: ['大きく息を吸って見せた', '「押すよ」と言った'] } },
  { name: '老兵のグスタフ', say: '老兵は、あなたの目だけを見ている。', tell: { push: ['ひげが、ぴくりと上がった', '右の眉が上がった'], hold: ['まばたきが止まった', '肩が1寸下がった'], twist: ['目が、手首に落ちた', '口のはしが笑った'] } },
];
export const armTurn = (i: number): { move: Arm; tell: string } => { const move = pick(ARMS)[0]; return { move, tell: pick(RIVALS[i]!.tell[move]) }; };

/* ───── 聞き耳 ───── */
const WHOS = ['密輸屋の姉', '灯台守り', '片目の船長', '坊主の兄弟', '赤い帽子の男']; const WHERES = ['桟橋の下', '3番目の樽', '沈んだ鐘の中', '舟小屋の屋根', '墓地の井戸']; const WHENS = ['引き潮のとき', '鐘が2つ鳴ったら', '月がかくれたら', '夜明け前', '市の日の朝'];
const CHAT = ['……それで、うちの猫がね', '……もう1杯。いや、半分', '……この霧じゃ、帰れんな', '……足をふむな、足を', '……いい魚だったよ、あれは', '（笑い声）', '（いすを引く音）', '……そうは言うけどねえ'];
export interface EarGame { asks: { q: string; list: string[]; ans: string }[]; /** 拍ごとの、3つの卓の声 */ beats: string[][] }
export function earGame(): EarGame {
  const asks = ([['だれが', WHOS], ['どこに', WHERES], ['いつ', WHENS]] as const).map(([q, l]) => { const list = shuffle([...l]).slice(0, 4); return { q, list, ans: pick(list) }; }); const beats = Array.from({ length: 6 }, () => [0, 1, 2].map(() => pick(CHAT))); const [w, p2, t] = asks as [EarGame['asks'][0], EarGame['asks'][0], EarGame['asks'][0]];
  const says = [[`「隠したのは、${w.ans}だってよ」`, `「${w.ans}が? まさか」`], [`「……${p2.ans}だ。まちがいない」`, `「${p2.ans}なんて、だれも見ないさ」`], [`「取りに行くなら、${t.ans}だ」`, `「${t.ans}か。早いな」`]]; const fake = [w, p2, t].map((a) => a.list.find((x) => x !== a.ans)!);
  // 大事な声は、同じ拍に1つずつ。うその声は、すぐに取り消される
  const at = shuffle([0, 1, 2, 3, 4, 5]); const desk = shuffle([0, 1, 2]); [0, 1, 2].forEach((i) => { beats[at[i]!]![desk[i]!] = says[i]![0]!; beats[at[i + 3]!]![desk[i]!] = says[i]![1]!; }); const i = irand(0, 2); const b = beats[at[(i + 1) % 3]!]!; const d = [0, 1, 2].find((x) => CHAT.includes(b[x]!))!; b[d] = `「${fake[i]}? いや、それは去年の話だ」`; return { asks, beats };
}

/* ───── 樹液 ───── */
export const SAPS = [{ id: 'honey', name: '蜜', color: '#f0b83c' }, { id: 'pine', name: '松', color: '#5f9a58' }, { id: 'berry', name: '赤い実', color: '#cf4a4a' }, { id: 'birch', name: '白樺', color: '#e6ddc8' }, { id: 'night', name: '夜の木', color: '#5a5a9c' }, { id: 'rust', name: '鉄の木', color: '#a8643c' }] as const;
export const sapGoal = () => [0, 1, 2].map(() => irand(0, SAPS.length - 1));
/** 位置まで合った数（耳）と、種類だけ合った数（鼻） */
export function sapTaste(goal: number[], mix: number[]): { ear: number; nose: number } { const ear = goal.filter((x, i) => x === mix[i]).length; const all = SAPS.reduce((n, _, k) => n + Math.min(goal.filter((x) => x === k).length, mix.filter((x) => x === k).length), 0); return { ear, nose: all - ear }; }
const BREW: [string, string, number][] = [['feast', '蜜の樹液酒', 3], ['hide', '松葉の樹液酒', 10], ['beast', '赤い実の樹液酒', 2], ['guard', '白樺の樹液酒', 3], ['torch', '夜の木の樹液酒', 14], ['snare', '鉄の木の樹液酒', 2]];

/* ───── 猫の札 ───── */
export const CATS = ['黒猫', '三毛', '白猫', 'とら猫', '灰猫', '片目の猫'] as const; export const catDeck = () => shuffle(CATS.flatMap((_, i) => [1, 2, 3].map((n) => ({ cat: i, n }))));

/* ───── 支柱抜き ───── */
export const PROP_MAX = 7;
/** i を抜くと、重さが左右の近い柱へ移る。どこかが PROP_MAX をこえたら、崩れる */
export function pull(load: (number | null)[], i: number): { load: (number | null)[]; fall: boolean } { const out = [...load]; const w = out[i]!; out[i] = null; let l = i - 1; while (l >= 0 && out[l] === null) l--; let r = i + 1; while (r < out.length && out[r] === null) r++; const L = l >= 0; const R = r < out.length; if (!L && !R) return { load: out, fall: true }; if (L && R) { out[l] = out[l]! + Math.ceil(w / 2); out[r] = out[r]! + Math.floor(w / 2); } else if (L) out[l] = out[l]! + w; else out[r] = out[r]! + w; return { load: out, fall: out.some((x) => x !== null && x > PROP_MAX) }; }
export function bestPull(load: (number | null)[]): number { let best = 0; load.forEach((x, i) => { if (x === null) return; const r = pull(load, i); if (!r.fall) best = Math.max(best, 1 + bestPull(r.load)); }); return best; }
export function propGame(): { load: number[]; best: number } { for (let i = 0; i < 400; i++) { const load = Array.from({ length: 7 }, () => irand(1, 4)); const best = bestPull(load); if (best === 4 || best === 5) return { load, best }; } return { load: [2, 1, 3, 1, 2, 3, 2], best: bestPull([2, 1, 3, 1, 2, 3, 2]) }; }

/* ───── 手形改め ───── */
export interface Pass { name: string; fields: [string, string][]; talk: string; /** まちがっている行。無ければ -1 */ bad: number }
const NAMES = ['ゲルト', 'マルタ', 'オスカー', 'ビルギット', 'テオ', 'ヨハンナ', 'カスパル', 'リーゼ', 'フーゴ', 'アンネ']; const JOB: [string, string, string][] = [['粉ひき', '朝から晩まで、粉まみれでして', '指が染料で青いのは、かんべんしてください'], ['染めもの屋', '指が青いのは、仕事がらでして', 'この白い粉は、ええ、小麦です'], ['漁師', '潮の匂いが、しみついてましてね', '煙突の中は、せまくて'], ['煙突そうじ', '黒いのは、すすです。すぐ落ちます', '網が、よくからまりましてね'], ['鈴作り', '歩くと鳴るのは、売り物です', '馬に蹄鉄をはかせるのが、わたしの仕事で'], ['蹄鉄打ち', 'この火ぶくれは、蹄鉄の火でして', '鈴の音色には、うるさいんです']];
const GOODS = ['樽', '布の包み', '木箱', '麻袋']; const NUM = ['2つ', '3つ', '4つ', '5つ']; const DAYS = ['おととい', '昨日', '今朝']; const LEGS = ['馬車', '徒歩', 'ろば']; const LEG_SAY: Record<string, string> = { 馬車: '車輪が、ひとつ鳴くもので', 徒歩: 'ずっと歩きで、足が棒です', ろば: 'ろばのやつが、動かなくて' };
export function passGame(): Pass[] {
  const names = shuffle([...NAMES]); const flaws = shuffle([0, 1, 2, 3, -1]).slice(0, 4);
  return flaws.map((bad, i) => { const [job, yes, no] = pick(JOB); const good = pick(GOODS); const num = pick(NUM); const day = pick(DAYS); const leg = pick(LEGS); const other = <T,>(l: readonly T[], x: T) => pick(l.filter((y) => y !== x)); const fields: [string, string][] = [['仕事', job], ['荷', `${good} ${num}`], ['出た日', day], ['足', leg]]; const say = [bad === 0 ? no : yes, `荷は、この${good}が${bad === 1 ? other(NUM, num) : num}です`, `${bad === 2 ? other(DAYS, day) : day}出たばかりで`, LEG_SAY[bad === 3 ? other(LEGS, leg) : leg]!]; return { name: names[i]!, fields, talk: `「${shuffle(say).join('。')}。」`, bad }; });
}

/* ───── 告解 ───── */
/** 聞いた告解と、3つの言葉。返事は、次に来たときに届く */
export interface Sin { text: string; say: [string, Deal, string][] }
export const SINS: Sin[] = [
  { text: '「鐘つきの綱を切ったのは、わたしです。あの音で、赤ん坊が泣くもので」', say: [['子守歌のかわりに、鐘の鳴る時刻を教える', { trust: 10 }, '赤ん坊は、鐘より先に起きるようになった。いまでは、あの子が街の時計だ。'], ['綱を、自分の手で編み直せと言う', { item: ['rope', 3] }, '編み直した綱は、前のより太い。鐘は、少しやわらかい音になった。'], ['切れた綱のほうを買いとる', { gold: 40, clue: true }, '綱のしんに、古い祈りの文が編みこんであった。']] },
  { text: '「兄の財布から、毎週1枚ずつぬいています。……兄は、毎週1枚多く入れてくるんです」', say: [['だまって、つづけろと言う', { gold: 90 }, '兄弟は、いまもつづけている。財布は、2人のものになったらしい。'], ['来週は、1枚入れておけと言う', { trust: 12 }, '兄は、財布をのぞいて、ひと晩泣いたそうだ。'], ['兄のほうを呼んでこさせる', { clue: true, trust: 4 }, '兄も、同じ窓で告解した。「弟が、気づいていないといいのですが」']] },
  { text: '「墓の花を、毎朝となりの墓へ移しています。うちの人の墓より、立派なもので」', say: [['花の種を買って渡す', { trust: 10 }, '墓地の半分が、花畑になった。どれがだれの花か、もうわからない。'], ['となりの墓の主を調べる', { lair: true }, '立派な墓の主は、まだ生きていた。花を見て、あわてて逃げたそうだ。'], ['旦那さんの話を聞く', { drill: 2, clue: true }, 'それから毎朝、旦那さんの話をしに来る。花は、もう移していない。']] },
  { text: '「聖水を、井戸の水で薄めて売りました。……いえ、逆です。ぜんぶ井戸の水でした」', say: [['井戸のほうを清めに行く', { item: ['elixir', 1] }, 'あの井戸の水は、ほんとうに効くと評判になってしまった。'], ['もうけを吐き出させる', { gold: 130 }, '商人は、今度は「ただの水」と書いて売っている。よく売れている。'], ['売り先の名を聞く', { hunt: true }, '水を100本も買った男は、手配書の男だった。']] },
  { text: '「竜を見たと、うそをつきました。次の日、ほんとうに出ました」', say: [['次は、竜が帰ったと言えと教える', { trust: 10 }, '竜は、ほんとうに帰った。本人が、いちばんおどろいている。'], ['どこで見たのか聞く', { tip: 4 }, 'うその場所と、ほんとうの場所が、3歩しかちがわなかった。'], ['宝の話もしてみろと言う', { lair: true }, '次の日、ほんとうに出た。うちの庭から、だそうだ。']] },
  { text: '「遺言を、書きかえました。猫に、ぜんぶやると」', say: [['猫の世話をしろと言う', { gold: 110 }, '猫は長生きで、屋敷はりっぱな猫の宿になった。'], ['もとの遺言を読む', { clue: true, trust: 4 }, '元の遺言にも「ぜんぶ猫に」と書いてあった。字まで、そっくりに。'], ['猫にあやまりに行く', { flask: ['beast', '相続した猫', 3] }, '猫は許したらしい。いまは、ひざの上で寝ている。']] },
  { text: '「わたしは、ほんとうは懺悔することがないのです。それが、はずかしくて」', say: [['いっしょに1つ、悪さをする', { gold: 60, drill: 1 }, '司祭の帽子は、まだ鐘楼のてっぺんにある。'], ['それを懺悔として聞きとどける', { trust: 14 }, '足どりが、ずいぶん軽くなった。次の週、ほんとうの懺悔を持ってきたそうだ。'], ['なぜここへ来たのか聞く', { clue: true }, '話し相手がほしかっただけ、と小さな声で言った。いまは、隣の席の常連だ。']] },
  { text: '「戦場で、敵の兵に水をやりました。その兵が、次の朝、うちの隊長を……」', say: [['水のことだけを、ほめる', { trust: 12 }, '同じ水筒を持った老兵が、街をたずねてきた。2人は、長いこと黙って飲んでいた。'], ['隊長の墓へ行けと言う', { item: ['salve', 2], clue: true }, '隊長の墓に、敵国の花がそなえてあった。先に、だれかが来ていたらしい。'], ['その兵の顔を聞く', { hunt: true }, '似顔絵は、いちばん新しい手配書に重なった。']] },
];
export const sinOf = (g: Game) => { const o = SINS.map((_, i) => i).filter((i) => ![0, 1, 2].some((k) => g.told[`sin:${i}:${k}`])); return hashPick(o.length ? o : SINS.map((_, i) => i), `${g.seed}:${g.day}:sin`); };
/** 前に聞いた告解の、その後。1度だけ読める */
export function sinNews(g: Game): string | null { const k = Object.keys(g.told).find((x) => x.startsWith('sin:') && !g.told[`seen:${x}`]); if (!k || g.told[`sinday:${g.day}`]) return null; const [, i, n] = k.split(':'); const s = SINS[Number(i)]?.say[Number(n)]; if (!s) return null; g.told[`seen:${k}`] = true; return s[2]; }

/* ───── 3つの杯 ───── */
export interface CupGame { says: string[]; /** 札ごとに、本当かどうか */ real: boolean[]; /** 札のうち、本当のことが書いてある数 */ truth: number; ans: number }
const ORD = ['左', 'まんなか', '右']; const ORD4 = ['1番目', '2番目', '3番目', '4番目'];
/** 札を読めば、安全な杯が1つに決まる問題をつくる */
export function cupGame(n: 3 | 4): CupGame {
  const nm = n === 3 ? ORD : ORD4; type S = { t: string; ok: (a: number) => boolean }; const make = (i: number): S => { const j = irand(0, n - 1); const r = rndKind(); return r === 0 ? { t: 'この杯は、安全', ok: (a) => a === i } : r === 1 ? { t: 'この杯は、眠る', ok: (a) => a !== i } : r === 2 ? { t: `${nm[j]}は、安全`, ok: (a) => a === j } : r === 3 ? { t: `${nm[j]}は、眠る`, ok: (a) => a !== j } : { t: '安全な杯は、わたしのとなり', ok: (a) => Math.abs(a - i) === 1 }; };
  for (let t = 0; t < 900; t++) { const s = Array.from({ length: n }, (_, i) => make(i)); if (new Set(s.map((x) => x.t)).size < n - 1) continue; const truth = irand(1, n - 1); const fit = Array.from({ length: n }, (_, a) => a).filter((a) => s.filter((x) => x.ok(a)).length === truth); if (fit.length === 1) return { says: s.map((x) => x.t), real: s.map((x) => x.ok(fit[0]!)), truth, ans: fit[0]! }; }
  return { says: ['この杯は、安全', 'この杯は、眠る', '左は、眠る'], real: [false, false, true], truth: 1, ans: 1 };
}
const rndKind = () => irand(0, 4);

/* ───── 凍った言葉 ───── */
const ICE: [string, string][] = [['ゆきうさぎ', '足あとだけが、夜に増える'], ['しもばしら', '朝の土が、背のびをした'], ['こおりみち', '急ぐ者から、ころぶ'], ['ほしあかり', '月のない晩の、わずかな銀'], ['ふゆごもり', '熊の、いちばん得意なこと'], ['しろぎつね', '魚の半分は、これのもの'], ['ひだまり', '猫と年よりが、とりあう'], ['つららおと', '屋根が、歯を鳴らしている'], ['わたりどり', '南から、うわさを持ってくる'], ['いろりび', '昔話は、ここから始まる'], ['はるいちばん', '雪だるまが、いちばんきらう'], ['かんじき', '雪の上を、歩くための足'], ['そりあそび', '登るのは長く、下りるのは短い'], ['ゆきおんな', '戸をあけてはいけない、と言われた'], ['けがわ', '熊から借りたまま、返していない']];
export const iceGame = () => shuffle([...ICE]).slice(0, 3).map(([word, hint]) => { const o = [...word]; let mix = shuffle([...o]); for (let i = 0; i < 9 && mix.join('') === word; i++) mix = shuffle([...o]); return { word, hint, mix }; });

/* ───── 最後のひと口 ───── */
export const sipGame = () => { const most = irand(2, 4); return { most, left: irand(13, 19) }; };
/** ラシードの手。勝てる手があれば、たいていそれを選ぶ */
export function sipMove(left: number, most: number): number { const best = (left - 1) % (most + 1); return best > 0 && chance(0.85) ? best : clamp(irand(1, most), 1, left); }

/* ───── 死者あて ───── */
export interface Mummy { traits: boolean[] } export const TRAITS: [string, string, string][] = [['帽子', '金の帽子', '青い帽子'], ['猫', '猫がいる', '猫はいない'], ['手', '手を組む', '手をのばす'], ['口', '笑っている', 'むすっとしている'], ['杖', '杖がある', '杖はない']];
export function deadGame(): { list: Mummy[]; ans: number } { for (let t = 0; t < 500; t++) { const list = Array.from({ length: 8 }, () => ({ traits: TRAITS.map(() => chance(0.45)) })); if (new Set(list.map((m) => m.traits.join())).size === 8) return { list, ans: irand(0, 7) }; } return { list: Array.from({ length: 8 }, (_, i) => ({ traits: [0, 1, 2, 3, 4].map((k) => !!((i >> (k % 3)) & 1)) })), ans: irand(0, 7) }; }

/* ───── ほら吹きさいころ ───── */
export interface Bid { n: number; face: number } export const dice = (n = 4) => Array.from({ length: n }, () => irand(1, 6)).sort((a, b) => a - b);
export const countOf = (a: number[], b: number[], face: number) => [...a, ...b].filter((x) => x === face).length;
/** 前より大きい宣言。数が多いか、同じ数で目が大きい */
export const over = (a: Bid, b: Bid | null) => !b || a.n > b.n || (a.n === b.n && a.face > b.face);
/** アンヌの番。null なら「うそだ」と言う */
export function annBid(hand: number[], last: Bid | null): Bid | null {
  const mine = (f: number) => hand.filter((x) => x === f).length; const want = (b: Bid) => b.n - mine(b.face); if (last && want(last) >= 3) return null; if (last && want(last) === 2 && chance(0.55)) return null;
  const all: Bid[] = []; for (let n = 1; n <= 8; n++) for (let face = 1; face <= 6; face++) if (over({ n, face }, last)) all.push({ n, face }); const safe = all.filter((b) => want(b) <= 1 && b.n <= (last?.n ?? 1) + 1); if (safe.length && chance(0.8)) return pick(safe.slice(0, 4)); return last && chance(0.5) ? null : all[irand(0, Math.min(2, all.length - 1))] ?? null;
}

/* ───── 問答 ───── */
export const ZEN: [string, RegExp, string][] = [
  ['「朝は長く、昼に短く、夕べにまた長い。夜は、どこへ行く」', /影|かげ|カゲ/, '影'], ['「口はあるが食わず、寝床はあるが寝ない。走るが、足はない」', /川|かわ|河/, '川'], ['「分ければ分けるほど、増えるものは」', /喜|幸|よろこ|しあわ|笑|うわさ|噂|穴|火|愛|知識/, 'よろこび'], ['「持ち主より、ほかの者のほうがよく使う、あんたの物は」', /名前|なまえ|名/, '名前'],
  ['「ぬれるほど、よく乾かすものは」', /布|手ぬぐい|手拭|タオル|ふきん|雑巾|ぞうきん/, '手ぬぐい'], ['「進むほど、後ろに残していくものは」', /足あと|足跡|あしあと|道|過去|思い出/, '足あと'], ['「だれにでも来るのに、だれも会えたことがないものは」', /明日|あした|あす|未来/, '明日'], ['「口に出したとたん、こわれるものは」', /静|沈黙|しずけさ|ちんもく|秘密|ひみつ|内緒/, '静けさ'],
  ['「食わせれば生き、飲ませれば死ぬものは」', /火|炎|ほのお|焚/, '火'], ['「海も山も街もあるのに、水も木も家もない所は」', /地図|ちず|絵/, '地図'], ['「取れば取るほど、大きくなるものは」', /穴|あな|年|とし|歳/, '穴'], ['「話せるが、自分からは話さない。山に住む」', /こだま|やまびこ|山彦|木霊|反響/, 'こだま'],
  ['「1度しか生まれないのに、毎月死にかけるものは」', /月|つき/, '月'], ['「のぞけば、いつも自分がじゃまをしているものは」', /鏡|かがみ|水面|井戸/, '鏡'], ['「頭も尾もあるのに、体のないものは」', /コイン|硬貨|銭|お金|金貨|銀貨|貨幣/, 'コイン'], ['「歯はあっても、かみつかないものは」', /櫛|くし|のこ|鋸|歯車/, '櫛'],
  ['「あんたが食べるために買うのに、けっして食べないものは」', /皿|さら|匙|さじ|スプーン|フォーク|箸|器|鍋|椀/, '皿'], ['「翼がないのに飛び、目がないのに泣くものは」', /雲|くも|雨雲/, '雲'],
];
export const zenGame = (g: Game) => { const k = (g.day * 3) % ZEN.length; const o = [...ZEN].sort((a, b) => hashNum(`${g.seed}${a[2]}`) - hashNum(`${g.seed}${b[2]}`)); return [0, 1, 2].map((i) => o[(k + i) % o.length]!); };
const hashNum = (s: string) => { let h = 7; for (const ch of s) h = (h * 31 + ch.codePointAt(0)!) % 1000003; return h; };

/* ───── 勝負のあと ───── */
export const played = (g: Game) => nightOf(g).acts.includes('play');
const stamp = (g: Game, s: string) => { const n = nightOf(g); g.inn[g.at] = { ...n, acts: [...new Set([...n.acts, s])] }; };
/** 席についたら、その日の勝負は始まっている */
export const sit = (g: Game) => stamp(g, 'play');
/** 負けた日は、1杯おごれば、もう1度だけ遊べる */
export const canRetry = (g: Game) => nightOf(g).acts.includes('lost') && !nightOf(g).acts.includes('again');
export function retry(g: Game): boolean { const n = drinkCost(g); if (!canRetry(g) || g.gold < n) return false; g.gold -= n; stamp(g, 'again'); return true; }
export interface PubEnd { v: number; got: Got[]; up: string | null }
/** 結果を受け取る。score は0から3。話術が高いほど、同じ勝ちでも値打ちのある話になる */
export function endPub(g: Game, score: number, rank: number, main?: Tale, extra: { brew?: number; pot?: number; sin?: [number, number] } = {}): PubEnd {
  sit(g); if (score <= 0 && !extra.sin) stamp(g, 'lost'); const id = PUB[g.at]!.id; const up = train(g, score >= 3 ? 'great' : score > 0 ? 'good' : 'miss'); const at = g.at;
  if (extra.sin) { const [i, k] = extra.sin; g.told[`sin:${i}:${k}`] = true; for (const x of Object.keys(g.told)) if (x.startsWith('sinday:')) delete g.told[x]; g.told[`sinday:${g.day}`] = true; return { v: 0, got: giveGift(g, at, SINS[i]!.say[k]![1], rank, main), up }; }
  if (score <= 0) return { v: 0, got: [], up }; const v = valueAt(talkOf(g), score - 1); const gift = (x: Deal) => giveGift(g, at, x, rank, main); const got: Got[] = [];
  switch (id) {
    case 'arm': got.push(tell(g, 'hunt', v)); break;
    case 'ear': got.push(tell(g, 'scout', v, main)); if (score >= 3) got.push(...gift({ wild: 1 })); break;
    case 'sap': { const b = BREW[extra.brew ?? 0]!; got.push(pocket(g, [b[0], b[1], Math.round(b[2] * (0.7 + v * 0.15))])); break; }
    case 'card': got.push(...gift({ gold: extra.pot ?? 40 })); if (score >= 3) got.push(tell(g, 'den', v)); break;
    case 'prop': got.push(tell(g, 'lair', v)); break;
    case 'pass': got.push(...(canTrade(g) ? [tell(g, 'trade', v)] : gift({ gold: 30 + v * 20 }))); if (score >= 3) got.push(...gift({ trust: 10 })); break;
    case 'cups': got.push(gearGift(g, v)); break;
    case 'frost': got.push(...gift({ wild: score })); break;
    case 'song': got.push(...gift(score >= 2 ? { book: pick(['focus', 'swift', 'lore', 'swim', 'water', 'aid'] as const) } : { drill: 2 })); break;
    case 'sip': got.push(...gift({ gold: 50 + v * 22, ...(canTrade(g) ? { trade: true } : {}) })); break;
    case 'dead': got.push(tell(g, 'myth', v)); break;
    case 'bluff': got.push(...gift({ ware: [TOWN[at]!.ware, score] }), ...(score >= 2 ? [tell(g, 'hunt', v)] : [])); break;
    case 'heat': { const o = partsOn(g); const k = pick(o.length ? o : OWN_PARTS); const c = 1 + score; addPart(g, k, c); got.push({ tag: '素材', name: `${PARTS.find((x) => x.id === k)!.name}×${c}` }); if (score >= 3) got.push(...gift({ mote: v })); break; }
    case 'zen': got.push(...gift(score >= 3 ? { drill: 3, item: ['orb', 1] } : { drill: 1 + score })); break;
    case 'shade': got.push(tell(g, 'den', v)); break;
    case 'sin': break;
  }
  return { v, got, up };
}

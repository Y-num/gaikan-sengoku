/** 新しい仕組みとの出会い。街に着いたときの、短い出来事として見せる */
import type { Game, Line } from '../saga/types';
import { KEEPERS } from '../saga/fair';
import { INNS } from '../saga/tavern';
import { isGlass } from '../saga/dark';
import { known, learned, knownAll, nextVeil, reveal, type Veil } from '../saga/unveil';
import { sfx } from '../audio/sfx';
import { bump, keep, talk, toast, ui } from './store';
import { trace } from './fame';

interface Scene { title: string; lines: (g: Game) => Line[]; /** そのあとに出す知らせ */ tell: string }
const n = (text: string): Line => [null, text]; const shop = (g: Game) => KEEPERS[g.at]![0].name; const smith = (g: Game) => KEEPERS[g.at]![1].name; const host = (g: Game) => INNS[g.at]!.host;
const SCENES: Partial<Record<Veil, Scene>> = {
  board: { title: '貼り紙', tell: '酒場の「掲示板」が見られるようになった', lines: (g) => [n(`酒場の壁に、釘で打たれた紙が何枚もゆれている。`), n(`${host(g)}「困りごとの貼り紙さ。片づけてくれるなら、はがして持っていきな。礼は出る」`)] },
  forge: { title: '火のそばで', tell: '鍛冶で、武具を鍛えられるようになった', lines: (g) => [n(`${smith(g)}は、あなたの武器を取りあげて、光にかざした。`), n('「だいぶ手になじんできたな。こうなった刃は、素材を食わせてやれば化ける。何を食わせるかで、育ち方もちがう」')] },
  book: { title: '棚のいちばん下', tell: '店に「本」が並ぶようになった', lines: (g) => [n(`${shop(g)}が、ほこりをかぶった本の束を、どさりと台に置いた。`), n('「旅に慣れた客にしか見せない品でね。読んだだけで、手が覚える。……全部がそうとは言わないけど」')] },
  maker: { title: '旅の道づれ', tell: 'メインメニューの「仲間」で、仲間をつくれるようになった', lines: (g) => [n('酒場の戸口に、荷物ひとつの若者が立っている。うわさを聞いて、あなたたちを待っていたらしい。'), n(`${host(g)}「この街道じゃ、もう名が売れはじめてるよ。ついて来たがるやつは、これからも出てくるだろうね」`)] },
  wares: { title: '荷車のきしむ音', tell: '店で「特産品」を売り買いできるようになった', lines: (g) => [n('店の裏に荷車が止まり、見たことのない木箱が下ろされていく。'), n(`${shop(g)}「ところ変われば値も変わる。安い街で積んで、高い街で下ろす。足の速い人には、いい商売だよ」`)] },
  path: { title: '眠れない夜', tell: '仲間の画面で「物語」が見られるようになった', lines: () => [n('夜ふけ、仲間のひとりが、消えかけた火の前に座っていた。'), n('「……昔の話だ。まだ、終わっていない話でもある」。それきり口を閉じたが、だれにでも、置いてきた街があるらしい。')] },
  mage: { title: '青い煙', tell: '酒場の「街の人」で、術士と話せるようになった', lines: (g) => [n(`${host(g)}の店のすみで、杯から青い煙が立ちのぼっている。飲んでいるのは、指先のこげた客だ。`), n('「魔法は生まれつきだと思っていたかい。塔の者は、あれを机の上でつくるんだよ」')] },
  deep: { title: '底のない穴', tell: '旅立つ先に「百層の迷宮」が加わった', lines: (g) => [n('酒場に担ぎこまれた男が、うわごとをくり返している。「まだ下がある。まだ、下が」'), n(`${host(g)}「あの穴から帰ってきただけ、ましなほうさ。入るたびに、中の道が変わるんだとさ。……行く気の顔をしてるね」`)] },
  melt: { title: 'とける音', tell: '鍛冶で、いらない品をとかせるようになった', lines: (g) => [n(`${smith(g)}が、折れた剣を炉に放りこんだ。赤い音がして、かたちが消える。`), n('「拾い物は打てんが、とかせば素材だ。使わんのなら、置いていけ。無駄にはせん」')] },
  homes: { title: '灯のついた窓', tell: '酒場の「街の人」で、家々をたずねられるようになった', lines: () => [n('通りで子どもに袖を引かれた。「旅の人、また来たの。うち、あそこだよ」'), n('見上げると、窓の1つ1つに灯がともっている。どの灯の下にも、だれかの暮らしがある。')] },
  rune: { title: '刃に宿るもの', tell: '鍛冶で、品に魔法を付けられるようになった', lines: (g) => [n(`研究の覚え書きを落とすと、${smith(g)}が拾いあげ、最後まで読んだ。`), n('「これを、刃に彫ったらどうなる」。炉の火が、返事をするようにはぜた。')] },
  invest: { title: '帳簿と印章', tell: '店で、街に「出資」できるようになった', lines: (g) => [n(`${shop(g)}が、めずらしく奥の部屋へあなたを通した。机には、街の帳簿がひらいてある。`), n('「あんたの通ったあとは、荷がよく動く。どうだい、通るだけじゃなく、この街を育ててみないか」')] },
  bond: { title: '肩ならべて', tell: '仲間の画面に「仲」が加わった', lines: () => [n('長い道を、ずいぶんいっしょに歩いてきた。歩幅は、いつのまにかそろっている。'), n('火の番を代わるとき、ふと目が合った。旅のほかの話を、まだほとんどしていない。')] },
  brand: { title: '街のしるし', tell: '鍛冶で、街の「刻印」を押せるようになった', lines: (g) => [n(`${smith(g)}が、布にくるんだ古い鉄の印を、火のそばで温めている。`), n('「よそ者には押さん決まりだ。……まあ、もう、よそ者でもあるまい」')] },
  order: { title: 'まだない形', tell: '鍛冶で、武具を「注文」できるようになった', lines: (g) => [n(`${smith(g)}は、あなたの財布のふくらみではなく、手のひらのたこを見ていた。`), n('「棚の物じゃ、もう足りんだろう。芯だけ決めてくれ。あとは、火と相談して打つ」')] },
  vice: { title: '路地の声', tell: '街の人に、できることが増えた', lines: () => [n('路地で、すれちがいざまに財布を抜かれた。と思うと、次の角で、笑いながら返された。'), n('「腕は悪くないのに、行儀がよすぎるよ、あんた。この街には、鍵のかかってない物がいくらでもあるのに」')] },
  gem: { title: '題名のない本', tell: '塔の釜に「結晶の術」が加わった', lines: () => [n('宿の部屋に、覚えのない包みが置いてあった。開けると、題名のない本が1冊。どの頁のすみにも、細い字で「塔の者には見せるな」とある。'), n('最初の頁には、魔物の絵。次の頁には、同じ形をした、小さな石の絵。'), n('窓の外で、だれかが足早に去っていった。本は、手の中でほんのりと冷たい。')] },
};
/** 街に着いた。新しい出会いがあれば、見せる */
export async function greet() {
  const g = ui.game; if (!g || g.trip || g.run || ui.busy || ui.talk || ui.fin || ui.rite || isGlass(g, g.at)) return; if (await trace()) return; const id = nextVeil(g); const x = id && SCENES[id]; if (!id || !x) return;
  const lines = x.lines(g); reveal(g, id); keep(); sfx('page'); await talk(lines, x.title); if (ui.game !== g) return; sfx('capture'); toast(x.tell); bump();
}
/** 話や行いの中で、先に出会った */
export function meet(id: Veil) { const g = ui.game; if (!g || !reveal(g, id)) return; const x = SCENES[id]; if (x) toast(x.tell); keep(); bump(); }
export { known, knownAll, learned };
export type { Veil };

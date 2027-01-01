/** ふさがった道の越え方。川、崖、いばら、封印、門。手ごとに、ふさわしいスキルと素材がいる。1行足せば、手が1つ増える */
import type { BlockType, Cell, Game, Grade, Kind, Mat, Member, WayId } from './types';
import { BLOCK, KINDS } from './kinds';
import { ITEMS, MATS } from './goods';
import { sheetOf } from './grow';
import { neighbors } from './board';
import { isOk } from './reel';
import { nameOf } from './people';
import { gain } from './gifts';
import { addBoon, alive, call, check, hasBoon, here, hurt, mark, spendBoon, type Check, type Note } from './trip';
import { chance, clamp } from './rng';

export interface Way {
  id: WayId; on: BlockType; name: string; /** どれか1つを持つ者がいれば挑める。段0は誰でも */ needs: { k: Kind; lv: number }[]; mats: Partial<Record<Mat, number>>; gold: number; turns: number; hard: number; desc: string;
  /** うまくいったとき / 大失敗したとき */ land: string; flop: string; title: string; re: RegExp;
  /** 隊を分け、選んだ者が先に行く */ split?: boolean; /** 音で敵に気づかれる */ loud?: boolean; /** 大失敗しても傷つかない */ safe?: boolean; /** 要る人数 */ crew?: number;
}
type Extra = Partial<Pick<Way, 'mats' | 'gold' | 'turns' | 'hard' | 'split' | 'loud' | 'safe' | 'crew'>>;
/** needs は「build:1 swim:2」の形 */
const w = (id: WayId, on: BlockType, name: string, needs: string, x: Extra, desc: string, title: string, land: string, flop: string, re: RegExp): Way => ({ id, on, name, needs: needs.split(' ').map((s) => { const [k, lv] = s.split(':'); return { k: k as Kind, lv: Number(lv) }; }), mats: {}, gold: 0, turns: 1, hard: 0, ...x, desc, title, land, flop, re });
const LIST: Way[] = [
  /* 川。どの手にもスキルがいる */
  w('bridge', 'water', '橋をかける', 'build:1', { mats: { log: 2 }, turns: 2, safe: true }, '時間はかかるが、いちばん確か。しくじっても流されない', '木材で橋をかける', '丸太をならべ、くさびを打つ。最後の1人が渡っても、橋はまだそこにあった。', '橋は、できあがると同時に流れていった。', /橋/),
  w('boat', 'water', '舟を組む', 'swim:1 build:2', { mats: { log: 3 }, turns: 2 }, '渡ったあとも舟をかつぎ、次の2つの川を判定なしで渡れる', '舟を組んでこぎ出す', 'かたむきながらも、舟は舟だった。岸に着くと、皆でかつぎ上げた。', '舟は浮いた。逆さに。', /舟|船|筏|いかだ|ボート|カヌー/),
  w('rope', 'water', '隊を分けてロープを渡す', 'climb:1', { mats: { rope: 1 }, split: true }, '先に渡る者を選ぶ。岸で敵に会うと、その者だけで戦う', 'ロープをくわえて先に渡る', '向こう岸の幹にロープが結ばれた。残った者は、1人ずつロープをたぐって渡った。', 'ロープごと流された。', /縄|なわ|ロープ|綱|二手|(隊|皆|みんな|パーティー?|仲間)を?.{0,3}(分|わ)(け|か|断)|先に渡/),
  w('twin', 'water', '隊を分けて両岸から橋', 'build:1 swim:1', { mats: { log: 1 }, split: true }, '先に渡った者と、両側から組む。木材が1つで済む', '両岸から橋を組む', '両岸からのびた丸太が、まん中で出会った。1本ぶんずれていたが、誰も言わなかった。', 'まん中で、丸太どうしがすれちがった。', /両(岸|側|方|端)/),
  w('swim', 'water', '泳いで引く', 'swim:2', { hard: 1 }, '何もいらないが、全員が冷えてHPが減る', '皆を引いて泳ぎきる', '1人ずつ背につかまらせて、何度も往復した。くちびるは青いが、全員いる。', '流れに足を取られた。', /泳|およ|水に(入|はい)|歩いて渡/),
  w('float', 'water', '布で浮き袋をつくる', 'swim:1 aid:1', { mats: { cloth: 2 } }, '布に空気をつめ、つかまって渡る。冷えずに済む', '浮き袋につかまって渡る', 'ふくらませた布につかまり、足だけで進む。見た目のことは、岸で忘れることにした。', '浮き袋が、情けない音を立ててしぼんだ。', /浮き?(袋|輪|き)|うきわ|布を.{0,4}ふくらま|風船/),
  w('trunk', 'water', '丸太を1本たおす', 'heavy:1 tough:2', { mats: { log: 1 }, hard: 1, loud: true }, '早くて木材も少ない。ただし倒れる音で敵が気づく', '丸太を向こう岸へたおす', '地ひびきとともに、丸太が向こう岸へとどいた。鳥という鳥が飛び立った。', '丸太は川と同じ向きに倒れ、そのまま旅に出た。', /丸太|倒木|(木|幹)を.{0,3}(倒|たお)/),
  w('hop', 'water', '飛び石をはねて渡る', 'swift:1', { hard: 1 }, '何もいらない。先に行った者が、足場を教える', '飛び石をはねて渡る', '三つめの石は亀だった。礼を言うひまもなく、向こう岸に着いた。', '石は、すべるためにそこにあった。', /飛び石|はね(て|る)|跳|ジャンプ|石から石|飛びこ|飛び越/),
  w('ford', 'water', '浅瀬をさがす', 'lore:1', { turns: 3, safe: true }, '時間はかかるが、何もいらず安全', '流れを読んで浅瀬をさがす', '水の色が、一か所だけちがう。ひざまで濡らして、全員が渡りきった。', '浅瀬に見えたのは、空の色だった。', /浅(瀬|い)|水の色|流れを(読|見)|上流|下流|川上|川下/),
  w('arrow', 'water', 'ロープつきの矢を射る', 'bow:1', { mats: { rope: 1 } }, 'ロープを向こう岸へ射こむ。隊を分けずに渡れる', 'ロープつきの矢を対岸へ射る', '矢は、向こう岸の木の芯に立った。ロープがぴんと鳴る。', '矢だけが、身軽に飛んでいった。', /矢|弓|射/),
  w('stone', 'water', '川底をせり上げる', 'earth:1', { hard: 1 }, '土魔法で足場をつくる。その場の土の力も強まる', '土魔法で川底を上げる', '川底が背のびをした。魚たちが、迷惑そうに両わきへよけていく。', 'せり上がったのは、立っていた岸のほうだった。', /川底|土の術|(土|岩|石|砂)を.{0,4}(盛|積|上げ|置|投|なら|埋|沈)|せき止|堰/),
  w('ice', 'water', '川を凍らせる', 'water:2', { hard: 1 }, '水魔法で道をつくる。その場の水の力も強まる', '水魔法で川を凍らせる', '指先がふれた所から、白い道がのびていった。川は、流れるのを少しだけ忘れた。', '薄い所があった。落ちてから気づいた。', /凍|氷|こおら/),
  w('vine', 'water', 'つるを編ませる', 'wood:1', { hard: 1 }, '風魔法で両岸の草木を呼ぶ。大成功ならロープも1つ手に入る', '風魔法でつるの橋を編む', '両岸の根が目をさまし、つるが手をつないだ。人が渡るくらいの仲にはなったらしい。', 'つるは、橋ではなく足に巻きついた。', /つる|蔓|ツル|木の術|(草|木|根)を.{0,3}(伸|のば|育|呼|編)/),
  w('ferry', 'water', '船頭を呼ぶ', 'talk:1', { gold: 45, safe: true }, 'お金で舟を出してもらう。いちばん楽', '船頭と話をつける', '「行きは四十五、帰りはもっとだ」。帰らないと告げると、船頭は少しだけ笑った。', '「今日は休みだ」。代金だけは、休みではなかった。', /渡し(守|舟|船)|船頭|漁師|(人|誰か|だれか)に.{0,6}(頼|渡|乗せ)|お金を|銀貨/),
  /* 崖 */
  w('scale', 'cliff', '手と足で登る', 'climb:0', {}, '誰でも挑めるが、スキルのない者にはむずかしい', '崖を登る', '最後のひと指が、縁にかかった。上から見ると、たいした崖ではない。', '足場がくずれた。', /登|のぼ|よじ/),
  w('drop', 'cliff', '隊を分けてロープをたらす', 'climb:1', { mats: { rope: 1 }, split: true, hard: -1 }, '先に登った者がロープをたらす。上で敵に会うと、その者だけで戦う', '先に登ってロープをたらす', '上からロープがおりてきた。残りの者は、歩くように登った。', 'ロープが、上からぜんぶ落ちてきた。結ぶ前だった。', /縄|ロープ|綱|先に登|引き上げ|たら(す|し)/),
  w('ladder', 'cliff', 'はしごを組む', 'build:1', { mats: { log: 2 }, turns: 2, hard: -1, safe: true }, '木材と時間を使う。しくじっても落ちない', '丸太ではしごを組む', '一段ずつ、きしむ音を数えて登った。数は、足りていた。', 'はしごは、登る前に横になった。', /はしご|梯子|足場を(組|作|つく)|階段/),
  w('hook', 'cliff', 'ロープつきの矢をかける', 'bow:1', { mats: { rope: 1 } }, '崖の上へロープを射こむ', '崖の上へロープを射る', '矢が岩の割れ目をとらえた。三度引いて、三度とも動かない。', '矢は岩に当たり、まっすぐ帰ってきた。', /矢|弓|射|鉤|かぎ縄/),
  w('human', 'cliff', '人ばしごを組む', 'tough:1', { crew: 3 }, '3人以上いる。いちばん丈夫な者が下になる', '肩に立って人ばしごを組む', '肩に肩が乗り、その上の手が縁をつかんだ。下の者は、まだ何も言わない。', 'いちばん下が、くしゃみをした。', /人ばしご|人梯子|肩車|肩に|踏み台|組体操/),
  w('wedge', 'cliff', '刃をくさびにする', 'dagger:1 metal:1', { hard: 1 }, '割れ目に刃を打ちこみ、足がかりにする', '刃を打ちこんで登る', '打っては登り、抜いては打つ。刃こぼれの数だけ、空が近くなった。', '刃は岩に残り、体だけが戻ってきた。', /くさび|楔|刃を|短剣を|ナイフを|杭/),
  w('stair', 'cliff', '岩に段をつくる', 'earth:1', {}, '土魔法。その場の土の力も強まる', '土魔法で段をつくる', '岩が、すまなそうに段の形になった。', '段はできた。下り専用だった。', /土の術|段を|岩を(動|変|へこ)|削/),
  w('root', 'cliff', '根をはわせる', 'wood:1', {}, '風魔法で崖に根を張らせ、つかまって登る', '風魔法で根をはわせる', '根が崖を縫うように走る。握ると、少しだけ握り返された。', '根は、足首のほうを気に入った。', /木の術|根を|つる|蔓|ツタ|蔦/),
  w('trail', 'cliff', 'けもの道をさがす', 'lore:1', { turns: 3, safe: true }, '時間はかかるが、何もいらず安全', '回りこむ道をさがす', '岩かげに、鹿の足あと。鹿にできることは、だいたいできた。', 'けもの道は、けものの巣で終わっていた。', /けもの道|獣道|回り(道|こ)|まわり道|別の道|迂回|ほかの道/),
  /* いばら */
  w('cut', 'thorn', '切り払う', 'sword:0 heavy:0 spear:0 dagger:0', {}, '得意な武器で道をひらく', 'いばらを切り払う', '切り口から、青い匂いが立つ。道がひらけた。', 'とげが深く刺さった。', /切|斬|刈|払/),
  w('burn', 'thorn', '焼き払う', 'fire:1', { hard: -1, loud: true }, '楽だが、煙で敵に気づかれる。その場の火の力も強まる', '火魔法でいばらを焼く', 'いばらは、燃えるために待っていたかのようだった。', '風が、こちらを向いた。', /焼|燃|火/),
  w('part', 'thorn', '草木にたのむ', 'wood:1', { hard: -1 }, '風魔法でいばらをほどく。大成功ならロープも1つ手に入る', '風魔法でいばらをほどく', 'いばらが、服のすそをつまむように道をあけた。', 'いばらは、話を最後まで聞いてから断った。', /木の術|ほど(く|い)|頼|たの(む|ん)|話しかけ/),
  w('wrap', 'thorn', '布を巻いてくぐる', 'tough:0 sneak:0', { mats: { cloth: 2 } }, '布で体を守り、すき間をくぐる', '布を巻いてくぐり抜ける', '布はぼろぼろになった。中身は、ほぼ無事だ。', '布がひっかかり、まん中で動けなくなった。', /布|くぐ|かぶ(る|っ)|巻/),
  w('lay', 'thorn', '丸太で踏みつぶす', 'heavy:1 build:1', { mats: { log: 1 }, loud: true }, '丸太をたおして、その上を歩く', '丸太をたおして踏みつぶす', 'めきめきと音がして、とげの海に一本の橋ができた。', '丸太がはね返ってきた。いばらは、思ったより若い。', /丸太|踏み?(つぶ|倒)|倒して|押しつぶ/),
  w('dig', 'thorn', '下を掘る', 'earth:1 tough:1', { turns: 2, safe: true }, '根の下を通る。時間はかかるが、傷つかない', '根の下を掘り進む', '土の匂いの中を、ひとりずつ抜けた。出た所に、花が1つ咲いていた。', '掘った先も、いばらの下だった。', /掘|穴|下を/),
  w('gap', 'thorn', 'すき間を見つける', 'eye:1 lore:1', { turns: 2, safe: true }, '目をこらして、抜けられる所をさがす', 'いばらのすき間をさがす', 'しゃがむと見えた。子どもひとりぶんの道が、奥まで続いている。', 'すき間は、小鳥のためのものだった。', /すき間|隙間|抜け(道|穴)|目をこら|薄い所/),
  w('flank', 'thorn', '隊を分けて両側から切る', 'dagger:1 swift:1 sword:1 spear:1', { split: true, hard: -1 }, '身軽な者が先に抜け、向こう側からも切る', '先に抜けて両側から切る', '向こう側の刃が見えた。まん中で切っ先がふれ合い、道が通った。', '先に抜けたつもりが、まん中だった。', /両(側|方)|挟|はさ/),
  /* 封印 */
  w('decode', 'ward', '読み解く', 'lore:0', {}, '刻まれた字の順を追う', '封印を読み解く', '最後の字を声にすると、光はほっとしたように消えた。', '封印がはじけた。', /読|解読|解(く|き|い)|字を|文字/),
  w('flaw', 'ward', 'ほころびを突く', 'eye:1 trap:1', {}, '光のゆらぎから、弱い所を見つける', '封印のほころびを突く', '光が一か所だけ、まばたきをしていた。そこを指で押した。', 'ほころびに見えたのは、罠だった。', /ほころび|弱い所|弱点|仕掛け|見抜|ゆらぎ/),
  w('still', 'ward', '無心で通る', 'focus:1', { hard: 1 }, '心を空にすると、封印は人だと気づかない', '心を空にして通り抜ける', '何も考えなかった。考えなかったことも、考えなかった。', '「何も考えていない」と考えてしまった。', /無心|心を|瞑想|集中|目を(閉|つぶ|とじ)|祈/),
  w('pass', 'ward', '合言葉を当てる', 'talk:1', {}, '封印の声と問答する', '封印の声と問答する', '「誰だ」「通る者だ」。封印は少し考え、それでいいと言った。', '合言葉は、おまえの名ではなかった。', /合言葉|合い言葉|問答|話(し|す|を)|呼びかけ|答え|名乗/),
  w('smash', 'ward', '魔法で打ち破る', 'fire:1 earth:1 metal:1 water:1 wood:1', { hard: 1, loud: true }, '力ずく。音で敵に気づかれる', '魔法をぶつけて打ち破る', '光と光がぶつかり、しばらく耳が聞こえなかった。封印は、もうない。', '魔法は、来た道をそのまま帰ってきた。', /術|破(る|り|っ)|壊|ぶつけ|打ち/),
  w('slipin', 'ward', '影のすき間を抜ける', 'sneak:2 swift:2', {}, '光がまたたく一瞬に、全員を通す', '光の切れ目を抜ける', '光がまたたく。三、二、一。最後の足が抜けたとき、封印は気づきもしなかった。', '影がふたつあった。数を数えまちがえた。', /影|すき間|隙間|すり抜|一瞬|切れ目/),
  w('seals', 'ward', '隊を分けて印を押す', 'lore:1 focus:1', { split: true, hard: -1 }, '先に抜けた者と、両側の印を同時に押す', '両側の印を同時に押す', '「せえの」。声は半拍ずれたが、封印は大目に見てくれた。', '「せえの」の、「の」で押す者と、あとで押す者がいた。', /同時|両(側|方)|印を/),
  /* 門 */
  w('pick', 'gate', '錠を開ける', 'lock:0', {}, '針金で錠をさぐる', '門の錠を開ける', 'かちり。門番がいたら、いちばん聞きたくない音がした。', '仕掛け針が飛び出した。', /錠|鍵(を開|開け|穴)|針金|こじ/),
  w('bash', 'gate', '打ち破る', 'heavy:1 fist:2', { hard: -1, loud: true }, '早いが、大きな音で敵に気づかれる', '門を打ち破る', '三度めで、門は門であることをやめた。', '門はびくともせず、肩のほうが鳴った。', /破|壊|叩|たた(く|き)|殴|蹴|体当たり/),
  w('ram', 'gate', '丸太でつく', 'tough:1', { mats: { log: 1 }, crew: 2, loud: true }, '2人以上で丸太をかかえ、つき破る', '丸太をかかえて門をつく', 'かけ声が3つ。4つめで、門の向こうの空が見えた。', '丸太は門に負け、かけ声だけが残った。', /丸太|破城槌|つき破|突き破/),
  w('inside', 'gate', '隊を分けて内から開ける', 'climb:1 sneak:1', { split: true }, '先に塀を越えた者が、かんぬきを外す', '塀を越えて内から開ける', '門が内側から開いた。「いらっしゃい」と、先に行った者が言った。', '塀の上に、割れた皿が植えてあった。', /塀|内(側|から)|中から|かんぬき|乗り越|回りこ|忍びこ/),
  w('hinge', 'gate', '蝶番を外す', 'build:1', { turns: 2, safe: true }, '門ごと外す。鉄が1つ手に入る', '門の蝶番を外す', '錠はかかったまま、門が横へどいた。', '外れたのは、道具のほうだった。', /蝶番|ちょうつがい|分解|外す|はず/),
  w('key', 'gate', '合鍵を打つ', 'lock:1 build:2', { mats: { iron: 1 }, hard: -2, safe: true }, '鉄から合鍵をつくる。いちばん確か', '鉄で合鍵をつくる', '合鍵は、本物より先に錠と仲よくなった。', '鍵は回った。鍵だけが。', /合鍵|鍵を(作|つく|打)|型を/),
  w('melt', 'gate', '魔法で錠をとかす', 'fire:2 metal:1', {}, '火か雷魔法で、錠だけを落とす', '魔法で錠をとかす', '錠が、あめのように垂れた。', '赤くなったのは、取っ手のほうだった。', /とか(す|し)|溶か|焼き切|術|焼/),
  w('guard', 'gate', '門番を言いくるめる', 'talk:1', { safe: true }, 'のぞき窓の向こうと話す', '門番を言いくるめる', '「交代の時間だ」。門番は礼を言って帰っていった。', '門番は、話を聞くのが仕事ではなかった。', /門番|言いくる|話|説得|だま|騙|ノック|呼/),
];
export const WAYS: Record<WayId, Way> = Object.fromEntries(LIST.map((x) => [x.id, x]));
export const waysOn = (on: BlockType) => LIST.filter((x) => x.on === on).map((x) => x.id);
/** 川の渡り方 */
export const WAY_IDS = waysOn('water');
export type WayRef = WayId | Way; export const wayAt = (x: WayRef): Way => (typeof x === 'string' ? WAYS[x]! : x);

/** となりにある、まだ越えていない障害 */
export const shutNear = (g: Game): Cell[] => { const t = g.trip; return t ? neighbors(t.cells, here(t)).filter((c) => c.seen && c.block && !c.block.open) : []; };
export const riverNear = (g: Game) => shutNear(g).find((c) => c.block!.type === 'water') ?? null;

/* ───── 言葉から読む ───── */
/** 隊を分ける、という言い方 */
const PART = /二手|三手|手分け|別行動|別働|分担|(隊|皆|みんな|全員|パーティー?|仲間|メンバー|チーム|グループ|人数|組)(を|が|は|に)?.{0,4}(分け|分か|わけ|わか(れ|っ)|分散|分断|割)/;
const SOME = /(何人|数人|一人|1人|ひとり|誰|だれ|半分|一部)(か|の者|の仲間)?(に|を|だけ).{0,14}(行かせ|行ってもら|来てもら|きてもら|向かわせ|送(る|り|っ))/;
export const parting = (s: string) => (PART.test(s) || SOME.test(s)) && !/仲間(割れ|われ)|敵(の|を|が).{0,6}(分|割)|(飯|食|料理|水|金|貨|荷|宝|薬|肉|魚|酒).{0,2}を.{0,6}(分|わ)け/.test(s);
/** その障害の話をしているか。川は「橋をかける」だけでも通じる */
const ABOUT: Record<BlockType, RegExp> = { water: /渡(る|り|ろ|れ|っ)|渡し(守|舟|船)|川を(越|こえ|行|進|飛|わた|凍)|向こう岸|対岸|飛び石|流れを/, cliff: /崖|がけ|岩壁|絶壁|岩山/, thorn: /いばら|茨|イバラ|とげ|棘|藪|やぶ/, ward: /封印|結界|印を|光の(輪|壁|柱)/, gate: /門|扉|錠|かんぬき|塀/ };
/** 川の話だと断っていなくても、渡り方だとわかる言葉。「矢を拾う」「石を投げる」は渡り方にしない */
const CROSSY = /橋|舟|船|筏|いかだ|ボート|カヌー|泳|およ|水に(入|はい)|凍|こおら|つる|蔓|浮き(袋|輪)|うきわ|川底|せき止|堰|浅瀬|縄|なわ|ロープ|綱|両岸|先に渡/;
/** 書いた言葉が、その障害の越え方なら、その手。越えるとだけ書いてあれば any */
export function wayOf(text: string, on: BlockType = 'water'): WayId | 'any' | null {
  const about = ABOUT[on].test(text); if (!about && !(on === 'water' && (CROSSY.test(text) || parting(text)))) return null; const rope = /なう|編んで縄|縄を(編|作|つく)|釣/.test(text); const o = rope ? [] : LIST.filter((x) => x.on === on && x.re.test(text)); const cut = parting(text);
  if (o.length) { const v = (x: Way) => (cut && x.split ? 9 : 0) + (text.match(new RegExp(x.re.source, 'g')) ?? []).join('').length + (ORDER[x.id] ?? 0); return [...o].sort((a, b) => v(b) - v(a))[0]!.id; } return about ? 'any' : null;
}
/** 同じ文に2つの手の言葉があるとき、道具よりも術や形を先に読む */
const ORDER: Partial<Record<WayId, number>> = { vine: 5, bridge: 4, twin: 9, boat: 3.5, arrow: 3, rope: 2, ice: 2, hook: 3, scale: -3, pick: -1, decode: -1, cut: -1, float: 3 };
/** ただ越えるとだけ書いてある */
export const plainly = (s: string) => /^(この|その|皆で|みんなで|全員で|なんとか|どうにか)*(川|流れ|向こう岸|対岸)?(を|へ|に|まで)?(渡|越え|わた|こえ)[ぁ-ん]*[。！!]*$/.test(s.trim());
/** 書かれた手で川を渡る。ありあわせの手なので少しむずかしく、スキルもいる */
export function ownWay(text: string, k: Kind): Way {
  const mats: Way['mats'] = {}; if (/丸太|木材|板|木を|材木/.test(text)) mats.log = 1; if (/縄|ロープ|綱/.test(text)) mats.rope = 1; if (/布|帆/.test(text)) mats.cloth = 1; if (/鉄|鎖/.test(text)) mats.iron = 1; if (/餌|えさ|食べ物|肉/.test(text)) mats.food = 1;
  return { id: 'own', on: 'water', name: text.length > 18 ? `${text.slice(0, 17)}…` : text, needs: [{ k, lv: 1 }], mats, gold: 0, turns: 1, hard: 1, desc: 'あなたの考えた手。ありあわせなので、少しむずかしい', title: text.length > 20 ? `${text.slice(0, 19)}…` : text, land: '言い出した者がいちばん驚いていた。それでも、全員が向こう岸に立っている。', flop: '考えは悪くなかった。川が、それを知らなかっただけだ。', re: /$^/ };
}

/* ───── 使えるか ───── */
const lvOf = (m: Member, k: Kind) => sheetOf(m).skills[k] ?? 0; const score = (m: Member, k: Kind) => { const s = sheetOf(m); return (s.skills[k] ?? 0) * 1.4 + s.stats[KINDS[k].stat] / 4; };
/** その手を任せられる者と、使うスキル */
export function able(g: Game, id: WayRef, team?: string[]): { m: Member; k: Kind } | null { const crew = alive(g).filter((m) => !team || team.includes(m.id)); const o = wayAt(id).needs.flatMap((n) => crew.filter((m) => lvOf(m, n.k) >= n.lv).map((m) => ({ m, k: n.k }))); return o.sort((a, b) => score(b.m, b.k) - score(a.m, a.k))[0] ?? null; }
export const needText = (id: WayRef) => { const o = wayAt(id).needs; return o.some((n) => !n.lv) ? 'なし' : o.length > 4 ? 'どれかの魔法' : o.map((n) => `${KINDS[n.k].name}${n.lv > 1 ? n.lv : ''}`).join('か'); };
export const costText = (id: WayRef) => { const x = wayAt(id); return [...MATS.flatMap((m) => (x.mats[m] ? [`${ITEMS[m].name}${x.mats[m]}`] : [])), x.gold ? `お金${x.gold}` : '', x.crew ? `${x.crew}人以上` : '', `${x.turns}ターン`].filter(Boolean).join('　'); };
/** 使えない理由。使えるなら null */
export function lock(g: Game, id: WayRef, team?: string[]): string | null {
  const x = wayAt(id); if (!able(g, x, team)) return team ? `先に行く者に、${needText(x)}のスキルがいる` : `${needText(x)}のスキルをもつ者がいない`; for (const m of MATS) if (g.bag[m] < (x.mats[m] ?? 0)) return m === 'rope' ? 'ロープがない' : `${ITEMS[m].name}が足りない（${g.bag[m]}/${x.mats[m]}）`; if (g.gold < x.gold) return `お金が足りない（${g.gold}/${x.gold}）`;
  const n = alive(g).length; if (x.crew && n < x.crew) return `${x.crew}人以上いる`; if (x.split) { if (n < 2) return '分けるには、2人以上いる'; if (team && team.length >= n) return '残る者がいない'; } return null;
}
export const wayCheck = (g: Game, c: Cell, id: WayRef, team?: string[]): Check | null => { const x = wayAt(id); const a = able(g, x, team); if (!a) return null; return check(g, a.k, clamp(c.block!.diff + x.hard + (x.split && team ? team.length - 1 : 0), 1, 6), x.title, a.m.id); };
export const openWays = (g: Game, on: BlockType = 'water') => waysOn(on).filter((id) => !lock(g, id));
/** 使える手のうち、いちばん見込みのあるもの */
export const bestWay = (g: Game, c: Cell) => openWays(g, c.block!.type).map((id) => ({ id, r: wayCheck(g, c, id)!.rate - WAYS[id]!.turns })).sort((a, b) => b.r - a.r)[0]?.id ?? null;
/** 先に行く者を選ばないとき、任せる者 */
export const teamFor = (g: Game, id: WayRef) => { const a = wayAt(id).split ? able(g, id) : null; return a ? [a.m.id] : undefined; };

/* ───── 越える ───── */
export interface Crossing extends Note { over: boolean; /** 先に行った者が敵に囲まれる */ ambush: boolean; turns: number }
/** 判定の結果を障害に写す。スキルか素材が足りなければ、何も起きない */
export function cross(g: Game, c: Cell, id: WayRef, grade: Grade, ck: Check, team?: string[]): Crossing {
  const x = wayAt(id); const t = g.trip!; const m = g.members[ck.who]!; const b = c.block!; const bits: string[] = []; const why = lock(g, x, team); if (why || b.type !== x.on || b.open) return { text: why ?? (b.open ? 'もう通れる' : 'ここでは使えない手だ'), tone: 'bad', over: false, ambush: false, turns: 0 };
  mark(m, ck.kind, grade); const use = (id2: Mat, n: number) => { if (n > 0) { g.bag[id2] -= n; bits.push(`${ITEMS[id2].name}-${n}`); } }; const pay = () => { if (x.gold) { g.gold -= x.gold; bits.push(`お金-${x.gold}`); } }; const noise = () => { if (x.loud && call(t, 5)) bits.push('音で敵に気づかれた'); };
  if (isOk(grade)) {
    const great = grade === 'great'; for (const k of MATS) use(k, great ? (x.mats[k] ?? 0) - 1 : x.mats[k] ?? 0); pay(); b.open = true; b.by = x.id; gain(g, x.on === 'water' ? 4 : 3);
    if (x.id === 'boat') { addBoon(t, { id: 'boat', name: '手づくりの舟', left: 2 }); bits.push('舟を手に入れた'); }
    if (x.id === 'swim' && !great) { for (const y of alive(g)) y.hp = Math.max(1, Math.round(y.hp - sheetOf(y).max * 0.09)); bits.push('全員が冷え、HPが減った'); }
    const el = x.id === 'ice' ? 'water' : x.id === 'stone' || x.id === 'stair' ? 'earth' : x.id === 'burn' ? 'fire' : null; if (el) { t.elems[el] = Math.min(9, t.elems[el] + 2); bits.push(`${KINDS[el].name.slice(0, 1)}の力が強まった`); } if ((x.id === 'vine' || x.id === 'part') && great) { g.bag.rope += 1; bits.push('ロープ+1'); } if (x.id === 'hinge') { g.bag.iron += 1; bits.push('鉄+1'); }
    noise(); const ambush = !!x.split && !great && !!team && chance(0.2 + c.lv * 0.05); return { text: `${ambush ? `${team!.map(nameOf).join('と')}が先に着いた。合図を送る前に、しげみが動いた。` : x.land}${bits.length ? `\n${bits.join('　')}` : ''}`, tone: ambush ? 'bad' : 'good', over: true, ambush, turns: great ? 1 : x.turns };
  }
  const bomb = grade === 'bomb'; if (bomb) { for (const k of MATS) use(k, x.mats[k] ?? 0); pay(); } else if (x.mats.log) use('log', 1); noise();
  if (bomb && !x.safe) bits.push(hurt(m, 12 + b.diff * 6)); else if (x.id === 'swim') bits.push(hurt(m, 8)); return { text: `${bomb ? x.flop : x.id === 'bridge' ? '丸太が1本、持っていかれた。もう一度やってみよう。' : x.id === 'boat' ? '水もれがひどい。板を1枚取りかえよう。' : 'うまくいかなかった。もう一度やってみよう。'}${bits.length ? `\n${bits.join('　')}` : ''}`, tone: 'bad', over: false, ambush: false, turns: 1 };
}
/** 舟があれば、判定なしで渡れる */
export function launch(g: Game, c: Cell): boolean { const t = g.trip!; if (c.block?.type !== 'water' || c.block.open || !spendBoon(t, 'boat')) return false; c.block.open = true; c.block.by = 'boat'; gain(g, 2); return true; }
export const boatReady = (g: Game) => !!hasBoon(g.trip!, 'boat');
export const blockName = (c: Cell) => BLOCK[c.block!.type].name;

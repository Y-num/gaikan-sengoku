/** 街の依頼と冒険地で起きる出来事 */
import type { Happening } from './types';
import { MASTERS } from './masters';
export const HAPPENINGS: Happening[] = [
  ...MASTERS,
  { title: '行き倒れの商人', lines: [[null, '荷車のかげに、商人が倒れている。息はある。']], choices: [
    { label: '手当てする', kind: 'aid', diff: 2, ok: '目を開けた商人は、売り物の薬をわけてくれた。', ng: '手当ては効かず、商人は自分で薬を飲んで起き上がった。', good: { item: 'salve', hp: 20 }, bad: { turn: 1 } },
    { label: '荷を調べる', kind: 'eye', diff: 2, ok: '荷車の底に、忘れられた銀貨の袋。礼の前払いということにした。', ng: '「泥棒！」と、意外に元気な声がした。', good: { gold: 60 }, bad: { foe: 'anger' } }] },
  { title: '古い聖堂', lines: [[null, '苔むした聖堂に、小さな灯がともっている。誰が灯したのだろう。']], choices: [
    { label: '祈る', kind: 'focus', diff: 2, ok: '灯がひとまわり大きくなり、体があたたまった。', ng: '灯が消えた。背中が寒い。', good: { hp: 45 }, bad: { hp: -12 } },
    { label: '裏をのぞく', kind: 'lore', diff: 2, ok: '裏の石に、このあたりの道が刻まれていた。', ng: '蜂の巣だった。', good: { reveal: 4 }, bad: { hp: -16 } }] },
  { title: '壊れた橋', lines: [[null, '谷にかかる橋が、真ん中で落ちている。綱だけが残っていた。']], choices: [
    { label: '綱を渡る', kind: 'swift', diff: 3, ok: '向こう岸の小屋で、誰かの置いていった砥石を見つけた。', ng: '綱が切れた。', good: { item: 'whet' }, bad: { hp: -24 } },
    { label: '崖を下りて登る', kind: 'climb', diff: 2, ok: '谷底に、落ちた荷がそのまま残っていた。', ng: '下りるだけで日が暮れそうだ。', good: { gold: 70 }, bad: { turn: 2 } }] },
  { title: '賭けをする子ども', lines: [[null, '三つの椀を伏せた子どもが、にやりと笑う。「豆はどーこだ」']], choices: [
    { label: '目で追う', kind: 'eye', diff: 3, ok: '当たり。子どもは泣きそうな顔で、銅貨の山を押しだした。半分だけもらった。', ng: '外れ。財布が少し軽くなった。', good: { gold: 50 }, bad: { gold: -30 } },
    { label: '仕掛けを見破る', kind: 'trap', diff: 3, ok: '豆は最初から、袖の中だった。口止め料にけむり玉をくれた。', ng: '「証拠は？」と言われて、言葉につまった。', good: { item: 'smoke' }, bad: { turn: 1 } }] },
  { title: '眠る大熊', lines: [[null, '道いっぱいに、大きな熊が寝ている。腹の下に、何か光るものがある。']], choices: [
    { label: 'そっと引きぬく', kind: 'sneak', diff: 3, ok: 'まだ使えるポーションの包みだった。熊は鼻を鳴らしただけだった。', ng: '目が合った。', good: { item: 'salve', gold: 40 }, bad: { hp: -28 } },
    { label: '子守歌を歌う', kind: 'talk', diff: 2, ok: '熊は寝返りを打ち、道があいた。こちらまで気持ちが落ちついた。', ng: '熊は起きて、歌の下手さに首をふった。', good: { hp: 30 }, bad: { turn: 1 } }] },
  { title: '封じられた井戸', lines: [[null, '井戸の蓋に、色あせた護符が何枚も貼られている。中から水音がする。']], choices: [
    { label: '護符を読む', kind: 'lore', diff: 3, ok: '「飲め」と書いてあった。冷たくて、うまい水だった。', ng: '「飲むな」と書いてあった。読み終えたのは、飲んだあとだった。', good: { hp: 60 }, bad: { hp: -20 } },
    { label: 'ロープで下りる', kind: 'climb', diff: 3, ok: '底に、投げこまれた銭が積もっていた。', ng: 'ロープがすべり、手のひらの皮がむけた。', good: { gold: 80 }, bad: { hp: -22 } }] },
  { title: '橋の上の馬', lines: [[null, '細い橋のまん中で、白い馬が動かなくなっている。下を見てしまったらしい。']], choices: [
    { label: 'そっと背に乗って渡る', kind: 'swift', diff: 3, ok: '馬は目をつぶり、こちらの声だけをたよりに渡りきった。そのまま乗せてくれるらしい。', ng: '馬がいななき、橋がゆれた。', good: { boon: { id: 'ride', name: '白い馬', left: 12, fig: 'mon:horse' } }, bad: { hp: -18 } },
    { label: '好物で気を引く', kind: 'talk', diff: 2, ok: '一歩ずつ、鼻先のにんじんを追って渡った。', ng: '見向きもしない。橋の上は寒い。', good: { hp: 24, gold: 30 }, bad: { turn: 1 } }] },
  { title: '子狼の声', lines: [[null, '岩のすき間から、細い鳴き声がする。子狼が足をはさまれている。']], choices: [
    { label: '岩をどける', kind: 'tough', diff: 3, ok: '子狼はひと声鳴き、うしろをついて歩きはじめた。', ng: '岩は動かず、親の気配が近づいてきた。', good: { boon: { id: 'beast', name: '子狼', left: 2, fig: 'mon:wolf' } }, bad: { foe: 'anger' } },
    { label: '足を手当てする', kind: 'aid', diff: 2, ok: '子狼は指をなめ、巣の奥から光るものをくわえてきた。', ng: '手をかまれた。小さいのに、しっかり痛い。', good: { gold: 55 }, bad: { hp: -14 } }] },
  { title: '影絵芝居', lines: [[null, '白い布の前で、人形つかいがひとり、客のいない芝居を続けている。演目は、いまのあなたたちの旅だ。']], choices: [
    { label: '続きを見る', kind: 'focus', diff: 3, ok: '芝居の中の一行は、迷わず道を選んでいた。覚えておくことにした。', ng: '芝居は、いやな所で幕になった。', good: { reveal: 4, boon: { id: 'luck', name: '芝居の予言', left: 8 } }, bad: { turn: 1 } },
    { label: '筋書きに口を出す', kind: 'talk', diff: 3, ok: '人形つかいは筆をとり、結末を書きなおした。体が軽い。', ng: '「では、ここで転ぶことに」と言われた。転んだ。', good: { hp: 40 }, bad: { hp: -16 } }] },
  { title: '重さをはかる門番', lines: [[null, '大きな天秤の前で、石の顔が言う。「軽くなるか、重くなるか、選べ」']], choices: [
    { label: '力くらべを挑む', kind: 'fist', diff: 3, ok: '石の顔は腕ずもうに負けたことがなかった。礼に、古い武器をさし出した。', ng: '石は、やはり石だった。', good: { weapon: 'ashspear', gold: 40 }, bad: { hp: -22 } },
    { label: 'なぞかけで返す', kind: 'lore', diff: 3, ok: '「重いほど浮くものは」「気持ち」。石の顔は長く笑い、道をゆずった。', ng: '答えが長すぎて、石の顔は眠ってしまった。', good: { time: 4 }, bad: { turn: 2 } }] },
  { title: '湯けむり', lines: [[null, '岩のくぼみに、湯がわいている。先客は猿が三匹。']], choices: [
    { label: 'いっしょに入る', kind: 'focus', diff: 1, ok: '肩までつかった。猿がひとり、背中を流してくれた。', ng: '熱い。猿が笑っている。', good: { hp: 60 }, bad: { hp: -8 } },
    { label: '湯の出どころを探す', kind: 'lore', diff: 3, ok: '湯の花にまじって、赤い石が出てきた。あたたかい。', ng: 'のぼせた。', good: { gold: 60, elem: 'fire' }, bad: { turn: 1 } }] },
  { title: '落ちてきた鐘', lines: [[null, '道のまん中に、大きな鐘がさかさに落ちている。中から、こつこつと音がする。']], choices: [
    { label: '鐘を起こす', kind: 'heavy', diff: 3, ok: '中から行商人がはい出して、泣きながら荷をひらいた。', ng: '鐘がずれて、足の上に落ちた。', good: { item: 'elixir' }, bad: { hp: -24 } },
    { label: '外からたたいて返事する', kind: 'talk', diff: 2, ok: 'こつ、こつこつ。どうやら近道を教えてくれている。', ng: '音で、よけいなものまで起こした。', good: { time: 3, reveal: 3 }, bad: { foe: 'anger' } }] },
  { title: '折れた剣の墓', lines: [[null, '地面に、折れた剣が百本ほど立っている。1本だけ、まだ新しい。']], choices: [
    { label: '手を合わせる', kind: 'focus', diff: 2, ok: '刃がいっせいに鳴った。持っている武器の曇りが、とれている。', ng: '風が冷たい。長居はよくなさそうだ。', good: { mend: 12 }, bad: { hp: -10 } },
    { label: '新しい1本を抜く', kind: 'sword', diff: 4, ok: '抜けた。持ち主は、もういないらしい。', ng: '抜けた。持ち主が、うしろにいた。', good: { weapon: 'riverblade' }, bad: { foe: 'anger' } }] },
];
/** 自由な行動の先で、続けて起きること。Effect.next から呼ばれる */
export const SEQUELS: Record<string, Happening> = {
  bigfish: { title: '大物がかかった', lines: [[null, '竿が弓のように曲がった。水の下の影は、舟ほどもある。']], choices: [
    { label: '力ずくで引き上げる', kind: 'tough', diff: 3, ok: '釣り上げた。腹の中から、誰かの財布まで出てきた。', ng: '引きずりこまれて、びしょぬれになった。', good: { hp: 45, gold: 60 }, bad: { hp: -16 } },
    { label: '泳がせて、疲れるのを待つ', kind: 'focus', diff: 2, ok: '根くらべに勝った。今夜はごちそうだ。', ng: '先に疲れたのは、こちらだった。', good: { hp: 30, boon: { id: 'feast', name: '大魚の宴', left: 1 } }, bad: { turn: 2 } },
    { label: '背中に飛び乗る', kind: 'swim', diff: 4, ok: '乗れた。大魚は背びれを立て、岸から岸へ運んでくれた。', ng: '一瞬だけ乗れた。一瞬だけ。', good: { leap: 3, time: 2 }, bad: { hp: -20 } }] },
  coffin: { title: '埋もれた棺', lines: [[null, '土の下から出てきたのは、小さな棺だった。ふたに「開けるな」とあり、その下に「たのむから」とある。']], choices: [
    { label: '開ける', kind: 'lock', diff: 3, ok: '中は、へそくりだった。', ng: '中の人と、目が合った。', good: { gold: 110 }, bad: { spawn: true } },
    { label: '埋めなおして手を合わせる', kind: 'focus', diff: 1, ok: '土の下から「どうも」と聞こえた。肩が軽くなった。', ng: '祈りの文句を忘れた。', good: { lp: 1, boon: { id: 'guard', name: '棺の礼', left: 1 } }, bad: { turn: 1 } }] },
  troupe: { title: '歌につられて', lines: [[null, '歌声を聞きつけて、旅芸人の一座が顔を出した。「いい声だ。合わせてもいいかい」']], choices: [
    { label: '一緒に歌う', kind: 'talk', diff: 2, ok: 'ひと晩ぶんの歌を、短い時間で歌いきった。皆の顔が明るい。', ng: '音程がけんかした。', good: { hp: 40, boon: { id: 'luck', name: '一座の手拍子', left: 6 } }, bad: { turn: 1 } },
    { label: '旅のうわさを聞く', kind: 'lore', diff: 2, ok: '一座は、通ってきた道をすべて教えてくれた。', ng: 'うわさは、どれも別の国の話だった。', good: { reveal: 4, spy: true }, bad: { turn: 1 } }] },
  guest: { title: '匂いにつられた客', lines: [[null, '鍋の匂いをかぎつけて、暗がりから誰かが近づいてくる。腹の音だけが、先にとどいた。']], choices: [
    { label: '一杯よそう', kind: 'aid', diff: 1, ok: '客は三杯食べ、礼に道案内を買って出た。', ng: '客は食べるだけ食べて、消えた。', good: { boon: { id: 'guide', name: '食べた客', left: 14 } }, bad: { turn: 1 } },
    { label: '誰なのか、正体をあばく', kind: 'eye', diff: 3, ok: '化けた古狐だった。あわてて葉っぱを落としていった。半分は本物の銀貨だ。', ng: 'お玉でたたかれた。', good: { gold: 70 }, bad: { hp: -10 } }] },
  dream: { title: '夢枕', lines: [[null, 'うとうとした耳もとで、声がする。「あと三つ数えたら起こしてやる。それまでに、ひとつだけ願え」']], choices: [
    { label: '無事を願う', kind: 'focus', diff: 2, ok: '目がさめると、手の中に小さなお守りがあった。', ng: '三つ数えるのが早かった。', good: { boon: { id: 'guard', name: '夢のお守り', left: 2 } }, bad: { turn: 1 } },
    { label: '強さを願う', kind: 'tough', diff: 3, ok: '夢の中で百回負けた。百一回目に勝った。', ng: '百回負けたところで、目がさめた。', good: { grow: 6 }, bad: { hp: -18 } }] },
  nestling: { title: '高い所の巣', lines: [[null, '登った先に、大きな鳥の巣があった。卵が3つ。その横に、光るものがいくつも編みこまれている。']], choices: [
    { label: '光るものだけもらう', kind: 'sneak', diff: 3, ok: '指輪に、銀のさじに、誰かの金歯。', ng: '親鳥が帰ってきた。', good: { gold: 85 }, bad: { hp: -24 } },
    { label: '卵をあたためて待つ', kind: 'aid', diff: 3, ok: '帰ってきた大鷲は首をかしげ、それから背中を低くした。', ng: '卵を盗みに来たと思われた。', good: { boon: { id: 'ride', name: '親の大鷲', left: 8, fig: 'mon:eagle' } }, bad: { hp: -20 } }] },
  oracle: { title: '返ってきた声', lines: [[null, '祈りに、返事があった。「聞こえている。声が大きい」']], choices: [
    { label: '道をたずねる', kind: 'lore', diff: 2, ok: '「そこを右」。声は案外、親切だった。', ng: '「知らぬ」。本当に知らないらしい。', good: { reveal: 5 }, bad: { turn: 1 } },
    { label: '加護をねだる', kind: 'talk', diff: 3, ok: '「一度だけだぞ」と、二度くれた。', ng: '「図々しい」と、小さな雷が落ちた。', good: { boon: { id: 'guard', name: '声の加護', left: 2 } }, bad: { hp: -18 } }] },
  thanks: { title: 'お礼がしたい', lines: [[null, '助けた相手が、息を切らせて追いかけてきた。「せめて、これだけでも」']], choices: [
    { label: 'ありがたく受け取る', kind: 'eye', diff: 1, ok: '包みの中は、家宝だという薬だった。', ng: '包みの中は、手紙だった。字が読めない。', good: { item: 'elixir' }, bad: { hp: 10 } },
    { label: 'かわりに力を貸してもらう', kind: 'talk', diff: 2, ok: '「この先は庭みたいなものです」と、先に立って歩きだした。', ng: '相手は急に用事を思い出した。', good: { boon: { id: 'guide', name: '助けた人', left: 16 } }, bad: { turn: 1 } }] },
  cheat: { title: 'いかさま', lines: [[null, '勝ちすぎた。元締めが、うすく笑って席を立つ。戸口に、大きな影が2つ。']], choices: [
    { label: 'もう一勝負と持ちかける', kind: 'talk', diff: 4, ok: '最後の一勝負も勝った。元締めはもう笑っていない。', ng: '負けた。きれいに負けた。', good: { gold: 130 }, bad: { gold: -60 } },
    { label: '灯を消して逃げる', kind: 'swift', diff: 3, ok: '暗がりの中、賽の音だけが追いかけてきた。', ng: '戸口の影は、暗がりに慣れていた。', good: { gold: 60, time: 2 }, bad: { hp: -22 } }] },
  hidden: { title: '隠し扉', lines: [[null, '壁の一か所だけ、音が軽い。すき間から、ほこりっぽい風がもれてくる。']], choices: [
    { label: '仕掛けを探して開ける', kind: 'trap', diff: 3, ok: '小さな部屋に、宝箱がひとつ残っていた。', ng: '開いたのは、床のほうだった。', good: { cell: 'chest' }, bad: { hp: -20 } },
    { label: '蹴破る', kind: 'fist', diff: 3, ok: '抜け道だった。ずいぶん先まで続いている。', ng: '足が抜けなくなった。', good: { leap: 4 }, bad: { turn: 2 } }] },
  pack: { title: '群れの長', lines: [[null, 'なついた獣が、急に頭を下げた。その先に、ひとまわり大きな影が立っている。']], choices: [
    { label: '目をそらさずに立つ', kind: 'focus', diff: 3, ok: '長い時間がすぎ、大きな影は先に目をとじた。群れが、道の両がわにならんだ。', ng: 'まばたきをした。その間に、突き飛ばされていた。', good: { foe: 'leave', boon: { id: 'beast', name: '群れの若者', left: 3, fig: 'mon:wolf' } }, bad: { hp: -24 } },
    { label: '食べものをさし出す', kind: 'talk', diff: 2, ok: '受け取られた。森の作法は、わりと単純だった。', ng: '足りなかったらしい。', good: { hp: 24, spy: true }, bad: { gold: -20 } }] },
  chase: { title: '追っ手', lines: [[null, '「いたぞ、あいつらだ！」　思ったより早い。そして、思ったより多い。']], choices: [
    { label: '荷車の下にもぐる', kind: 'sneak', diff: 3, ok: '足音が頭の上を通りすぎた。ついでに、荷車の中身もいただいた。', ng: '荷車が動きだした。', good: { boon: { id: 'hide', name: '荷車のかげ', left: 10 }, gold: 30 }, bad: { hp: -16 } },
    { label: 'わざと細い道へ誘う', kind: 'trap', diff: 3, ok: '先頭が転び、あとは将棋だおしだった。', ng: '行き止まりだった。', good: { boon: { id: 'snare', name: '細い道の罠', left: 1 } }, bad: { spawn: true } }] },
  wreck: { title: '沈んだ舟', lines: [[null, '水の底に、舟が1そう、きれいな姿のまま沈んでいる。船長はまだ舵をにぎっていた。骨で。']], choices: [
    { label: '船長室を調べる', kind: 'swim', diff: 3, ok: '海図と、にぎりしめた金貨。海図はこの場所をさしていた。', ng: '息が続かない。', good: { gold: 90, reveal: 3 }, bad: { hp: -20 } },
    { label: '船長に敬礼する', kind: 'talk', diff: 2, ok: '骨の指が、上をさした。そこに、近道があった。', ng: '敬礼がかえってきた。固まってしまった。', good: { time: 5 }, bad: { turn: 1 } }] },
  smoke: { title: 'のろしを見た者', lines: [[null, 'のろしに気づいて、ひとりの老兵が坂を登ってきた。「まだ、のろしを上げる馬鹿がいたか」　声が、すこしうれしそうだ。']], choices: [
    { label: '同行をたのむ', kind: 'talk', diff: 2, ok: '「一度だけだぞ」　老兵は剣の柄をたたいた。', ng: '「腰が痛い」と断られた。', good: { boon: { id: 'beast', name: '通りすがりの老兵', left: 2, fig: 'mob:free:sword' } }, bad: { turn: 1 } },
    { label: '戦の話を聞く', kind: 'lore', diff: 2, ok: '話は長かったが、終わるころには敵の置き方が読めるようになっていた。', ng: '話は長かった。', good: { spy: true, grow: 3 }, bad: { turn: 2 } }] },
  swordsman: { title: '通りすがりの剣客', lines: [[null, '稽古を見ていた旅の剣客が、枝を1本ひろった。「一本だけ、どうだ」']], choices: [
    { label: '受けて立つ', kind: 'sword', diff: 4, ok: '枝が、相手の袖をかすめた。剣客は深く頭を下げた。', ng: '気づいたら空を見ていた。枝なのに。', good: { grow: 7, mend: 8 }, bad: { hp: -22 } },
    { label: '教えを乞う', kind: 'focus', diff: 2, ok: '「肩だ。肩で考えるな」　それだけ言って、剣客は去った。よく効いた。', ng: '言っていることが、ひとつも分からなかった。', good: { skill: { k: 'sword' } }, bad: { turn: 1 } }] },
  verse: { title: '碑文の続き', lines: [[null, '読み終えたはずの石に、新しい一行がうかび上がる。「つぎは、おまえが書け」']], choices: [
    { label: '名をきざむ', kind: 'metal', diff: 3, ok: '石があたたかくなり、きざんだ名が一度だけ光った。', ng: '字をまちがえた。石が、ため息をついた。', good: { boon: { id: 'luck', name: '石にきざんだ名', left: 12 } }, bad: { turn: 1 } },
    { label: '石を裏返す', kind: 'tough', diff: 3, ok: '裏には、答えと、解いた者への賞金があった。', ng: '重い。裏にも同じことが書いてあった。', good: { gold: 80 }, bad: { hp: -14 } }] },
};

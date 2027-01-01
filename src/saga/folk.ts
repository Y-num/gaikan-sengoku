/** 街の人との会話。場所やよその街は、おもにここで聞いて見つかる */
import type { Game, Twist } from './types';
import { FOES } from './foes';
import { PLACES } from './places';
import { FAR_MAX, FAR_TOWN, REGION, farName, farOpen, farReady, hear, knows, regionOpen, siteOf, sitesAt, sitesOf, townReady, type Site } from './sites';
import { addRoad, roadQuest } from './quests';
import { TOWN } from './wares';
import { dropWare, trust } from './towns';
import { hashPick } from './rng';
import { talkOf, tipSite } from './tavern';

/** 何にくわしいか。近くの場所／よその街への道／どちらも */
export type Lore = 'place' | 'road' | 'both';
export interface Folk { id: string; at: string; name: string; role: string; know: Lore; hi: string; /** なじみになると聞ける打ち明け話 */ deep: string }
const KNOW: Lore[] = ['place', 'road', 'both'];
const P: Record<string, [name: string, role: string, hi: string, deep: string][]> = {
  fort: [['ドーラ', '酒場の女主人', '座りな。ここじゃ、剣より耳のほうが稼ぐよ', 'この店、ほんとは兄さんのものなんだ。戦から帰るまでの留守番さ。もう9年になるけど、席は1つ空けてある'], ['ハンク', '荷馬車の御者', '道の話なら任せてくれ。馬の機嫌のほかは、何でも知ってる', '実を言うと、方向がまるでわからん。道を覚えてるのは馬のほうだ。ないしょだぞ'], ['ミロ', '城壁の見張り', '上から見てるとね、変なものもよく見えるんですよ', '見張りのあいだ、詩を書いています。敵が来ない日が続くと、上達するんです']],
  ferry: [['ペグ', '網つくろいの老婆', '霧の日は手が暇でね。口のほうが動くよ', '若いころ、霧の中で人魚を見た。次の日から、うちの人が優しくなった。何か言われたんだろうね'], ['オットー', '渡し守', '向こう岸まで？　それとも、もっと向こうかい', '泳げないんだ。30年も渡し守をしてて。だから、だれより舟をていねいに漕ぐ'], ['リル', '貝ひろいの子', 'ねえねえ、いいこと知ってるよ。聞きたい？', '貝はね、半分は海に返してるの。次のわたしが、拾えるように']],
  forest: [['ウル', '獣の民の狩人', '風下から来たな。話す気はある、ということだ', '獲物に名をつけてしまう癖がある。だから、よく逃がす。長老には、外したと言っている'], ['シダ', '薬草売り', '葉っぱを見れば、どの道を通ってきたか分かるの。あなたは……迷ったわね？', 'いちばん売れる薬は、ただのお茶なの。効くのよ。飲むあいだ、座って休むから'], ['コル', '年とった樹の番人', '木は歩かんが、うわさは根をつたって来る', '昔、斧を持ってこの森に来た。切る木を選んでいるうちに、50年たった']],
  port: [['ジーノ', '夜市の呼びこみ', '買う？　売る？　それとも、ただで聞くだけ？', '声が大きいのは、母さんが耳が遠かったからさ。いまも、届く気がしてね'], ['マレーナ', '航海士', '海図の白い所の話？　いいわね、そういうの大好き', '海図に1つだけ、うその島を描いたの。初恋の人の名前で。まだ、だれにもばれてない'], ['ポルト', '札遊びの老人', '一勝負どうだ。負けたら、面白い話をしてやる', 'わざと負けとる。話を聞いてくれる者が、ほしいだけでな']],
  mine: [['グレタ', '坑夫頭', '足もとに気をつけな。ここの床は、だいたい天井だ', '暗い所が怖い。だから頭になった。頭は、いちばん明るい灯を持てるんだ'], ['ベック', '鉱石の仲買人', '石を運ぶと、話もついてくる。重いのも、軽いのもな', '偽物の石を1つだけ、高く買ったことがある。売りに来た子の靴に、穴があいてたんで'], ['トビ', '鳥かごの少年', '坑道の鳥は、ぼくより先に何でも気づくよ', '鳥が歌わなくなったら逃げろって言われてる。でも、ほんとは、ぼくが先に歌うのをやめるんだ']],
  gate: [['ロザ', '関所の書記', '通った者の話は、すべて書いてあります。読むのは、わたしだけですが', '名前を忘れた旅人には、わたしが名前をつけて書きます。今月は、3人つけました'], ['イサク', '巡礼の老人', '歩いた道なら、足の裏がぜんぶ覚えておるよ', '巡礼の行き先を、もう忘れてしまった。だが、歩いていると腹が減る。それで十分でな'], ['ナジ', '崖登りの双子の片方', '上から見つけたんだ。弟には、まだ言ってない', '弟も、同じ場所を見つけて、ぼくに言えずにいる。顔でわかる。双子だから']],
  cathedral: [['ベネ', 'ろうそく作り', 'お静かに。ろうが、固まるところです。……どうぞ、もう話しても', '祈りのろうそくに、ときどき、みじかい芯を入れます。早く終わりたい祈りも、ありますから'], ['ルカ', '旅の説教師', '道は神が、うわさは人が作る。私は両方くわしい', '説教の半分は、宿で聞いた冗談を、まじめに言い直したものだ'], ['テア', '鐘つきの娘', '高い所にいるとね、煙の上がる場所がわかるの', '夜中に一度だけ、鐘を小さく鳴らすの。眠れない人が、自分だけじゃないって思えるように']],
  castle: [['セルマ', '棺みがきの職人', '中の方を起こさないよう、小声で願います', '自分の棺も、もう作ってあります。中で昼寝をすると、よく眠れましてね'], ['ヴィクトル', '夜行馬車の御者', '昼の道は知りません。夜の道なら、どこまでも', '朝日を見たことがないと言うと、客がみな、どんな色か教えてくれる。全員ちがう色を言う'], ['イーヴァ', '肖像画の修復師', '絵の背景には、いまは無い道が描いてあるものです', '直すときに、1人だけ笑わせています。どの絵か、だれも気づきません']],
  frost: [['ヨルン', '氷穴の釣り人', '静かに。魚より先に、話のほうがかかる', '釣った魚は、半分は狐にやる。狐は礼を言わんが、雪の晩に戸をたたきに来る'], ['エーファ', 'そり引き', '犬たちが行きたがる所、教えてあげようか', '先頭の犬が、ほんとの親方。わたしは、後ろで荷物が落ちないか見てるだけ'], ['ソル', '火の番の老人', 'まあ、あたれ。火の前では、みな口がゆるむ', 'この火は、祖父の祖父がつけた。……というのは3代前までで、わしが1度、寝坊して消した']],
  whale: [['ブリッタ', '骨細工師', '骨はね、彫る前から、何になりたいか決まってるの', 'いちばん出来のいい細工は、売らずに海へ返したの。もとの持ち主に、見せたくて'], ['ラグ', '沖の船頭', '流氷の向こうまで出たことがある。聞くか？', '陸に上がると、床がゆれないので酔う。だから酒場では、わざとゆれて座る'], ['ニナ', '油しぼりの娘', '浜に流れつく物で、沖のことはだいたいわかるよ', '流れついた瓶の手紙に、返事を書いて流してる。まだ1通も返ってこないけど、減ってはいるの']],
  oasis: [['サフィ', '水売り', 'ひと口めはただ。話もひとつめは、ただ', '井戸のふちに、だれかが毎朝コインを1枚置いていく。わたしは毎晩、それを戻してる'], ['ハリム', '隊商の長', '砂の海に道はない。だが、行き先はある', '先頭を歩くのは、えらいからじゃない。後ろを歩くと、みなの足あとで泣けてくるからだ'], ['ズラ', '星読みの女', '昼に見えないものは、夜に聞きなさい', '星で占うふりをして、相手の靴を見ているの。砂の色で、たいていのことはわかるわ']],
  tomb: [['メフ', '墓掘り', '掘ると、知らんほうがいい物も出る。聞くかね', '墓を掘るときは、いつも自分の背丈に合わせる。だれのでも、他人事にせんためだ'], ['カーラ', '写し屋', '壁の文字を写していると、昔の道順が出てくるんです', '王様の自慢話の最後に、小さく「疲れた」と彫ってあるのを見つけました。わたしだけの秘密です'], ['ジェド', '猫の世話係', '猫が入っていく穴には、何かある。かならずだ', '猫は47匹いるが、数えるたびに48匹になる。1匹は、昔の猫だと思う']],
  reef: [['ココ', '素潜りの名人', '息を止めてるあいだに、いろいろ見るのよ', '海の底に、自分だけの庭があるの。珊瑚をならべただけだけど、魚が先に住んじゃった'], ['バルド', '元海賊の料理人', '昔の話か？　塩を入れすぎないくらいには、覚えてるぜ', '海賊をやめたのは、船酔いする船長に、かゆを作ったのが始まりだ。うまいと言われてな'], ['ミミ', '灯台の子', '灯の回る先に、ときどき、ないはずの島が見えるの', '灯台の灯に、手で影絵を作るの。沖の船が、汽笛で笑ってくれるから']],
  ember: [['ブラム', '炭焼き', '山が静かな日は、話し日和だ。たまにしか無いがな', '炭に焼く前に、木の年を数える。自分より年上の木には、頭を下げてから焼く'], ['フェリ', '灰の配達人', '灰はどこの畑でも喜ばれるから、どこへでも行くわ', '配達のふりをして、噴火のたびに山へ登るの。だって、あんなにきれいなもの、ほかにない'], ['オルガ', '温泉の湯守り', '湯につかってからにしな。急ぐ話は、ろくな話じゃない', '湯に、毎日だれかの指輪が沈んでる。探しに来る者と、来ない者がいる。来ない者のは、そっと流すよ']],
  cloud: [['テン', '雲を数える僧', 'いまので、412。……はい、何でしょう', '数をまちがえても、だれも困りません。それに気づいた日から、数えるのが楽しくなりました'], ['リン', '綱渡りの配達人', '谷の向こう？　綱が届く所なら、どこでも', '下を見ないコツは、手紙の宛て名を見ること。だれが待っているか考えると、足がふるえない'], ['ソラ', '風車番の子', '風がね、どこから来たか、においで当てられるよ', '風車は、ほんとは何も挽いてないの。でも止めると、みんなが心配するから、回してる']],
  dusk: [['ノクト', '影ぬいの仕立て屋', '影がほつれてますよ。直しながら、お話ししましょう', 'お客さんの影に、1針だけ、よけいにぬうんです。遠くへ行っても、戻ってこられるように'], ['アスラ', '果ての測量士', '地図の端に立つと、端が逃げるんです。追いましょう', '地図はもう、完成しないとわかっています。だから、つづけていられるんです'], ['ヨイ', '夕やけ売り', '今日の夕やけは、少し長めだよ', '売れ残った夕やけは、ひとりで見る。じつは、そっちがいちばんきれいだ']],
};
export const FOLK: Folk[] = Object.entries(P).flatMap(([at, l]) => l.map(([name, role, hi, deep], i) => ({ id: `${at}:${i}`, at, name, role, know: KNOW[i]!, hi, deep })));
export const FOLKS: Record<string, Folk> = Object.fromEntries(FOLK.map((x) => [x.id, x]));
export const folkOf = (at: string) => FOLK.filter((x) => x.at === at);
/** よその街への道の話 */
const TIP: Record<string, string> = { fort: '石垣の崩れた砦がある。傭兵が集まって、鍛冶の音がやまないそうだ', ferry: '霧の中に船着き場がある。船より先に、船頭の声が見つかる', forest: '野の先の大きな森に、獣の民の街がある。木に3つ、爪の跡のある道を行くといい', port: '夜になると明るくなる港がある。昼に着くと、だれも起きていない', mine: '山のふもとに、骨を掘る街がある。坂道の石が、だんだん白くなってきたら近い', gate: '赤い峡谷に、関所の街がある。風が、赤い砂を運んでくる方へ歩くんだ', cathedral: '消えない炎の大聖堂がある。夜に見ると、星が1つだけ低い', castle: '棺を積んだような黒い城がある。そこの道しるべは、夜にしか読めない', frost: '北の海の向こうに、木まで白く凍った里がある。港から、月に1度だけ船が出る', whale: '北の浜に、鯨の骨で家を建てた街がある。風の強い日は、街ごと歌うそうだ', oasis: '関所の先の砂の海に、泉の街がある。隊商のラクダの足あとを、消える前に追え', tomb: '砂の谷に、王の数だけ三角の影がならぶ街がある。影の先を、順にたどっていくと着く', reef: '南の海に、赤い珊瑚の港がある。水が赤く見えたら、岸はすぐだ', ember: '煙をはく島に、鍛冶の里がある。煙が白いうちに、上陸するんだな', cloud: '雲の上に、僧院がある。雨の日に登るといい。途中から、晴れる', dusk: '日の沈みきらない街がある。自分の影を追って、追いつけなくなったら、そこだ' };

/* ───── たずねる ───── */
/** 聞きたいこと。言葉から読むか、ボタンで決まる */
export interface Wish { t: 'place' | 'road' | 'self'; kind?: Site['kind']; twist?: Twist; lead?: string[] }
const LEADS: [RegExp, string[]][] = [[/狼|おおかみ|オオカミ/, ['wolf', 'snowwolf']], [/熊|くま|クマ/, ['bear']], [/竜|龍|ドラゴン/, ['drake']], [/蟹|カニ|かに/, ['crab']], [/骸骨|がいこつ|骨の兵|スケルトン/, ['bones', 'bonebow']], [/ゴーレム|石像|巨像/, ['golem']], [/とかげ|トカゲ/, ['lizard']], [/蛾|モス/, ['moth']], [/盗賊|山賊|ならず者/, ['thug']], [/海賊/, ['gunman']], [/幽霊|亡霊|シャドウ/, ['shade', 'wisp']], [/猪|イノシシ/, ['boar']], [/死霊|ネクロ/, ['reaper']], [/騎士/, ['coffinguard']]];
const TW: [RegExp, Twist][] = [[/雷|嵐/, 'storm'], [/氷|雪|寒|凍/, 'ice'], [/火|炎|燃|熱|暑/, 'fire'], [/海|水|川|沈|湖/, 'flood'], [/暗|闇|まっくら/, 'dark'], [/霧/, 'fog'], [/森|木の|樹/, 'wood'], [/市場|店の|行商/, 'market'], [/罠|わな/, 'trap'], [/迷|不思議|ふしぎ/, 'warp'], [/動物|獣/, 'beasts'], [/大群|群れ|大勢/, 'swarm'], [/宝の山|宝箱|財宝|お宝/, 'hoard']];
/** 書かれた言葉から、聞きたいことを読む。読めなければ null（当てずっぽうの答えは返さない） */
export function readWish(text: string): Wish | null {
  const s = text.trim(); if (!s) return null; const near = /近く|まわり|周り|このあたり|この辺|この(街|町|村)|(街|町|村)で/.test(s);
  if (!near && /街|町|村|里|行き方|果て|海の向こう|外の(世界|土地)|新しい土地/.test(s)) return { t: 'road' };
  const foe = LEADS.find(([re]) => re.test(s)); const lead = foe?.[1]; const rest = foe ? s.replace(foe[0], '') : s; const twist = TW.find(([re]) => re.test(rest))?.[1]; const kind: Site['kind'] | undefined = lead || /敵|主|強い|怪物|魔物|退治|倒|たおし|戦|腕試|腕だめし|賞金/.test(s) ? 'boss' : /宝|財|稼|かせ|集め|拾|もうか|儲|お金|金に|素材|掘/.test(s) ? 'gather' : /遺跡|秘密|奥|景色|眺め|古い|石碑|廃墟|隠/.test(s) ? 'reach' : undefined;
  if (!near && !lead && !kind && /よそ|隣|となり|(北|南|東|西)(に|へ|の|は|って)|遠く|道(を|は|が|順)/.test(s)) return { t: 'road' };
  if (lead || twist || kind) return { t: 'place', ...(lead ? { lead } : {}), ...(twist ? { twist } : {}), ...(kind ? { kind } : {}) };
  if (/あなた|君|きみ|おまえ|名前|だれ|誰|身の上|昔|家族|元気|仕事|調子|こんにちは|やあ|あいさつ/.test(s)) return { t: 'self' };
  return /場所|所|どこ|ダンジョン|迷宮|冒険|洞|穴|うわさ|噂|何か|なにか|面白|おもしろ|教え|近く|まわり|あたり/.test(s) ? { t: 'place' } : null;
}
/** 聞いたまま、まだ行っていない場所 */
export const waiting = (g: Game, at: string) => sitesAt(g, at).filter((x) => !g.sites[x.id]);
/** まだ知らない近くの場所。決まった冒険地が先で、そのあとは、いくらでも出てくる */
export function unheard(g: Game, at: string, n = 1): Site[] { const out = sitesOf(at).slice(1).filter((x) => !knows(g, x.id) && !g.sites[x.id]); for (let i = 0; out.length < n && i < 999; i++) { const id = `wild:${g.seed}:${at}:${i}`; if (!knows(g, id) && !g.sites[id]) out.push(siteOf(id)!); } return out; }
/** 望みに合う場所をさがす */
function seek(g: Game, at: string, w: Wish): Site | undefined { if (!w.kind && !w.twist && !w.lead) return unheard(g, at)[0]; const worth = (x: Site) => (w.lead ? (x.lead && w.lead.includes(x.lead) ? 9 : -9) : 0) + (w.twist ? (x.twist === w.twist ? 5 : -5) : 0) + (w.kind && x.kind === w.kind ? 2 : 0); return unheard(g, at, 60).map((x) => ({ x, v: worth(x) })).filter((o) => o.v > 0).sort((a, b) => b.v - a.v)[0]?.x; }
/** となりの街のうち、いま話してもらえるもの */
export const roadTips = (g: Game, at: string, rank: number) => TOWN[at]!.roads.filter((id) => !knows(g, id) && townReady(id, rank));
export const hasRoad = (g: Game, at: string, rank: number) => roadTips(g, at, rank).some((id) => !roadQuest(g, id)) || (at === FAR_TOWN && farReady(g));
/** 新しい土地への道は、頼みを1つ果たすと教えてもらえる。口がうまければ、その場で聞き出せる。道で見つけてもよい */
export const SMOOTH = 3;
const SHUT: Record<string, string> = { castle: '「城への橋は、いまは上がったままだ。下りるときは、国じゅうに知れるさ」', cloud: '「雲の上への道か。空があれでは、鳥でも引き返す。……そのうち、晴れる日が来る」', dusk: '「夕暮れの先の街？　道はある。だが、いまは夜のほうが道をふさいでいる」' };

/** 答え。got があれば、地図に書きこまれた */
export interface Reply { lines: string[]; got?: { t: 'site' | 'town' | 'far'; id: string; name: string }; /** その人の、きょうの1つを使ったか */ spent: boolean; /** 新しくひらけた土地 */ land?: string; /** その場で引き受けたクエスト */ quest?: string; /** 話術で、ついでに聞き出せた下調べの深さ */ tip?: number }
export const askedToday = (g: Game, id: string) => g.spoke[id] === g.day;
const near = (g: Game, id: string) => { g.folk[id] = Math.min(99, (g.folk[id] ?? 0) + 1); };
const say = (x: Site, key: string) => [`「${x.name}、という所がある。${x.desc}」`, x.kind === 'boss' ? hashPick([`「いるのは、${FOES[x.lead!]!.name}だ。腕に覚えがあるなら、行ってみるといい」`, `「${FOES[x.lead!]!.name}が居ついてから、だれも近づかない」`], key) : x.kind === 'gather' ? hashPick(['「手つかずの物が、まだ残っているはずだ」', '「拾いに行った者はいる。拾いきった者は、いない」'], key) : hashPick(['「奥まで行って、帰ってきた者の話は、まだ聞かない」', '「奥に何があるのか、わたしも知りたい」'], key)];
/** たずねる。1人が1日に教えてくれるのは1つ。知らないことは、くわしい人を教えてくれる */
export function ask(g: Game, id: string, w: Wish, rank: number): Reply {
  const f = FOLKS[id]!; const mates = folkOf(f.at); if (w.t === 'self') return { lines: [`「${f.role}の${f.name}だ。${f.hi}」`, closeness(g, id) >= CLOSE ? '話したいことが、まだありそうな顔をしている。' : '「あんたの話も、そのうち聞かせてくれ」'], spent: false };
  if (w.t === 'road' && f.know === 'place') { const m = mates.find((x) => x.know === 'road')!; return { lines: [`「よその街のことなら、${m.role}の${m.name}に聞くといい」`], spent: false }; }
  if (w.t === 'place' && f.know === 'road') { const m = mates.find((x) => x.know === 'place')!; return { lines: [`「このあたりのことなら、${m.role}の${m.name}のほうがくわしい」`], spent: false }; }
  if (askedToday(g, id)) return { lines: ['「きょう話せるのは、ここまでだ。また旅から帰ったら、寄ってくれ」'], spent: false };
  const use = () => { g.spoke[id] = g.day; near(g, id); };
  if (w.t === 'road') {
    const tips = roadTips(g, f.at, rank); const to = tips.find((x) => regionOpen(g, TOWN[x]!.land)) ?? tips.find((x) => !roadQuest(g, x)) ?? tips[0];
    if (to && !regionOpen(g, TOWN[to]!.land) && talkOf(g) < SMOOTH) { const had = roadQuest(g, to); if (had) return { lines: [`「${REGION[TOWN[to]!.land]!.name}への道か。頼んだことが片づいたら、話すよ」`], spent: false }; const q = addRoad(g, f.at, to, `${f.role}の${f.name}`); use(); return { lines: [`「${REGION[TOWN[to]!.land]!.name}への道なら、知っている。ただし、先に1つ頼まれてくれ」`, `「${q.text}。それだけだ」`], quest: q.title, spent: true }; }
    if (to) { const fresh = !regionOpen(g, TOWN[to]!.land); hear(g, to); use(); return { lines: [`「${TIP[to]}」`, '「街の名は、' + PLACES[to]!.name + '。気をつけて行きな」'], got: { t: 'town', id: to, name: PLACES[to]!.name }, spent: true, ...(fresh ? { land: REGION[TOWN[to]!.land]!.name } : {}) }; }
    if (f.at === FAR_TOWN && farReady(g) && farOpen(g) < FAR_MAX) { const k = farOpen(g) + 1; hear(g, `far:${k}`); use(); const name = farName(g, k); return { lines: ['「地図の端が、また逃げた。いや、広がったと言うべきかな」', `「見えたのは、${name}。まだ、だれの足あとも無い」`], got: { t: 'far', id: `far:${k}`, name }, spent: true, land: name }; }
    const shut = TOWN[f.at]!.roads.find((id) => !knows(g, id) && SHUT[id]); if (shut) return { lines: [SHUT[shut]!], spent: false };
    return { lines: [f.at === FAR_TOWN ? '「この先は、まだ霧の中だ。いちばん新しい土地を、先に見てきてくれ」' : '「この街から行ける所は、もうぜんぶ教えたよ。よその街で聞けば、もっと先の話があるだろう」'], spent: false };
  }
  const x = seek(g, f.at, w); if (!x) return { lines: ['「そういう所は、このあたりでは聞かないな。ほかの話なら、ある」'], spent: false };
  hear(g, x.id); use(); const tip = Math.min(3, Math.floor(talkOf(g) / 2)); if (tip) tipSite(g, x.id, tip); return { lines: [...say(x, x.id), ...(tip ? ['「……あんた、聞き上手だな。中のことも、少し教えておこう」'] : [])], got: { t: 'site', id: x.id, name: x.name }, spent: true, ...(tip ? { tip } : {}) };
}
/** ごちそうするか、ほしがっている特産品をわたすと、同じ日にもう1つ話してくれる */
export const treatCost = (g: Game) => 25 + TOWN[g.at]!.level * 15;
export const treatWare = (g: Game) => TOWN[g.at]!.wants.find((id) => (g.goods[id] ?? 0) > 0);
export function treat(g: Game, id: string, cost: number, ware?: string): boolean { if (!askedToday(g, id)) return false; if (ware) { if (!(g.goods[ware] ?? 0)) return false; dropWare(g, ware, 1); near(g, id); } else { if (g.gold < cost) return false; g.gold -= cost; } delete g.spoke[id]; near(g, id); return true; }
/** なじみの深さ。たまると、打ち明け話が1度だけ聞ける */
export const CLOSE = 3; export const closeness = (g: Game, id: string) => g.folk[id] ?? 0; export const canDeep = (g: Game, id: string) => closeness(g, id) >= CLOSE && !knows(g, `deep:${id}`);
/** 打ち明け話。とっておきの場所も1つ教えてくれる */
export function confide(g: Game, id: string): Reply & { up: number | null } { const f = FOLKS[id]!; hear(g, `deep:${id}`); const x = seek(g, f.at, { t: 'place', twist: 'hoard' }) ?? unheard(g, f.at)[0]!; hear(g, x.id); return { lines: [`「${f.deep}」`, '「……聞いてくれた礼に、とっておきの場所を教えよう」', ...say(x, x.id)], got: { t: 'site', id: x.id, name: x.name }, spent: false, up: trust(g, f.at, 12) }; }
/** 盤の8割をめくって果たしたとき、道で見つかるもの。奥をめざす冒険なら、よその街への道のこともある */
export function stumble(g: Game, x: Site, rank: number): { t: 'site' | 'town'; id: string; name: string } | null { if (x.far) return null; const to = x.kind === 'reach' ? roadTips(g, x.at, rank)[0] : undefined; if (to) { hear(g, to); return { t: 'town', id: to, name: PLACES[to]!.name }; } const y = unheard(g, x.at)[0]!; hear(g, y.id); return { t: 'site', id: y.id, name: y.name }; }

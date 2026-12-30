/** ターン開始時に起こるイベント。cond を満たすものから抽選される。選択肢の結果は StatePatch で書く */
import type { GameState, StatKey, StatePatch } from '../core/types';

export interface EventChoice {
  label: string;
  check?: { stat: StatKey; dc: number };
  text: string; patch: StatePatch;
  failText?: string; failPatch?: StatePatch;
}
export interface GameEvent {
  id: string; title: string; text: string; once?: boolean; weight: number;
  cond: (s: GameState) => boolean; choices: EventChoice[];
}

const owned = (s: GameState) => Object.values(s.bases).filter((b) => b.owner === 'wolf').length;
const isAlly = (s: GameState, id: string) => s.chars[id]?.status === 'ally';
const isEnemy = (s: GameState, id: string) => s.chars[id]?.status === 'enemy';

export const EVENTS: GameEvent[] = [
  { id: 'refugees', title: '灰の難民', weight: 10, cond: (s) => s.turn >= 2,
    text: '焼け出された難民の列が砦の前で足を止めた。先頭の老人が、何も言わずに頭を下げる。',
    choices: [
      { label: '受け入れる（食料-30）', text: '門を開けた。泣き声と、湯気と、少しの笑い声が砦に満ちる。何人かは槍を手に取った。', patch: { resources: { food: -30, troops: 35, karma: 8 }, reputation: { hero: 5 } } },
      { label: '働ける者だけ選ぶ', text: '列は二つに分けられた。選ばれなかった者たちは、来た時より静かに去っていった。', patch: { resources: { troops: 45, karma: -5 }, reputation: { tyrant: 4 } } },
      { label: '身ぐるみ剥いで追い返す', text: '彼らが最後まで隠していた小さな銀の匙まで、灰狼衆は見逃さなかった。', patch: { resources: { gold: 45, karma: -12 }, reputation: { villain: 7 } } },
    ] },
  { id: 'peddler', title: '夜霧の行商人', weight: 9, cond: () => true,
    text: '「旦那、いいモノありますぜ」。霧の中から現れた行商人の荷は、どれも出所を聞けない品ばかりだ。',
    choices: [
      { label: '毒薬を買う（金-40）', text: '小瓶の中で、紫の液体が楽しげに揺れた。', patch: { resources: { gold: -40 }, items: { add: [{ name: '眠り茸の毒薬', kind: 'poison', desc: '無味無臭。行動文に「眠り茸の毒薬」と書けば判定+2。' }] } } },
      { label: '変装道具を買う（金-40）', text: '髭が三種類、鬘が二つ。試着した全員が、同じ顔になった。', patch: { resources: { gold: -40 }, items: { add: [{ name: '変装道具一式', kind: 'misc', desc: '髭が三種類。潜入や偽伝令に使えば判定+2。' }] } } },
      { label: '荷ごと奪う', check: { stat: 'might', dc: 9 }, text: '行商人は荷を置いて霧に消えた。……足音が、最初からなかった気がする。', patch: { resources: { gold: 70, karma: -8 }, reputation: { villain: 5 }, items: { add: [{ name: '魔王の指輪', kind: 'treasure', desc: '嵌めると囁き声が聞こえる。' }] } },
        failText: '振り上げた腕が、霧の中で何かに掴まれた。気づけば財布だけが消えていた。', failPatch: { resources: { gold: -50, karma: -4 } } },
    ] },
  { id: 'deserters', title: '帝国の脱走兵', weight: 8, cond: (s) => !!s.factions.coffin?.alive,
    text: '鉄棺帝国の軍装をつけた一団が投降してきた。「死んでからも働かされるのは、御免だ」',
    choices: [
      { label: '迎え入れる', text: '彼らは帝国の徽章を焚き火に放り込んだ。よく燃えた。', patch: { resources: { troops: 40 }, factions: [{ id: 'coffin', relation: -8 }], reputation: { hero: 2 } } },
      { label: '二重間諜に仕立てる', check: { stat: 'wit', dc: 10 }, text: '「戻れ。そして、こう報告しろ」。翌週、帝国の配置図が届いた。', patch: { bases: [{ id: 'mine', addTags: ['内通者'] }, { id: 'castle', addTags: ['内通者'] }], reputation: { schemer: 5 } },
        failText: '間諜は確かに戻った。そして、全部喋った。', failPatch: { bases: [{ id: 'mine', addTags: ['厳戒'] }] } },
      { label: '帝国に突き返して恩を売る', text: '引き渡しの朝、彼らは一度も振り返らなかった。', patch: { resources: { gold: 60, karma: -8 }, factions: [{ id: 'coffin', relation: 15 }], reputation: { villain: 4 } } },
    ] },
  { id: 'garm_past', title: 'ガルムの昔話', once: true, weight: 9, cond: (s) => isAlly(s, 'garm') && s.turn >= 3,
    text: '夜番の焚き火で、ガルムがぽつりと言った。「先代は、最期まで民を逃がしておられた。……若は、どんな領主になりなさる」',
    choices: [
      { label: '「先代の道を継ぐ」', text: '老兵は何度も頷き、それきり黙って火を見ていた。翌朝の彼の声は、いつもの倍は大きかった。', patch: { resources: { karma: 5 }, chars: [{ id: 'garm', loyalty: 12, maxTroops: 20, addTags: ['忠義'] }], reputation: { hero: 4 } } },
      { label: '「勝てる領主だ」', text: '「……それも、よろしかろう」。火の粉が一つ、夜空に消えた。', patch: { chars: [{ id: 'garm', loyalty: -4 }, { id: 'noa', stats: { might: 1 } }], reputation: { tyrant: 3 } } },
      { label: '「面白い領主さ」', text: '一拍置いて、ガルムは腹を抱えて笑った。五年ぶりの大笑いだったという。', patch: { chars: [{ id: 'garm', loyalty: 6 }, { id: 'tsubame', loyalty: 5 }], reputation: { schemer: 3 } } },
    ] },
  { id: 'tsubame_debt', title: '燕に届いた手紙', once: true, weight: 9, cond: (s) => isAlly(s, 'tsubame') && s.turn >= 4 && !!s.factions.banquet?.alive,
    text: 'ツバメ宛ての手紙。差出人は夜宴商会。『戻れば、過去は水に流す』。彼女は手紙をひらひらさせて言った。「で、アンタはいくら出す？」',
    choices: [
      { label: '倍額を出す（金-80）', text: '「……バカだね、アンタ」。金貨を数える指が、少しだけ震えていた。', patch: { resources: { gold: -80 }, chars: [{ id: 'tsubame', loyalty: 22, affection: 15 }] } },
      { label: '「金は出せない。だが背中は預ける」', check: { stat: 'charm', dc: 9 }, text: 'ツバメは手紙を破り捨てた。「……それ、ずるいよ」', patch: { chars: [{ id: 'tsubame', loyalty: 26, affection: 20, addTags: ['忠義'] }], reputation: { hero: 3 } },
        failText: '「格好つけても腹は膨れないんだけど」。冷たい目だった。', failPatch: { chars: [{ id: 'tsubame', loyalty: -14 }] } },
      { label: '戻ったふりをさせて商会を探る', text: '「あは、いいねそれ」。三日後、商会の帳簿の写しが机に置かれていた。', patch: { bases: [{ id: 'port', addTags: ['内通者'] }, { id: 'ferry', addTags: ['内通者'] }], reputation: { schemer: 6 } } },
    ] },
  { id: 'melchi_book', title: '術師のおねだり', once: true, weight: 8, cond: (s) => isAlly(s, 'melchi') && s.turn >= 3,
    text: 'メルキオラが珍しく興奮している。「地下から灰血の結晶が出ました。解剖用の……いえ、実験用の献体を数名、いただけますか？」',
    choices: [
      { label: '志願者を募る（控えの兵-15）', text: '志願者は、三倍に増えた影とともに戻ってきた。本人たちは調子がいいと言っている。', patch: { resources: { troops: -15 }, chars: [{ id: 'melchi', loyalty: 10, stats: { wit: 1 }, maxTroops: 20 }] } },
      { label: '捕虜を使わせる', text: '地下から響いた声について、城内では誰も口にしない。', patch: { resources: { karma: -14 }, chars: [{ id: 'melchi', loyalty: 16, stats: { wit: 1 } }], battleMods: [{ type: 'buff_atk', side: 'ally', value: 25, label: '灰血強化兵', baseId: null }], reputation: { villain: 7 } } },
      { label: '却下。結晶は封印する', text: '「……嘆かわしい」。彼は三日、口をきかなかった。', patch: { resources: { karma: 4 }, chars: [{ id: 'melchi', loyalty: -10 }] } },
    ] },
  { id: 'crimson_trial', title: '異端審問の召喚状', once: true, weight: 9, cond: (s) => s.turn >= 5 && !!s.factions.crimson?.alive && isEnemy(s, 'balthazar'),
    text: '紅蓮教国から召喚状が届いた。罪状は「灰血を帯びて生存していること」。出頭すれば赦免もあり得るという。',
    choices: [
      { label: '堂々と出頭して論破する', check: { stat: 'wit', dc: 11 }, text: '「では、燃えぬ聖女は灰血ではないのか」。審問の場が、凍りついた。', patch: { factions: [{ id: 'crimson', relation: 10 }], bases: [{ id: 'cathedral', addTags: ['疑心暗鬼'] }], chars: [{ id: 'balthazar', loyalty: -30, addTags: ['疑心暗鬼'] }], reputation: { schemer: 5, hero: 3 } },
        failText: '判決は三十秒で出た。火刑台から逃げる背中に、鐘の音が追いすがる。', failPatch: { factions: [{ id: 'crimson', relation: -20, stance: 'war' }], chars: [{ id: 'noa', troops: -60 }] } },
      { label: '召喚状を燃やして送り返す', text: '灰の入った封筒は、教国の議場で丁重に開封されたという。', patch: { factions: [{ id: 'crimson', relation: -20, stance: 'war' }], reputation: { tyrant: 4 }, chars: [{ id: 'garm', loyalty: 5 }] } },
      { label: '贖宥金を積む（金-90）', text: '罪には値段があった。良心的な価格設定である。', patch: { resources: { gold: -90 }, factions: [{ id: 'crimson', relation: 20 }] } },
    ] },
  { id: 'fang_hunt', title: '蒼牙の狩猟祭', once: true, weight: 9, cond: (s) => s.turn >= 3 && !!s.factions.fang?.alive && s.factions.fang.stance !== 'war',
    text: '獣王ザンガから、骨に刻まれた招待状。『狩る。食う。来い』',
    choices: [
      { label: '参加して大物を狙う', check: { stat: 'might', dc: 10 }, text: '仕留めた大猪は、砦の門より大きかった。獣王が背中を叩く。骨が軋んだ。「兄弟！」', patch: { resources: { food: 70 }, factions: [{ id: 'fang', relation: 30 }], chars: [{ id: 'zanga', affection: 25 }] },
        failText: '狩られかけたのはお前の方だった。蒼牙の民は、それはそれで大いに笑った。', failPatch: { resources: { food: 20 }, factions: [{ id: 'fang', relation: 10 }], chars: [{ id: 'noa', troops: -30 }] } },
      { label: '留守の森を探らせる', check: { stat: 'stealth', dc: 10 }, text: '祭りの太鼓が鳴る間に、森の抜け道はすべて地図になった。', patch: { bases: [{ id: 'forest', addTags: ['内通者'] }], items: { add: [{ name: '蒼牙の森の見取り図', kind: 'letter', desc: '獣道まで記された地図。行動文に書けば判定+2。' }] }, reputation: { schemer: 4 } },
        failText: '獣の鼻を、甘く見ていた。', failPatch: { factions: [{ id: 'fang', relation: -25, stance: 'war' }] } },
      { label: '丁重に断る', text: '返事はなかった。ただ、生の猪が一頭、門前に置かれていた。', patch: { resources: { food: 25 }, factions: [{ id: 'fang', relation: -4 }] } },
    ] },
  { id: 'loan', title: 'ドン・ブルーノの融資', once: true, weight: 8, cond: (s) => s.gold < 120 && isEnemy(s, 'bruno') && s.factions.banquet?.stance !== 'war',
    text: '「お困りのようやな！ 利子はほんの気持ちや、気持ち！」。差し出された証文の字は、虫眼鏡でも読めない。',
    choices: [
      { label: '借りる（金+180）', text: '「まいど！」。握手した手は、なかなか離してもらえなかった。', patch: { resources: { gold: 180 }, factions: [{ id: 'banquet', relation: 8 }], chars: [{ id: 'bruno', affection: 10 }], bases: [{ id: 'fort', addTags: ['借金'] }] } },
      { label: '証文を逆手に取る', check: { stat: 'wit', dc: 11 }, text: '「この条文だと、払うのはそちらですね」。ブルーノの葉巻が落ちた。', patch: { resources: { gold: 140 }, chars: [{ id: 'bruno', loyalty: -20, addTags: ['弱み'] }], reputation: { schemer: 6 } },
        failText: '読み違えた。なぜか手数料だけ取られた。', failPatch: { resources: { gold: -40 } } },
      { label: '追い返す', text: '「後悔するで〜！」。声だけはいつまでも聞こえていた。', patch: { factions: [{ id: 'banquet', relation: -5 }] } },
    ] },
  { id: 'brunna_letter', title: '鉄姫の密書', once: true, weight: 10, cond: (s) => s.turn >= 5 && isEnemy(s, 'brunna') && (s.karma >= 10 || s.rep.hero >= 10),
    text: '封蝋のない手紙。『貴殿が噂どおりの人物なら、骨鉱山の民を助けてほしい。私は、剣を向けねばならぬ身だ』',
    choices: [
      { label: '救出作戦を決行する', check: { stat: 'stealth', dc: 10 }, text: '夜明け、鉱山から七十人が歩いて出てきた。城壁の上で、鉄姫が兜を脱ぎ、深く頭を下げている。', patch: { chars: [{ id: 'brunna', loyalty: -40, affection: 40 }], battleMods: [{ type: 'defect', charId: 'brunna', label: 'ブリュンナ 寝返り', baseId: null }], resources: { troops: 30, karma: 8 }, reputation: { hero: 8 } },
        failText: '助け出せたのは、半分だった。残りの名前を、お前は覚えることにした。', failPatch: { chars: [{ id: 'brunna', loyalty: -15, affection: 15 }], bases: [{ id: 'mine', addTags: ['厳戒'] }], resources: { troops: -20 } } },
      { label: '手紙を棺帝に売る', text: '高く売れた。手紙の主がその後どうなったかは、聞かなかった。', patch: { resources: { gold: 150, karma: -18 }, chars: [{ id: 'brunna', affection: -40, addTags: ['恨み'], troops: -80 }], factions: [{ id: 'coffin', relation: 20 }], reputation: { villain: 10 } } },
      { label: '罠と見て黙殺する', text: '手紙は引き出しの奥にしまわれた。', patch: { chars: [{ id: 'brunna', affection: -5 }] } },
    ] },
  { id: 'hero_volunteers', title: '灰色の旗の下へ', weight: 14, cond: (s) => s.rep.hero >= 30,
    text: '義勇兵が集まってきた。「あんたの噂を聞いた。あんたなら、変えてくれるんだろ」',
    choices: [
      { label: '共に戦おう', text: '不揃いな槍が、一斉に掲げられた。', patch: { resources: { troops: 70, karma: 3 }, reputation: { hero: 3 } } },
      { label: '故郷を守れと諭す', text: '彼らは帰っていった。そして隣国で、同じ旗を揚げた。', patch: { bases: [{ id: 'gate', addTags: ['暴動'] }, { id: 'ferry', addTags: ['内通者'] }], reputation: { hero: 5 } } },
    ] },
  { id: 'tyrant_tribute', title: '怯えた使者', weight: 14, cond: (s) => s.rep.tyrant >= 30,
    text: '近隣の村々の使者が、床に額をつけている。「ど、どうか、これで……」',
    choices: [
      { label: '貢物を受け取る', text: '荷車の中身より、彼らの安堵の溜息の方が印象に残った。', patch: { resources: { gold: 110, food: 40 }, reputation: { tyrant: 3 } } },
      { label: '倍を要求する', text: '翌日、本当に倍が届いた。空になった村の名は、地図から消された。', patch: { resources: { gold: 200, food: 60, karma: -12 }, bases: [{ id: 'fort', addTags: ['恐怖支配'] }], reputation: { tyrant: 7 } } },
      { label: '返して、守ると約束する', text: '使者は何度も振り返りながら帰った。信じていいのか、迷うように。', patch: { resources: { karma: 12 }, reputation: { hero: 7, tyrant: -10 } } },
    ] },
  { id: 'schemer_guest', title: '盤上の客人', weight: 13, cond: (s) => s.rep.schemer >= 30,
    text: '覆面の客が、駒をひとつ卓に置いた。「貴殿の策、毎度楽しく拝見している。ひとつ、賭けをしないか」',
    choices: [
      { label: '受けて立つ', check: { stat: 'wit', dc: 11 }, text: '三十手目で客は笑い、覆面を置いて消えた。中に、敵国の軍議録が縫い込まれていた。', patch: { bases: [{ id: 'castle', addTags: ['内通者', '疑心暗鬼'] }, { id: 'cathedral', addTags: ['内通者', '疑心暗鬼'] }], reputation: { schemer: 4 } },
        failText: '詰まされた。「次は国を賭けよう」。金庫が、少し軽い。', failPatch: { resources: { gold: -70 } } },
      { label: '客ごと買い取る（金-80）', text: '「……はは、それは読めなかった」。', patch: { resources: { gold: -80 }, newChars: [{ name: 'ハクロ', epithet: '盤上の客人', cls: 'rogue', stats: { might: 4, wit: 8, charm: 6, stealth: 7 }, maxTroops: 110, loyalty: 60 }] } },
    ] },
  { id: 'villain_market', title: '黒い招待状', weight: 13, cond: (s) => s.rep.villain >= 30,
    text: '黒い封筒。悪名高き者だけが招かれる闇競売への招待状だ。今夜の目玉は「敵将の寝室の鍵」。',
    choices: [
      { label: '競り落とす（金-90）', text: '木槌の音。視線が集まる。悪くない気分だ。', patch: { resources: { gold: -90 }, items: { add: [{ name: '敵将の寝室の鍵', kind: 'key', desc: '誰の寝室かは、開けてのお楽しみ。暗殺・誘拐の行動文に書けば判定+2。' }] }, reputation: { villain: 2 } } },
      { label: '会場ごと襲う', check: { stat: 'might', dc: 11 }, text: '悪党の宝を悪党が奪う。誰も通報できないのが素晴らしい。', patch: { resources: { gold: 180 }, reputation: { villain: 6 }, factions: [{ id: 'banquet', relation: -20 }] },
        failText: '客は全員、お前より悪党だった。', failPatch: { resources: { gold: -60, troops: -30 } } },
      { label: '衛兵に通報する', text: '一斉摘発。なぜか感謝状が届いた。居心地が悪い。', patch: { resources: { karma: 12, gold: 40 }, reputation: { hero: 5, villain: -8 } } },
    ] },
  { id: 'ash_storm', title: '灰嵐', weight: 6, cond: (s) => s.turn >= 4,
    text: '空が黒く沈み、灰が雪のように降り始めた。灰血を含む嵐だ。浴びれば力を得る者もいる。死ぬ者は、もっといる。',
    choices: [
      { label: '兵を屋内に退避させる', text: '一昼夜、窓を叩く灰の音を聞いて過ごした。', patch: { resources: { food: -20 } } },
      { label: '自ら灰を浴びる', check: { stat: 'might', dc: 10 }, text: '血管が灰色に光る。視界が、やけに澄んでいた。', patch: { chars: [{ id: 'noa', stats: { might: 1 }, maxTroops: 30 }], reputation: { tyrant: 2 } },
        failText: '三日間の高熱。夢の中で、骸の王が笑っていた。', failPatch: { chars: [{ id: 'noa', troops: -80 }] } },
      { label: '嵐に紛れて敵の荷を襲う', check: { stat: 'stealth', dc: 9 }, text: '灰の中では、誰もが亡霊だ。亡霊は、荷車ごと消えた。', patch: { resources: { gold: 60, food: 50 }, factions: [{ id: 'coffin', relation: -5 }] },
        failText: '方向を見失い、同じ岩の周りを六周した。', failPatch: { resources: { troops: -20 } } },
    ] },
  { id: 'coalition', title: '灰狼討伐連合', weight: 0, cond: () => false,
    text: '諸勢力の旗が、ひとつの天幕の下に集った。議題はただひとつ——『灰狼を討つ』。包囲網が、完成した。',
    choices: [
      { label: '離間の書状を撒く', check: { stat: 'wit', dc: 11 }, text: '「灰狼の次は貴国だ」。同じ文面が全員に届いた時、連合は互いの背中を見始めた。', patch: { factions: [{ id: 'banquet', relation: 15, stance: 'truce' }, { id: 'fang', relation: 15, stance: 'truce' }], reputation: { schemer: 6 } },
        failText: '書状は連合の軍議で回し読みされ、良い余興になった。', failPatch: { factions: [{ id: 'banquet', relation: -8 }] } },
      { label: '「まとめて来い」と布告する', text: '灰狼衆が吼えた。恐怖はある。それ以上に、血が沸いている。', patch: { battleMods: [{ type: 'buff_atk', side: 'ally', value: 30, label: '背水の陣', baseId: null }], resources: { ap: 1 }, reputation: { tyrant: 4 }, chars: [{ id: 'garm', loyalty: 8 }, { id: 'tsubame', loyalty: 5 }] } },
      { label: '守りを固める（金-50）', text: '石を積む音が、夜通し響いた。', patch: { resources: { gold: -50 }, bases: [{ id: 'fort', defense: 20, garrison: 40, addTags: ['要塞化'] }] } },
    ] },
  { id: 'last_piece', title: '骸冠の呼び声', once: true, weight: 40, cond: (s) => owned(s) >= 5,
    text: '集めた欠片が夜ごと囁く。『被れ。被れば、すべてが跪く』',
    choices: [
      { label: '囁きに身を委ねる', text: '一瞬だけ、冥州のすべての心臓の音が聞こえた。', patch: { resources: { karma: -15 }, chars: [{ id: 'noa', stats: { might: 2, wit: 1 }, maxTroops: 40 }], title: '骸冠を戴く者', reputation: { tyrant: 10 } } },
      { label: '欠片を布で包み、鎖で縛る', text: '「重いですな」とガルムが言う。「重い方がいい」とお前は答えた。', patch: { resources: { karma: 15 }, reputation: { hero: 10 }, battleMods: [{ type: 'buff_def', side: 'ally', value: 30, label: '揺るがぬ心', baseId: null }] } },
      { label: '欠片を餌に諸侯を釣る', text: '偽の欠片が三つ、競りにかけられた。真作は、ずっとお前の枕の下だ。', patch: { resources: { gold: 220 }, reputation: { schemer: 9 } } },
    ] },
];

export const EVENT: Record<string, GameEvent> = Object.fromEntries(EVENTS.map((e) => [e.id, e]));

import type { ClassId, Stats } from '../core/types';

export interface CharDef {
  id: string; name: string; epithet: string; faction: string; cls: ClassId; baseId: string; lord?: boolean;
  stats: Stats; troops: number; skills: string[]; loyalty: number;
  bio: string;
  /** 効きやすい調略／効きにくい調略（intents.ts の id） */
  weak: string[]; resist: string[]; hint: string;
  aliases: string[];
  lines: { join: string; capture: string; refuse: string; battle: string };
}

const st = (might: number, wit: number, charm: number, stealth: number): Stats => ({ might, wit, charm, stealth });

export const CHARACTERS: CharDef[] = [
  // ───── 灰狼衆 ─────
  { id: 'noa', name: 'ノア', epithet: '灰狼の当主', faction: 'wolf', cls: 'sword', baseId: 'fort', lord: true,
    stats: st(7, 6, 7, 5), troops: 150, skills: ['ashblade', 'wolfhowl'], loyalty: 100,
    bio: 'お前自身。灰血を浴びて生き延びた、灰狼家最後の当主。', weak: [], resist: [], hint: '', aliases: ['ノア', '当主', '俺', '私', '自分', '自ら'],
    lines: { join: '', capture: '', refuse: '', battle: '灰狼の牙、まだ折れてはいない！' } },
  { id: 'garm', name: 'ガルム', epithet: '老いた城壁', faction: 'wolf', cls: 'guard', baseId: 'fort',
    stats: st(8, 4, 5, 2), troops: 180, skills: ['taunt', 'ironwall'], loyalty: 88,
    bio: '先々代から仕える巨漢の老盾兵。小言が長いが、背中は誰より広い。', weak: ['feast'], resist: ['bribe'], hint: '酒と昔話に弱い', aliases: ['ガルム', '爺', '老盾'],
    lines: { join: '若、ようやく帰れましたな。', capture: '……斬れ。灰狼の名は売らん。', refuse: '年寄りをからかうでない。', battle: '若、後ろは見なさるな。' } },
  { id: 'tsubame', name: 'ツバメ', epithet: '宵闇の抜け忍', faction: 'wolf', cls: 'rogue', baseId: 'fort',
    stats: st(5, 6, 6, 9), troops: 110, skills: ['nightswallow', 'smokebomb'], loyalty: 66,
    bio: '夜宴商会から抜けた凄腕の忍び。口は悪く、報酬と甘味にだけ誠実。', weak: ['bribe', 'feast'], resist: ['threaten'], hint: '甘味と現金に目がない', aliases: ['ツバメ', '抜け忍', '忍び'],
    lines: { join: 'ま、給金が出るなら文句ないよ。', capture: '縄、きつい。ゆるめてくれたら考える。', refuse: '安いね、アンタの口説き文句。', battle: '五つ数える前に終わらせる。' } },
  { id: 'melchi', name: 'メルキオラ', epithet: '追放された宮廷術師', faction: 'wolf', cls: 'mage', baseId: 'fort',
    stats: st(2, 9, 4, 4), troops: 100, skills: ['blackrain', 'soulstitch'], loyalty: 60,
    bio: '禁書を読みすぎて帝国を追われた術師。良心の代わりに好奇心がある。', weak: ['ritual', 'trade'], resist: ['charity'], hint: '禁書と珍品をちらつかせると早い', aliases: ['メルキオラ', '術師', '魔術師'],
    lines: { join: '面白い実験になりそうですね。', capture: '拷問器具の改良案なら、二つほど。', refuse: '論拠が弱い。出直してください。', battle: '静かに。いま計算しています。' } },

  // ───── 鉄棺帝国 ─────
  { id: 'gardrik', name: 'ガルドリク', epithet: '棺帝', faction: 'coffin', cls: 'mage', baseId: 'castle', lord: true,
    stats: st(8, 8, 4, 2), troops: 330, skills: ['deathmarch', 'soulstitch'], loyalty: 100,
    bio: '自らの死後も帝位を譲らなかった骸の皇帝。骸冠の最大の欠片を頭蓋に埋め込む。', weak: ['ritual', 'rumor'], resist: ['threaten', 'seduce', 'bribe'], hint: '亡き皇后の魂に執着している', aliases: ['ガルドリク', '棺帝', '皇帝'],
    lines: { join: '……よかろう。貴様の治世、墓の下より見定める。', capture: '余を捕らえたか。二度目の死は退屈せずに済みそうだ。', refuse: '生者の言葉は、軽い。', battle: '跪け。死は平等である。' } },
  { id: 'brunna', name: 'ブリュンナ', epithet: '鉄姫', faction: 'coffin', cls: 'guard', baseId: 'mine',
    stats: st(8, 5, 6, 2), troops: 210, skills: ['coffinlid', 'ironwall'], loyalty: 74,
    bio: '民を人質に取られ帝国に仕える女騎士。不正を憎むが、笑い方を忘れた。', weak: ['negotiate', 'charity', 'rescue'], resist: ['bribe', 'seduce'], hint: '故郷の民を人質に取られている', aliases: ['ブリュンナ', '鉄姫', '女騎士'],
    lines: { join: 'この盾、今度こそ正しい者のために。', capture: '民に手を出さぬなら、私は何でも受け入れる。', refuse: '……下劣な。', battle: '退いて。あなたを潰したくない。' } },
  { id: 'oswald', name: 'オズワルト', epithet: '螺子巻き博士', faction: 'coffin', cls: 'gunner', baseId: 'castle',
    stats: st(4, 9, 3, 3), troops: 170, skills: ['gearstorm', 'cannon'], loyalty: 48,
    bio: '死体に歯車を詰める天才技師。予算をくれる者が正義。', weak: ['bribe', 'trade', 'ritual'], resist: ['charity', 'rumor'], hint: '研究予算が削られて不満を抱えている', aliases: ['オズワルト', '博士', '技師'],
    lines: { join: '予算は？ 上限なし？ ……神か！', capture: '待て、手は傷つけるな！ 手は！', refuse: '桁がひとつ足りんなァ。', battle: '実地試験、開始ィ！' } },

  // ───── 紅蓮教国 ─────
  { id: 'ignacia', name: 'イグナシア', epithet: '燃える聖女', faction: 'crimson', cls: 'mage', baseId: 'cathedral', lord: true,
    stats: st(3, 7, 9, 3), troops: 270, skills: ['purge', 'saintheal'], loyalty: 100,
    bio: '炎に焼かれて死なぬ聖女。その奇跡が灰血の呪いだと、本人だけが知っている。', weak: ['rumor', 'infiltrate', 'threaten'], resist: ['bribe', 'seduce'], hint: '奇跡の正体が灰血だと暴かれるのを恐れている', aliases: ['イグナシア', '聖女'],
    lines: { join: '……私の嘘ごと、燃やしてくださるのね。', capture: '火刑ならお断りよ。燃えないもの、私。', refuse: 'その誘惑、灰にして差し上げます。', battle: '祈りなさい。間に合ううちに。' } },
  { id: 'balthazar', name: 'バルタザル', epithet: '異端審問官', faction: 'crimson', cls: 'priest', baseId: 'gate',
    stats: st(5, 7, 3, 5), troops: 180, skills: ['inquisition', 'heal'], loyalty: 82,
    bio: '全人類を容疑者と見なす審問官。味方の密告書だけで書庫が三つある。', weak: ['disinfo', 'rumor'], resist: ['bribe', 'seduce', 'negotiate'], hint: '味方の裏切りを常に疑っている', aliases: ['バルタザル', '審問官'],
    lines: { join: '貴様も有罪だ。だが、最後に裁いてやろう。', capture: 'これは殉教だ。記録せよ！', refuse: '今の発言は証拠として記録した。', battle: '判決、有罪。弁明は炎に言え。' } },
  { id: 'mireille', name: 'ミレイユ', epithet: '火槍の戦乙女', faction: 'crimson', cls: 'lancer', baseId: 'cathedral',
    stats: st(8, 4, 7, 4), troops: 200, skills: ['flamelance', 'pierce'], loyalty: 62,
    bio: '一騎打ちを愛する陽気な槍使い。信仰より好敵手を探している。', weak: ['duel', 'feast'], resist: ['threaten', 'poison'], hint: '強者との一騎打ちに飢えている', aliases: ['ミレイユ', '火槍', '戦乙女'],
    lines: { join: 'あんたの隣が一番面白そうだ！', capture: '負けた負けた！ で、再戦はいつ？', refuse: '口じゃなく槍で来なよ。', battle: 'さあ、燃える戦をしよう！' } },

  // ───── 夜宴商会 ─────
  { id: 'violetta', name: 'ヴィオレッタ', epithet: '毒蛾夫人', faction: 'banquet', cls: 'mage', baseId: 'port', lord: true,
    stats: st(2, 9, 9, 7), troops: 230, skills: ['mothdust', 'sweetword'], loyalty: 100,
    bio: '夜宴商会の女主人。微笑みは無料、その先は時価。', weak: ['trade', 'negotiate'], resist: ['poison', 'seduce', 'threaten'], hint: '対等な取引相手には驚くほど誠実', aliases: ['ヴィオレッタ', '毒蛾夫人', '夫人', '女主人'],
    lines: { join: 'いいわ。あなたに投資してあげる。', capture: 'あら、縛るのはお好き？ 高くつくわよ。', refuse: 'お話にならないお値段ね。', battle: 'さあ皆様、今宵の余興ですわ。' } },
  { id: 'crow', name: 'クロウ', epithet: '黒鴉の暗殺者', faction: 'banquet', cls: 'rogue', baseId: 'ferry',
    stats: st(6, 6, 3, 10), troops: 130, skills: ['nightswallow', 'venom'], loyalty: 44,
    bio: 'ツバメの元相棒。借金の証文で商会に縛られている無口な男。', weak: ['bribe', 'rescue', 'trade'], resist: ['threaten', 'seduce'], hint: '商会への借金さえ消えれば自由になれる', aliases: ['クロウ', '黒鴉', '暗殺者'],
    lines: { join: '……証文、燃やしたのか。なら、借りはお前にある。', capture: '殺せ。……できれば、静かに。', refuse: '……断る。', battle: '……悪く思うな。' } },
  { id: 'bruno', name: 'ドン・ブルーノ', epithet: '借金取りの大親分', faction: 'banquet', cls: 'gunner', baseId: 'port',
    stats: st(6, 6, 6, 3), troops: 190, skills: ['debt', 'cannon'], loyalty: 50,
    bio: '腹と声の大きい金貸し。義理人情も担保に取る。', weak: ['bribe', 'feast', 'trade'], resist: ['charity', 'threaten'], hint: '現金を積めば母親でも値札をつける', aliases: ['ブルーノ', 'ドン', '借金取り'],
    lines: { join: 'ガハハ！ お前さん、ええ客や！', capture: 'わ、わしの身代金は高いで！？', refuse: '利子にもならんわ！', battle: '払えんなら、体で払ってもらおか！' } },

  // ───── 蒼牙の民 ─────
  { id: 'zanga', name: 'ザンガ', epithet: '獣王', faction: 'fang', cls: 'beast', baseId: 'forest', lord: true,
    stats: st(10, 4, 7, 4), troops: 280, skills: ['beastking', 'roar'], loyalty: 100,
    bio: '素手で竜を絞めた蒼牙の王。難しい話は三行まで。', weak: ['duel', 'feast'], resist: ['poison', 'disinfo', 'threaten'], hint: '拳で語った相手と、飯をくれた相手は兄弟', aliases: ['ザンガ', '獣王'],
    lines: { join: 'お前、強い。よく食う。兄弟だ！', capture: 'グハハ！ 負けた！ 腹が減った！', refuse: '話が長い！ 拳で来い！', battle: 'グオオ！ いい匂いの戦だ！' } },
  { id: 'kohaku', name: 'コハク', epithet: '白狐の巫女', faction: 'fang', cls: 'priest', baseId: 'forest',
    stats: st(3, 8, 8, 6), troops: 150, skills: ['foxfire', 'heal'], loyalty: 64,
    bio: '齢三百を自称する狐の巫女。嘘を嗅ぎ分けるくせに、自分は嘘ばかりつく。', weak: ['feast', 'seduce', 'pray'], resist: ['disinfo', 'bribe'], hint: '油揚げと褒め言葉にめっぽう弱い', aliases: ['コハク', '白狐', '巫女'],
    lines: { join: 'ふふん、わらわの加護は高いぞ？', capture: 'ぐぬぬ……油揚げで手を打とう。', refuse: 'そなた、嘘の匂いがするのう。', battle: '化かされる覚悟はよいか？' } },
  { id: 'shigure', name: 'シグレ', epithet: '雨読みの弓', faction: 'fang', cls: 'archer', baseId: 'forest',
    stats: st(6, 6, 5, 8), troops: 150, skills: ['rainarrow', 'snipe'], loyalty: 58,
    bio: '一度も的を外したことのない弓手。人の世を見てみたいと密かに願う。', weak: ['negotiate', 'seduce', 'feast'], resist: ['threaten', 'arson'], hint: '森の外の世界に憧れている', aliases: ['シグレ', '弓手'],
    lines: { join: '森の外に、連れて行ってくれるんだね。', capture: '……外したのは、初めてだ。', refuse: '風向きが悪いよ、その話。', battle: '雨の匂いがする。君の番だ。' } },
];

export const CHAR_DEF: Record<string, CharDef> = Object.fromEntries(CHARACTERS.map((c) => [c.id, c]));

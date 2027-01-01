/** 仲間になる人物。見た目は three/figures.ts の同じ id */
import type { Kind, Made, Panel, Stat } from './types';
import { FOES } from './foes';
import type { TowerId } from './spire';

export interface Person {
  id: string; name: string; epithet: string; bio: string; hp: number; lp: number;
  base: Record<Stat, number>;
  /** のびやすさ 1=E 〜 5=A */
  apt: Record<Stat, number>;
  arms: string[]; board: (Panel | null)[]; arts?: string[]; aliases: string[];
  say: { join: string; fight: string; win: string };
  /** 手で武器を握れない。爪の武器だけを着けられる */
  claw?: boolean;
  /** はじめから所属している魔術師塔と、その位 */
  seat?: { id: TowerId; rank: number };
}
const s6 = (str: number, skl: number, spd: number, mnd: number, mag: number, vit: number): Record<Stat, number> => ({ str, skl, spd, mnd, mag, vit });
const b7 = (...p: (string | 0)[]): (Panel | null)[] => p.map((x) => { if (!x) return null; const [kind, lv] = x.split(':'); return { kind: kind as Kind, lv: Number(lv ?? 1) }; });

export const PEOPLE: Person[] = [
  { id: 'noa', name: 'ノア', epithet: '灰狼の領主', bio: 'つぶされた小さな領地の、若き領主。剣と話し合いのどちらもこなす。', hp: 112, lp: 8,
    base: s6(12, 10, 11, 12, 8, 11), apt: s6(4, 3, 4, 4, 2, 4), arms: ['wolfblade', 'knife'], board: b7('sword:1', 'sword:1', 'lock:1', 0, 'talk:1', 0, 'climb:1'), aliases: ['ノア', '領主', '当主'],
    say: { join: '一緒に行こう。', fight: '灰狼の牙は、まだ折れていない！', win: '先へ進もう。' } },
  { id: 'garm', name: 'ガルム', epithet: '老いた城壁', bio: '先々代から仕える老いた盾兵。小言は長いが、背中は誰より広い。', hp: 148, lp: 10,
    base: s6(13, 7, 6, 9, 5, 15), apt: s6(4, 2, 1, 3, 1, 5), arms: ['mallet'], board: b7('tough:1', 'heavy:1', 'build:1', 0, 'aid:1', 0, 'climb:1'), aliases: ['ガルム', '盾兵', '爺'],
    say: { join: 'ノア様、ようやく帰れましたな。', fight: '後ろは見なさるな。', win: '腰が痛うございます。' } },
  { id: 'tsubame', name: 'スワロー', epithet: '宵闇の盗賊', bio: '闇商人のもとから逃げた盗賊。口は悪いが、報酬とケーキには誠実。', hp: 92, lp: 7,
    base: s6(9, 14, 15, 9, 7, 8), apt: s6(3, 5, 5, 2, 2, 2), arms: ['knife', 'shortbow'], board: b7('dagger:1', 0, 'lock:1', 'sneak:1', 'eye:1', 0, 'trap:1'), aliases: ['スワロー', '盗賊', 'ツバメ', '忍び'],
    say: { join: '給金が出るなら、文句ないよ。', fight: '五つ数える前に終わらせる。', win: 'はい、おしまい。' } },
  { id: 'melchi', seat: { id: 'red', rank: 2 }, name: 'メルキオラ', epithet: '追放された宮廷魔術師', bio: '禁じられた本を読みすぎて、帝国を追われた魔術師。良心の代わりに好奇心がある。', hp: 82, lp: 6,
    base: s6(6, 9, 8, 13, 15, 7), apt: s6(1, 2, 2, 4, 5, 2), arms: ['knife'], board: b7('fire:1', 0, 0, 0, 'lore:1', 'metal:1', 'water:1'), aliases: ['メルキオラ', '魔術師', '術師'],
    say: { join: '面白い実験になりそうですね。', fight: '静かに。いま計算しています。', win: '予想どおりの結果です。' } },
  { id: 'brunna', name: 'ブリュンナ', epithet: '鋼鉄の騎士', bio: '民を人質に取られ、帝国に仕えていた騎士。不正を憎むが、笑い方を忘れた。', hp: 138, lp: 9,
    base: s6(14, 9, 8, 11, 7, 14), apt: s6(4, 3, 2, 3, 2, 5), arms: ['ironwall', 'ashspear'], board: b7('tough:2', 'heavy:2', 0, 0, 'aid:1', 'earth:1', 'heavy:1'), arts: ['shell'], aliases: ['ブリュンナ', '騎士', '鉄姫'],
    say: { join: 'この盾、今度こそ正しい者のために。', fight: '退いて。あなたをつぶしたくない。', win: '……守れたのですね。' } },
  { id: 'crow', name: 'クロウ', epithet: '黒鴉の暗殺者', bio: 'スワローの元相棒。借金の契約書で闇商人に縛られている、無口な暗殺者。', hp: 100, lp: 7,
    base: s6(11, 14, 15, 10, 8, 9), apt: s6(3, 5, 4, 3, 2, 2), arms: ['fang'], board: b7('dagger:2', 'dagger:1', 'trap:2', 'sneak:2', 0, 0, 'swim:1'), arts: ['venom', 'pin'], aliases: ['クロウ', '黒鴉'],
    say: { join: '……借りは、お前にある。', fight: '……悪く思うな。', win: '……終わった。' } },
  { id: 'mireille', name: 'ミレイユ', epithet: '炎槍の戦乙女', bio: '一騎打ちを愛する陽気な槍使い。信仰より好敵手を探している。', hp: 124, lp: 9,
    base: s6(15, 11, 12, 9, 8, 11), apt: s6(5, 3, 4, 2, 2, 3), arms: ['firespear'], board: b7('spear:2', 'spear:1', 0, 'swift:1', 0, 'fire:1', 'climb:1'), arts: ['circle'], aliases: ['ミレイユ', '槍'],
    say: { join: 'あんたの隣が一番面白そうだ！', fight: 'さあ、燃える戦をしよう！', win: '次はもっと強いのがいいな！' } },
  { id: 'kohaku', seat: { id: 'blue', rank: 2 }, name: 'アンバー', epithet: '白狐の司祭', bio: '三百歳を自称する狐の耳の司祭。嘘をかぎ分けるくせに、自分は嘘ばかりつく。', hp: 90, lp: 7,
    base: s6(7, 10, 11, 14, 14, 8), apt: s6(1, 3, 3, 5, 4, 2), arms: ['shortbow'], board: b7('water:2', 0, 0, 'focus:1', 'talk:1', 'wood:1', 'water:1'), aliases: ['アンバー', '司祭', '狐', 'コハク'],
    say: { join: 'ふふん、わたしの加護は高くつくよ？', fight: 'だまされる覚悟はいい？', win: '今夜はミートパイでお祝いだね。' } },
  { id: 'shigure', name: 'レイン', epithet: '雨読みの弓', bio: '一度も的を外したことのない弓手。森の外の世界を見てみたいと願っている。', hp: 98, lp: 7,
    base: s6(9, 15, 12, 12, 9, 9), apt: s6(2, 5, 4, 4, 2, 2), arms: ['rainbow'], board: b7('bow:2', 0, 'bow:1', 'focus:1', 'lore:2', 0, 'swim:1'), arts: ['volley'], aliases: ['レイン', '弓手', 'シグレ'],
    say: { join: '森の外に、連れて行ってくれるんだね。', fight: '雨の匂いがする。', win: '風が変わった。' } },
  { id: 'zanga', name: 'ザンガ', epithet: '獣王', bio: '素手で竜を絞めた森の王。難しい話は三言まで。', hp: 156, lp: 10,
    base: s6(17, 8, 11, 7, 5, 14), apt: s6(5, 2, 3, 1, 1, 4), arms: ['claws'], board: b7('fist:2', 'fist:2', 0, 'swift:1', 0, 0, 'tough:2'), arts: ['toss', 'roar'], aliases: ['ザンガ', '獣王'],
    say: { join: 'お前、強い。よく食う。兄弟だ！', fight: 'いい匂いの戦だ！', win: '腹が減った！' } },
  { id: 'oswald', seat: { id: 'black', rank: 2 }, name: 'オズワルト', epithet: 'ねじ巻き博士', bio: '死体に歯車をつめる技師。予算をくれる者が正義。', hp: 96, lp: 7,
    base: s6(10, 13, 7, 14, 11, 9), apt: s6(2, 4, 1, 5, 3, 3), arms: ['mallet'], board: b7('metal:2', 0, 'trap:2', 'build:2', 'eye:2', 'metal:1', 'lock:2'), aliases: ['オズワルト', '博士'],
    say: { join: '予算は？ 上限なし？ ……神か！', fight: '実地試験、開始ィ！', win: 'よい記録が取れた。' } },
];
export const PERSON: Record<string, Person> = Object.fromEntries(PEOPLE.map((p) => [p.id, p]));

/** 話すだけ、または敵として立つ人物も含めた名前 */
export const NAMES: Record<string, string> = {
  ...Object.fromEntries(PEOPLE.map((p) => [p.id, p.name])), gardrik: '棺帝ガルドリク', ignacia: '聖女イグナシア', balthazar: '審問官バルタザル', violetta: '毒蛾夫人ヴィオレッタ', bruno: 'ドン・ブルーノ',
};
export const nameOf = (id: string) => NAMES[id] ?? id;

/** 自分でつくった仲間。セーブを開くたびに登録し直す */
export const MADE: Record<string, Made> = {};
export function enroll(list: Made[], build: (m: Made) => Person) {
  for (const id of Object.keys(MADE)) { delete MADE[id]; delete PERSON[id]; delete NAMES[id]; const i = PEOPLE.findIndex((p) => p.id === id); if (i >= 0) PEOPLE.splice(i, 1); }
  for (const m of list) { const p = build(m); MADE[m.id] = m; PERSON[m.id] = p; NAMES[m.id] = m.name; PEOPLE.push(p); }
}
/** 駒と肖像の鍵。自作の仲間は見た目そのものを鍵にする */
export const figMade = (m: Made) => (m.foe && FOES[m.foe]?.fig) || `look:${JSON.stringify(m.look)}`; export const figOf = (id: string) => (MADE[id] ? figMade(MADE[id]!) : id);

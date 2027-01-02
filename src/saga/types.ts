/** ゲーム全体で共有する型。Game は常に JSON にできるただのデータに保つ */
import type { TowerId } from './spire';
import type { Law, LawState } from './laws';

export type Stat = 'str' | 'skl' | 'spd' | 'mnd' | 'mag' | 'vit';
export type Elem = 'fire' | 'earth' | 'metal' | 'water' | 'wood';
export type Arms = 'sword' | 'spear' | 'heavy' | 'dagger' | 'bow' | 'fist';
export type Craft = 'lock' | 'trap' | 'eye' | 'climb' | 'swim' | 'sneak' | 'talk' | 'lore' | 'aid' | 'build';
export type Trait = 'tough' | 'swift' | 'focus';
export type Kind = Arms | Craft | Elem | Trait;

/** 効果ひとつ。id は gear.ts の MOD で引く。装備・パネル・タレントのどれにも付く */
export interface Mod { id: string; n: number }
/** 成長のパネル。盤のスロットにはめる。銘が入っていれば効果が1つ付く */
export interface Panel { kind: Kind; lv: number; mod?: Mod }
/** 武器・防具・飾り。同じ def でも、出来と効果は1つずつちがう */
export interface Rune { k: string; lv: number }
export interface Weapon {
  id: number; def: string; dur: number; plus: number;
  /** 希少度0〜4 */
  rar: number;
  /** 出来。威力にかかる倍率 */
  q: number;
  /** 残り回数の上限 */
  top: number; mods: Mod[];
  /** 街の刻印。1つだけ押せて、押し直せる */
  brand?: { at: string; mod: Mod };
  /** 付与した魔法。k は組み合わせの鍵、lv は1〜5 */
  runes?: Rune[];
  /** 伝説の品の名 */
  nick?: string;
  /** 呪われている */
  hex?: boolean;
  /** 店で買った品や、はじめから持つ品。これだけが鍛えられる。拾い物には無い */
  shop?: boolean;
  /** 体の素材。無ければ、ふつうの作り */
  make?: string;
  /** 鍛えた素材を、打ち込んだ順に。plus はこの数と同じ */
  steps?: string[];
  /** 前に鍛えてからの使い込み */
  used?: number;
}
export type ItemId = 'salve' | 'elixir' | 'whet' | 'smoke' | 'log' | 'rope' | 'iron' | 'food' | 'cloth' | 'orb';
export type Mat = 'log' | 'rope' | 'iron' | 'food' | 'cloth';
/** タレント。旅のあいだに3枚から選んで得る力 */
export interface Gift { id: string; name: string; rar: number; mods: Mod[] }

export interface Member {
  id: string; hp: number; lp: number;
  /** 0=中央 1〜6=上から時計回り 7〜18=外がわ（ランクか宝珠で開ける） */
  board: (Panel | null)[];
  arts: string[]; arms: [number | null, number | null];
  /** 所属する魔術師塔と、そこでの位と功績。入門していなければ無い */
  tower?: { id: TowerId; rank: number; pts: number };
  /** 覚えている、研究でつくった魔法 */
  /** 本人の物語の進みと、1話目と2話目のあとに選んだ生き方。選ぶ前は -1 */
  path: { ch: number; pick: [number, number]; /** ゆかりの街で話を聞いた数。ch より大きければ、次の話へ旅立てる */ on: number };
  spells: string[];
  /** 冒険を重ねて伸びた最大HP */
  grown: number;
  /** この冒険で使ったスキルの回数。終わったあとに出るパネルの種類を決める */
  used: Partial<Record<Kind, number>>;
  /** 身についたスキルの段。パネルを替えても残る / たまっている熟練度 */
  know: Partial<Record<Kind, number>>; prac: Partial<Record<Kind, number>>;
  /** 冒険者ランク（0=F〜6=S）/ 功績 / 使った宝珠の数 / 開けた外がわのスロット */
  rank: number; merit: number; orbs: number; open: number[];
  /** 防具と飾り */
  wear: [number | null, number | null];
  /** 身につけている物の効果をまとめた控え。refit で作り直す */
  gear: Mod[];
  /** 身に刻んだ旅の証 / この旅のあいだだけのタレント */
  gifts: Gift[]; boost: Gift[];
  /** 取りこんだ結晶。n は回数、add は伸びた力 */
  gem?: { n: number; add: Partial<Record<Stat | 'hp' | 'lp', number>> };
}

/* ───── 結晶の術 ───── */
/** 結晶の大きさ。くず・魔晶・大魔晶・王晶 */
export type GemSize = 's' | 'm' | 'l' | 'k';
export type PlantId = 'furnace' | 'vat' | 'still' | 'cellar' | 'case';
/** 人の結晶。使うまでは、もとの人に戻せる */
export interface Soul { id: string; name: string; role: string; at: string; day: number; stat: Stat; pow: number; /** 飾り棚に置いてある */ show?: boolean; member?: Member }
/** 人を結晶にする支度。step はすんだ段、did は day の日にすすめた数 */
export interface Rite { id: string; step: number; day: number; did: number }
export interface Dark {
  /** 研究の段 / しくじって得た手がかり */
  lore: number; tries: number;
  /** した数。魔物・主・人・錬金・街 */
  n: { gem: number; king: number; soul: number; brew: number; glass: number };
  gems: Record<GemSize, number>; souls: Soul[]; /** もう隊にもどらない、または結晶のなかにいる仲間 */ gone: string[];
  plant: Record<PlantId, number>; /** 工房のある街 */ base: string | null; rite: Rite | null;
  /** 街ごとの楔 / 楔を打った日 / 結晶にした街と、その日 */
  pins: Record<string, number>; pinned: number; glass: Record<string, number>;
}

/* ───── 町の人の暮らし ───── */
/** その人との間がら。lover 恋人 wed 伴侶 soul 結晶になった */
export interface Tie { love: number; fear: number; /** 夫婦のきずな。無ければ生まれつきの値 */ bond?: number; st?: 'lover' | 'wed' | 'soul'; /** きょうしたこと */ day?: number; acts?: string[]; /** 懐がふたたび暖まる日 */ purse?: number; /** 結晶になった日 */ lost?: number }
/** 伴侶のお弁当。left は、食べたあと効き目が残る戦いの数 */
export interface Bento { by: string; name: string; dish: string; stat: Stat; say: string; left: number; eaten?: true }
export type HomeBy = 'buy' | 'con' | 'oust' | 'wed' | 'empty';
export interface Life { ties: Record<string, Tie>; /** 街ごとの悪名 */ heat: Record<string, number>; /** 街ごとの自分の家。hh は何番目の家か */ homes: Record<string, { hh: number; by: HomeBy }>; /** 伴侶。町の人か、仲間 */ mate?: { id: string; name: string; stat: Stat }; /** 恋仲の仲間どうしが、もめはじめる日 */ row?: number }

/* ───── 物語 ───── */
/** [話し手, 言葉]。話し手が null なら地の文 */
export type Line = readonly [string | null, string];
/** 冒険のあいだ続く効き目。left はターン数か回数（BOON の unit で決まる） */
export type BoonId = 'ride' | 'beast' | 'guide' | 'torch' | 'hide' | 'feast' | 'guard' | 'snare' | 'luck' | 'boat' | 'wing';
export interface Boon { id: BoonId; name: string; left: number; fig?: string }
export interface Effect {
  hp?: number; lp?: number; gold?: number; item?: ItemId; weapon?: string; /** 自分の手で作った品 */ hand?: boolean; reveal?: number; turn?: number; foe?: 'leave' | 'weaken' | 'anger'; chest?: 'open'; block?: 'open'; elem?: Elem; join?: string;
  /** 素材 */
  log?: number; rope?: number; iron?: number; food?: number; cloth?: number;
  /** 旅の経験 */
  xp?: number;
  /** ここに建物が建つ。素材なしで建てたものは crude */
  work?: { id: WorkId; name: string; crude?: boolean };
  /** 手に入る武器が、ひどい出来になる */
  crude?: boolean;
  /** スキルブックが手に入る。who があれば、その者がすぐに身につける */
  skill?: { k: Kind; who?: string };
  /** 熟練度がたまる。own は、全員がそれぞれの得手を */
  drill?: { k: Kind | 'own'; n: number; who?: string };
  /** 続く効き目を得る */
  boon?: Boon;
  /** 期限がのびるターン数 */
  time?: number;
  /** 武器の残り回数がもどる */
  mend?: number;
  /** 行った人の最大HPがのびる */
  grow?: number;
  /** 立っているマスが変わる */
  cell?: CellKind;
  /** 奥へ飛びこむ歩数 */
  leap?: number;
  /** 敵のコマの居場所がわかる */
  spy?: boolean;
  /** 出会っている敵のうち、倒れる数 */
  fell?: number;
  /** 敵がまとう不調 */
  ail?: Ail;
  /** 戦わずに敵を呼ぶ */
  spawn?: boolean;
  /** 続けて起きる出来事の id */
  next?: string;
  /** 旅の途中で仲間が加わる。値は育ちの id。空なら誰が来るかわからない */
  recruit?: string;
}
/** 物を作る行いに要る、スキルの段と素材 */
export interface Need { lv: number; mats: Partial<Record<Mat, number>> }
export type WorkId = 'factory' | 'forge' | 'shop' | 'inn' | 'diner' | 'farm' | 'ranch' | 'mill' | 'tower' | 'fort' | 'shrine' | 'school' | 'village';
/** 旅の途中で建てたもの。lv 0 は、素材なしで建てたひどいもの */
export interface Work { id: WorkId; name: string; at: number; lv: number; /** 次の実りまでのターン */ wait: number; /** 実った回数 */ n: number }
export interface Choice { label: string; kind: Kind; diff: number; ok: string; ng: string; good?: Effect; bad?: Effect; /** 自由な行動の種類。記録に残る */ deed?: string; need?: Need; /** 素材が足りないまま成功したときの結果 */ crude?: { ok: string; good: Effect } }
export interface Happening { title: string; lines: Line[]; choices: Choice[] }
export interface Tale {
  id: string; title: string; place: string; rank: number;
  /** 盤の長さと、期限のターン数 */
  size: number; turns: number;
  brief: string; open: Line[]; events: Happening[]; /** その場所だけの決まり / はじめて果たしたあとの話 */ law?: Law; after?: string;
  goal: { kind: 'boss' | 'reach' | 'gather'; text: string; foes?: string[]; lines?: Line[]; need?: number };
  close: Line[]; join?: string[]; gold: number; /** 仲間の物語の、だれの何話目か */ path?: { who: string; ch: number };
  main: boolean;
  /** 百層の迷宮なら何層目か。敵の強さの倍率と、その層のしきたり */
  floor?: number; power?: number; twist?: Twist;
  /** 試練の段 / エリートが多い層 / 終えた物語の語り直し */
  trial?: number; fierce?: boolean; echo?: boolean;
  /** 街のまわりの冒険地と、その段 / 灯と宝箱がはじめから見えている */
  site?: string; lv?: number; bright?: boolean; /** 酒場や街の人から聞いた、下調べの深さ1〜5 */ tip?: number;
  /** 札に書く土地の名。盤の景色と、いる土地がちがうとき */
  land?: string;
}
export type Twist = 'wood' | 'storm' | 'flood' | 'dark' | 'fog' | 'swarm' | 'hoard' | 'beasts' | 'market' | 'fire' | 'ice' | 'trap' | 'warp' | 'calm';

/* ───── 盤 ───── */
export type BlockType = 'water' | 'cliff' | 'thorn' | 'ward' | 'gate';
export interface Trap { type: 'spike' | 'gas' | 'alarm' | 'pit'; diff: number; known: boolean; live: boolean }
export interface Chest { /** 払うか、持って逃げるか */ price?: number; diff: number; locked: boolean; trap: Trap['type'] | null; read: boolean; open: boolean; loot: Loot }
export type Loot = { t: 'gold'; n: number } | { t: 'item'; id: ItemId } | { t: 'weapon'; it: Weapon } | { t: 'book'; k: Kind } | { t: 'quest' };
/** 障害の越え方。ways.ts に並ぶ */
export type WayId = string;
/** 別働隊の用事 */
/** 次の層への扉 */
export type DoorId = 'ally' | 'curio' | 'revive' | 'altar' | 'veil' | 'lamp' | 'wager' | 'peddler' | 'pact' | 'shelf' | 'rest' | 'gift' | 'hoard' | 'fierce' | 'smith' | 'short' | 'supply' | 'dark' | 'calm';
/** 冒険を果たしたお礼 */
export type Thanks = { t: 'gear'; w: Weapon } | { t: 'book'; k: Kind } | { t: 'goods'; gold: number; salve: number; whet: number; orb?: number };
export type JobId = 'scout' | 'gather' | 'fetch' | 'lure' | 'lay' | 'pincer' | 'decoy';
export type CellKind = 'start' | 'goal' | 'plain' | 'chest' | 'event' | 'spring' | 'cover' | 'block'
  | 'herb' | 'beast' | 'camp' | 'shop' | 'shrine' | 'pool' | 'ore'
  | 'mire' | 'burn' | 'fog' | 'miasma' | 'warp' | 'nest' | 'ice'
  | 'lamp' | 'engine' | 'wood' | 'ash';
export interface Cell { id: number; q: number; r: number; h: number; kind: CellKind; look: number; seen: boolean; been: boolean; trap?: Trap; chest?: Chest; block?: { type: BlockType; diff: number; open: boolean; by?: WayId }; event?: number; done?: boolean;
  /** 難度1〜5。奥のマスほど、深い冒険ほど高い */
  lv: number;
  /** 川を渡らないと着けない中州 */
  isle?: boolean;
  /** マスにいる獣 */
  beast?: string;
  /** このマスで果たした自由な行動 */
  did?: string[] }
export interface Token { id: number; at: number; foes: string[]; mode: 'guard' | 'roam' | 'hunt'; boss: boolean; weak: boolean; ail?: Ail; /** 重ねて仕込んだ不調 / 盤の上で負わせた傷の割合 */ more?: Ail[]; hurt?: number; /** エリートの敵の性質 */ elite?: string; /** もう誘いの話をした */ spoke?: boolean; /** 魔法で足を止められている、のこりターン */ hold?: number }
export interface Trip {
  tale: Tale; turn: number; cells: Cell[]; at: number; tokens: Token[]; elems: Record<Elem, number>;
  got: number; seq: number; wins: number; /** 決まりの、いまの様子 */ law?: LawState;
  /** 出会っている敵のコマ */
  meet: number | null;
  /** 戦いで先に動く側 */
  edge: 'ally' | 'foe' | null; log: string[];
  /** 前の戦いから持ちこした闘志 */ heat?: number;
  boons: Boon[];
  /** 乗騎での歩み。2歩で1ターン */
  stride: number;
  /** 旅の経験。たまるとタレントを1つ選べる */
  xp: number; lv: number; draft: Draft | null;
  /** 隊を分けている間、先に渡った者 */
  split: string[] | null;
  /** 用事で離れている別働隊。left ターンでもどる */
  away?: { who: string[]; job: JobId; left: number; grade: Grade; to?: number };
  /** 盤の上を別に動く、もう1つの隊。owe は、先に使った行動のぶん。hold なら待たせている */
  band?: { who: string[]; at: number; owe: number; hold?: boolean };
  /** いま動かしている隊が、先に使った行動のぶん */
  owe?: number;
  /** 戦いに駆けつけた隊 */
  rally?: string[];
  /** 投げた石の音。聞こえる敵は、そちらへ向かう */
  noise?: { at: number; left: number; ear: number };
  /** この旅で説きふせた敵の数 */
  swayed?: number;
  /** この旅で迎えた仲間の数 */
  hired?: number;
  /** この旅で、自由な行動から得たスキルブックの数 */
  masters?: number;
  /** 建てたもの。古い順 */
  works?: Work[];
  /** 奥の扉。灯を need までともすとひらく */
  door?: { need: number; lit: number };
  /** この旅でしたことの回数。追加の目標に使う */
  did?: Record<string, number>;
}
export interface Draft { cards: { who: string | null; gift: Gift }[]; again: number }

/* ───── 自分でつくる仲間 ───── */
export interface Look { wear: string; mask: string; hair: string; arms: Arms; c1: number; c2: number; c3: number }
export interface Made { id: string; name: string; epithet: string; look: Look; origin: string; nature: string; skills: Kind[]; /** もとは敵だった者。敵の id */ foe?: string; /** 周回をまたいで同じ人だとわかる印 */ uid?: string }

/** 引き受けたクエスト。stat は、数える出来事の名。ware があれば、その特産品を届ける */
export interface Quest { id: string; form: string; at: string; stat: string; need: number; have: number; title: string; text: string; who: string; gold: number; trust: number; fame: number; ware?: string; /** お礼の品と数 */ gift?: [string, number]; /** お礼に教わる、よその街への道 */ road?: string; /** 街の続きものの、何話目か */ saga?: number }
export interface Game {
  /** いまいる街 / 冒険から帰るたびに進む日 */
  at: string; day: number;
  /** 街ごとの信用 / 持っている特産品と、その元手 / 売り買いで動いた相場 */
  towns: Record<string, number>; goods: Record<string, number>; costs: Record<string, { n: number; sum: number }>; market: Record<string, number>;
  /** 見つかる場所と果ての地の並びを決める種。冒険ごとに世界がちがう */
  seed: string;
  /** 鍛える素材の袋 / 商会の働き。たまると商会の段が上がる */
  parts: Record<string, number>; guild: number; /** いまの棚を並べたときの、武具の段 */ stockLv?: number;
  /** 話に聞いた街・場所・果ての地 / 街の人とのなじみ / その人に最後に教わった日 */
  heard: string[]; folk: Record<string, number>; spoke: Record<string, number>;
  /** 酒場：街ごとの、きょうの客と場の空気 / 冒険地ごとの下調べ / 伝説の手がかり / ひらいている闇市 */
  inn: Record<string, { day: number; done: number[]; mood: number; acts: string[] }>; tips: Record<string, number>; clues: number; den: { at: string; till: number; v: number; stock: Weapon[] } | null;
  /** 塔ごとの、まだ使っていない紹介状 */
  letters: Partial<Record<TowerId, number>>;
  /** 魔術師塔：前の版では入門をたのんだ日。いまは使わない / 持っている魔素 / つくった魔法とその段 / しくじって得た手がかり / 属性ごとに究めた盤の魔法 */
  lab: { motes: Record<Elem, number>; made: Record<string, number>; tries: Record<string, number>; school: Partial<Record<Elem, number>>; exam: number; /** 魔法ごとの冴え。0〜5 */ fine: Record<string, number> };
  /** 冒険地ごとの、果たした段・回数・星・めくった割合 */
  sites: Record<string, { lv: number; n: number; stars: number; seen: number }>;
  /** 引き受けたクエスト / 街の掲示板 / 街の続きものの進み / 報告した数 */
  quests: Quest[]; posts: Record<string, Quest[]>; sagas: Record<string, number>; served: number;
  /** 果たした追加の目標 / 聞いた仲間の会話 */
  medals: Record<string, string[]>; bonds: string[];
  v: number; hero: string; party: string[]; members: Record<string, Member>; gold: number; weapons: Weapon[]; seq: number; bag: Record<ItemId, number>;
  /** 主の物語をどこまで進めたか */
  chapter: number; done: string[]; subs: Tale[]; trip: Trip | null;
  /** 冒険のあと、まだ選んでいない成長のパネル */
  reward: { queue: string[]; offers: Record<string, Panel[]>; /** パネルを引き直した回数 */ re: number; /** 身に刻む証の候補 */ keep: Gift[]; /** 刻める数 */ keepN?: number; /** お礼の候補。1つ選ぶ */ thanks?: Thanks[]; rank: number; /** 果たしたときに身についたスキルと、もう少しのもの */ mastery?: { got: { who: string; k: Kind; lv: number }[]; near: { who: string; k: Kind; have: number; need: number }[] } } | null;
  /** 旅立つ前の控え。失敗したときにここへ戻す */
  /** 次の旅へ持っていく効き目 */ flask?: Boon[];
  /** 鍛冶に注文して打たせた数 */ orders?: number;
  camp: string | null; ended: boolean; told: Record<string, boolean>; /** 新しい仕組みに出会った、最後の日と街 */ greet?: string; stock: Weapon[];
  /** まだ使っていないスキルブック / 街に並ぶスキルブック */
  books: Kind[]; shelf: Kind[];
  /** 防具と飾り */
  wears: Weapon[];
  record: { tales: number; wins: number; chain: number; arts: number };
  made: Made[];
  /** 百層の迷宮で、果たした最も深い層 */
  deep: number;
  /** はじめて果たした自由な行動 */
  feats: string[];
  /** 結晶の術と、その施設 / 町の人との暮らし */
  dark?: Dark; life?: Life; /** この旅に持ってきたお弁当 */ bento?: Bento;
  /** 連続踏破。果たした層の数と、まだ持ち帰っていない分け前。doors があれば、次の扉を選んでいるところ */
  dive?: { n: number; floor: number; trial: number; gold: number; fame: number; xp: number; lv: number; prizes: string[]; /** 扉をくぐった時の知らせ */ word?: string };
  /** 百層の迷宮の潜行。これがある Game は、迷宮の中だけの隊で、物語の隊は home にしまってある */
  run?: Run;
  /** 石碑・レリック・図鑑から受けている力。セーブではなく、名声の記録から毎回写す */
  perks?: Mod[];
  /** 結びのあとも旅を続けているか */
  after: boolean;
}

/** 次の層への道。door は扉、k は同じ層の中での道の番号 */
export interface Way2 { door: DoorId; k: number }
/** 潜る前の支度。遺物1つと、もう1つの品 */
export interface Kit { curio: string; with: { t: 'gold'; n: number } | { t: 'gear'; w: Weapon } | { t: 'orb'; n: number } | { t: 'book'; k: Kind } | { t: 'salve'; n: number } | { t: 'lore'; n: number } }
/** 迷宮で会う、隊に入りたい者。id は物語の側にいる仲間、made は行きずりの者 */
export interface Mate { id?: string; made?: Made }
export interface Run {
  /** 層の中身を決める種 / 潜りはじめた層 / これまでの最も深い層 */
  seed: number; from: number; know: number;
  /** 持っている遺物と、使いきった遺物 */
  curios: string[]; spent: string[];
  /** 選ぶのを待っているもの。支度、遺物、仲間、次の道の順に出る */
  kits?: Kit[]; picks?: string[]; mates?: Mate[]; ways?: Way2[];
  /** 踊り場に店が出ている */ shop?: boolean;
  /** くぐった扉が、次の踊り場で渡すもの */ owed?: 'curio' | 'ally';
  /** この潜行で倒れた仲間 */ lost: string[];
  /** 物語の側へ伝える出来事の数 / 主の宝。倒れても持ち帰れる */
  log: Record<string, number>; trove: { orb: number; gear: Weapon[] };
  /** 倒れて、終わりを待っている */ dead?: boolean;
  /** しまってある物語の隊 */ home: string;
}

/* ───── リール ───── */
/** 冒険の目：3=大成功 2=成功 1=失敗 0=大失敗。戦いの目：1〜5=技のレベル */
export type Eye = 0 | 1 | 2 | 3 | 4 | 5;
export type Grade = 'great' | 'good' | 'miss' | 'bomb';

/* ───── 戦い ───── */
export type Ail = 'stun' | 'poison' | 'soft' | 'weak' | 'guard' | 'might' | 'burn' | 'wet' | 'bleed' | 'mark' | 'down' | 'brace' | 'focus' | 'bait' | 'high';
export interface Fighter {
  uid: string; ref: string; name: string; side: 'ally' | 'foe'; hp: number; max: number; lp: number; maxLp: number; stats: Record<Stat, number>; atk: number; def: number; rank: number;
  ail: Partial<Record<Ail, number>>; out: boolean; boss: boolean;
  /** 味方の装備・パネル・タレントの効果 */
  mod?: Record<string, number>; /** 踏みとどまりを使った */ grit?: boolean;
  /** 戦いのはじめのLP */ lp0: number;
  /** 敵が次に出す手。big は溜めている大技、broken はくずされたもの */ next?: { i: number; big?: boolean; broken?: boolean; /** 特別な手 */ sp?: string }[];
  /** 体勢。0でくずれる */ poise?: number; firm?: number; /** 姿を変えたあとの弱点 */ weak?: Elem; /** かばっている相手 */ cover?: string; /** もう盗まれた */ robbed?: boolean;
  /** 1ターンの手数 / エリート / 毒の牙 / 本気になった */ moves?: number; elite?: string; /** 冒険地の主 */ lord?: boolean; venom?: boolean; wild?: boolean;
}
export interface Plan { who: string; art: string; weapon: number | null; target: string; /** 合体技の相手 */ mate?: string }
export interface Link { plan: Plan; lv: number }
export interface Battle {
  id: string; place: string; fighters: Fighter[]; round: number; elems: Record<Elem, number>;
  /** このターンに敵が動く回数と、何番目の行動のあとに割り込むか。0始まり */
  cuts: { uid: string; gap: number }[];
  result: null | 'win' | 'lose' | 'flee'; /** 傷を負わせたまま退いた */ back?: boolean; boss: boolean; token: number; best: number;
  /** 闘志(0〜100) / 陣形 / 縦隊の先頭 / しかけた罠の強さ / 使える地形 / 使った一手 / この戦いの目標 */
  heat: number; form: string; lead?: string; traps: number[]; props: string[]; tried: string[]; aim: string;
  tal: { react: number; down: number; ult: number; duo: number; prop: number; weak: number; held: number; stole: number; whim: number; ails: Ail[]; who: string[] };
  /** 決めた型、くずした大技の数、5つつないだ数 */ kata: string[]; cracks: number; fives: number;
}
export type BattleEvent =
  | { t: 'act'; uid: string; name: string; lv: number; style: 'melee' | 'shot' | 'spell' | 'self'; fx: string; targets: string[] }
  | { t: 'hit'; uid: string; dmg: number; hp: number; lp: number; lpDmg: number; chain: number; crit?: boolean }
  | { t: 'heal'; uid: string; hp: number; n: number }
  /** 倒れた味方が起き上がる */
  | { t: 'rise'; uid: string; hp: number; lp: number }
  | { t: 'ail'; uid: string; ail: Ail; on: boolean }
  | { t: 'miss'; uid: string }
  | { t: 'react'; uid: string; name: string }
  | { t: 'poise'; uid: string; v: number }
  | { t: 'down'; uid: string }
  | { t: 'note'; uid: string; text: string; tell: string; fx?: string }
  | { t: 'out'; uid: string; /** 結晶になった。大きさの名前 */ gem?: string }
  | { t: 'learn'; uid: string; art: string }
  | { t: 'break'; uid: string; name: string }
  | { t: 'crack'; uid: string }
  | { t: 'kata'; names: string[] }
  | { t: 'chain'; n: number; broken: boolean }
  | { t: 'say'; uid: string; text: string };

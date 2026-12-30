/** ゲーム全体で共有する型。GameState は常に JSON 化可能なプレーンデータに保つ。 */

export type StatKey = 'might' | 'wit' | 'charm' | 'stealth';
export type Stats = Record<StatKey, number>;
export type RepKey = 'hero' | 'tyrant' | 'schemer' | 'villain';
export type Stance = 'war' | 'neutral' | 'truce' | 'alliance' | 'vassal';
export type ClassId = 'guard' | 'sword' | 'lancer' | 'archer' | 'mage' | 'rogue' | 'priest' | 'beast' | 'gunner';
export type CharStatus = 'ally' | 'enemy' | 'captive' | 'free' | 'dead';
export type Outcome = 'critical' | 'success' | 'partial' | 'failure' | 'fumble';
export type Side = 'ally' | 'enemy';

/** ttl: 残りターン。-1 は永続 */
export interface Tag { name: string; ttl: number }

export interface CharState {
  id: string;
  name: string;
  epithet: string;
  cls: ClassId;
  faction: string;
  status: CharStatus;
  baseId: string | null;
  stats: Stats;
  troops: number;
  maxTroops: number;
  skills: string[];
  loyalty: number;
  fear: number;
  affection: number;
  tags: Tag[];
  level: number;
  exp: number;
  lord: boolean;
  /** sprites.ts の CHARACTER_SPRITES のキー、もしくは class:xxx */
  sprite: string;
}

export interface BaseState {
  id: string;
  owner: string;
  garrison: number;
  defense: number;
  /** 国の育ち 0〜100。見た目と収入に効く */
  growth: number;
  tags: Tag[];
}

export interface FactionState {
  id: string;
  relation: number;
  stance: Stance;
  stanceTtl: number;
  alive: boolean;
  name?: string;
  short?: string;
  color?: string;
  dark?: string;
  capital?: string;
  aggression?: number;
  desc?: string;
}

export interface Item { id: string; name: string; desc: string; kind: ItemKind; qty: number }
export type ItemKind = 'key' | 'letter' | 'poison' | 'treasure' | 'weapon' | 'medicine' | 'curse' | 'misc';

export type ModType =
  | 'poison' | 'burn' | 'weaken' | 'defect' | 'first_strike' | 'ambushed'
  | 'disable_class' | 'confuse' | 'gate_open' | 'reinforce' | 'buff_atk' | 'buff_def' | 'alert' | 'stun_lord';

export interface BattleModifier {
  id: string;
  type: ModType;
  /** 効果を受ける側 */
  side: Side;
  /** 割合(%)またはターン数・兵数。type により解釈 */
  value: number;
  label: string;
  /** この拠点での戦闘に限定。null なら次の戦闘すべて */
  baseId: string | null;
  charId?: string;
  cls?: ClassId;
}

export interface DiceInfo {
  d1: number; d2: number;
  stat: StatKey; mod: number; bonus: number; dc: number;
  total: number; outcome: Outcome; actor: string;
  reason: string;
}

export interface Badge { text: string; tone: 'good' | 'bad' | 'info' | 'dark' }

export interface LogEntry {
  id: number;
  turn: number;
  kind: 'gm' | 'player' | 'system' | 'event' | 'battle';
  text: string;
  title?: string;
  dice?: DiceInfo;
  badges?: Badge[];
}

export interface MemoryState {
  summary: string;
  recent: { turn: number; action: string; result: string }[];
}

export interface Suggestion { text: string; tag: string }

export interface GameState {
  version: number;
  seedName: string;
  turn: number;
  ap: number;
  maxAp: number;
  gold: number;
  food: number;
  troops: number;
  karma: number;
  rep: Record<RepKey, number>;
  title: string;
  titleLocked: number;
  factions: Record<string, FactionState>;
  bases: Record<string, BaseState>;
  chars: Record<string, CharState>;
  items: Item[];
  battleMods: BattleModifier[];
  /** 0-2 前衛 / 3-5 後衛 */
  formation: (string | null)[];
  coalition: number;
  log: LogEntry[];
  logSeq: number;
  memory: MemoryState;
  suggestions: Suggestion[];
  flags: Record<string, number>;
  pendingEvent: string | null;
  pendingAttack: { baseId: string; faction: string } | null;
  battle: BattleState | null;
  ending: string | null;
  customEnding?: { title: string; text: string; win: boolean } | null;
  /** 臣従中の宗主国ID。null なら独立勢力 */
  suzerain: string | null;
  endless: boolean;
  stats: { battles: number; wins: number; schemes: number; crits: number; fumbles: number; captured: number };
}

/* ───────── StatePatch（GM 応答の世界変更命令） ───────── */

export interface StatePatch {
  resources?: { gold?: number; food?: number; troops?: number; ap?: number; karma?: number };
  bases?: { id: string; owner?: string; addTags?: string[]; removeTags?: string[]; garrison?: number; defense?: number; growth?: number }[];
  chars?: {
    id: string; status?: CharStatus; faction?: string; baseId?: string;
    loyalty?: number; fear?: number; affection?: number;
    troops?: number; maxTroops?: number; stats?: Partial<Stats>;
    addTags?: string[]; removeTags?: string[];
  }[];
  newChars?: { name: string; epithet?: string; cls?: string; stats?: Partial<Stats>; maxTroops?: number; loyalty?: number }[];
  factions?: { id: string; relation?: number; stance?: Stance }[];
  reputation?: Partial<Record<RepKey, number>>;
  title?: string;
  items?: { add?: { name: string; desc?: string; kind?: string }[]; remove?: string[] };
  battleMods?: { type: string; side?: string; value?: number; label?: string; baseId?: string | null; charId?: string; cls?: string }[];
  /** 拠点・武将を分離して新勢力を旗揚げさせる */
  newFactions?: { name: string; short?: string; baseId: string; leaderId?: string; stance?: Stance; relation?: number; color?: string; dark?: string }[];
  /** プレイヤー自身の独立（従属からの独立、または現勢力を旧家に譲って新勢力として独立） */
  playerIndependence?: { newName?: string; targetBaseId?: string; keepAllyId?: string };
  /** 宗主国への臣従（勢力ID）または独立（null） */
  suzerain?: string | null;
  /** 勢力名の改称 */
  renameFaction?: { id?: string; name: string; short?: string };
  /** 自拠点の割譲・放棄 */
  cedeBase?: { id: string; to?: string | null; allowLast?: boolean };
  /** 引退・解散・家督譲渡 */
  retire?: { title?: string; text?: string; successorId?: string };
}

/* ───────── 戦闘 ───────── */

export type StatusKey =
  | 'poison' | 'burn' | 'confuse' | 'stun' | 'taunt' | 'guard'
  | 'atkUp' | 'defUp' | 'atkDown' | 'defDown';

export interface BattleUnit {
  uid: string;
  charId: string | null;
  name: string;
  cls: ClassId;
  side: Side;
  slot: number;
  troops: number;
  maxTroops: number;
  stats: Stats;
  skills: string[];
  cds: Record<string, number>;
  status: Partial<Record<StatusKey, number>>;
  marked: boolean;
  lord: boolean;
  sprite: string;
  out: null | 'retreat' | 'surrender' | 'fled';
  /** 戦闘中に寝返った元敵 */
  turned: boolean;
  /** 予備兵から編成された部隊 */
  reserve: boolean;
}

export interface BattleState {
  id: string;
  baseId: string;
  kind: 'attack' | 'defense';
  faction: string;
  units: BattleUnit[];
  round: number;
  order: string[];
  turnIdx: number;
  tricks: number;
  fortress: number;
  mods: BattleModifier[];
  introDone: boolean;
  skipSide: Side | null;
  result: null | 'win' | 'lose' | 'retreat';
  log: string[];
}

export type FxKind = 'slash' | 'pierce' | 'arrow' | 'fire' | 'ice' | 'dark' | 'holy' | 'poison' | 'claw' | 'shot' | 'heal' | 'smoke' | 'charm';

export type BattleEvent =
  | { t: 'banner'; text: string; tone: 'good' | 'bad' | 'info' }
  | { t: 'act'; uid: string; name: string; style: 'melee' | 'ranged' | 'magic' | 'self'; targets: string[] }
  | { t: 'hit'; uid: string; dmg: number; troops: number; fx: FxKind; crit?: boolean }
  | { t: 'heal'; uid: string; amount: number; troops: number }
  | { t: 'status'; uid: string; status: StatusKey; on: boolean }
  | { t: 'down'; uid: string; how: 'retreat' | 'surrender' | 'fled' }
  | { t: 'turncoat'; uid: string; slot: number }
  | { t: 'spawn'; unit: BattleUnit }
  | { t: 'scene'; fx: 'poison' | 'fire' | 'ambush' | 'gate' | 'chaos' | 'dark' }
  | { t: 'cutin'; sprite: string; name: string; text: string; side: Side }
  | { t: 'log'; text: string };

/** 戦闘中の奇策（TRPG割り込み）が起こす効果。AI-GM もこの形式で返す */
export interface BattleEffect {
  kind: 'damage' | 'heal' | 'status' | 'defect' | 'flee' | 'surrender' | 'mark';
  side: Side;
  scope: 'all' | 'one' | 'front' | 'back';
  target?: string;
  /** damage/heal は最大兵数比(%)、status はターン数 */
  value?: number;
  status?: StatusKey;
}

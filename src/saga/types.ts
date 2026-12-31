/** ゲーム全体で共有する型。Game は常に JSON にできるただのデータに保つ */
export type Stat = 'str' | 'skl' | 'spd' | 'mnd' | 'mag' | 'vit';
export type Elem = 'fire' | 'earth' | 'metal' | 'water' | 'wood';
export type Arms = 'sword' | 'spear' | 'heavy' | 'dagger' | 'bow' | 'fist';
export type Craft = 'lock' | 'trap' | 'eye' | 'climb' | 'swim' | 'sneak' | 'talk' | 'lore' | 'aid';
export type Trait = 'tough' | 'swift' | 'focus';
export type Kind = Arms | Craft | Elem | Trait;

/** 成長の札。盤の7つの穴にはめる */
export interface Panel { kind: Kind; lv: number }
export interface Weapon { id: number; def: string; dur: number; plus: number }
export type ItemId = 'salve' | 'elixir' | 'whet' | 'smoke';

export interface Member {
  id: string; hp: number; lp: number;
  /** 0=中央 1〜6=上から時計回り */
  board: (Panel | null)[];
  arts: string[]; arms: [number | null, number | null];
  /** 冒険を重ねて伸びた最大HP */
  grown: number;
  /** この冒険で使った技能の回数。終わったあとに出る札の種類を決める */
  used: Partial<Record<Kind, number>>;
}

/* ───── 物語 ───── */
/** [話し手, 言葉]。話し手が null なら地の文 */
export type Line = readonly [string | null, string];
export interface Effect { hp?: number; lp?: number; gold?: number; item?: ItemId; weapon?: string; reveal?: number; turn?: number; foe?: 'leave' | 'weaken' | 'anger'; chest?: 'open'; block?: 'open'; elem?: Elem; join?: string }
export interface Choice { label: string; kind: Kind; diff: number; ok: string; ng: string; good?: Effect; bad?: Effect }
export interface Happening { title: string; lines: Line[]; choices: Choice[] }
export interface Tale {
  id: string; title: string; place: string; rank: number;
  /** 盤の長さと、期限のターン数 */
  size: number; turns: number;
  brief: string; open: Line[]; events: Happening[];
  goal: { kind: 'boss' | 'reach' | 'gather'; text: string; foes?: string[]; lines?: Line[]; need?: number };
  close: Line[]; join?: string[]; gold: number;
  /** 冒険だけに加わる客人 */
  main: boolean;
}

/* ───── 盤 ───── */
export type BlockType = 'water' | 'cliff' | 'thorn' | 'ward' | 'gate';
export interface Trap { type: 'spike' | 'gas' | 'alarm' | 'pit'; diff: number; known: boolean; live: boolean }
export interface Chest { diff: number; locked: boolean; trap: Trap['type'] | null; read: boolean; open: boolean; loot: Loot }
export type Loot = { t: 'gold'; n: number } | { t: 'item'; id: ItemId } | { t: 'weapon'; def: string } | { t: 'quest' };
export type CellKind = 'start' | 'goal' | 'plain' | 'chest' | 'event' | 'spring' | 'cover' | 'block';
export interface Cell { id: number; q: number; r: number; h: number; kind: CellKind; look: number; seen: boolean; been: boolean; trap?: Trap; chest?: Chest; block?: { type: BlockType; diff: number; open: boolean }; event?: number; done?: boolean }
export interface Token { id: number; at: number; foes: string[]; mode: 'guard' | 'roam' | 'hunt'; boss: boolean; weak: boolean }
export interface Trip {
  tale: Tale; turn: number; cells: Cell[]; at: number; tokens: Token[]; elems: Record<Elem, number>;
  got: number; seq: number; wins: number;
  /** 出会っている敵のコマ */
  meet: number | null;
  /** 戦いで先に動く側 */
  edge: 'ally' | 'foe' | null; log: string[];
}

export interface Game {
  v: number; hero: string; party: string[]; members: Record<string, Member>; gold: number; weapons: Weapon[]; seq: number; bag: Record<ItemId, number>;
  /** 主の物語をどこまで進めたか */
  chapter: number; done: string[]; subs: Tale[]; trip: Trip | null;
  /** 冒険のあと、まだ選んでいない成長の札 */
  reward: { queue: string[]; offers: Record<string, Panel[]> } | null;
  /** 旅立つ前の控え。失敗したときにここへ戻す */
  camp: string | null; ended: boolean; told: Record<string, boolean>; stock: string[];
  record: { tales: number; wins: number; chain: number; arts: number };
}

/* ───── リール ───── */
/** 冒険の目：3=大成功 2=成功 1=失敗 0=大失敗。戦いの目：1〜5=技のレベル */
export type Eye = 0 | 1 | 2 | 3 | 4 | 5;
export type Grade = 'great' | 'good' | 'miss' | 'bomb';

/* ───── 戦い ───── */
export type Ail = 'stun' | 'poison' | 'soft' | 'weak' | 'guard' | 'might';
export interface Fighter {
  uid: string; ref: string; name: string; side: 'ally' | 'foe'; hp: number; max: number; lp: number; maxLp: number; stats: Record<Stat, number>; atk: number; def: number; rank: number;
  ail: Partial<Record<Ail, number>>; out: boolean; boss: boolean;
}
export interface Plan { who: string; art: string; weapon: number | null; target: string }
export interface Link { plan: Plan; lv: number }
export interface Battle {
  id: string; place: string; fighters: Fighter[]; round: number; elems: Record<Elem, number>;
  /** このターンに敵が動く回数と、何番目の行動のあとに割り込むか。0始まり */
  cuts: { uid: string; gap: number }[];
  result: null | 'win' | 'lose'; boss: boolean; token: number; best: number;
}
export type BattleEvent =
  | { t: 'act'; uid: string; name: string; lv: number; style: 'melee' | 'shot' | 'spell' | 'self'; fx: string; targets: string[] }
  | { t: 'hit'; uid: string; dmg: number; hp: number; lp: number; lpDmg: number; chain: number }
  | { t: 'heal'; uid: string; hp: number; n: number }
  | { t: 'ail'; uid: string; ail: Ail; on: boolean }
  | { t: 'miss'; uid: string }
  | { t: 'out'; uid: string }
  | { t: 'learn'; uid: string; art: string }
  | { t: 'break'; uid: string; name: string }
  | { t: 'chain'; n: number; broken: boolean }
  | { t: 'say'; uid: string; text: string };

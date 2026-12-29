import { BASES, BASE } from '../data/bases';
import { CHARACTERS, CHAR_DEF } from '../data/characters';
import { FACTIONS, FACTION, PLAYER, WORLD } from '../data/world';
import { CLASSES } from '../data/classes';
import type { BaseState, CharState, FactionState, GameState, LogEntry, Tag } from './types';

export const SAVE_VERSION = 1;
export { PLAYER };

export function newGame(): GameState {
  const chars: Record<string, CharState> = {};
  for (const c of CHARACTERS) {
    chars[c.id] = {
      id: c.id, name: c.name, epithet: c.epithet, cls: c.cls, faction: c.faction,
      status: c.faction === PLAYER ? 'ally' : 'enemy', baseId: c.baseId, stats: { ...c.stats },
      troops: c.troops, maxTroops: c.troops, skills: [...c.skills], loyalty: c.loyalty, fear: 0, affection: 0,
      tags: [], level: 1, exp: 0, lord: !!c.lord, sprite: c.id,
    };
  }
  const bases: Record<string, BaseState> = {};
  for (const b of BASES) bases[b.id] = { id: b.id, owner: b.owner, garrison: b.garrison, defense: b.defense, tags: [] };
  const factions: Record<string, FactionState> = {};
  for (const f of FACTIONS) factions[f.id] = { id: f.id, relation: f.relation, stance: f.stance, stanceTtl: -1, alive: true };

  const s: GameState = {
    version: SAVE_VERSION, seedName: '灰狼', turn: 1, ap: 5, maxAp: 5, gold: 300, food: 200, troops: 140, karma: 0,
    rep: { hero: 0, tyrant: 0, schemer: 0, villain: 0 }, title: '名もなき牙', titleLocked: 0,
    factions, bases, chars, items: [], battleMods: [],
    formation: ['noa', 'garm', null, 'melchi', 'tsubame', null],
    coalition: 0, log: [], logSeq: 0, memory: { summary: '', recent: [] }, suggestions: [],
    flags: {}, pendingEvent: null, pendingAttack: null, battle: null, ending: null, endless: false,
    stats: { battles: 0, wins: 0, schemes: 0, crits: 0, fumbles: 0, captured: 0 },
  };
  addItem(s, '灰狼の古い割符', 'letter', '先代が諸勢力と交わした割符の片割れ。交渉の切り札になるかもしれない。');
  pushLog(s, { kind: 'event', title: '序 —— 灰の夜明け', text: WORLD.intro });
  return s;
}

/* ───── 参照ヘルパ ───── */
export const allies = (s: GameState) => Object.values(s.chars).filter((c) => c.status === 'ally');
export const captives = (s: GameState) => Object.values(s.chars).filter((c) => c.status === 'captive');
export const enemiesAt = (s: GameState, baseId: string) => Object.values(s.chars).filter((c) => c.status === 'enemy' && c.baseId === baseId);
export const basesOf = (s: GameState, owner: string) => Object.values(s.bases).filter((b) => b.owner === owner);
export const hasTag = (x: { tags: Tag[] } | undefined | null, name: string) => !!x?.tags.some((t) => t.name === name);
export const lordOf = (s: GameState, faction: string) => Object.values(s.chars).find((c) => c.lord && c.faction === faction);
export const baseName = (id: string) => BASE[id]?.name ?? id;
export const factionName = (id: string) => FACTION[id]?.name ?? '無所属';
export const className = (c: CharState) => CLASSES[c.cls].name;
export const charDef = (id: string) => (Object.hasOwn(CHAR_DEF, id) ? CHAR_DEF[id] : undefined);

/** 自領と街道でつながっている拠点か */
export const isReachable = (s: GameState, baseId: string) =>
  BASE[baseId]!.links.some((l) => s.bases[l]!.owner === PLAYER);

/** 自分・従属国・親密な同盟国の拠点は「平定済み」とみなす */
export const isPacified = (s: GameState, b: BaseState) => {
  if (b.owner === PLAYER) return true;
  const f = s.factions[b.owner];
  return !!f && (f.stance === 'vassal' || (f.stance === 'alliance' && f.relation >= 80));
};
export const pacifiedCount = (s: GameState) => Object.values(s.bases).filter((b) => isPacified(s, b)).length;

export const totalTroops = (s: GameState) => s.troops + allies(s).reduce((a, c) => a + c.troops, 0);
export const foodUpkeep = (s: GameState) => Math.ceil(totalTroops(s) / 16);

/* ───── 変更ヘルパ（state は呼び出し側で複製済みの draft） ───── */
export function pushLog(s: GameState, e: Omit<LogEntry, 'id' | 'turn'>) {
  s.logSeq += 1;
  s.log.push({ ...e, id: s.logSeq, turn: s.turn });
  if (s.log.length > 160) s.log.splice(0, s.log.length - 160);
}

export function addTag(x: { tags: Tag[] }, name: string, ttl: number) {
  const cur = x.tags.find((t) => t.name === name);
  if (cur) cur.ttl = ttl < 0 || cur.ttl < 0 ? -1 : Math.max(cur.ttl, ttl);
  else {
    x.tags.push({ name, ttl });
    if (x.tags.length > 6) x.tags.shift();
  }
}
export function removeTag(x: { tags: Tag[] }, name: string) {
  x.tags = x.tags.filter((t) => t.name !== name);
}

export function addItem(s: GameState, name: string, kind: GameState['items'][number]['kind'], desc: string) {
  const cur = s.items.find((i) => i.name === name);
  if (cur) { cur.qty = Math.min(9, cur.qty + 1); return; }
  s.flags.itemSeq = (s.flags.itemSeq ?? 0) + 1;
  s.items.push({ id: `it${s.flags.itemSeq}`, name, kind, desc, qty: 1 });
  if (s.items.length > 24) s.items.shift();
}
export function removeItem(s: GameState, name: string) {
  const cur = s.items.find((i) => i.name === name);
  if (!cur) return false;
  cur.qty -= 1;
  if (cur.qty <= 0) s.items = s.items.filter((i) => i !== cur);
  return true;
}

/** 編成から不在者を除き、空きに味方を詰める */
export function normalizeFormation(s: GameState) {
  const seen = new Set<string>();
  s.formation = Array.from({ length: 6 }, (_, i) => {
    const id = s.formation[i] ?? null;
    if (!id || seen.has(id) || s.chars[id]?.status !== 'ally') return null;
    seen.add(id);
    return id;
  });
}
export function autoJoinFormation(s: GameState, id: string) {
  normalizeFormation(s);
  if (s.formation.includes(id)) return;
  const row = CLASSES[s.chars[id]!.cls].row;
  const order = row === 'front' ? [0, 1, 2, 3, 4, 5] : [3, 4, 5, 0, 1, 2];
  const slot = order.find((i) => !s.formation[i]);
  if (slot !== undefined) s.formation[slot] = id;
}

/** 武将を味方に加える共通処理 */
export function joinAlly(s: GameState, c: CharState, loyalty: number) {
  c.status = 'ally';
  c.faction = PLAYER;
  c.lord = false;
  c.baseId = basesOf(s, PLAYER)[0]?.id ?? 'fort';
  c.loyalty = Math.max(1, Math.min(100, Math.round(loyalty)));
  c.troops = Math.max(c.troops, Math.round(c.maxTroops * 0.4));
  c.tags = c.tags.filter((t) => !['恨み', '籠絡', '疑心暗鬼'].includes(t.name));
  autoJoinFormation(s, c.id);
}

/** 勢力の存亡を更新する。拠点を失った勢力の残党は野に下る */
export function refreshFactions(s: GameState): string[] {
  const fallen: string[] = [];
  for (const f of Object.values(s.factions)) {
    if (f.id === PLAYER || !f.alive) continue;
    if (basesOf(s, f.id).length > 0) continue;
    f.alive = false;
    f.stance = 'neutral';
    fallen.push(f.id);
    for (const c of Object.values(s.chars)) {
      if (c.faction === f.id && c.status === 'enemy') { c.status = 'free'; c.baseId = null; c.lord = false; }
    }
  }
  return fallen;
}

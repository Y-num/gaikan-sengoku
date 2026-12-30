import type { FactionState, GameState, Stance } from './types';
import { SAVE_VERSION, newGame, normalizeFormation, syncFactionCache } from './state';

const KEY = 'gaikan.save';

type Any = Record<string, unknown>;
const isObj = (v: unknown): v is Any => typeof v === 'object' && v !== null && !Array.isArray(v);
/** 雛形と型が合う値だけを採用する。壊れた・改変されたセーブでも必ず正しい形にする */
function conform(tpl: unknown, v: unknown): unknown {
  if (Array.isArray(tpl)) return Array.isArray(v) ? v : tpl;
  if (isObj(tpl)) {
    if (!isObj(v)) return tpl;
    const out: Any = {};
    for (const k of Object.keys(tpl)) out[k] = Object.hasOwn(v, k) ? conform(tpl[k], v[k]) : tpl[k];
    return out;
  }
  if (typeof tpl === 'number') return typeof v === 'number' && Number.isFinite(v) ? v : tpl;
  return typeof v === typeof tpl ? v : tpl;
}

export function reviveState(raw: unknown): GameState | null {
  if (!isObj(raw) || raw.version !== SAVE_VERSION || !isObj(raw.chars) || !isObj(raw.bases)) return null;
  const tpl = newGame();
  const s = conform(tpl, raw) as GameState;
  // 雛形にない可変データ（null 許容・追加キャラ・フラグ）は個別に引き継ぐ
  const charTpl = tpl.chars.noa!;
  for (const [id, c] of Object.entries(raw.chars)) if (/^x\d+$/.test(id)) s.chars[id] = conform({ ...charTpl, id }, c) as GameState['chars'][string];
  if (isObj(raw.factions)) {
    const fTpl: FactionState = { id: '', relation: 0, stance: 'neutral', stanceTtl: -1, alive: true };
    const stances: Stance[] = ['war', 'neutral', 'truce', 'alliance', 'vassal'];
    for (const [id, rf] of Object.entries(raw.factions)) {
      if (!isObj(rf)) continue;
      if (!Object.hasOwn(s.factions, id) && /^ind\d+$/.test(id)) {
        s.factions[id] = {
          ...(conform({ ...fTpl, id }, rf) as FactionState),
          id,
          stance: stances.includes(rf.stance as Stance) ? (rf.stance as Stance) : 'neutral',
        };
      }
      const dst = s.factions[id];
      if (!dst) continue;
      for (const k of ['name', 'short', 'color', 'dark', 'capital', 'desc'] as const) if (typeof rf[k] === 'string') dst[k] = rf[k];
      if (typeof rf.aggression === 'number' && Number.isFinite(rf.aggression)) dst.aggression = rf.aggression;
    }
  }
  for (const id of Object.keys(s.chars)) {
    const src = raw.chars[id];
    s.chars[id]!.baseId = isObj(src) && typeof src.baseId === 'string' && Object.hasOwn(s.bases, src.baseId) ? src.baseId : null;
    s.chars[id]!.tags = tagsOf(s.chars[id]!.tags);
  }
  for (const b of Object.values(s.bases)) { b.tags = tagsOf(b.tags); b.growth = Math.max(0, Math.min(100, Math.round(b.growth))); if (!Object.hasOwn(s.factions, b.owner)) b.owner = tpl.bases[b.id]!.owner; }
  s.flags = Object.fromEntries(Object.entries(isObj(raw.flags) ? raw.flags : {}).filter((e): e is [string, number] => typeof e[1] === 'number'));
  s.pendingEvent = typeof raw.pendingEvent === 'string' ? raw.pendingEvent : null;
  s.pendingAttack = isObj(raw.pendingAttack) && Object.hasOwn(s.bases, String(raw.pendingAttack.baseId)) && Object.hasOwn(s.factions, String(raw.pendingAttack.faction)) ? raw.pendingAttack as unknown as GameState['pendingAttack'] : null;
  s.battle = isObj(raw.battle) && Array.isArray(raw.battle.units) && Array.isArray(raw.battle.order) ? raw.battle as unknown as GameState['battle'] : null;
  s.ending = typeof raw.ending === 'string' ? raw.ending : null;
  s.customEnding = isObj(raw.customEnding) && typeof raw.customEnding.title === 'string' && typeof raw.customEnding.text === 'string'
    ? { title: raw.customEnding.title, text: raw.customEnding.text, win: !!raw.customEnding.win }
    : null;
  s.suzerain = typeof raw.suzerain === 'string' && Object.hasOwn(s.factions, raw.suzerain) && raw.suzerain !== 'wolf' ? raw.suzerain : null;
  const objs = <T,>(a: T[]) => a.filter((x) => isObj(x));
  s.log = objs(s.log).filter((l) => typeof l.text === 'string'); s.items = objs(s.items); s.battleMods = objs(s.battleMods); s.suggestions = objs(s.suggestions);
  s.memory.recent = objs(s.memory.recent);
  normalizeFormation(s);
  syncFactionCache(s);
  return s;
}
const tagsOf = (t: unknown[]) => t.filter((x): x is { name: string; ttl: number } => isObj(x) && typeof x.name === 'string' && typeof x.ttl === 'number');

export function saveLocal(s: GameState) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; }
}
export function loadLocal(): GameState | null {
  try { const t = localStorage.getItem(KEY); return t ? reviveState(JSON.parse(t)) : null; } catch { return null; }
}
export function clearLocal() { try { localStorage.removeItem(KEY); } catch { /* 保存領域が使えない環境では何もしない */ } }

export const exportJson = (s: GameState) => JSON.stringify(s, null, 1);
export function importJson(text: string): GameState | null {
  try { return reviveState(JSON.parse(text)); } catch { return null; }
}

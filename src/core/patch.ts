/**
 * StatePatch エンジン。
 * AI-GM の出力は信用できない前提で、unknown を受け取り、読める部分だけを
 * クランプして適用する。どんな入力でも例外を投げず、読めない項目は黙って捨てる。
 */
import { BASES } from '../data/bases';
import { CHAR_DEF } from '../data/characters';
import { FACTIONS } from '../data/world';
import { BASE_TAGS, CHAR_TAGS, tagTone, tagTtl } from '../data/tags';
import { CLASSES } from '../data/classes';
import type { Badge, BattleModifier, CharState, ClassId, GameState, ItemKind, ModType, RepKey, Stance, StatKey } from './types';
import { clamp } from './rng';
import {
  PLAYER, addItem, addTag, allies, basesOf, baseName, factionName, isReachable, joinAlly, normalizeFormation, refreshFactions, removeItem, removeTag, spawnFaction, syncFactionCache,
} from './state';
import { REP_LABEL, addRep, refreshTitle } from './reputation';
import { STAT_LABEL } from './dice';
import { addGrowth } from './growth';

/* ───── 読み取りヘルパ ───── */
type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const rec = (v: unknown): Rec => (isRec(v) ? v : {});
/** 配列でなく単体オブジェクトで来ても受け入れる */
const list = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v : v == null ? [] : [v]).slice(0, max);
const num = (v: unknown, lo: number, hi: number): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v.replace(/[+,\s]/g, '')) : NaN;
  if (!Number.isFinite(n)) return null;
  const r = clamp(Math.round(n), lo, hi);
  return r === 0 ? null : r;
};
const str = (v: unknown, max: number): string | null => {
  if (typeof v !== 'string') return null;
  const s = v.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, ' ').trim().replace(/^[[【「]+|[\]】」]+$/g, '').trim();
  return s ? [...s].slice(0, max).join('') : null;
};
const strs = (v: unknown, max: number, len: number) => list(v, max).map((x) => str(x, len)).filter((x): x is string => !!x);
const oneOf = <T extends string>(v: unknown, opts: readonly T[]): T | null => (typeof v === 'string' && (opts as readonly string[]).includes(v) ? (v as T) : null);

/* ───── 名前→ID 解決 ───── */
export function resolveBase(v: unknown): string | null {
  const s = str(v, 30);
  if (!s) return null;
  return BASES.find((b) => b.id === s || b.name === s || b.aliases.includes(s))?.id ?? null;
}
export function resolveFaction(v: unknown, state?: GameState): string | null {
  const s = str(v, 30);
  if (!s) return null;
  if (s === 'player' || s === 'プレイヤー') return PLAYER;
  if (state) {
    const dyn = Object.values(state.factions).find((f) => f.id === s || f.name === s || f.short === s);
    if (dyn) return dyn.id;
  }
  return FACTIONS.find((f) => f.id === s || f.name === s || f.short === s || f.aliases.includes(s))?.id ?? null;
}
export function resolveChar(state: GameState, v: unknown): CharState | null {
  const s = str(v, 30);
  if (!s) return null;
  if (Object.hasOwn(state.chars, s)) return state.chars[s]!;
  return Object.values(state.chars).find((c) => c.name === s || (Object.hasOwn(CHAR_DEF, c.id) && CHAR_DEF[c.id]!.aliases.includes(s))) ?? null;
}

const MOD_TYPES: readonly ModType[] = [
  'poison', 'burn', 'weaken', 'defect', 'first_strike', 'ambushed', 'disable_class', 'confuse', 'gate_open', 'reinforce', 'buff_atk', 'buff_def', 'alert', 'stun_lord',
];
const MOD_RANGE: Record<ModType, [number, number, number]> = {
  // [最小, 最大, 既定]
  poison: [5, 50, 25], burn: [5, 45, 20], weaken: [5, 50, 20], defect: [1, 1, 1], first_strike: [1, 2, 1], ambushed: [1, 1, 1],
  disable_class: [1, 1, 1], confuse: [1, 3, 1], gate_open: [1, 1, 1], reinforce: [40, 240, 100], buff_atk: [5, 40, 20], buff_def: [5, 40, 20],
  alert: [5, 40, 15], stun_lord: [1, 2, 1],
};
const MOD_LABEL: Record<ModType, string> = {
  poison: '毒で弱体', burn: '火攻め', weaken: '兵力低下', defect: '寝返り', first_strike: '先制攻撃', ambushed: '待ち伏せされている', disable_class: '出撃不能',
  confuse: '同士討ち', gate_open: '城門開放', reinforce: '援軍', buff_atk: '士気高揚', buff_def: '堅陣', alert: '警戒態勢', stun_lord: '敵将足止め',
};
const ITEM_KINDS: readonly ItemKind[] = ['key', 'letter', 'poison', 'treasure', 'weapon', 'medicine', 'curse', 'misc'];
const STATS: readonly StatKey[] = ['might', 'wit', 'charm', 'stealth'];
const REPS: readonly RepKey[] = ['hero', 'tyrant', 'schemer', 'villain'];
const STANCES: readonly Stance[] = ['war', 'neutral', 'truce', 'alliance', 'vassal'];
const CLASS_IDS = Object.keys(CLASSES) as ClassId[];

export function addBattleMod(s: GameState, m: Omit<BattleModifier, 'id'>) {
  // 同種・同拠点は強い方に統合し、無限スタックを防ぐ
  const same = s.battleMods.find((x) => x.type === m.type && x.side === m.side && x.baseId === m.baseId && x.charId === m.charId && x.cls === m.cls);
  if (same) {
    const [, hi] = MOD_RANGE[m.type];
    same.value = Math.min(hi, Math.max(same.value, m.value) + Math.floor(Math.min(same.value, m.value) / 3));
    return same;
  }
  s.flags.modSeq = (s.flags.modSeq ?? 0) + 1;
  const mod = { ...m, id: `m${s.flags.modSeq}` };
  s.battleMods.push(mod);
  if (s.battleMods.length > 14) s.battleMods.shift();
  return mod;
}

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

export interface PatchResult { state: GameState; badges: Badge[]; rejected: string[] }

export function applyStatePatch(prev: GameState, input: unknown): PatchResult {
  const s = structuredClone(prev);
  const badges: Badge[] = [];
  const rejected: string[] = [];
  const badge = (text: string, tone: Badge['tone']) => { badges.push({ text, tone }); };
  const section = (name: string, fn: () => void) => {
    try { fn(); } catch { rejected.push(name); }
  };
  const p = rec(input);

  section('resources', () => {
    const r = rec(p.resources);
    const res = (key: 'gold' | 'food' | 'troops', label: string, lo: number, hi: number) => {
      const d = num(r[key], lo, hi);
      if (d === null) return;
      const before = s[key];
      s[key] = clamp(before + d, 0, 99999);
      const diff = s[key] - before;
      if (diff) badge(`${label}${signed(diff)}`, diff > 0 ? 'good' : 'bad');
    };
    res('gold', '金', -400, 400);
    res('food', '食料', -300, 300);
    res('troops', '控えの兵', -200, 200);
    const ap = num(r.ap, -2, 2);
    if (ap !== null) {
      const before = s.ap;
      s.ap = clamp(s.ap + ap, 0, s.maxAp + 2);
      if (s.ap !== before) badge(`行動${signed(s.ap - before)}回`, s.ap > before ? 'good' : 'bad');
    }
    const k = num(r.karma, -25, 25);
    if (k !== null) {
      const before = s.karma;
      s.karma = clamp(s.karma + k, -100, 100);
      if (s.karma !== before) badge(`${s.karma > before ? '善' : '悪'}+${Math.abs(s.karma - before)}`, s.karma > before ? 'good' : 'dark');
    }
  });

  section('bases', () => {
    let flips = 0;
    for (const raw of list(p.bases, 6)) {
      const b = rec(raw);
      const id = resolveBase(b.id);
      if (!id) { rejected.push('bases.id'); continue; }
      const base = s.bases[id]!;
      const owner = b.owner === undefined ? null : resolveFaction(b.owner, s);
      if (owner && owner !== base.owner) {
        // 1手で動く拠点は1つまで。最後の自拠点は通常の bases パッチでは奪えない
        const lastOwn = base.owner === PLAYER && basesOf(s, PLAYER).length <= 1;
        if (flips >= 1 || lastOwn || !s.factions[owner]!.alive) rejected.push('bases.owner');
        else {
          flips++;
          transferBase(s, id, owner);
          badge(`${baseName(id)}→${factionName(owner, s)}`, owner === PLAYER ? 'good' : 'bad');
        }
      }
      const g = num(b.garrison, -160, 160);
      if (g !== null) {
        const before = base.garrison;
        base.garrison = clamp(before + g, 0, 600);
        const d = base.garrison - before;
        if (d) badge(`${baseName(id)} 守備兵${signed(d)}`, (d < 0) === (base.owner !== PLAYER) ? 'good' : 'bad');
      }
      const df = num(b.defense, -30, 30);
      if (df !== null) {
        const before = base.defense;
        base.defense = clamp(before + df, 0, 100);
        const d = base.defense - before;
        if (d) badge(`${baseName(id)} 防御${signed(d)}`, (d < 0) === (base.owner !== PLAYER) ? 'good' : 'bad');
      }
      const gr = num(b.growth, -30, 30);
      if (gr !== null) {
        const d = addGrowth(base, gr);
        if (d) badge(`${baseName(id)} 育ち${signed(d)}`, (d > 0) === (base.owner === PLAYER) ? 'good' : 'bad');
      }
      for (const t of strs(b.addTags, 4, 10)) {
        addTag(base, t, tagTtl(BASE_TAGS, t));
        badge(`${baseName(id)}[${t}]`, tagTone(t));
      }
      for (const t of strs(b.removeTags, 4, 10)) removeTag(base, t);
    }
  });

  section('chars', () => {
    for (const raw of list(p.chars, 8)) {
      const c = rec(raw);
      const ch = resolveChar(s, c.id);
      if (!ch) { rejected.push('chars.id'); continue; }
      const isPlayer = ch.id === 'noa';
      const meter = (key: 'loyalty' | 'fear' | 'affection', label: string) => {
        const d = num(c[key], -40, 40);
        if (d === null || isPlayer) return;
        const before = ch[key];
        ch[key] = clamp(before + d, 0, 100);
        const diff = ch[key] - before;
        if (diff) badge(`${ch.name} ${label}${signed(diff)}`, key === 'fear' ? 'dark' : diff > 0 === (ch.status !== 'enemy' || key === 'affection') ? 'good' : 'bad');
      };
      meter('loyalty', '忠誠'); meter('fear', '恐怖'); meter('affection', '好感');
      const mt = num(c.maxTroops, -60, 60);
      if (mt !== null) { ch.maxTroops = clamp(ch.maxTroops + mt, 40, 600); badge(`${ch.name} 最大兵数${signed(mt)}`, mt > 0 ? 'good' : 'bad'); }
      const tr = num(c.troops, -200, 200);
      if (tr !== null) {
        const before = ch.troops;
        ch.troops = clamp(before + tr, 0, ch.maxTroops);
        if (ch.troops !== before) badge(`${ch.name} 兵数${signed(ch.troops - before)}`, (ch.troops < before) === (ch.status === 'enemy') ? 'good' : 'bad');
      }
      ch.troops = Math.min(ch.troops, ch.maxTroops);
      const sr = rec(c.stats);
      for (const k of STATS) {
        const d = num(sr[k], -2, 2);
        if (d === null) continue;
        const before = ch.stats[k];
        ch.stats[k] = clamp(before + d, 1, 12);
        if (ch.stats[k] !== before) badge(`${ch.name} ${STAT_LABEL[k]}${signed(ch.stats[k] - before)}`, d > 0 ? 'good' : 'bad');
      }
      for (const t of strs(c.addTags, 4, 10)) { addTag(ch, t, tagTtl(CHAR_TAGS, t)); badge(`${ch.name}[${t}]`, tagTone(t)); }
      for (const t of strs(c.removeTags, 4, 10)) removeTag(ch, t);
      const at = c.baseId === undefined ? null : resolveBase(c.baseId);
      if (at && ch.status === 'enemy' && s.bases[at]!.owner === ch.faction) ch.baseId = at;

      const status = oneOf(c.status, ['ally', 'enemy', 'captive', 'free', 'dead'] as const);
      if (status && status !== ch.status) {
        if (isPlayer) rejected.push('chars.status');
        else changeStatus(s, ch, status, resolveFaction(c.faction, s), badge);
      }
    }
  });

  section('newChars', () => {
    for (const raw of list(p.newChars, 1)) {
      const n = rec(raw);
      const name = str(n.name, 12);
      const made = Object.keys(s.chars).filter((id) => id.startsWith('x')).length;
      if (!name || made >= 6 || Object.values(s.chars).some((c) => c.name === name)) { rejected.push('newChars'); continue; }
      const cls = oneOf(n.cls, CLASS_IDS) ?? 'sword';
      const sr = rec(n.stats);
      const stat = (k: StatKey) => num(sr[k], 1, 8) ?? 4;
      const mt = num(n.maxTroops, 60, 180) ?? 100;
      const id = `x${made + 1}`;
      s.chars[id] = {
        id, name, epithet: str(n.epithet, 14) ?? '流れ者', cls, faction: PLAYER, status: 'ally', baseId: 'fort',
        stats: { might: stat('might'), wit: stat('wit'), charm: stat('charm'), stealth: stat('stealth') },
        troops: mt, maxTroops: mt, skills: [...CLASSES[cls].skills], loyalty: 60, fear: 0, affection: 0, tags: [], level: 1, exp: 0,
        lord: false, sprite: `class:${cls}`,
      };
      joinAlly(s, s.chars[id]!, num(n.loyalty, 10, 90) ?? 60);
      badge(`${name} が仲間に！`, 'good');
    }
  });

  section('factions', () => {
    for (const raw of list(p.factions, 5)) {
      const f = rec(raw);
      const id = resolveFaction(f.id, s);
      if (!id || id === PLAYER) { rejected.push('factions.id'); continue; }
      const fs = s.factions[id]!;
      if (!fs.alive) continue;
      const d = num(f.relation, -40, 40);
      if (d !== null) {
        const before = fs.relation;
        fs.relation = clamp(before + d, -100, 100);
        if (fs.relation !== before) badge(`${factionName(id, s)} 友好${signed(fs.relation - before)}`, d > 0 ? 'good' : 'bad');
      }
      const st = oneOf(f.stance, STANCES);
      if (st && st !== fs.stance) {
        // 総大将と多数の拠点を抱える勢力がひと言で従属することはない
        if (st === 'vassal' && basesOf(s, id).length > 1 && fs.relation < 60) { rejected.push('factions.stance'); continue; }
        setStance(s, id, st);
        if (st === 'war' && s.suzerain === id) { s.suzerain = null; badge('臣従破棄・独立！', 'info'); }
        badge(`${factionName(id, s)} ${{ war: '開戦', neutral: '中立化', truce: '停戦', alliance: '同盟', vassal: '従属' }[st]}`, st === 'war' ? 'bad' : 'good');
      }
    }
  });

  section('politics', () => {
    // 勢力名の改称
    if (isRec(p.renameFaction)) {
      const rf = p.renameFaction;
      const fid = rf.id ? resolveFaction(rf.id, s) : PLAYER;
      const name = str(rf.name, 14);
      if (fid && s.factions[fid] && name) {
        s.factions[fid]!.name = name;
        s.factions[fid]!.short = str(rf.short, 4) ?? ([...name.replace(/(衆|軍|党|国|家|団|帝国|商会|教国)$/, '')].slice(0, 3).join('') || [...name].slice(0, 2).join(''));
        syncFactionCache(s);
        badge(`勢力名「${name}」`, 'info');
      }
    }

    // 宗主国への臣従・または臣従からの独立
    if (p.suzerain !== undefined) {
      if (p.suzerain === null || p.suzerain === '' || p.suzerain === 'none') {
        if (s.suzerain) {
          const old = s.suzerain;
          s.suzerain = null;
          if (s.factions[old]?.alive) {
            setStance(s, old, 'war');
            s.factions[old]!.relation = clamp(s.factions[old]!.relation - 35, -100, 100);
          }
          badge(`${factionName(old, s)}から独立！`, 'good');
        }
      } else {
        const master = resolveFaction(p.suzerain, s);
        if (master && master !== PLAYER && s.factions[master]?.alive) {
          s.suzerain = master;
          setStance(s, master, 'truce');
          s.factions[master]!.stanceTtl = -1;
          if (s.pendingAttack?.faction === master) s.pendingAttack = null;
          badge(`${factionName(master, s)}に臣従`, 'dark');
        } else rejected.push('suzerain');
      }
    }

    // 他拠点・武将の分離独立（新勢力の誕生）
    for (const raw of list(p.newFactions, 2)) {
      const nf = rec(raw);
      const baseId = resolveBase(nf.baseId);
      if (!baseId) { rejected.push('newFactions.baseId'); continue; }
      const base = s.bases[baseId]!;
      if (base.owner === PLAYER && basesOf(s, PLAYER).length <= 1) { rejected.push('newFactions.lastOwn'); continue; }
      const leader = nf.leaderId ? resolveChar(s, nf.leaderId) : null;
      const leaderId = leader && leader.id !== 'noa' && leader.status !== 'dead' ? leader.id : null;
      const name = str(nf.name, 14) ?? (leaderId ? `${s.chars[leaderId]!.name}独立軍` : `${baseName(baseId)}自治領`);
      const stance = oneOf(nf.stance, STANCES) ?? 'neutral';
      const rel = num(nf.relation, -100, 100) ?? 15;
      const oldOwner = base.owner;
      const fid = spawnFaction(s, {
        name,
        short: str(nf.short, 4) ?? undefined,
        baseId,
        leaderId,
        stance,
        relation: rel,
        color: str(nf.color, 9) ?? undefined,
        dark: str(nf.dark, 9) ?? undefined,
      });
      transferBase(s, baseId, fid);
      if (leaderId) {
        s.chars[leaderId]!.status = 'enemy';
        s.chars[leaderId]!.faction = fid;
        s.chars[leaderId]!.baseId = baseId;
        s.chars[leaderId]!.lord = true;
      }
      s.bases[baseId]!.garrison = Math.max(90, s.bases[baseId]!.garrison);
      badge(`《${name}》が${baseName(baseId)}で独立！`, oldOwner === PLAYER ? 'info' : 'good');
    }

    // プレイヤー自身の独立（従属からの反旗、または現勢力を旧家に残して単身/少数で新勢力旗揚げ）
    if (isRec(p.playerIndependence)) {
      const pi = p.playerIndependence;
      const customName = str(pi.newName, 14);
      if (s.suzerain) {
        const old = s.suzerain;
        s.suzerain = null;
        if (customName) {
          s.factions[PLAYER]!.name = customName;
          s.factions[PLAYER]!.short = [...customName.replace(/(衆|軍|党|国|家|団)$/, '')].slice(0, 3).join('') || [...customName].slice(0, 2).join('');
        }
        if (s.factions[old]?.alive) {
          setStance(s, old, 'war');
          s.factions[old]!.relation = clamp(s.factions[old]!.relation - 35, -100, 100);
        }
        syncFactionCache(s);
        badge(`${factionName(old, s)}から独立！`, 'good');
      } else {
        const myBases = basesOf(s, PLAYER);
        const curName = factionName(PLAYER, s);
        const oldName = curName.startsWith('旧') ? `${curName}本家` : `旧${curName}`;
        const newName = customName && customName !== curName ? customName : curName === '灰狼衆' ? '孤狼衆' : `新${curName.replace(/^新/, '')}`;
        const retainers = allies(s).filter((c) => c.id !== 'noa');
        const keep = pi.keepAllyId ? resolveChar(s, pi.keepAllyId) : null;
        const stayWithOld = retainers.filter((c) => !keep || c.id !== keep.id);
        const oldLeader = [...stayWithOld].sort((a, b) => b.loyalty - a.loyalty)[0] ?? null;

        let newBaseId: string;
        let oldHomeId: string;
        if (myBases.length >= 2) {
          const req = pi.targetBaseId ? resolveBase(pi.targetBaseId) : null;
          newBaseId = req && s.bases[req]!.owner === PLAYER ? req : myBases[myBases.length - 1]!.id;
          oldHomeId = myBases.find((b) => b.id !== newBaseId)!.id;
        } else {
          oldHomeId = myBases[0]?.id ?? 'fort';
          const req = pi.targetBaseId ? resolveBase(pi.targetBaseId) : null;
          const reach = Object.values(s.bases).filter((b) => b.owner !== PLAYER && isReachable(s, b.id));
          const weakestBase = [...(reach.length ? reach : Object.values(s.bases).filter((b) => b.owner !== PLAYER))]
            .sort((a, b) => a.garrison - b.garrison)[0];
          newBaseId = (req && req !== oldHomeId ? req : weakestBase?.id) ?? 'ferry';
          const prevOwner = s.bases[newBaseId]!.owner;
          if (prevOwner !== PLAYER && s.factions[prevOwner]?.alive) {
            setStance(s, prevOwner, 'war');
            s.factions[prevOwner]!.relation = clamp(s.factions[prevOwner]!.relation - 25, -100, 100);
          }
          transferBase(s, newBaseId, PLAYER);
          s.bases[newBaseId]!.garrison = 75;
        }

        // 旧本家を別勢力として分離する
        const oldColor = s.factions[PLAYER]!.color ?? '#9fb4c8';
        const oldDark = s.factions[PLAYER]!.dark ?? '#4a5b70';
        const oldFid = spawnFaction(s, {
          name: oldName,
          short: oldName.slice(0, 3),
          baseId: oldHomeId,
          leaderId: oldLeader?.id ?? null,
          stance: 'neutral',
          relation: -10,
          color: oldColor,
          dark: oldDark,
          desc: `${s.chars.noa!.name}が飛び出した後に残された旧本家。`,
        });
        for (const b of myBases) {
          if (b.id !== newBaseId) {
            transferBase(s, b.id, oldFid);
            s.bases[b.id]!.garrison = Math.max(95, s.bases[b.id]!.garrison);
          }
        }
        for (const c of stayWithOld) {
          c.status = 'enemy';
          c.faction = oldFid;
          c.baseId = oldHomeId;
          c.lord = c.id === oldLeader?.id;
          c.loyalty = 80;
          s.formation = s.formation.map((x) => (x === c.id ? null : x));
        }

        // プレイヤー勢力を新旗色で刷新
        const bannerPool: [string, string][] = [['#e25b45', '#782318'], ['#3ea8d8', '#1c4d6b'], ['#d99b26', '#6e4a0c'], ['#b86ee0', '#532673']];
        const [nc, nd] = bannerPool[(s.flags.indSeq ?? 1) % bannerPool.length]!;
        s.factions[PLAYER]!.name = newName;
        s.factions[PLAYER]!.short = [...newName.replace(/(衆|軍|党|国|家|団)$/, '')].slice(0, 3).join('') || [...newName].slice(0, 2).join('');
        s.factions[PLAYER]!.color = nc;
        s.factions[PLAYER]!.dark = nd;
        s.factions[PLAYER]!.capital = newBaseId;
        s.chars.noa!.baseId = newBaseId;
        if (keep && keep.status === 'ally') keep.baseId = newBaseId;
        s.gold = Math.max(80, Math.round(s.gold * 0.6));
        s.food = Math.max(70, Math.round(s.food * 0.65));
        s.troops = Math.max(40, Math.round(s.troops * 0.5));
        s.title = '独立不羈の狼';
        s.titleLocked = 5;
        syncFactionCache(s);
        badge(`《${newName}》として${baseName(newBaseId)}で独立！`, 'good');
        badge(`《${oldName}》と袂を分かった`, 'info');
      }
    }

    // 自拠点の割譲・放棄
    if (isRec(p.cedeBase)) {
      const cb = p.cedeBase;
      const baseId = resolveBase(cb.id);
      if (baseId && s.bases[baseId]!.owner === PLAYER) {
        const myCount = basesOf(s, PLAYER).length;
        if (myCount <= 1 && !cb.allowLast) rejected.push('cedeBase.last');
        else {
          let to = cb.to ? resolveFaction(cb.to, s) : null;
          if (!to || to === PLAYER || !s.factions[to]?.alive) {
            to = spawnFaction(s, { name: `${baseName(baseId)}自由市`, short: baseName(baseId).slice(0, 2), baseId, stance: 'neutral', relation: 10 });
          }
          transferBase(s, baseId, to);
          s.bases[baseId]!.garrison = Math.max(90, s.bases[baseId]!.garrison);
          badge(`${baseName(baseId)}を${factionName(to, s)}へ明け渡した`, 'bad');
        }
      }
    }

    // 家督譲渡・引退・解散
    if (isRec(p.retire)) {
      const rt = p.retire;
      const succ = rt.successorId ? resolveChar(s, rt.successorId) : null;
      if (succ && succ.status === 'ally' && succ.id !== 'noa') {
        succ.lord = true;
        s.chars.noa!.epithet = '隠居した前当主';
        succ.epithet = `${factionName(PLAYER, s)}の新当主`;
        s.title = `${succ.name}政権`;
        s.titleLocked = 8;
        badge(`${succ.name}に家督を譲った`, 'info');
      } else {
        s.ending = 'retired';
        s.customEnding = {
          title: str(rt.title, 20) ?? '野に還る狼',
          text: str(rt.text, 260) ?? '冠も、領地も、血塗られた玉座もくれてやった。朝霧の街道を、ただ一人の旅人が歩いていく。冥州の誰よりも軽い足取りで。',
          win: false,
        };
        badge('野に下った', 'info');
      }
    }
  });

  section('reputation', () => {
    const r = rec(p.reputation);
    for (const k of REPS) {
      const d = num(r[k], -15, 15);
      if (d === null) continue;
      const before = s.rep[k];
      addRep(s, k, d);
      if (s.rep[k] !== before) badge(`${REP_LABEL[k]}${signed(s.rep[k] - before)}`, k === 'hero' ? 'good' : k === 'schemer' ? 'info' : 'dark');
    }
    const t = str(p.title, 14);
    if (t && t !== s.title) { s.title = t; s.titleLocked = 4; badge(`通り名「${t}」`, 'info'); }
    else { const nt = refreshTitle(s); if (nt) badge(`通り名「${nt}」`, 'info'); }
  });

  section('items', () => {
    const it = rec(p.items);
    for (const raw of list(it.add, 3)) {
      const o = isRec(raw) ? raw : { name: raw };
      const name = str(o.name, 16);
      if (!name) continue;
      addItem(s, name, oneOf(o.kind, ITEM_KINDS) ?? 'misc', str(o.desc, 80) ?? '用途は使い方次第。');
      badge(`入手：${name}`, 'good');
    }
    for (const name of strs(it.remove, 3, 16)) if (removeItem(s, name)) badge(`消費：${name}`, 'info');
  });

  section('battleMods', () => {
    for (const raw of list(p.battleMods, 4)) {
      const m = rec(raw);
      const type = oneOf(m.type, MOD_TYPES);
      if (!type) { rejected.push('battleMods.type'); continue; }
      const [lo, hi, def] = MOD_RANGE[type];
      const allySide = ['first_strike', 'reinforce', 'buff_atk', 'buff_def'].includes(type);
      const side = type === 'first_strike' || type === 'ambushed' ? (type === 'first_strike' ? 'ally' : 'enemy')
        : oneOf(m.side, ['ally', 'enemy'] as const) ?? (allySide ? 'ally' : 'enemy');
      const baseId = m.baseId == null ? null : resolveBase(m.baseId);
      const ch = m.charId === undefined ? null : resolveChar(s, m.charId);
      if (type === 'defect' && (!ch || ch.status !== 'enemy' || ch.lord)) { rejected.push('battleMods.defect'); continue; }
      const cls = oneOf(m.cls, CLASS_IDS);
      if (type === 'disable_class' && !cls) { rejected.push('battleMods.cls'); continue; }
      const mod = addBattleMod(s, {
        type, side, value: num(m.value, lo, hi) ?? def, label: str(m.label, 18) ?? MOD_LABEL[type], baseId,
        ...(ch ? { charId: ch.id } : {}), ...(cls ? { cls } : {}),
      });
      const helps = (side === 'ally') === allySide && type !== 'alert' && type !== 'ambushed';
      badge(`⚔${mod.label}`, helps ? 'good' : 'bad');
    }
  });

  section('finalize', () => {
    normalizeFormation(s);
    for (const f of refreshFactions(s)) badge(`${factionName(f)} 滅亡`, 'info');
  });
  return { state: s, badges, rejected };
}

/* ───── 状態遷移の共通処理（戦闘・ターン処理からも使う） ───── */

export function transferBase(s: GameState, id: string, owner: string) {
  const base = s.bases[id]!;
  const old = base.owner;
  base.owner = owner;
  base.garrison = Math.max(40, Math.round(base.garrison * 0.4));
  base.tags = base.tags.filter((t) => !['内通者', '要塞化', '厳戒', '疑心暗鬼'].includes(t.name));
  // 残された将は同勢力の拠点へ退く。行き場がなければ野に下る
  for (const c of Object.values(s.chars)) {
    if (c.status !== 'enemy' || c.baseId !== id) continue;
    const refuge = basesOf(s, old)[0];
    if (refuge) c.baseId = refuge.id;
    else { c.status = 'free'; c.baseId = null; c.lord = false; }
  }
  s.battleMods = s.battleMods.filter((m) => m.baseId !== id);
}

export function setStance(s: GameState, id: string, st: Stance) {
  const f = s.factions[id]!;
  f.stance = st;
  f.stanceTtl = st === 'truce' ? 5 : -1;
  if (st === 'war') f.relation = Math.min(f.relation, -20);
  if (st === 'alliance') f.relation = Math.max(f.relation, 50);
  if (st === 'vassal') f.relation = Math.max(f.relation, 30);
}

function changeStatus(
  s: GameState, ch: CharState, status: CharState['status'], faction: string | null,
  badge: (t: string, tone: Badge['tone']) => void,
) {
  const wasAlly = ch.status === 'ally';
  if (status === 'ally') { joinAlly(s, ch, Math.max(35, ch.affection, wasAlly ? 0 : 45)); badge(`${ch.name} が仲間に！`, 'good'); return; }
  if (status === 'captive') {
    if (wasAlly) return;
    ch.status = 'captive'; ch.lord = false; s.stats.captured++; badge(`${ch.name} を捕獲！`, 'good'); return;
  }
  if (status === 'enemy') {
    const f = faction && faction !== PLAYER && s.factions[faction]!.alive ? faction
      : Object.values(s.factions).find((x) => x.id !== PLAYER && x.alive)?.id;
    if (!f) return;
    ch.status = 'enemy'; ch.faction = f; ch.baseId = basesOf(s, f)[0]?.id ?? null;
    badge(`${ch.name} が${factionName(f)}へ`, 'bad'); return;
  }
  ch.status = status; ch.baseId = null; ch.lord = false;
  badge(status === 'dead' ? `${ch.name} 死亡` : `${ch.name} が去った`, wasAlly ? 'bad' : status === 'dead' ? 'dark' : 'info');
}

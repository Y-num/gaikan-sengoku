/**
 * 陣形バトルのルールエンジン。描画は一切知らず、起きたことを BattleEvent の列で返す。
 * 渡された BattleState を直接書き換えるので、呼び出し側で複製してから渡すこと。
 */
import { BASE } from '../data/bases';
import { CLASSES } from '../data/classes';
import { SKILLS, type SkillDef } from '../data/skills';
import { CHAR_DEF } from '../data/characters';
import type { BattleEffect, BattleEvent, BattleModifier, BattleState, BattleUnit, ClassId, FxKind, GameState, Side, StatusKey } from './types';
import { chance, clamp, pick, rnd } from './rng';
import { PLAYER, enemiesAt, hasTag, normalizeFormation } from './state';

export const RESERVE_UNIT = 60;

const other = (s: Side): Side => (s === 'ally' ? 'enemy' : 'ally');
export const alive = (b: BattleState, side?: Side) => b.units.filter((u) => !u.out && (!side || u.side === side));
export const unitById = (b: BattleState, uid: string) => b.units.find((u) => u.uid === uid);
export const isFront = (u: BattleUnit) => u.slot < 3;

let uidSeq = 0;
const uid = () => `u${++uidSeq}_${Math.floor(rnd() * 1e6)}`;

function charUnit(s: GameState, id: string, side: Side, slot: number): BattleUnit {
  const c = s.chars[id]!;
  const hurt = hasTag(c, '負傷');
  return {
    uid: uid(), charId: id, name: c.name, cls: c.cls, side, slot,
    troops: Math.max(1, hurt ? Math.round(c.troops * 0.8) : c.troops), maxTroops: c.maxTroops,
    stats: { ...c.stats }, skills: [...c.skills], cds: {}, status: {}, marked: false, lord: c.lord, sprite: c.sprite, out: null, turned: false, reserve: false,
  };
}
function mobUnit(cls: ClassId, faction: string, side: Side, slot: number, troops: number, power: number): BattleUnit {
  const d = CLASSES[cls];
  return {
    uid: uid(), charId: null, name: d.mob[faction] ?? d.name, cls, side, slot, troops, maxTroops: troops,
    stats: { might: power, wit: power, charm: 3, stealth: 3 }, skills: [...d.skills], cds: {}, status: {}, marked: false, lord: false,
    sprite: `mob:${faction}:${cls}`, out: null, turned: false, reserve: false,
  };
}

const freeSlot = (units: BattleUnit[], side: Side, row: 'front' | 'back'): number | null => {
  const used = new Set(units.filter((u) => u.side === side && !u.out).map((u) => u.slot));
  const order = row === 'front' ? [1, 0, 2, 4, 3, 5] : [4, 3, 5, 1, 0, 2];
  return order.find((i) => !used.has(i)) ?? null;
};

const FACTION_TROOPS: Record<string, { front: ClassId[]; back: ClassId[] }> = {
  wolf: { front: ['guard', 'sword', 'lancer'], back: ['archer', 'priest', 'mage'] },
  coffin: { front: ['guard', 'sword', 'guard'], back: ['mage', 'gunner', 'archer'] },
  crimson: { front: ['lancer', 'sword', 'guard'], back: ['mage', 'priest', 'archer'] },
  banquet: { front: ['sword', 'guard', 'beast'], back: ['rogue', 'archer', 'gunner'] },
  fang: { front: ['beast', 'lancer', 'beast'], back: ['archer', 'priest', 'rogue'] },
};

/** 戦闘開始時に消費される予備兵部隊の数（空き枠と予備兵の数で決まる） */
export function reserveSquads(s: GameState): number {
  const filled = s.formation.filter((id) => id && s.chars[id]?.status === 'ally' && s.chars[id]!.troops > 0).length;
  return clamp(Math.min(6 - filled, Math.floor(s.troops / RESERVE_UNIT)), 0, 3);
}

/** s は draft。予備兵の消費と、適用するモディファイアの取り出しもここで行う */
export function createBattle(s: GameState, baseId: string, kind: 'attack' | 'defense', attacker?: string): BattleState {
  const base = s.bases[baseId]!;
  const faction = kind === 'attack' ? base.owner : attacker!;
  const units: BattleUnit[] = [];

  normalizeFormation(s);
  s.formation.forEach((id, slot) => {
    if (id && s.chars[id]!.troops > 0) units.push(charUnit(s, id, 'ally', slot));
  });
  // 寝返り・援軍が見込める戦では、その分の枠を空けておく
  const incoming = s.battleMods.filter((m) => m.side === 'ally' && m.type === 'reinforce' && (m.baseId === null || m.baseId === baseId)).length;
  const squads = Math.max(0, reserveSquads(s) - incoming);
  for (let i = 0; i < squads; i++) {
    const frontCount = units.filter((u) => u.side === 'ally' && u.slot < 3).length;
    const row = frontCount < 2 ? 'front' : 'back';
    const slot = freeSlot(units, 'ally', row);
    if (slot === null) break;
    const cls: ClassId = slot < 3 ? pick(['guard', 'sword', 'lancer']) : 'archer';
    s.troops -= RESERVE_UNIT;
    const m = mobUnit(cls, PLAYER, 'ally', slot, RESERVE_UNIT, 3);
    m.reserve = true;
    units.push(m);
  }

  // 敵の将：防衛側はその拠点の将、攻撃側は勢力内から最大2名（拠点防衛側と違い総大将は滅多に出ない）
  const generals = (kind === 'attack'
    ? enemiesAt(s, baseId)
    : Object.values(s.chars).filter((c) => c.status === 'enemy' && c.faction === faction && (!c.lord || chance(0.2))).sort(() => rnd() - 0.5).slice(0, s.coalition > 0 ? 3 : 2)
  ).filter((c) => c.troops > 0).slice(0, 4);
  for (const g of generals) {
    const slot = freeSlot(units, 'enemy', CLASSES[g.cls].row);
    if (slot !== null) units.push(charUnit(s, g.id, 'enemy', slot));
  }
  const pool = kind === 'attack' ? base.garrison : 130 + s.turn * 14 + (s.coalition > 0 ? 110 : 0);
  const want = clamp(Math.ceil(pool / 75), kind === 'attack' && base.garrison < 15 ? 0 : 1, 6 - generals.length);
  const per = want > 0 ? clamp(Math.round(pool / want), 25, 150) : 0;
  const power = clamp(3 + Math.floor(s.turn / 3), 3, 11);
  const comp = FACTION_TROOPS[faction] ?? FACTION_TROOPS.coffin!;
  for (let i = 0; i < want; i++) {
    const front = units.filter((u) => u.side === 'enemy' && u.slot < 3).length;
    const back = units.filter((u) => u.side === 'enemy' && u.slot >= 3).length;
    const row = front <= back ? 'front' : 'back';
    const slot = freeSlot(units, 'enemy', row);
    if (slot === null) break;
    units.push(mobUnit(comp[slot < 3 ? 'front' : 'back'][i % 3]!, faction, 'enemy', slot, per, power));
  }
  if (!units.some((u) => u.side === 'enemy')) units.push(mobUnit('guard', faction, 'enemy', 1, 25, 2));

  const applies = (m: BattleModifier) => m.baseId === null || m.baseId === baseId || (kind === 'defense' && s.bases[m.baseId]?.owner === faction);
  const mods = s.battleMods.filter((m) => applies(m) && (m.type !== 'defect' || units.some((u) => u.charId === m.charId)));
  s.battleMods = s.battleMods.filter((m) => !mods.includes(m));

  const b: BattleState = {
    id: `b${s.turn}_${Math.floor(rnd() * 1e6)}`, baseId, kind, faction, units, round: 1, order: [], turnIdx: 0, tricks: 0,
    // 要塞値は守備側の被ダメージ軽減(%)
    fortress: kind === 'attack' ? Math.round(base.defense * 0.45) : Math.round(base.defense * 0.45) + (hasTag(base, '要塞化') ? 12 : 0),
    mods, introDone: false, skipSide: null, result: null, log: [],
  };
  return b;
}

/* ───── 開幕演出：工作の成果を適用 ───── */
export function applyIntro(b: BattleState): BattleEvent[] {
  const ev: BattleEvent[] = [];
  const foes = () => alive(b, 'enemy');
  const target = (m: BattleModifier) => alive(b, m.side);
  ev.push({ t: 'banner', text: b.kind === 'attack' ? `${BASE[b.baseId]!.name} 攻略戦` : `${BASE[b.baseId]!.name} 防衛戦`, tone: 'info' });
  for (const u of foes()) {
    const line = u.charId && Object.hasOwn(CHAR_DEF, u.charId) ? CHAR_DEF[u.charId]!.lines.battle : null;
    if (line) { ev.push({ t: 'log', text: `${u.name}「${line}」` }); break; }
  }
  // 寝返りは最初に処理し、味方になった将が毒などを受けないようにする
  const ordered = [...b.mods].sort((x, y) => (x.type === 'defect' ? 0 : 1) - (y.type === 'defect' ? 0 : 1));
  for (const m of ordered) {
    const good = (m.side === 'ally') === ['first_strike', 'reinforce', 'buff_atk', 'buff_def'].includes(m.type) && m.type !== 'ambushed' && m.type !== 'alert';
    ev.push({ t: 'banner', text: m.label, tone: good ? 'good' : 'bad' });
    switch (m.type) {
      case 'poison': case 'burn': case 'weaken':
        ev.push({ t: 'scene', fx: m.type === 'poison' ? 'poison' : m.type === 'burn' ? 'fire' : 'chaos' });
        for (const u of target(m)) {
          const dmg = Math.min(u.troops - 1, Math.round(u.troops * m.value / 100));
          if (dmg > 0) { u.troops -= dmg; ev.push({ t: 'hit', uid: u.uid, dmg, troops: u.troops, fx: m.type === 'poison' ? 'poison' : m.type === 'burn' ? 'fire' : 'smoke' }); }
          if (m.type !== 'weaken') setStatus(b, u, m.type, 3, ev);
        }
        break;
      case 'defect': {
        const u = b.units.find((x) => x.charId === m.charId && x.side === 'enemy');
        if (u) turnCoat(b, u, ev);
        break;
      }
      case 'first_strike': b.skipSide = 'enemy'; ev.push({ t: 'scene', fx: 'ambush' }); if (m.value >= 2) for (const u of foes()) setStatus(b, u, 'defDown', 2, ev); break;
      case 'ambushed': if (b.skipSide !== 'enemy') b.skipSide = 'ally'; else b.skipSide = null; ev.push({ t: 'scene', fx: 'ambush' }); break;
      case 'disable_class': {
        const hit = target(m).filter((u) => u.cls === m.cls && !u.lord);
        // 該当兵種がいなければ後衛の一部隊に影響
        const list = hit.length ? hit : target(m).filter((u) => !u.charId && !isFront(u)).slice(0, 1);
        for (const u of list) {
          if (alive(b, u.side).length <= 1) break;
          if (u.charId) setStatus(b, u, 'stun', 2, ev);
          else { u.out = 'fled'; ev.push({ t: 'down', uid: u.uid, how: 'fled' }); }
        }
        break;
      }
      case 'confuse': ev.push({ t: 'scene', fx: 'chaos' }); for (const u of target(m)) if (chance(0.75)) setStatus(b, u, 'confuse', m.value, ev); break;
      case 'gate_open': b.fortress = b.kind === 'attack' ? 0 : b.fortress; ev.push({ t: 'scene', fx: 'gate' }); break;
      case 'reinforce': {
        const slot = freeSlot(b.units, m.side, 'front');
        if (slot === null) { for (const u of target(m)) setStatus(b, u, 'atkUp', 3, ev); break; }
        const u = mobUnit(pick(['sword', 'lancer', 'beast']), m.side === 'ally' ? PLAYER : b.faction, m.side, slot, m.value, 4);
        u.name = m.side === 'ally' ? '援軍' : '敵増援';
        b.units.push(u);
        ev.push({ t: 'spawn', unit: structuredClone(u) });
        break;
      }
      case 'buff_atk': for (const u of target(m)) setStatus(b, u, 'atkUp', 2 + Math.round(m.value / 15), ev); break;
      case 'buff_def': for (const u of target(m)) setStatus(b, u, 'defUp', 2 + Math.round(m.value / 15), ev); break;
      case 'alert': for (const u of foes()) setStatus(b, u, 'defUp', 3, ev); break;
      case 'stun_lord': {
        const u = foes().find((x) => x.lord) ?? foes().find((x) => x.charId);
        if (u) setStatus(b, u, 'stun', m.value, ev);
        break;
      }
    }
  }
  b.introDone = true;
  startRound(b, ev);
  checkResult(b);
  return ev;
}

function setStatus(b: BattleState, u: BattleUnit, key: StatusKey, turns: number, ev: BattleEvent[]) {
  if (u.out) return;
  // 総大将は行動阻害を最長1ターンしか受けない
  const cap = u.lord && (key === 'stun' || key === 'confuse') ? 1 : 6;
  u.status[key] = Math.min(cap, Math.max(u.status[key] ?? 0, turns));
  if (b.introDone || key !== 'poison') ev.push({ t: 'status', uid: u.uid, status: key, on: true });
}

function turnCoat(b: BattleState, u: BattleUnit, ev: BattleEvent[]) {
  if (u.side !== 'enemy' || u.lord) return;
  let slot = freeSlot(b.units, 'ally', CLASSES[u.cls].row);
  if (slot === null) {
    // 満員なら予備隊が場所を譲る（残兵は戦後に戻る）
    const spare = weakest(alive(b, 'ally').filter((x) => x.reserve));
    if (spare) { spare.out = 'fled'; slot = spare.slot; ev.push({ t: 'down', uid: spare.uid, how: 'fled' }); }
  }
  if (slot === null) {
    // 全員が武将で満員：戦場を離れ、戦後に合流する
    u.side = 'ally'; u.turned = true; u.out = 'fled';
    ev.push({ t: 'down', uid: u.uid, how: 'surrender' });
    return;
  }
  u.side = 'ally'; u.slot = slot; u.turned = true; u.status = {};
  ev.push({ t: 'turncoat', uid: u.uid, slot });
}

/* ───── ターン進行 ───── */
function startRound(b: BattleState, ev: BattleEvent[]) {
  b.turnIdx = 0;
  const speed = (u: BattleUnit) => CLASSES[u.cls].spd + u.stats.stealth * 0.4 + rnd() * 4;
  b.order = alive(b).filter((u) => !(b.round === 1 && b.skipSide === u.side)).map((u) => [u.uid, speed(u)] as const).sort((x, y) => y[1] - x[1]).map((x) => x[0]);
  if (b.round > 1) ev.push({ t: 'log', text: `── ${b.round}ターン目 ──` });
}

export function currentUnit(b: BattleState): BattleUnit | null {
  if (b.result || !b.introDone) return null;
  const u = unitById(b, b.order[b.turnIdx] ?? '');
  return u && !u.out ? u : null;
}

/** 行動後の処理。次に行動できるユニットまで手番を進める */
function endTurn(b: BattleState, u: BattleUnit, ev: BattleEvent[]) {
  if (!u.out) {
    for (const key of ['poison', 'burn'] as const) {
      if (!u.status[key] || u.out) continue;
      const dmg = Math.max(1, Math.round(u.maxTroops * (key === 'poison' ? 0.06 : 0.05)));
      damage(b, u, dmg, key === 'poison' ? 'poison' : 'fire', ev);
    }
    for (const k of Object.keys(u.status) as StatusKey[]) {
      const n = (u.status[k] ?? 0) - 1;
      if (n <= 0) { delete u.status[k]; ev.push({ t: 'status', uid: u.uid, status: k, on: false }); } else u.status[k] = n;
    }
    for (const k of Object.keys(u.cds)) if (u.cds[k]! > 0) u.cds[k]! -= 1;
  }
  if (checkResult(b)) return;
  do {
    b.turnIdx += 1;
    if (b.turnIdx >= b.order.length) {
      b.round += 1;
      if (b.round > 20) { b.result = b.kind === 'attack' ? 'retreat' : 'win'; ev.push({ t: 'log', text: '日が暮れ、両軍は兵を引いた。' }); return; }
      startRound(b, ev);
    }
  } while (!currentUnit(b));
}

function checkResult(b: BattleState): boolean {
  if (b.result) return true;
  if (!alive(b, 'enemy').length) b.result = 'win';
  else if (!alive(b, 'ally').length) b.result = 'lose';
  return !!b.result;
}

/* ───── ダメージ ───── */
const mult = (u: BattleUnit, up: StatusKey, down: StatusKey) => (u.status[up] ? 1.3 : 1) * (u.status[down] ? 0.72 : 1);

export function calcDamage(b: BattleState, a: BattleUnit, d: BattleUnit, power: number, magic: boolean, crit: boolean): number {
  const ca = CLASSES[a.cls]; const cd = CLASSES[d.cls];
  const atk = (magic ? ca.mag + a.stats.wit : ca.atk + a.stats.might) * mult(a, 'atkUp', 'atkDown');
  const def = (magic ? cd.mag * 0.5 + d.stats.wit * 0.5 + 4 : cd.def + d.stats.might * 0.3) * mult(d, 'defUp', 'defDown');
  const mass = clamp(Math.sqrt(a.troops / 100), 0.45, 1.8);
  // 近接職が後衛にいると力を発揮できない
  const posture = !magic && ca.style === 'melee' && !ca.flank && !isFront(a) ? 0.6 : 1;
  const defender = b.kind === 'attack' ? 'enemy' : 'ally';
  const wall = d.side === defender ? 1 - b.fortress / 100 : 1;
  const guard = d.status.guard ? 0.5 : 1;
  const taunt = d.status.taunt ? 0.75 : 1;
  const row = !isFront(d) && !magic ? 0.92 : 1;
  const raw = atk * 2.6 * power * mass * posture * wall * guard * taunt * row * (100 / (100 + def * 6)) * (0.9 + rnd() * 0.2) * (crit ? 1.6 : 1);
  return Math.max(1, Math.round(raw));
}

function damage(b: BattleState, u: BattleUnit, dmg: number, fx: FxKind, ev: BattleEvent[], crit = false) {
  if (u.out) return 0;
  const real = Math.min(u.troops, dmg);
  u.troops -= real;
  ev.push({ t: 'hit', uid: u.uid, dmg: real, troops: u.troops, fx, ...(crit ? { crit } : {}) });
  if (u.troops <= 0) { u.out = 'retreat'; ev.push({ t: 'down', uid: u.uid, how: 'retreat' }); checkResult(b); }
  return real;
}

/* ───── 対象選択 ───── */
export function legalTargets(b: BattleState, a: BattleUnit, skill?: SkillDef | null): BattleUnit[] {
  const foes = alive(b, other(a.side));
  if (skill && (skill.target === 'ally' || skill.target === 'allyAll')) return alive(b, a.side);
  if (skill?.target === 'self') return [a];
  if (skill?.target === 'enemyAll') return foes;
  const front = foes.filter(isFront);
  if (skill?.target === 'enemyFront') return front.length ? front : foes;
  if (skill?.target === 'enemyBack') { const back = foes.filter((u) => !isFront(u)); return back.length ? back : foes; }
  const c = CLASSES[a.cls];
  const reach = skill?.pierceRow || c.style !== 'melee' || c.flank || (skill && skill.style !== 'melee');
  // 前衛が残っている限り、近接攻撃は後衛に届かない
  const pool = reach || !front.length ? foes : front;
  const taunting = pool.filter((u) => u.status.taunt);
  return taunting.length && !skill?.pierceRow ? taunting : pool;
}
export const needsTarget = (skill?: SkillDef | null) => !skill || skill.target === 'enemy' || skill.target === 'ally';

export type BattleAction = { type: 'attack'; target: string } | { type: 'skill'; skill: string; target?: string } | { type: 'guard' };

/** 現在の手番ユニットに行動させ、手番を進める */
export function act(b: BattleState, action: BattleAction): BattleEvent[] {
  const ev: BattleEvent[] = [];
  const u = currentUnit(b);
  if (!u) return ev;

  if (u.status.stun) {
    ev.push({ t: 'log', text: `${u.name}は動けない！` });
    endTurn(b, u, ev);
    return ev;
  }
  if (u.status.confuse && chance(0.7)) {
    const mates = alive(b, u.side).filter((x) => x !== u);
    const victim = mates.length ? pick(mates) : u;
    ev.push({ t: 'log', text: `${u.name}は混乱し、${victim === u ? '自陣' : victim.name}を襲った！` });
    ev.push({ t: 'act', uid: u.uid, name: '同士討ち', style: 'self', targets: [victim.uid] });
    damage(b, victim, Math.round(calcDamage(b, u, victim, 0.8, false, false)), CLASSES[u.cls].fx, ev);
    endTurn(b, u, ev);
    return ev;
  }

  if (action.type === 'guard') {
    setStatus(b, u, 'guard', 2, ev);
    const heal = Math.round(u.maxTroops * 0.04);
    u.troops = Math.min(u.maxTroops, u.troops + heal);
    ev.push({ t: 'heal', uid: u.uid, amount: heal, troops: u.troops });
    endTurn(b, u, ev);
    return ev;
  }

  const skill = action.type === 'skill' ? SKILLS[action.skill] : null;
  if (action.type === 'skill' && (!skill || !u.skills.includes(action.skill) || (u.cds[action.skill] ?? 0) > 0)) return act(b, autoAttack(b, u));
  const legal = legalTargets(b, u, skill);
  if (!legal.length) { endTurn(b, u, ev); return ev; }
  const single = needsTarget(skill);
  const chosen = action.target ? legal.find((x) => x.uid === action.target) : undefined;
  const targets = single ? [chosen ?? legal[0]!] : legal;
  const c = CLASSES[u.cls];
  ev.push({ t: 'act', uid: u.uid, name: skill?.name ?? '攻撃', style: skill?.style ?? c.style, targets: targets.map((x) => x.uid) });

  if (!skill || skill.kind === 'damage') {
    let dealt = 0;
    const magic = skill ? !!skill.magic : c.style === 'magic';
    for (const d of targets) {
      const crit = chance(0.06 + u.stats.stealth * 0.008);
      dealt += damage(b, d, calcDamage(b, u, d, skill?.power ?? 1, magic, crit), skill?.fx ?? c.fx, ev, crit);
      if (skill?.status && !d.out && chance(skill.status.chance ?? 1)) setStatus(b, d, skill.status.key, skill.status.turns + 1, ev);
    }
    if (skill?.drain && dealt > 0 && !u.out) heal(u, Math.round(dealt * skill.drain), ev);
    if (skill?.id === 'rampage') setStatus(b, u, 'defDown', 2, ev);
  } else if (skill.kind === 'heal') {
    for (const d of targets) heal(d, Math.round((c.mag + u.stats.wit) * 2.1 * (skill.power ?? 1)), ev);
  } else {
    for (const d of targets) if (skill.status && chance(skill.status.chance ?? 1)) setStatus(b, d, skill.status.key, skill.status.turns + 1, ev);
  }
  if (skill) u.cds[skill.id] = skill.cd + 1;
  endTurn(b, u, ev);
  return ev;
}

function heal(u: BattleUnit, amount: number, ev: BattleEvent[]) {
  const before = u.troops;
  u.troops = Math.min(u.maxTroops, u.troops + amount);
  if (u.troops > before) ev.push({ t: 'heal', uid: u.uid, amount: u.troops - before, troops: u.troops });
}

const weakest = (list: BattleUnit[]) => [...list].sort((a, b) => a.troops - b.troops)[0];
function autoAttack(b: BattleState, u: BattleUnit): BattleAction {
  const pool = legalTargets(b, u);
  return { type: 'attack', target: (chance(0.7) ? weakest(pool) : pick(pool))?.uid ?? '' };
}

/** 敵AI・オート共用の行動選択 */
export function chooseAction(b: BattleState): BattleAction {
  const u = currentUnit(b)!;
  const mates = alive(b, u.side);
  for (const id of u.skills) {
    const sk = SKILLS[id];
    if (!sk || (u.cds[id] ?? 0) > 0) continue;
    const pool = legalTargets(b, u, sk);
    if (!pool.length) continue;
    if (sk.kind === 'heal') {
      const hurt = pool.filter((x) => x.troops / x.maxTroops < 0.65);
      if (!hurt.length) continue;
      return { type: 'skill', skill: id, target: [...hurt].sort((a, c) => a.troops / a.maxTroops - c.troops / c.maxTroops)[0]!.uid };
    }
    if (sk.kind === 'support' && (sk.status && mates.every((m) => m.status[sk.status!.key]) || chance(0.4))) continue;
    if (chance(0.22)) continue;
    return { type: 'skill', skill: id, target: weakest(pool)?.uid };
  }
  if (u.troops / u.maxTroops < 0.2 && chance(0.2)) return { type: 'guard' };
  return autoAttack(b, u);
}

/* ───── 奇策（TRPG割り込み） ───── */
const EFFECT_KINDS = ['damage', 'heal', 'status', 'defect', 'flee', 'surrender', 'mark'];
const STATUS_KEYS: StatusKey[] = ['poison', 'burn', 'confuse', 'stun', 'taunt', 'guard', 'atkUp', 'defUp', 'atkDown', 'defDown'];

/** AI-GM が返す effects も受け付けるため、ここでも unknown を検証する */
export function applyTrick(b: BattleState, effects: unknown): BattleEvent[] {
  const ev: BattleEvent[] = [];
  const u = currentUnit(b);
  b.tricks += 1;
  const list = Array.isArray(effects) ? effects.slice(0, 5) : [];
  for (const raw of list) {
    if (typeof raw !== 'object' || raw === null || b.result) continue;
    const e = raw as Partial<BattleEffect>;
    if (!EFFECT_KINDS.includes(String(e.kind))) continue;
    const side: Side = e.side === 'ally' ? 'ally' : 'enemy';
    const pool = alive(b, side);
    const named = typeof e.target === 'string' ? pool.find((x) => x.uid === e.target || x.name === e.target) : undefined;
    const front = pool.filter(isFront); const back = pool.filter((x) => !isFront(x));
    const targets = e.scope === 'all' ? pool : e.scope === 'front' ? (front.length ? front : pool) : e.scope === 'back' ? (back.length ? back : pool) : [named ?? pool[0]].filter((x): x is BattleUnit => !!x);
    const n = Number(e.value);
    const v = Number.isFinite(n) ? n : 1;
    for (const t of targets) {
      if (t.out) continue;
      switch (e.kind) {
        case 'damage': damage(b, t, Math.round(t.maxTroops * clamp(v, 1, 60) / 100 * (t.lord ? 0.7 : 1)), 'smoke', ev); break;
        case 'heal': heal(t, Math.round(t.maxTroops * clamp(v, 1, 40) / 100), ev); break;
        case 'status': if (STATUS_KEYS.includes(e.status as StatusKey)) setStatus(b, t, e.status as StatusKey, clamp(Math.round(v), 1, 3) + (t.uid === u?.uid ? 1 : 0), ev); break;
        case 'mark': t.marked = true; ev.push({ t: 'log', text: `${t.name}に縄がかかった！` }); break;
        case 'defect': turnCoat(b, t, ev); break;
        case 'flee': if (!t.lord) { t.out = 'fled'; ev.push({ t: 'down', uid: t.uid, how: 'fled' }); } break;
        case 'surrender': {
          // 兵が減っているほど降りやすい。総大将は残り3割以下でのみ応じる
          const hp = t.troops / t.maxTroops;
          const p = clamp(v, 0, 100) / 100 * (1.35 - hp) * (t.charId ? 0.75 : 1.1);
          if (t.side === 'enemy' && (!t.lord || hp < 0.3) && (chance(p) || (v >= 100 && !t.lord))) { t.out = 'surrender'; t.marked = true; ev.push({ t: 'down', uid: t.uid, how: 'surrender' }); }
          break;
        }
      }
    }
  }
  checkResult(b);
  if (u && !b.result) endTurn(b, u, ev);
  return ev;
}

export function retreat(b: BattleState) { b.result = b.kind === 'attack' ? 'retreat' : 'lose'; }

/** 攻め込んだ場合の戦力の見積もり。作戦の効果・城の守り・武勇込み */
export function forces(s: GameState, baseId: string): { mine: number; theirs: number } {
  const mine = s.formation.reduce((a, id) => a + (id && s.chars[id] ? s.chars[id]!.troops * (1 + s.chars[id]!.stats.might / 20) : 0), 0) + reserveSquads(s) * RESERVE_UNIT;
  const base = s.bases[baseId]!;
  const mods = s.battleMods.filter((m) => m.baseId === baseId || m.baseId === null);
  const cut = mods.filter((m) => ['poison', 'burn', 'weaken'].includes(m.type) && m.side === 'enemy').reduce((a, m) => a * (1 - m.value / 100), 1);
  const theirs = (enemiesAt(s, baseId).reduce((a, c) => a + c.troops * (1 + c.stats.might / 20), 0) + base.garrison) * cut;
  const wall = mods.some((m) => m.type === 'gate_open') ? 1 : 1 + base.defense / 140;
  const swing = 1 + mods.filter((m) => ['defect', 'first_strike', 'confuse', 'reinforce'].includes(m.type)).length * 0.18;
  return { mine: Math.round(mine * swing), theirs: Math.round(Math.max(20, theirs * wall)) };
}
export const forceRatio = (s: GameState, baseId: string) => { const f = forces(s, baseId); return f.mine / f.theirs; };


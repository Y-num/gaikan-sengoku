/** 戦略フェーズのルール：内政・捕虜の処遇・ターン経過・敵勢力AI・戦後処理・結末 */
import { BASES, BASE } from '../data/bases';
import { WORLD } from '../data/world';
import { EVENTS } from '../data/events';
import { CHAR_DEF } from '../data/characters';
import type { Badge, BattleState, CharState, GameState, StatePatch } from './types';
import { chance, clamp, irand, pick, rnd } from './rng';
import {
  PLAYER, allies, baseName, basesOf, factionInfo, factionName, foodUpkeep, hasTag, joinAlly, pacifiedCount, pushLog, refreshFactions, removeTag, isPacified,
} from './state';
import { applyStatePatch, setStance, transferBase } from './patch';
import { addRep, dominantRep, refreshTitle } from './reputation';
import { addGrowth, growthBonus, tickGrowth } from './growth';

/* ───── 内政コマンド ───── */
export interface Command {
  id: string; label: string; icon: string; desc: string; ap: number;
  can: (s: GameState) => string | null;
  /** sel は地図で選んでいる拠点 */
  run: (s: GameState, sel?: string | null) => { text: string; patch: StatePatch };
}

export const COMMANDS: Command[] = [
  { id: 'tax', label: '税を集める', icon: '🪙', desc: 'お金が増える。少し嫌われる', ap: 1, can: () => null,
    run: (s) => { const g = 50 + basesOf(s, PLAYER).length * 22; return { text: '徴税人が村々を回る。扉の閉まる音が、いつもより大きい。', patch: { resources: { gold: g, karma: -3 }, reputation: { tyrant: 1 } } }; } },
  { id: 'food', label: '食料を買う', icon: '🌾', desc: '金50 で 食料80', ap: 1, can: (s) => (s.gold < 50 ? '金が足りない' : null),
    run: () => ({ text: '麦袋の列が倉に吸い込まれていく。これでしばらく、腹の音で目を覚まさずに済む。', patch: { resources: { gold: -50, food: 80 } } }) },
  { id: 'levy', label: '兵を雇う', icon: '📯', desc: '金60 で 控えの兵75', ap: 1, can: (s) => (s.gold < 60 ? '金が足りない' : null),
    run: () => ({ text: '募兵官の太鼓に、食い詰めた者たちが集まってくる。', patch: { resources: { gold: -60, troops: 75 } } }) },
  { id: 'fort', label: '守りを固める', icon: '🧱', desc: '金40 で 前線の守りUP', ap: 1, can: (s) => (s.gold < 40 ? '金が足りない' : null),
    run: (s) => { const b = frontline(s); return { text: `${baseName(b)}の崩れた壁に、新しい石が積まれた。`, patch: { resources: { gold: -40 }, bases: [{ id: b, defense: 12, garrison: 20 }] } }; } },
  { id: 'grow', label: '島を育てる', icon: '🌱', desc: '金40 で 育ち+16。毎朝の収入UP', ap: 1, can: (s) => (s.gold < 40 ? '金が足りない' : basesOf(s, PLAYER).every((b) => b.growth >= 100) ? 'どの島も花ざかり' : null),
    run: (s, sel) => { const b = gardenOf(s, sel); return { text: pick([`${baseName(b)}に水路が引かれ、乾いた土が黒く染まっていく。`, `${baseName(b)}に苗木が運ばれた。植えた者の名を、子供たちが札に書いている。`, `${baseName(b)}の石をどけ、灰をすき込み、種をまく。剣より鍬の重い一日。`]), patch: { resources: { gold: -40, karma: 1 }, bases: [{ id: b, growth: 16 }] } }; } },
];

/** 育てる島。選んでいる自分の島、なければいちばん育っていない島 */
export function gardenOf(s: GameState, sel?: string | null) {
  const b = sel ? s.bases[sel] : undefined;
  if (b?.owner === PLAYER && b.growth < 100) return b.id;
  return [...basesOf(s, PLAYER)].sort((a, c) => a.growth - c.growth)[0]?.id ?? 'fort';
}

/** 敵と隣接する、最も守りの薄い自拠点 */
function frontline(s: GameState) {
  const mine = basesOf(s, PLAYER);
  const edge = mine.filter((b) => BASE[b.id]!.links.some((l) => !isPacified(s, s.bases[l]!)));
  return [...(edge.length ? edge : mine)].sort((a, b) => a.defense + a.garrison / 5 - b.defense - b.garrison / 5)[0]?.id ?? 'fort';
}

/** 控えの兵を武将へ割り当てる（AP不要） */
export function refillTroops(s: GameState): number {
  let used = 0;
  const order = [...s.formation.filter((x): x is string => !!x), ...allies(s).map((c) => c.id)];
  for (const id of new Set(order)) {
    const c = s.chars[id]!;
    if (c.status !== 'ally') continue;
    const n = Math.min(c.maxTroops - c.troops, s.troops);
    if (n > 0) { c.troops += n; s.troops -= n; used += n; }
  }
  return used;
}

/* ───── 捕虜の処遇（判定不要のもの） ───── */
export type Treatment = 'ransom' | 'release' | 'execute';
export function treatCaptive(s: GameState, id: string, how: Treatment): { text: string; patch: StatePatch } | null {
  const c = s.chars[id];
  if (!c || c.status !== 'captive') return null;
  const home = s.factions[c.faction];
  const alive = !!home?.alive;
  const value = 60 + c.stats.might * 6 + c.stats.wit * 6 + c.level * 10;
  const loyal = allies(s).filter((a) => a.id !== 'noa');
  if (how === 'ransom') {
    return { text: alive ? `${c.name}の値段は、金貨${value}枚と決まった。${factionName(c.faction)}の使者が、苦々しい顔で袋を置いていく。` : `${c.name}を買い戻す国は、もうない。本人が隠し財産で自分を買い取った。`,
      patch: { resources: { gold: value }, chars: [{ id, status: alive ? 'enemy' : 'free', faction: c.faction }], factions: alive ? [{ id: c.faction, relation: 5 }] : [], reputation: { villain: 1 } } };
  }
  if (how === 'release') {
    return { text: `縄を解かれた${c.name}は、しばらく動かなかった。「……なぜだ」。答えの代わりに、剣が返された。この話は、すぐに冥州中へ広まるだろう。`,
      patch: { resources: { karma: 10 }, chars: [{ id, status: alive ? 'enemy' : 'free', faction: c.faction, affection: 35, loyalty: -25 }, ...loyal.slice(0, 5).map((a) => ({ id: a.id, loyalty: a.id === 'melchi' ? -1 : 2 }))], factions: alive ? [{ id: c.faction, relation: 16 }] : [], reputation: { hero: 7 } } };
  }
  return { text: `鐘が一度だけ鳴った。${c.name}の最期の表情を、処刑人は誰にも語らなかった。冥州の諸侯は、灰狼の名を小声で口にするようになる。`,
    patch: { resources: { karma: -16 }, chars: [{ id, status: 'dead' }, ...Object.values(s.chars).filter((x) => x.status === 'enemy').slice(0, 6).map((x) => ({ id: x.id, fear: 14 }))], factions: alive ? [{ id: c.faction, relation: -25 }] : [], reputation: { tyrant: 9, villain: 3 } } };
}

/* ───── 評判による世界の反応 ───── */
export function coalitionPressure(s: GameState): number {
  const own = basesOf(s, PLAYER).length;
  return own * 9 + s.rep.tyrant * 0.45 + s.rep.villain * 0.45 - s.rep.hero * 0.35 - Math.max(0, s.karma) * 0.15;
}

function worldReaction(s: GameState, notes: string[]) {
  const hostile = Object.values(s.factions).filter((f) => f.id !== PLAYER && f.alive && f.stance !== 'vassal' && f.stance !== 'alliance');
  if (s.coalition > 0) {
    s.coalition -= 1;
    if (hostile.filter((f) => f.stance === 'war').length < 2) s.coalition = 0;
    if (s.coalition === 0) { notes.push('灰狼討伐連合は、内輪揉めの末に瓦解した。'); s.flags.coalitionCd = 8; }
  } else if (!s.flags.coalitionCd && hostile.length >= 2 && basesOf(s, PLAYER).length >= 3 && coalitionPressure(s) >= 48) {
    s.coalition = 5;
    for (const f of hostile) setStance(s, f.id, 'war');
    s.pendingEvent = 'coalition';
  }
  if (s.flags.coalitionCd) s.flags.coalitionCd -= 1;

  // 恐怖による従属
  const fear = s.rep.tyrant + s.rep.villain * 0.5;
  for (const f of hostile) {
    if (fear < 45 || s.coalition > 0) break;
    const strength = basesOf(s, f.id).reduce((a, b) => a + b.garrison, 0);
    if (basesOf(s, f.id).length === 1 && strength < 190 && basesOf(s, PLAYER).length >= 4 && chance(0.4)) {
      setStance(s, f.id, 'vassal');
      notes.push(`《${factionName(f.id)}》が震える手で降伏文書を差し出した。「命だけは」——恐怖は、時に剣より速い。${factionName(f.id)}は従属した。`);
      break;
    }
  }
  // 英雄の名声による友好
  if (s.rep.hero >= 40) for (const f of hostile) f.relation = clamp(f.relation + 2, -100, 100);
  // 策士の影：敵将同士の疑心
  if (s.rep.schemer >= 45 && chance(0.35)) {
    const c = pick(Object.values(s.chars).filter((x) => x.status === 'enemy' && !x.lord));
    if (c) { c.loyalty = clamp(c.loyalty - 10, 0, 100); notes.push(`お前の名を恐れるあまり、${factionName(c.faction)}では「${c.name}が内通している」という噂が独り歩きしている。`); }
  }
  // 悪党には賞金が懸かる
  if (s.rep.villain >= 45 && chance(0.3)) {
    const loss = irand(20, 50);
    s.troops = Math.max(0, s.troops - loss);
    notes.push(`賞金稼ぎの一団が夜営を襲った。悪名の代償だ。（控えの兵-${loss}）`);
  }
}

/* ───── ターン経過 ───── */
export function endTurn(prev: GameState): GameState {
  const s = structuredClone(prev);
  const notes: string[] = [];
  const badges: Badge[] = [];
  s.turn += 1;
  s.maxAp = 5 + (basesOf(s, PLAYER).length >= 4 ? 1 : 0);
  s.ap = s.maxAp;
  for (const k of Object.keys(s.flags)) if (k.startsWith('rep:')) delete s.flags[k];

  // 収入
  let gold = 0; let food = 0; let levy = 0;
  for (const b of Object.values(s.bases)) {
    const d = BASE[b.id]!;
    const mine = b.owner === PLAYER;
    const vassal = s.factions[b.owner]?.stance === 'vassal';
    if (mine || vassal) {
      const share = mine ? 1 : 0.4;
      const riot = hasTag(b, '暴動'); const fire = hasTag(b, '炎上'); const pois = hasTag(b, '毒汚染');
      const rich = 1 + growthBonus(b.growth) / 100;
      gold += d.gold * rich * share * (riot ? 0 : fire ? 0.5 : 1) * (hasTag(b, '恐怖支配') ? 1.5 : 1) + (mine && hasTag(b, '闇市') ? 25 : 0) - (mine && hasTag(b, '借金') ? 25 : 0);
      food += d.food * rich * share * (riot || pois ? 0 : fire ? 0.5 : 1) + (mine && hasTag(b, '祝福') ? 20 : 0);
      if (mine) levy += 8 + (hasTag(b, '民心掌握') ? 15 : 0);
    }
    if (!mine) {
      const cap = d.garrison + 70 + s.turn * 9;
      if (b.garrison < cap) b.garrison = Math.min(cap, b.garrison + 11 + Math.floor(s.turn / 4));
    }
    for (const [tag, rate] of [['炎上', 0.1], ['毒汚染', 0.08], ['暴動', 0.1], ['疫病', 0.08], ['飢餓', 0.08]] as const) {
      if (hasTag(b, tag)) b.garrison = Math.round(b.garrison * (1 - rate));
    }
  }
  s.gold += Math.round(gold); s.food += Math.round(food); s.troops += levy;
  // 宗主国への貢納（臣従中のみ）
  if (s.suzerain) {
    const master = s.factions[s.suzerain];
    if (!master?.alive) {
      notes.push(`宗主《${factionName(s.suzerain, s)}》が滅び、臣従の鎖は解かれた。`);
      s.suzerain = null;
    } else if (master.stance === 'war') {
      s.suzerain = null;
    } else {
      const trib = Math.min(s.gold, Math.max(15, Math.round(gold * 0.3)));
      s.gold -= trib;
      badges.push({ text: `貢納-${trib}`, tone: 'dark' });
      notes.push(`宗主《${factionName(s.suzerain, s)}》へ貢納金${trib}を納めた。（「独立する」と宣言すればいつでも反旗を翻せる）`);
    }
  }
  const upkeep = foodUpkeep(s);
  s.food -= upkeep;
  badges.push({ text: `金+${Math.round(gold)}`, tone: 'good' }, { text: `食料${Math.round(food) - upkeep >= 0 ? '+' : ''}${Math.round(food) - upkeep}`, tone: food >= upkeep ? 'good' : 'bad' }, { text: `控えの兵+${levy}`, tone: 'good' });
  if (s.food < 0) {
    s.food = 0;
    s.troops = Math.round(s.troops * 0.75);
    for (const c of allies(s)) { c.troops = Math.max(1, Math.round(c.troops * 0.88)); if (c.id !== 'noa') c.loyalty = clamp(c.loyalty - 5, 0, 100); }
    notes.push('食料が尽きた。夜ごと、少しずつ焚き火の数が減っていく。脱走だ。');
  }

  // 将の回復・タグ経過
  for (const c of Object.values(s.chars)) {
    if (hasTag(c, '毒')) c.troops = Math.max(1, Math.round(c.troops * 0.9));
    if (c.status === 'enemy') c.troops = Math.min(c.maxTroops, c.troops + Math.round(c.maxTroops * 0.16));
    if (c.status === 'ally') c.troops = Math.min(c.maxTroops, c.troops + Math.round(c.maxTroops * 0.06));
    if (c.status === 'enemy' && s.turn % 3 === 0) c.maxTroops = Math.min(460, c.maxTroops + 12);
    tickTags(c);
  }
  tickGrowth(s, notes, badges);
  for (const b of Object.values(s.bases)) tickTags(b);
  if (s.titleLocked > 0) s.titleLocked -= 1;
  for (const f of Object.values(s.factions)) {
    if (f.stanceTtl > 0 && --f.stanceTtl === 0) { f.stance = 'neutral'; f.stanceTtl = -1; notes.push(`${factionName(f.id)}との停戦期限が切れた。`); }
    if (f.stance === 'alliance' && f.relation < 20) { f.stance = 'neutral'; notes.push(`${factionName(f.id)}は同盟を破棄した。`); }
  }

  loyaltyCheck(s, notes);
  factionWars(s, notes);
  worldReaction(s, notes);
  refreshTitle(s);
  for (const f of refreshFactions(s)) notes.push(`《${factionName(f)}》は歴史から姿を消した。`);

  pushLog(s, { kind: 'system', title: `第${s.turn}日`, text: notes.length ? notes.join('\n') : pick(['灰が静かに降っている。', '遠くで狼が鳴いた。悪くない兆しだ。', '冥州に、また新しい朝が来る。', '霧の向こうで、誰かの軍旗が動いた。']), badges });

  planAttack(s);
  if (!s.pendingAttack && !s.pendingEvent && chance(0.5)) rollEvent(s);
  if (!s.ending) checkEnding(s);
  return s;
}

function tickTags(x: { tags: { name: string; ttl: number }[] }) {
  x.tags = x.tags.map((t) => (t.ttl > 0 ? { ...t, ttl: t.ttl - 1 } : t)).filter((t) => t.ttl !== 0);
}

function loyaltyCheck(s: GameState, notes: string[]) {
  for (const c of allies(s)) {
    if (c.id === 'noa') continue;
    // 善悪の偏りは、性格に合わない配下の忠誠を少しずつ削る
    if (s.karma <= -40 && ['garm', 'brunna'].includes(c.id)) c.loyalty = clamp(c.loyalty - 2, 0, 100);
    if (c.fear > 0) c.fear = Math.max(0, c.fear - 3);
    if (hasTag(c, '忠義') || c.loyalty >= 25 || !chance((25 - c.loyalty) / 40)) continue;
    const f = Object.values(s.factions).filter((x) => x.id !== PLAYER && x.alive);
    if (!f.length) continue;
    const to = pick(f);
    c.status = 'enemy'; c.faction = to.id; c.baseId = basesOf(s, to.id)[0]?.id ?? null; c.loyalty = 55;
    s.formation = s.formation.map((id) => (id === c.id ? null : id));
    const stolen = Math.min(s.gold, irand(20, 60));
    s.gold -= stolen;
    notes.push(`朝の点呼に、${c.name}の姿がなかった。寝台には置き手紙が一枚。「世話になった」。${factionName(to.id)}に寝返り、金庫から金${stolen}も消えている。`);
  }
}

/** 敵勢力同士の小競り合い。世界がプレイヤー抜きでも動いている感を出す */
function factionWars(s: GameState, notes: string[]) {
  if (s.coalition > 0 || !chance(0.32)) return;
  const pairs: [string, string][] = [];
  for (const b of BASES) for (const l of b.links) {
    const a = s.bases[b.id]!.owner; const d = s.bases[l]!.owner;
    if (a !== d && a !== PLAYER && d !== PLAYER) pairs.push([b.id, l]);
  }
  if (!pairs.length) return;
  const [from, to] = pick(pairs);
  const a = s.bases[from]!; const d = s.bases[to]!;
  const la = irand(15, 40); const ld = irand(15, 45);
  a.garrison = Math.max(20, a.garrison - la); d.garrison = Math.max(20, d.garrison - ld);
  if (a.garrison > d.garrison * 2.6 && factionInfo(s, d.owner).capital !== to && rnd() < 0.5) {
    const loser = d.owner;
    const winner = a.owner;
    transferBase(s, to, winner);
    notes.push(`${factionName(winner, s)}が${baseName(to)}を攻め落とした。${factionName(loser, s)}の敗残兵が街道にあふれている。`);
  } else notes.push(`${factionName(a.owner, s)}と${factionName(d.owner, s)}が${baseName(to)}付近で衝突した。双方に損害。`);
}

function planAttack(s: GameState) {
  if (s.turn < 3) return;
  const cand: { baseId: string; faction: string; p: number }[] = [];
  for (const b of basesOf(s, PLAYER)) for (const l of BASE[b.id]!.links) {
    const o = s.bases[l]!.owner;
    const f = s.factions[o];
    if (o === PLAYER || o === s.suzerain || !f || f.stance !== 'war') continue;
    const near = s.bases[l]!;
    if (near.garrison < 70) continue;
    cand.push({ baseId: b.id, faction: o, p: factionInfo(s, o).aggression + 0.12 + (s.coalition > 0 ? 0.3 : 0) + (b.garrison < 50 ? 0.08 : 0) });
  }
  if (!cand.length) return;
  const c = pick(cand);
  if (s.flags.lastRaid && s.turn - s.flags.lastRaid < 2 && s.coalition === 0) return;
  if (chance(c.p)) { s.pendingAttack = { baseId: c.baseId, faction: c.faction }; s.flags.lastRaid = s.turn; }
}

function rollEvent(s: GameState) {
  const pool = EVENTS.filter((e) => e.weight > 0 && e.cond(s) && !(e.once && s.flags[`ev:${e.id}`]) && s.turn - (s.flags[`ev:${e.id}`] ?? -99) > 6);
  let r = rnd() * pool.reduce((a, e) => a + e.weight, 0);
  for (const e of pool) { r -= e.weight; if (r <= 0) { s.pendingEvent = e.id; s.flags[`ev:${e.id}`] = s.turn; return; } }
}

/* ───── 敵襲への非戦闘対応 ───── */
export function answerAttack(prev: GameState, how: 'tribute' | 'abandon'): GameState {
  let s = structuredClone(prev);
  const at = s.pendingAttack;
  if (!at) return s;
  s.pendingAttack = null;
  if (how === 'tribute') {
    const cost = Math.min(s.gold, 80 + s.turn * 4);
    const r = applyStatePatch(s, { resources: { gold: -cost, karma: 1 }, factions: [{ id: at.faction, relation: 12 }] });
    s = r.state;
    pushLog(s, { kind: 'event', title: '貢物', text: `金貨の袋を見て、${factionName(at.faction)}の将は軍を引いた。「賢明だな。……来月も頼む」`, badges: r.badges });
  } else {
    loseBase(s, at.baseId, at.faction);
    checkEnding(s);
  }
  return s;
}

function loseBase(s: GameState, baseId: string, to: string) {
  transferBase(s, baseId, to);
  s.bases[baseId]!.garrison = 120;
  addGrowth(s.bases[baseId]!, -12);
  s.food = Math.round(s.food * 0.8); s.gold = Math.round(s.gold * 0.85);
  pushLog(s, { kind: 'event', title: '落城', text: `${baseName(baseId)}に、${factionName(to)}の旗が翻る。灰狼衆は煙の中を退いた。`, badges: [{ text: `${baseName(baseId)} 陥落`, tone: 'bad' }] });
}

/* ───── 戦後処理 ───── */
export interface BattleReport { result: 'win' | 'lose' | 'retreat'; title: string; lines: string[]; captured: string[]; joined: string[] }

export function finishBattle(prev: GameState): { state: GameState; report: BattleReport } {
  const s = structuredClone(prev);
  const b = s.battle as BattleState;
  s.battle = null;
  s.stats.battles += 1;
  const lines: string[] = []; const captured: string[] = []; const joined: string[] = [];
  const result = b.result ?? 'retreat';
  const win = result === 'win';
  const enemyLeft = b.units.filter((u) => u.side === 'enemy' && !u.out).reduce((a, u) => a + (u.charId ? 0 : u.troops), 0);

  // 兵数を戻す
  let survivors = 0;
  for (const u of b.units) {
    if (u.reserve && u.side === 'ally') { survivors += u.troops; continue; }
    if (!u.charId) continue;
    const c = s.chars[u.charId];
    if (!c || c.status === 'dead') continue;
    c.troops = clamp(Math.round(u.out === 'retreat' ? c.maxTroops * 0.12 : u.troops), 1, c.maxTroops);
    if (c.status === 'ally' && u.out === 'retreat' && c.id !== 'noa') c.tags = [...c.tags.filter((t) => t.name !== '負傷'), { name: '負傷', ttl: 2 }];
  }
  s.troops += survivors;

  const base = s.bases[b.baseId]!;
  if (win) {
    s.stats.wins += 1;
    // 寝返った将はそのまま仲間に
    for (const u of b.units.filter((x) => x.turned && x.charId)) {
      const c = s.chars[u.charId!]!;
      joinAlly(s, c, 55); joined.push(c.id);
    }
    const oldOwner = b.faction;
    if (b.kind === 'attack') {
      const fallen = b.units.filter((u) => u.side === 'enemy' && u.charId);
      const lastStand = basesOf(s, oldOwner).filter((x) => x.id !== b.baseId).length === 0;
      settleGenerals(s, fallen, lastStand, captured, lines);
      transferBase(s, b.baseId, PLAYER);
      base.garrison = 50;
      addGrowth(base, -12);
      base.defense = Math.max(5, Math.round(base.defense * 0.7));
      removeTag(base, '飢餓');
      const g = irand(60, 110) + BASE[b.baseId]!.gold; const f = irand(20, 50);
      s.gold += g; s.food += f; s.troops += 25;
      lines.unshift(`${baseName(b.baseId)}を制圧した！`, `戦利品：金+${g} 食料+${f} 控えの兵+25`);
    } else {
      settleGenerals(s, b.units.filter((u) => u.side === 'enemy' && u.charId), false, captured, lines);
      const src = basesOf(s, oldOwner)[0];
      if (src) src.garrison = Math.max(15, src.garrison - 60);
      s.gold += 40;
      addGrowth(base, -5);
      lines.unshift(`${baseName(b.baseId)}を守り抜いた！`, '戦利品：金+40');
    }
    for (const id of new Set(b.units.filter((u) => u.side === 'ally' && u.charId).map((u) => u.charId!))) {
      const c = s.chars[id]!;
      if (c.status !== 'ally') continue;
      c.exp += 1;
      if (c.id !== 'noa') c.loyalty = clamp(c.loyalty + 3, 0, 100);
      if (c.exp >= c.level) {
        c.exp = 0; c.level += 1; c.maxTroops = Math.min(500, c.maxTroops + 14);
        if (c.level % 2 === 0) { const k = pick(['might', 'wit', 'charm', 'stealth'] as const); c.stats[k] = Math.min(12, c.stats[k] + 1); }
        lines.push(`${c.name}はLv${c.level}に成長した`);
      }
    }
    if (b.kind === 'defense') addRep(s, 'hero', 2);
  } else {
    if (b.kind === 'attack') {
      if (enemyLeft > 0) base.garrison = Math.max(20, Math.min(base.garrison, enemyLeft));
      lines.push(result === 'lose' ? '灰狼衆は潰走した。だが、命さえあれば策は練り直せる。' : '灰狼衆は整然と兵を引いた。');
    } else {
      loseBase(s, b.baseId, b.faction);
      lines.push(`${baseName(b.baseId)}を失った……`);
    }
    // 寝返り将は敗戦時、元の陣営に戻れず野に下る
    for (const u of b.units.filter((x) => x.turned && x.charId)) { const c = s.chars[u.charId!]!; joinAlly(s, c, 40); joined.push(c.id); }
    for (const c of allies(s)) if (c.id !== 'noa' && result === 'lose') c.loyalty = clamp(c.loyalty - 4, 0, 100);
  }
  if (b.kind === 'attack' && s.factions[b.faction] && s.factions[b.faction]!.stance !== 'war' && s.factions[b.faction]!.alive) setStance(s, b.faction, 'war');

  for (const f of refreshFactions(s)) lines.push(`《${factionName(f)}》滅亡`);
  for (const id of joined) lines.push(`${s.chars[id]!.name}が正式に灰狼衆へ加わった！`);
  refreshTitle(s);
  const title = win ? (b.kind === 'attack' ? '制圧' : '防衛成功') : result === 'lose' ? '敗北' : '撤退';
  pushLog(s, { kind: 'battle', title: `⚔ ${baseName(b.baseId)} ${title}`, text: lines.join('\n'), badges: captured.map((id) => ({ text: `${s.chars[id]!.name} 捕獲`, tone: 'good' as const })) });
  checkEnding(s);
  return { state: s, report: { result, title, lines, captured, joined } };
}

function settleGenerals(s: GameState, units: BattleState['units'], lastStand: boolean, captured: string[], lines: string[]) {
  for (const u of units) {
    const c = s.chars[u.charId!];
    if (!c || c.status !== 'enemy') continue;
    const p = u.marked || lastStand ? 1 : u.lord ? 0.25 : 0.42;
    if (u.out && chance(p)) { capture(s, c); captured.push(c.id); lines.push(`${c.name}を捕獲した！${CHAR_DEF[c.id] ? `「${CHAR_DEF[c.id]!.lines.capture}」` : ''}`); }
    else lines.push(`${c.name}は血路を開いて逃れた。`);
  }
}
function capture(s: GameState, c: CharState) {
  c.status = 'captive'; c.baseId = null; c.troops = Math.max(1, Math.round(c.maxTroops * 0.25)); c.fear = clamp(c.fear + 10, 0, 100);
  // 主君が捕らわれた勢力の動揺
  if (c.lord) for (const x of Object.values(s.chars)) if (x.status === 'enemy' && x.faction === c.faction) x.loyalty = clamp(x.loyalty - 25, 0, 100);
  c.lord = false;
  s.stats.captured += 1;
}

/* ───── 結末 ───── */
export interface Ending { id: string; title: string; text: string; win: boolean }
export const ENDINGS: Record<string, Ending> = {
  hero: { id: 'hero', win: true, title: '灰色の夜明け', text: '骸冠は砕かれ、欠片は海に沈められた。冥州の子供たちは今、狼ごっこをして遊ぶ。鬼の役は、誰もやりたがらない。英雄の役の、取り合いになるからだ。' },
  tyrant: { id: 'tyrant', win: true, title: '第二の魔王', text: '骸冠が、頭蓋に根を張る。跪く冥州を見下ろし、お前は思う。——静かだ。やがて東の果てで、誰かが「魔王を討つ」と旗を揚げる。物語は、また最初から。' },
  schemer: { id: 'schemer', win: true, title: '盤上の王', text: '王座には、よくできた身代わりを座らせた。お前は市場の片隅で、パンを齧りながら次の一手を考える。冥州の誰も、この国の本当の主の顔を知らない。' },
  villain: { id: 'villain', win: true, title: '夜の帝王', text: '法は残した。破る楽しみがなくなるからだ。金庫は満ち、敵は消え、枕の下には三本の短剣。眠りは浅いが、夢見は悪くない。' },
  neutral: { id: 'neutral', win: true, title: '灰狼の世', text: '善でも悪でもなく、ただ生き延び、ただ勝った。歴史家は評価に困り、民は税が下がったことだけを喜んだ。それで十分だと、お前は思う。' },
  alliance: { id: 'alliance', win: true, title: '冥州大同盟', text: '最後の戦は、起こらなかった。円卓に並んだかつての敵たちが、互いの悪口を言いながら同じ酒を飲んでいる。剣で獲れる国より、こちらの方がよほど骨が折れた。' },
  retired: { id: 'retired', win: false, title: '野に還る狼', text: '冠も、領地も、血塗られた玉座もくれてやった。朝霧の街道を、ただ一人の旅人が歩いていく。冥州の誰よりも軽い足取りで。' },
  fallen: { id: 'fallen', win: false, title: '牙の折れる音', text: '最後の砦が落ちた。灰狼の旗は泥に沈み、名は歴史書の脚注になる。——だが、焼け跡に一匹、灰色の狼が立っていたという者もいる。' },
  deadline: { id: 'deadline', win: false, title: '骸冠、還る', text: '三十日目の夜。鉄棺城の頂で、すべての欠片が独りでに集い、骸が目を開いた。魔王の帰還である。冥州を統べる者は、間に合わなかった。' },
};

export function checkEnding(s: GameState) {
  if (s.ending) return;
  if (!basesOf(s, PLAYER).length) { s.ending = 'fallen'; return; }
  if (pacifiedCount(s) >= BASES.length) {
    const allied = Object.values(s.bases).filter((b) => b.owner !== PLAYER).length;
    s.ending = allied >= 3 && s.karma >= 0 ? 'alliance' : dominantRep(s) ?? 'neutral';
    return;
  }
  if (!s.endless && s.turn > WORLD.deadline) s.ending = 'deadline';
}


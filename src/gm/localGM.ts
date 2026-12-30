/**
 * ローカル擬似GM。APIなしで自由入力を解釈し、判定・ナレーション・StatePatch を返す。
 * 流れ: interpret（意図・対象・実行者の抽出）→ 目標値計算 → 2d6 → effect（結果の具体化）
 */
import { BASES, BASE } from '../data/bases';
import { CHAR_DEF } from '../data/characters';
import { FACTIONS, PLAYER } from '../data/world';
import { FLAVOR, INTENT, INTENTS, OTHER_NARR, type IntentDef } from '../data/intents';
import type { BattleEffect, CharState, ClassId, DiceInfo, GameState, Outcome, StatKey, StatePatch, Suggestion } from '../core/types';
import { chance, clamp, hashStr, irand, pick } from '../core/rng';
import { allies, baseName, basesOf, charDef, enemiesAt, factionInfo, factionName, foodUpkeep, hasTag, isReachable, lordOf } from '../core/state';
import type { BattleJudgement, BattleResolution, BattleTrickContext, GameMaster, GMContext, Judgement, Resolution } from './types';

const OTHER: IntentDef = {
  id: 'other', label: 'ひらめき', icon: '✨', stat: 'wit', dc: 10, scope: 'enemy', risk: 'covert', words: /$^/, weight: 1, rep: { schemer: 2 }, narr: OTHER_NARR,
};
export const intentDef = (id: string): IntentDef => (Object.hasOwn(INTENT, id) ? INTENT[id]! : OTHER);

/* ───── 解釈 ───── */

/** 一文字で他の語に紛れやすい別名は本文検索から除く */
const AMBIGUOUS = new Set(['関', '渡し', 'ドン', '森', '港']);

export function scoreIntents(text: string): { id: string; score: number }[] {
  return INTENTS.map((i) => {
    const hits = text.match(new RegExp(i.words.source, 'g'))?.length ?? 0;
    return { id: i.id, score: hits ? i.weight + hits * 2 : 0 };
  }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score);
}

export function findBase(text: string): string | null {
  let best: { id: string; len: number } | null = null;
  for (const b of BASES) for (const a of [b.name, ...b.aliases]) {
    if (AMBIGUOUS.has(a) || !text.includes(a)) continue;
    if (!best || a.length > best.len) best = { id: b.id, len: a.length };
  }
  if (best) return best.id;
  if (/港(?!区)/.test(text)) return 'port';
  if (/森/.test(text)) return 'forest';
  return null;
}
export function findFaction(text: string, s?: GameState): string | null {
  if (s) {
    const dyn = Object.values(s.factions).find((f) => f.id !== PLAYER && f.alive && ((f.name && text.includes(f.name)) || (f.short && f.short.length >= 2 && text.includes(f.short))));
    if (dyn) return dyn.id;
  }
  return FACTIONS.find((f) => f.id !== PLAYER && f.aliases.some((a) => text.includes(a)))?.id ?? null;
}
function findChars(state: GameState, text: string): CharState[] {
  return Object.values(state.chars)
    .map((c) => {
      const names = [c.name, ...(charDef(c.id)?.aliases ?? [])];
      return { c, len: Math.max(0, ...names.filter((n) => text.includes(n)).map((n) => n.length)) };
    })
    .filter((x) => x.len > 0 && x.c.status !== 'dead')
    .sort((a, b) => b.len - a.len)
    .map((x) => x.c);
}

const STOP = new Set(['灰狼', '敵', '味方', '拠点', '作戦', '自分', '全員', '兵士', '敵将', '相手', '大量', '一気']);
/** 想定外の行動から、話の主役になりそうな名詞を拾う */
export function keyPhrase(text: string): string {
  const words = text.match(/[一-龠々]{2,6}|[ァ-ヶー]{2,12}|[A-Za-z]{3,14}/g) ?? [];
  const w = words.filter((x) => !STOP.has(x) && !findBase(x) && !findFaction(x)).sort((a, b) => b.length - a.length)[0];
  return w ?? ([...text].slice(0, 8).join('') || 'ひらめき');
}

function defaultEnemyBase(s: GameState): string {
  const cand = Object.values(s.bases).filter((b) => b.owner !== PLAYER);
  const near = cand.filter((b) => isReachable(s, b.id));
  const pool = near.length ? near : cand;
  const war = pool.filter((b) => s.factions[b.owner]!.stance === 'war');
  return (war[0] ?? pool[0])?.id ?? 'castle';
}

const STAT_WORDS: [RegExp, StatKey][] = [
  [/殴|力|叩|斬|突撃|壊|投げ|戦|怪力|暴れ|脅/, 'might'],
  [/隠|こっそり|忍|密か|静か|盗|影|夜/, 'stealth'],
  [/話|歌|踊|笑|心|愛|友|頼|演説|魅|感動/, 'charm'],
];

/** 文中から「〇〇国として独立」「勢力名を〇〇にする」等の新名称を抽出する */
function extractCustomName(text: string): string | null {
  const q = text.match(/[「『]([^」』]{1,12})[」』]/);
  if (q?.[1]) return q[1].trim();
  const m = text.match(/(?:国号|勢力名|軍名|名前)を([^\s、。をにへと]{2,12})(?:に|へ|と)/)
    ?? text.match(/([^\s、。からをにへ]{2,12})(?:として独立|を旗揚げ|を建国)/);
  const cand = m?.[1]?.trim();
  if (!cand || /^(自分|俺|私|自ら|単独|一人|完全|正式|今日|今すぐ)$/.test(cand)) return null;
  return cand;
}

export function interpret(ctx: GMContext): Judgement {
  const s = ctx.state;
  const text = ctx.text.trim();
  const scores = scoreIntents(text);
  const tagged = ctx.tag && Object.hasOwn(INTENT, ctx.tag) ? ctx.tag : null;

  if (!tagged && (/(教えて|どうすれば|どうしたら|弱点は|状況は|助言|ヒント|アドバイス|おすすめ|軍議)/.test(text) || (/[?？]$/.test(text) && !scores.length))) {
    return { intent: 'ask', noRoll: true, stat: 'wit', dc: 0, bonus: 0, notes: [], actorId: 'melchi', reason: '軍議', baseId: ctx.selectedBase ?? null, charId: null, factionId: null };
  }

  const mentioned = findChars(s, text);
  const targets = mentioned.filter((c) => c.status !== 'ally');
  const mine = mentioned.filter((c) => c.status === 'ally');
  const namedAlly = mine.find((c) => c.id !== 'noa') ?? null;

  // 当主の専権事項（国号変更・引退/解散/家督譲渡・配下の追放/処刑・自拠点の割譲）は判定や敵工作にすり替えず直接扱う
  if (!tagged) {
    if (/(国号|勢力名|軍名|党名)を.*(変|改|する|名乗)|[「『][^」』]{1,12}[」』]と(改名|改称|名乗)/.test(text)) {
      return { intent: 'rename', noRoll: true, stat: 'charm', dc: 0, bonus: 0, notes: [], actorId: 'noa', reason: '改称', baseId: basesOf(s, PLAYER)[0]?.id ?? 'fort', charId: null, factionId: null };
    }
    if (/家督を.*譲|当主を.*譲|後継に/.test(text) && namedAlly) {
      return { intent: 'retire', noRoll: true, stat: 'charm', dc: 0, bonus: 0, notes: [], actorId: 'noa', reason: `家督譲渡：${namedAlly.name}`, baseId: basesOf(s, PLAYER)[0]?.id ?? 'fort', charId: namedAlly.id, factionId: null };
    }
    if (/^(もう)?(引退|隠居|解散|夜逃げ|逃亡|亡命|自害|切腹)(する|します|だ|しよう|したい)|((灰狼衆|我が軍|勢力|国|軍)を(解散|畳む))/.test(text)) {
      return { intent: 'retire', noRoll: true, stat: 'wit', dc: 0, bonus: 0, notes: [], actorId: 'noa', reason: '野に下る', baseId: basesOf(s, PLAYER)[0]?.id ?? 'fort', charId: null, factionId: null };
    }
    if (namedAlly && !targets.length && /(追放|解雇|クビ|破門|暇を出|放逐|処刑|粛清|斬首|切腹させ|殺す|殺せ|始末)/.test(text)) {
      return { intent: 'purge_ally', noRoll: true, stat: 'might', dc: 0, bonus: 0, notes: [], actorId: 'noa', reason: `処断：${namedAlly.name}`, baseId: basesOf(s, PLAYER)[0]?.id ?? 'fort', charId: namedAlly.id, factionId: null };
    }
    const explicitBase = findBase(text);
    const cedeTargetBase = explicitBase && s.bases[explicitBase]?.owner === PLAYER ? explicitBase
      : /(砦|城|領地|拠点)を.*(明け渡|割譲|譲る|譲り|放棄|捨てる|捨てて|返還)/.test(text) ? (ctx.selectedBase && s.bases[ctx.selectedBase]?.owner === PLAYER ? ctx.selectedBase : basesOf(s, PLAYER)[0]?.id ?? null) : null;
    if (cedeTargetBase && /(明け渡|割譲|譲る|譲り|放棄|捨てる|捨てて|返還|売る|売却)/.test(text) && !/明け渡せ|放棄させ/.test(text)) {
      const toFaction = findFaction(text, s);
      return { intent: 'cede', noRoll: true, stat: 'wit', dc: 0, bonus: 0, notes: [], actorId: 'noa', reason: `割譲：${baseName(cedeTargetBase)}`, baseId: cedeTargetBase, charId: null, factionId: toFaction };
    }
  }

  let target: CharState | null = ctx.charId && Object.hasOwn(s.chars, ctx.charId) ? s.chars[ctx.charId]! : targets[0] ?? null;
  let id = tagged && (!scores.length || !scores.some((x) => x.id === tagged)) ? tagged : tagged ?? scores[0]?.id ?? 'other';

  // 「独立」「臣従/降伏」「寝返り」の主語（自分 vs 味方 vs 敵）を正確に判別する
  if (!tagged) {
    if (/独立|旗揚げ|分家|建国|立国|反旗/.test(text) || (s.suzerain && /謀反|反乱/.test(text))) id = 'independ';
    else if (!target && /(に|へ|の).*(降伏|降参|投降|臣従|服従|恭順|傘下|軍門に降|膝を屈|仕え|寝返)|^(俺たちが|我が軍は)?(降伏|降参|投降|臣従|恭順)(する|します|だ|しよう)$/.test(text) && !/させ|しろ|せよ|勧告/.test(text)) {
      id = 'submit';
    }
  }

  const def = intentDef(id);
  const secondary = scores.find((x) => x.id !== id)?.id ?? null;

  let factionId = findFaction(text, s);
  let baseId = findBase(text);
  const sel = ctx.selectedBase ?? null;

  if (id === 'independ') {
    const causEnemy = !!target || (!!baseId && s.bases[baseId]!.owner !== PLAYER && /(を|に).*(独立させ|独立を促|独立国に|分離|分立)|から独立させ/.test(text));
    const causAlly = !target && !!namedAlly && /(を|が|に).*(独立|分家|旗揚げ)/.test(text);
    if (causAlly) {
      target = namedAlly;
      baseId = baseId ?? (sel && s.bases[sel]!.owner === PLAYER && basesOf(s, PLAYER).length >= 2 ? sel : basesOf(s, PLAYER).slice(-1)[0]?.id ?? 'fort');
      return { intent: 'independ', secondary: null, stat: 'charm', dc: 8, bonus: 0, notes: ['分家独立'], actorId: 'noa', reason: `独立承認：${namedAlly.name}`, baseId, charId: namedAlly.id, factionId: null };
    }
    if (causEnemy) {
      if (!baseId && target?.baseId) baseId = target.baseId;
      if (!baseId) baseId = sel && s.bases[sel]!.owner !== PLAYER ? sel : defaultEnemyBase(s);
      if (!target) target = enemiesAt(s, baseId).find((c) => !c.lord) ?? null;
      factionId = factionId ?? s.bases[baseId]!.owner;
      const actor = mine.find((c) => c.id !== target?.id) ?? [...allies(s)].sort((a, b) => b.stats.charm - a.stats.charm)[0] ?? s.chars.noa!;
      const dc = clamp(11 + (target?.lord ? 3 : target ? Math.round((target.loyalty - 55) / 20) : 0), 7, 15);
      return { intent: 'independ', secondary: null, stat: /偽|計|離間|唆/.test(text) ? 'wit' : 'charm', dc, bonus: [...text].length >= 20 ? 1 : 0, notes: ['独立工作'], actorId: actor.id, reason: `独立工作：${target?.name ?? baseName(baseId)}`, baseId, charId: target?.id ?? null, factionId };
    }
    // プレイヤー自身の独立（従属からの反旗、または現勢力からの単身独立・新勢力旗揚げ）
    const targetBase = s.suzerain
      ? (basesOf(s, PLAYER)[0]?.id ?? 'fort')
      : (baseId && baseId !== (basesOf(s, PLAYER)[0]?.id ?? 'fort') ? baseId : sel && s.bases[sel]!.owner !== PLAYER && isReachable(s, sel) ? sel : defaultEnemyBase(s));
    return {
      intent: 'independ', secondary: null, stat: 'charm', dc: s.suzerain ? 9 : 10, bonus: [...text].length >= 20 ? 1 : 0,
      notes: [s.suzerain ? `${factionName(s.suzerain, s)}から独立` : '新勢力旗揚げ'],
      actorId: 'noa', reason: s.suzerain ? `独立：対${factionName(s.suzerain, s)}` : '独立旗揚げ',
      baseId: targetBase, charId: null, factionId: s.suzerain,
    };
  }

  if (id === 'submit') {
    const aliveFactions = Object.values(s.factions).filter((f) => f.id !== PLAYER && f.alive);
    const to = factionId && s.factions[factionId]?.alive ? factionId
      : (baseId && s.bases[baseId]!.owner !== PLAYER ? s.bases[baseId]!.owner : sel && s.bases[sel]!.owner !== PLAYER ? s.bases[sel]!.owner : aliveFactions[0]?.id ?? 'coffin');
    return {
      intent: 'submit', secondary: null, stat: 'charm', dc: 8, bonus: 0, notes: ['傘下入り'],
      actorId: 'noa', reason: `${factionName(to, s)}へ臣従`, baseId: basesOf(s, PLAYER)[0]?.id ?? 'fort', charId: null, factionId: to,
    };
  }

  if (id === 'declare_war') {
    const aliveFactions = Object.values(s.factions).filter((f) => f.id !== PLAYER && f.alive);
    const to = factionId && s.factions[factionId]?.alive ? factionId
      : (baseId && s.bases[baseId]!.owner !== PLAYER ? s.bases[baseId]!.owner : sel && s.bases[sel]!.owner !== PLAYER ? s.bases[sel]!.owner : s.suzerain ?? aliveFactions[0]?.id ?? 'coffin');
    return {
      intent: 'declare_war', secondary: null, stat: 'might', dc: 7, bonus: 1, notes: ['開戦布告'],
      actorId: 'noa', reason: `${factionName(to, s)}と開戦`, baseId: basesOf(s, to)[0]?.id ?? defaultEnemyBase(s), charId: null, factionId: to,
    };
  }

  const ownScope = def.scope === 'own';
  if (!baseId && target?.status === 'enemy') baseId = target.baseId;
  if (!baseId && factionId && !ownScope) baseId = basesOf(s, factionId).find((b) => isReachable(s, b.id))?.id ?? basesOf(s, factionId)[0]?.id ?? null;
  if (!baseId && sel) {
    const mineSel = s.bases[sel]!.owner === PLAYER;
    if (mineSel === ownScope || def.scope === 'any') baseId = sel;
  }
  if (!baseId) baseId = ownScope ? basesOf(s, PLAYER)[0]?.id ?? 'fort' : defaultEnemyBase(s);
  // 対人行動で相手が未指定なら、その拠点で一番脈のある将を選ぶ
  if (!target && (def.scope === 'person' || id === 'feast' || id === 'negotiate')) {
    const here = enemiesAt(s, baseId);
    const pool = here.length ? here : Object.values(s.chars).filter((c) => c.status === 'enemy');
    target = [...pool].sort((a, b) => receptivity(b, id) - receptivity(a, id))[0] ?? null;
    if (target?.baseId && !here.length) baseId = target.baseId;
  }
  if (!factionId) factionId = target?.status === 'enemy' ? target.faction : s.bases[baseId]!.owner !== PLAYER ? s.bases[baseId]!.owner : null;

  let stat = def.stat;
  if (id === 'other') stat = STAT_WORDS.find(([re]) => re.test(text))?.[1] ?? 'wit';
  if (id === 'raid' && /突撃|正面|強襲/.test(text)) stat = 'might';
  if (id === 'threaten' && /弱み|証拠|秘密/.test(text)) stat = 'wit';

  const actor = mine.find((c) => c.id !== target?.id) ?? [...allies(s)].sort((a, b) => b.stats[stat] - a.stats[stat])[0] ?? s.chars.noa!;

  const { dc, bonus, notes, usedItem } = difficulty(s, def, { text, target, baseId, actor, secondary, factionId });
  return {
    intent: id, secondary, stat, dc, bonus, notes, usedItem, actorId: actor.id,
    reason: `${def.label}${target ? `：${target.name}` : ownScope ? '' : `：${baseName(baseId)}`}`,
    baseId, charId: target?.id ?? null, factionId,
  };
}

function receptivity(c: CharState, intent: string) {
  const d = charDef(c.id);
  return (d?.weak.includes(intent) ? 60 : 0) - (d?.resist.includes(intent) ? 60 : 0) - (c.lord ? 50 : 0) + (100 - c.loyalty);
}

function difficulty(
  s: GameState, def: IntentDef,
  p: { text: string; target: CharState | null; baseId: string; actor: CharState; secondary: string | null; factionId: string | null },
) {
  let dc = def.dc;
  let bonus = 0;
  const notes: string[] = [];
  const adj = (n: number, why: string) => { dc += n; notes.push(`${why}${n > 0 ? '+' : ''}${n}`); };
  const plus = (n: number, why: string) => { bonus += n; notes.push(`${why}+${n}`); };
  const base = s.bases[p.baseId]!;
  const hostile = base.owner !== PLAYER;

  if (def.scope !== 'own' && hostile && p.target?.status !== 'captive') {
    if (hasTag(base, '厳戒')) adj(2, '厳戒');
    if (hasTag(base, '内通者')) adj(-2, '内通者');
    if (hasTag(base, '疑心暗鬼')) adj(-1, '疑心');
    if (base.id === factionInfo(s, base.owner).capital) adj(1, '本拠地');
    if (!isReachable(s, base.id)) adj(1, '遠方');
  }
  if (p.target && def.risk !== 'own') {
    const d = charDef(p.target.id);
    if (d?.weak.includes(def.id)) adj(-2, hasTag(p.target, '弱点看破') ? '弱点' : '好相性');
    if (d?.resist.includes(def.id)) adj(2, '耐性');
    if (p.target.lord) adj(2, '総大将');
    if (hasTag(p.target, '籠絡')) adj(-2, '籠絡');
    if (hasTag(p.target, '疑心暗鬼')) adj(-1, '疑心');
    if (hasTag(p.target, '恨み')) adj(2, '恨み');
    if (def.id === 'threaten' && hasTag(p.target, '弱み')) adj(-2, '弱み');
    if (p.target.status === 'captive') adj(-2, '捕虜');
    if (['bribe', 'persuade', 'seduce'].includes(def.id)) {
      if (p.target.loyalty >= 80) adj(1, '忠誠厚い');
      else if (p.target.loyalty <= 45) adj(-1, '不満');
    }
  }
  if (def.id === 'negotiate' && p.factionId) {
    const r = s.factions[p.factionId]!.relation;
    if (r <= -40) adj(2, '険悪'); else if (r >= 30) adj(-1, '友好');
    if (s.karma >= 25) adj(-1, '善名'); if (s.karma <= -40) adj(1, '悪名');
  }
  if ((def.id === 'threaten' || def.id === 'surrender') && s.rep.tyrant >= 30) adj(-1, '恐怖の名');
  if (def.id === 'surrender') {
    if (base.garrison < 100) adj(-2, '手薄'); else if (base.garrison > 220) adj(2, '堅守');
    if (enemiesAt(s, base.id).length === 0) adj(-1, '将不在');
  }
  if (def.cost && s.gold < def.cost) adj(2, '資金不足');
  const rep = s.flags[repeatKey(def.id, p.baseId, p.target?.id)] ?? 0;
  if (rep) adj(rep * 2, '警戒された');

  if ([...p.text].length >= 24) plus(1, '具体策');
  const item = s.items.find((i) => p.text.includes(i.name));
  if (item) plus(2, item.name);
  return { dc: clamp(dc, 5, 17), bonus, notes, usedItem: item?.name ?? null };
}

export const repeatKey = (intent: string, baseId: string | null, charId?: string | null) => `rep:${intent}:${charId ?? baseId ?? ''}`;

/* ───── 結果 ───── */

const TIER: Record<Outcome, number> = { critical: 1.7, success: 1, partial: 0.5, failure: 0, fumble: 0 };
const R = Math.round;
const CLASS_WORDS: [RegExp, ClassId, string][] = [
  [/弓|弦|弩/, 'archer', '弓兵 出撃不能'], [/砲|銃|火薬/, 'gunner', '砲兵 出撃不能'], [/盾/, 'guard', '盾兵 出撃不能'],
  [/術師|魔術師|杖/, 'mage', '術師 出撃不能'], [/槍/, 'lancer', '槍兵 出撃不能'], [/獣/, 'beast', '獣兵 出撃不能'], [/薬師|司祭|医/, 'priest', '癒し手 出撃不能'],
];

interface EffectArgs {
  s: GameState; j: Judgement; text: string; k: number; crit: boolean;
  baseId: string; target: CharState | null; actor: CharState; factionId: string | null;
}

function merge(a: StatePatch, b: StatePatch): StatePatch {
  const out: StatePatch = { ...a, ...b };
  if (a.resources || b.resources) {
    out.resources = { ...a.resources };
    for (const [k, v] of Object.entries(b.resources ?? {}) as [keyof NonNullable<StatePatch['resources']>, number][]) out.resources[k] = (out.resources[k] ?? 0) + v;
  }
  for (const key of ['bases', 'chars', 'newChars', 'factions', 'battleMods', 'newFactions'] as const) {
    if (a[key] || b[key]) (out as Record<string, unknown>)[key] = [...((a[key] as unknown[]) ?? []), ...((b[key] as unknown[]) ?? [])];
  }
  if (a.reputation || b.reputation) out.reputation = { ...a.reputation, ...b.reputation };
  if (a.items || b.items) out.items = { add: [...(a.items?.add ?? []), ...(b.items?.add ?? [])], remove: [...(a.items?.remove ?? []), ...(b.items?.remove ?? [])] };
  if (b.title ?? a.title) out.title = b.title ?? a.title;
  return out;
}

/** 忠誠が下がりきった将は、次の戦で寝返る */
function turncoat(target: CharState, drop: number, crit: boolean): StatePatch {
  if (target.lord || target.status !== 'enemy') return {};
  const after = target.loyalty - drop;
  if (after <= 28 || crit) return { battleMods: [{ type: 'defect', charId: target.id, label: `${target.name} 寝返り`, baseId: null }] };
  return {};
}

const EFFECTS: Record<string, (e: EffectArgs) => StatePatch> = {
  poison: ({ baseId, k, crit }) => ({
    bases: [{ id: baseId, addTags: ['毒汚染'], garrison: -R(18 * k), growth: -R(6 * k) }],
    battleMods: [{ type: 'poison', value: R(24 * k), label: '毒で弱体', baseId }, ...(crit ? [{ type: 'disable_class', cls: 'guard', label: '盾兵 腹痛で欠場', baseId }] : [])],
  }),
  assassinate: ({ target, k, crit, baseId }) => {
    if (!target) return { bases: [{ id: baseId, garrison: -R(40 * k), addTags: ['疑心暗鬼'] }] };
    if (crit && !target.lord) return { chars: [{ id: target.id, status: 'dead' }], bases: [{ id: baseId, addTags: ['疑心暗鬼'], garrison: -30 }], factions: [{ id: target.faction, relation: -20 }] };
    return {
      chars: [{ id: target.id, troops: -R(target.maxTroops * (target.lord ? 0.35 : 0.5) * k), addTags: ['負傷'], fear: R(15 * k) }],
      battleMods: target.lord ? [{ type: 'stun_lord', label: `${target.name} 負傷`, baseId, value: crit ? 2 : 1 }] : [],
      factions: [{ id: target.faction, relation: -12 }],
    };
  },
  bribe: ({ target, k, crit, baseId, s }) => {
    const gold = -Math.min(s.gold, crit ? 50 : 80);
    if (!target) return { resources: { gold }, bases: [{ id: baseId, addTags: ['内通者'] }] };
    if (target.lord) return { resources: { gold }, factions: [{ id: target.faction, relation: R(18 * k) }], bases: [{ id: baseId, addTags: ['内通者'] }] };
    const weak = charDef(target.id)?.weak.includes('bribe') ? 10 : 0;
    const drop = Math.min(40, R(24 * k) + weak);
    return merge({ resources: { gold }, chars: [{ id: target.id, loyalty: -drop, affection: R(10 * k) }], bases: [{ id: baseId, addTags: ['内通者'] }] }, turncoat(target, drop, crit));
  },
  seduce: ({ target, k, crit, baseId }) => {
    if (!target) return { bases: [{ id: baseId, addTags: ['内通者'] }] };
    const drop = R(16 * k);
    const p: StatePatch = { chars: [{ id: target.id, loyalty: target.lord ? -5 : -drop, affection: R(24 * k), addTags: ['籠絡'] }] };
    if (target.lord) return merge(p, { battleMods: [{ type: 'stun_lord', label: `${target.name} 上の空`, baseId, value: crit ? 2 : 1 }], factions: [{ id: target.faction, relation: R(10 * k) }] });
    return merge(p, crit ? merge(turncoat(target, 99, true), { items: { add: [{ name: `${target.name}の手紙`, kind: 'letter', desc: '甘い言葉の裏に、軍機がいくつも漏れている。' }] } }) : turncoat(target, drop, false));
  },
  threaten: ({ target, k, crit, baseId, factionId }) => {
    const p: StatePatch = { battleMods: [{ type: 'weaken', value: R(14 * k), label: '恐怖で逃亡兵', baseId }] };
    if (factionId) p.factions = [{ id: factionId, relation: -10 }];
    if (!target) return p;
    const drop = target.lord ? 0 : R(14 * k);
    return merge(p, merge({
      chars: [{ id: target.id, fear: R(32 * k), loyalty: -drop }],
      resources: { gold: R(40 * k) },
    }, target.fear + 32 * k >= 60 ? turncoat(target, drop + 40, crit) : turncoat(target, drop, crit)));
  },
  arson: ({ baseId, k, crit }) => ({
    bases: [{ id: baseId, addTags: ['炎上'], garrison: -R(26 * k), defense: -R(10 * k), growth: -R(12 * k) }],
    battleMods: [{ type: 'burn', value: R(20 * k), label: '火攻め', baseId }, ...(crit ? [{ type: 'gate_open', label: '城門 焼失', baseId }] : [])],
  }),
  disinfo: ({ baseId, k, crit, target }) => merge({
    bases: [{ id: baseId, addTags: ['疑心暗鬼'], garrison: -R(16 * k) }],
    battleMods: [{ type: 'confuse', value: crit ? 3 : 1, label: '同士討ち', baseId }],
  }, target && !target.lord && target.status === 'enemy' ? { chars: [{ id: target.id, loyalty: -R(14 * k), addTags: ['疑心暗鬼'] }] } : {}),
  rumor: ({ s, baseId, k, crit, factionId, target }) => {
    const p: StatePatch = { bases: [{ id: baseId, addTags: [crit ? '暴動' : '疑心暗鬼'], garrison: -R(18 * k) }], battleMods: [{ type: 'weaken', value: R(12 * k), label: '士気低下', baseId }] };
    const hit = target ? [target] : Object.values(s.chars).filter((c) => c.status === 'enemy' && c.faction === factionId && !c.lord);
    return merge(p, { chars: hit.map((c) => ({ id: c.id, loyalty: -R(10 * k) })) });
  },
  negotiate: ({ s, k, crit, factionId }) => {
    if (!factionId || factionId === PLAYER) return { resources: { karma: 2 } };
    const f = s.factions[factionId]!;
    const gain = R(16 * k);
    const after = f.relation + gain;
    const stance = crit && after >= 25 ? 'alliance' : after >= 50 && f.stance !== 'war' ? 'alliance' : f.stance === 'war' && (after >= -20 || crit) ? 'truce' : undefined;
    return { factions: [{ id: factionId, relation: gain, ...(stance && !(f.stance === 'alliance' || f.stance === 'vassal') ? { stance } : {}) }] };
  },
  surrender: ({ s, baseId, k, crit, factionId }) => {
    const b = s.bases[baseId]!;
    const near = isReachable(s, baseId);
    const lord = factionId ? lordOf(s, factionId) : null;
    const lordHere = lord?.status === 'enemy' && lord.baseId === baseId;
    if (near && !lordHere && (crit || (k >= 1 && b.garrison < 90))) return { bases: [{ id: baseId, owner: PLAYER }], reputation: { hero: 3 } };
    return { bases: [{ id: baseId, garrison: -R(45 * k) }], battleMods: [{ type: 'weaken', value: R(20 * k), label: '投降者続出', baseId }], resources: { troops: R(20 * k) } };
  },
  persuade: ({ target, k, crit, baseId }) => {
    if (!target) return { bases: [{ id: baseId, addTags: ['内通者'] }] };
    if (target.status === 'free') return { chars: [{ id: target.id, status: 'ally' }] };
    if (target.lord) return { factions: [{ id: target.faction, relation: R(14 * k) }], chars: [{ id: target.id, affection: R(18 * k) }] };
    const drop = R(20 * k);
    if (crit && target.loyalty <= 70) return { chars: [{ id: target.id, status: 'ally' }] };
    return merge({ chars: [{ id: target.id, loyalty: -drop, affection: R(16 * k) }] }, turncoat(target, drop, crit));
  },
  trade: ({ k, crit, factionId, baseId, s }) => {
    const p: StatePatch = { resources: { gold: R((65 + irand(0, 30)) * k), food: R(20 * k) } };
    if (factionId) p.factions = [{ id: factionId, relation: 6 }];
    if (crit) return merge(p, { items: { add: [pickTreasure()] }, bases: s.bases[baseId]!.owner === PLAYER ? [{ id: baseId, addTags: ['闇市'] }] : [] });
    if (chance(0.45)) return merge(p, { items: { add: [pickTreasure()] } });
    return p;
  },
  train: ({ actor, k, crit, text, s, j }) => {
    const who = actor;
    const stat: StatKey = /知|学|勉/.test(text) ? 'wit' : /隠密|忍/.test(text) ? 'stealth' : /魅力|話術|礼/.test(text) ? 'charm' : j.stat;
    return {
      chars: [{ id: who.id, maxTroops: R(12 * k), stats: { [stat]: k >= 1 ? 1 : 0 }, loyalty: 3 }, ...(crit ? allies(s).filter((c) => c.id !== who.id).slice(0, 5).map((c) => ({ id: c.id, maxTroops: 8 })) : [])],
      battleMods: [{ type: 'buff_atk', side: 'ally', value: R(14 * k), label: '鍛錬の成果', baseId: null }],
    };
  },
  pillage: ({ s, baseId, k, crit }) => {
    const b = s.bases[baseId]!;
    const p: StatePatch = { resources: { gold: R((80 + irand(0, 40)) * k), food: R(55 * k) } };
    if (b.owner === PLAYER) return merge(p, { bases: [{ id: baseId, addTags: ['暴動'] }], resources: { karma: -5 } });
    return merge(p, { bases: [{ id: baseId, garrison: -R(15 * k), addTags: crit ? ['飢餓'] : [] }], factions: [{ id: b.owner, relation: -18, ...(s.factions[b.owner]!.stance === 'neutral' ? { stance: 'war' as const } : {}) }] });
  },
  charity: ({ s, k, crit, baseId }) => ({
    resources: { gold: -Math.min(s.gold, 40), troops: R(18 * k) },
    bases: [{ id: baseId, growth: R(6 * k), addTags: [crit ? '祝福' : '民心掌握'], removeTags: ['暴動', '疫病', '飢餓'] }],
    chars: allies(s).filter((c) => c.id !== 'noa').map((c) => ({ id: c.id, loyalty: charDef(c.id)?.resist.includes('charity') ? 1 : R(4 * k) })),
  }),
  cultivate: ({ s, k, crit, baseId }) => ({
    resources: { gold: -Math.min(s.gold, 30), food: R(12 * k) },
    bases: [{ id: baseId, growth: R(16 * k), addTags: crit ? ['祝福'] : [], removeTags: ['炎上', '毒汚染'] }],
  }),
  infiltrate: ({ s, baseId, k, crit, target }) => {
    const seen = target ? [target] : enemiesAt(s, baseId).slice(0, crit ? 4 : 2);
    return {
      bases: [{ id: baseId, addTags: k >= 1 ? ['内通者'] : [] }],
      chars: seen.map((c) => ({ id: c.id, addTags: crit ? ['弱点看破', '弱み'] : ['弱点看破'] })),
      items: { add: [crit ? { name: `${baseName(baseId)}の合鍵`, kind: 'key', desc: '裏門の合鍵。行動文に書けば成功しやすくなる。' } : { name: `${baseName(baseId)}の見取り図`, kind: 'letter', desc: '抜け道と見張りの位置が記されている。行動文に書けば成功しやすくなる。' }] },
      battleMods: crit ? [{ type: 'gate_open', label: '裏門 開放', baseId }] : [],
    };
  },
  raid: ({ baseId, k, crit }) => ({
    bases: [{ id: baseId, garrison: -R(20 * k) }],
    battleMods: [{ type: 'first_strike', value: crit ? 2 : 1, label: '奇襲・味方先制', baseId }, ...(crit ? [{ type: 'weaken', value: 18, label: '寝込みを襲う', baseId }] : [])],
  }),
  sabotage: ({ baseId, k, crit, text }) => {
    const cls = CLASS_WORDS.find(([re]) => re.test(text));
    const gate = /門|橋|閂|壁/.test(text);
    const mods: NonNullable<StatePatch['battleMods']> = [];
    if (cls) mods.push({ type: 'disable_class', cls: cls[1], label: cls[2], baseId });
    if (gate || crit || !cls) mods.push({ type: 'gate_open', label: '城門に細工', baseId });
    if (/馬|兵糧|食料|食糧/.test(text)) mods.push({ type: 'weaken', value: R(16 * k), label: '食料不足', baseId });
    return { bases: [{ id: baseId, defense: -R(14 * k), garrison: -R(8 * k) }], battleMods: mods };
  },
  recruit: ({ s, k, crit }) => {
    const p: StatePatch = { resources: { gold: -Math.min(s.gold, 30), troops: R(60 * k) } };
    if (crit) return merge(p, { newChars: [randomRecruit()] });
    return p;
  },
  fortify: ({ s, k, crit, baseId }) => ({
    resources: { gold: -Math.min(s.gold, 40) },
    bases: [{ id: baseId, defense: R(16 * k), garrison: R(24 * k), addTags: k >= 1 ? ['要塞化'] : [] }],
    battleMods: [{ type: 'buff_def', side: 'ally', value: crit ? 30 : 14, label: '堅陣', baseId }],
  }),
  explore: ({ k, crit }) => {
    if (crit) return { resources: { gold: 90 }, items: { add: [pickTreasure(), pickTreasure()] }, newChars: [randomRecruit()] };
    return { resources: { gold: R(irand(30, 70) * k), food: R(irand(10, 35) * k) }, items: { add: [pickTreasure()] } };
  },
  ritual: ({ baseId, k, crit, s, text, target }) => {
    if (crit || (k >= 1 && /召喚|悪魔|呼び出/.test(text) && chance(0.4))) {
      return { newChars: [{ name: pick(['ベルゼカ', 'モルディガン', 'アスフォデル', 'ニグレド', 'ザハク']), epithet: '喚ばれしもの', cls: pick(['mage', 'beast']), stats: { might: 8, wit: 7, charm: 4, stealth: 4 }, maxTroops: 150, loyalty: 45 }], title: pick(['禁忌に触れし狼', '灰血の召喚者']) };
    }
    const p: StatePatch = { resources: { troops: -10 }, battleMods: [{ type: 'weaken', value: R(20 * k), label: '呪詛', baseId }, { type: 'stun_lord', label: '敵将 悪夢', baseId }] };
    if (target?.id === 'gardrik') return merge(p, { chars: [{ id: 'gardrik', affection: R(20 * k) }], factions: [{ id: 'coffin', relation: R(20 * k) }] });
    return merge(p, s.bases[baseId]!.owner !== PLAYER ? { bases: [{ id: baseId, addTags: ['疫病'] }] } : { items: { add: [{ name: '呪いの骨片', kind: 'curse', desc: '握ると誰かの心音がする。行動文に書けば成功しやすくなる。' }] } });
  },
  rescue: ({ s, baseId, k, crit, target, factionId }) => {
    const p: StatePatch = { resources: { troops: R(28 * k) }, bases: [{ id: baseId, garrison: -R(14 * k), addTags: crit ? ['暴動'] : [] }] };
    const thankful = target ?? Object.values(s.chars).find((c) => c.status === 'enemy' && c.faction === factionId && charDef(c.id)?.weak.includes('rescue'));
    if (!thankful || thankful.lord || thankful.status !== 'enemy') return p;
    const drop = R(30 * k);
    return merge(p, merge({ chars: [{ id: thankful.id, loyalty: -drop, affection: R(28 * k) }] }, turncoat(thankful, drop, crit)));
  },
  kidnap: ({ target, k, crit, baseId }) => {
    if (!target || target.status !== 'enemy') return { bases: [{ id: baseId, garrison: -R(20 * k) }] };
    if (target.lord && !crit) return { battleMods: [{ type: 'stun_lord', label: `${target.name} 行方不明騒ぎ`, baseId, value: 2 }], chars: [{ id: target.id, fear: 20 }] };
    if (k < 1) return { chars: [{ id: target.id, fear: 15, addTags: ['負傷'] }] };
    return { chars: [{ id: target.id, status: 'captive' }], factions: [{ id: target.faction, relation: -20 }] };
  },
  feast: ({ s, k, crit, target, factionId, baseId }) => {
    const cost: StatePatch = { resources: { gold: -Math.min(s.gold, 40) } };
    if (target && target.status !== 'ally') {
      const drop = target.lord ? 0 : R(12 * k);
      return merge(cost, merge({ chars: [{ id: target.id, affection: R(24 * k), loyalty: -drop }], factions: factionId ? [{ id: factionId, relation: R(16 * k), ...(crit ? { stance: 'alliance' as const } : {}) }] : [] }, crit ? {} : turncoat(target, drop, false)));
    }
    return merge(cost, { chars: allies(s).filter((c) => c.id !== 'noa').map((c) => ({ id: c.id, loyalty: R(9 * k), affection: R(5 * k) })), battleMods: [{ type: 'buff_atk', side: 'ally', value: R(12 * k), label: '士気高揚', baseId: null }], bases: s.bases[baseId]!.owner === PLAYER && crit ? [{ id: baseId, addTags: ['祝福'] }] : [] });
  },
  duel: ({ target, k, crit, baseId }) => {
    if (!target) return { battleMods: [{ type: 'weaken', value: R(16 * k), label: '意気消沈', baseId }] };
    const drop = target.lord ? 0 : R((charDef(target.id)?.weak.includes('duel') ? 26 : 12) * k);
    return merge({
      chars: [{ id: target.id, troops: -R(target.maxTroops * 0.3 * k), affection: R(20 * k), loyalty: -drop }],
      battleMods: [{ type: 'weaken', value: R(14 * k), label: '敵軍 意気消沈', baseId }],
      factions: [{ id: target.faction, relation: charDef(target.id)?.weak.includes('duel') ? 14 : 0 }],
    }, target.lord ? {} : turncoat(target, drop, crit));
  },
  flood: ({ baseId, k, crit }) => ({
    bases: [{ id: baseId, garrison: -R(48 * k), defense: -R(12 * k), growth: -R(10 * k), addTags: ['飢餓'] }],
    battleMods: [{ type: 'weaken', value: R(22 * k), label: '水浸し・食料切れ', baseId }, ...(crit ? [{ type: 'gate_open', label: '外壁 崩壊', baseId }] : [])],
  }),
  revolt: ({ baseId, k, crit, s, factionId }) => {
    const b = s.bases[baseId]!;
    const lord = factionId ? lordOf(s, factionId) : null;
    if (crit && isReachable(s, baseId) && b.owner !== PLAYER && b.garrison < 160 && lord?.baseId !== baseId) return { bases: [{ id: baseId, owner: PLAYER, addTags: ['民心掌握'] }] };
    return { bases: [{ id: baseId, garrison: -R(34 * k), addTags: ['暴動'] }], battleMods: [{ type: 'reinforce', side: 'ally', value: R(80 * k), label: '蜂起した民兵', baseId }] };
  },
  pray: ({ s, k, crit, target }) => ({
    resources: { karma: 2, ...(crit ? { ap: 2 } : {}) },
    chars: target && target.status !== 'ally' ? [{ id: target.id, affection: R(18 * k) }] : allies(s).filter((c) => c.id !== 'noa').map((c) => ({ id: c.id, loyalty: R(5 * k) })),
    battleMods: [{ type: 'buff_def', side: 'ally', value: R(14 * k), label: '加護', baseId: null }],
  }),
  gamble: ({ k, crit }) => ({ resources: { gold: crit ? 220 : R(90 * k) }, ...(crit ? { title: '賽の目の狼' } : {}) }),
  craft: ({ s, k, crit, text }) => {
    const w = keyPhrase(text);
    return {
      resources: { gold: -Math.min(s.gold, 40) },
      items: { add: [{ name: `試作「${w}」`, kind: 'weapon', desc: '灰狼工房の新発明。行動文に書けば成功しやすくなる。' }] },
      battleMods: [{ type: 'buff_atk', side: 'ally', value: R(18 * k), label: `新兵器「${w}」`, baseId: null }, ...(crit ? [{ type: 'burn', side: 'enemy', value: 20, label: '新兵器の爆炎', baseId: null }] : [])],
    };
  },
  independ: ({ s, text, baseId, k, crit, target }) => {
    const customName = extractCustomName(text) ?? undefined;
    // 1. 味方武将を分家独立させる
    if (target && target.status === 'ally' && target.id !== 'noa') {
      const myBases = basesOf(s, PLAYER);
      const splitBase = myBases.length >= 2
        ? (s.bases[baseId]?.owner === PLAYER ? baseId : myBases[myBases.length - 1]!.id)
        : (Object.values(s.bases).find((b) => b.owner !== PLAYER && isReachable(s, b.id))?.id ?? defaultEnemyBase(s));
      const fname = customName ?? `${target.name}独立軍`;
      return {
        newFactions: [{ name: fname, baseId: splitBase, leaderId: target.id, stance: crit ? 'vassal' : 'alliance', relation: crit ? 75 : 55 }],
      };
    }
    // 2. 敵将または敵拠点を宗主から分離独立させる
    const enemyTarget = target && target.status === 'enemy' ? target : null;
    const isEnemyScheme = !!enemyTarget || (s.bases[baseId]?.owner !== PLAYER && /(を|に).*(独立させ|独立を促|独立国に|分離|分立)|から独立させ/.test(text));
    if (isEnemyScheme) {
      const bId = enemyTarget?.baseId ?? (s.bases[baseId]?.owner !== PLAYER ? baseId : defaultEnemyBase(s));
      const owner = s.bases[bId]!.owner;
      // 敵総大将かつ1拠点のみの場合は既に独立勢力なので内乱を誘発
      if (enemyTarget?.lord && basesOf(s, owner).length <= 1) {
        return { bases: [{ id: bId, garrison: -R(35 * k), addTags: ['疑心暗鬼'] }], battleMods: [{ type: 'confuse', value: crit ? 2 : 1, label: '独立派の内乱', baseId: bId }] };
      }
      const secedeBase = enemyTarget?.lord ? (basesOf(s, owner).find((b) => b.id !== bId)?.id ?? bId) : bId;
      const leader = enemyTarget && !enemyTarget.lord ? enemyTarget : enemiesAt(s, secedeBase).find((c) => !c.lord) ?? null;
      const fname = customName ?? (leader ? `${leader.name}独立軍` : `${baseName(secedeBase)}自由領`);
      return {
        newFactions: [{ name: fname, baseId: secedeBase, ...(leader ? { leaderId: leader.id } : {}), stance: crit ? 'alliance' : k >= 1 ? 'truce' : 'neutral', relation: crit ? 65 : 35 }],
        ...(owner !== PLAYER ? { factions: [{ id: owner, relation: -15 }] } : {}),
      };
    }
    // 3. プレイヤー自身の独立（従属からの反旗、または旧家を離れての新勢力旗揚げ）
    const companion = crit ? allies(s).filter((c) => c.id !== 'noa').sort((a, b) => (b.affection + (100 - b.loyalty)) - (a.affection + (100 - a.loyalty)))[0] : null;
    return {
      playerIndependence: { ...(customName ? { newName: customName } : {}), targetBaseId: baseId, ...(companion ? { keepAllyId: companion.id } : {}) },
      battleMods: [{ type: 'buff_atk', side: 'ally', value: crit ? 28 : 16, label: '独立の気概', baseId: null }],
      ...(s.suzerain && crit ? { bases: [{ id: basesOf(s, s.suzerain)[0]?.id ?? baseId, addTags: ['疑心暗鬼'] }] } : {}),
    };
  },
  submit: ({ s, factionId, k, crit }) => {
    const master = factionId && factionId !== PLAYER && s.factions[factionId]?.alive
      ? factionId
      : Object.values(s.factions).find((f) => f.id !== PLAYER && f.alive)?.id ?? 'coffin';
    const tribute = crit ? 0 : -Math.min(s.gold, R(60 / Math.max(0.5, k)));
    return {
      suzerain: master,
      resources: { ...(tribute ? { gold: tribute } : {}), karma: -2 },
      factions: [{ id: master, relation: R(20 * k) }],
    };
  },
  declare_war: ({ s, factionId, crit }) => {
    const foe = factionId && factionId !== PLAYER && s.factions[factionId]?.alive
      ? factionId
      : Object.values(s.factions).find((f) => f.id !== PLAYER && f.alive)?.id ?? 'coffin';
    return {
      ...(s.suzerain === foe ? { suzerain: null } : {}),
      factions: [{ id: foe, stance: 'war', relation: -30 }],
      battleMods: [{ type: 'buff_atk', side: 'ally', value: crit ? 24 : 12, label: '開戦の檄', baseId: null }],
    };
  },
  other: ({ text, baseId, k, crit, target }) => {
    const w = keyPhrase(text);
    const label = [...w].slice(0, 8).join('');
    // 同じ文章からは同じ系統の効果が出る（理不尽さを避ける）
    const variants: StatePatch[] = [
      { battleMods: [{ type: 'weaken', value: R(20 * k), label: `${label}騒動`, baseId }], bases: [{ id: baseId, garrison: -R(24 * k) }] },
      { battleMods: [{ type: 'confuse', value: crit ? 2 : 1, label: `${label}で大混乱`, baseId }], bases: [{ id: baseId, garrison: -R(12 * k) }] },
      { battleMods: [{ type: 'first_strike', label: `${label}の隙`, baseId }], resources: { gold: R(30 * k) } },
      { resources: { gold: R(60 * k), troops: R(20 * k) }, battleMods: [{ type: 'buff_atk', side: 'ally', value: R(14 * k), label: `${label}で士気高揚`, baseId: null }] },
    ];
    const p = merge(variants[hashStr(w) % variants.length]!, { bases: [{ id: baseId, addTags: [`${[...w].slice(0, 6).join('')}騒動`] }] });
    if (target?.status === 'enemy') return merge(p, { chars: [{ id: target.id, loyalty: target.lord ? 0 : -R(10 * k), affection: R(8 * k) }] });
    if (crit) return merge(p, { items: { add: [{ name: `伝説の${label}`, kind: 'treasure', desc: '語り草になった奇策の記念品。行動文に書けば成功しやすくなる。' }] }, title: `${label}の狼` });
    return p;
  },
};

const TREASURES = [
  { name: '眠り茸の毒薬', kind: 'poison', desc: '無味無臭。行動文に「眠り茸の毒薬」と書けば成功しやすくなる。' },
  { name: '鉄棺帝国の軍令印', kind: 'letter', desc: '本物の印章。偽伝令に使えば疑う者はいない。' },
  { name: '禁書「灰血論」', kind: 'curse', desc: '読むと鼻血が出る。儀式に使えば成功しやすくなる。' },
  { name: '夜宴の通行証', kind: 'key', desc: '闇商人の顔パス。潜入や取引に。' },
  { name: '竜殺しの銘酒', kind: 'treasure', desc: '獣王も唸る逸品。宴に使えば成功しやすくなる。' },
  { name: '魔王の指輪', kind: 'treasure', desc: '嵌めると囁き声が聞こえる。脅しにも交渉にも。' },
  { name: '変装道具一式', kind: 'misc', desc: '髭が三種類。潜入や偽伝令に使えば成功しやすくなる。' },
  { name: '聖火の種火', kind: 'weapon', desc: '水でも消えない火。放火に使えば成功しやすくなる。' },
] as const;
const pickTreasure = () => pick(TREASURES);

const randomRecruit = () => ({
  name: pick(['ハガネ', 'ロッテ', 'イサナ', 'ヴェルナー', 'スミレ', 'ドゥルガ', 'カイリ', 'ヨルン', 'ネヴァ', 'クチナシ']),
  epithet: pick(['灰野の流れ者', '元魔王軍の残兵', '片目の傭兵', '旅の剣客', '訳ありの医者', '懸賞金つきの元騎士']),
  cls: pick(['sword', 'lancer', 'archer', 'priest', 'guard', 'gunner', 'beast']),
  stats: { might: irand(4, 7), wit: irand(3, 7), charm: irand(3, 7), stealth: irand(3, 7) }, maxTroops: irand(100, 140), loyalty: irand(50, 70),
});

/** 捕虜への働きかけ。好感・恐怖が一定に達すると配下になる */
function captiveEffect(e: EffectArgs): StatePatch | null {
  const { target, j, k, crit, s } = e;
  if (!target || target.status !== 'captive') return null;
  if (['threaten', 'ritual', 'assassinate'].includes(j.intent)) {
    const fear = R(38 * k);
    const joins = crit || target.fear + fear >= 40 + target.loyalty / 4;
    return { chars: [{ id: target.id, fear, addTags: joins ? [] : ['恨み'] }, ...(joins ? [{ id: target.id, status: 'ally' as const, loyalty: -12 }] : [])], resources: { karma: -4 }, reputation: { tyrant: 2, villain: 2 } };
  }
  const affection = R(30 * k) + (charDef(target.id)?.weak.includes(j.intent) ? 14 : 0);
  const joins = crit || target.affection + affection + (100 - target.loyalty) / 2 + s.rep.hero / 5 >= 45;
  return {
    chars: [{ id: target.id, affection }, ...(joins ? [{ id: target.id, status: 'ally' as const }] : [])],
    resources: j.intent === 'bribe' ? { gold: -Math.min(80, s.gold) } : {}, reputation: { hero: 1 },
  };
}

function backlash(e: EffectArgs, risk: IntentDef['risk'], fumble: boolean): StatePatch {
  const { s, baseId, factionId, actor, target, j } = e;
  const def = intentDef(j.intent);
  const hostile = s.bases[baseId]!.owner !== PLAYER;
  const p: StatePatch = {};
  if (def.cost && s.gold > 0) p.resources = { gold: -Math.min(s.gold, R(def.cost * (fumble ? 1 : 0.5))) };
  if (target?.status === 'captive') return merge(p, { chars: [{ id: target.id, affection: fumble ? -15 : 0, addTags: fumble ? ['恨み'] : [] }] });
  if (risk === 'covert' && hostile) {
    p.bases = [{ id: baseId, addTags: ['厳戒'], garrison: fumble ? 25 : 0 }];
    if (factionId) p.factions = [{ id: factionId, relation: fumble ? -15 : -6 }];
    if (fumble) p.battleMods = [{ type: 'ambushed', label: '待ち伏せされている', baseId }];
    if (fumble) p.chars = [{ id: actor.id, troops: -R(actor.maxTroops * 0.3), addTags: actor.id === 'noa' ? [] : ['負傷'] }];
  } else if (risk === 'social') {
    if (factionId) p.factions = [{ id: factionId, relation: fumble ? -18 : -5 }];
    if (target && fumble) p.chars = [{ id: target.id, addTags: ['恨み'], loyalty: target.status === 'enemy' ? 10 : 0 }];
    if (fumble && factionId && hostile) p.battleMods = [{ type: 'alert', label: '敵軍 激怒', value: 15, baseId }];
  } else if (risk === 'force') {
    p.resources = { ...p.resources, troops: fumble ? -40 : -15 };
    p.chars = [{ id: actor.id, troops: -R(actor.maxTroops * (fumble ? 0.35 : 0.15)) }];
    if (fumble && hostile) p.battleMods = [{ type: 'alert', label: '敵の警戒', value: 20, baseId }];
  } else {
    p.resources = { ...p.resources, food: -10 };
    if (fumble) p.chars = allies(s).filter((c) => c.id !== 'noa').map((c) => ({ id: c.id, loyalty: -6 }));
  }
  if (fumble && j.intent === 'rumor') p.reputation = { villain: 3 };
  if (fumble && j.intent === 'bribe' && target && !target.lord) p.items = { add: [{ name: '贋金の袋', kind: 'misc', desc: '見事な出来の贋金。誰かを陥れるのに使えそうだ。' }] };
  return p;
}

const PARTIAL = ['——だが、去り際に足跡を残した。完璧とは言えない。', '——ただし、期待した半分ほどの成果だ。', '——代償に、いくらか余計な注目も集めてしまった。'];

function fill(t: string, v: Record<string, string>) {
  return t.replace(/\{(\w)\}/g, (_, k: string) => v[k] ?? '');
}

export function resolveLocal(ctx: GMContext, j: Judgement, dice: DiceInfo | null): Resolution {
  const s = ctx.state;
  if (j.intent === 'rename') {
    const name = extractCustomName(ctx.text) ?? (keyPhrase(ctx.text).slice(0, 10) || '新灰狼衆');
    return {
      title: '🚩 勢力改称',
      narration: `古い旗印を下ろし、今日より《${name}》を名乗る。冥州の諸侯がどう呼ぼうと、お前たちの名は、お前たちが決めるのだ。`,
      patch: { renameFaction: { name }, title: `${name}の主` },
    };
  }
  if (j.intent === 'retire') {
    const succ = j.charId ? s.chars[j.charId] : null;
    if (succ && succ.status === 'ally') {
      return {
        title: '👑 家督譲渡',
        narration: `ノアは当主の証を机に置き、${succ.name}の肩を叩いた。「あとは好きにやれ」。${succ.name}は目を丸くし、やがて深く一礼した。`,
        patch: { retire: { successorId: succ.id }, chars: [{ id: succ.id, loyalty: 30 }] },
      };
    }
    const tragic = /自害|切腹/.test(ctx.text);
    return {
      title: tragic ? '🗡 最期の決断' : '🍃 野に下る',
      narration: tragic
        ? '誰の手にも掛からず、お前は自ら幕を引く道を選んだ。灰の降る中庭に、ただ一振りの剣だけが残された。'
        : '「やめた。全部くれてやる」。玉座も骸冠も放り出し、お前は裏門からふらりと街道へ出た。これ以上の自由は、冥州のどこにもない。',
      patch: {
        retire: {
          title: tragic ? '自ら幕を引いた狼' : '野に還る狼',
          text: tragic
            ? '乱世の盤上から、一人の当主が自ら駒を下ろした。残された者たちは呆然と空を見上げ、やがてそれぞれの戦へと散っていった。'
            : '冠も、領地も、血塗られた玉座もくれてやった。朝霧の街道を、ただ一人の旅人が歩いていく。冥州の誰よりも軽い足取りで。',
        },
      },
    };
  }
  if (j.intent === 'purge_ally') {
    const ally = j.charId ? s.chars[j.charId] : null;
    if (!ally) return council(s, j);
    const kill = /処刑|粛清|斬首|切腹|殺|始末/.test(ctx.text);
    const others = allies(s).filter((c) => c.id !== 'noa' && c.id !== ally.id);
    return {
      title: kill ? `⚰ 粛清：${ally.name}` : `🚪 追放：${ally.name}`,
      narration: kill
        ? `陣中に冷たい刃の音が響いた。昨日まで肩を並べた${ally.name}の処刑に、残された配下たちは蒼白な顔で口を閉ざしている。`
        : `「二度と敷居を跨ぐな」。追われた${ally.name}は一度だけ振り返り、黙って灰の野へ消えていった。`,
      patch: kill
        ? { resources: { karma: -14, ap: -1 }, chars: [{ id: ally.id, status: 'dead' }, ...others.map((c) => ({ id: c.id, fear: 22, loyalty: -12 }))], reputation: { tyrant: 9, villain: 3 } }
        : { resources: { ap: -1 }, chars: [{ id: ally.id, status: ally.loyalty < 45 ? 'enemy' : 'free', addTags: ['恨み'] }, ...others.map((c) => ({ id: c.id, loyalty: -5 }))] },
    };
  }
  if (j.intent === 'cede') {
    const bId = j.baseId ?? basesOf(s, PLAYER)[0]?.id ?? 'fort';
    const sell = /売る|売却/.test(ctx.text);
    const to = j.factionId;
    const last = basesOf(s, PLAYER).length <= 1;
    return {
      title: `🏳 拠点割譲：${baseName(bId)}`,
      narration: last
        ? `${baseName(bId)}の門を開け放ち、旗を下ろした。最後の城を手放したお前たちに、もはや帰る場所はない。`
        : `${baseName(bId)}の鍵を${to ? factionName(to, s) : '土地の民'}へ引き渡した。${sell ? '代わりにずっしりと重い金貨の袋が荷馬車に積まれる。' : '無理に抱え込むより、身軽になるのも一つの策だ。'}`,
      patch: {
        cedeBase: { id: bId, to, allowLast: true },
        resources: { ap: -1, ...(sell ? { gold: 140 } : {}) },
        ...(to ? { factions: [{ id: to, relation: 25, stance: 'truce' as const }] } : {}),
        ...(last ? { retire: { title: '城を捨てた放浪者', text: `${baseName(bId)}を明け渡し、お前は一介の風来坊へと戻った。国はなくとも、命と自由だけは手元にある。` } } : {}),
      },
    };
  }
  if (j.intent === 'ask' || !dice) return council(s, j);
  const def = intentDef(j.intent);
  const outcome = dice.outcome;
  const baseId = j.baseId ?? defaultEnemyBase(s);
  const target = j.charId ? s.chars[j.charId] ?? null : null;
  const actor = s.chars[j.actorId] ?? s.chars.noa!;
  const won = outcome === 'critical' || outcome === 'success' || outcome === 'partial';
  const e: EffectArgs = {
    s, j, text: ctx.text, k: TIER[outcome], crit: outcome === 'critical', baseId, target, actor, factionId: j.factionId,
  };

  // 「自分の独立」「臣従」「宣戦・手切れ」は当主自身の決断なので、ダイス目にかかわらず決断自体は必ず成立させる（出目は条件の有利不利に反映）
  const selfSovereign =
    (j.intent === 'independ' && !(target?.status === 'enemy' || (s.bases[baseId]?.owner !== PLAYER && /(を|に).*(独立させ|独立を促|独立国に|分離|分立)|から独立させ/.test(ctx.text))))
    || j.intent === 'submit'
    || j.intent === 'declare_war';

  let patch: StatePatch;
  if (selfSovereign) {
    patch = (EFFECTS[j.intent] ?? EFFECTS.other!)({ ...e, k: Math.max(0.5, e.k) });
    if (!won) {
      const harsh = outcome === 'fumble';
      patch = merge(patch, {
        resources: { gold: harsh ? -50 : -25, troops: harsh ? -25 : -10 },
        ...(j.intent === 'independ' ? { battleMods: [{ type: 'alert', label: '追手の包囲', value: harsh ? 20 : 10, baseId: null }] } : {}),
      });
    }
  } else {
    patch = won ? captiveEffect(e) ?? (EFFECTS[j.intent] ?? EFFECTS.other!)(e) : backlash(e, def.risk, outcome === 'fumble');
  }

  if (won || selfSovereign) {
    const rep: StatePatch = { resources: { karma: R((def.karma ?? 0) * (outcome === 'partial' ? 0.6 : 1)) }, reputation: { ...def.rep } };
    patch = merge(rep, patch);
    // 複合作戦（「酒に毒を盛って火を放つ」等）は二の矢も弱く発動する
    if (won && j.secondary && outcome !== 'partial' && target?.status !== 'captive' && !selfSovereign) {
      const sub = EFFECTS[j.secondary];
      if (sub) patch = merge(patch, onlyMods(sub({ ...e, k: 0.5, crit: false })));
    }
  } else if ((def.karma ?? 0) < 0) patch = merge(patch, { resources: { karma: R((def.karma ?? 0) / 3) } });
  if (j.usedItem) patch = merge(patch, { items: { remove: [j.usedItem] } });

  const vars = {
    a: actor.name, b: baseName(baseId), t: target?.name ?? '敵将', f: factionName(j.factionId ?? s.bases[baseId]!.owner, s), k: keyPhrase(ctx.text),
  };
  const tier = outcome === 'partial' ? 'success' : outcome;
  const lines: string[] = [];
  const flavor = FLAVOR.find(([re]) => re.test(ctx.text));
  if (flavor) lines.push(pick(flavor[1]));
  if (j.usedItem) lines.push(`切り札は《${j.usedItem}》。`);
  if (target?.status === 'captive' && !selfSovereign && j.intent !== 'independ') lines.push(captiveLine(target, actor, won, patch));
  else lines.push(fill(pick(def.narr[tier]), vars));
  if (outcome === 'partial') lines.push(pick(PARTIAL));
  if (won && j.secondary && outcome !== 'partial' && target?.status !== 'captive' && !selfSovereign) lines.push(`同時に仕掛けた${intentDef(j.secondary).label}の策も、じわりと効いている。`);
  if (won && patch.battleMods?.some((m) => m.type === 'defect')) lines.push(`——${vars.t}は、次に刃を交える時、こちら側に立つだろう。`);
  const joined = patch.chars?.find((c) => c.status === 'ally');
  const join = joined && target?.status !== 'captive' ? charDef(joined.id)?.lines.join : null;
  if (join) lines.push(`「${join}」`);
  if (!won && !selfSovereign && target?.status === 'enemy' && def.scope === 'person') {
    const line = charDef(target.id)?.lines.refuse;
    if (line) lines.push(`${target.name}「${line}」`);
  }
  return { title: `${def.icon} ${def.label}`, narration: lines.join('\n'), patch };
}

const onlyMods = (p: StatePatch): StatePatch => ({
  battleMods: p.battleMods?.filter((m) => m.type !== 'defect'),
  bases: p.bases?.filter((b) => !b.owner).map((b) => ({ id: b.id, addTags: b.addTags, garrison: b.garrison })),
});

function captiveLine(t: CharState, a: CharState, won: boolean, patch: StatePatch) {
  const d = CHAR_DEF[t.id];
  if (patch.chars?.some((c) => c.status === 'ally')) return `牢の鍵が外される音が響く。${t.name}はゆっくりと立ち上がり、${a.name}を見据えた。「${d?.lines.join || 'いいだろう。付き合ってやる。'}」`;
  if (won) return `格子越しの長い話が終わる頃、${t.name}の目から険が少しだけ取れていた。あと一押し、というところか。`;
  return `${t.name}は壁に背を預けたまま、目を閉じた。「${d?.lines.refuse || '断る。'}」`;
}

/** 判定なしの軍議。現状から具体的な助言を返す */
function council(s: GameState, j: Judgement): Resolution {
  const tips: string[] = [];
  const base = j.baseId && s.bases[j.baseId]!.owner !== PLAYER ? j.baseId : defaultEnemyBase(s);
  const here = enemiesAt(s, base);
  const b = s.bases[base]!;
  tips.push(`《${baseName(base)}》の守備兵はおよそ${R(b.garrison / 10) * 10}。${here.length ? `将は${here.map((c) => c.name).join('、')}。` : '将は不在。攻め時です。'}`);
  for (const c of here.slice(0, 2)) {
    const d = charDef(c.id);
    if (d) tips.push(hasTag(c, '弱点看破') ? `${c.name}の弱み——${d.hint}。` : `${c.name}の腹の内は読めません。まず潜入して探らせては。`);
  }
  if (s.food < foodUpkeep(s) * 2) tips.push('食料が足りなくなりそうです。交易か……まあ、略奪という手も。');
  if (s.battleMods.length) tips.push(`次の戦いで発動する作戦が${s.battleMods.length}つあります。消える前に攻めましょう。`);
  else tips.push('正面から当たるのは下策。毒、流言、買収——先に崩してから攻めましょう。');
  if (s.coalition > 0) tips.push('討伐連合を相手に正攻法は無謀です。どこか一勢力と停戦し、綻びを作るべきかと。');
  const speaker = s.chars.melchi?.status === 'ally' ? 'メルキオラ' : '老軍師';
  return { title: '🕯 軍師の助言', narration: `${speaker}が地図に指を置く。\n${tips.map((t) => `・${t}`).join('\n')}`, patch: {} };
}

/* ───── 提案 ───── */

export function suggest(s: GameState, selected?: string | null): Suggestion[] {
  const out: Suggestion[] = [];
  const add = (text: string, tag: string) => { if (!out.some((o) => o.tag === tag || o.text === text)) out.push({ text, tag }); };
  const base = selected && s.bases[selected]!.owner !== PLAYER ? selected : defaultEnemyBase(s);
  const own = s.bases[base]!.owner === PLAYER;
  const bn = baseName(base);
  const caps = Object.values(s.chars).filter((c) => c.status === 'captive');
  if (s.suzerain && s.factions[s.suzerain]?.alive) add(`宗主《${factionName(s.suzerain, s)}》に反旗を翻し、独立を宣言する`, 'independ');
  if (caps.length) { const c = pick(caps); add(`捕虜の${c.name}と酒を酌み交わし、本音を聞き出す`, 'feast'); }
  if (s.food < foodUpkeep(s) * 2) add('夜宴商会の商人から食料を安く買い取る', 'trade');
  if (selected && s.bases[selected]!.owner === PLAYER && s.bases[selected]!.growth < 100) add(`${baseName(selected)}に水路を引き、花の種をまく`, 'cultivate');
  if (!own) {
    const here = enemiesAt(s, base).filter((c) => !c.lord);
    const known = here.find((c) => hasTag(c, '弱点看破'));
    const c = known ?? here[0];
    if (c) {
      const weak = charDef(c.id)?.weak[0];
      const lines: Record<string, string> = {
        bribe: `${c.name}の借金を肩代わりし、金貨で寝返らせる`, negotiate: `${c.name}と密かに会談し、戦う理由を問う`, rescue: `${c.name}の故郷の人質を救出する`,
        disinfo: `味方が裏切るという偽の密告書を${c.name}に掴ませる`, rumor: `${c.name}の醜聞を${bn}に流す`, duel: `${c.name}に一騎打ちの果たし状を送る`, feast: `${c.name}を酒宴に招いて口説き落とす`,
        trade: `${c.name}に裏取引を持ちかける`, seduce: `${c.name}に恋文を送り誘惑する`,
      };
      if (known && weak && lines[weak]) add(lines[weak]!, weak);
      else add(`${bn}へ忍び込み、${c.name}の弱みを探る`, 'infiltrate');
    }
    const pool: [string, string][] = [
      [`${bn}の井戸に毒を盛る`, 'poison'], [`偽伝令を放ち${bn}の兵を同士討ちさせる`, 'disinfo'], [`夜陰に紛れ${bn}の食料庫に火を放つ`, 'arson'],
      [`${bn}の弓兵の弦を切り城門に細工する`, 'sabotage'], [`${bn}の城下に領主の悪評を流す`, 'rumor'], [`${bn}の民を扇動し蜂起させる`, 'revolt'], [`獣道から${bn}の背後に伏兵を回す`, 'raid'],
    ];
    const start = irand(0, pool.length - 1);
    for (let i = 0; i < pool.length && out.length < 3; i++) add(...pool[(start + i) % pool.length]!);
  }
  const quirky: [string, string][] = [
    ['領民に炊き出しを行い、民の声を聞く', 'charity'], ['灰の野を開墾し、村をつくる', 'cultivate'], ['灰に沈んだ魔王軍の遺跡を探索する', 'explore'], ['灰血の陣を描き、悪魔を召喚する', 'ritual'],
    ['巨大な木馬を贈り、中に兵を潜ませる', 'raid'], ['闇賭場でイカサマ勝負に挑む', 'gamble'], ['配下を集めて特訓を行う', 'train'], ['空飛ぶからくり兵器を開発する', 'craft'],
  ];
  add(...pick(quirky));
  while (out.length < 4) add(...pick(quirky));
  return out.slice(0, 4);
}

/* ───── 戦闘中の奇策 ───── */

export const TRICKS: Record<string, { label: string; icon: string; stat: StatKey; dc: number; desc: string }> = {
  demand: { label: '降伏させる', icon: '🏳', stat: 'charm', dc: 12, desc: '敵が弱っているほど成功しやすい' },
  capture: { label: '捕まえる', icon: '🪢', stat: 'might', dc: 10, desc: '倒した時に必ず捕虜にできる' },
  bluff: { label: 'ハッタリ', icon: '🎭', stat: 'wit', dc: 10, desc: '敵が同士討ちする' },
  terrain: { label: '地形を使う', icon: '⛰', stat: 'wit', dc: 10, desc: '敵全員にダメージ' },
  free: { label: '自由行動', icon: '✍', stat: 'wit', dc: 10, desc: '何でも宣言できる' },
};

export function judgeBattleLocal(ctx: BattleTrickContext): BattleJudgement {
  const { battle: b, text } = ctx;
  const foes = b.units.filter((u) => u.side === 'enemy' && !u.out);
  const generals = foes.filter((u) => u.charId);
  const named = foes.find((u) => text.includes(u.name)) ?? null;
  let intent = ctx.trick;
  if (ctx.trick === 'free') {
    if (/降伏|降参|投降/.test(text)) intent = 'demand';
    else if (/捕|縄|生け捕/.test(text)) intent = 'capture';
    else intent = scoreIntents(text)[0]?.id ?? 'other';
  }
  const t = Object.hasOwn(TRICKS, intent) ? TRICKS[intent]! : null;
  const def = t ?? intentDef(intent);
  let dc = def.dc + b.tricks;
  const hp = foes.reduce((a, u) => a + u.troops, 0) / Math.max(1, foes.reduce((a, u) => a + u.maxTroops, 0));
  if (intent === 'demand') dc += hp > 0.7 ? 3 : hp > 0.4 ? 0 : -3;
  const target = named ?? (intent === 'capture' ? generals.sort((x, y) => x.troops / x.maxTroops - y.troops / y.maxTroops)[0] : generals[0]) ?? foes[0] ?? null;
  if (intent === 'capture' && target) dc += target.troops / target.maxTroops > 0.6 ? 2 : -1;
  return {
    stat: def.stat, dc: clamp(dc, 6, 16), bonus: [...text].length >= 20 ? 1 : 0, intent, targetUid: target?.uid ?? null,
    reason: `${t ? t.label : intentDef(intent).label}${intent === 'demand' || intent === 'terrain' ? '' : target ? `：${target.name}` : ''}`,
  };
}

export function resolveBattleLocal(ctx: BattleTrickContext, j: BattleJudgement, dice: DiceInfo): BattleResolution {
  const { battle: b, text } = ctx;
  const actor = b.units.find((u) => u.uid === ctx.actorUid)?.name ?? '灰狼';
  const target = b.units.find((u) => u.uid === j.targetUid);
  const tn = target?.name ?? '敵将';
  const o = dice.outcome;
  const crit = o === 'critical';
  const k = TIER[o];
  const one = (x: Omit<BattleEffect, 'side' | 'scope' | 'target'>): BattleEffect => ({ ...x, side: 'enemy', scope: 'one', target: j.targetUid ?? undefined });
  const all = (x: Omit<BattleEffect, 'side' | 'scope'>): BattleEffect => ({ ...x, side: 'enemy', scope: 'all' });
  const trick = BASE[b.baseId]!.trick;

  if (o === 'fumble') {
    return pick<BattleResolution>([
      { narration: `${actor}の策は、思いきり裏目に出た。味方の陣形が乱れる！`, effects: [{ kind: 'status', side: 'ally', scope: 'front', status: 'stun', value: 1 }] },
      { narration: `${actor}が足を滑らせた。敵陣から歓声が上がり、勢いづいた敵が押し寄せる！`, effects: [{ kind: 'status', side: 'enemy', scope: 'all', status: 'atkUp', value: 2 }] },
      { narration: `仕掛けが手元で暴発した。${actor}の部隊に被害！`, effects: [{ kind: 'damage', side: 'ally', scope: 'one', target: ctx.actorUid, value: 25 }] },
    ]);
  }
  if (o === 'failure') return { narration: pick([`${actor}の策は空を切った。敵はもう身構えている。`, `「見え透いた手だ」。${tn}が鼻で笑う。`, `${actor}の声は、剣戟の音にかき消された。`]), effects: [] };

  switch (j.intent) {
    case 'demand':
      return { narration: crit ? `${actor}の一喝が戦場を貫いた。静寂——そして、次々と武器が地に落ちる音。` : `${actor}の勧告に、敵の隊列が揺らぐ。「もう……十分だ」。旗を下ろす者が現れた。`,
        effects: crit ? [all({ kind: 'surrender', value: 100 })] : [all({ kind: 'surrender', value: o === 'partial' ? 25 : 45 })] };
    case 'capture':
      return { narration: crit ? `${actor}の投げ縄が${tn}の両腕を完璧に縛り上げた！` : `${actor}の縄が${tn}に絡みつく。もう逃げ場はない。`, effects: crit ? [one({ kind: 'mark' }), one({ kind: 'surrender', value: 100 })] : [one({ kind: 'mark' }), one({ kind: 'damage', value: R(16 * k) }), one({ kind: 'status', status: 'defDown', value: 2 })] };
    case 'bluff': case 'disinfo': case 'rumor':
      return { narration: `「後ろを見ろ、援軍だ！」。${actor}の大嘘に敵が一斉に振り返る。${crit ? 'もはや敵陣は、敵味方の区別すらない。' : '隊列に隙が生まれた！'}`, effects: [all({ kind: 'status', status: 'confuse', value: crit ? 2 : 1 }), ...(crit ? [all({ kind: 'damage', value: 12 })] : [])] };
    case 'terrain': case 'flood':
      return { narration: `${actor}が叫ぶ。「今だ！」——${trick}。${crit ? '戦場の形そのものが変わった。' : '敵の悲鳴が土煙に呑まれる。'}`, effects: [all({ kind: 'damage', value: R(18 * k) }), ...(crit ? [all({ kind: 'status', status: 'stun', value: 1 })] : [])] };
    case 'poison':
      return { narration: `${actor}の放った毒煙が、風に乗って敵陣を舐めていく。`, effects: [all({ kind: 'status', status: 'poison', value: crit ? 4 : 3 }), all({ kind: 'damage', value: R(6 * k) })] };
    case 'arson': case 'ritual': case 'craft':
      return { narration: j.intent === 'arson' ? `投げ込まれた火壺が割れ、敵陣が炎に包まれる！` : `${actor}の切り札が炸裂した。空気が裂け、敵の戦列に大穴が開く！`, effects: [all({ kind: 'damage', value: R(12 * k) }), all({ kind: 'status', status: 'burn', value: 2 })] };
    case 'bribe': case 'persuade': case 'seduce': case 'negotiate': case 'feast': {
      const lord = !!target?.lord;
      const canTurn = !!target && !lord && (crit || target.troops / target.maxTroops < 0.55);
      return { narration: canTurn ? `${actor}の言葉に、${tn}の刃が止まった。次の瞬間、その切っ先は——かつての味方に向いていた。` : `${actor}の言葉が${tn}の手を鈍らせる。戦場で迷えば、それだけで致命的だ。`,
        effects: canTurn ? [one({ kind: 'defect' })] : [one({ kind: 'status', status: 'stun', value: crit ? 2 : 1 }), one({ kind: 'status', status: 'atkDown', value: 3 })],
        ...(j.intent === 'bribe' ? { patch: { resources: { gold: -40 } } } : {}) };
    }
    case 'threaten': case 'surrender':
      return { narration: `${actor}の殺気に、敵兵の膝が笑い始めた。${crit ? '背を向けて逃げ出す者が続出する！' : ''}`, effects: [all({ kind: 'status', status: 'atkDown', value: 3 }), ...(crit ? [all({ kind: 'surrender', value: 35 })] : [all({ kind: 'damage', value: R(7 * k) })])] };
    case 'assassinate': case 'duel': case 'kidnap':
      return { narration: `乱戦の只中を、${actor}が一直線に駆け抜けた。狙いはただ一人、${tn}！`, effects: [one({ kind: 'damage', value: R(38 * k) }), ...(j.intent === 'kidnap' ? [one({ kind: 'mark' })] : [])] };
    case 'raid': case 'sabotage':
      return { narration: `${actor}の別働隊が敵の背後に現れた。無防備な後衛が悲鳴を上げる！`, effects: [{ kind: 'damage', side: 'enemy', scope: 'back', value: R(24 * k) }] };
    case 'pray': case 'charity':
      return { narration: `${actor}の祈りに応えるように、味方の傷が塞がっていく。`, effects: [{ kind: 'heal', side: 'ally', scope: 'all', value: R(18 * k) }] };
    case 'recruit': case 'train': case 'fortify':
      return { narration: `${actor}の檄が飛ぶ。灰狼衆の目に、火が灯った！`, effects: [{ kind: 'status', side: 'ally', scope: 'all', status: 'atkUp', value: 3 }, { kind: 'status', side: 'ally', scope: 'all', status: 'defUp', value: 3 }] };
    default:
      return { narration: `${actor}の繰り出した「${keyPhrase(text)}」に、敵も味方も一瞬動きを止めた。——先に動いたのは、${actor}だった！`, effects: [all({ kind: 'damage', value: R(12 * k) }), one({ kind: 'status', status: 'stun', value: 1 }), ...(crit ? [all({ kind: 'status', status: 'confuse', value: 1 })] : [])] };
  }
}

export const localGM: GameMaster = {
  async judge(ctx) { return interpret(ctx); },
  async resolve(ctx, j, dice) { return resolveLocal(ctx, j, dice); },
  async judgeBattle(ctx) { return judgeBattleLocal(ctx); },
  async resolveBattle(ctx, j, dice) { return resolveBattleLocal(ctx, j, dice); },
};

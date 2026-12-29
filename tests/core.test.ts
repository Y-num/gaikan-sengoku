import { afterEach, describe, expect, it } from 'vitest';
import { applyStatePatch } from '../src/core/patch';
import { newGame, basesOf } from '../src/core/state';
import { judgeRoll } from '../src/core/dice';
import { mulberry32, setRandom } from '../src/core/rng';
import { interpret, resolveLocal } from '../src/gm/localGM';
import { INTENTS } from '../src/data/intents';
import { extractJson } from '../src/gm/providers';
import { act, applyIntro, applyTrick, chooseAction, createBattle, currentUnit, legalTargets } from '../src/core/battle';
import { rollFor } from '../src/core/actions';
import { BODIES, BOSSES, HEADS, CHARACTER_SPRITES, BASE_ICONS, MAP_TILES, TILE_DECOR } from '../src/data/sprites';
import { CHARACTERS } from '../src/data/characters';
import { SKILLS } from '../src/data/skills';
import { BASES, BASE } from '../src/data/bases';
import type { GameState } from '../src/core/types';

afterEach(() => setRandom(null));

function sane(s: GameState) {
  for (const k of ['gold', 'food', 'troops', 'ap', 'karma'] as const) expect(Number.isFinite(s[k])).toBe(true);
  expect(s.karma).toBeGreaterThanOrEqual(-100); expect(s.karma).toBeLessThanOrEqual(100);
  for (const c of Object.values(s.chars)) {
    expect(c.troops).toBeGreaterThanOrEqual(0); expect(c.troops).toBeLessThanOrEqual(c.maxTroops);
    for (const v of [c.loyalty, c.fear, c.affection]) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(100); }
  }
  for (const b of Object.values(s.bases)) { expect(b.garrison).toBeGreaterThanOrEqual(0); expect(s.factions[b.owner]).toBeTruthy(); }
  expect(s.formation).toHaveLength(6);
}

describe('applyStatePatch', () => {
  it('どんな入力でも例外を出さず、元の state を変えない', () => {
    const s = newGame();
    const before = JSON.stringify(s);
    const junk: unknown[] = [null, undefined, 1, 'x', [], {}, { resources: 'a', bases: 5, chars: [null, 3, { id: '__proto__' }, { id: 'constructor', loyalty: 5 }], factions: { id: 'coffin', relation: 'NaN' } },
      { resources: { gold: Infinity, food: '-99999', troops: {}, ap: 1e99 }, battleMods: [{ type: 'defect' }, { type: 'nuke' }, { type: 'disable_class' }], items: { add: [null, 3, {}, 'ただの紐'] } },
      { newChars: [{ name: 'A', cls: 'god', stats: { might: 999 } }], reputation: [], title: { a: 1 } }];
    for (const j of junk) sane(applyStatePatch(s, j).state);
    expect(JSON.stringify(s)).toBe(before);
  });
  it('ランダムな壊れたパッチの連打に耐える', () => {
    const r = mulberry32(7); setRandom(r);
    const vals = [null, -1e9, 1e9, 'coffin', 'fort', '灰狼砦', 'noa', 'crow', 'ally', 'dead', 'war', 'vassal', [], {}, true, '', '💀'.repeat(50), 12, -30];
    const v = () => vals[Math.floor(r() * vals.length)];
    let s = newGame();
    for (let i = 0; i < 1500; i++) {
      s = applyStatePatch(s, {
        resources: { gold: v(), food: v(), troops: v(), ap: v(), karma: v() }, bases: [{ id: v(), owner: v(), garrison: v(), defense: v(), addTags: [v(), v()], removeTags: v() }],
        chars: [{ id: v(), status: v(), faction: v(), loyalty: v(), fear: v(), troops: v(), maxTroops: v(), stats: { might: v() }, addTags: v(), baseId: v() }], newChars: [{ name: v(), cls: v() }],
        factions: [{ id: v(), relation: v(), stance: v() }], reputation: { hero: v(), tyrant: v() }, title: v(), items: { add: [{ name: v(), kind: v() }], remove: v() },
        battleMods: [{ type: 'defect', charId: v() }, { type: 'poison', value: v(), baseId: v() }],
      }).state;
      sane(s);
      expect(basesOf(s, 'wolf').length).toBeGreaterThan(0);
      expect(s.chars.noa!.status).toBe('ally');
    }
  });
  it('日本語名でも対象を解決し、1手で奪える拠点は1つまで', () => {
    const { state, rejected } = applyStatePatch(newGame(), { bases: [{ id: '霧の渡し', owner: '灰狼衆' }, { id: 'port', owner: 'wolf' }] });
    expect(state.bases.ferry!.owner).toBe('wolf'); expect(state.bases.port!.owner).toBe('banquet'); expect(rejected).toContain('bases.owner');
  });
});

describe('ダイス', () => {
  it('ゾロ目が目標値より優先される', () => {
    expect(judgeRoll(6, 6, 0, 99)).toBe('critical'); expect(judgeRoll(1, 1, 50, 2)).toBe('fumble');
    expect(judgeRoll(3, 4, 2, 9)).toBe('success'); expect(judgeRoll(3, 4, 1, 9)).toBe('partial'); expect(judgeRoll(3, 4, 0, 9)).toBe('failure');
  });
});

describe('擬似GMの解釈', () => {
  const cases: [string, string, Partial<{ baseId: string; charId: string; factionId: string; actorId: string }>][] = [
    ['ツバメに骨鉱山の井戸へ毒を盛らせる', 'poison', { baseId: 'mine', actorId: 'tsubame' }],
    ['偽伝令を放って赤土の関の兵を同士討ちさせる', 'disinfo', { baseId: 'gate' }],
    ['クロウの借金を肩代わりして買収する', 'bribe', { charId: 'crow' }],
    ['夜宴港の倉庫に火を放つ', 'arson', { baseId: 'port' }],
    ['ミレイユに一騎打ちを申し込む', 'duel', { charId: 'mireille' }],
    ['蒼牙の民と同盟を結びたいので使者を送る', 'negotiate', { factionId: 'fang' }],
    ['シグレを色仕掛けで籠絡する', 'seduce', { charId: 'shigure' }],
    ['城下で聖女の悪い噂を流す', 'rumor', { charId: 'ignacia' }],
    ['難民に炊き出しをする', 'charity', { baseId: 'fort' }],
    ['バルタザルを暗殺する', 'assassinate', { charId: 'balthazar' }],
    ['悪魔を召喚する', 'ritual', {}],
    ['全裸でカバディを始める', 'other', {}],
  ];
  it.each(cases)('%s → %s', (text, intent, want) => {
    const j = interpret({ state: newGame(), text });
    expect(j.intent).toBe(intent); expect(j).toMatchObject(want);
  });
  it('全意図×全結果で、有効なパッチと埋まったナレーションを返す', () => {
    setRandom(mulberry32(3));
    const targets = [undefined, 'crow', 'gardrik', 'mireille'];
    for (const i of [...INTENTS.map((x) => x.id), 'other']) for (const outcome of ['critical', 'success', 'partial', 'failure', 'fumble'] as const) for (const t of targets) for (const cap of [false, true]) {
      const s = newGame();
      if (cap && t) s.chars[t]!.status = 'captive';
      const ctx = { state: s, text: 'とにかくやってみる', tag: i, charId: t };
      const j = interpret(ctx);
      if (i !== 'other') expect(j.intent).toBe(i);
      const r = resolveLocal(ctx, j, { ...rollFor(s, j), outcome });
      expect(r.narration).not.toMatch(/\{\w\}|undefined|NaN/); expect(r.narration.length).toBeGreaterThan(8);
      const res = applyStatePatch(s, r.patch);
      sane(res.state);
      const bad = res.rejected.filter((x) => x !== 'factions.stance');
      expect(bad, `${i}/${outcome}/${t}: ${JSON.stringify(r.patch)}`).toEqual([]);
      if (outcome === 'critical' && !cap) expect(res.badges.length).toBeGreaterThan(0);
    }
  });
});

describe('LLM 応答の抽出', () => {
  it('前置き・フェンス・末尾カンマ・+符号に耐える', () => {
    expect(extractJson('了解！\n```json\n{"a":{"b":+3,},"c":"}{",}\n```')).toEqual({ a: { b: 3 }, c: '}{' });
    expect(extractJson('{壊れ} {"ok":1}')).toEqual({ ok: 1 });
    expect(extractJson('なし')).toBeNull();
  });
});

describe('戦闘', () => {
  it('工作が開幕に反映される', () => {
    setRandom(mulberry32(5));
    const s = applyStatePatch(newGame(), { battleMods: [{ type: 'poison', value: 30, baseId: 'ferry' }, { type: 'defect', charId: 'crow' }, { type: 'first_strike', baseId: 'ferry' }, { type: 'weaken', value: 20, baseId: 'castle' }] }).state;
    const b = createBattle(s, 'ferry', 'attack');
    const before = b.units.filter((u) => u.side === 'enemy' && !u.charId).reduce((a, u) => a + u.troops, 0);
    applyIntro(b);
    expect(b.units.find((u) => u.charId === 'crow')!.side).toBe('ally');
    expect(b.units.filter((u) => u.side === 'enemy').reduce((a, u) => a + u.troops, 0)).toBeLessThan(before * 0.75);
    expect(b.order.every((id) => b.units.find((u) => u.uid === id)!.side === 'ally')).toBe(true);
    expect(s.battleMods).toHaveLength(1);
  });
  it('前衛がいる限り近接は後衛に届かない', () => {
    const s = newGame(); const b = createBattle(s, 'mine', 'attack');
    const noa = b.units.find((u) => u.charId === 'noa')!;
    expect(legalTargets(b, noa).every((u) => u.slot < 3)).toBe(true);
    expect(legalTargets(b, b.units.find((u) => u.charId === 'melchi')!).some((u) => u.slot >= 3)).toBe(true);
  });
  it('必ず決着し、不正な effects でも落ちない', () => {
    setRandom(mulberry32(11));
    for (let n = 0; n < 80; n++) {
      const s = newGame(); const b = createBattle(s, BASES[1 + (n % 7)]!.id, 'attack'); applyIntro(b);
      let i = 0;
      while (!b.result && i++ < 600) {
        if (i % 13 === 0) applyTrick(b, [null, 5, { kind: 'x' }, { kind: 'damage', side: 'enemy', scope: 'all', value: 'NaN' }, { kind: 'status', status: '__proto__' }, { kind: 'defect', side: 'enemy', scope: 'one' }]);
        else act(b, chooseAction(b));
        if (!b.result) expect(currentUnit(b)).toBeTruthy();
      }
      expect(b.result).toBeTruthy();
    }
  });
});

describe('データ整合性', () => {
  it('ドット絵の寸法と参照先が正しい', () => {
    for (const [k, h] of Object.entries(HEADS)) { expect(h, k).toHaveLength(10); h.forEach((r) => expect(r.length, `${k}:${r}`).toBe(7)); }
    for (const [k, h] of Object.entries(BODIES)) { expect(h, k).toHaveLength(9); h.forEach((r) => expect(r.length, `${k}:${r}`).toBe(7)); }
    for (const [k, h] of Object.entries(BOSSES)) { expect(h, k).toHaveLength(24); h.forEach((r) => expect(r.length, `${k}:${r}`).toBe(12)); }
    for (const [k, h] of Object.entries(BASE_ICONS)) h.forEach((r) => expect(r.length, `${k}:${r}`).toBe(8));
    for (const [k, h] of Object.entries(TILE_DECOR)) h.forEach((r) => expect(r.length, `${k}:${r}`).toBe(12));
    expect(MAP_TILES).toHaveLength(10); MAP_TILES.forEach((r) => expect(r.length).toBe(15));
    for (const c of CHARACTERS) { expect(CHARACTER_SPRITES[c.id], c.id).toBeTruthy(); c.skills.forEach((k) => expect(SKILLS[k], k).toBeTruthy()); expect(BASE[c.baseId]).toBeTruthy(); }
    for (const b of BASES) for (const l of b.links) expect(BASE[l]!.links).toContain(b.id);
  });
});

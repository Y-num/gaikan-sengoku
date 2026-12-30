import { afterEach, describe, expect, it } from 'vitest';
import { applyStatePatch } from '../src/core/patch';
import { newGame, basesOf } from '../src/core/state';
import { judgeRoll } from '../src/core/dice';
import { mulberry32, setRandom } from '../src/core/rng';
import { interpret, resolveLocal } from '../src/gm/localGM';
import { INTENTS } from '../src/data/intents';
import { extractJson } from '../src/gm/providers';
import { act, applyIntro, applyTrick, chooseAction, createBattle, currentUnit, legalTargets } from '../src/core/battle';
import { applyResolution, rollFor } from '../src/core/actions';
import { reviveState } from '../src/core/save';
import { COMMANDS, endTurn } from '../src/core/strategy';
import { addGrowth, dailyGrowth, growthBonus, stageOf, toNext } from '../src/core/growth';
import { EVENTS } from '../src/data/events';
import { EVENT_CAST } from '../src/data/eventCast';
import type { Mesh } from 'three';
import { FIGURES, FIGURE_CLASSES, figure } from '../src/three/figures';
import { RANK, pawnGeometry } from '../src/three/pawn';
import { CLASSES } from '../src/data/classes';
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

describe('政治・独立・自由行動', () => {
  it('「独立する」で旧家と袂を分かち、新勢力として実際に独立する（ファンブルでも成立）', () => {
    let s = newGame();
    const ctx = { state: s, text: '「黒狼党」として独立する', selectedBase: 'ferry' };
    const j = interpret(ctx);
    expect(j.intent).toBe('independ');
    const dice = { ...rollFor(s, j), outcome: 'fumble' as const };
    s = applyResolution(s, ctx.text, j, dice, resolveLocal(ctx, j, dice), 'ferry');
    sane(s);
    expect(s.factions.wolf!.name).toBe('黒狼党');
    expect(s.bases.ferry!.owner).toBe('wolf');
    expect(s.bases.fort!.owner).not.toBe('wolf');
    expect(s.factions[s.bases.fort!.owner]!.name).toBe('旧灰狼衆');
  });

  it('他勢力への臣従と、臣従からの独立が一貫して機能する', () => {
    let s = newGame();
    const subCtx = { state: s, text: '鉄棺帝国に臣従する' };
    const j1 = interpret(subCtx);
    expect(j1.intent).toBe('submit');
    s = applyResolution(s, subCtx.text, j1, { ...rollFor(s, j1), outcome: 'success' }, resolveLocal(subCtx, j1, { ...rollFor(s, j1), outcome: 'success' }));
    expect(s.suzerain).toBe('coffin');
    expect(s.factions.coffin!.stance).toBe('truce');

    s = endTurn(s);
    expect(s.suzerain).toBe('coffin');

    const indCtx = { state: s, text: '独立する' };
    const j2 = interpret(indCtx);
    expect(j2.intent).toBe('independ');
    s = applyResolution(s, indCtx.text, j2, { ...rollFor(s, j2), outcome: 'failure' }, resolveLocal(indCtx, j2, { ...rollFor(s, j2), outcome: 'failure' }));
    expect(s.suzerain).toBeNull();
    expect(s.factions.coffin!.stance).toBe('war');
  });

  it('敵将・味方武将の独立工作や追放・割譲・改名・引退が宣言どおり反映される', () => {
    let s = newGame();
    // 敵将を独立させる
    const c1 = { state: s, text: 'ブリュンナを鉄棺帝国から独立させる' };
    const j1 = interpret(c1);
    expect(j1.intent).toBe('independ');
    s = applyResolution(s, c1.text, j1, { ...rollFor(s, j1), outcome: 'success' }, resolveLocal(c1, j1, { ...rollFor(s, j1), outcome: 'success' }));
    const mineOwner = s.bases.mine!.owner;
    expect(mineOwner).toMatch(/^ind\d+$/);
    expect(s.chars.brunna!.faction).toBe(mineOwner);
    expect(s.chars.brunna!.lord).toBe(true);

    // セーブ＆ロードで動的勢力が維持される
    const revived = reviveState(JSON.parse(JSON.stringify(s)))!;
    expect(revived.factions[mineOwner]?.name).toBe(s.factions[mineOwner]?.name);
    expect(revived.bases.mine!.owner).toBe(mineOwner);

    // 味方の追放
    const c2 = { state: s, text: 'ツバメを追放する' };
    const j2 = interpret(c2);
    expect(j2.noRoll).toBe(true);
    s = applyResolution(s, c2.text, j2, null, resolveLocal(c2, j2, null));
    expect(s.chars.tsubame!.status).not.toBe('ally');

    // 国号変更
    const c3 = { state: s, text: '勢力名を「大悪狼衆」に変える' };
    const j3 = interpret(c3);
    s = applyResolution(s, c3.text, j3, null, resolveLocal(c3, j3, null));
    expect(s.factions.wolf!.name).toBe('大悪狼衆');

    // 引退
    const c4 = { state: s, text: '引退する' };
    const j4 = interpret(c4);
    s = applyResolution(s, c4.text, j4, null, resolveLocal(c4, j4, null));
    expect(s.ending).toBe('retired');
    expect(s.customEnding?.title).toBeTruthy();
  });
});

describe('データ整合性', () => {
  it('全武将と、勢力×兵種の全組み合わせに立体の駒があり、参照先が正しい', () => {
    for (const c of CHARACTERS) {
      expect(FIGURES[c.id], c.id).toBeTruthy();
      c.skills.forEach((k) => expect(SKILLS[k], k).toBeTruthy());
      expect(BASE[c.baseId]).toBeTruthy();
    }
    for (const cls of Object.keys(CLASSES)) expect(FIGURE_CLASSES).toContain(cls);
    const factions = ['wolf', 'coffin', 'crimson', 'banquet', 'fang', 'ind1'];
    const keys = [...Object.keys(FIGURES), ...FIGURE_CLASSES.flatMap((c) => [`class:${c}`, ...factions.map((f) => `mob:${f}:${c}`)])];
    for (const k of keys) {
      const g = figure(k, '#3f6ea3'); let tris = 0;
      g.traverse((o) => { const m = o as Mesh; if (!m.isMesh) return; const p = m.geometry.attributes.position!.array; tris += p.length / 9; expect(p.every((v) => Number.isFinite(v) && Math.abs(v) < 3), k).toBe(true); });
      expect(tris, k).toBeGreaterThan(2000); expect(tris, k).toBeLessThan(60000);
    }
    for (const f of factions) for (const c of FIGURE_CLASSES) expect(pawnGeometry(f, c, '#3f6ea3').attributes.position!.count * RANK.length / 3, `${f}:${c}`).toBeLessThan(24000);
  });
  it('すべてのイベントに、実在する駒が割り当てられている', () => {
    for (const e of EVENTS) { expect(EVENT_CAST[e.id], e.id).toBeTruthy(); for (const k of EVENT_CAST[e.id]!) { const m = k.split(':'); expect(m[0] === 'mob' ? (FIGURE_CLASSES as string[]).includes(m[2]!) : !!FIGURES[k], k).toBe(true); } }
  });
  it('拠点のつながりは双方向', () => {
    for (const b of BASES) for (const l of b.links) expect(BASE[l]!.links).toContain(b.id);
  });
});

describe('国の育ち', () => {
  it('段階・収入の上乗せ・次までの残りが正しい', () => {
    expect([0, 19, 20, 59, 80, 100].map(stageOf)).toEqual([0, 0, 1, 2, 4, 4]);
    expect(growthBonus(0)).toBe(0); expect(growthBonus(100)).toBe(32);
    expect(toNext(24)).toBe(16); expect(toNext(80)).toBe(0);
  });
  it('味方の島は毎朝育ち、火事や毒の間は枯れる。0〜100を超えない', () => {
    const from = newGame().bases.fort!.growth; const s = endTurn(newGame()); const fort = s.bases.fort!; expect(fort.growth).toBeGreaterThan(from);
    fort.tags = [{ name: '炎上', ttl: 9 }, { name: '毒汚染', ttl: 9 }]; expect(dailyGrowth(s, fort)).toBe(-12);
    fort.growth = 3; addGrowth(fort, -50); expect(fort.growth).toBe(0); addGrowth(fort, 500); expect(fort.growth).toBe(100);
  });
  it('「島を育てる」は選んだ自分の島に効き、敵の島を選んでいたら自分の島に回す', () => {
    const s = newGame(); const grow = COMMANDS.find((c) => c.id === 'grow')!; const was = { fort: s.bases.fort!.growth, castle: s.bases.castle!.growth };
    const next = applyStatePatch(s, grow.run(s, 'castle').patch).state; expect(next.bases.castle!.growth).toBe(was.castle); expect(next.bases.fort!.growth).toBe(was.fort + 16);
  });
  it('育った島ほど朝の収入が多い', () => {
    const income = (g: number) => { setRandom(mulberry32(5)); const s = newGame(); s.bases.fort!.growth = g; return endTurn(s).gold - s.gold; };
    expect(income(90)).toBeGreaterThan(income(5));
  });
  it('花を植える・水路を引く、は国を育てる作戦として伝わる', () => {
    for (const text of ['灰狼砦に花を植える', '水路を引いて畑を開墾する']) expect(interpret({ state: newGame(), text }).intent).toBe('cultivate');
  });
  it('育ちのない昔の記録は、島ごとの初期値で補う。壊れた値は0〜100に直す', () => {
    const old = JSON.parse(JSON.stringify(newGame())); delete old.bases.port.growth; old.bases.mine.growth = 999;
    const s = reviveState(old)!; expect(s.bases.port!.growth).toBe(BASE.port!.growth); expect(s.bases.mine!.growth).toBe(100);
  });
  it('GMの出力で育ちを動かしても、範囲に収まる', () => {
    const s = newGame(); s.bases.fort!.growth = 95; expect(applyStatePatch(s, { bases: [{ id: 'fort', growth: 9999 }] }).state.bases.fort!.growth).toBe(100);
  });
});

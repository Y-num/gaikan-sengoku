import { describe, expect, it } from 'vitest';
import { join, newGame, price, reap, revive } from '../src/saga/game';
import { blankDark, darkMods, darkOf, gemPts, heatOf, isGlass, lifeOf, payGems } from '../src/saga/dark';
import { LORES, PINS, absorb, beginRite, build, catchGem, display, feed, feedCap, gemBar, gemRate, loreLack, nextLore, openTown, pinChecks, pinLack, pinTown, research, riteLack, riteNeeds, sellSoul, sizeOf, stepRite, wake } from '../src/saga/gem';
import { adult, homesOf, kinOf, type Kin } from '../src/saga/kin';
import { actBar, actsFor, bondOf, doAct, mateOf, mine, readAsk, strollers, takeHome, tieOf, waysInto } from '../src/saga/life';
import { readBrew } from '../src/saga/alchemy';
import { ELEMS } from '../src/saga/kinds';
import { sheetOf } from '../src/saga/grow';
import { emerge, plunge } from '../src/saga/run';
import { TOWN_IDS } from '../src/saga/wares';
import { FOLKS } from '../src/saga/folk';
import type { Fighter, Game } from '../src/saga/types';

/** 何でもできるだけの物を持たせた記録 */
function rich(): Game {
  const g = newGame('noa'); join(g, 'garm'); join(g, 'tsubame'); g.gold = 9e6; for (const e of ELEMS) g.lab.motes[e] = 99; for (const k of Object.keys(g.bag) as (keyof Game['bag'])[]) g.bag[k] = 99;
  const d = darkOf(g); d.lore = 5; d.gems.k = 900; d.plant = { furnace: 5, vat: 3, still: 3, cellar: 3, case: 3 }; d.base = g.at; lifeOf(g).homes[g.at] = { hh: 9, by: 'empty' }; return g;
}
const all = (g: Game, at = g.at) => homesOf(g, at).flatMap((h) => h.kin); const refill = (g: Game) => { for (const e of ELEMS) g.lab.motes[e] = 99; };
const grown = (g: Game) => all(g).find(adult)!; const foe = (o: Partial<Fighter>) => ({ ref: 'wolf', hp: 10, max: 100, rank: 2, boss: false, ail: {}, ...o }) as Fighter;
/** 1人を結晶にしきる */
function make(g: Game, id: string) { expect(beginRite(g, id, 'good').ok).toBe(true); for (let i = 0; i < 9 && g.dark!.rite; i++) { if (g.dark!.rite.did >= 2) g.day += 1; stepRite(g, 'good'); } expect(g.dark!.rite).toBe(null); refill(g); }

describe('魔物を結晶にする', () => {
  it('書を読み解くまでは使えず、人の姿の敵は「人の器」から、人の主はいつまでも結晶にならない', () => {
    const g = newGame('noa'); const m = g.members.noa!; expect(gemBar(g, foe({}))).not.toBe(null); expect(gemRate(g, m, foe({}))).toBe(0); const d = darkOf(g); d.lore = 1; expect(gemBar(g, foe({}))).toBe(null); expect(gemBar(g, foe({ ref: 'zealot' }))).not.toBe(null); expect(gemBar(g, foe({ ref: 'B:bear', boss: true }))).not.toBe(null);
    d.lore = 5; expect(gemBar(g, foe({ ref: 'zealot' }))).toBe(null); expect(gemBar(g, foe({ ref: 'B:bear', boss: true }))).toBe(null); expect(gemBar(g, foe({ ref: 'B:bear', boss: true, hp: 90 }))).not.toBe(null); expect(gemBar(g, foe({ ref: 'B:crow', boss: true }))).not.toBe(null);
  });
  it('弱っているほど結晶になりやすく、強い相手ほど大きい', () => { const g = newGame('noa'); darkOf(g).lore = 1; const m = g.members.noa!; expect(gemRate(g, m, foe({ hp: 5 }))).toBeGreaterThan(gemRate(g, m, foe({ hp: 95 })) + 0.3); expect(sizeOf(foe({ rank: 1 }))).toBe('s'); expect(sizeOf(foe({ rank: 5 }))).toBe('l'); expect(sizeOf(foe({ boss: true }))).toBe('k'); catchGem(g, foe({ rank: 3 })); expect(g.dark!.gems.m).toBe(1); expect(g.dark!.n.gem).toBe(1); });
  it('重さで払うと、余りが小さな結晶でもどる', () => { for (const n of [1, 2, 5, 7, 11, 23, 24, 30, 41]) { const g = { dark: { ...blankDark(), gems: { s: 2, m: 3, l: 1, k: 1 } } }; const was = gemPts(g); expect(payGems(g, n)).toBe(true); expect(gemPts(g)).toBe(was - n); expect(Object.values(g.dark.gems).every((x) => x >= 0)).toBe(true); } const g = { dark: { ...blankDark(), gems: { s: 1, m: 0, l: 0, k: 0 } } }; expect(payGems(g, 2)).toBe(false); expect(gemPts(g)).toBe(1); });
  it('迷宮で手に入れた結晶は持ち帰り、街で人を結晶にする術は持ちこめない', () => { const g = rich(); const was = g.dark!.gems.m; const r = plunge(g, [], 1); expect(r.dark!.lore).toBe(3); expect(riteLack(r, 'garm')).not.toBe(null); catchGem(r, foe({ rank: 3 })); const e = emerge(r, false); expect(e.g.dark!.gems.m).toBe(was + 1); expect(e.g.dark!.plant.furnace).toBe(5); });
});
describe('研究と使い道', () => {
  it('塔で「結晶」と書くと、結晶の術の釜が開く', () => { expect(readBrew('魔物を結晶に変えたい')).toEqual({ t: 'gem' }); expect(readBrew('街をテラリウムにする')).toEqual({ t: 'gem' }); expect(readBrew('火の魔法をつくる')).toBe(null); });
  it('位も使いこみも要り、しくじると手がかりが残る', () => {
    const g = newGame('noa'); g.gold = 9999; refill(g); expect(loreLack(g)).not.toBe(null); g.members.noa!.tower = { id: 'crimson' as never, rank: 3, pts: 999 }; g.members.noa!.tower.id = 'flame' as never; const d = darkOf(g); d.n.brew = 4; expect(loreLack(g)).toBe(null);
    const gold = g.gold; expect(research(g, 'miss').ok).toBe(false); expect(d.tries).toBe(1); expect(g.gold).toBeLessThan(gold); refill(g); expect(research(g, 'good').ok).toBe(true); expect(d.lore).toBe(1); expect(loreLack(g)).not.toBe(null);
  });
  it('人を結晶にするには、魔物を40も結晶にし、主も2つ、炉と地下室がいる', () => { const x = LORES[2]!; expect(x.need.gem).toBeGreaterThanOrEqual(40); expect(x.need.king).toBeGreaterThanOrEqual(2); expect(x.plant!.cellar).toBe(1); const g = rich(); g.dark!.lore = 2; expect(nextLore(g)).toBe(x); expect(riteLack(g, 'garm')).toBe('人の器がいる'); });
  it('取りこむほど強くなるが、回数にかぎりがある', () => { const g = rich(); const m = g.members.noa!; const was = sheetOf(m).stats.str; for (let i = 0; i < 99; i++) feed(g, 'noa', 'str'); expect(m.gem!.n).toBe(feedCap(g)); expect(sheetOf(m).stats.str).toBe(was + feedCap(g) * 2); });
  it('施設は、工房のある街で、素材と結晶を払って建てる', () => { const g = rich(); g.dark!.plant.furnace = 0; const pts = gemPts(g); expect(build(g, 'furnace').ok).toBe(true); expect(gemPts(g)).toBeLessThan(pts); expect(build(g, 'vat').ok).toBe(false); g.dark!.base = null; expect(build(g, 'furnace').ok).toBe(false); });
});
describe('人を結晶にする', () => {
  it('主人公と子どもは、どうやっても結晶にできない', () => { const g = rich(); expect(riteLack(g, g.hero)).not.toBe(null); for (const at of TOWN_IDS) { g.at = at; for (const k of all(g)) if (!adult(k)) { expect(riteLack(g, k.id)).not.toBe(null); expect(beginRite(g, k.id, 'great').ok).toBe(false); } } expect(g.dark!.souls.length).toBe(0); });
  it('仲間は隊からいなくなり、物語で再び加わることもない。使うまでは、もとに戻せる', () => {
    const g = rich(); make(g, 'garm'); expect(g.members.garm).toBeUndefined(); expect(g.party).not.toContain('garm'); expect(join(g, 'garm')).toBe(false); const s = g.dark!.souls[0]!; expect(s.member?.id).toBe('garm');
    const r = revive(JSON.parse(JSON.stringify(g)))!; expect(r.members.garm).toBeUndefined(); expect(r.dark!.souls[0]!.member?.id).toBe('garm'); expect(wake(r, 'garm').ok).toBe(true); expect(r.members.garm!.hp).toBeGreaterThan(0); expect(r.party).toContain('garm'); expect(r.dark!.gone).toEqual([]);
  });
  it('取りこむと強くなり、もう戻らない', () => { const g = rich(); make(g, 'garm'); const was = sheetOf(g.members.noa!).max; expect(absorb(g, 'garm', 'noa').ok).toBe(true); expect(sheetOf(g.members.noa!).max).toBeGreaterThan(was); expect(wake(g, 'garm').ok).toBe(false); expect(join(g, 'garm')).toBe(false); });
  it('つくるほど重くなり、1日に進む数にも限りがある', () => { const g = rich(); const a = riteNeeds(g)[2]![2]; const k = grown(g); make(g, k.id); expect(riteNeeds(g)[2]![2]).toBeGreaterThan(a); g.dark!.lore = 3; expect(beginRite(g, 'garm', 'good').ok).toBe(true); expect(stepRite(g, 'good').ok).toBe(false); g.day += 1; expect(stepRite(g, 'good').ok).toBe(true); expect(stepRite(g, 'good').ok).toBe(false); });
  it('大しくじりで逃げられ、悪名が立つ', () => { const g = rich(); const k = grown(g); expect(beginRite(g, k.id, 'bomb').ok).toBe(false); expect(g.dark!.rite).toBe(null); expect(heatOf(g, g.at)).toBeGreaterThan(0); });
  it('町の人は家からいなくなり、家族がそれを口にする。飾ると全員が強くなる', () => {
    const g = rich(); const k = all(g).find((x) => adult(x) && homesOf(g, g.at)[x.hh]!.kin.length > 1)!; make(g, k.id); expect(tieOf(g, k.id).st).toBe('soul'); expect(strollers(g).some((x) => x.id === k.id)).toBe(false); const was = darkMods(g).length; expect(display(g, k.id).ok).toBe(true); expect(darkMods(g).length).toBe(was + 1);
    const o = homesOf(g, g.at)[k.hh]!.kin.find((x) => x !== k)!; expect(doAct(g, o, 'talk').lines.join()).toContain(k.name); const gold = g.gold; expect(sellSoul(g, k.id).ok).toBe(true); expect(g.gold).toBeGreaterThan(gold); expect(darkMods(g).length).toBe(was);
  });
});
describe('街を結晶にする', () => {
  it('4本の楔と閉じる儀をへて結晶になり、旅は続けられ、もとにも戻せる', () => {
    const g = rich(); const at = g.at; for (let i = 0; i < PINS.length; i++) { expect(pinLack(g)).toBe(null); expect(pinTown(g, ['good']).ok).toBe(true); expect(pinLack(g)).not.toBe(null); g.day += 1; refill(g); } expect(pinChecks(g).length).toBe(3); expect(pinTown(g, ['good', 'good', 'great']).ok).toBe(true); expect(isGlass(g, at)).toBe(true); expect(actBar(g, grown(g), 'talk')).not.toBe(null);
    const r = revive(JSON.parse(JSON.stringify(g)))!; expect(isGlass(r, at)).toBe(true); const was = r.dark!.gems.m; reap(r, 1, { n: () => 0, wins: 0, lv: 0, early: false, hale: false, wide: false }, 1); expect(r.dark!.gems.m).toBeGreaterThan(was); expect(openTown(r).ok).toBe(true); expect(isGlass(r, at)).toBe(false); expect(heatOf(r, at)).toBeGreaterThan(50);
  });
  it('しくじると楔がぬける', () => { const g = rich(); g.dark!.pins[g.at] = 4; expect(pinTown(g, ['good', 'miss']).ok).toBe(false); expect(g.dark!.pins[g.at]).toBe(3); });
});
describe('町の人の暮らし', () => {
  it('どの街にも、話せる3人・店主・鍛冶師の家があり、名前は重ならず、顔ぶれはいつ見ても同じ', () => { for (const seed of ['a', 'bb', '1234567']) for (const at of TOWN_IDS) { const g = { seed }; const l = homesOf(g, at); const names = l.flatMap((h) => h.kin.map((k) => k.name)); expect(new Set(names).size).toBe(names.length); expect(Object.values(FOLKS).filter((f) => f.at === at).every((f) => l.some((h) => h.kin.some((k) => k.folk === f.id)))).toBe(true); expect(l.some((h) => h.kin.some((k) => k.post === 'shop'))).toBe(true); expect(l.some((h) => h.kin.some((k) => k.post === 'forge'))).toBe(true); for (const h of l) { expect(h.kin.some(adult)).toBe(true); for (const k of h.kin) { expect(kinOf(g, k.id)).toBe(k); if (k.mate) { expect(adult(k)).toBe(true); expect(adult(kinOf(g, k.mate)!)).toBe(true); expect(kinOf(g, k.mate)!.mate).toBe(k.id); } } } } });
  it('子どもとは、話すことと贈ることしかできない', () => { const g = rich(); let n = 0; for (const at of TOWN_IDS) { g.at = at; for (const k of all(g)) if (!adult(k)) { n++; expect(actsFor(g, k)).toEqual(['talk', 'gift']); for (const a of ['woo', 'rift', 'steal', 'wed', 'pick', 'threat'] as const) { expect(actBar(g, k, a)).not.toBe(null); expect(doAct(g, k, a, 'great').ok).toBe(false); } expect(tieOf(g, k.id).st).toBeUndefined(); } } expect(n).toBeGreaterThan(20); });
  const couple = (g: Game): Kin => all(g).find((k) => mateOf(g, k))!;
  it('仲を裂いてから奪うと恋人になり、求婚するとその家に住める', () => {
    const g = rich(); delete lifeOf(g).homes[g.at]; const k = couple(g); const m = mateOf(g, k)!; lifeOf(g).ties[k.id] = { love: 59, fear: 0 }; expect(actsFor(g, k)).not.toContain('steal'); for (let i = 0; i < 9 && bondOf(g, k) > 25; i++) { doAct(g, k, 'rift', 'great'); g.day += 1; } expect(actsFor(g, k)).toContain('steal'); expect(doAct(g, k, 'steal', 'good').ok).toBe(true); expect(tieOf(g, k.id).st).toBe('lover'); expect(mateOf(g, k)).toBe(null); expect(mateOf(g, m)).toBe(null);
    lifeOf(g).ties[k.id]!.love = 99; expect(doAct(g, k, 'wed').ok).toBe(true); expect(mine(g)).toEqual({ hh: k.hh, by: 'wed' }); expect(darkMods(g).length).toBeGreaterThan(0); const r = revive(JSON.parse(JSON.stringify(g)))!; expect(r.life!.mate!.id).toBe(k.id);
  });
  it('スリは懐を空にし、しくじると悪名が立って店の値が上がる', () => { const g = rich(); const k = grown(g); const gold = g.gold; expect(doAct(g, k, 'pick', 'good').ok).toBe(true); expect(g.gold).toBeGreaterThan(gold); g.day += 1; expect(actBar(g, k, 'pick')).toBe('懐は空'); const was = price(g, 'elixir'); const o = all(g).find((x) => adult(x) && x !== k)!; for (let i = 0; i < 4; i++) { doAct(g, o, 'threat', 'bomb'); g.day += 1; } expect(heatOf(g, g.at)).toBeGreaterThan(50); expect(price(g, 'elixir')).toBeGreaterThan(was); });
  it('家は買っても、だまし取っても、追い出しても手に入る。1つの街に1軒まで', () => { for (const w of ['buy', 'con', 'oust'] as const) { const g = rich(); delete lifeOf(g).homes[g.at]; const h = homesOf(g, g.at)[1]!; expect(waysInto(g, h)).toContain(w); expect(takeHome(g, h, w, 'good').ok).toBe(true); expect(mine(g)!.hh).toBe(1); expect(takeHome(g, homesOf(g, g.at)[2]!, w, 'good').ok).toBe(false); } });
  it('書いた言葉から、したいことを読む', () => {
    const g = rich(); const k = couple(g); const a = (s: string) => { const x = readAsk(g, k, s); return x?.t === 'act' ? x.a : x?.t === 'way' ? x.w : x?.t ?? null; };
    expect(a('好きです、付き合ってください')).toBe('woo'); expect(a('財布をすり取る')).toBe('pick'); expect(a('夫婦の仲を裂く')).toBe('rift'); expect(a('伴侶から寝取る')).toBe('steal'); expect(a('この家を自分の家にするから出ていけ')).toBe('oust'); expect(a('家をだまし取る')).toBe('con'); expect(a('この家を売ってほしい')).toBe('buy'); expect(a('金を出せと脅す')).toBe('threat'); expect(a('結婚しよう')).toBe('wed'); expect(a('結晶にする')).toBe('gem'); expect(a('家族は元気？')).toBe('talk'); expect(a('花を贈る')).toBe('gift'); expect(a('脅さない')).toBe(null); expect(a('ぴょん')).toBe(null);
  });
  it('壊れた記録でも開ける', () => { const g = rich(); const x = JSON.parse(JSON.stringify(g)); x.dark = { lore: 99, gems: { s: -4, k: 'a' }, souls: [{ id: 'x' }, null, 3], plant: 5, glass: { nowhere: 3 }, rite: { id: 4 } }; x.life = { ties: { 'fort.0.0': { love: 999 }, zzz: {} }, heat: { fort: 'x' }, homes: { fort: { hh: 2, by: 'zz' } }, mate: { id: 'fort.0.0' } }; const r = revive(x)!; expect(r).not.toBe(null); expect(r.dark!.lore).toBe(5); expect(r.dark!.gems.s).toBe(0); expect(r.dark!.souls).toEqual([]); expect(r.life!.ties['fort.0.0']!.love).toBe(100); expect(r.life!.mate).toBeUndefined(); const old = JSON.parse(JSON.stringify(newGame('noa'))); delete old.dark; delete old.life; expect(revive(old)).not.toBe(null); });
});

import { describe, expect, it } from 'vitest';
import { depart, finish, mainTale, newGame, revive } from '../src/saga/game';
import { plunge, takeKit } from '../src/saga/run';
import { COOKS, MEAL, MENU, eatBento, fresh, meansBento, packBento } from '../src/saga/bento';
import { HEARTS } from '../src/saga/hearts';
import { homesOf } from '../src/saga/kin';
import { lifeOf } from '../src/saga/dark';
import { STATS } from '../src/saga/kinds';
import { sheetOf } from '../src/saga/grow';
import { startBattle } from '../src/saga/fight';
import type { Game, Stat } from '../src/saga/types';

const wed = (g: Game, id: string, name = id, stat: Stat = 'str') => { const l = lifeOf(g); l.ties[id] = { love: 100, fear: 0, st: 'wed' }; l.mate = { id, name, stat }; };
const off = (stat: Stat = 'str') => { const g = newGame('noa'); wed(g, 'garm', 'ガルム', stat); depart(g, mainTale(g)!); return g; };
const fight = (g: Game) => { const t = g.trip!; const k = t.tokens.find((x) => !x.boss)!; t.meet = k.id; return startBattle(g, k); };

describe('伴侶のお弁当', () => {
  it('ひとり身だと、もらえない', () => { const g = newGame('noa'); depart(g, mainTale(g)!); expect(g.bento).toBeUndefined(); expect(eatBento(g)).toBeNull(); expect(fight(g).fighters.some((f) => f.side === 'ally' && f.ail.might)).toBe(false); });
  it('仲間でも町の人でも、旅立つたびに1つもらえる', () => {
    const g = off(); expect(fresh(g)!.name).toBe('ガルム'); eatBento(g); expect(fresh(g)).toBeNull(); finish(g); expect(g.bento).toBeUndefined(); g.reward = null; depart(g, mainTale(g)!); expect(fresh(g)).toBeTruthy();
    const h = newGame('noa'); const k = homesOf(h, h.at).flatMap((x) => x.kin).find((x) => x.age >= 20)!; wed(h, k.id, k.name); depart(h, mainTale(h)!); expect(fresh(h)!.name).toBe(k.name); expect(fresh(h)!.say).toBeTruthy();
  });
  it('食べるとHPがすべてもどり、LPももどる。2度は食べられない', () => { const g = off(); const m = g.members.noa!; m.hp = 1; m.lp = 1; const turn = g.trip!.turn; expect(eatBento(g)!.text).toContain('LP+2'); expect(m.hp).toBe(sheetOf(m).max); expect(m.lp).toBe(1 + MEAL.lp); expect(g.trip!.turn).toBe(turn); expect(eatBento(g)).toBeNull(); });
  it('食べたあとの戦いだけ、決まった回数、力が乗る', () => { const g = off(); expect(fight(g).fighters[0]!.ail.might).toBeUndefined(); eatBento(g); for (let i = 0; i < MEAL.fights; i++) { const f = fight(g).fighters[0]!; expect(f.ail.might).toBe(MEAL.might); expect(f.ail.guard).toBe(MEAL.guard); } expect(fight(g).fighters[0]!.ail.might).toBeUndefined(); });
  it('得意な力ごとに、もう1つの効き目がちがう', () => {
    const go = (s: Stat) => { const g = off(s); eatBento(g); g.members.noa!.hp = 10; const b = fight(g); return { g, b, me: b.fighters[0]!, foe: b.fighters.find((f) => f.side === 'foe')! }; };
    expect(go('str').me.ail.focus).toBeTruthy(); expect(go('skl').foe.ail.mark).toBeTruthy(); expect(go('spd').g.trip!.edge).toBe('ally'); expect(go('mnd').me.hp).toBeGreaterThan(10); expect(go('mag').b.heat).toBe(go('str').b.heat + 30); expect(go('vit').me.ail.guard).toBe(6);
  });
  it('百層へも1つ持っていけて、食べた効き目は次の層にも続く', () => { const g = newGame('noa'); wed(g, 'garm', 'ガルム'); const r = plunge(g, ['garm'], 1, 0, 7); expect(fresh(r)).toBeTruthy(); takeKit(r, 0); eatBento(r); fight(r); expect(r.bento!.left).toBe(MEAL.fights - 1); expect(g.bento).toBeUndefined(); });
  it('セーブして読んでも残り、こわれた物は捨てる', () => { const g = off(); eatBento(g); fight(g); const copy = (x: Game) => JSON.parse(JSON.stringify(x)); expect(revive(copy(g))!.bento).toEqual(g.bento); const bad = copy(g); bad.bento = { by: 1, stat: 'x' }; expect(revive(bad)!.bento).toBeUndefined(); });
  it('旅をあきらめたときの控えには、お弁当が入らない', () => { expect(JSON.parse(off().camp!).bento).toBeUndefined(); });
  it('名のある仲間は全員、得意料理と言葉をもつ', () => { for (const id of Object.keys(HEARTS)) expect(COOKS[id]?.say.length, id).toBeGreaterThan(1); for (const s of STATS) expect(MENU[s].dishes.length).toBeGreaterThan(1); const g = newGame('noa'); wed(g, 'garm', 'ガルム'); expect(packBento(g, 2)!.dish).toBe(COOKS.garm!.dish); expect(MENU.str.dishes).toContain(packBento(g, 3)!.dish); });
  it('書いた言葉で食べられる。作る話や、わたす話とは取りちがえない', () => { for (const s of ['お弁当を食べる', '弁当をひらく', 'みんなで弁当をいただく', 'お弁当を分けて食べよう']) expect(meansBento(s), s).toBe(true); for (const s of ['弁当を作って食べる', '狼に弁当を食べさせて手なずけるため投げる', '弁当屋をひらきたいので敵に売る', '鍋をかこんで食べる']) expect(meansBento(s), s).toBe(false); });
});

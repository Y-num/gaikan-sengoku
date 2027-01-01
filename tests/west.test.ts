import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ruleLocal } from '../src/gm/gm';
import { depart, newGame } from '../src/saga/game';
import { saidKind } from '../src/saga/learn';
import { HERO } from '../src/saga/tales';
import { mulberry32, setRandom } from '../src/saga/rng';

beforeEach(() => setRandom(mulberry32(3))); afterEach(() => setRandom(Math.random));
const out = () => { const g = newGame('noa'); depart(g, HERO.noa!.tales[0]!); g.trip!.meet = null; return g; };

describe('言葉の読み取り', () => {
  it('新しい名前でも前の名前でも、同じ人に行わせる', () => { const g = out(); for (const n of ['スワロー', 'ツバメ']) expect(ruleLocal(g, `${n}が木に登って道を探す`, null).who).toBe('tsubame'); });
  it('新しい魔法の名前を読む', () => { expect(saidKind('雷の魔法')).toBe('metal'); expect(saidKind('風の魔法')).toBe('wood'); expect(saidKind('ハンマー')).toBe('heavy'); const g = out(); expect(ruleLocal(g, '稲妻の魔法をとなえる', null).choice.kind).toBe('metal'); expect(ruleLocal(g, '風の魔法をとなえる', null).choice.kind).toBe('wood'); });
  it('ロープを編むと、ロープが手に入る', () => { const g = out(); for (const w of ['ロープ', '縄']) expect(ruleLocal(g, `草をむしって${w}を編む`, null).choice.good?.rope).toBeGreaterThan(0); });
});
it('画面に出る文に、和風の語が残っていない', () => {
  const files = Object.entries(import.meta.glob<string>(['../src/saga/*', '../src/ui/*', '../src/play/*'], { query: '?raw', import: 'default', eager: true })); expect(files.length).toBeGreaterThan(40); const bad = /骸冠|戦国|天賦|秘伝|心得|名うて|胴元|わらわ|油揚|羽織|組紐|太刀の|忍び装束|草履|鳥居の|当主の|[^魔]術師の/;
  const hit = files.flatMap(([f, text]) => [...text.matchAll(/'[^'\n]*'|>[^<>{}\n]+</g)].map((m) => m[0]).filter((s) => bad.test(s)).filter((s) => !/\||aliases/.test(s)).map((s) => `${f}:${s}`)).filter((s) => !/'(当主|忍び|術師)'/.test(s)); expect(hit).toEqual([]);
});

import { afterAll, expect, it } from 'vitest';
import { setRandom } from '../src/saga/rng';
import { measure } from './delve';

afterAll(() => setRandom(null));
/** 勝ちも負けもある難しさか。少ない回数だと偶然に左右されるので、24回で見る */
it('潜行の難しさ（目押し35%）：第11層から10層', () => { const s = measure(11, Array.from({ length: 24 }, (_, i) => i + 1)); const rate = Number(/踏破(\d+)/.exec(s)![1]) / 24; expect(rate, s).toBeGreaterThan(0.15); expect(rate, s).toBeLessThan(0.85); }, 90000);

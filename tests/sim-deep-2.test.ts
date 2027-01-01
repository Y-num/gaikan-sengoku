import { afterAll, describe, expect, it } from 'vitest';
import { setRandom } from '../src/saga/rng';
import { campaign } from './delve';

afterAll(() => setRandom(null));
describe('潜り直しながら底を目指す', () => { it('第100層までたどり着ける（種2）', () => { const r = campaign(2); console.log(r.runs, r.path.join()); expect(r.deep).toBe(100); }, 90000); });

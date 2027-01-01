import { afterAll, describe } from 'vitest';
import { setRandom } from '../src/saga/rng';
import { saga } from './saga-run';

afterAll(() => setRandom(null));
describe('全編の自動プレイ', () => saga('tsubame'));

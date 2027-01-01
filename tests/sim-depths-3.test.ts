import { afterAll, describe } from 'vitest';
import { setRandom } from '../src/saga/rng';
import { depths } from './depths-run';

afterAll(() => setRandom(null));
describe('百層の迷宮の自動プレイ', () => depths([3]));

import { afterAll, describe, expect, it } from 'vitest';
import { setRandom } from '../src/saga/rng';
import { plunge } from './plunge';

afterAll(() => setRandom(null));
/** 帰らずにどこまで下りられるか。時間がかかるので、ファイルを分けて同時に走らせる */
describe('続けて下りられる層の数', () => {
  it('碑なし 6層から', () => { const s = plunge('碑なし', 6); expect(s).toContain('6層から'); console.log(s); }, 90000);
  it('碑なし 26層から', () => { const s = plunge('碑なし', 26); expect(s).toContain('26層から'); console.log(s); }, 90000);
});

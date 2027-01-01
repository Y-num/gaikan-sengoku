import { afterAll, describe, expect, it } from 'vitest';
import { setRandom } from '../src/saga/rng';
import { plunge } from './plunge';

afterAll(() => setRandom(null));
/** 帰らずにどこまで下りられるか。時間がかかるので、ファイルを分けて同時に走らせる */
describe('続けて下りられる層の数', () => {
  it('碑なし 46層から（種1, 2, 3）', () => { const s = plunge('碑なし', 46, [1, 2, 3]); expect(s).toContain('46層から'); console.log(s); }, 90000);
});

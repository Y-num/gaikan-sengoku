/** 固有技。本人の物語を最後まで果たした者だけが使える。1つの戦いで1度きり、闘志はいらない */
import type { Ail, Arms, Elem } from './types';
import type { Art } from './arts';

const ill = (a: Ail, turns: number, p = 1) => ({ a, turns, p });
const s = (id: string, kind: Arms | Elem, name: string, desc: string, fx: string, power: number, more: Partial<Art> = {}): Art => ({ cost: 0, wear: 0, hits: 1, lp: 2, tier: 9, poise: 1.6, id: `s:${id}`, name, desc, kind, fx, power, solo: true, ...more });
/** 11人の、その人だけの技 */
export const SOLOS: Art[] = [
  s('noa', 'sword', 'グレイウルフ・クラウン', '敵すべてを2回斬り、味方すべての攻めを上げる', 'slash', 1.15, { all: true, hits: 2, lp: 3, boon: [{ a: 'might', turns: 3 }], zeal: 20 }),
  s('garm', 'heavy', 'オールド・ランパート', '味方すべての守りを固め、3ターンのあいだ受ける傷を半分にする', 'earth', 1.2, { all: true, aid: 'guard', also: 'heal', more: 2, boon: [{ a: 'brace', turns: 3 }] }),
  s('tsubame', 'dagger', 'ファイブカウント', '五つ数えるあいだに5回斬り、命を削る', 'slash', 0.95, { hits: 5, lp: 3, ail: ill('bleed', 4), zeal: 25 }),
  s('melchi', 'fire', '書かれなかった章', '敵すべてを焼きつくし、守りと攻めを下げる', 'fire', 2.9, { all: true, lp: 3, ail: ill('soft', 3), ail2: ill('weak', 3) }),
  s('brunna', 'heavy', 'アイゼンハート', '敵すべての体勢を大きくくずし、味方すべての守りを上げる', 'smash', 1.9, { all: true, poise: 3.4, boon: [{ a: 'guard', turns: 4 }] }),
  s('crow', 'dagger', 'ラストコントラクト', '命だけをねらう一撃。与えた傷の半分を吸う', 'dark', 3, { lp: 10, ail: ill('mark', 3), ail2: ill('poison', 4), drink: 50 }),
  s('mireille', 'spear', 'ヴァルキリーダイブ', '燃えながら空から突く。体勢を大きくくずす', 'fire', 5, { lp: 5, poise: 3, ail: ill('burn', 4) }),
  s('kohaku', 'water', 'ナインテイルズ', '味方すべてを大きくなおし、不調を消す。倒れた味方も起こす', 'heal', 3.4, { all: true, aid: 'heal', clean: true, rise: 0.6 }),
  s('shigure', 'bow', 'はてしない空', '敵すべてに4本ずつ矢を降らせ、急所をあらわにする', 'arrow', 0.82, { all: true, hits: 4, lp: 2, ail: ill('mark', 3) }),
  s('zanga', 'fist', 'キングオブビースト', '敵すべてを叩きふせ、動きを止める。与えた傷の3割を吸う', 'claw', 2.2, { all: true, lp: 3, ail: ill('stun', 1, 2.4), drink: 30 }),
  s('oswald', 'metal', 'マグナムオプス', '敵すべてに3回の雷。仲間の闘志に火がつく', 'metal', 0.95, { all: true, hits: 3, lp: 4, ail: ill('soft', 3), zeal: 45 }),
];
const m = (kind: Arms | Elem, name: string, desc: string, fx: string, power: number, more: Partial<Art> = {}) => s(`my:${kind}`, kind, name, desc, fx, power, more);
/** 自作の仲間と、敵だった仲間の技。いちばんの得意で決まる */
export const OWNS: Art[] = [
  m('sword', 'マイロード', '3回斬り、自分たちの攻めを上げる', 'slash', 1.3, { hits: 3, lp: 3, boon: [{ a: 'might', turns: 3 }] }), m('spear', 'ロングジャーニー', '敵すべてを貫き、守りを下げる', 'pierce', 2.3, { all: true, lp: 3, ail: ill('soft', 3) }),
  m('heavy', 'ホームラン', 'ひとりを打ちあげ、体勢を大きくくずす', 'smash', 4.4, { poise: 3.2, lp: 4 }), m('dagger', 'ネームレス', '命をねらい、急所をあらわにする', 'stab', 2.8, { lp: 8, ail: ill('mark', 3) }),
  m('bow', 'ワンモアアロー', '敵すべてに3本ずつ矢を放つ', 'arrow', 0.95, { all: true, hits: 3, lp: 2 }), m('fist', 'マイウェイ', '10回殴り、与えた傷の3割を吸う', 'claw', 0.46, { hits: 10, lp: 2, drink: 30 }),
  m('fire', 'マイフレイム', '敵すべてを焼き、長く燃やす', 'fire', 2.6, { all: true, lp: 2, ail: ill('burn', 4) }), m('earth', 'マイホーム', '味方すべての守りを上げ、2ターンのあいだ受ける傷を半分にする', 'earth', 1, { all: true, aid: 'guard', also: 'heal', more: 1, boon: [{ a: 'brace', turns: 2 }] }),
  m('metal', 'マイサンダー', '敵すべてに2回の雷。闘志がわく', 'metal', 1.25, { all: true, hits: 2, lp: 4, zeal: 30 }), m('water', 'マイスプリング', '味方すべてをなおし、倒れた味方も起こす', 'heal', 2.6, { all: true, aid: 'heal', clean: true, rise: 0.4 }),
  m('wood', 'マイウィンド', '敵すべてを巻き上げ、動きを止める', 'wood', 1.9, { all: true, lp: 2, ail: ill('stun', 1, 1.6) }),
];
export const isSolo = (id: string) => id.startsWith('s:');

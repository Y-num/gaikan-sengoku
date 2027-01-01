/** 物づくりと魔法に要る、スキルの段と素材。スキルがなければまず成功せず、素材が足りなければ成功してもひどいものになる。
 *  ここに1行足せば、その行いにも決まりがつく */
import type { Effect, Kind, Need } from '../saga/types';
import { WORKS, WORK_LV, readWork, workAt } from '../saga/works';
import { alive } from '../saga/trip';
import { sheetOf } from '../saga/grow';
import type { Scene } from './deeds';

export interface Craft { /** 使えるスキル。隊でいちばん得意なものを使う */ kinds?: Kind[]; need: Need; crude?: { ok: string; good: Effect } }
const make = (lv: number, mats: Need['mats'], kinds?: Kind[], crude?: Craft['crude']): Craft => ({ need: { lv, mats }, ...(kinds ? { kinds } : {}), ...(crude ? { crude } : {}) });
const SPELL: Kind[] = ['focus', 'fire', 'water', 'earth', 'metal', 'wood']; const boon = (id: 'beast', name: string, left: number, fig: string): Effect => ({ boon: { id, name, left, fig } });
export const workCraft = (id: keyof typeof WORKS, name: string): Craft => make(WORKS[id].need.lv, WORKS[id].need.mats, WORKS[id].kinds, { ok: `あり合わせで、どうにか「${name}」と呼べなくもないものが建った。風が吹くたびに、どこかが落ちる。`, good: { work: { id, name, crude: true } } });
const NEEDS: Record<string, (x: Scene, good: Effect) => Craft | null> = {
  work: (x, good) => { if (!good.work) return null; const w = readWork(x.text)!; return workCraft(w.id, w.name); },
  smith: (x, good) => make(2, /弓/.test(x.text) ? { log: 1, rope: 1 } : /槍|槌|斧/.test(x.text) ? { log: 1, iron: 1 } : /短剣|小刀/.test(x.text) ? { iron: 1 } : { iron: 2 }, /弓|槍|槌|盾/.test(x.text) ? ['build'] : ['metal', 'build'], { ok: '鉄が足りず、鍋のふたと祈りで補った。武器のような形の、何かができた。', good: { ...good, crude: true } }),
  cook: (x) => { const work = /料理|作|つく|煮|炊|焼|鍋|スープ|汁|こしらえ|炒|蒸|揚/.test(x.text); return make(work ? 1 : 0, { food: /宴|ごちそう|全員分|山ほど/.test(x.text) ? 2 : 1 }, work ? ['aid', 'lore'] : undefined, { ok: work ? '具のない鍋を、皆でのぞきこんだ。味は、湯だった。' : '食べる物がない。草をかむと、草の味がした。', good: work ? { hp: 4 } : { hp: -4 } }); },
  drink: (x) => (/(酒|ワイン|ビール)を.{0,4}(造|作|つく|醸|仕込)/.test(x.text) ? make(1, { food: 1 }, ['aid', 'lore'], { ok: '泥水のような何かができた。泥水のほうが、まだ飲めた。', good: { hp: -6 } }) : null),
  'm-feast': (x) => (/酒|乾杯|茶/.test(x.text) ? null : make(0, { food: 1 }, undefined, { ok: 'からの鍋を差し出した。相手は中をのぞき、それから、こちらを見た。', good: { foe: 'anger' } })),
  sew: (_, good) => { const suit = good.weapon; const crude = { ok: '落ち葉と根気だけで縫い上げた。着ると、着る前より寒い。', good: suit ? { weapon: suit, crude: true } : {} }; return suit === 'chain' ? make(2, { iron: 3 }, ['build', 'metal'], { ok: '鍋のふたを胸にしばりつけた。鎧かと聞かれたら、鎧だと答えるつもりだ。', good: crude.good }) : make(suit && suit !== 'vest' ? 2 : 1, { cloth: !suit ? 1 : suit === 'vest' || suit === 'robe' ? 2 : 3 }, ['build', 'eye'], crude); },
  make: (x) => /袋|旗|毛布|ぬいぐるみ|カーテン|布団|ふとん|かばん|鞄/.test(x.text) ? make(1, { cloth: 1 }, ['build', 'eye'], { ok: 'ひどい{o}ができた。通りかかった者が、そっと目をそらした。', good: {} }) : make(1, /機械|装置|からくり|時計|鉄|道具|車|発明|兵器|兜/.test(x.text) ? { log: 1, iron: 1 } : { log: 1 }, ['build'], { ok: 'ひどい{o}ができた。通りかかった者が、そっと目をそらした。', good: {} }),
  charm: () => make(0, { log: 1 }, undefined, { ok: '葉っぱを丸めて、守り神と呼ぶことにした。神のほうは、返事をしない。', good: {} }),
  smoke: () => make(1, {}, ['trap', 'fire', 'build']),
  trap: () => make(1, { rope: 1 }, ['trap', 'build'], { ok: 'ロープのない罠は、ただの穴だった。最初に落ちたのは、掘った者だった。', good: { hp: -8 } }),
  herb: (x) => (x.cell.kind !== 'herb' && /作|調合|煎/.test(x.text) ? make(1, {}, ['aid']) : null),
  camp: (x) => (/家|小屋|屋敷|館/.test(x.text) ? make(1, { log: 2 }, ['build'], { ok: 'ひどい小屋ができた。屋根から空が見える。壁からも見える。', good: { hp: 6 } }) : null),
  bridge: (x) => make(1, /縄|ロープ|はしご|梯子/.test(x.text) ? { rope: 1 } : { log: 1 }, ['build', 'climb'], { ok: '枝と草だけで、それらしい形にはなった。1歩ごとに、何かが折れる音がした。', good: x.block && x.block !== 'water' ? { block: 'open', hp: -16 } : { turn: 1 } }),
  coat: (x) => make(1, {}, /毒|しびれ/.test(x.text) ? ['trap', 'aid'] : undefined),
  magic: () => make(1, {}), freeze: () => make(1, {}), 'm-cast': () => make(1, {}),
  fly: (x) => (/凧|気球|翼を|絨毯/.test(x.text) ? make(1, { log: 1, rope: 1 }, ['build', 'swift'], { ok: '飛んだ、と言えば飛んだ。落ちた、のほうが正しい。', good: { leap: 1, hp: -18 } }) : null),
  cannon: () => make(2, { iron: 3 }, ['build', 'metal'], { ok: '木の筒は、撃った瞬間に筒でなくなった。大きな音だけが残った。', good: { hp: -10, foe: 'anger' } }),
  golem: (x) => make(2, /石|泥|土|粘土|岩|雪/.test(x.text) ? {} : { iron: 2 }, ['earth', 'build', 'metal'], { ok: '木の枝と桶で、人のような形ができた。1歩あるいて、おじぎをして、動かなくなりそうだ。', good: boon('beast', 'ひどい人形', 1, 'mon:golem') }),
  rail: (x) => (/トンネル|運河|地下道/.test(x.text) ? make(2, { log: 1 }, ['earth', 'build'], { ok: '支えのない穴は、くぐった順に崩れていった。', good: { leap: 1, hp: -14 } }) : make(2, { log: 1, iron: 2 }, ['build'], { ok: '枝をならべただけの道は、1度きりで終わった。', good: { leap: 1, hp: -10 } })),
  ship: () => make(2, { log: 3 }, ['build'], { ok: '舟は浮いた。しばらくのあいだは。', good: { hp: -10 } }),
};
/** 隊のうち、いちばん高い段のスキル */
export function skilled(x: Scene, kinds: Kind[]): Kind { const lv = (k: Kind) => Math.max(0, ...alive(x.g).map((m) => sheetOf(m).skills[k] ?? 0)); return kinds.map((k, i) => ({ k, v: lv(k) * 100 - i })).sort((a, b) => b.v - a.v)[0]!.k; }
export const craftOf = (id: string, x: Scene, good: Effect): Craft | null => NEEDS[id]?.(x, good) ?? null;
/** どの魔法でもよいときのスキル */
export const anySpell = (x: Scene) => skilled(x, SPELL);
/** 建物を建てる。もう十分に大きければ、にぎわいがお金になる */
export function workGood(x: Scene): Effect { const w = readWork(x.text)!; const old = workAt(x.t, x.cell.id); return old && old.id === w.id && old.lv >= WORK_LV ? { gold: 20 } : { work: w }; }

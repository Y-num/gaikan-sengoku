/** 伴侶のお弁当。旅立つたびに1つ持たせてくれる。食べるのは1度きりで、いつ食べるかは自分で決める */
import type { Battle, Bento, Game, Stat } from './types';
import type { Note } from './trip';
import { KIN_ID } from './dark';
import { sheetOf } from './grow';
import { kinOf, type Trait } from './kin';
import { MADE, nameOf } from './people';
import { hashStr } from './rng';

/** 食べたあと、効き目が続く戦いの数 / もどるLP */
export const MEAL = { fights: 5, lp: 2, might: 3, guard: 3, heat: 20 };
/** 献立。伴侶の得意な力で決まる */
export const MENU: Record<Stat, { dishes: string[]; /** 戦いのはじめの、もう1つの効き目 */ perk: string }> = {
  str: { dishes: ['厚切り肉のサンド', '骨つき肉のハーブ焼き', '牛すねの煮こみパイ'], perk: '最初の一撃が重くなる' },
  skl: { dishes: ['ひと口パイの詰めあわせ', '飾り切りの野菜サンド', '七つの具のキッシュ'], perk: '敵すべての急所が見える' },
  spd: { dishes: ['薄焼きのくるみ巻き', '片手で食べるチーズロール', '燻製魚の黒パンサンド'], perk: 'かならず先に動ける' },
  mnd: { dishes: ['豆とベーコンの煮こみ', 'りんごとはちみつのパン', 'きのこのクリームパイ'], perk: 'HPが3割もどる' },
  mag: { dishes: ['星形の香草クッキー', '月光草のオムレツ', '七色の根菜グラタン'], perk: '闘志がさらに30たまる' },
  vit: { dishes: ['山盛りのじゃがいもパイ', '大きな丸パンのシチュー詰め', '豚と豆の重ね焼き'], perk: '守りが長くもつ' },
};
/** 名のある仲間の得意料理と、わたすときの言葉 */
export const COOKS: Record<string, { dish: string; say: string[] }> = {
  noa: { dish: '灰狼家の羊肉パイ', say: ['家に伝わる味だよ。伝えた人が、料理べただったのは内緒', '領主の署名入り。ふたの裏を見て。……食べたあとで'] },
  garm: { dish: '野営仕こみの固パンと干し肉の煮こみ', say: ['固うございますぞ。よくかんで。……いえ、小言ではございません', '四十年、同じ味でございます。今朝は、塩をひとつまみ、減らしました'] },
  tsubame: { dish: 'ケーキが半分入ったサンド', say: ['材料？　ぜんぶ買ったよ。ちゃんと、お金で。……初めてかも', 'つまみ食いは3回まで。もうした。あたしが'] },
  melchi: { dish: '計量ずみの完全栄養パイ', say: ['塩は0.3匙。あなたの好みは、41回の観察で確定しました', '味見はしました。所見は「よい」。……めずらしく、一語で足りました'] },
  brunna: { dish: '隊列どおりに並んだサンド', say: ['左から順に食べてください。……どこからでも、よいです', '笑顔の形に、切ってみました。盾に見えたら、それは失敗です'] },
  crow: { dish: '黒い包みの黒パンサンド', say: ['……毒見は、した。3回', '……冷めても、食える。早く帰れば、なおいい'] },
  mireille: { dish: '串に刺さった肉、肉、肉', say: ['槍で焼いた！　火かげんは、勘！　うまいぞ！', '五本勝負ぶん入れた！　ぜんぶ、あんたの勝ちでいい！'] },
  kohaku: { dish: 'ひと切れ足りないミートパイ', say: ['ひと切れ足りない？　さあ。においでは、わからないだろう？', '木の葉じゃないよ。ほんとうに、焼いたんだ。ほら、しっぽが焦げてる'] },
  shigure: { dish: '森の木の実とチーズの包み焼き', say: ['昼すぎに、いい風が吹く。そのころに食べて', '木の実は、きみの好きなのだけ拾った。時間は、かかったよ'] },
  zanga: { dish: 'かかえるほどの焼いた骨つき肉', say: ['肉。多い。食え', 'がまんした。ひと口も、食ってない。……におい、かいだ'] },
  oswald: { dish: '自動で温まるグラタン', say: ['ひもを引けば温まる！　2回引くと、飛ぶ！　1回だぞ！', '自動調理機は爆発した！　よって、これは手で作った！'] },
};
const NATURE: Record<string, string[]> = {
  brave: ['腹がへったら負けだ。だから負けないように作った！', 'こぼすなよ。いや、こぼしてもいい。また作る！'], deft: ['ふたの留め具も、自分で作ったんだ。きつかったら言って', '角まで、きっちり詰めたよ。すきまは、ないほうが好きなんだ'],
  light: ['走っても、かたよらない詰め方にしたよ', '早く食べて、早く帰ってきて。競走しよう'], calm: ['お昼に、ひとつ。夕方に、ひとつ。……全部いっぺんでも、かまいません', '忘れ物はありませんか。はい、これです'],
  dream: ['夢で味見したら、おいしかったんだ', 'ふたを開けると、少しだけ、きのうの夕焼けが見えるよ'], firm: ['……作った。食え', '……重いか。それくらいは、食べてほしい'],
};
const TOWNSFOLK: Record<Trait, string[]> = {
  warm: ['多めに作ったから、みんなで食べてね。あなたの分は、いちばん下', '寒くない？　お腹すいてない？　……はい、これ'], greedy: ['材料費はツケておくわ。無事に帰ったら、帳消しにしてあげる', 'いちばん高い卵を使ったの。残したら、承知しないから'],
  wary: ['知らない人から、もらった物は食べないでね。これは、わたしのだから食べて', '門まで送るだけ。……門の外まで送るだけ'], bored: ['ひまだったから作っただけ。……4時からね', 'わたしの分も同じのを作ったの。同じ時間に食べるから'],
  prim: ['食前に手を洗うこと。川の水は、わかすこと。以上です', '包みの布は、持ち帰ってください。あなたも、いっしょに'], chatty: ['それでね、お隣がね、あ、時間？　はい、お弁当！　続きは帰ったら！', 'これ、となりの奥さんに3回ほめられたの。だから、まちがいないわ'],
};
const at = <T>(l: readonly T[], n: number): T => l[n % l.length]!;

/** 旅立ちの朝、伴侶が持たせてくれる一包み。伴侶がいなければ、ない */
export function packBento(g: Game, day = g.day): Bento | null {
  const m = g.life?.mate; if (!m) return null; const kin = KIN_ID.test(m.id) ? kinOf(g, m.id) : null; if (!kin && !g.members[m.id]) return null;
  const n = day + hashStr(m.id); const cook = COOKS[m.id]; const dish = cook && day % 2 === 0 ? cook.dish : at(MENU[m.stat].dishes, n);
  return { by: m.id, name: kin ? kin.name : nameOf(m.id), dish, stat: m.stat, say: at(kin ? TOWNSFOLK[kin.trait] : cook?.say ?? NATURE[MADE[m.id]?.nature ?? ''] ?? NATURE.calm!, n), left: 0 };
}
export const fresh = (g: Game): Bento | null => (g.bento && !g.bento.eaten ? g.bento : null);
export const giveNote = (b: Bento): Note => ({ text: `${b.name}がお弁当を持たせてくれた。\n「${b.say}」`, tone: 'good' });
export const perkText = (b: Bento) => `戦いのはじめに全員の攻めと守りが上がり、闘志が${MEAL.heat}たまる。${MENU[b.stat].perk}`;
/** 食べる。立っている者のHPがすべてもどり、つづく戦いに力が乗る */
export function eatBento(g: Game): Note | null {
  const b = fresh(g); if (!b) return null; b.eaten = true; b.left = MEAL.fights; let back = false; let up = 0;
  for (const id of g.party) { const m = g.members[id]!; if (m.lp <= 0) continue; const s = sheetOf(m); const lp = Math.max(0, Math.min(MEAL.lp, s.maxLp - m.lp)); back ||= s.max > m.hp; up = Math.max(up, lp); m.hp = Math.max(m.hp, s.max); m.lp += lp; }
  const bits = [...(back ? ['HPがすべてもどった'] : []), ...(up ? [`LP+${up}`] : []), `つづく${MEAL.fights}回の戦いに力が乗る`];
  return { text: `みんなで「${b.dish}」を食べた。\n${bits.join('　')}`, tone: 'good' };
}
/** 戦いのはじめに、食べた分の力が乗る */
export function savor(g: Game, b: Battle) {
  const x = g.bento; if (!x?.eaten || x.left <= 0) return; x.left -= 1; b.heat = Math.min(100, b.heat + MEAL.heat + (x.stat === 'mag' ? 30 : 0)); if (x.stat === 'spd' && g.trip) g.trip.edge = 'ally';
  for (const f of b.fighters) { if (f.side === 'foe') { if (x.stat === 'skl') f.ail.mark = Math.max(f.ail.mark ?? 0, 3); continue; } f.ail.might = Math.max(f.ail.might ?? 0, MEAL.might); f.ail.guard = Math.max(f.ail.guard ?? 0, x.stat === 'vit' ? 6 : MEAL.guard); if (x.stat === 'str') f.ail.focus = 2; if (x.stat === 'mnd') f.hp = Math.min(f.max, Math.round(f.hp + f.max * 0.3)); }
}
/** セーブから読む */
export function readBento(x: unknown): Bento | undefined {
  if (typeof x !== 'object' || x === null) return undefined; const b = x as Record<string, unknown>; const s = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : ''); if (!Object.hasOwn(MENU, String(b.stat)) || !s(b.by, 40) || !s(b.dish, 40)) return undefined;
  return { by: s(b.by, 40), name: s(b.name, 16), dish: s(b.dish, 40), stat: b.stat as Stat, say: s(b.say, 120), left: Math.max(0, Math.min(MEAL.fights, Math.floor(Number(b.left) || 0))), ...(b.eaten === true ? { eaten: true as const } : {}) };
}
/** 書いた言葉が、お弁当を食べることか */
export const meansBento = (s: string) => /弁当/.test(s) && /食|ひらく|ひらい|開|あけ|いただ/.test(s) && !/作|つく|投|敵|渡|わた|あげ|売/.test(s);

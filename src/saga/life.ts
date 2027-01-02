/** 町の人との暮らし。話す、贈る、口説く、奪う、盗む、脅す、家を手に入れる。したことは家族にも街にも返ってくる */
import type { Game, Grade, HomeBy, ItemId, Kind, Tie } from './types';
import { ITEMS } from './goods';
import { bestSkill, sheetOf, skillOf } from './grow';
import { refit } from './gear';
import { nameOf } from './people';
import { addHeat, heatOf, isGlass, lifeOf } from './dark';
import { EMPTY_HH, TRAIT, adult, homeOfKin, homesOf, KIN, kinOf, townOfKin, type Home, type Kin, type Trait } from './kin';
import { TOWN, WARE } from './wares';
import { dropWare } from './towns';
import { check, type Check } from './trip';
import { clamp, hashPick, hashStr, pick } from './rng';

const won = (x: Grade) => x === 'great' || x === 'good';
const NONE: Tie = { love: 0, fear: 0 };
export const tieOf = (g: Game, id: string): Tie => g.life?.ties[id] ?? NONE;
export const edit = (g: Game, id: string): Tie => (lifeOf(g).ties[id] ??= { love: 0, fear: 0 });
export const warm = (g: Game, id: string, n: number) => { const t = edit(g, id); t.love = clamp(Math.round(t.love + n), 0, 100); }; const scare = (g: Game, id: string, n: number) => { const t = edit(g, id); t.fear = clamp(Math.round(t.fear + n), 0, 100); };
export const gone = (g: Game, id: string) => tieOf(g, id).st === 'soul';
/** 家にいまいる者 */
export const inHome = (g: Game, h: Home) => h.kin.filter((k) => !gone(g, k.id));
export const mine = (g: Game, at = g.at) => g.life?.homes[at] ?? null;
/** もとの家を取られた家族 */
export const outed = (g: Game, k: Kin) => { const m = mine(g, k.at); return !!m && m.hh === k.hh && (m.by === 'con' || m.by === 'oust'); };

/* ───── 夫婦のきずな ───── */
/** 連れあい。結晶になっていれば、いない */
export const mateOf = (g: Game, k: Kin): Kin | null => { if (!k.mate || gone(g, k.mate) || tieOf(g, k.id).st || tieOf(g, k.mate).st) return null; return kinOf(g, k.mate); };
const pairId = (k: Kin) => (k.mate && k.mate < k.id ? k.mate : k.id);
export const bondOf = (g: Game, k: Kin): number => (mateOf(g, k) ? tieOf(g, pairId(k)).bond ?? 40 + (hashStr(`${g.seed}${pairId(k)}bond`) >>> 4) % 56 : 0);
const fray = (g: Game, k: Kin, n: number) => { const now = bondOf(g, k); edit(g, pairId(k)).bond = clamp(now - n, 0, 100); };
export const bondText = (n: number) => (n > 75 ? 'むつまじい' : n > 50 ? 'まずまず' : n > 25 ? 'ぎくしゃく' : '冷えきっている');
/** 心の近さの段 */
export const nearText = (g: Game, k: Kin): string => { const t = tieOf(g, k.id); return t.st === 'wed' ? '伴侶' : t.st === 'lover' ? '恋人' : t.fear >= 60 ? 'おびえている' : t.love >= 60 ? '夢中' : t.love >= 35 ? '親しい' : t.love >= 12 ? '顔なじみ' : '他人'; };

/* ───── できること ───── */
export type Act = 'talk' | 'gift' | 'woo' | 'rift' | 'steal' | 'wed' | 'part' | 'pick' | 'threat';
export const ACT: Record<Act, { name: string; /** 大人にだけ */ grown?: true; /** 人に言えないこと */ bad?: true }> = { talk: { name: '話す' }, gift: { name: '贈る' }, woo: { name: '口説く', grown: true }, rift: { name: '仲を裂く', grown: true, bad: true }, steal: { name: '奪う', grown: true, bad: true }, wed: { name: '求婚する', grown: true }, part: { name: '別れる', grown: true }, pick: { name: 'スリ', grown: true, bad: true }, threat: { name: '脅す', grown: true, bad: true } };
export const LOVER_AT = 60; export const WED_AT = 85; export const COLD = 25;
export const ringCost = (g: Game) => 800 + TOWN[g.at]!.level * 350;
export const doneToday = (g: Game, id: string, a: string) => { const t = tieOf(g, id); return t.day === g.day && !!t.acts?.includes(a); };
export const use = (g: Game, id: string, a: string) => { const t = edit(g, id); if (t.day !== g.day) { t.day = g.day; t.acts = []; } (t.acts ??= []).push(a); };
/** その人に出せる行動。見せる物だけを返す */
export function actsFor(g: Game, k: Kin): Act[] {
  if (gone(g, k.id)) return []; if (!adult(k)) return ['talk', 'gift']; const t = tieOf(g, k.id); const m = mateOf(g, k);
  return ['talk', 'gift', ...(t.st ? [] : (['woo'] as Act[])), ...(m ? (['rift'] as Act[]) : []), ...(m && bondOf(g, k) <= COLD ? (['steal'] as Act[]) : []), ...(t.st === 'lover' ? (['wed'] as Act[]) : []), ...(t.st === 'lover' || t.st === 'wed' ? (['part'] as Act[]) : []), 'pick', 'threat'];
}
/** いまできないときの理由 */
export function actBar(g: Game, k: Kin, a: Act): string | null {
  const t = tieOf(g, k.id); if (ACT[a].grown && !adult(k)) return 'できない'; if (gone(g, k.id) || isGlass(g, k.at)) return '返事がない'; if (!actsFor(g, k).includes(a)) return 'いまはできない'; if (a !== 'part' && doneToday(g, k.id, a)) return 'きょうはした';
  if (a === 'gift') return giftsFor(g, k).length ? null : '贈る物がない'; if (a === 'woo') return t.fear >= 60 ? 'おびえている' : t.love < 12 ? 'まだ他人' : null; if (a === 'steal') return t.love < LOVER_AT - 5 ? '心がまだ遠い' : null; if (a === 'wed') return g.life?.mate ? 'もう伴侶がいる' : t.love < WED_AT ? '心がまだ遠い' : g.gold < ringCost(g) ? 'お金が足りない' : null; if (a === 'pick') return (t.purse ?? 0) > g.day ? '懐は空' : null; return null;
}
const EASE: Record<Trait, Partial<Record<Act, number>>> = { warm: { woo: -1, rift: 1, threat: 0 }, greedy: { rift: -1, threat: 1 }, wary: { woo: 1, pick: 2, threat: 1 }, bored: { woo: -1, rift: -1 }, prim: { woo: 1, rift: 1 }, chatty: { pick: -1, threat: -1 } };
const talker = (g: Game) => bestSkill(g, 'talk').id; const quick = (g: Game): Kind => (sheetOf(bestSkill(g, 'lock')).skills.lock ?? 0) >= (sheetOf(bestSkill(g, 'sneak')).skills.sneak ?? 0) ? 'lock' : 'sneak';
/** 判定のいる行動。話す・贈る・求婚・別れるは、判定なし */
export function actCheck(g: Game, k: Kin, a: Act): Check | null {
  const t = tieOf(g, k.id); const watch = Math.floor(heatOf(g, k.at) / 40); const e = EASE[k.trait][a] ?? 0; const d = (n: number) => clamp(Math.round(n + e), 0, 7);
  if (a === 'woo') return check(g, 'talk', d(3 - t.love / 35 + (mateOf(g, k) ? bondOf(g, k) / 35 : 0)), `${k.name}を口説く`, talker(g)); if (a === 'rift') return check(g, 'talk', d(2 + bondOf(g, k) / 40 + watch), `${k.name}と${mateOf(g, k)?.name ?? '連れあい'}の仲を裂く`, talker(g)); if (a === 'steal') return check(g, 'talk', d(3), `${k.name}を奪う`, talker(g));
  if (a === 'pick') return check(g, quick(g), d(2 + TOWN[k.at]!.level * 0.4 + watch - (t.love >= 35 ? 1 : 0)), `${k.name}の懐をねらう`); if (a === 'threat') return check(g, 'tough', d(3 + watch - t.fear / 30), `${k.name}を脅す`); return null;
}
/** 懐の中身 */
export const purseOf = (g: Game, k: Kin) => Math.round((18 + TOWN[k.at]!.level * 16) * (k.post ? 2.2 : 1) * (k.trait === 'greedy' ? 1.5 : 1) * (0.7 + (hashStr(`${g.seed}${k.id}purse`) % 60) / 100));

/* ───── 贈り物 ───── */
export type Gift = { t: 'item'; id: ItemId } | { t: 'ware'; id: string };
const TOKENS: ItemId[] = ['food', 'cloth', 'salve', 'whet'];
/** 渡せる物。喜ぶ物が先に来る */
export function giftsFor(g: Game, k: Pick<Kin, 'like'> & { at?: string }): Gift[] { const l: Gift[] = [...TOKENS.filter((i) => g.bag[i] > 0).map((id): Gift => ({ t: 'item', id })), ...Object.keys(g.goods).filter((w) => g.goods[w]! > 0 && WARE[w]?.town !== k.at).map((id): Gift => ({ t: 'ware', id }))]; return l.sort((a, b) => Number(loves(k, b)) - Number(loves(k, a))); }
export const giftName = (x: Gift) => (x.t === 'item' ? ITEMS[x.id].name : WARE[x.id]!.name); export const loves = (k: Pick<Kin, 'like'>, x: Gift) => (k.like === 'ware' ? x.t === 'ware' : x.t === 'item' && x.id === k.like);
const likeText = (k: Kin) => (k.like === 'ware' ? 'よその街の珍しい品' : ITEMS[k.like].name);

/* ───── 話 ───── */
const SMALL: Record<Trait, string[]> = {
  warm: ['困ったら、うちの戸をたたきな。夜中でも、まあ、起きるよ', 'スープは多めに作るんだ。だれか来るかもしれないだろう'], greedy: ['ただの立ち話に見えるだろう。これでも仕入れの最中だ', '人の顔は忘れるが、貸した金額は忘れない'],
  wary: ['窓は3つあるけど、開けるのは1つだけ', 'あなた、歩き方が静かすぎる。よくない静かさだ'], bored: ['きょうの事件は、犬がくしゃみをしたこと。それだけ', 'あなたが来る日は、時計の針が少し速い'],
  prim: ['朝は5時、夜は9時。それで世の中は回ります', '椅子の脚が1本だけ短いのです。気になって、話が入ってきません'], chatty: ['で、そこの角の家がさ、あ、これは言っちゃいけないやつだ。で、そこの角の家がさ', '秘密？　守れるよ。昼までなら'],
};
const SWEET: Record<Trait, string[]> = {
  warm: ['来るたびに、椀を1つ多く出してしまうの。変だと言われた', '無事で帰ってきなさい。ほかのことは、帰ってからでいい'], greedy: ['あんたには値をつけていない。つけられない、と言うべきかな', '損な取引だとわかってる。それでも、また来てくれ'],
  wary: ['2つ目の窓を開けておくね。あなたが見えるように', '合図は、戸を2回。あなたの手の音は、もう覚えた'], bored: ['退屈しのぎのつもりだったのに。これは、退屈のほうがましだ', 'ここから連れ出して。……冗談。半分は'],
  prim: ['帳面に、あなたの来た日だけ、しるしをつけています。他意はありません', '短い脚の椅子、直しました。あなたが座るので'], chatty: ['ふしぎね、あなたの前だと、言うことがなくなる', 'このことは、だれにも話してない。わたしが、だよ？'],
};
const KIDS = ['ねえ、冒険って、おやつは出る？', '石を3つ並べたら、王さまのお城になるんだよ。ほら', 'きのう、歯がぬけた。見る？', 'おとなって、どうして「あとで」ばっかり言うの']; 
/** 家で起きたことは、口にのぼる */
function grief(g: Game, k: Kin): string | null {
  const h = homeOfKin(g, k); const lost = h.kin.filter((x) => x !== k && gone(g, x.id)); if (lost.length) { const x = lost[0]!; const n = Math.max(1, g.day - (tieOf(g, x.id).lost ?? g.day)); return adult(k) ? pick([`${x.name}が帰ってこない。もう${n}日になる。……あんた、何か知らないか`, `食卓の${x.name}の席に、まだ皿を置いている`]) : `${x.name}はね、とおくへ行ったんだって。おみやげ、なにかな`; }
  if (outed(g, k)) return adult(k) ? pick(['宿の天井は、しみが7つある。毎晩数えてる', 'あの家の鍵を、まだ持ってるんだ。合わないのは、知ってるよ']) : 'おうちのかべに、わたしの背のしるしがあるの。まだ、ある？';
  const ex = k.mate ? tieOf(g, k.mate).st : undefined; if (k.mate && (ex === 'lover' || ex === 'wed')) return adult(k) ? '……あんたとは、話すことがない。元気にしてるかとだけ、伝えてくれ' : null; return null;
}
export interface Said { ok: boolean; lines: string[]; /** 手に入れた物など */ got?: string; /** 街じゅうに知れた */ bad?: boolean; /** 知らせ */ up?: string }
const say = (ok: boolean, ...lines: string[]): Said => ({ ok, lines });
function chat(g: Game, k: Kin): Said {
  use(g, k.id, 'talk'); const t = tieOf(g, k.id); const sad = grief(g, k); const key = `${k.id}${g.day}`; if (!adult(k)) { warm(g, k.id, 5); return say(true, `「${sad ?? hashPick(KIDS, key)}」`); } if (sad) { warm(g, k.id, 1); return say(true, `「${sad}」`); }
  warm(g, k.id, 3 + Math.min(4, skillOf(g.members[talker(g)]!, 'talk'))); const l: string[] = []; if (t.st === 'wed') l.push(`「${pick(['おかえり。剣は戸口に。心配は、そこに置かないで', '家が広く感じる日は、あなたが遠い日'])}」`); else l.push(`「${hashPick((t.love >= 35 ? SWEET : SMALL)[k.trait], key)}」`);
  const m = mateOf(g, k); const h = homeOfKin(g, k); const kid = h.kin.find((x) => x !== k && !adult(x) && !gone(g, x.id)); const talk = [...(m ? [bondOf(g, k) > 60 ? `「${m.name}は、寝言で笑うんだ。起こさないようにしてる」` : bondOf(g, k) > COLD ? `「${m.name}とは、きのうから口をきいてない。理由は、たぶん皿だ」` : `「${m.name}？　さあ。同じ屋根の下にいる、としか」`] : []), ...(kid ? [`「${kid.name}がね、あなたの歩き方をまねしてるの」`] : []), `「${likeText(k)}には、目がなくてね」`]; l.push(hashPick(talk, `${key}b`));
  const gift = (t.st === 'lover' || t.st === 'wed') && hashStr(key) % 2 === 0; if (gift) { const id = pick(['food', 'salve', 'cloth', 'whet'] as const); g.bag[id] += 1; return { ok: true, lines: [...l, `帰りぎわに、${ITEMS[id].name}を持たせてくれた。`], got: `${ITEMS[id].name}+1` }; } return say(true, ...l);
}
function give(g: Game, k: Kin, x?: Gift): Said {
  const y = x ?? giftsFor(g, k)[0]; if (!y) return say(false, '贈る物を持っていない。'); use(g, k.id, 'gift'); if (y.t === 'item') g.bag[y.id] -= 1; else dropWare(g, y.id, 1); const hit = loves(k, y); warm(g, k.id, (hit ? 15 : 6) + (y.t === 'ware' ? 2 : 0)); scare(g, k.id, -8);
  return say(true, `${giftName(y)}を贈った。`, adult(k) ? (hit ? '「……どうして、これが好きだと知ってるの」' : pick(['「気をつかわせたね。でも、もらっておく」', '「ありがとう。置き場所を考えなくちゃ」'])) : hit ? '「わあ！　これ、ずっとほしかったやつ！」' : '「くれるの？　ほんとに？」');
}
const others = (g: Game, k: Kin) => inHome(g, homeOfKin(g, k)).filter((x) => x !== k);
function woo(g: Game, k: Kin, r: Grade): Said {
  use(g, k.id, 'woo'); const t = edit(g, k.id); const m = mateOf(g, k); if (!won(r)) { warm(g, k.id, r === 'bomb' ? -12 : -2); if (r === 'bomb' && m) { addHeat(g, k.at, 6); return say(false, `${m.name}が、すぐ後ろに立っていた。`, '「……続けたまえ。聞いているから」'); } return say(false, r === 'bomb' ? `${k.name}は水さしを持ちあげた。中身は、もうこちらにかかっている。` : pick(['「その台詞、先週も聞いた。べつの人から」', '「いい天気ね」。室内だった。'])); }
  const cap = m && bondOf(g, k) > COLD ? LOVER_AT - 1 : 100; t.love = Math.max(t.love, Math.min(cap, t.love + (r === 'great' ? 20 : 13))); if (m) fray(g, k, r === 'great' ? 6 : 3);
  if (t.love >= LOVER_AT && !m) { t.st = 'lover'; return { ok: true, lines: [pick([`${k.name}は少しだまって、それから、手を出した。`, `「遅い」と${k.name}は言った。「ずっと、待ってたのに」`])], up: `${k.name}と恋人になった` }; }
  return say(true, m && t.love >= cap ? `「困るよ」と${k.name}は言った。困っている顔では、なかった。「……${m.name}がいるのに」` : pick([`${k.name}は笑って、それから、笑ったことに気づいて横を向いた。`, '「もう1回言って。いまのは、よく聞こえなかったから」']));
}
function rift(g: Game, k: Kin, r: Grade): Said {
  use(g, k.id, 'rift'); const m = mateOf(g, k)!; if (!won(r)) { const bad = r === 'bomb'; addHeat(g, k.at, bad ? 14 : 5); warm(g, k.id, bad ? -15 : -3); if (bad) { fray(g, k, -12); warm(g, m.id, -20); } return { ok: false, bad, lines: [bad ? `${k.name}と${m.name}は顔を見あわせ、そろってこちらを見た。かえって、仲がよくなったらしい。` : `「${m.name}が？　まさか」。${k.name}は笑って取りあわなかった。`] }; }
  fray(g, k, (r === 'great' ? 34 : 22)); warm(g, k.id, 4); addHeat(g, k.at, 2); const n = bondOf(g, k); return say(true, hashPick([`${m.name}の上着に、だれのものでもない髪を1本。それだけで足りた。`, `「${m.name}が、だれに手紙を書いているか」。言ったのは、そこまでだ。`, '食卓の話を、まじめな顔でほめた。ほめられていないほうが、気づいた。'], `${k.id}${g.day}`), n <= COLD ? `その晩、${k.name}の家の灯りは、2つに分かれてともった。` : `ふたりの仲は、${bondText(n)}。`);
}
function rob(g: Game, k: Kin, r: Grade): Said {
  use(g, k.id, 'steal'); const m = mateOf(g, k)!; if (!won(r)) { addHeat(g, k.at, r === 'bomb' ? 18 : 6); warm(g, k.id, r === 'bomb' ? -20 : -5); if (r === 'bomb') fray(g, k, -30); return { ok: false, bad: r === 'bomb', lines: [`${k.name}は荷物をまとめかけて、${r === 'bomb' ? `${m.name}の靴をそろえ直した。「……帰って」` : '窓を閉めた。「きょうは、だめ」'}`] }; }
  const t = edit(g, k.id); t.st = 'lover'; t.love = Math.max(t.love, LOVER_AT + 10); scare(g, m.id, 15); edit(g, m.id).love = 0; addHeat(g, k.at, 12); for (const x of others(g, k)) if (x !== m) warm(g, x.id, -15);
  return { ok: true, lines: [`${k.name}は指輪を外して、${m.name}の枕もとに置いた。音は、しなかった。`, `翌朝、${m.name}は2人分の湯をわかして、しばらくそれを見ていた。`], up: `${k.name}を${m.name}から奪った` };
}
function wed(g: Game, k: Kin): Said {
  const l = lifeOf(g); use(g, k.id, 'wed'); g.gold -= ringCost(g); const t = edit(g, k.id); t.st = 'wed'; t.love = 100; l.mate = { id: k.id, name: k.name, stat: k.stat }; const home = !l.homes[k.at]; if (home) l.homes[k.at] = { hh: k.hh, by: 'wed' }; for (const m of Object.values(g.members)) refit(g, m);
  for (const [id, x] of Object.entries(l.ties)) if (x.st === 'lover' && id !== k.id) x.love = Math.max(0, x.love - 30); return { ok: true, lines: [`${k.name}は指輪を日にかざして、うそみたい、と言った。`, home ? '「じゃあ、きょうから、ここがあなたの家」' : '「家は、あなたのほうが広いのね。窓は、わたしが決める」'], up: `${k.name}と結婚した` };
}
function part(g: Game, k: Kin): Said {
  const l = lifeOf(g); use(g, k.id, 'part'); const t = edit(g, k.id); const was = t.st; delete t.st; t.love = 10; if (l.mate?.id === k.id) delete l.mate; const h = l.homes[k.at]; const lose = h?.by === 'wed' && h.hh === k.hh && g.dark?.base !== k.at; if (lose) delete l.homes[k.at]; for (const m of Object.values(g.members)) refit(g, m);
  return say(true, was === 'wed' ? '「指輪は返さない。売って、いちばん高い椅子を買うの」' : '「わかってた。……うそ。わかってなかった」', ...(lose ? [`${k.name}の家から、荷物を運び出した。`] : []));
}
function lift(g: Game, k: Kin, r: Grade): Said {
  use(g, k.id, 'pick'); if (!won(r)) { const bad = r === 'bomb'; addHeat(g, k.at, bad ? 20 : 8); warm(g, k.id, bad ? -30 : -6); if (!bad) return say(false, '指が財布のひもに触れたところで、相手がふり向いた。道をたずねるふりをした。'); const fine = Math.min(g.gold, 30 + TOWN[k.at]!.level * 25); g.gold -= fine; return { ok: false, bad, lines: [`手首をつかまれた。${k.name}の声は、広場の向こうまで届いた。`, `罰金を払って放された。お金−${fine}`] }; }
  const t = edit(g, k.id); t.purse = g.day + 4; const n = Math.round(purseOf(g, k) * (r === 'great' ? 1.8 : 1)); g.gold += n; const extra = r === 'great' ? pick(['salve', 'whet', 'cloth', 'smoke'] as const) : null; if (extra) g.bag[extra] += 1; return { ok: true, lines: [hashPick(['財布は、持ち主より先に角を曲がった。', '肩がふれて、あやまって、別れた。あやまったのは、向こうだった。', '指先に、他人の体温が残っている。'], `${k.id}${g.day}`)], got: `お金+${n}${extra ? `　${ITEMS[extra].name}+1` : ''}` };
}
function threat(g: Game, k: Kin, r: Grade): Said {
  use(g, k.id, 'threat'); const all = others(g, k); if (!won(r)) { addHeat(g, k.at, r === 'bomb' ? 24 : 12); warm(g, k.id, -25); return { ok: false, bad: r === 'bomb', lines: [r === 'bomb' ? `${k.name}は大声で人を呼んだ。窓が、いっせいに開いた。` : '「で？」と、相手は言った。つづきは、用意していなかった。'] }; }
  const n = Math.round(purseOf(g, k) * (r === 'great' ? 3.4 : 2.4)); g.gold += n; scare(g, k.id, r === 'great' ? 38 : 26); warm(g, k.id, -30); addHeat(g, k.at, 11); for (const x of all) { scare(g, x.id, 10); warm(g, x.id, -8); } return { ok: true, lines: [`${k.name}は目をそらしたまま、引き出しを開けた。`], got: `お金+${n}` };
}
/** 行う。判定のいらないものは grade を見ない */
export function doAct(g: Game, k: Kin, a: Act, r: Grade = 'good', x?: Gift): Said { const no = actBar(g, k, a); if (no) return say(false, no); return a === 'talk' ? chat(g, k) : a === 'gift' ? give(g, k, x) : a === 'woo' ? woo(g, k, r) : a === 'rift' ? rift(g, k, r) : a === 'steal' ? rob(g, k, r) : a === 'wed' ? wed(g, k) : a === 'part' ? part(g, k) : a === 'pick' ? lift(g, k, r) : threat(g, k, r); }

/* ───── 家 ───── */
export type Way = Exclude<HomeBy, 'wed'>;
export const WAY: Record<Way, string> = { buy: '家を買い取る', con: 'だまし取る', oust: '追い出す', empty: '空き家に入る' };
export const emptyCost = (g: Game) => 1500 + TOWN[g.at]!.level * 650;
/** 買い値。好かれていても、怖がられていても、安くなる */
export function homePrice(g: Game, h: Home): number { const l = inHome(g, h); const t = l.map((k) => tieOf(g, k.id)); const top = (k: 'love' | 'fear') => Math.max(0, ...t.map((x) => x[k])); return Math.round((2400 + TOWN[h.at]!.level * 800 + l.length * 350) * (1 - Math.min(0.45, top('love') / 400 + top('fear') / 300)) / 10) * 10; }
/** その家に使える手。だれもいなくなった家には、そのまま入れる */
export const waysInto = (g: Game, h: Home): Way[] => (inHome(g, h).some(adult) ? ['buy', 'con', 'oust'] : ['empty']);
export function wayBar(g: Game, h: Home | null, w: Way): string | null { if (isGlass(g, g.at)) return '街ごと結晶のなか'; if (mine(g)) return 'この街にはもう家がある'; if (!h) return g.gold < emptyCost(g) ? 'お金が足りない' : null; if (h.at !== g.at || !waysInto(g, h).includes(w)) return 'できない'; if (w === 'buy') return g.gold < homePrice(g, h) ? 'お金が足りない' : null; return w !== 'empty' && doneToday(g, h.kin[0]!.id, w) ? 'きょうはした' : null; }
export function wayCheck(g: Game, h: Home, w: Way): Check | null { const l = inHome(g, h).filter(adult); const t = (k: 'love' | 'fear') => Math.max(0, ...l.map((x) => tieOf(g, x.id)[k])); const watch = Math.floor(heatOf(g, h.at) / 40); return w === 'con' ? check(g, 'talk', clamp(5 + watch - Math.round(t('love') / 40) + (l.some((x) => x.trait === 'wary') ? 1 : 0), 1, 7), `${h.name}の権利書`, talker(g)) : w === 'oust' ? check(g, 'tough', clamp(5 + watch + Math.floor(l.length / 3) - Math.round(t('fear') / 30), 1, 7), `${h.name}から追い出す`) : null; }
export function takeHome(g: Game, h: Home | null, w: Way, r: Grade = 'good'): Said {
  const no = wayBar(g, h, w); if (no) return say(false, no); const l = lifeOf(g); if (!h) { g.gold -= emptyCost(g); l.homes[g.at] = { hh: EMPTY_HH, by: 'empty' }; return { ok: true, lines: ['鍵は1つ、窓は4つ、先客のくもが1匹。'], up: '空き家を買った' }; }
  const all = inHome(g, h); const own = () => { l.homes[h.at] = { hh: h.hh, by: w }; };
  if (w === 'empty') { own(); return { ok: true, lines: ['戸に鍵はかかっていなかった。食卓には、まだ皿が並んでいる。'], up: `${h.name}を自分の家にした` }; }
  if (w === 'buy') { g.gold -= homePrice(g, h); own(); for (const k of all) warm(g, k.id, 6); return { ok: true, lines: [`${all[0]!.name}は壁を1度なでて、それから鍵を出した。「雨もりは、北の角だけだ」`, '家族は、通りの向こうの小さな家へ移った。'], up: `${h.name}を買い取った` }; }
  use(g, h.kin[0]!.id, w); if (!won(r)) { const bad = r === 'bomb'; addHeat(g, h.at, (w === 'con' ? 9 : 15) * (bad ? 2 : 1)); for (const k of all) { warm(g, k.id, -12); if (w === 'oust') scare(g, k.id, 6); } return { ok: false, bad, lines: [w === 'con' ? '「この紙、日付が来年だよ」' : '家じゅうの者が、手近な物をつかんで並んだ。なべが、いちばん前だった。'] }; }
  own(); addHeat(g, h.at, w === 'con' ? 16 : 34); for (const k of all) { warm(g, k.id, -50); scare(g, k.id, w === 'oust' ? 35 : 10); } return { ok: true, lines: w === 'con' ? ['署名は3か所。3か所目の下に、小さな字があった。だれも読まなかった。', 'その晩から、家族は宿で寝ている。'] : ['荷車は1台で足りた。足りない物を、だれも言い出さなかった。', 'かまどには、まだ火が残っている。'], up: `${h.name}を自分の家にした` };
}
export const myHome = (g: Game, at = g.at): Home | null => { const m = mine(g, at); return m && m.hh !== EMPTY_HH ? homesOf(g, at)[m.hh] ?? null : null; };
export const homeName = (g: Game, at = g.at): string => { const m = mine(g, at); const h = myHome(g, at); return !m ? '' : m.by === 'wed' && g.life?.mate && KIN(g.life.mate.id)?.at === at ? `${g.life.mate.name}と暮らす家` : h ? `もとの${h.name}` : '自分の家'; };
/** 家を返す。工房のある家と、伴侶の家は返せない */
export function returnHome(g: Game): Said { const m = mine(g); if (!m) return say(false, '家がない'); if (g.dark?.base === g.at) return say(false, '工房がある'); if (m.by === 'wed') return say(false, '伴侶の家'); const h = myHome(g); delete lifeOf(g).homes[g.at]; if (!h || m.by === 'empty') { const n = Math.round(emptyCost(g) * 0.5); g.gold += n; return { ok: true, lines: ['鍵を、次の人に渡した。'], got: `お金+${n}` }; } if (m.by === 'buy') { const n = Math.round(homePrice(g, h) * 0.5); g.gold += n; return { ok: true, lines: [`${h.kin[0]!.name}は、北の角を見て、それから笑った。`], got: `お金+${n}` }; } addHeat(g, g.at, -25); for (const k of inHome(g, h)) { warm(g, k.id, 15); scare(g, k.id, -25); } return say(true, '鍵を返すと、家の者は礼を言いかけて、やめた。'); }
/** 貸し賃。家は、使っていない間もかせぐ */
export const rentOf = (at: string) => 8 + TOWN[at]!.level * 9;
/** きょうの実入りと、時のうつろい */
export function dayLife(g: Game) { const l = g.life; if (!l) return; for (const at of Object.keys(l.homes)) if (!isGlass(g, at)) g.gold += rentOf(at); for (const at of Object.keys(l.heat)) addHeat(g, at, -5); for (const [id, t] of Object.entries(l.ties)) { if (t.fear > 0 && g.day % 3 === 0) t.fear -= 1; /* いっしょに旅をする仲間の心は、離れない */ if (t.st === 'lover' && KIN(id) && g.day % 4 === 0) t.love = Math.max(30, t.love - 1); if (t.day !== undefined && t.day < g.day) { delete t.day; delete t.acts; } } }

/* ───── 店番 ───── */
/** 店や鍛冶場に立つ者。主人がいなければ、家の大人が代わる */
export function tending(g: Game, post: 'shop' | 'forge'): { name: string; hi: string } | null {
  const h = homesOf(g, g.at).find((x) => x.kin[0]!.post === post); if (!h || !gone(g, h.kin[0]!.id)) return null; const k = inHome(g, h).find(adult);
  return k ? { name: `${k.name}（店番）`, hi: hashPick([`${h.kin[0]!.name}が戻るまで、預かってるだけだから`, '値札は、そのままにしてある。字も、そのままに'], `${k.id}${g.day}`) } : { name: 'だれもいない', hi: '……' };
}
/** 通りを歩いている人。話せる3人は、いつもの所に立っている */
export const strollers = (g: Game): Kin[] => homesOf(g, g.at).flatMap((h) => inHome(g, h)).filter((k) => !k.folk && !(g.dark?.rite?.id === k.id && g.dark.rite.step > 0)).sort((a, b) => hashStr(`${a.id}${g.day}`) - hashStr(`${b.id}${g.day}`));

/* ───── 悪名 ───── */
export const HEATS: [number, string][] = [[75, 'お尋ね者'], [45, '悪党'], [20, 'うわさの人'], [1, 'ひそひそ話']]; export const heatText = (n: number) => HEATS.find(([k]) => n >= k)?.[1] ?? '';
/** 店の値に上のせされる割合。店主と結ばれていれば、逆に安くなる */
export const heatUp = (g: Game) => heatOf(g, g.at) * 0.0025; const wedTo = (g: Game, post: Kin['post']) => { const m = g.life?.mate; return !!m && townOfKin(m.id) === g.at && kinOf(g, m.id)?.post === post; }; export const shopKin = (g: Game) => (wedTo(g, 'shop') ? 0.12 : 0); export const forgeKin = (g: Game) => (wedTo(g, 'forge') ? 0.15 : 0);
export const fineOf = (g: Game) => heatOf(g, g.at) * (5 + TOWN[g.at]!.level * 3);
export function payFine(g: Game): Said { const n = fineOf(g); if (!n || g.gold < n) return say(false, 'お金が足りない'); g.gold -= n; addHeat(g, g.at, -100); return say(true, `詰め所の帳面から、${nameOf(g.hero)}の行が消えた。`); }

/* ───── 自由に書く ───── */
export type Ask = { t: 'act'; a: Act; gift?: Gift } | { t: 'way'; w: Way } | { t: 'gem' };
const RE: [RegExp, Ask][] = [
  [/結晶/, { t: 'gem' }], [/別れさせ|仲を裂|引き裂|仲たがい|けんかさせ|浮気.*(告げ|ばら|うそ)/, { t: 'act', a: 'rift' }], [/家.*(だま|騙|詐欺)|(だま|騙)(し|して).*家|権利書/, { t: 'way', w: 'con' }], [/追い出|立ち退|出て(い|行)け|居座|家.*(乗っ取|のっと|奪|うば|占領)/, { t: 'way', w: 'oust' }], [/家.*(買|ゆず|譲|売って|ほしい|欲しい)/, { t: 'way', w: 'buy' }],
  [/寝取|奪(う|い|って)|うば(う|い|って)|駆け落ち|かけおち|自分のもの|おれのもの|わたしのもの/, { t: 'act', a: 'steal' }], [/スリ|すり取|すって|財布|くすね|ぬす|盗|懐を/, { t: 'act', a: 'pick' }], [/脅|おど(す|し)|ゆす(る|り)|恐喝|金を出せ|よこせ/, { t: 'act', a: 'threat' }], [/結婚|求婚|プロポーズ|指輪|夫婦にな|いっしょになろ|一緒になろ/, { t: 'act', a: 'wed' }], [/別れ(る|よう|たい|て)/, { t: 'act', a: 'part' }],
  [/贈|おくり?物|プレゼント|あげ(る|よう)|差し入れ|渡す/, { t: 'act', a: 'gift' }], [/口説|くど(く|き)|好き(だ|です|よ)|愛して|デート|きれいだ|綺麗だ|かわいい|惚れ|付き合|恋人/, { t: 'act', a: 'woo' }], [/話|家族|調子|元気|仕事|暮らし|好きな(物|もの|食)|こんにちは|やあ|だれ|誰|名前|きょう|今日|天気|さいきん|最近|聞かせ/, { t: 'act', a: 'talk' }],
];
/** 書いた文から、その人にしたいことを読む。読めなければ null。しない、と書いたものは読まない */
export function readAsk(g: Game, k: Kin, s: string): Ask | null { const t = s.trim(); if (!t || /(ない|ません|やめ(る|よう|て))$/.test(t)) return null; const hit = RE.find(([re]) => re.test(t))?.[1]; if (!hit) { const x = giftsFor(g, k).find((y) => t.includes(giftName(y))); return x ? { t: 'act', a: 'gift', gift: x } : null; } if (hit.t === 'act' && hit.a === 'steal' && !mateOf(g, k)) return { t: 'act', a: 'woo' }; if (hit.t === 'act' && hit.a === 'gift') { const x = giftsFor(g, k).find((y) => t.includes(giftName(y))); return x ? { ...hit, gift: x } : hit; } return hit; }
export const traitText = (k: Kin) => TRAIT[k.trait].name;

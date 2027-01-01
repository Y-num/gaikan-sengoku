/** 酒場。客から話を聞き出す。話術が高いほど奥の席まで通され、情報の価値も上がる */
import { fairOf } from './fair';
import type { Game, Grade, Kind, Tale, Weapon } from './types';

import { find, craft, own, valueOf } from './gear';
import { WEAPONS } from './goods';
import { skillOf } from './grow';
import { KNOW_MAX, knows as skilled, learn, needFor } from './learn';
import { nameOf } from './people';
import { hear, innId, secretsOf, sitesAt, siteOf, type Site } from './sites';
import { onSale, rateOf, townName } from './towns';
import { bestMod } from './gifts';
import { TOWN, TOWN_IDS, WARE } from './wares';
import { check, type Check } from './trip';
import { clamp, hashStr, pick } from './rng';

/* ───── 店 ───── */
export interface Inn { name: string; drink: string; host: string; hi: string }
const I = (name: string, drink: string, host: string, hi: string): Inn => ({ name, drink, host, hi });
export const INNS: Record<string, Inn> = {
  fort: I('欠けた剣亭', '黒麦の大ジョッキ', '女主人ドーラ', 'けんかは外。うそは中。それだけ守っておくれ'), ferry: I('霧笛亭', '潮風の蒸留酒', '片耳のヨブ', '静かだろう。みんな、聞き耳を立ててるのさ'), forest: I('うろの酒場', '樹液の発泡酒', '年とった熊のバウ', '木の根につまずくなよ。根のほうが痛がる'), port: I('眠らない猫亭', '七色の果実酒', '双子の給仕', 'いらっしゃい。入口はこっち、出口は秘密'),
  mine: I('落盤亭', '鉄さび色のエール', 'つるはしのモーナ', '天井が鳴っても気にしないで。あいさつだから'), gate: I('通行止め亭', '赤い砂のぶどう酒', '元衛兵ダリオ', 'ここだけは、手形がなくても通してやる'), cathedral: I('懺悔亭', '修道院の黒酒', '破門されたペトロ', '告解なら向かいへ。うちは、そのあとに来る店だ'), castle: I('からの棺', '真夜中のぶどう酒', '青白いセレナ', '赤いほうは、お客様にはおすすめしませんわ'),
  frost: I('氷柱亭', '火の出る湯割り', '毛皮のグンナ', '戸を閉めな。話が凍っちまう'), whale: I('あばら骨亭', '鯨油の燗酒', '銛打ちのオーラ', '風の日は店ごと歌う。音痴だが、許してやってくれ'), oasis: I('最後のひと口亭', 'なつめやしの酒', '隠居した盗賊ラシード', '砂を落としてから座ってくれ。金は落としたままでいい'), tomb: I('王の枕亭', '千年寝かせた蜜酒', '包帯のネフ', '静かに飲む客が多くてね。半分は、飲んでもいない'),
  reef: I('赤珊瑚亭', '海賊の強い酒', '船を降りたアンヌ', '自慢話は1杯につき1つまで。店の決まりさ'), ember: I('灰かぶり亭', '溶岩の香草酒', '火消しのガド', '床が熱い席ほど安いよ'), cloud: I('雲の下亭', '朝露の濁り酒', '破戒僧ミン', '酒ではない。よくしゃべる水だ'), dusk: I('閉店まぎわ亭', '夕闇のカクテル', '影のうすい店主', 'もう閉めるところです。ずっと、そうなんです'),
};

/* ───── 客 ───── */
/** 話の種類。席の奥にいる客ほど、大きな話を知っている */
export type Topic = 'trade' | 'scout' | 'hunt' | 'lair' | 'den' | 'myth';
export const TOPIC: Record<Topic, { name: string; pic: string; seat: 0 | 1 | 2 }> = { trade: { name: 'もうけ話', pic: 'charm', seat: 0 }, scout: { name: '冒険地の下調べ', pic: 'eye', seat: 0 }, hunt: { name: '賞金首', pic: 'skull', seat: 1 }, lair: { name: '隠し場', pic: 'chest', seat: 1 }, den: { name: '闇市', pic: 'moon', seat: 2 }, myth: { name: '伝説の品', pic: 'orb', seat: 2 } };
export const SEATS = [{ name: 'カウンター', need: 0, diff: 1 }, { name: '常連の卓', need: 2, diff: 3 }, { name: '奥の席', need: 4, diff: 5 }] as const;
const WHO: Record<Topic, [string, string][]> = {
  trade: [['荷をなくした行商人', '聞いてくれよ。値が上がるって知ってたのに、荷がないんだ'], ['帳簿をかかえた男', '数字は正直だ。わたしは、そうでもない'], ['市場帰りの女', '手ぶらで帰るのは、売り切れた日だけさ'], ['酔った船荷係', '木箱の中身？　見てない。見てないが、重さでわかる']],
  scout: [['泥だらけの冒険者', '帰ってきたとこだ。半分だけ、な'], ['腕をつった斥候', '敵の数は数えた。自分の骨は、数え忘れた'], ['地図を売りそこねた男', 'この地図、線は正しいんだ。上下が逆なだけで'], ['若い羊飼い', '羊を追ってたら、とんでもない所に出ちまって']],
  hunt: [['手配書を貼る男', '貼っても貼っても、似てないって言われる'], ['傷だらけの賞金かせぎ', 'あいつは、おれには無理だ。あんたは知らん'], ['元看守の老人', '牢は悪くなかった。出ていったやつが悪い'], ['黒い服の未亡人', '礼なら払うよ。夫の最後の言葉が、あいつの名前でね']],
  lair: [['錠前師の弟子', '師匠が1つだけ、どこに作ったか言わない錠があるんです'], ['片目の密輸屋', '置いてきた荷の話だ。取りには戻れん'], ['ねむそうな古物商', 'この鍵、合う扉だけが見つからないんだよ'], ['夜逃げした執事', '旦那さまは逃げるとき、絨毯の下を3度ふり返りました']],
  den: [['手袋をはずさない男', '名前は聞くな。品の名前なら、教えてやる'], ['香水の強い女', '表の店は、品がお行儀よすぎると思わない？'], ['笑わない双子', '「買うか」「買わぬか」「見た時点で」「客だ」']],
  myth: [['何も飲まない老兵', '……その話を聞きに来た者は、30年ぶりだ'], ['王家の元書記', '史書から削った行を、わたしだけが覚えております'], ['目を閉じた吟遊詩人', '最後の一節だけ、ずっと歌っていない歌があるのです']],
};
export interface Guest { i: number; topic: Topic; role: string; hi: string; seat: 0 | 1 | 2 }
/** きょうの客。日と街で決まり、冒険から帰るたびに入れかわる */
export function guestsOf(g: Game): Guest[] { const q = (s: string) => `${g.seed}:${g.at}:${g.day}:${s}`; const turn = g.day + (hashStr(g.at) % 2); const far = tradeTowns(g).length > 0; const list: Topic[] = [far ? 'trade' : 'scout', 'scout', turn % 2 ? 'hunt' : 'lair', turn % 4 < 2 ? 'den' : 'myth']; return list.map((topic, i) => { const l = WHO[topic]; const [role, hi] = l[(hashStr(q(topic)) + i) % l.length]!; return { i, topic, role, hi, seat: TOPIC[topic].seat }; }); }

/* ───── きょうの店のようす ───── */
export interface Night { day: number; /** もう話した客 */ done: number[]; /** 場の空気。よいほど聞き出しやすい */ mood: number; /** もうした余興 */ acts: string[] }
export const nightOf = (g: Game): Night => { const n = g.inn[g.at]; return n && n.day === g.day ? n : { day: g.day, done: [], mood: 0, acts: [] }; };
const edit = (g: Game): Night => (g.inn[g.at] = nightOf(g));
export const MOOD_MAX = 3; const lift = (g: Game, n: number) => { const x = edit(g); x.mood = clamp(x.mood + n, 0, MOOD_MAX); };

/* ───── 話術 ───── */
/** 隊でいちばん口のうまい者と、その話術 */
export const talker = (g: Game) => [...g.party].sort((a, b) => skillOf(g.members[b]!, 'talk') - skillOf(g.members[a]!, 'talk'))[0]!;
export const talkOf = (g: Game) => skillOf(g.members[talker(g)]!, 'talk');
export const VALUE_MAX = 5;
/** 聞き出せる情報の価値。話術で決まり、大成功とおごりで1つずつ上がる */
export const valueAt = (talk: number, plus = 0) => clamp(1 + Math.floor(talk * 0.7) + plus, 1, VALUE_MAX);
export const seated = (g: Game, x: Guest) => talkOf(g) >= SEATS[x.seat].need;
export const askCheck = (g: Game, x: Guest): Check => check(g, 'talk', Math.max(0, SEATS[x.seat].diff - nightOf(g).mood), `${x.role}から聞き出す`, talker(g));
const POINT: Record<Grade, number> = { great: 3, good: 2, miss: 1, bomb: 1 };
/** 話すほど口がうまくなる。段が上がったら、その知らせを返す */
function train(g: Game, grade: Grade): string | null { const m = g.members[talker(g)]!; const lv = skilled(m, 'talk'); if (lv >= KNOW_MAX) return null; const k: Kind = 'talk'; const need = needFor(k, lv); m.prac[k] = (m.prac[k] ?? 0) + POINT[grade]; if (m.prac[k]! < need) return null; m.prac[k]! -= need; learn(m, k); return `${nameOf(m.id)}の話術が${lv + 1}段になった`; }
export const drinkCost = (g: Game) => Math.round((20 + TOWN[g.at]!.level * 12) * (1 - (fairOf(g)?.drink ?? 0)));

/* ───── 聞いた話 ───── */
/** 下調べの深さごとに、盤ではじめからわかること */
export const TIPS = ['', '宝箱が見える', '宝箱・灯・目的地が見える', '宝箱・灯・目的地・罠が見える', '宝箱・灯・目的地・罠が見え、主が弱っている', '宝箱・灯・目的地・罠が見え、主が弱り、隠し宝が1つ増える'] as const;
export const tipKey = (t: Tale) => t.site ?? (t.main ? `tale:${t.id}` : ''); export const tipOf = (g: Game, t: Tale) => g.tips[tipKey(t)] ?? 0;
export const tipSite = (g: Game, id: string, v: number) => { g.tips[id] = Math.max(g.tips[id] ?? 0, clamp(v, 1, VALUE_MAX)); };
/** 聞いたまま果たしていない、賞金首と隠し場 */
export const SECRET_MAX = 3; const unmet = (g: Game) => secretsOf(g, g.at).filter((x) => !(g.sites[x.id]?.lv ?? 0));
export const CLUES = 3; export const DEN_DAYS = 3; export const DEN_RATE = [1.3, 1.2, 1.1, 1, 0.85] as const;
export const denHere = (g: Game) => (g.den && g.den.at === g.at && g.den.till > g.day ? g.den : null);
const tradeTowns = (g: Game) => TOWN_IDS.filter((id) => id !== g.at && g.heard.includes(id));
export interface News { lines: string[]; v: number; /** 地図で見られるもの */ show?: { id: string; name: string }; /** ひらけたもの */ open?: { tag: string; name: string; text: string }; up?: string | null; ok: boolean }
const hidden = (g: Game, kind: 'hunt' | 'lair' | 'myth', v: number): Site => { const n = g.heard.filter((id) => id.startsWith(`${kind}:${g.seed}:${g.at}:`)).length; const x = siteOf(innId(kind, g.seed, g.at, v, n))!; hear(g, x.id); return x; };
const TELL: Record<Topic, (g: Game, v: number, main: Tale | undefined) => News> = {
  trade: (g, v) => { const o = tradeTowns(g).flatMap((t) => [...new Set([...onSale(g), ...Object.keys(g.goods)])].filter((w) => WARE[w] && WARE[w]!.town !== t).map((w) => ({ t, w, n: (rateOf(g, w, t) - rateOf(g, w)) * WARE[w]!.price }))).sort((a, b) => b.n - a.n); const x = v >= 4 ? o[0]! : o[Math.floor(hashStr(`${g.seed}${g.day}${g.at}`) % Math.max(1, Math.ceil(o.length / v)))]!; const k = `${x.t}:${x.w}`; const up = 0.2 + v * 0.12; g.market[k] = clamp((g.market[k] ?? 0) + up, -0.6, 1); const now = Math.round(WARE[x.w]!.price * rateOf(g, x.w, x.t) * 0.94); return { ok: true, v, lines: [`「${townName(x.t)}で、${WARE[x.w]!.name}がまるで足りていない。いま持っていけば、言い値で売れる」`], show: { id: x.t, name: townName(x.t) }, open: { tag: '相場が動いた', name: `${townName(x.t)}の${WARE[x.w]!.name}`, text: `買い値 ${now}（+${Math.round(up * 100)}%）` } }; },
  scout: (g, v, main) => { const o = [...sitesAt(g, g.at), ...secretsOf(g, g.at)].map((x) => ({ id: x.id, name: x.name, n: (g.tips[x.id] ?? 0) * 20 + (g.sites[x.id]?.lv ?? 0) })); if (main?.main && main.place === g.at) o.unshift({ id: `tale:${main.id}`, name: main.title, n: (g.tips[`tale:${main.id}`] ?? 0) * 20 - 1 }); const x = o.sort((a, b) => a.n - b.n)[0]!; tipSite(g, x.id, v); return { ok: true, v, lines: [v >= 4 ? `「${x.name}か。中は、目をつぶっても歩ける。主のぐあいが悪いのも、この目で見た」` : v >= 2 ? `「${x.name}なら、途中まで入った。どこに何があるかは、だいたい描ける」` : `「${x.name}だろ。箱があったのは覚えてる。……重くて、持って帰れなかった」`], show: { id: x.id.startsWith('tale:') ? g.at : x.id, name: x.name }, open: { tag: '下調べ', name: x.name, text: TIPS[g.tips[x.id]!]! } }; },
  hunt: (g, v) => { const x = hidden(g, 'hunt', v); return { ok: true, v, lines: [`「${x.name}だよ。${x.desc}」`, '「首を持って帰れば、賞金はあんたのものだ」'], show: { id: x.id, name: x.name }, open: { tag: '賞金首', name: x.name, text: prizeText(x) } }; },
  lair: (g, v) => { const x = hidden(g, 'lair', v); return { ok: true, v, lines: [`「${x.name}。${x.desc}」`, '「この話は、ここに置いていくよ。あとは、あんたのものだ」'], show: { id: x.id, name: x.name }, open: { tag: '隠し場', name: x.name, text: prizeText(x) } }; },
  den: (g, v) => { const lv = TOWN[g.at]!.level; const min = [1, 1, 2, 2, 3][v - 1]!; const stock = Array.from({ length: 4 }, (_, i) => ({ ...find(lv + 1, lv + v * 0.5, { luck: bestMod(g, 'luck') + v * 6, min, only: i < 2 ? 'w' : 'x' }), id: -101 - i })); g.den = { at: g.at, till: g.day + DEN_DAYS, v, stock }; return { ok: true, v, lines: ['「裏口をたたけ。3回、間をあけて、1回だ」', '「品がなくなるか、日がすぎたら、そこはただの壁にもどる」'], open: { tag: '闇市がひらいた', name: `${townName(g.at)}の裏口`, text: `${DEN_DAYS}日のあいだ　${['良品', '良品', '稀品', '稀品', '秘宝'][v - 1]}以上` } }; },
  myth: (g, v) => { g.clues += v >= 5 ? 2 : 1; if (g.clues < CLUES) return { ok: true, v, lines: [pick(['「名は言えぬ。ただ、あれは折れたことがない。持ち主のほうが、先に折れた」', '「3つの国が、あれをさがして滅びた。4つ目は、さがさなかったので残った」', '「眠っているのではない。待っているのだ」'])], open: { tag: '伝説の手がかり', name: `${g.clues}/${CLUES}`, text: 'ありかが、少しずつ見えてきた' } }; g.clues -= CLUES; const x = hidden(g, 'myth', VALUE_MAX); return { ok: true, v: VALUE_MAX, lines: ['これまでに聞いた話が、1つの場所を指した。', `「……そうだ。${x.name}。${x.desc}」`], show: { id: x.id, name: x.name }, open: { tag: '伝説のありか', name: x.name, text: prizeText(x) } }; },
};
/** 話を聞き出した結果。しくじると、その客はきょうは話してくれない */
export function listen(g: Game, x: Guest, grade: Grade, treat: boolean, main?: Tale): News {
  edit(g).done.push(x.i); const v = valueAt(talkOf(g), Number(grade === 'great') + Number(treat)); const r: News = grade === 'miss' ? { ok: false, v: 0, lines: [pick(['「……いや、しゃべりすぎた。忘れてくれ」', '話は天気のことへ流れ、そのまま帰ってこなかった。', '「あんた、それを聞いてどうする」。客は背を向けた。'])] } : grade === 'bomb' ? { ok: false, v: 0, lines: ['聞き方がまずかった。客は席を立ち、店の空気が冷えた。'] } : TELL[x.topic](g, v, main); if (grade === 'bomb') lift(g, -1); r.up = train(g, grade); return r;
}
/** いま話を聞けない訳。聞けるなら null */
export function blocked(g: Game, x: Guest): string | null { return !seated(g, x) ? `話術${SEATS[x.seat].need}` : nightOf(g).done.includes(x.i) ? '聞いた' : (x.topic === 'hunt' || x.topic === 'lair') && unmet(g).length >= SECRET_MAX ? '先の話がまだ' : null; }

/* ───── 余興 ───── */
export interface Act { id: string; name: string; kind?: Kind; cost?: (g: Game) => number; ok: string; ng: string }
export const ACTS: Act[] = [
  { id: 'round', name: '全員におごる', cost: (g) => 45 + TOWN[g.at]!.level * 25, ok: '店じゅうのジョッキが上がった。名前を、もう覚えられている。', ng: '' },
  { id: 'tale', name: '旅の話を語る', kind: 'lore', ok: '語り終えると、隣の卓まで静かになっていた。', ng: '山場の前で、みな自分の話を始めた。' },
  { id: 'arm', name: '腕相撲をする', kind: 'tough', ok: '卓が鳴り、歓声が上がった。負けた男が、いちばん笑っている。', ng: '負けた。腕より先に、ジョッキが倒れた。' },
  { id: 'card', name: '札遊びをする', kind: 'eye', cost: (g) => 30 + TOWN[g.at]!.level * 10, ok: '最後の札をめくると、ため息と拍手がいっしょに起きた。', ng: '札は、最後までこちらを向かなかった。' },
];
export const actCheck = (g: Game, a: Act): Check => check(g, a.kind!, 2, a.name);
/** 余興は、1日に1つずつ。場がなごむと、聞き出しやすくなる */
export function perform(g: Game, a: Act, grade: Grade): { ok: boolean; text: string; gold: number } {
  const c = a.cost?.(g) ?? 0; const ok = grade === 'good' || grade === 'great'; edit(g).acts.push(a.id); const gold = a.id === 'round' ? -c : a.id === 'card' ? (ok ? c * (grade === 'great' ? 2 : 1) : -c) : 0; g.gold = Math.max(0, g.gold + gold); if (ok) lift(g, grade === 'great' ? 2 : 1); else if (grade === 'bomb') lift(g, -1); return { ok, text: ok ? a.ok : a.ng, gold };
}

/* ───── 自由に話しかける ───── */
export type Said = { t: 'topic'; topic: Topic } | { t: 'act'; id: string } | null;
const SAY: [RegExp, Topic][] = [[/伝説|神話|名剣|聖剣|魔剣|最強の(武器|剣)/, 'myth'], [/闇市|裏(の店|口|で|市)|密売|密輸|掘り出し物|ヤミ/, 'den'], [/賞金|手配|お尋ね|おたずね|悪党|首/, 'hunt'], [/隠し|かくし|秘密|ひみつ|宝|財宝|埋/, 'lair'], [/もうけ|もうか|儲|稼|かせ|相場|高く売|値上が|商売|特産/, 'trade'], [/下調べ|冒険地|罠|敵の数|中の様子|地図|行ってきた|帰ってきた/, 'scout']];
export function readSaid(s: string): Said { if (/腕相撲|力比べ|力くらべ/.test(s)) return { t: 'act', id: 'arm' }; if (/札|カード|賭|さいころ|サイコロ|ばくち|博打|勝負/.test(s)) return { t: 'act', id: 'card' }; if (/(全員|みんな|皆|店じゅう|全部).*(おご|奢|酒|一杯|1杯)|乾杯|おごる|奢る/.test(s)) return { t: 'act', id: 'round' }; if (/歌|うた|語る|語り|物語|武勇伝|踊|演奏|芸/.test(s)) return { t: 'act', id: 'tale' }; const x = SAY.find(([re]) => re.test(s)); return x ? { t: 'topic', topic: x[1] } : null; }

/* ───── ほうび ───── */
const bounty = (x: Site) => Math.round((110 + x.v! * 75) * (1 + TOWN[x.at]!.level * 0.15) / 10) * 10; const FLOOR = [1, 1, 2, 2, 3];
/** はじめて果たしたときにもらえるもの */
export const prizeText = (x: Site) => (x.inn === 'hunt' ? `賞金 ${bounty(x)}${x.v! >= 4 ? '　稀品以上が1つ' : ''}` : x.inn === 'lair' ? `${['良品', '良品', '稀品', '稀品', '秘宝'][x.v! - 1]}以上が1つ${x.v! >= 4 ? '　拡張の宝珠' : ''}` : x.inn === 'myth' ? '伝説の品が1つ' : '');
export function spoil(g: Game, x: Site): { gold: number; gear?: Weapon; orb?: boolean } | null {
  if (!x.inn) return null; const lv = TOWN[x.at]!.level; const luck = bestMod(g, 'luck'); const v = x.v!; if (x.inn === 'hunt') { const gold = bounty(x); g.gold += gold; return { gold, ...(v >= 4 ? { gear: own(g, find(lv + 1, lv + v * 0.5, { luck, min: 2 })) } : {}) }; }
  if (x.inn === 'lair') { if (v >= 4) g.bag.orb += 1; return { gold: 0, gear: own(g, find(lv + 1, lv + v * 0.5, { luck, min: FLOOR[v - 1]! })), ...(v >= 4 ? { orb: true } : {}) }; }
  const o = WEAPONS.filter((w) => w.id !== 'crownblade' && w.id !== 'wolfblade' && w.rank <= lv + 2 && w.rank >= lv); return { gold: 0, gear: own(g, craft(pick(o.length ? o : WEAPONS).id, lv + 3, { rar: 4 })) };
}

/* ───── 闇市 ───── */
export const denPrice = (g: Game, w: Weapon) => Math.round(valueOf(w) * DEN_RATE[(g.den?.v ?? 1) - 1]!);
export function buyDen(g: Game, w: Weapon): Weapon | null { const d = denHere(g); const n = denPrice(g, w); if (!d || g.gold < n || !d.stock.includes(w)) return null; g.gold -= n; d.stock = d.stock.filter((x) => x !== w); return own(g, w); }



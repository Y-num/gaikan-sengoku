/** クエスト。街の掲示板に日がわりで並ぶものと、街ごとに3話つづくもの。進みは、遊びの中で数えた出来事から自動で増える */
import { fellows, knowsTower } from './tower';
import { known, type Veil } from './unveil';
import { TOWERS } from './spire';
import type { Elem, Game, ItemId, Line, Quest } from './types';
import { FOES } from './foes';
import { PLACES } from './places';
import { ELEM } from './kinds';
import { ITEMS } from './goods';
import { craft, own } from './gear';
import { dropWare, giveWare, lvOf, profit, siteLv, siteOf, sitesAt, trust } from './towns';
import { hear, knownTowns } from './sites';
import { TOWN, WARE } from './wares';
import { chance, clamp, irand, pick } from './rng';

export const QUEST_MAX = 6;
/** 進みを数える種類。stat は、遊びのあちこちで数える出来事の名と同じ */
interface Form { id: string; from: number; w: number; make: (g: Game, at: string, r: number) => { stat: string; need: number; title: string; text: string; who: string; pay?: number; ware?: string } | null }
const EL: Elem[] = ['fire', 'metal', 'water', 'wood', 'earth']; const few = (n: number, r: number) => Math.round(n * (1 + r * 0.22));
/** 行ける塔に、所属する仲間がいるか */
const inTower = (g: Game) => TOWERS.some((t) => knowsTower(g, t.id) && fellows(g, t.id).length > 0);
const FORMS: Form[] = [
  { id: 'hunt', from: 1, w: 9, make: (_g, at, r) => { const id = pick(PLACES[at]!.foes.filter((f) => FOES[f])); const n = few(irand(3, 5), r); return { stat: `slay:${id}`, need: n, title: `${FOES[id]!.name}を追いはらう`, text: `${FOES[id]!.name}を${n}体たおす`, who: pick(['荷車の御者', '街の門番', '畑の主']), pay: 1.1 }; } },
  { id: 'wins', from: 1, w: 5, make: (_g, _a, r) => { const n = few(6, r); return { stat: 'wins', need: n, title: '街道の見まわり', text: `戦いに${n}回勝つ`, who: '街の衛兵長' }; } },
  { id: 'elite', from: 2, w: 5, make: (_g, _a, r) => { const n = 1 + Math.floor(r / 3); return { stat: 'elite', need: n, title: '手配書', text: `エリートの敵を${n}体たおす`, who: '賞金首の受付', pay: 1.3 }; } },
  { id: 'boss', from: 1, w: 4, make: () => ({ stat: 'boss', need: 1, title: '大物しとめ', text: '名のある敵を1体たおす', who: '酒場の常連', pay: 1.1 }) },
  { id: 'crack', from: 2, w: 3, make: () => ({ stat: 'crack', need: 2, title: '構えをくずせ', text: '敵の大技を2回くずす', who: '老いた剣術師範' }) },
  { id: 'chest', from: 1, w: 6, make: (_g, _a, r) => { const n = few(4, r); return { stat: 'chest', need: n, title: '古い品さがし', text: `宝箱を${n}個開ける`, who: '骨董屋' }; } },
  { id: 'lamp', from: 1, w: 6, make: (_g, _a, r) => { const n = few(3, r); return { stat: 'lamp', need: n, title: '灯守りの手伝い', text: `消えた灯か装置を${n}つともす`, who: '年とった灯守り' }; } },
  { id: 'cast', from: 1, w: 5, make: (g) => { const own2 = EL.filter((e) => g.party.some((id) => g.members[id]!.know[e] || g.members[id]!.board.some((p) => p?.kind === e))); if (!own2.length) return null; const e = pick(own2); return { stat: `cast:${e}`, need: 3, title: `${ELEM[e].name}の魔法の記録`, text: `盤の上で、${ELEM[e].name}の魔法を3回決める`, who: '巡回の魔法学者' }; } },
  { id: 'cross', from: 1, w: 4, make: () => ({ stat: 'cross', need: 2, title: '道しるべづくり', text: '川や崖などの難所を2回越える', who: '地図描き' }) },
  { id: 'great', from: 1, w: 3, make: () => ({ stat: 'great', need: 3, title: '腕前を見せてくれ', text: '冒険で大成功を3回出す', who: 'ギルドの書記' }) },
  { id: 'feat', from: 1, w: 3, make: () => ({ stat: 'feat', need: 2, title: 'だれもしないこと', text: '自由な行いを2回成功させる', who: '退屈な貴族の子', pay: 1.1 }) },
  { id: 'site', from: 1, w: 9, make: (g, at) => { const x = pick(sitesAt(g, at)); return { stat: `site:${x.id}`, need: 1, title: `${x.name}の調べ`, text: `冒険地「${x.name}」を果たす（${siteLv(g, x.id)}段でなくてもよい）`, who: pick(['街の長', '調べもの好きの司祭', '測量士']), pay: 1.25 }; } },
  { id: 'map', from: 1, w: 5, make: () => ({ stat: 'survey', need: 1, title: '白い地図をうめる', text: '1つの冒険で、盤の8割をめくって果たす', who: '地図描き', pay: 1.2 }) },
  { id: 'floor', from: 1, w: 5, make: (_g, _a, r) => { const n = 1 + Math.floor(r / 2); return { stat: 'floors', need: n, title: '百層のたより', text: `百層の迷宮で、層を${n}つ踏破する`, who: '迷宮の番人', pay: 1.15 }; } },
  { id: 'ware', from: 1, w: 9, make: (g, at, r) => { const q = TOWN[at]!; const known = knownTowns(g).map((t) => t.ware).filter((id) => id !== q.ware); const want = q.wants.filter((id) => known.includes(id)); const x = WARE[want.length && chance(0.65) ? pick(want) : pick(known)]!; const n = 2 + Math.floor(r / 3); return { stat: 'ware', need: n, ware: x.id, title: `${x.name}がほしい`, text: `${x.name}を${n}つ届ける（${PLACES[x.town]!.name}の名産）`, who: pick(['市場の女主人', '旅籠の料理番', '仕立て屋']), pay: 0.5 + (x.price * n) / 90 }; } },
  { id: 'sway', from: 2, w: 3, make: () => ({ stat: 'sway', need: 1, title: '話せばわかる', text: '敵を1組、仲間に引き入れる', who: '物しずかな修道士', pay: 1.2 }) },
  { id: 'find', from: 1, w: 6, make: () => ({ stat: 'found', need: 1, title: '地図にない場所', text: '街の人に聞くか、道で見つけて、新しい場所を1つ地図に足す', who: '測量士の親方', pay: 1.35 }) },
  { id: 'chat', from: 1, w: 5, make: () => ({ stat: 'chat', need: 3, title: '街の声を聞く', text: '街の人から、話を3つ聞き出す', who: 'うわさ好きの床屋' }) },
  { id: 'study', from: 1, w: 4, make: (g) => (inTower(g) ? { stat: 'study', need: 1, title: '実験の手伝い', text: '魔術師塔で、研究を1つ成功させる', who: 'こげくさい助手', pay: 1.2 } : { stat: 'letter', need: 1, title: '塔からの手紙', text: '街の術士と仲良くなり、魔術師塔への紹介状を1通書いてもらう', who: 'とんがり帽子の使い', pay: 1.4 }) },
  { id: 'brew', from: 1, w: 4, make: (g) => (inTower(g) ? { stat: 'brew', need: 2, title: '釜の火を絶やすな', text: '魔術師塔で、錬金を2つ成功させる', who: 'すすけた釜番', pay: 1.3 } : null) },
  { id: 'imbue', from: 1, w: 4, make: (g) => (Object.keys(g.lab.made).length ? { stat: 'imbue', need: 1, title: '魔法の品を見たい', text: '鍛冶で、品に魔法を1つ付ける', who: '目のない収集家', pay: 1.2 } : null) },
  { id: 'inn', from: 1, w: 5, make: () => ({ stat: 'inn', need: 2, title: '酒場の耳', text: '酒場の客から、話を2つ聞き出す', who: 'あぶれた新聞書き', pay: 1.1 }) },
  { id: 'star', from: 1, w: 4, make: () => ({ stat: 'perfect', need: 1, title: '見事な仕事', text: '物語か冒険地を、星3つで果たす', who: 'ギルドの長', pay: 1.2 }) },
];
/** まだ出会っていない仕組みの仕事は、貼り出さない */
const NEEDS: Partial<Record<string, Veil>> = { floor: 'deep', ware: 'wares', study: 'mage', brew: 'mage', imbue: 'rune', sway: 'sway' };
const MARK: ItemId[] = ['salve', 'elixir', 'whet', 'iron', 'rope', 'food', 'cloth', 'log'];
/** 掲示板に並べるクエストを1つ */
export function newQuest(g: Game, at: string, rank: number, not: string[]): Quest | null {
  const r = clamp(Math.max(TOWN[at]!.level, rank), 1, 6); const o = FORMS.filter((f) => f.from <= r && !not.includes(f.id) && (!NEEDS[f.id] || known(g, NEEDS[f.id]!))); let n = irand(0, o.reduce((s, f) => s + f.w, 0) - 1); const f = o.find((x) => (n -= x.w) < 0) ?? o[0]; const x = f?.make(g, at, r); if (!f || !x) return null;
  const pay = Math.round(((55 + r * 32) * (x.pay ?? 1) * (0.9 + irand(0, 20) / 100)) / 5) * 5; const item = chance(0.45) ? { item: pick(MARK), n: irand(1, 2) } : chance(0.3) ? { ware: TOWN[at]!.ware, n: 1 } : {}; g.seq += 1; return { id: `q${g.seq}`, form: f.id, at, stat: x.stat, need: x.need, have: 0, title: x.title, text: x.text, who: x.who, gold: pay, trust: 8 + r * 2, fame: 1 + Math.floor(r / 2), ...(x.ware ? { ware: x.ware } : {}), ...('item' in item ? { gift: [item.item!, item.n!] } : 'ware' in item ? { gift: [item.ware!, item.n!] } : {}) };
}
export const boardSize = (g: Game, at: string) => 3 + (lvOf(g, at) >= 2 ? 1 : 0) + (lvOf(g, at) >= 4 ? 1 : 0);
/** 掲示板を入れかえる */
export function pinUp(g: Game, rank: number, towns: string[]) { g.posts = {}; for (const at of towns) { const list: Quest[] = []; for (let i = 0; i < 20 && list.length < boardSize(g, at); i++) { const q = newQuest(g, at, rank, [...list, ...g.quests.filter((x) => x.at === at)].map((x) => x.form)); if (q) list.push(q); } g.posts[at] = list; } }
/** 頼まれごとで名の出た場所は、地図に書きこまれる */
const lead = (g: Game, q: Quest) => { const x = siteOfQuest(q); if (x) hear(g, x.id); };
export function takeQuest(g: Game, id: string): boolean { if (taken(g) >= QUEST_MAX) return false; for (const list of Object.values(g.posts)) { const i = list.findIndex((q) => q.id === id); if (i >= 0) { const [x] = list.splice(i, 1); g.quests.push(x!); lead(g, x!); return true; } } return false; }
export const dropQuest = (g: Game, id: string) => { g.quests = g.quests.filter((q) => q.id !== id); };
/** 出来事を数える。果たしたクエストを返す */
export function questStep(g: Game, stat: string, n = 1): Quest[] { const out: Quest[] = []; for (const q of g.quests) { if (q.stat !== stat || q.have >= q.need) continue; q.have = Math.min(q.need, q.have + n); if (q.have >= q.need) out.push(q); } return out; }
/** 新しい土地への道を教わるための頼みごと。受けられる数には入らない */
const ROAD_JOB: Record<string, [title: string, stat: string, need: number, text: string]> = { north: ['海図の切れはし', 'chest', 2, '海図の切れはしが、どこかの箱に入っている。宝箱を2つ開けて、さがしてほしい'], east: ['隊商の道', 'wins', 4, '隊商の道が荒れている。戦いに4回勝って、静かにしてほしい'], south: ['船の灯', 'lamp', 2, '夜の船が、灯を見失って困っている。消えた灯か装置を、2つともしてほしい'], high: ['空をふさぐもの', 'boss', 1, '雲の道に、大きな影が居すわっている。名のある敵を1体、たおしてほしい'] };
export const roadQuest = (g: Game, to: string) => g.quests.find((q) => q.road === to);
export function addRoad(g: Game, at: string, to: string, who: string): Quest { const [title, stat, need, text] = ROAD_JOB[TOWN[to]!.land]!; g.seq += 1; const q: Quest = { id: `q${g.seq}`, form: 'road', at, stat, need, have: 0, title, text, who, gold: 40, trust: 10, fame: 2, road: to }; g.quests.push(q); return q; }
/** 受けている数。道の頼みは数えない */
export const taken = (g: Game) => g.quests.filter((q) => !q.road).length;
/** 品を届けるクエストは、手もとの数で決まる */
export const haveOf = (g: Game, q: Quest) => (q.ware ? Math.min(q.need, g.goods[q.ware] ?? 0) : q.have);
export const ready = (g: Game, q: Quest) => haveOf(g, q) >= q.need;
/** 報告する。お礼をもらい、街の信用が上がる。品を届けるものは、頼まれた街でだけ渡せる */
export function report(g: Game, id: string): { q: Quest; up: number | null; prize?: string } | null {
  const q = g.quests.find((x) => x.id === id); if (!q || !ready(g, q) || (q.ware && q.at !== g.at)) return null; if (q.ware) dropWare(g, q.ware, q.need); g.gold += q.gold; if (q.gift) { const [k, n] = q.gift; if (WARE[k]) giveWare(g, k, n); else if (Object.hasOwn(ITEMS, k)) g.bag[k as ItemId] += n; } dropQuest(g, id); g.served += 1; if (q.road) hear(g, q.road); profit(g, 6 + q.trust / 2); let prize: string | undefined;
  if (q.saga !== undefined) { g.sagas[q.at] = q.saga + 1; const s = SAGAS[q.at]![q.saga]!; if (s.prize) { const w = own(g, { ...craft(s.prize, 2 + TOWN[q.at]!.level * 1.6, { rar: 3 }), q: 1.16 }); prize = w.def; } } return { q, up: trust(g, q.at, q.trust), ...(prize ? { prize } : {}) };
}
export const giftText = (q: Quest) => (q.gift ? `${WARE[q.gift[0]]?.name ?? ITEMS[q.gift[0] as ItemId]?.name}×${q.gift[1]}` : '');

/* ───── 街ごとの続きもの ───── */
export interface Saga { title: string; who: string; open: Line[]; stat: string; need: number; text: string; ware?: string; close: Line[]; /** 結びで手に入る品 */ prize?: string }
const q = (title: string, who: string, stat: string, need: number, text: string, open: string[], close: string[], more: { ware?: string; prize?: string } = {}): Saga => ({ title, who, stat, need, text, open: open.map((x) => [null, x] as Line), close: close.map((x) => [null, x] as Line), ...more });
export const SAGAS: Record<string, Saga[]> = {
  fort: [
    q('鳴らない角笛', '隊長の未亡人', 'site:fort:1', 1, '冒険地「崩れた見張り塔」を果たす', ['砦の隅で、古い角笛をみがく人がいる。', '「夫は塔で見張りをしていました。最後の晩、角笛は鳴らなかった。なぜ鳴らなかったのか、それだけが知りたいのです」'], ['塔の床に、角笛の吹き口だけが落ちていた。歯の跡がついている。', '「……吹こうとしたのね。吹き口が、先に割れていた」その人は、はじめて笑った。']),
    q('狼の足あと', '隊長の未亡人', 'slay:wolf', 6, 'グレイウルフを6体たおす', ['「吹き口を割ったのは、狼の牙です。まだ、あの丘にいるはず」', '頼みごとは短かった。声は震えていない。'], ['群れの1頭の首に、革ひもが巻かれていた。ひもの先に、小さな銀の輪。', '「私の指輪です。夫が、持っていった」']),
    q('砦に鳴る音', '隊長の未亡人', 'lamp', 4, '消えた灯か装置を4つともす', ['「灯がともれば、だれかが帰ってくる道になる。あの人の代わりに、ともしてください」'], ['夜、砦から見えるところに、灯が並んだ。', '直した角笛が鳴った。長く、まっすぐな音だった。だれも攻めてこない夜に鳴る角笛を、街の者ははじめて聞いた。'], { prize: 'wolfcoat' }),
  ],
  ferry: [
    q('帰らない船', '船大工の弟子', 'cross', 2, '川や崖などの難所を2回越える', ['「師匠の船が、霧から戻らない。浅瀬の道を覚えた人に、いっしょに探してほしい」'], ['流れ着いた舵には、師匠の焼き印があった。折れた所は、刃物で切られている。', '「だれかが、わざと……」']),
    q('霧の中の鐘', '船大工の弟子', 'site:ferry:2', 1, '冒険地「古い灯台」を果たす', ['「霧の夜、灯台のほうから鐘が聞こえるんです。灯台に、鐘なんてないのに」'], ['灯台の上の部屋に、船の鐘と、寝床と、師匠がいた。', '「灯を守っておる。だれかがやらんと、船が沈む」舵を切ったのは、自分だという。帰らないために。']),
    q('灯台守りの弁当', '船大工の弟子', 'ware', 3, '灰狼の羊毛を3つ届ける', ['「師匠は帰らないそうです。なら、せめて寒くないように。羊の毛を、3つ」'], ['灯台の窓に、ひと晩じゅう灯がともった。', '弟子は、船に新しい舵をつけた。灯台へ、毎日1度、弁当を運ぶための船だ。'], { ware: 'wool', prize: 'lifestone' }),
  ],
  forest: [
    q('名のない子', '獣の民の長老', 'chest', 4, '宝箱を4個開ける', ['「森では、名は拾うものだ。あの子はまだ、名を拾っておらぬ。外の品を見せてやってくれ」'], ['子どもは、古い箱の留め金をいちばん気に入った。', '「かちり、って言う。これ、ぼくの音」']),
    q('森を焼いた者', '獣の民の長老', 'cast', 4, '盤の上で、魔法を4回決める', ['「あの子の親は、森を焼いた魔法使いだ。魔法は、焼くだけのものではないと、見せてやりたい」'], ['子どもは、凍った川の上を3回往復した。風にさらわれた帽子を、2回追いかけた。', '「ぼくも、できる？」長老は長いあいだ、だまっていた。']),
    q('拾った名', '獣の民の長老', 'site:forest:2', 1, '冒険地「石の輪」を果たす', ['「名は、石の輪で告げる。道をひらいてくれ。あの子が、自分の足で歩けるように」'], ['輪の中で、子どもは大きな声で言った。「カチリ！」', '長老は笑いすぎて、杖を落とした。森でいちばん短い名が、森でいちばん長く語られることになる。'], { prize: 'catclaw' }),
  ],
  port: [
    q('帳面の空白', '両替商の娘', 'site:port:0', 1, '冒険地「夜市の裏通り」を果たす', ['「父の帳面に、毎月1行だけ白い所があるの。金額だけあって、相手の名がない」'], ['裏通りの帳面には、同じ日に同じ額の入りがあった。受け取り人は「子どもたち」。', '「……父さん、だれに払ってたの？」']),
    q('海の見える孤児院', '両替商の娘', 'ware', 3, '月の蜜を3つ届ける', ['「見つけたわ。丘の上の孤児院。父は、沈んだ船の乗り手の子を、ずっと養ってた。手ぶらじゃ行けないでしょ。甘いものを」'], ['子どもたちは、蜜を分ける順番で大げんかをした。', '院長がこっそり言う。「沈んだ船に、保険をかけたのはあの方です。沈むと知っていて」'], { ware: 'honey' }),
    q('白い行に書く名', '両替商の娘', 'site:port:2', 1, '冒険地「幽霊船」を果たす', ['「船底に、乗り手の名簿があるはず。白い行に、ちゃんと名前を書きたいの」'], ['名簿には31人の名があった。娘は、ひと晩かけて書き写した。', '翌月から、両替屋の看板が変わった。「三十一人商会」。利子は、街でいちばん安い。'], { prize: 'hourglass' }),
  ],
  mine: [
    q('歌う坑道', '耳の遠い坑夫', 'site:mine:0', 1, '冒険地「第三坑道」を果たす', ['「三番坑が歌うんだ。わしの耳でも聞こえる。だれも信じんがね」'], ['巻き上げ機が動くと、坑道の奥で低い音が鳴った。骨が、風でふるえている。', '「ほらな。あれは子守歌だ。わしの母さんが歌ってた」']),
    q('骨の言いぶん', '耳の遠い坑夫', 'slay:bones', 6, '骨の兵を6体たおす', ['「骨が起きるのは、掘り方が乱暴だからだ。静かにさせてやってくれ。そのあとで、掘り方を変えさせる」'], ['静かになった坑道で、坑夫は壁に手をあてた。', '「うん。礼を言ってる」本当かどうかは、だれにもわからない。']),
    q('最後の一掘り', '耳の遠い坑夫', 'site:mine:2', 1, '冒険地「底なしの縦穴」を果たす', ['「歌は、いちばん下から来る。この足じゃ、もう下りられん。代わりに聞いてきてくれ」'], ['底には、巨大な心臓の形の空洞があった。風が通るたび、ゆっくり鳴る。', '話を聞いた坑夫は、つるはしを置いた。「そうか。寝てるだけか」それから街では、夜に掘らない決まりになった。'], { prize: 'witchring' }),
  ],
  gate: [
    q('通さない門番', '若い門番', 'great', 3, '冒険で大成功を3回出す', ['「通行証のない母子を、3日前に追い返した。規則どおりだ。……規則どおりなのに、眠れない」', '「あんたたちの腕なら、谷の向こうまで見に行けるか」'], ['母子は、谷の井戸のそばで生きていた。子どもの熱が高い。', '門番は、うなずいて、規則の本を閉じた。']),
    q('谷の薬', '若い門番', 'site:gate:0', 1, '冒険地「乾いた谷」を果たす', ['「井戸まで行って、水を汲める道をつくってほしい。門は、その間、おれが見てない」'], ['道ができて、水が通り、熱は下がった。', '門番は「見ていなかった」と3回、上役に答えた。']),
    q('門をひらく日', '若い門番', 'site:gate:1', 1, '冒険地「審問の跡地」を果たす', ['「規則を書いた連中の、元の机が跡地にある。最初の1枚が見たい」'], ['最初の規則は、1行だけだった。「旅人を、守ること」。', '関所の門に、いまはその1行だけが彫ってある。門番は、よく眠れるらしい。'], { prize: 'brokencrown' }),
  ],
  cathedral: [
    q('消えた聖火', '見習いの修道士', 'lamp', 5, '消えた灯か装置を5つともす', ['「声を小さく。……聖火が、昨日、一度だけ消えました。火をつけ直したのは、ぼくです。火打ち石で」'], ['見習いは、ともした灯の数を指で数えた。', '「どれも、同じ火に見えます。ぼくの火だけ、ちがうと思っていたのに」']),
    q('聖女のうそ', '見習いの修道士', 'site:cathedral:0', 1, '冒険地「地下聖堂」を果たす', ['「昔にも、消えたことがあるはずなんです。記録は、地下に」'], ['記録には、消えた日が41回あった。つけ直した者の名も、41人ぶん。', '最後の行には、いまの聖女の名前があった。']),
    q('四十二人目', '見習いの修道士', 'ware', 2, '夜の硝子を2つ届ける', ['「火をかこう覆いを作ります。次に消えないように。でも、もし消えたら、だれでもつけ直せるように」'], ['新しい覆いには、小さな扉と、火打ち石の置き場がある。', '記録の42行目に、見習いは自分の名を書いた。となりで聖女が、インクを持っていた。'], { ware: 'glass', prize: 'saint' }),
  ],
  frost: [
    q('白い足あと', '狩人の姉', 'slay:snowwolf', 5, 'スノーウルフを5体たおす', ['「弟が、狼を追って出たきりなの。足あとは行きの分だけ。群れが道をふさいでて、さがしに行けない」'], ['群れのいた場所に、焚き火のあとがあった。3日前のもの。串が2本ある。', '「……2本？　だれと食べたの、あの子」']),
    q('湖の下の灯', '狩人の姉', 'site:frost:0', 1, '冒険地「眠る湖」を果たす', ['「湖の氷の下に、灯が見えるって子どもたちが言うの。弟は、ああいう話に弱いから」'], ['向こう岸に、氷をくり抜いた小屋があった。灯は、その床の下の鍋の火。', '弟と、年とった狼が、並んで寝ていた。「こいつ、もう狩れないんだ。だから、ぼくが」']),
    q('里の冬じたく', '狩人の姉', 'ware', 3, '灰狼の羊毛を3つ届ける', ['「狼を里に入れるなんて、って、みんな怒ってる。でも、毛布が1枚足りないことには、だれも文句を言わなかったわ」'], ['狼は、里の入り口で寝るようになった。それから、雪の夜に迷う者が出なくなった。', '狼の毛布には、里じゅうの家のぬい目がある。'], { ware: 'wool', prize: 'frost' }),
  ],
  whale: [
    q('歌のない鯨', '銛打ちの老女', 'site:whale:0', 1, '冒険地「あばらの回廊」を果たす', ['「あの骨は、昔は歌ったんだよ。風の夜にね。わたしが嫁に来たころから、ぴたりとやんだ」'], ['頭骨の奥に、布が詰めこまれていた。花嫁の晴れ着の、切れはし。', '老女は長いこと見ていた。「……わたしが詰めたんだった。うるさくて、眠れなくて」']),
    q('返しそびれた銛', '銛打ちの老女', 'site:whale:1', 1, '冒険地「流氷の上」を果たす', ['「歌いだしたら、思い出してね。あの鯨に、じいさんの銛が刺さったままなのさ。沖に流れた道具箱に、抜き方の覚え書きがある」'], ['覚え書きは、半分が恋文だった。老女は、抜き方の所だけ声に出して読んだ。', '残りは、ふところに入れた。']),
    q('骨の子守歌', '銛打ちの老女', 'great', 4, '冒険で大成功を4回出す', ['「銛を抜くのは、ひと息の仕事だ。腕を見せておくれ。やり直しはきかないよ」'], ['銛が抜けると、浜じゅうの骨が鳴った。低くて、長い歌だった。', '「うるさいねえ」老女は窓をあけて、朝まで聞いていた。'], { prize: 'ribs' }),
  ],
  oasis: [
    q('水の値段', '水番の少年', 'chest', 5, '宝箱を5個開ける', ['「水は、ひと口いくら、って決まりなんだ。おれが決めたんじゃないよ。払えない人の分、どっかに落ちてないかな」'], ['集まった銭で、少年はまず自分が水を1杯買った。それを、門の外の老人に渡した。', '「これで、おれはただのお客だもんね」']),
    q('枯れない桶', '水番の少年', 'site:oasis:1', 1, '冒険地「蜃気楼の塔」を果たす', ['「門の外のじいさんが言うんだ。塔の下に、もう1つ水があるって。大人はみんな、笑うけど」'], ['塔の床石の下で、水の音がした。老人の書いた図のとおりの場所だった。', '図のすみに、古い役職の名がある。「初代水番」。']),
    q('ただの水', '水番の少年', 'cast', 5, '盤の上で、魔法を5回決める', ['「砂をどけて、水を呼ぶのに、魔法使いがいるんだって。ねえ、ほんとに5回でいい？」'], ['2つ目の泉がわいた日、水の値段の札が外された。', '札の裏に、少年は新しい決まりを書いた。「のどがかわいたら、のむこと」。'], { prize: 'compass' }),
  ],
  tomb: [
    q('眠れない王', '墓守りの双子', 'slay:bones', 7, '骨の兵を7体たおす', ['「王様が、寝返りをうつの」「毎晩よ」「家来が歩きまわるせいだと思う」「静かにさせて」'], ['その晩、谷は静かだった。王様は、もう一度だけ寝返りをうった。', '「ちがったね」「ちがったわね」']),
    q('枕の下', '墓守りの双子', 'site:tomb:0', 1, '冒険地「名を削られた廟」を果たす', ['「となりの廟の名前、削ったのは王様なの」「お妃様のお墓よ」「なんで削ったのか、見てきて」'], ['玄室の壁に、同じ手でこう彫ってあった。「名を呼ばれれば、そなたは目をさましてしまう」。', '「……起こしたくなかったんだ」「でも、自分が眠れなくなったのね」']),
    q('二つの名', '墓守りの双子', 'ware', 2, '夜の硝子を2つ届ける', ['「お墓とお墓のあいだに、窓をあけるの」「声を出さなくても、見えるように」「暗くても見える硝子がいいわ」'], ['窓ごしに、2つの棺が並んで見える。', 'それから王様は、寝返りをうたない。双子は、すこしさびしそうだった。'], { ware: 'glass', prize: 'bonedice' }),
  ],
  reef: [
    q('海の底の郵便', '潜り手の娘', 'site:reef:1', 1, '冒険地「難破船の墓場」を果たす', ['「沈んだ郵便船から、手紙を引き上げてるの。40年おくれだけど、宛て名が読めるなら、届けるのが筋でしょ」'], ['鐘の中の空気だまりに、ぬれていない袋が1つ残っていた。', '手紙は212通。娘は、宛て名を声に出して読みはじめた。']),
    q('宛て先の海賊', '潜り手の娘', 'site:reef:2', 1, '冒険地「海賊の入り江」を果たす', ['「困ったわ。30通も、同じ人あてなの。入り江の海賊の、先代の頭よ」'], ['撃ち合いのあと、手紙は渡された。差出人は、ぜんぶ母親。「ごはんは食べていますか」。', '砲手長は、2通目で帽子をぬいだ。']),
    q('最後の一通', '潜り手の娘', 'ware', 3, '夜市の香辛料を3つ届ける', ['「あと1通。宛て名は、わたしのおばあちゃん。返事を書きたいって言うの。その前に、ごちそうを作るんですって」'], ['返事は、びんに入れて、海に流された。差出人がどこにいるか、だれも知らないから。', '入り江の海賊が、それを拾って届けに行った。いまは、彼らが郵便船だ。'], { ware: 'spice', prize: 'dragonscale' }),
  ],
  ember: [
    q('打てない鎚', '片腕の鍛冶師', 'elite', 2, 'エリートの敵を2体たおす', ['「竜に焼かれて、利き手がない。弟子はいる。腕もいい。だが、手本を見せてやれん。強いやつを斬った刃を、見せてやってくれ」'], ['弟子は、刃こぼれを指でなぞって、1つずつ言い当てた。', '「これは骨。これは盾。これは……ためらった跡だ」鍛冶師は、鼻を鳴らした。']),
    q('竜の火を借りに', '片腕の鍛冶師', 'site:ember:2', 1, '冒険地「竜の寝床」を果たす', ['「あいつの炉には、火が足りん。足りる火は、山に1つきりだ。おれの腕を持っていった、あれだ」'], ['若い竜は、口から火の玉を1つ落として逃げた。', '「おれのときのは、親だったな」鍛冶師は火をのぞきこんだ。「似てる」']),
    q('左手の一振り', '片腕の鍛冶師', 'ware', 2, '黒鋼を2つ届ける', ['「鋼をくれ。あいつが押さえて、おれが左で打つ。2人で1人前だ」'], ['朝までかかった。鎚の音は、途中から1つになった。', '銘は、2人の名の頭を1文字ずつ。弟子は泣き、鍛冶師は、煙のせいだと言った。'], { ware: 'steel', prize: 'plate' }),
  ],
  cloud: [
    q('数えまちがい', '石段掃きの僧', 'site:cloud:0', 1, '冒険地「千の石段」を果たす', ['「千段のはずが、掃くと千一段あるのです。50年、毎朝数えております。1段、どこから来たのでしょう」'], ['いちばん上の段だけ、石の色がちがった。裏に、字がある。「次の者へ。腰をおろす所」。', '僧は、50年ではじめて、そこに座った。']),
    q('逃げた頁', '石段掃きの僧', 'site:cloud:1', 1, '冒険地「風の書庫」を果たす', ['「字を彫った者の名が、書庫の名簿にあるはず。ただ、頁が飛んでおりまして」'], ['名簿によれば、その石段掃きは、字が読めなかった。', '彫ったのは別の者。次の年の石段掃き。その次の年も、また次の者が、少しずつ彫り足していた。']),
    q('五十人目の字', '石段掃きの僧', 'lamp', 6, '消えた灯か装置を6つともす', ['「わたくしも、一筆入れてから、次の者にゆずろうと思います。夜に彫りますので、灯をいただけますか」'], ['朝、石の裏には、新しい字が1つ増えていた。「茶」。', '座る所のわきに、急須が置いてある。次の石段掃きは、とても喜んだ。'], { prize: 'starless' }),
  ],
  dusk: [
    q('影をなくした男', '影のない灯売り', 'site:dusk:0', 1, '冒険地「影の市」を果たす', ['「影を売っちまってね。いい値だったよ。ただ、だれも目を合わせてくれなくなった。買い戻せるもんかね」'], ['市には、影が並んで吊ってあった。男の影だけが、見あたらない。', '店主は言う。「あれは売れたよ。買ったのは、別の影だ」']),
    q('影の影', '影のない灯売り', 'slay:shade', 5, 'シャドウを5体たおす', ['「影が、影を買う？　……なるほどね。おれの影のやつ、ひとりで歩いてみたかったのか。なら、せめて無事でいてほしいね」'], ['5体目の影が、消えぎわに手をふった。男と同じ、左利きの手つきで。', '「ああ、あいつだ。元気そうじゃないか」']),
    q('夕方に会う', '影のない灯売り', 'site:dusk:1', 1, '冒険地「逆さの橋」を果たす', ['「橋の裏がわに、いるらしい。迎えに行くんじゃない。灯を届けるだけさ。影には、光がいるだろ」'], ['橋の上と裏で、2つの灯がならんで進んだ。', '男にはいまも影がない。でも夕方になると、橋のまんなかで、灯を2回ふる。向こうも、2回ふり返す。'], { prize: 'abyss' }),
  ],
  castle: [
    q('起きない伯爵', '古い執事', 'site:castle:1', 1, '冒険地「棺の回廊」を果たす', ['「ご主人様が、200年起きてまいりません。棺をまちがえたのかもしれません。数が、多うございまして」'], ['棺は、空だった。中に手紙が1通。「先に出かける。鍵はいつもの所に」', '「……200年、お待ちしておりましたが」']),
    q('いつもの所', '古い執事', 'site:castle:2', 1, '冒険地「鏡の広間」を果たす', ['「いつもの所、と申しますと、鏡の裏でございます。問題は、どの鏡か、でして」'], ['鍵といっしょに、旅の荷物の目録が出てきた。伯爵は、昼の世界を見に行ったらしい。', '「お昼に。まあ。日傘もお持ちにならずに」']),
    q('日傘', '古い執事', 'ware', 3, '夜市の香辛料を3つ届ける', ['「迎えにまいります。わたくしも、外は200年ぶりでございます。お弁当を作りますので、よい香りのものを」'], ['朝、城の門に、黒い日傘が2本立っていた。1本は、とても古い。', '棺の上の書き置き。「夜には戻ります。お留守の間、灯はそのままに」'], { ware: 'spice', prize: 'nighteye' }),
  ],
};
/** いま受けられる続きもの */
export const sagaNow = (g: Game, at: string): Saga | undefined => { const i = g.sagas[at] ?? 0; return g.quests.some((x) => x.at === at && x.saga !== undefined) ? undefined : SAGAS[at]?.[i]; };
export function takeSaga(g: Game, at: string): Quest | null { const s = sagaNow(g, at); const i = g.sagas[at] ?? 0; if (!s || taken(g) >= QUEST_MAX) return null; const r = TOWN[at]!.level; g.seq += 1; const x: Quest = { id: `q${g.seq}`, form: 'saga', at, saga: i, stat: s.stat, need: s.need, have: 0, title: s.title, text: s.text, who: s.who, gold: 90 + r * 45 + i * 50, trust: 16 + i * 8, fame: 3 + i * 2, ...(s.ware ? { ware: s.ware } : {}) }; g.quests.push(x); lead(g, x); return x; }
export const siteOfQuest = (x: Quest) => (x.stat.startsWith('site:') ? siteOf(x.stat.slice(5)) : undefined);

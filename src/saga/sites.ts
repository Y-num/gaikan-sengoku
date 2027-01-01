/** 世界の広がり。土地のひらけ方、決まった冒険地、歩くほど見つかる場所、終わりのない果ての地 */
import type { Mod, Twist } from './types';
import { PLACES, type Terrain } from './places';
import { FOES } from './foes';
import { TOWN, TOWNS, WARES } from './wares';
import { clamp, hashPick, hashStr } from './rng';

/** 街のまわりにずっとある場所。何度でも行けて、果たすたびに次の段がひらく */
export interface Site { id: string; at: string; name: string; desc: string; kind: 'boss' | 'reach' | 'gather'; what: string; twist?: Twist; size: number; /** その場所だけの主 */ lead?: string; /** 盤に使う土地。無ければ街と同じ */ place?: string; /** 見つけた場所・果ての地の何番目か */ n?: number; /** 果ての地なら何番目の土地か */ far?: number; /** 街のとちがう特産品が出る場所 */ ware?: string; /** 酒場で聞いた場所の種類と、聞き出した情報の価値1〜5 */ inn?: 'hunt' | 'lair' | 'myth'; v?: number }
const s = (at: string, i: number, name: string, kind: Site['kind'], what: string, size: number, twist: Twist | undefined, desc: string, lead?: string): Site => ({ id: `${at}:${i}`, at, name, kind, what, size, desc, ...(twist ? { twist } : {}), ...(lead ? { lead } : {}) });
export const SITES: Site[] = [
  s('fort', 0, '狼の丘', 'boss', '丘をしめる群れの長をたおす', 5, 'beasts', '羊飼いが夜に近づかない丘。足あとは多い', 'wolf'), s('fort', 1, '崩れた見張り塔', 'reach', '塔の奥の、のろし台に着く', 6, undefined, '砦ができる前からある塔。上の階は空だけが残る'), s('fort', 2, 'いばらの牧場', 'gather', '迷い羊の鈴を集める', 6, 'wood', '人がいなくなって、いばらが主になった'),
  s('ferry', 0, '沈んだ桟橋', 'gather', '水びたしの荷を集める', 5, 'flood', '潮が引いた夜だけ、歩いて渡れる'), s('ferry', 1, '霧の入り江', 'boss', '入り江の大ガニをたおす', 6, 'fog', '霧の中で、はさみの鳴る音がする', 'crab'), s('ferry', 2, '古い灯台', 'reach', '灯台の足もとまで行く', 7, 'dark', '灯が消えて三年。船はみな、大回りをする'),
  s('forest', 0, '蛍の谷', 'gather', '夜光の実を集める', 6, 'wood', '暗いほど、実はよく光る'), s('forest', 1, '獣道の奥', 'boss', '年をへた樹の怪をたおす', 7, 'beasts', '道は、けものが通るたびに変わる', 'treant'), s('forest', 2, '石の輪', 'reach', '森の奥の石の輪に着く', 8, 'wood', '輪の中だけ、雨が降らない'),
  s('port', 0, '夜市の裏通り', 'gather', '盗まれた帳面を集める', 6, 'market', '表で売れない物は、みな裏で売れる'), s('port', 1, '倉庫街', 'boss', '倉庫を仕切る親分をたおす', 7, 'trap', '荷より罠のほうが多い', 'thug'), s('port', 2, '幽霊船', 'reach', '船底の部屋に着く', 8, 'flood', '満月の夜にだけ、港へ入ってくる'),
  s('mine', 0, '第三坑道', 'gather', '黒い鉱石を集める', 6, 'storm', '巻き上げ機は、いまも雷を待っている'), s('mine', 1, '骨の広間', 'boss', '骨の番人をたおす', 7, 'dark', '天井まで、すべて1頭ぶんの骨', 'bones'), s('mine', 2, '底なしの縦穴', 'reach', 'いちばん下の足場に着く', 8, 'trap', '落とした石の音が、まだ返ってこない'),
  s('gate', 0, '乾いた谷', 'reach', '谷の向こうの井戸に着く', 6, 'fire', '昼は岩が焼け、夜は風が切れる'), s('gate', 1, '審問の跡地', 'boss', '残った狂信者の頭をたおす', 7, undefined, '裁く者だけが、まだ席に着いている', 'zealot'), s('gate', 2, '崖の古道', 'gather', '落ちた積み荷を集める', 8, 'warp', '同じ曲がり角を、三度曲がる'),
  s('cathedral', 0, '地下聖堂', 'gather', '割れた聖杯のかけらを集める', 7, 'dark', '祈りの声だけが、先に着く'), s('cathedral', 1, '燃える回廊', 'reach', '回廊のつきあたりに着く', 8, 'fire', '炎は、石のほうを薪にしている'), s('cathedral', 2, '守り手の間', 'boss', '眠らない石像をたおす', 8, undefined, '動くはずのない足あとが、床にある', 'golem'),
  s('castle', 0, '氷の中庭', 'reach', '中庭の奥の門に着く', 7, 'ice', '噴水が、吹き上がったまま凍っている'), s('castle', 1, '棺の回廊', 'boss', '棺を運ぶ者をたおす', 8, 'swarm', 'ふたの数と、足音の数が合わない', 'coffinguard'), s('castle', 2, '鏡の広間', 'gather', '割れた鏡を集める', 9, 'warp', '鏡の中の隊だけ、1人多い'),
  // ───── 北の氷原 ─────
  s('frost', 0, '眠る湖', 'reach', '湖の向こう岸に着く', 6, 'ice', '氷の下を、大きな影がゆっくり通る'), s('frost', 1, '吹雪の尾根', 'boss', '白い群れの長をたおす', 7, 'fog', '自分の足あとが、すぐに消える', 'snowwolf'), s('frost', 2, '樹氷の迷路', 'gather', '凍った果実を集める', 7, 'wood', '木はみな、同じ方を向いて凍っている'),
  s('whale', 0, 'あばらの回廊', 'reach', '大鯨の頭骨に着く', 7, 'ice', '風が吹くと、骨が低く歌う'), s('whale', 1, '流氷の上', 'gather', '流された漁具を集める', 7, 'flood', '地面のほうが、少しずつ動いている'), s('whale', 2, '氷の洞', 'boss', '冬ごもりの大熊をたおす', 8, 'dark', '寝息で、つららがゆれている', 'bear'),
  // ───── 東の砂海 ─────
  s('oasis', 0, '沈んだ隊商路', 'gather', '埋もれた荷を集める', 7, 'warp', '昨日の道は、今日の砂丘の下にある'), s('oasis', 1, '蜃気楼の塔', 'reach', '塔の入り口に着く', 8, 'fire', '近づくと遠ざかる。あきらめると近づく'), s('oasis', 2, '岩とかげの巣', 'boss', '巣のあるじをたおす', 7, 'beasts', '砂が、息をするように上下する', 'lizard'),
  s('tomb', 0, '名を削られた廟', 'reach', '奥の玄室に着く', 8, 'trap', '墓泥棒よけより、墓泥棒の罠が多い'), s('tomb', 1, '王の楽団', 'boss', '死せる指揮者をたおす', 8, 'swarm', '弦のない琴が、毎晩おなじ曲を弾く', 'reaper'), s('tomb', 2, '黄金の水時計', 'gather', '水時計の歯車を集める', 8, 'hoard', '砂漠のまんなかで、水の落ちる音がする'),
  // ───── 南の火の島々 ─────
  s('reef', 0, '干潮の道', 'reach', '沖の小島に着く', 7, 'flood', '潮がもどるまでが、勝負になる'), s('reef', 1, '難破船の墓場', 'gather', '船の鐘を集める', 8, 'market', '沈んだ船の上に、新しい店が立つ'), s('reef', 2, '海賊の入り江', 'boss', '海賊の砲手長をたおす', 7, 'trap', '旗だけが、毎日あたらしい', 'gunman'),
  s('ember', 0, '溶岩の棚田', 'gather', '火の石を集める', 7, 'fire', '里の者は、ここで芋を焼く'), s('ember', 1, '煙の坑', 'reach', '火口のふちに着く', 8, 'dark', '煙の色で、山のきげんがわかる'), s('ember', 2, '竜の寝床', 'boss', '若い火竜をたおす', 8, 'fire', '寝がえりのたびに、島がゆれる', 'drake'),
  // ───── 雲と影の高地 ─────
  s('cloud', 0, '千の石段', 'reach', '石段のてっぺんに着く', 8, 'fog', '数えながら登ると、いつも1段多い'), s('cloud', 1, '風の書庫', 'gather', '飛ばされた頁を集める', 8, 'storm', '風が、本を読んではめくっていく'), s('cloud', 2, '鐘つきの巨像', 'boss', '鐘をつく巨像をたおす', 9, undefined, '鐘が鳴るたび、雲が1つ生まれる', 'golem'),
  s('dusk', 0, '影の市', 'gather', '売られた影を集める', 8, 'market', '客の足もとに、影がない'), s('dusk', 1, '逆さの橋', 'reach', '橋の裏がわの端に着く', 9, 'warp', '渡り終えると、空が下にある'), s('dusk', 2, '自分の声の谷', 'boss', '声をまねる影をたおす', 9, 'dark', '呼ぶ前に、こだまが返ってくる', 'shade'),
];
export const SITE: Record<string, Site> = Object.fromEntries(SITES.map((x) => [x.id, x])); export const SITE_TOP = 9;
export const sitesOf = (at: string) => SITES.filter((x) => x.at === at);

/* ───── 土地 ───── */
/** 世界の大きな区切り。そこの街の話を、だれかから聞くとひらける */
export interface Region { id: string; name: string; /** そこの街の話をしてもらうのに要る、果たした冒険地の数 */ need: number; say: string; /** 地図の上の形 */ x: number; y: number; rx: number; ry: number; /** 名を書く場所 */ label: [number, number] }
export const REGIONS: Region[] = [
  { id: 'west', name: '西の辺境', need: 0, say: '', x: 252, y: 388, rx: 240, ry: 168, label: [238, 336] },
  { id: 'north', name: '北の氷原', need: 3, say: '霧が晴れ、北の海の向こうに、白い岸が見えた。', x: 292, y: 126, rx: 190, ry: 92, label: [292, 70] },
  { id: 'east', name: '東の砂海', need: 7, say: '関所の先の砂嵐がやんだ。砂の海に、道のあとが残っている。', x: 632, y: 384, rx: 160, ry: 118, label: [638, 462] },
  { id: 'south', name: '南の火の島々', need: 12, say: '南の空が赤い。煙を上げる島まで、船が出るようになった。', x: 384, y: 642, rx: 196, ry: 78, label: [384, 694] },
  { id: 'high', name: '雲と影の高地', need: 18, say: '雲が切れて、あるはずのない高さに、灯が見えた。', x: 712, y: 164, rx: 168, ry: 98, label: [716, 92] },
];
export const REGION: Record<string, Region> = Object.fromEntries(REGIONS.map((x) => [x.id, x]));
type Log = Record<string, { lv: number }>; type Seen = { sites: Log; seed: string; heard: string[] };
/** 知っているか。街・場所・果ての地の名を、聞いた順に書きとめてある */
export const knows = (g: Seen, id: string) => g.heard.includes(id);
export const hear = (g: Seen, id: string) => { if (!knows(g, id)) g.heard.push(id); };
/** 1度でも果たした冒険地の数 */
export const cleared = (g: Seen) => Object.values(g.sites).filter((x) => x.lv > 0).length;
export const regionOpen = (g: Seen, id: string) => id === 'west' || TOWNS.some((t) => t.land === id && knows(g, t.id));
/** 街の話をしてもらえるまでの数。西の辺境は、物語が進んでいれば数が足りなくてもよい */
const WEST = [0, 0, 2, 4, 7, 10]; export const townNeed = (id: string) => { const t = TOWN[id]!; return t.land === 'west' ? WEST[t.level]! : REGION[t.land]!.need; };
export const townReady = (g: Seen, id: string, rank: number) => cleared(g) >= townNeed(id) || (TOWN[id]!.land === 'west' && TOWN[id]!.level <= rank);
/** 品の行き来がある街。まだ見ぬ土地の品は、話にも出ない */
export const knownTowns = (g: Seen) => TOWNS.filter((t) => regionOpen(g, t.land));

/* ───── 歩くほど見つかる場所 ───── */
const KINDS: Site['kind'][] = ['boss', 'reach', 'gather'];
/** 街ごとの、見つかる場所の景色 */
const LOOK: Record<string, string[]> = { fort: ['fort', 'z0', 'z3'], ferry: ['ferry', 'z1', 'z2'], forest: ['forest', 'z3', 'z1'], port: ['port', 'z2', 'ferry'], mine: ['mine', 'z4', 'z5'], gate: ['gate', 'z5', 'z0'], cathedral: ['cathedral', 'z7', 'mine'], castle: ['castle', 'z8', 'z7'], frost: ['frost', 'z6', 'z3'], whale: ['whale', 'z6', 'z4'], oasis: ['oasis', 'tomb', 'z5'], tomb: ['tomb', 'oasis', 'z4'], reef: ['reef', 'z2', 'z1'], ember: ['ember', 'z5', 'z4'], cloud: ['cloud', 'z7', 'z6'], dusk: ['dusk', 'z9', 'z8'] };
const NOUN: Record<Terrain, string[]> = { plain: ['丘', '古戦場', '石塚', '風車小屋', '野営の跡', '切り株の原', '石の家', '見晴らし台'], swamp: ['沼', '葦原', '水車小屋', '沈んだ畑', '舟の墓', '泥の館', '浅瀬', '水門'], port: ['船小屋', '酒蔵', '抜け荷の倉', '水路', '桟橋', '地下酒場', '干し場', '船渠'], cathedral: ['礼拝堂', '鐘楼', '納骨堂', '写本室', '巡礼宿', '石の庭', '告解の間', '水盤の間'], forest: ['森', '大樹のうろ', '獣の寝床', '狩り小屋', 'きのこの輪', '苔の石段', '隠れ里の跡', '木の橋'], mine: ['坑道', '石切り場', '水晶の洞', '崩れた昇降口', '鉱夫の宿', '地底湖', '骨の谷', '試し掘りの穴'], castle: ['館', '牢', '兵舎', '空の玉座の間', '庭園', '地下蔵', '見張りの塔', '舞踏室'], gorge: ['谷', '岩棚', '吊り橋', '赤い洞', '風の門', '崖の家', '涸れ川', '石の柱'], snow: ['氷穴', '雪の館', '凍った滝', '雪原の小屋', '白い塔', '氷の橋', '吹きだまり', '狩人の墓'], abyss: ['裂け目', '底の庭', '黒い階段', '目のない祠', '影の池', 'ねじれた塔', '声のする穴', '逆さの木'], desert: ['砂丘', '廃れた井戸', '半分の像', '隊商宿の跡', '塩の原', '石の蛇', '崩れた門', '砂の家'] };
const FORE = ['忘れられた', '名のない', '笑う', '眠らない', '傾いた', '片目の', '三度焼けた', '帰らずの', '歌う', '王の捨てた', '双子の', '鍵のない', '嘘つきの', '月を見ない', '盗人の', '最後の', '灯の消えた', '魔女の', '騎士の隠した', '二百年目の', '鳥の来ない', '足音だけの', '約束の', '地図にない', '壊れかけた', '雨を待つ', '客を待つ', '誰かの', '沈みかけた', '錆びた'];
const TELL = ['だれが建てたのか、街の年よりも知らない', '入り口に、古い靴が一足そろえてある', '道ばたの石が、みな同じ方を指している', '昨日までは、ここに何もなかったという', '近づくと、鳥が鳴きやむ', '壁に、帰り道だけが書いてある', '灯が1つ、まだ消えずに残っている', '測量士が、3度書き直して、あきらめた場所', '奥から、だれかの鼻歌が聞こえる', '足あとは入る向きにだけ、ついている', '街の子どもは、みな知っている。大人には内緒だそうだ', '看板の字は消えて、釘だけが新しい'];
const GOODS = ['古い銀貨', '割れた石板', '光る種', '旅人の手紙', '真鍮の歯車', '青いろうそく', '獣の牙の笛', '名札のない鍵', '色のついた硝子', '小さな像'];
const ENDS = ['奥の部屋に着く', 'いちばん奥の石碑に着く', '反対がわの出口に着く', '奥の灯に着く', '隠された階段に着く'];
const TWISTS: (Twist | undefined)[] = [undefined, 'wood', 'storm', 'flood', 'dark', 'fog', 'swarm', 'hoard', 'beasts', 'market', 'fire', 'ice', 'trap', 'warp'];
const made = new Map<string, Site>();
const mark = (i: number) => hashStr(`${i}`).toString(36);
/** 記録の名から、場所を組み立てる。同じ名からは、いつも同じ場所になる */
function build(id: string): Site | undefined {
  const a = /^wild:([a-z0-9]{1,6}):([a-z]+):(\d{1,3})$/.exec(id); if (a) {
    const at = a[2]!; const n = Number(a[3]); if (!TOWN[at]) return undefined; const look = LOOK[at]!; const place = look[n % look.length]!; const taken = new Set<string>(); for (let i = Math.max(0, n - 24); i < n; i++) taken.add(siteOf(`wild:${a[1]}:${at}:${i}`)!.name); return shape(id, at, place, n, taken);
  }
  const b = /^far:([a-z0-9]{1,6}):(\d{1,3}):([0-5])$/.exec(id); if (b && Number(b[2]) >= 1) { const k = Number(b[2]); const n = Number(b[3]); const taken = new Set<string>(); for (let i = 0; i < n; i++) taken.add(siteOf(`far:${b[1]}:${k}:${i}`)!.name); return shape(id, FAR_TOWN, farPlace(b[1]!, k), n, taken, k); }
  const c = /^(hunt|lair|myth):([a-z0-9]{1,6}):([a-z]+):([1-5]):(\d{1,3})$/.exec(id); if (c && TOWN[c[3]!]) return whisper(id, c[1] as 'hunt', c[3]!, Number(c[4]), Number(c[5]), c[2]!);
  return undefined;
}
/* 酒場でしか聞けない場所。賞金首、隠し場、伝説の品のありか */
export const innId = (kind: 'hunt' | 'lair' | 'myth', seed: string, at: string, v: number, n: number) => `${kind}:${seed}:${at}:${v}:${n}`;
const INN = {
  hunt: [['笑い首のガロ', '笑い声が聞こえたら、もう遅いそうだ'], ['赤靴のミゼル', '靴の赤は、毎晩塗り足しているらしい'], ['七つ指のボルグ', '足りない3本は、賭けで取られた'], ['ささやきのイレーネ', '声を聞いた者は、みな自分から財布を出す'], ['墓石かつぎのゴド', '自分の墓石を背負って歩く。刻む日付だけが、まだ無い'], ['二枚舌のラザロ', '捕まるたびに、捕まえた側を説きふせた'], ['針金のシモン', '牢の鍵は、3つとも髪の毛で開けた'], ['泣き面のオルド', '泣きながら襲ってくる。理由は、だれも聞けていない'], ['逆さ吊りのカイ', '3度吊るされて、3度とも縄のほうが切れた'], ['白手袋のネロ', '盗んだあとに、礼の手紙を置いていく']],
  lair: [['盗賊王の隠し蔵', '王は捕まったが、蔵のことだけは話さなかった'], ['沈黙の宝物庫', '中で声を出すと、扉が閉まるという'], ['偽金づくりの穴', '偽物の山の下に、本物が隠してある'], ['亡命貴族の地下室', '戻ってくるつもりで、椅子に布がかけてある'], ['密輸船の腹', '陸の上に、船が1そう埋まっている'], ['秘薬師の庭', '札のない草には、さわらないこと'], ['逃げた司教の金庫', '祈りの文句が、番号になっているらしい'], ['二重底の井戸', '水をくんでも、音が返ってくるのが遅い'], ['鍵師の遺した部屋', '錠は12。鍵は、1つだけ残っている'], ['夜だけの競り場', '朝になると、ただの空き家にもどる']],
  myth: [['最初の王の寝室', '王は眠る前に、剣を壁へ立てかけた。それきりだ'], ['星の落ちた井戸', '底で光っているのは、水ではない'], ['竜の言葉の書庫', '最後の棚にだけ、本ではない物が置いてある'], ['沈んだ鐘の都', '鐘が鳴るとき、柄をにぎる手の音もする'], ['時計のない塔', 'ここでは、刃がさびるひまがない'], ['剣の生まれた炉', '火は消えた。熱だけが、まだ残っている'], ['最後の巨人の肋', '巨人を倒した物が、まだ刺さったままだ'], ['誓いの折れた橋', '折れたのは誓いだけ。剣は、折れなかった']],
} as const;
function whisper(id: string, inn: 'hunt' | 'lair' | 'myth', at: string, v: number, n: number, seed: string): Site {
  const list = INN[inn]; const q = (w: string) => `${id}~${w}`; const [base, desc] = list[(hashStr(`${seed}${at}${inn}`) + n) % list.length]!; const name = n >= list.length ? `${hashPick(FORE, q(`f${mark(n)}`))}${base}` : base; const look = LOOK[at]!; const place = inn === 'myth' ? hashPick(['z9', 'z8', 'z7', 'castle'], q('place')) : hashPick(look, q('place')); const p = PLACES[place]!; const level = TOWN[at]!.level;
  const near = p.foes.filter((f) => FOES[f] && FOES[f]!.rank <= level + 1); const big = LORDS.filter((f) => FOES[f]!.rank <= level + 1); const lead = inn === 'myth' || (inn === 'hunt' && v >= 4 && big.length) ? hashPick(big.length ? big : LORDS, q('lead')) : hashPick(near.length ? near : p.foes, q('lead')); const kind: Site['kind'] = inn === 'lair' ? hashPick(['gather', 'reach'], q('kind')) : 'boss'; const twist = inn === 'lair' ? (v >= 3 ? 'hoard' : hashPick(['trap', 'dark', 'hoard'] as Twist[], q('twist'))) : hashPick(TWISTS, q('twist'));
  return { id, at, name, desc, kind, what: inn === 'hunt' ? `${base}（${FOES[lead]!.name}）をたおす` : inn === 'myth' ? `番をする${FOES[lead]!.name}をたおす` : kind === 'gather' ? `隠された${hashPick(GOODS, q('goods'))}を集める` : 'いちばん奥の箱に着く', size: clamp(5 + Math.floor(level / 2), 5, 8) + Number(inn === 'myth') * 2, place, n, inn, v, ...(twist ? { twist } : {}), ...(kind === 'boss' ? { lead } : {}) };
}
function shape(id: string, at: string, place: string, n: number, taken: Set<string>, far?: number): Site {
  const p = PLACES[place]!; const q = (w: string) => `${id}~${w}`; let name = ''; for (let i = 0; i < 30; i++) { name = hashPick(FORE, q(`f${mark(i)}`)) + hashPick(NOUN[p.terrain], q(`n${mark(i)}`)); if (!taken.has(name)) break; }
  // 果ての地の6つ目は、いつもその土地の主
  const lord = far !== undefined && n === 5; const kind = lord ? 'boss' : far !== undefined ? KINDS[(n + hashStr(id.replace(/:\d$/, ''))) % 3]! : KINDS[(n + hashStr(id.replace(/:\d+$/, ''))) % 3]!; const level = far !== undefined ? 6 : TOWN[at]!.level;
  const near = p.foes.filter((f) => FOES[f] && FOES[f]!.rank <= level + 1); const lead = lord ? hashPick(LORDS, q('lord')) : hashPick(near.length ? near : p.foes, q('lead')); const twist = hashPick(TWISTS, q('twist')); const size = (far !== undefined ? 7 : clamp(5 + Math.floor(level / 2), 5, 8)) + (hashStr(q('size')) % 2) + Number(lord);
  return { id, at, name: lord ? `${name}の主` : name, desc: hashPick(TELL, q('tell')), kind, what: kind === 'boss' ? `${FOES[lead]!.name}をたおす` : kind === 'gather' ? `${hashPick(GOODS, q('goods'))}を集める` : hashPick(ENDS, q('end')), size, place, n, ...(twist ? { twist } : {}), ...(kind === 'boss' ? { lead } : {}), ...(far !== undefined ? { far, ware: hashPick(WARES, q('ware')).id } : {}) };
}
/** 決まった冒険地も、見つけた場所も、名から引く */
export function siteOf(id: string): Site | undefined { const x = SITE[id] ?? made.get(id); if (x) return x; const y = build(id); if (y) made.set(id, y); return y; }
/** 街の近くで、話に聞いたり、道で見つけたりした場所 */
export const wildsOf = (g: Seen, at: string): Site[] => g.heard.flatMap((id) => { const x = id.startsWith('wild:') ? siteOf(id) : undefined; return x?.at === at ? [x] : []; });
/** 酒場で聞いた場所。伝説、隠し場、賞金首の順 */
export const secretsOf = (g: Seen, at: string): Site[] => ['myth:', 'lair:', 'hunt:'].flatMap((k) => g.heard.flatMap((id) => { const x = id.startsWith(k) ? siteOf(id) : undefined; return x?.at === at ? [x] : []; }));
/** 街のまわりで、いま行ける場所。1つ目の冒険地は、だれでも知っている */
export const baseSites = (g: Seen, at: string): Site[] => sitesOf(at).filter((x, i) => i === 0 || knows(g, x.id) || !!g.sites[x.id]);
export const sitesAt = (g: Seen, at: string): Site[] => [...baseSites(g, at), ...wildsOf(g, at)];

/* ───── 果ての地 ───── */
/** 果ての地は、いちばん遠い街から先につづく。土地ごとに6か所、うち3か所を果たすと次の話が聞ける */
export const FAR_TOWN = 'dusk'; export const FAR_NEED = 24; export const FAR_SITES = 6; export const FAR_STEP = 3; export const FAR_MAX = 300;
const FAR_LOOK = ['z6', 'oasis', 'z3', 'ember', 'z9', 'z2', 'z7', 'tomb', 'z8', 'z1', 'whale', 'z5']; const FAR_A = ['灰', '銀', '朽ち葉', '赤い月', '白夜', '鉄の雨', '千の塔', '眠り', '琥珀', '逆風', '名なし', '三つ星', '黒い麦', '鏡', '遠雷', '忘却']; const FAR_B: Record<Terrain, string> = { plain: 'の原', swamp: 'の湿原', port: 'の入り江', cathedral: 'の聖域', forest: 'の樹海', mine: 'の山脈', castle: 'の廃都', gorge: 'の大地溝', snow: 'の雪原', abyss: 'の深淵', desert: 'の砂漠' };
const LORDS = ['B:bear', 'B:drake', 'B:alpha', 'B:king', 'B:golem', 'B:treant'];
const farPlace = (seed: string, k: number) => FAR_LOOK[(k - 1 + (hashStr(seed) % FAR_LOOK.length)) % FAR_LOOK.length]!;
export const farName = (g: Seen, k: number) => FAR_A[(k - 1 + (hashStr(`${g.seed}n`) % FAR_A.length)) % FAR_A.length]! + FAR_B[farTerrain(g, k)] + (k > FAR_A.length ? `・${Math.ceil(k / FAR_A.length)}` : '');
export const farTerrain = (g: Seen, k: number): Terrain => PLACES[farPlace(g.seed, k)]!.terrain;
export const farSites = (g: Seen, k: number): Site[] => Array.from({ length: FAR_SITES }, (_, i) => siteOf(`far:${g.seed}:${k}:${i}`)!);
export const farDone = (g: Seen, k: number) => Array.from({ length: FAR_SITES }, (_, i) => Number((g.sites[`far:${g.seed}:${k}:${i}`]?.lv ?? 0) > 0)).reduce((a, b) => a + b, 0);
/** 話に聞いた果ての地の数。次の土地は、いつも1つ先に影だけ見えている */
export function farOpen(g: Seen): number { let k = 0; while (k < FAR_MAX && knows(g, `far:${k + 1}`)) k++; return k; }
export const farReady = (g: Seen) => { const k = farOpen(g); return k ? farDone(g, k) >= FAR_STEP : cleared(g) >= FAR_NEED; };
/** 6か所すべて果たした果ての地の数。1つごとに、隊がずっと少しだけ強くなる */
export function farHeld(g: Seen): number { const n = new Map<string, number>(); for (const [id, x] of Object.entries(g.sites)) if (x.lv > 0 && id.startsWith('far:')) { const k = id.split(':')[2]!; n.set(k, (n.get(k) ?? 0) + 1); } return [...n.values()].filter((c) => c >= FAR_SITES).length; }
export const FAR_GIFT = 20; export const farMods = (sites: Log | undefined): Mod[] => { const n = sites ? Math.min(FAR_GIFT, farHeld({ sites, seed: '', heard: [] })) : 0; return n ? [{ id: 'hpp', n }, { id: 'dmg', n }] : []; };
/** 世界がどこまでひらけたか。冒険の前と後をくらべて、広がった分を知らせる */
export const extent = (g: Seen) => ({ regions: REGIONS.filter((r) => regionOpen(g, r.id)).map((r) => r.id), far: farOpen(g), wild: g.heard.filter((id) => id.startsWith('wild:')).length });
/** 会話で見つける前の版のセーブ。果たした数で開いていた土地と場所を、そのまま知っていることにする */
export function recall(g: Seen, rank: number) {
  const n = cleared(g); for (const t of TOWNS) { if (t.land === 'west' ? t.level <= rank || Object.keys(g.sites).some((id) => id.startsWith(`${t.id}:`)) : n >= REGION[t.land]!.need) { hear(g, t.id); for (const x of sitesOf(t.id)) hear(g, x.id); } const sum = Object.entries(g.sites).reduce((a, [id, x]) => a + (id.startsWith(`${t.id}:`) || (id.startsWith('wild:') && id.split(':')[2] === t.id) ? x.lv : 0), 0); for (let i = 0; i < Math.min(300, Math.floor((sum + 1) / 3)); i++) hear(g, `wild:${g.seed}:${t.id}:${i}`); }
  if (n >= FAR_NEED) { let k = 1; hear(g, 'far:1'); while (k < FAR_MAX && farDone(g, k) >= FAR_STEP) hear(g, `far:${++k}`); }
}

/* ───── 地図の上の場所 ───── */
export const MAP_W = 920; export const MAP_H = 740; export const FAR_W = 240;
export const farAt = (k: number) => ({ x: MAP_W + FAR_W * (k - 1) + FAR_W / 2, y: 370 + Math.round(Math.sin(k * 1.9) * 130), rx: 122, ry: 118 });
const spots = new Map<string, [number, number]>(); const dist = (a: readonly [number, number], b: readonly [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** 冒険地の点。街と、ほかの点に重ならない所をさがす。同じ場所は、いつも同じ所に出る */
export function spotOf(x: Site): [number, number] {
  const had = spots.get(x.id); if (had) return had; const c: [number, number] = x.far ? [farAt(x.far).x, farAt(x.far).y] : [TOWN[x.at]!.x, TOWN[x.at]!.y]; const mates: [number, number][] = []; if (x.n === undefined) { for (const y of SITES) { if (y === x) break; mates.push(spotOf(y)); } } else { if (!x.far) for (const y of SITES) if (dist([TOWN[y.at]!.x, TOWN[y.at]!.y], c) < 220) mates.push(spotOf(y)); for (let i = 0; i < x.n; i++) mates.push(spotOf(siteOf(x.id.replace(/\d+$/, String(i)))!)); }
  let best: [number, number] = c; let score = -1e9; const base = hashStr(x.id) % 360; for (let i = 0; i < 48; i++) { const r = x.far ? 48 + ((i * 2 + x.n!) % 5) * 9 : x.inn ? 62 + (i % 6) * 6 : 33 + (i % 6) * 7 + Math.floor((x.n ?? 0) / 8) * 5; const a = ((x.far ? x.n! * 60 + (base % 30) + (i % 5) * 6 : base + i * 137.5) * Math.PI) / 180; const p: [number, number] = [Math.round(c[0] + Math.cos(a) * r * 1.12), Math.round(c[1] + Math.sin(a) * r)]; const town = Math.min(...TOWNS.map((t) => Math.min(dist([t.x, t.y], p) - 27, dist([t.x - 16, t.y + 20], p) - 18, dist([t.x + 16, t.y + 20], p) - 18))); const near = Math.min(99, ...mates.map((m) => dist(m, p))) - (x.far ? 34 : 17); const v = Math.min(0, town) * 3 + Math.min(0, near) * 2 - (i % 6) * 0.5; if (v > score) { score = v; best = p; } }
  spots.set(x.id, best); return best;
}

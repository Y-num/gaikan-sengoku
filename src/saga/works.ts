/** 旅の途中で建てるもの。建てたマスに残り、旅が終わるまで、何ターンかごとに実りを届ける。
 *  1つ足せば、建てられるものが1つ増える */
import type { Effect, Kind, Need, Trip, Work, WorkId } from './types';

export interface WorkDef { name: string; /** 書かれた言葉 */ re: RegExp; /** 役に立つスキル。いちばん得意なもので挑む */ kinds: Kind[]; diff: number; need: Need; /** 何ターンごとか */ every: number; /** n は何回目の実りか */ give: (n: number) => Effect; desc: string; ok: string; news: string; color: string }
const PICK = ['salve', 'whet', 'smoke'] as const;
export const WORKS: Record<WorkId, WorkDef> = {
  factory: { name: '工場', re: /工場|製造所|製作所|工業|産業|プラント|発電所|造船所|コンビナート/, kinds: ['build'], diff: 3, need: { lv: 2, mats: { log: 2, iron: 2 } }, every: 5, give: (n) => ({ item: PICK[n % PICK.length]! }), desc: 'ポーション、砥石、けむり玉を順番に作る', ok: '歯車がかみ合い、煙突が最初の煙をはいた。{n}が動きだす。', news: 'から品物が届いた', color: '#c98a4a' },
  forge: { name: '工房', re: /工房|鍛冶場|鍛冶屋|鍛冶工|アトリエ|武器庫|作業場/, kinds: ['build', 'metal'], diff: 3, need: { lv: 1, mats: { log: 1, iron: 2 } }, every: 4, give: () => ({ mend: 3 }), desc: '手持ちの武器を直す', ok: '炉に火が入り、最初のハンマーの音がひびいた。{n}の仕事はじめだ。', news: 'が武器を直した', color: '#e0623f' },
  shop: { name: '店', re: /店|商会|会社|市場|銀行|百貨|カジノ|賭場|質屋|屋台|商売|露店|両替|郵便局/, kinds: ['talk', 'build'], diff: 3, need: { lv: 1, mats: { log: 2 } }, every: 4, give: () => ({ gold: 18 }), desc: 'お金をかせぐ', ok: '看板をかけ、戸を開けた。{n}に、もう最初の客が立っている。', news: 'のもうけが届いた', color: '#d9a94a' },
  inn: { name: '宿', re: /宿|旅館|ホテル|病院|診療所|療養所|銭湯|温泉|風呂屋|湯屋|孤児院|保育|公園|遊園地/, kinds: ['aid', 'build'], diff: 3, need: { lv: 1, mats: { log: 2 } }, every: 4, give: () => ({ hp: 22 }), desc: '全員のHPをもどす', ok: '清潔な布をならべ、お湯をわかす。{n}の灯が、遠くからでも見えた。', news: 'で、体を休めた者から元気が届いた', color: '#8fc48a' },
  diner: { name: '食堂', re: /食堂|料理屋|料理店|レストラン|酒場|居酒屋|酒蔵|茶屋|茶店|喫茶|カフェ|パン屋|蕎麦屋|そば屋|ラーメン屋|うどん屋|寿司屋|弁当屋|団子屋|菓子屋/, kinds: ['aid', 'build'], diff: 3, need: { lv: 1, mats: { log: 1, food: 1 } }, every: 6, give: () => ({ boon: { id: 'feast', name: '出前', left: 1 } }), desc: '出前を届け、次の戦いの攻めを上げる', ok: '鍋がふつふつと鳴る。{n}ののれんを、風がくぐっていった。', news: 'から出前が届いた', color: '#e0623f' },
  farm: { name: '畑', re: /畑|農場|農園|田んぼ|田を|水田|果樹園|菜園|薬草園|花園|庭園|温室|ぶどう園/, kinds: ['wood', 'lore', 'aid'], diff: 2, need: { lv: 1, mats: { log: 1 } }, every: 6, give: () => ({ item: 'salve', food: 1 }), desc: 'ポーションと食材を届ける', ok: '土を起こし、うねを引いた。{n}の土から、気の早い芽がのぞく。', news: 'の実りが届いた', color: '#7fae58' },
  ranch: { name: '牧場', re: /牧場|厩|うまや|馬小屋|動物園|養鶏|養殖|犬小屋|飼育/, kinds: ['talk', 'build'], diff: 3, need: { lv: 1, mats: { log: 2 } }, every: 6, give: () => ({ boon: { id: 'beast', name: '牧場の犬', left: 1 } }), desc: '戦いで先に敵を襲う獣を送る', ok: '柵を打ち、草を敷いた。{n}に、どこからか獣が集まってくる。', news: 'から獣がかけつけた', color: '#b5764a' },
  mill: { name: '水車', re: /水車|風車|製材所|ダム|水門|堤防|粉ひき/, kinds: ['build'], diff: 3, need: { lv: 1, mats: { log: 2 } }, every: 5, give: () => ({ log: 1 }), desc: '木材をひく', ok: 'ごとり、と羽根が回りはじめた。{n}は、もう誰の手もいらない。', news: 'が木材をひいた', color: '#6fa9c6' },
  tower: { name: '見張り塔', re: /塔|タワー|櫓|やぐら|見張り台|物見|灯台|天文台|展望/, kinds: ['build', 'climb'], diff: 3, need: { lv: 1, mats: { log: 2 } }, every: 4, give: () => ({ reveal: 3, spy: true }), desc: 'まわりのマスと敵の居場所を知らせる', ok: '最後の1段に足をかける。{n}の上からは、道がひと目で見えた。', news: 'から知らせが来た', color: '#6fa9c6' },
  fort: { name: '砦', re: /砦|城|要塞|兵舎|拠点|基地|とりで|防壁|城壁/, kinds: ['build', 'earth'], diff: 3, need: { lv: 2, mats: { log: 2, iron: 1 } }, every: 5, give: () => ({ boon: { id: 'snare', name: '砦の守り', left: 1 } }), desc: '次に出会う敵を弱らせる', ok: '石を積み、門を立てた。{n}の旗が、風をはらむ。', news: 'の兵が、道に罠を張った', color: '#8d93a8' },
  shrine: { name: '聖堂', re: /神社|寺|教会|神殿|社を|聖堂|鳥居|祠|銅像|石像|大仏|仏像|宗教|教団|修道院|礼拝/, kinds: ['focus', 'build'], diff: 3, need: { lv: 1, mats: { log: 1 } }, every: 6, give: () => ({ boon: { id: 'guard', name: '聖堂の加護', left: 1 } }), desc: '罠か、傷つくマスを1度打ち消すお守りを届ける', ok: '柱を立て、頭を下げた。{n}のまわりだけ、風がやんでいる。', news: 'から加護が届いた', color: '#8b6cc0' },
  school: { name: '学校', re: /学校|道場|図書館|研究所|大学|学び舎|塾|訓練所|博物館|美術館|劇場|闘技場/, kinds: ['lore', 'talk'], diff: 3, need: { lv: 1, mats: { log: 2 } }, every: 5, give: () => ({ xp: 2, drill: { k: 'own', n: 2 } }), desc: '経験を積ませ、全員の得手の熟練度をためる', ok: '机をならべ、最初の1行を書いた。{n}の鐘が鳴る。', news: 'の教えが届いた', color: '#5b98d8' },
  village: { name: '村', re: /村|町|街|里を|集落|都市|都を|国を|王国|帝国|村落|建国/, kinds: ['talk', 'build'], diff: 4, need: { lv: 2, mats: { log: 3 } }, every: 5, give: () => ({ gold: 14, hp: 14 }), desc: 'お金と食べ物を届ける', ok: '1軒めに灯がともり、2軒めの場所が決まった。ここはもう、{n}だ。', news: 'から仕送りが届いた', color: '#c9a45c' },
};
export const WORK_IDS = Object.keys(WORKS) as WorkId[]; export const WORK_MAX = 3; export const WORK_LV = 3;
/** 大きくするほど、実りの間がつまる */
export const pace = (id: WorkId, lv: number) => (lv > 0 ? Math.max(3, WORKS[id].every - (lv - 1)) : WORKS[id].every);
export const workAt = (t: Trip, cell = t.at): Work | undefined => t.works?.find((w) => w.at === cell);

/* ───── 言葉から建物を読む ───── */
const VERB = '作|つく|造|建|たて|築|きず|開|ひら|設|営|始|はじめ|おこ|興|起こ|立ち上げ|立て|組|掘|構え|耕|たがや|大きく|広げ|増築|改良|拡張|置'; const DO = new RegExp(`^(を.{0,8}?(${VERB}|経営)|(づくり|作り|の?(経営|開業|開店|建設|建築)))`);
/** 末尾の字から、だいたいの種類を決める */
const TAIL: [RegExp, WorkId][] = [[/(屋|店|社|局|商)$/, 'shop'], [/院$/, 'inn'], [/園$/, 'farm'], [/(館|堂|校)$/, 'school'], [/(場|所)$/, 'factory'], [/(塔|台)$/, 'tower']];
const NOT = /部屋|場所|小屋|台所|足場|立場|戦場|広場|現場|踊り場|土台|舞台|荷台|寝台|屋台骨|テント|墓|天幕|罠|計画/; const BREAK = /敵の|壊|こわ|燃|焼|爆|襲|攻め|落と|盗|つぶ|潰|入口|扉|門を/; const ALIAS: Record<string, string> = { 商売: '店', 宗教: '教会', 工業: '工場', 産業: '工場' };
/** 「ここに大きな工場」から「大きな工場」だけを取り出す */
function nameOf(before: string, noun: string): string { const s = (before + noun).split(/[を、。\s]/).pop()!; const cut = [...s.slice(0, Math.max(0, s.length - noun.length)).matchAll(/([一-龠々ァ-ヶー]|ここ|そこ|みんな|あそこ|この辺)[にでがはとへ]/g)].pop(); const n = cut ? s.slice(cut.index + cut[0].length) : s; return n.length <= 10 ? n : noun; }
export function readWork(text: string): { id: WorkId; name: string } | null {
  if (BREAK.test(text)) return null; let best: { id: WorkId; name: string; at: number; n: number } | null = null;
  for (const id of WORK_IDS) for (const m of text.matchAll(new RegExp(WORKS[id].re.source, 'g'))) { const bare = m[0].replace(/を$/, ''); const end = m.index + bare.length; if (!DO.test(text.slice(end)) && m[0] !== '建国') continue; const v = { id, name: m[0] === '建国' ? '新しい国' : nameOf(text.slice(0, m.index), bare), at: end, n: bare.length }; if (!best || v.at > best.at || (v.at === best.at && v.n > best.n)) best = v; }
  if (best && !NOT.test(best.name)) return { id: best.id, name: ALIAS[best.name] ?? best.name };
  const m = /([^、。\sを]{1,12})を.{0,6}?(作|つく|造|建|築|開|始|設|経営)/.exec(text); if (!m || NOT.test(m[1]!)) return null; const noun = /[一-龠々ァ-ヶー]+$/.exec(m[1]!)?.[0] ?? ''; if (!noun) return null; const tail = noun.length > 1 || (noun === '屋' && m[1]!.length > 2) ? TAIL.find(([re]) => re.test(noun))?.[1] : undefined; const id = tail ?? (/を.{0,6}建(て|設|築|立)/.test(text) && !/家|屋敷/.test(m[1]!) ? 'village' : null); return id ? { id, name: nameOf(m[1]!.slice(0, m[1]!.length - noun.length), noun) } : null;
}

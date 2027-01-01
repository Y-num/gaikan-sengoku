/** とっさの手だて。罠が働いた瞬間、宝箱、出会った敵に、スキルごとの手を並べる */
import type { Choice, Game, Grade, Kind, Mat, Trap } from './types';
import { KINDS, TRAP_NAME } from './kinds';
import { ITEMS } from './goods';
import { FOES } from './foes';
import { sheetOf } from './grow';
import { isOk } from './reel';
import { nameOf } from './people';
import { gain } from './gifts';
import { alive, check, hardness, here, mark, meetDiff, meeting, take, trapHit, type Check, type Note } from './trip';
import { clamp } from './rng';

const top = (g: Game, k: Kind) => Math.max(0, ...alive(g).map((m) => sheetOf(m).skills[k] ?? 0));
/** スキルのあるスキルのうち、いちばん見込みのあるもの */
const bestOf = (g: Game, kinds: Kind[], lv: number, diff: number, title: string): Check | null => kinds.filter((k) => top(g, k) >= lv).flatMap((k) => alive(g).filter((m) => (sheetOf(m).skills[k] ?? 0) >= lv).map((m) => check(g, k, clamp(diff, 1, 6), title, m.id))).sort((a, b) => b.rate - a.rate)[0] ?? null;

/* ───── 罠が働いた ───── */
export interface Guard { id: string; on: Trap['type'][]; name: string; kinds: Kind[]; lv: number; hard: number; mat?: Mat; /** しくじっても傷が半分 */ half?: boolean; ok: string; desc: string; re: RegExp }
const ANY: Trap['type'][] = ['spike', 'gas', 'alarm', 'pit'];
export const GUARDS: Guard[] = [
  { id: 'dodge', on: ANY, name: '身をかわす', kinds: ['swift'], lv: 0, hard: 0, ok: '考えるより先に、足が動いていた。', desc: '誰でも挑める', re: /よけ|避け|かわ|飛びの|跳|伏せ|しゃが|逃/ },
  { id: 'stop', on: ANY, name: '仕掛けを止める', kinds: ['trap'], lv: 1, hard: 0, ok: '歯車に指をはさみ、止めた。部品はもらっておく。', desc: '部品が売れて、お金になる', re: /仕掛け|からくり|解除|歯車|(罠|わな|板|針)を(止|外)/ },
  { id: 'shield', on: ['spike'], name: '盾で受ける', kinds: ['heavy'], lv: 1, hard: 0, half: true, ok: '針が盾に並んで立った。よい模様になった。', desc: 'しくじっても傷は半分', re: /盾|受け|防/ },
  { id: 'parry', on: ['spike'], name: 'たたき落とす', kinds: ['sword', 'spear', 'fist'], lv: 1, hard: 0, ok: '一本ずつ、鳴る前に落とした。', desc: '武器で針を払う', re: /叩き?落|たたき落|斬|切り|払|はじ/ },
  { id: 'wall', on: ['spike', 'pit'], name: '土の壁を立てる', kinds: ['earth'], lv: 1, hard: -1, ok: '足もとの土が立ち上がり、かわりに受けた。', desc: '土魔法', re: /土|壁を|岩/ },
  { id: 'magnet', on: ['spike'], name: '針を引き寄せる', kinds: ['metal'], lv: 1, hard: -1, ok: '針は宙で迷い、行き先を変えた。', desc: '雷魔法', re: /磁|金の術|引き寄せ|そら/ },
  { id: 'breath', on: ['gas'], name: '息を止めて抜ける', kinds: ['tough'], lv: 1, hard: 0, half: true, ok: '霧が晴れるまで、誰も息をしなかった。', desc: 'しくじっても傷は半分', re: /息|止めて|我慢/ },
  { id: 'mask', on: ['gas'], name: '濡れ布で口をおおう', kinds: ['aid'], lv: 0, hard: -1, mat: 'cloth', ok: '布ごしの空気は、少しだけ薬くさい。', desc: '布を1つ使う', re: /布|口を|鼻を|おおう|覆/ },
  { id: 'purge', on: ['gas'], name: '魔法で霧を払う', kinds: ['wood', 'water', 'fire'], lv: 1, hard: -1, ok: '霧は、来た穴へすごすごと戻っていった。', desc: '木・水・火魔法', re: /術|霧を|風|吹|焼/ },
  { id: 'snip', on: ['alarm'], name: '鳴る前に綱を切る', kinds: ['dagger', 'sword'], lv: 1, hard: 0, ok: '綱が切れ、ベルは草の上に落ちた。音はしない。', desc: '刃の早わざ', re: /綱|切|糸/ },
  { id: 'hush', on: ['alarm'], name: '板を押さえる', kinds: ['sneak', 'tough'], lv: 1, hard: 0, ok: '全身で板に乗り、鳴り終わるのを待った。', desc: '音を殺す', re: /押さえ|抑え|おさえ|静か|音を/ },
  { id: 'snuff', on: ['alarm'], name: 'ベルを射落とす', kinds: ['bow'], lv: 1, hard: 0, ok: '矢がベルの舌をぬいた。ベルは、口だけ動かしていた。', desc: '弓の早撃ち', re: /射|矢|弓/ },
  { id: 'bluff', on: ['alarm'], name: '「異常なし」と叫ぶ', kinds: ['talk'], lv: 1, hard: 1, ok: '遠くから「了解」と返ってきた。', desc: '見回りのふりをする', re: /叫|ふり|声|ごまか|だま|異常/ },
  { id: 'grab', on: ['pit'], name: '縁につかまる', kinds: ['climb'], lv: 1, hard: -1, half: true, ok: '指3本が縁に残った。3本で足りた。', desc: 'しくじっても傷は半分', re: /つかま|掴|縁|しがみ/ },
  { id: 'line', on: ['pit'], name: 'ロープを投げる', kinds: ['build', 'climb', 'tough'], lv: 0, hard: -2, mat: 'rope', ok: 'ロープの先を、落ちかけた手がつかんだ。', desc: 'ロープを1つ使う', re: /縄|ロープ|綱/ },
  { id: 'net', on: ['pit'], name: 'つるの網を張る', kinds: ['wood'], lv: 1, hard: -1, ok: 'つるが穴の口で編まれ、ひと呼吸だけ支えた。', desc: '風魔法', re: /つる|網|木の術|根/ },
];
export interface Hand { id: string; name: string; note: string; check: Check; /** 使えない理由 */ no?: string }
const guardCheck = (g: Game, trap: Trap, d: Guard) => bestOf(g, d.kinds, d.lv, trap.diff + d.hard, d.name);
const guardLock = (g: Game, d: Guard): string | null => (!d.kinds.some((k) => top(g, k) >= d.lv) ? `${d.kinds.map((k) => KINDS[k].name).join('か')}のスキルがいる` : d.mat && !g.bag[d.mat] ? `${ITEMS[d.mat].name}がない` : null);
export const guardsFor = (g: Game, trap: Trap) => GUARDS.filter((d) => d.on.includes(trap.type) && !guardLock(g, d)).map((d) => ({ d, check: guardCheck(g, trap, d)! })).sort((a, b) => b.check.rate - a.check.rate);
/** とっさに書いた言葉。並んだ手に近ければその手、まるで別なら、スキルを読んでぶっつけで挑む */
export function guardOf(g: Game, trap: Trap, text: string, k: Kind): { d: Guard; check: Check } | string {
  const d = GUARDS.find((x) => x.on.includes(trap.type) && x.id !== 'dodge' && x.re.test(text)) ?? GUARDS.find((x) => x.id === 'dodge' && x.re.test(text)); if (d) { const no = guardLock(g, d); return no ? `「${d.name}」には、${no}` : { d, check: guardCheck(g, trap, d)! }; }
  const own: Guard = { id: 'own', on: ANY, name: text.length > 18 ? `${text.slice(0, 17)}…` : text, kinds: [k], lv: 0, hard: 1, ok: 'とっさの思いつきが、罠の思いつきに勝った。', desc: '', re: /$^/ }; return { d: own, check: guardCheck(g, trap, own)! };
}
/** 罠への対処の結果 */
export function brace(g: Game, trap: Trap, d: Guard, grade: Grade, who: string, kind: Kind): Note {
  if (d.mat) g.bag[d.mat] -= 1; const paid = d.mat ? `　${ITEMS[d.mat].name}-1` : ''; if (!isOk(grade)) { const n = trapHit(g, trap, grade, who, { kind, half: d.half }); return { ...n, text: `${n.text}${paid}` }; }
  mark(g.members[who]!, kind, grade); trap.live = false; trap.known = true; gain(g, 1); let bit = paid; if (d.id === 'stop') { const n = 15 + trap.diff * 8; g.gold += n; bit = `　お金+${n}`; } return { text: `${nameOf(who)}：${d.ok}${bit}`, tone: 'good' };
}
export const trapTitle = (trap: Trap) => TRAP_NAME[trap.type];

/* ───── 宝箱 ───── */
export type ChestHand = 'far' | 'melt' | 'pry' | 'listen';
/** 宝箱への、ふだんとちがう手 */
export function chestHands(g: Game): (Hand & { id: ChestHand })[] {
  const b = here(g.trip!).chest; if (!b || b.open) return []; const out: (Hand & { id: ChestHand })[] = []; const add = (id: ChestHand, name: string, note: string, c: Check | null) => { if (c) out.push({ id, name, note, check: c }); };
  if (!b.locked) add('far', 'ロープをかけ、離れて開ける', '罠が働いても当たらない。大失敗でロープをうしなう', g.bag.rope ? bestOf(g, ['trap', 'build', 'lore', 'bow'], 1, b.diff - 1, '離れた所から箱を開ける') : null);
  if (b.locked) { add('melt', '魔法で錠を落とす', '火か雷魔法', bestOf(g, ['fire', 'metal'], 1, b.diff - 1, '魔法で錠を落とす')); add('pry', '蝶番からこじ開ける', '工作か短剣', bestOf(g, ['build', 'dagger'], 1, b.diff, '蝶番をこじ開ける')); }
  if (!b.read) add('listen', '耳をあてて罠をさぐる', '中身と罠がわかる。しくじっても罠は働かない', bestOf(g, ['focus', 'sneak', 'lock'], 1, b.diff, '箱に耳をあてる')); return out;
}
export function chestBy(g: Game, how: ChestHand, grade: Grade, ck: Check): Note {
  const t = g.trip!; const b = here(t).chest!; mark(g.members[ck.who]!, ck.kind, grade); const ok = isOk(grade); const bomb = grade === 'bomb';
  if (how === 'far') { if (!ok) { if (bomb) g.bag.rope -= 1; return { text: bomb ? 'ロープが切れ、箱は知らん顔をしている。　ロープ-1' : 'ふたは少し浮いて、また閉じた。', tone: 'bad' }; } const had = b.trap; b.trap = null; b.open = true; return { text: `${had ? `${TRAP_NAME[had]}が、誰もいない所で働いた。` : 'ふたが開いた。罠はなかった。'}${take(g, t)}`, tone: 'good' }; }
  if (how === 'listen') { if (!ok) return { text: '自分の心の音しか聞こえない。', tone: 'info' }; b.read = true; return { text: `${b.trap ? `ばねの音がする。${TRAP_NAME[b.trap]}だ` : '罠の音はしない'}。`, tone: 'good' }; }
  if (!ok) { if (!bomb || !b.trap) return { text: '錠は、まだ箱についている。', tone: 'bad' }; const type = b.trap; b.trap = null; return trapHit(g, { type, diff: b.diff, known: true, live: true }, 'miss', ck.who, { kind: ck.kind }); } b.locked = false; return { text: how === 'melt' ? '錠が、赤い雫になって落ちた。' : '蝶番が外れた。錠は、まだ仕事をしているつもりでいる。', tone: 'good' };
}

/* ───── 出会った敵 ───── */
interface Trick { id: string; name: string; note: string; kinds: Kind[]; lv: number; hard: number; mats?: Partial<Record<Mat, number>>; gold?: number; sort?: 'beast' | 'man'; /** 主には効かない */ small?: boolean; good: Choice['good']; bad: Choice['bad']; ok: string; ng: string }
const TRICKS: Trick[] = [
  { id: 'high', name: '高い所から先に射る', note: '守りがくずれ、先に動ける', kinds: ['bow', 'climb'], lv: 1, hard: 0, good: { foe: 'weaken', ail: 'soft' }, bad: { foe: 'anger' }, ok: '敵が見上げたときには、もう遅かった。', ng: '枝が、いい音で折れた。' },
  { id: 'log', name: '丸太を転がす', note: '木材1。敵が1体減る', kinds: ['heavy', 'tough', 'build'], lv: 1, hard: 0, mats: { log: 1 }, good: { fell: 1 }, bad: { foe: 'anger' }, ok: '丸太は坂を下りながら、だんだん本気になっていった。', ng: '丸太は、途中で気が変わったらしい。' },
  { id: 'trip', name: 'ロープを張って転ばせる', note: 'ロープ1。敵が動けなくなる', kinds: ['trap', 'build', 'sneak'], lv: 1, hard: 0, mats: { rope: 1 }, good: { foe: 'weaken', ail: 'stun' }, bad: { foe: 'anger' }, ok: '先頭が転び、あとは順番だった。', ng: 'ロープは、またがれた。' },
  { id: 'freeze', name: '足もとを凍らせる', note: '敵が動けなくなる', kinds: ['water'], lv: 1, hard: 0, good: { foe: 'weaken', ail: 'stun' }, bad: { foe: 'anger' }, ok: '氷は、足首までしか届かなかった。足首で十分だった。', ng: '凍ったのは、こちらの足もとだった。' },
  { id: 'bind', name: '草で足をからめる', note: '敵が動けなくなる', kinds: ['wood'], lv: 1, hard: 0, good: { foe: 'weaken', ail: 'stun' }, bad: { foe: 'anger' }, ok: '草が靴ひもを結びあった。ほどける者は、いない。', ng: '草は、風になびいただけだった。' },
  { id: 'smoke', name: '煙を立てて離れる', note: '戦わずに済む', kinds: ['fire'], lv: 1, hard: 0, small: true, good: { foe: 'leave' }, bad: { foe: 'anger' }, ok: '煙が晴れたとき、敵の前には焚き火のあとだけがあった。', ng: '煙は、こちらに来た。' },
  { id: 'bar', name: '土の壁で道をふさぐ', note: '戦わずに済む', kinds: ['earth'], lv: 1, hard: 0, small: true, good: { foe: 'leave' }, bad: { foe: 'anger' }, ok: '壁の向こうで、しばらく文句が聞こえた。', ng: '壁は、ひざの高さで止まった。' },
  { id: 'blade', name: '刃を鳴らしておどす', note: '毒を受けたように弱る', kinds: ['metal', 'dagger'], lv: 1, hard: 0, good: { foe: 'weaken', ail: 'poison' }, bad: { foe: 'anger' }, ok: 'かすめただけに見えた。ひざをついたのは、そのあとだ。', ng: '刃の音は、開戦の合図に聞こえたらしい。' },
  { id: 'roar', name: '一喝する', note: '敵がひるみ、先に動ける', kinds: ['heavy', 'tough', 'fist'], lv: 1, hard: -1, good: { foe: 'weaken' }, bad: { foe: 'anger' }, ok: '声だけで、足が3歩ぶん下がった。', ng: '声が裏返った。' },
  { id: 'feed', name: '食べ物を投げて気をそらす', note: '食材1。戦わずに済む', kinds: ['talk', 'lore', 'aid'], lv: 0, hard: -1, mats: { food: 1 }, sort: 'beast', small: true, good: { foe: 'leave' }, bad: { foe: 'anger' }, ok: '食べている間は、敵ではなかった。食べ終わる前に離れた。', ng: '前菜だと思われた。' },
  { id: 'toll', name: '通行料をはらう', note: 'お金40。戦わずに済む', kinds: ['talk'], lv: 0, hard: -2, gold: 40, sort: 'man', small: true, good: { gold: -40, foe: 'leave' }, bad: { gold: -40, foe: 'anger' }, ok: '重さをたしかめ、背を向けた。ありがとうとは言わない。', ng: '受け取られた。通すとは、言われていない。' },
];
/** 出会った敵に使える、スキルと素材ごとの手 */
export function tricks(g: Game): (Hand & { choice: Choice })[] {
  const k = meeting(g.trip!); if (!k) return []; const d = meetDiff(g, k) + (k.boss ? 1 : 0) + (hardness(g.trip!) > 6 ? 1 : 0); return TRICKS.filter((x) => !(x.small && k.boss) && (!x.sort || k.foes.every((f) => FOES[f]!.sort === x.sort)) && (Object.entries(x.mats ?? {}) as [Mat, number][]).every(([m, n]) => g.bag[m] >= n) && g.gold >= (x.gold ?? 0)).flatMap((x) => { const c = bestOf(g, x.kinds, x.lv, d + x.hard, x.name); return c ? [{ id: x.id, name: x.name, note: x.note, check: c, choice: { label: x.name, kind: c.kind, diff: c.diff, ok: x.ok, ng: x.ng, good: x.good, bad: x.bad, ...(x.mats ? { need: { lv: 0, mats: x.mats } } : {}) } }] : []; }).sort((a, b) => b.check.rate - a.check.rate);
}

/** 隊を分ける。別働隊は用事をすませて数ターンでもどる。その間、残りの者だけで進み、戦う */
import type { Cell, Game, Grade, JobId, Kind, Mat, Trip } from './types';
import { KINDS } from './kinds';
import { ITEMS } from './goods';
import { revealNear, steps } from './board';
import { isOk } from './reel';
import { sap, wound } from './edge';
import { PERSON, nameOf } from './people';
import { gain } from './gifts';
import { practise } from './learn';
import { addBoon, alive, call, check, drop, hardness, here, hurt, mark, meetDiff, meeting, take, tokenAt, type Check, type Note } from './trip';
import { clamp, pick } from './rng';

export interface Job { id: JobId; name: string; /** 敵の前でだけ選べる */ meet?: boolean; kinds: Kind[]; turns: number; hard: number; desc: string; title: string; re: RegExp }
export const JOBS: Record<JobId, Job> = {
  scout: { id: 'scout', name: '先をさぐる', kinds: ['lore', 'sneak', 'climb', 'swift'], turns: 3, hard: 0, desc: 'もどると、広い範囲のマスと罠と敵がわかる', title: '先のようすをさぐる', re: /偵察|斥候|先(を|に|の)|見て(き|こ|く)|さぐ|探|調べ|様子|ようす/ },
  gather: { id: 'gather', name: '素材を集める', kinds: ['lore', 'build', 'aid', 'tough'], turns: 4, hard: 0, desc: '木材、ロープ、鉄、食材、布、ポーションのどれかを持ち帰る', title: '手分けして素材を集める', re: /素材|材料|木材|食料|食材|薪|拾|採|集め|鉄|布/ },
  fetch: { id: 'fetch', name: '宝箱を取りに行く', kinds: ['lock', 'trap', 'swift', 'sneak'], turns: 0, hard: 0, desc: '見えている宝箱のうち、いちばん近いものの中身を持ち帰る', title: '宝箱の中身を取ってくる', re: /宝|箱/ },
  lure: { id: 'lure', name: '敵を引きつける', kinds: ['swift', 'talk', 'sneak'], turns: 4, hard: 0, desc: 'もどるまで、敵のコマが残りの者を追わなくなる', title: '敵を引きつけて走る', re: /おとり|囮|引きつけ|ひきつけ|気を引|陽動|かく乱|撹乱/ },
  lay: { id: 'lay', name: '罠をしかけておく', kinds: ['trap', 'build', 'sneak'], turns: 3, hard: 0, desc: '次に出会う敵が2組まで、弱った状態になる', title: '先回りして罠をしかける', re: /罠|わな|待ち伏せ|待ちぶせ|仕掛|しかけ/ },
  pincer: { id: 'pincer', name: '回りこんで挟みうち', meet: true, kinds: ['sneak', 'swift', 'climb'], turns: 0, hard: 0, desc: '敵は弱って守りもくずれ、こちらが先に動く。しくじると、回りこんだ者は戦いに間に合わない', title: '敵の後ろへ回りこむ', re: /挟|はさ|回りこ|まわりこ|回り込|背後|後ろ|両側|左右|囲/ },
  decoy: { id: 'decoy', name: 'おとりになって逃がす', meet: true, kinds: ['swift', 'talk', 'tough'], turns: 2, hard: -1, desc: '戦わずに済む。おとりは2ターンでもどる。しくじると、おとりを欠いて戦う', title: 'おとりになって敵を引きはなす', re: /おとり|囮|逃|にが|引きつけ|気を引/ },
};
export const JOB_IDS = Object.keys(JOBS) as JobId[];
export const jobsNow = (g: Game) => { const k = meeting(g.trip!); return JOB_IDS.filter((id) => !!JOBS[id].meet === !!k && !(id === 'decoy' && k?.boss)); };
/** 別働隊が取りに行ける宝箱。見えていて、道が通じ、敵の立っていないもの */
export function chestFor(t: Trip): { c: Cell; d: number } | null { const d = steps(t.cells, t.at); return t.cells.filter((c) => c.seen && c.chest && !c.chest.open && c.id !== t.at && d.has(c.id) && d.get(c.id)! <= 7 && !tokenAt(t, c.id)).map((c) => ({ c, d: d.get(c.id)! })).sort((a, b) => a.d - b.d)[0] ?? null; }
/** 行ける者。主人公は本隊に残る。敵の前で分かれるときは、主人公も回りこめる */
export const eligible = (g: Game) => alive(g).filter((m) => !!meeting(g.trip!) || m.id !== g.hero).map((m) => m.id);
export function jobLock(g: Game, id: JobId, team?: string[]): string | null {
  const t = g.trip!; const n = alive(g).length; if (n < 2) return '分けるには、2人以上いる'; if (t.band && id !== 'pincer') return '隊が2つに分かれている間は出せない'; if (t.away && id !== 'pincer') return `別働隊がもどるまで、あと${t.away.left}ターン`; if (id === 'fetch' && !chestFor(t)) return '取りに行ける宝箱が見えていない'; if (team) { if (!team.length) return '行く者を選ぶ'; if (team.length >= n) return '残る者がいない'; } return null;
}
export const jobTurns = (g: Game, id: JobId) => (id === 'fetch' ? (chestFor(g.trip!)?.d ?? 0) + 2 : JOBS[id].turns);
/** いちばん向いている者とスキルで挑む。人数が多いほど、やさしくなる */
export function jobCheck(g: Game, id: JobId, team: string[]): Check {
  const t = g.trip!; const k = meeting(t); const j = JOBS[id]; const box = id === 'fetch' ? chestFor(t)?.c.chest : null; const base = k ? meetDiff(g, k) + (k.boss ? 1 : 0) : box ? box.diff : 1 + Math.floor(hardness(t) / 2.6); const diff = clamp(base + j.hard - Math.floor((team.length - 1) * (k ? 0.5 : 1)), 1, 6); const kinds = box?.locked ? (['lock', 'heavy'] as Kind[]) : j.kinds;
  return team.flatMap((who) => kinds.map((x) => check(g, x, diff, j.title, who))).sort((a, b) => b.rate - a.rate)[0]!;
}
const names = (ids: string[]) => ids.map(nameOf).join('と');
/** 別働隊を送り出す */
export function send(g: Game, id: JobId, team: string[], grade: Grade, ck: Check): Note {
  const t = g.trip!; const why = jobLock(g, id, team); if (why) return { text: why, tone: 'bad' }; mark(g.members[ck.who]!, ck.kind, grade); const box = id === 'fetch' ? chestFor(t)! : null; const left = jobTurns(g, id); t.away = { who: [...team], job: id, left, grade, ...(box ? { to: box.c.id } : {}) };
  return { text: `${names(team)}が隊を離れた。${left}ターンでもどる。${id === 'lure' && isOk(grade) ? '遠くで、敵の声がそちらへ流れていく。' : ''}`, tone: 'info' };
}
/** 敵の前で分かれる。しくじると、残った者だけで戦う */
export function strike(g: Game, id: 'pincer' | 'decoy', team: string[], grade: Grade, ck: Check): Note & { gone: boolean } {
  const t = g.trip!; const k = meeting(t)!; const why = jobLock(g, id, team); if (why) return { text: why, tone: 'bad', gone: false }; const rest = alive(g).map((m) => m.id).filter((x) => !team.includes(x)); mark(g.members[ck.who]!, ck.kind, grade);
  if (!isOk(grade)) { t.split = rest; t.edge = grade === 'bomb' ? 'foe' : null; return { text: `${names(team)}は道に迷った。${names(rest)}だけで戦うことになる。${grade === 'bomb' ? '\n敵が先に動く' : ''}`, tone: 'bad', gone: false }; }
  gain(g, 3); if (id === 'decoy') { drop(t, k.id); t.away = { who: [...team], job: 'decoy', left: JOBS.decoy.turns, grade }; return { text: `${names(team)}が大声をあげて走りだす。敵は残らず、そちらを追っていった。\n${JOBS.decoy.turns}ターンでもどる`, tone: 'good', gone: true }; }
  wound(k, 0.22); sap(k, 'soft'); t.edge = 'ally'; const cut = grade === 'great' && !k.boss && k.foes.length > 1; if (cut) k.foes = k.foes.slice(1); return { text: `前と後ろから、同時に声が上がった。敵は、どちらを向くか決められない。\n敵が弱り、守りもくずれた　こちらが先に動く${cut ? '　敵が1体減った' : ''}`, tone: 'good', gone: false };
}
/** 合図を送って呼びもどす。用事は果たせない */
export function recall(g: Game): Note { const t = g.trip!; const a = t.away; if (!a) return { text: '別働隊は出ていない。', tone: 'info' }; delete t.away; return { text: `笛の音を聞いて、${names(a.who)}がもどってきた。用事は、途中のままだ。`, tone: 'info' }; }

const FIND: (Mat | 'salve')[] = ['log', 'log', 'rope', 'iron', 'food', 'food', 'cloth', 'salve'];
export interface Back { text: string; bad: boolean; at: number }
/** 別働隊がもどる */
export function comeBack(g: Game): Back {
  const t = g.trip!; const a = t.away!; delete t.away; const team = a.who.filter((id) => g.members[id]); const who = names(team); const say = (s: string, bits: string[] = [], bad = false): Back => ({ text: `${s}${bits.length ? `　${bits.join('　')}` : ''}`, bad, at: t.at }); const great = a.grade === 'great';
  for (const id of team) practise(g.members[id]!, JOBS[a.job].kinds[0]!, 2);
  if (a.job === 'decoy') return say(`${who}が、息を切らしてもどってきた。敵はもう追ってこない。`);
  if (a.grade === 'bomb') { const n = call(t, 6); return say(`${who}が傷だらけでもどってきた。`, [...team.map((id) => hurt(g.members[id]!, 8 + here(t).lv * 5)), ...(n ? ['敵がついてきた'] : [])], true); }
  if (a.grade === 'miss') return say(`${who}が、手ぶらでもどってきた。`, [], true);
  gain(g, 3);
  if (a.job === 'scout') { const r = great ? 6 : 4; const n = revealNear(t, r).length; const d = steps(t.cells, t.at, true); let traps = 0; let foes = 0; for (const c of t.cells) if (c.trap?.live && !c.trap.known && (d.get(c.id) ?? 99) <= r) { c.trap.known = true; traps++; } for (const k of t.tokens) if (!t.cells[k.at]!.seen) { t.cells[k.at]!.seen = true; foes++; } return say(`${who}が地図を手にもどってきた。`, [n ? `マスが${n}枚めくれた` : 'このあたりの道は、もうわかっている', ...(traps ? [`罠を${traps}つ見つけた`] : []), ...(foes ? [`敵の居場所が${foes}つわかった`] : [])]); }
  if (a.job === 'gather') { const got = new Map<Mat | 'salve', number>(); for (let i = 0; i < Math.min(5, 1 + team.length + (great ? 2 : 0)); i++) { const id = pick(FIND); got.set(id, (got.get(id) ?? 0) + 1); } for (const [id, n] of got) g.bag[id] += n; return say(`${who}が、両手いっぱいにもどってきた。`, [...got].map(([id, n]) => `${ITEMS[id].name}+${n}`)); }
  if (a.job === 'fetch') { const c = t.cells[a.to ?? -1]; if (!c?.chest || c.chest.open) return say(`${who}がもどってきた。箱は、もう空だった。`); c.chest.open = true; c.chest.trap = null; return say(`${who}が宝箱の中身を持ち帰った。`, [take(g, t, c)]); }
  if (a.job === 'lay') { addBoon(t, { id: 'snare', name: '先回りの罠', left: great ? 3 : 2 }); return say(`${who}が、泥だらけで笑いながらもどってきた。`, ['次に出会う敵が罠にかかる']); }
  return say(`${who}が、敵をまいてもどってきた。`);
}
/** おとりが敵を引きつけている間は、残りの者が追われない */
export const luring = (t: Trip) => t.away?.job === 'lure' && isOk(t.away.grade);

/** 書いた言葉から、だれに何をさせるかを読む */
export function orderOf(g: Game, text: string, parted: boolean): { job: JobId | null; team: string[] } | null {
  const can = eligible(g); const named = can.filter((id) => [nameOf(id), ...(PERSON[id]?.aliases ?? [])].some((n) => n && text.includes(n))); const told = named.length > 0 && /(て|で)もら|行かせ|行ってき|向かわせ|走らせ|送(る|り|っ)|おとり|囮|任せ|頼(む|み|ん)|先に行/.test(text); if (!parted && !told) return null;
  const job = jobsNow(g).find((id) => JOBS[id].re.test(text)) ?? null; if (!parted && !job) return null; return { job, team: named.length < alive(g).length ? named : [] };
}
export const jobKinds = (g: Game, id: JobId): Kind[] => (id === 'fetch' && chestFor(g.trip!)?.c.chest?.locked ? ['lock', 'heavy'] : JOBS[id].kinds);
export const kindNames = (k: Kind[]) => k.map((x) => KINDS[x].name).join('・');

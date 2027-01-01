/** 魔術師塔。どの街の研究室も、この塔の分室。入門した仲間だけが研究と錬金をでき、位が上がるほど深くなる */
import type { Elem, Game, Grade, Kind, Member } from './types';
import { ELEMS } from './kinds';
import { skillOf } from './grow';
import { nameOf } from './people';
import { check, type Check } from './trip';

export const SEAT = ['入門前', '見習い', '術師', '導師']; export const SEAT_TOP = 3;
/** その位になるのに要る功績 */
export const SEAT_AT = [0, 0, 8, 24];
/** 位ごとに、できること */
export const SEAT_TEXT = ['', '1段の魔法、盤の魔法2段まで、やさしい錬金', '2段の魔法、盤の魔法3段まで、品の錬成', '3段の魔法、盤の魔法4段、宝珠と秘宝の錬成'];
export const seatOf = (m: Member) => m.tower?.rank ?? 0;
/** 入門している仲間。隊で休んでいる者も、街では研究できる */
export const fellows = (g: Game): Member[] => Object.values(g.members).filter((m) => seatOf(m) > 0);
export const topSeat = (g: Game) => Math.max(0, ...Object.values(g.members).map(seatOf));
/** その研究を受けもつ仲間。位が届く者のうち、いちばん詳しい者 */
export function fellow(g: Game, ks: Kind[], need: number): { m: Member; k: Kind; n: number } | null { const all = fellows(g); const able = all.filter((m) => seatOf(m) >= need); return (able.length ? able : all).flatMap((m) => ks.map((k) => ({ m, k, n: skillOf(m, k) }))).reduce<{ m: Member; k: Kind; n: number } | null>((a, b) => (!a || b.n > a.n ? b : a), null); }
/** できないときの理由 */
export const barred = (g: Game, need: number): string | null => { const top = topSeat(g); return !top ? '入門している仲間がいない' : top < need ? `${SEAT[Math.min(SEAT_TOP, need)]}の仲間がいればできる` : null; };
/** 魔法を lv 段から上げるのに要る位 / 盤の魔法 */
export const spellSeat = (lv: number) => Math.min(SEAT_TOP, lv + 1); export const schoolSeat = (lv: number) => Math.max(1, Math.min(SEAT_TOP, lv));

/* ───── 入門。仲間ひとりずつ ───── */
export type Gate = 'exam' | 'word' | 'gift';
export const GATES: { id: Gate; name: string; gold: number }[] = [{ id: 'exam', name: '入門試験を受ける', gold: 40 }, { id: 'word', name: '門番と話をつける', gold: 0 }, { id: 'gift', name: '寄進して入る', gold: 400 }];
const best = (ms: Member[], ks: Kind[]) => ms.flatMap((m) => ks.map((k) => ({ m, k, n: skillOf(m, k) }))).reduce((a, b) => (b.n > a.n ? b : a));
/** 試験は本人の魔法で、門番とは話のうまい仲間が話す。しくじっても手がかりが残り、次はやさしくなる */
export function gateCheck(g: Game, id: Gate, who: string): Check | null { if (id === 'gift') return null; const x = id === 'exam' ? best([g.members[who]!], ELEMS) : best(Object.values(g.members), ['talk']); return check(g, x.k, Math.max(0, (id === 'exam' ? 2 : 4) - (g.lab.tries.gate ?? 0)), id === 'exam' ? `${nameOf(who)}の入門試験` : '魔術師塔の門番', x.m.id); }
/** 試験と門番は、あわせて1日に1度 */
export const gateShut = (g: Game, id: Gate): string | null => (id !== 'gift' && g.lab.exam === g.day ? 'きょうはもう会えない' : g.gold < GATES.find((x) => x.id === id)!.gold ? 'お金が足りない' : null);
export function enter(g: Game, id: Gate, who: string, grade: Grade): { ok: boolean; text: string } {
  const m = g.members[who]; if (!m || seatOf(m) || gateShut(g, id)) return { ok: false, text: '扉は動かなかった。' }; const ok = id === 'gift' || grade === 'great' || grade === 'good'; const nm = nameOf(who); g.gold -= GATES.find((x) => x.id === id)!.gold; if (id !== 'gift') g.lab.exam = g.day;
  if (!ok) { g.lab.tries.gate = Math.min(4, (g.lab.tries.gate ?? 0) + (grade === 'bomb' ? 2 : 1)); return { ok, text: id === 'exam' ? (grade === 'bomb' ? `${nm}の指先から煙が上がり、試験官の帽子に火がついた。不合格だが、顔は覚えられた。` : `${nm}の光は、あと少しのところで消えた。「また来なさい」と試験官は言った。`) : '門番は首を横にふった。「きょうは、だめだ」' }; }
  m.tower = { rank: 1, pts: grade === 'great' && id === 'exam' ? 3 : 0 }; delete g.lab.tries.gate; return { ok, text: id === 'exam' ? (grade === 'great' ? `試験官たちが立ち上がって手をたたいた。${nm}は首席で入門を許された。` : `水晶が静かに光った。${nm}は入門を許された。`) : id === 'word' ? `門番は笑って、かぎ束を取り出した。${nm}は入門を許された。` : `寄進の箱が重い音を立てた。${nm}は入門を許された。` };
}

/* ───── 位 ───── */
export const seatNeed = (m: Member) => { const r = seatOf(m); return r && r < SEAT_TOP ? SEAT_AT[r + 1]! : null; };
/** 研究や錬金の功績をつむ。位が上がったら知らせる文を返す */
export function merit(m: Member, n: number): string | null { if (!m.tower) return null; m.tower.pts = Math.min(999, m.tower.pts + n); const need = seatNeed(m); if (need === null || m.tower.pts < need) return null; m.tower.rank += 1; return `${nameOf(m.id)}が魔術師塔の${SEAT[m.tower.rank]}になった`; }
/** 前の版のセーブで、もう研究していた隊の位 */
export const oldSeat = (made: Record<string, number>, school: Partial<Record<Elem, number>>) => { const a = Math.max(0, ...Object.values(made)); const b = Math.max(0, ...Object.values(school)); return a || b ? Math.min(SEAT_TOP, Math.max(a, b - 1, 1)) : 0; };

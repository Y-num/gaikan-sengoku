/** 川の渡り方。どの手にも、それにふさわしい技能がいる。技能のある者がいなければ、選ぶこともできない */
import type { Cell, Game, Grade, Kind, Member, WayId } from './types';
import { KINDS } from './kinds';
import { sheetOf } from './grow';
import { neighbors } from './board';
import { isOk } from './reel';
import { nameOf } from './people';
import { gain } from './gifts';
import { addBoon, alive, check, hasBoon, here, hurt, mark, spendBoon, type Check, type Note } from './trip';
import { chance, clamp } from './rng';

export interface Way { id: WayId; name: string; /** どれか1つを持つ者がいれば挑める */ needs: { k: Kind; lv: number }[]; log: number; rope: number; turns: number; hard: number; desc: string; land: string; title: string; re: RegExp }
export const WAYS: Record<WayId, Way> = {
  bridge: { id: 'bridge', name: '橋をかける', needs: [{ k: 'build', lv: 1 }], log: 2, rope: 0, turns: 2, hard: 0, desc: '時間はかかるが、いちばん確か。しくじっても流されない', land: '丸太をならべ、くさびを打つ。最後の1人が渡っても、橋はまだそこにあった。', title: '木材で橋をかける', re: /橋/ },
  boat: { id: 'boat', name: '舟を組む', needs: [{ k: 'swim', lv: 1 }, { k: 'build', lv: 2 }], log: 3, rope: 0, turns: 2, hard: 0, desc: '渡ったあとも舟をかつぎ、次の2つの川を判定なしで渡れる', land: 'かたむきながらも、舟は舟だった。岸に着くと、皆でかつぎ上げた。', title: '舟を組んでこぎ出す', re: /舟|船|筏|いかだ|ボート|カヌー/ },
  rope: { id: 'rope', name: '隊を分けて縄を渡す', needs: [{ k: 'climb', lv: 1 }], log: 0, rope: 1, turns: 1, hard: 0, desc: '先に渡る者を選ぶ。岸で敵に会うと、その者だけで戦う', land: '向こう岸の幹に縄が結ばれた。残った者は、1人ずつ縄をたぐって渡った。', title: '縄をくわえて先に渡る', re: /縄|なわ|ロープ|綱|二手|(隊|皆|みんな|パーティ|仲間)を?.{0,3}(分|わ)(け|か|断)|先に渡/ },
  swim: { id: 'swim', name: '泳いで引く', needs: [{ k: 'swim', lv: 2 }], log: 0, rope: 0, turns: 1, hard: 1, desc: '何もいらないが、全員が冷えてHPが減る', land: '1人ずつ背につかまらせて、何度も往復した。くちびるは青いが、全員いる。', title: '皆を引いて泳ぎきる', re: /泳|およ|水に(入|はい)|歩いて渡/ },
  ice: { id: 'ice', name: '川を凍らせる', needs: [{ k: 'water', lv: 2 }], log: 0, rope: 0, turns: 1, hard: 1, desc: '水の術で道をつくる。その場の水の力も強まる', land: '指先がふれた所から、白い道がのびていった。川は、流れるのを少しだけ忘れた。', title: '水の術で川を凍らせる', re: /凍|氷|こおら/ },
  vine: { id: 'vine', name: 'つるを編ませる', needs: [{ k: 'wood', lv: 1 }], log: 0, rope: 0, turns: 1, hard: 1, desc: '木の術で両岸の草木を呼ぶ。大成功なら縄も1つ手に入る', land: '両岸の根が目をさまし、つるが手をつないだ。人が渡るくらいの仲にはなったらしい。', title: '木の術でつるの橋を編む', re: /つる|蔓|ツル|木の術|(草|木|根)を.{0,3}(伸|のば|育|呼|編)/ },
};
export const WAY_IDS = Object.keys(WAYS) as WayId[];
/** となりにある、まだ渡っていない川 */
export const riverNear = (g: Game) => { const t = g.trip; return t ? neighbors(t.cells, here(t)).find((c) => c.seen && c.block?.type === 'water' && !c.block.open) ?? null : null; };
/** 書いた言葉が川の渡り方なら、その手。渡るとだけ書いてあれば any */
export function wayOf(text: string): WayId | 'any' | null {
  for (const id of ['vine', 'bridge', 'boat', 'rope', 'ice', 'swim'] as const) if (WAYS[id].re.test(text) && !/^(?=.*(なう|編んで縄|縄を(編|作|つく)|釣))/.test(text)) return id; return /渡(る|り|ろ|れ|っ)|川を|向こう岸|対岸|飛び石|流れを/.test(text) ? 'any' : null;
}
const lvOf = (m: Member, k: Kind) => sheetOf(m).skills[k] ?? 0; const score = (m: Member, k: Kind) => { const s = sheetOf(m); return (s.skills[k] ?? 0) * 1.4 + s.stats[KINDS[k].stat] / 4; };
/** その手を任せられる者と、使う技能 */
export function able(g: Game, id: WayId, team?: string[]): { m: Member; k: Kind } | null { const crew = alive(g).filter((m) => !team || team.includes(m.id)); const o = WAYS[id].needs.flatMap((n) => crew.filter((m) => lvOf(m, n.k) >= n.lv).map((m) => ({ m, k: n.k }))); return o.sort((a, b) => score(b.m, b.k) - score(a.m, a.k))[0] ?? null; }
export const needText = (id: WayId) => WAYS[id].needs.map((n) => `${KINDS[n.k].name}${n.lv > 1 ? n.lv : ''}`).join('か');
/** 使えない理由。使えるなら null */
export function lock(g: Game, id: WayId, team?: string[]): string | null {
  const w = WAYS[id]; if (!able(g, id, team)) return team ? `先に渡る者に、${needText(id)}の技能がいる` : `${needText(id)}の技能をもつ者がいない`; if (g.bag.log < w.log) return `木材が足りない（${g.bag.log}/${w.log}）`; if (g.bag.rope < w.rope) return '縄がない'; if (id === 'rope') { const n = alive(g).length; if (n < 2) return '分けるには、2人以上いる'; if (team && team.length >= n) return '岸に残る者がいない'; } return null;
}
export const wayCheck = (g: Game, c: Cell, id: WayId, team?: string[]): Check | null => { const a = able(g, id, team); if (!a) return null; return check(g, a.k, clamp(c.block!.diff + WAYS[id].hard + (id === 'rope' && team ? team.length - 1 : 0), 1, 6), WAYS[id].title, a.m.id); };
export const openWays = (g: Game) => WAY_IDS.filter((id) => !lock(g, id));

export interface Crossing extends Note { over: boolean; /** 先に渡った者が敵に囲まれる */ ambush: boolean; turns: number }
/** 判定の結果を川に写す。技能か素材が足りなければ、何も起きない */
export function cross(g: Game, c: Cell, id: WayId, grade: Grade, ck: Check, team?: string[]): Crossing {
  const w = WAYS[id]; const t = g.trip!; const m = g.members[ck.who]!; const b = c.block!; const bits: string[] = []; const why = lock(g, id, team); if (why || b.type !== 'water' || b.open) return { text: why ?? 'もう渡れる', tone: 'bad', over: false, ambush: false, turns: 0 };
  mark(m, ck.kind, grade); const use = (log: number, rope = 0) => { if (log) { g.bag.log -= log; bits.push(`木材-${log}`); } if (rope) { g.bag.rope -= rope; bits.push(`縄-${rope}`); } };
  if (isOk(grade)) {
    const great = grade === 'great'; use(great ? Math.max(0, w.log - 1) : w.log, great ? 0 : w.rope); b.open = true; b.by = id; gain(g, 4);
    if (id === 'boat') { addBoon(t, { id: 'boat', name: '手づくりの舟', left: 2 }); bits.push('舟を手に入れた'); }
    if (id === 'swim' && !great) { for (const x of alive(g)) x.hp = Math.max(1, Math.round(x.hp - sheetOf(x).max * 0.09)); bits.push('全員が冷え、HPが減った'); }
    if (id === 'ice') { t.elems.water = Math.min(9, t.elems.water + 2); bits.push('水の力が強まった'); } if (id === 'vine' && great) { g.bag.rope += 1; bits.push('縄+1'); }
    const ambush = id === 'rope' && !great && !!team && chance(0.2 + c.lv * 0.05); return { text: `${ambush ? `${team!.map(nameOf).join('と')}が岸に上がった。縄を結ぶ前に、しげみが動いた。` : w.land}${bits.length ? `\n${bits.join('　')}` : ''}`, tone: ambush ? 'bad' : 'good', over: true, ambush, turns: great ? 1 : w.turns };
  }
  const bomb = grade === 'bomb'; if (w.log) use(bomb ? w.log : 1); if (bomb && w.rope) use(0, w.rope);
  const text = bomb ? (id === 'bridge' ? '橋は、できあがると同時に流れていった。' : id === 'boat' ? '舟は浮いた。逆さに。' : id === 'rope' ? '縄ごと流された。' : id === 'ice' ? '薄い所があった。落ちてから気づいた。' : id === 'vine' ? 'つるは、橋ではなく足に巻きついた。' : '流れに足を取られた。') : id === 'bridge' ? '丸太が1本、持っていかれた。もう一度やってみよう。' : id === 'boat' ? '水もれがひどい。板を1枚取りかえよう。' : 'うまくいかなかった。もう一度やってみよう。';
  if (bomb && id !== 'bridge') bits.push(hurt(m, 12 + b.diff * 6)); else if (id === 'swim') bits.push(hurt(m, 8)); return { text: `${text}${bits.length ? `\n${bits.join('　')}` : ''}`, tone: 'bad', over: false, ambush: false, turns: 1 };
}
/** 舟があれば、判定なしで渡れる */
export function launch(g: Game, c: Cell): boolean { const t = g.trip!; if (c.block?.type !== 'water' || c.block.open || !spendBoon(t, 'boat')) return false; c.block.open = true; c.block.by = 'boat'; gain(g, 2); return true; }
export const boatReady = (g: Game) => !!hasBoon(g.trip!, 'boat');

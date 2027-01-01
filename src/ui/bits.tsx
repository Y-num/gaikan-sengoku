import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { portrait, type Shot } from '../three/portrait';
import { figOf } from '../saga/people';
import { LV_COLOR } from '../saga/cells';
import { FOES } from '../saga/foes';
import type { Kind, Member, Panel } from '../saga/types';
import { GROUP, KINDS, STAT } from '../saga/kinds';
import { CORE, SPOT, slotStat } from '../saga/rank';
import { Glyph } from './glyph';
import { bonusOf, chainMods, sheetOf } from '../saga/grow';
import { modText } from '../saga/gear';
import { told, useUI } from '../play/store';

function Photo({ id, shot, cls }: { id: string; shot: Shot; cls: string }) {
  const ref = useRef<HTMLCanvasElement>(null); const key = FOES[id]?.fig ?? figOf(id);
  useEffect(() => { const c = ref.current; if (!c) return; const src = portrait(key, shot); c.width = src.width; c.height = src.height; c.getContext('2d')!.drawImage(src, 0, 0); }, [key, shot]);
  return <canvas ref={ref} className={cls} aria-hidden />;
}
export const Face = ({ id, size = 44 }: { id: string; size?: number }) => <span className="face" style={{ width: size, height: size }} aria-hidden><Photo id={id} shot="face" cls="" /></span>;
export const Bust = ({ id }: { id: string }) => <Photo id={id} shot="body" cls="bust" />;

const PATHS: Record<string, string> = {
  help: 'M9 9a3 3 0 1 1 4.200 2.800c-.8.400-1.200 1-1.200 2.200M12 17.500v.2', gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M18.400 5.600l-2.100 2.100M7.700 16.300l-2.100 2.100', map: 'M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.500 15.500L20 20', in: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5',
  send: 'M5 12h13M13 6.500l5.500 5.500-5.500 5.500', fast: 'M5 6l6 6-6 6M12 6l6 6-6 6',
};
export const Icon = ({ n, size = 22 }: { n: string; size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={PATHS[n]} /></svg>;

/** スキルのしるし。マスと同じ六角 */
export const Mark = ({ k, size = 24 }: { k: Kind; size?: number }) => <svg className="mark" width={size} height={size} viewBox="-12 -12 24 24" aria-hidden><polygon points={hex(11.4)} fill={GROUP[KINDS[k].group].color} /><Glyph n={k} s={0.78} w={1.9} /></svg>;
export const Bar = ({ v, max, cls = '' }: { v: number; max: number; cls?: string }) => <span className={`bar ${cls}`}><i style={{ width: `${Math.max(0, Math.min(100, (v / Math.max(1, max)) * 100))}%` }} /></span>;
export const Lp = ({ v, max }: { v: number; max: number }) => <span className={`lp ${v <= 2 ? 'low' : ''}`} aria-label={`LP${v}`}>{Array.from({ length: max }, (_, i) => <i key={i} className={i < v ? 'on' : ''} />)}</span>;

/* ───── 六角の盤 ───── */
function hex(r: number) { return Array.from({ length: 6 }, (_, i) => { const a = (Math.PI / 3) * i; return `${(Math.cos(a) * r).toFixed(2)},${(Math.sin(a) * r).toFixed(2)}`; }).join(' '); }
const R = 33; const GAP = Math.sqrt(3) * R + 3;
const at = (i: number): [number, number] => { const [q, r] = SPOT[i]!; return [(q * Math.sqrt(3) * GAP) / 2, (r + q / 2) * GAP]; };
export const slotName = (i: number) => { const s = slotStat(i); return s === 'hp' ? '最大HP' : STAT[s].name; };
/** スロットごとの予告。はめたときに、そこで増える分と、つながる枚数 */
export interface Omen { text: string; up: boolean; chain: number }
/** open は開けた外がわのスロット。onOpen があると、まだ開いていない所も押せる */
export function HexBoard({ board, open = [], ghost, onPick, onOpen, pick, size = 220, omens }: { board: (Panel | null)[]; open?: number[]; ghost?: { slot: number; panel: Panel } | null; onPick?: (i: number) => void; onOpen?: (i: number) => void; pick?: number | null; size?: number; omens?: (Omen | null)[] }) {
  const b = board.map((x, i) => (ghost?.slot === i ? ghost.panel : x)); const bonus = bonusOf(b); const lit = new Set([...bonus.lines, ...bonus.tris].flat()); const wide = open.length > 0 || !!onOpen; const w = (GAP * (wide ? 2 : 1) + R) * 2 + 6; const live = (i: number) => i < CORE || open.includes(i); const cells = SPOT.map((_, i) => i).filter((i) => i < CORE || wide);
  return (
    <svg className={`hexboard ${wide ? 'wide' : ''}`} width={size} height={size} viewBox={`${-w / 2} ${-w / 2} ${w} ${w}`} role="group" aria-label="スキルボード">
      {cells.map((i) => { const [x, y] = at(i); const p = b[i] ?? null; const on = live(i); const g = p ? GROUP[KINDS[p.kind].group] : null; const act = on ? onPick : onOpen; const press = () => act?.(i); return (
        <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} className={`${act ? 'can' : ''} ${pick === i ? 'pick' : ''} ${lit.has(i) ? 'lit' : ''} ${on ? '' : onOpen ? 'ready' : 'shut'}`} onClick={press} role={act ? 'button' : undefined} tabIndex={act ? 0 : undefined} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press(); } }} aria-label={`${slotName(i)}のスロット。${!on ? 'まだ開いていない' : p ? `${KINDS[p.kind].name}${p.lv}` : '空き'}`}>
          <polygon points={hex(R)} className="cell" style={g ? { fill: g.color } : undefined} />
          {!on ? <Glyph n={onOpen ? 'plus' : 'tough'} s={onOpen ? 1.3 : 0.9} w={onOpen ? 2 : 1.3} /> : p ? <><Glyph n={p.kind} s={1.15} w={1.8} /><text y="21" textAnchor="middle" className="kl">{'●'.repeat(p.lv)}</text>{p.mod && <circle cx={R * 0.68} cy="0" r="3.4" className="seal" />}</> : <text y="5" textAnchor="middle" className="empty">空き</text>}
          {omens?.[i] ? <text y="-17" textAnchor="middle" className={`sn omen ${omens[i]!.up ? 'up' : 'down'}`}>{omens[i]!.text}</text> : <text y="-17" textAnchor="middle" className="sn">{slotName(i)}</text>}{omens?.[i] && omens[i]!.chain > 1 && <g className="omen-chain" transform={`translate(${R * 0.62} ${R * 0.5})`}><circle r="8.5" /><text y="3.4" textAnchor="middle">{omens[i]!.chain}</text></g>}
        </g>); })}
      {bonus.links.filter(([a, c]) => wide || (a < CORE && c < CORE)).map(([a, c]) => { const [x1, y1] = at(a); const [x2, y2] = at(c); const t = R * 0.72 / Math.hypot(x2 - x1, y2 - y1); return <g key={`k${a}-${c}`} className="chain-link"><line x1={x1 + (x2 - x1) * t} y1={y1 + (y2 - y1) * t} x2={x2 - (x2 - x1) * t} y2={y2 - (y2 - y1) * t} className="under" /><line x1={x1 + (x2 - x1) * t} y1={y1 + (y2 - y1) * t} x2={x2 - (x2 - x1) * t} y2={y2 - (y2 - y1) * t} /></g>; })}
      {bonus.lines.map((l) => { const [a, , c] = l; const [x1, y1] = at(a!); const [x2, y2] = at(c!); return <line key={l.join()} x1={x1} y1={y1} x2={x2} y2={y2} className="bonus" />; })}
    </svg>
  );
}
export const bonusText = (board: (Panel | null)[]) => { const b = bonusOf(board); return [b.lines.length ? `ライン×${b.lines.length}` : '', b.tris.length ? `トライアングル×${b.tris.length}` : ''].filter(Boolean).join('　'); };
/** 連結の一覧。組、枚数、効き目。was を渡すと、前とくらべる */
export function Chains({ board, was }: { board: (Panel | null)[]; was?: (Panel | null)[] }) {
  const now = bonusOf(board); const old = was ? bonusOf(was) : null; const size = (b: typeof now | null, g: string) => b?.chains.find((c) => c.group === g)?.slots.length ?? 0; const fresh = now.twins.filter((i) => !old?.twins.includes(i)).map((i) => KINDS[board[i]!.kind].name); if (!now.chains.length && !old?.chains.length) return <p className="chains none">同じ色のパネルをとなりに並べると、連結ボーナスがつきます</p>;
  return <ul className="chains">{now.chains.map((c, i) => { const first = now.chains.findIndex((x) => x.group === c.group) === i; const more = old && first ? c.slots.length - size(old, c.group) : 0; return <li key={i} className={more > 0 ? 'up' : more < 0 ? 'down' : ''} style={{ '--c': GROUP[c.group].color } as React.CSSProperties}><b>{GROUP[c.group].name}{c.slots.length}連結</b><span>{chainMods(c).map(modText).join('　')}</span>{more !== 0 && <em>{more > 0 ? '▲' : '▼'}{Math.abs(more)}</em>}</li>; })}{old?.chains.filter((c, i) => old.chains.findIndex((x) => x.group === c.group) === i && !size(now, c.group)).map((c) => <li key={`x${c.group}`} className="down" style={{ '--c': GROUP[c.group].color } as React.CSSProperties}><b>{GROUP[c.group].name}の連結が切れる</b></li>)}{now.twins.length > 0 && <li className={old && fresh.length ? 'up' : ''} style={{ '--c': '#c9a45c' } as React.CSSProperties}><b>共鳴</b><span>{[...new Set(now.twins.map((i) => KINDS[board[i]!.kind].name))].join('・')}のスキル+1</span></li>}</ul>;
}

/** マスの難度 */
export const Level = ({ n }: { n: number }) => <span className="lv-pips" aria-label={`難度${n}`}>{Array.from({ length: n }, (_, i) => <i key={i} style={{ background: LV_COLOR[n] }} />)}</span>;
/** 仲間の小さなマス */
export function Who({ m, on, away, onClick, tag }: { m: Member; on?: boolean; /** 隊を離れている */ away?: boolean; onClick?: () => void; tag?: ReactNode }) {
  const s = sheetOf(m); const low = m.hp < s.max * 0.3; const cls = `who ${on ? 'on' : ''} ${m.lp <= 0 ? 'dead' : ''} ${away ? 'away' : ''}`; const body = <><Face id={m.id} size={42} />{tag}<Bar v={m.hp} max={s.max} cls={low ? 'low' : ''} />{away ? <small>別行動</small> : <small><b>{Math.round(m.hp)}</b><em className={m.lp <= 2 ? 'low' : ''}>LP{m.lp}</em></small>}</>;
  return onClick ? <button className={cls} onClick={onClick}>{body}</button> : <span className={cls}>{body}</span>;
}

/** 下から出る紙。どこから開いても画面全体に重ねる */
export const Sheet = ({ title, children, onClose, cls = '' }: { title: ReactNode; children: ReactNode; onClose?: () => void; cls?: string }) => createPortal(
  <div className="veil" onClick={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
    <div className={`sheet ${cls}`} role="dialog" aria-modal="true"><header><h2>{title}</h2>{onClose && <button className="x" onClick={onClose}>閉じる</button>}</header><div className="sheet-body">{children}</div></div>
  </div>, document.querySelector('.phone') ?? document.body);

/** はじめて来た画面で1回だけ出る説明 */
export function Tip({ id, children }: { id: string; children: ReactNode }) { const { game } = useUI(); if (!game || game.told[id]) return null; return <div className="tip"><p>{children}</p><button onClick={() => told(id)}>わかった</button></div>; }

/** 3Dに重なる上下の部品の高さを測って知らせる */
export function useInset(top: RefObject<HTMLElement | null>, bottom: RefObject<HTMLElement | null>, tell: (t: number, b: number) => void) {
  const f = useRef(tell); f.current = tell;
  useEffect(() => { const run = () => f.current(top.current?.offsetHeight ?? 0, bottom.current?.offsetHeight ?? 0); const o = new ResizeObserver(run); if (top.current) o.observe(top.current); if (bottom.current) o.observe(bottom.current); run(); return () => o.disconnect(); }, [top, bottom]);
}
/** 星と、その条件 */
export const StarRow = ({ list }: { list: { on: boolean; text: string }[] }) => <ul className="star-row">{list.map((x) => <li key={x.text} className={x.on ? 'on' : ''}><b aria-label={x.on ? '達成' : '未達成'}>★</b><small>{x.text}</small></li>)}</ul>;

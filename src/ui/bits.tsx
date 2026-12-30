import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { portrait, vessel, type Shot } from '../three/portrait';
import type { Badge, DiceInfo, Tag } from '../core/types';
import type { Terrain } from '../data/bases';
import { OUTCOME_LABEL, STAT_LABEL } from '../core/dice';
import { tagDesc, tagTone } from '../data/tags';

/** 見出しの頭についている絵文字を外す */
export const plain = (t: string) => t.replace(/^[^\p{L}\p{N}「『【（]+/u, '');

function Photo({ id, shot, cls }: { id: string; shot: Shot; cls: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const c = ref.current; if (!c) return; const src = portrait(id, shot); c.width = src.width; c.height = src.height; c.getContext('2d')!.drawImage(src, 0, 0); }, [id, shot]);
  return <canvas ref={ref} className={cls} aria-hidden />;
}
/** 丸い肖像。lord は大将 */
export const Face = ({ id, size = 44, lord = false }: { id: string; size?: number; lord?: boolean }) => <span className={`portrait ${lord ? 'lord' : ''}`} style={{ width: size, height: size }} aria-hidden><Photo id={id} shot="face" cls="" /></span>;
/** 駒の全身 */
export const Bust = ({ id, flip = false }: { id: string; flip?: boolean }) => <Photo id={id} shot="body" cls={`bust ${flip ? 'flip' : ''}`} />;

/** 国の入った器 */
export function Jar({ terrain, growth, thorn = false, label, note }: { terrain: Terrain; growth: number; thorn?: boolean; label: string; note?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const c = ref.current; if (!c) return; const src = vessel(terrain, growth, thorn); c.width = src.width; c.height = src.height; c.getContext('2d')!.drawImage(src, 0, 0); }, [terrain, growth, thorn]);
  return <figure className="jar"><canvas ref={ref} aria-hidden /><figcaption>{label}{note && <small>{note}</small>}</figcaption></figure>;
}

/** 駒を横に並べた一枚 */
export const Lineup = ({ ids }: { ids: string[] }) => <div className={`lineup n${ids.length}`} aria-hidden>{ids.map((id, i) => <Photo key={`${id}${i}`} id={id} shot="body" cls="" />)}</div>;

/** 国の育ち。5枚の葉で見せる */
export const Leaves = ({ v }: { v: number }) => <span className="leaves" role="img" aria-label={`育ち${v}`}>{[0, 1, 2, 3, 4].map((i) => <i key={i} style={{ '--k': Math.max(0, Math.min(1, v / 20 - i)) } as CSSProperties} />)}</span>;

/** 線だけの小さな印 */
const PATHS: Record<string, string> = {
  act: 'M4 20l3.5-1L19 7.5 16.5 5 5 16.500zM14.500 7l2.500 2.500', march: 'M5 4l11 12M19 4L8 16M13.500 18.500l4-4M10.500 18.500l-4-4M17.500 17.500L20 20M6.500 17.500L4 20', home: 'M3 10c3 0 6-2 9-5 3 3 6 5 9 5M6 10v9h12v-9M10 19v-5h4v5', officers: 'M6 5c4-1.500 8-1.500 12 0 1 7-1 12-6 15C7 17 5 12 6 5zM9 11h2M13 11h2M10.500 15.500h3', bag: 'M7 4h11v13a3 3 0 0 1-3 3H6a2 2 0 0 0 2-2V6a2 2 0 1 0-4 0v2h4M11 9h4M11 13h4',
  zoom: 'M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.500 15.500L20 20M10.500 8v5M8 10.500h5', left: 'M14.500 5l-7 7 7 7', right: 'M9.500 5l7 7-7 7', close: 'M6 6l12 12M18 6L6 18',
  next: 'M19 14.500A8 8 0 0 1 9.500 5a8 8 0 1 0 9.500 9.500z', help: 'M9 9a3 3 0 1 1 4.200 2.800c-.8.400-1.200 1-1.200 2.200M12 17.500v.2', gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M18.400 5.600l-2.100 2.100M7.700 16.300l-2.100 2.100', sound: 'M4 10v4h3l5 4V6L7 10zM16 9c1.500 2 1.500 4 0 6M18.500 7c2.500 3 2.500 7 0 10', mute: 'M4 10v4h3l5 4V6L7 10zM16 10l4 4M20 10l-4 4',
};
export const Icon = ({ n, size = 22 }: { n: string; size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={PATHS[n]} /></svg>;

export const Badges = ({ list }: { list?: Badge[] }) => (list?.length ? <div className="badges">{list.map((b, i) => <span key={i} className={`badge ${b.tone}`} style={{ animationDelay: `${Math.min(i, 10) * 45}ms` }}>{plain(b.text) || b.text}</span>)}</div> : null);
export const Tags = ({ tags }: { tags: Tag[] }) => <>{tags.map((t) => <span key={t.name} className={`badge ${tagTone(t.name)}`} title={tagDesc(t.name)}>{t.name}{t.ttl > 0 ? <small>あと{t.ttl}日</small> : null}</span>)}</>;

const PIPS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
export const Die = ({ n, className = '' }: { n: number; className?: string }) => (
  <span className={`die ${className}`} role="img" aria-label={`${n}`}>{Array.from({ length: 9 }, (_, i) => <i key={i} className={PIPS[n]!.includes(i) ? (n === 1 ? 'on one' : 'on') : ''} />)}</span>
);
/** 立体のサイコロ。出目の面が手前を向いて止まる */
const TURN: Record<number, string> = { 1: 'rotateX(0deg) rotateY(0deg)', 2: 'rotateX(-90deg) rotateY(0deg)', 3: 'rotateX(0deg) rotateY(-90deg)', 4: 'rotateX(0deg) rotateY(90deg)', 5: 'rotateX(90deg) rotateY(0deg)', 6: 'rotateX(0deg) rotateY(180deg)' };
export const Cube = ({ n, rolling, flip }: { n: number; rolling: boolean; flip?: boolean }) => (
  <span className={`cube ${rolling ? 'rolling' : ''} ${flip ? 'flip' : ''}`} role="img" aria-label={rolling ? 'サイコロを振っている' : `${n}`}><span style={{ transform: `rotateX(-20deg) rotateY(${flip ? -24 : 24}deg) ${TURN[n]}` }}>{[1, 2, 3, 4, 5, 6].map((f) => <Die key={f} n={f} className={`f${f}`} />)}</span></span>
);

export const DiceLine = ({ d }: { d: DiceInfo }) => (
  <div className={`diceline ${d.outcome}`}><Die n={d.d1} className="mini" /><Die n={d.d2} className="mini" /><em>{OUTCOME_LABEL[d.outcome]}</em><span>{d.actor}（{STAT_LABEL[d.stat]}）<b>{d.total}</b>　{d.dc}以上で成功</span></div>
);
export const Meter = ({ v, max = 100, tone, label }: { v: number; max?: number; tone: string; label: string }) => (
  <div className="meter"><span>{label}</span><div className="bar"><div className={tone} style={{ width: `${Math.max(0, Math.min(100, (v / max) * 100))}%` }} /></div><b>{Math.round(v)}{max !== 100 ? `/${max}` : ''}</b></div>
);
/** 下から出る紙。どこから開いても画面全体に重ねる */
export const Sheet = ({ title, children, onClose, tone = '' }: { title: ReactNode; children: ReactNode; onClose?: () => void; tone?: string }) => createPortal(
  <div className="veil" onClick={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
    <div className={`sheet ${tone}`} role="dialog" aria-modal="true">
      <header><h2>{title}</h2>{onClose && <button className="x" onClick={onClose} aria-label="閉じる">閉じる</button>}</header>
      <div className="sheet-body">{children}</div>
    </div>
  </div>, document.querySelector('.phone') ?? document.body);

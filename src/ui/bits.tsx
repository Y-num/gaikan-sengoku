import { useEffect, useRef, type ReactNode } from 'react';
import { getBust, getPortrait, getSprite } from '../render/sprite';
import type { Badge, DiceInfo, Tag } from '../core/types';
import { OUTCOME_LABEL, STAT_LABEL } from '../core/dice';
import { tagDesc, tagTone } from '../data/tags';

export function PixelSprite({ id, size = 44, dim = false }: { id: string; size?: number; dim?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const sp = getSprite(id); const box = 56;
    const k = Math.max(2, Math.ceil((size * Math.min(3, devicePixelRatio || 1)) / box));
    c.width = box * k; c.height = box * k;
    const g = c.getContext('2d')!; g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, c.width, c.height);
    g.drawImage(sp.canvas, Math.floor((box - sp.w) / 2) * k, (box - sp.h) * k, sp.w * k, sp.h * k);
  }, [id, size]);
  return <canvas ref={ref} className="sprite" style={{ width: size, height: size, opacity: dim ? 0.45 : 1 }} aria-hidden />;
}

/** 顔グラ（金縁の枠つき・96x96 PC-98アニメドット） */
export function PixelPortrait({ id, size = 44, dim = false, lord = false }: { id: string; size?: number; dim?: boolean; lord?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const sp = getPortrait(id);
    const k = Math.max(2, Math.ceil((size * Math.min(3, devicePixelRatio || 1)) / sp.w));
    c.width = sp.w * k; c.height = sp.h * k;
    const g = c.getContext('2d')!; g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, c.width, c.height);
    g.drawImage(sp.canvas, 0, 0, sp.w * k, sp.h * k);
  }, [id, size]);
  return (
    <span className={`portrait ${lord ? 'lord' : ''}`} style={{ width: size, height: size, opacity: dim ? 0.45 : 1 }} aria-hidden>
      <canvas ref={ref} />
    </span>
  );
}

/** 背景なしの大きな胸像（結果の場面用・96x96→192x192等倍ドット拡大） */
export function PixelBust({ id, flip = false }: { id: string; flip?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const sp = getBust(id);
    c.width = sp.w; c.height = sp.h;
    const g = c.getContext('2d')!; g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, c.width, c.height);
    g.drawImage(sp.canvas, 0, 0);
  }, [id]);
  return <canvas ref={ref} className={`bust ${flip ? 'flip' : ''}`} aria-hidden />;
}

export const Badges = ({ list }: { list?: Badge[] }) => (list?.length ? <div className="badges">{list.map((b, i) => <span key={i} className={`badge ${b.tone}`} style={{ animationDelay: `${Math.min(i, 10) * 45}ms` }}>{b.text}</span>)}</div> : null);

export const Tags = ({ tags }: { tags: Tag[] }) => <>{tags.map((t) => <span key={t.name} className={`badge ${tagTone(t.name)}`} title={tagDesc(t.name)}>{t.name}{t.ttl > 0 ? <small>{t.ttl}</small> : null}</span>)}</>;

const PIPS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
export const Die = ({ n, className = '' }: { n: number; className?: string }) => (
  <span className={`die ${className}`} role="img" aria-label={`${n}`}>{Array.from({ length: 9 }, (_, i) => <i key={i} className={PIPS[n]!.includes(i) ? (n === 1 ? 'on one' : 'on') : ''} />)}</span>
);

export const DiceLine = ({ d }: { d: DiceInfo }) => (
  <div className={`diceline ${d.outcome}`}>
    <Die n={d.d1} className="mini" /><Die n={d.d2} className="mini" />
    <em>{OUTCOME_LABEL[d.outcome]}</em>
    <span>{d.actor}（{STAT_LABEL[d.stat]}）<b>{d.total}</b>　{d.dc}以上で成功</span>
  </div>
);

export const Meter = ({ v, max = 100, tone, label }: { v: number; max?: number; tone: string; label: string }) => (
  <div className="meter"><span>{label}</span><div className="bar"><div className={tone} style={{ width: `${Math.max(0, Math.min(100, (v / max) * 100))}%` }} /></div><b>{Math.round(v)}{max !== 100 ? `/${max}` : ''}</b></div>
);

export const Sheet = ({ title, children, onClose, tone = '' }: { title: ReactNode; children: ReactNode; onClose?: () => void; tone?: string }) => (
  <div className="veil" onClick={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
    <div className={`sheet ${tone}`} role="dialog" aria-modal="true">
      <header><h2>{title}</h2>{onClose && <button className="x" onClick={onClose} aria-label="閉じる">✕</button>}</header>
      <div className="sheet-body">{children}</div>
    </div>
  </div>
);

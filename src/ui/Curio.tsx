/** 遺物の札と、集めた遺物の一覧 */
import { useState } from 'react';
import { CURIO, CURIOS, CURIO_RANK } from '../saga/curios';
import { useUI } from '../play/store';
import { sfx } from '../audio/sfx';
import { Sheet } from './bits';
import { Pic } from './glyph';

export const CurioMark = ({ id, size = 40, spent }: { id: string; size?: number; spent?: boolean }) => <span className={`curio-mark c${CURIO[id]!.rar} ${spent ? 'spent' : ''}`} style={{ width: size, height: size }} aria-hidden><Pic n={CURIO[id]!.pic} size={Math.round(size * 0.58)} /></span>;
export const CurioCard = ({ id, on, onClick, extra }: { id: string; on?: boolean; onClick?: () => void; extra?: React.ReactNode }) => { const x = CURIO[id]!; const body = <><CurioMark id={id} size={46} /><span className="curio-text"><small>{CURIO_RANK[x.rar]}</small><b>{x.name}</b><p>{x.desc}</p>{extra}</span></>; return onClick ? <button className={`curio c${x.rar} ${on ? 'on' : ''}`} aria-pressed={!!on} onClick={onClick}>{body}</button> : <div className={`curio c${x.rar}`}>{body}</div>; };
/** いま持っている遺物。押すと効き目が見られる */
export function CurioRow({ ids, spent = [] }: { ids: string[]; spent?: string[] }) {
  const [open, setOpen] = useState(false); if (!ids.length) return null;
  return <><button className="curio-row" aria-label={`持っている遺物${ids.length}つを見る`} onClick={() => { sfx('tap'); setOpen(true); }}>{ids.map((id) => <CurioMark key={id} id={id} size={34} spent={spent.includes(id)} />)}</button>{open && <Sheet title={<>遺物<small>{ids.length}</small></>} onClose={() => setOpen(false)}><div className="curios">{ids.map((id) => <CurioCard key={id} id={id} extra={spent.includes(id) ? <em>使いきった</em> : undefined} />)}</div></Sheet>}</>;
}
/** これまでに手にした遺物 */
export function CurioBook({ onClose }: { onClose: () => void }) { const { meta } = useUI(); const have = (id: string) => (meta.stats[`cu:${id}`] ?? 0) > 0; return <Sheet title={<>遺物の記録<small>{CURIOS.filter((x) => have(x.id)).length}/{CURIOS.length}</small></>} onClose={onClose}><div className="curios">{CURIOS.map((x) => (have(x.id) ? <CurioCard key={x.id} id={x.id} /> : <div key={x.id} className="curio none"><span className="curio-mark" style={{ width: 46, height: 46 }} /><span className="curio-text"><small>{CURIO_RANK[x.rar]}</small><b>？？？</b></span></div>))}</div></Sheet>; }

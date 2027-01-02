/** 手に入ったもの。話・遊び・冒険のあと、どこでも同じ札で見せる */
import type { Got } from '../saga/gift';
import { RARITY } from '../saga/gear';
import { sfx } from '../audio/sfx';

export const Gots = ({ list, show }: { list: Got[]; show?: (id: string) => void }) => (list.length ? <div className="gots">{list.map((x, i) => { const body = <><small>{x.tag}</small><b style={x.rar !== undefined ? { color: RARITY[x.rar]!.color } : undefined}>{x.name}</b>{(x.land?.say ?? x.text) && <p>{x.land?.say ?? x.text}</p>}</>; return show && x.show ? <button key={i} className={`got-card ${x.land ? 'land' : ''}`} onClick={() => { sfx('page'); show(x.show!); }} aria-label={`${x.name}を地図で見る`}>{body}</button> : <div key={i} className={`got-card ${x.land ? 'land' : ''}`}>{body}</div>; })}</div> : null);

/** 品の見せ方。希少度の色、出来、効果をどの画面でも同じ形で並べる */
import type { ReactNode } from 'react';
import type { Gift, Mod, Weapon } from '../saga/types';
import { MOD, RARITY, dull, WEAR, WEAR_SLOT, isWear, madeOf, modText, modsOf, weaponName, weaponPower } from '../saga/gear';
import { WEAPON } from '../saga/goods';
import { KINDS } from '../saga/kinds';
import { closeLoot } from '../play/field';
import { useUI } from '../play/store';
import { sfx } from '../audio/sfx';
import { PERSON } from '../saga/people';
import { Face, Mark, Sheet } from './bits';
import { Pic } from './glyph';
import { RuneTags } from './Rune';
import { proofWhy } from '../saga/proofs';

const tint = (rar: number) => ({ '--r': RARITY[rar]!.color } as React.CSSProperties);
/** 鍛えられる品か、拾い物か。拾い物には希少度が付く */
const Kin = ({ w }: { w: Weapon }) => (w.shop ? <i className="kin">鍛造品</i> : <Rar n={w.rar} />);
export const Rar = ({ n }: { n: number }) => <i className="rar" style={tint(n)}>{RARITY[n]!.name}</i>;
/** 防具と飾りのしるし。四角いマス */
const WearMark = ({ w, size = 26 }: { w: Weapon; size?: number }) => <span className="wear-mark" style={{ width: size, height: size }} aria-hidden><Pic n={WEAR[w.def]!.mark} size={size * 0.8} /></span>;
export const GearMark = ({ w, size }: { w: Weapon; size?: number }) => (isWear(w) ? <WearMark w={w} size={size} /> : <Mark k={WEAPON[w.def]!.kind} size={size ?? 26} />);
export const Mods = ({ list, bare }: { list: readonly Mod[]; bare?: boolean }) => list.length ? <span className={`mods ${bare ? 'bare' : ''}`}>{list.filter((m) => MOD[m.id]).map((m, i) => <i key={`${m.id}${i}`} className={m.n < 0 || m.id === 'miss' ? 'neg' : ''}>{modText(m)}</i>)}</span> : null;
/** 品の一行目の数字 */
export const gearLine = (w: Weapon, /** 強度は別の所に出している */ bare = false) => (isWear(w) ? WEAR_SLOT[WEAR[w.def]!.slot] : `${KINDS[WEAPON[w.def]!.kind].name}　威力${weaponPower(w)}${bare ? '' : `　強度${w.dur}/${w.top}${dull(w) ? '　刃が立たない' : ''}`}`);
export const GearText = ({ w, extra, bare }: { w: Weapon; extra?: ReactNode; bare?: boolean }) => <span className="gear-text"><b style={{ color: w.rar ? RARITY[w.rar]!.color : undefined }}>{weaponName(w)}</b><small><Kin w={w} />{w.hex && <i className="hex">呪い</i>}{gearLine(w, bare)}{extra}</small><RuneTags w={w} /><Mods list={modsOf(w)} /></span>;
export const GearRow = ({ w, onClick, right, extra, on, disabled }: { w: Weapon; onClick?: () => void; right?: ReactNode; extra?: ReactNode; on?: boolean; disabled?: boolean }) => <button className={`row gear ${on ? 'on' : ''}`} style={tint(w.rar)} disabled={disabled} onClick={onClick}><GearMark w={w} /><GearText w={w} extra={extra} />{right !== undefined && <em>{right}</em>}</button>;
/** 身に刻む証。タレントとちがい、希少度がない */
export const ProofCard = ({ gift, why, onClick, on }: { gift: Gift; why?: boolean; onClick?: () => void; on?: boolean }) => { const body = <span className="gift-text"><b>{gift.name}</b><Mods list={gift.mods} bare />{why && proofWhy(gift.id) && <small>{proofWhy(gift.id)}</small>}</span>; return onClick ? <button className={`gift proof ${on ? 'on' : ''}`} aria-pressed={!!on} onClick={onClick}>{body}</button> : <div className="gift proof">{body}</div>; };
export const GiftCard = ({ gift, who, onClick, on }: { gift: Gift; who: string | null; onClick?: () => void; on?: boolean }) => { const body = <><span className="gift-who">{who ? <Face id={who} size={46} /> : <span className="wear-mark all"><Pic n="party" size={34} /></span>}<small>{who ? PERSON[who]!.name : '全員'}</small></span><span className="gift-text"><b>{gift.name}</b><Mods list={gift.mods} bare /></span><Rar n={gift.rar} /></>; return onClick ? <button className={`gift ${on ? 'on' : ''}`} style={tint(gift.rar)} onClick={onClick}>{body}</button> : <div className="gift" style={tint(gift.rar)}>{body}</div>; };

/** 手に入れた品のお披露目 */
export function Found() {
  const w = useUI().loot[0]; if (!w) return null; const def = isWear(w) ? WEAR[w.def]! : WEAPON[w.def]!;
  return <Sheet title="手に入れた" cls="found"><div className={`prize r${w.rar}`} style={tint(w.rar)}><GearMark w={w} size={58} /><b>{weaponName(w)}</b><small><Kin w={w} />{w.hex && <i className="hex">呪い</i>}{gearLine(w)}　{madeOf(w)}</small><RuneTags w={w} /><Mods list={modsOf(w)} bare /><p>{def.desc}</p></div><button className="btn main" onClick={() => { sfx('confirm'); closeLoot(); }}><b>しまう</b></button></Sheet>;
}

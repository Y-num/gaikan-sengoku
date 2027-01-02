/** 自分の家。暮らしと、工房 */
import { useState } from 'react';
import type { Game } from '../saga/types';
import { MATE_HP, darkOf, isGlass, loreOf } from '../saga/dark';
import { baseCost, setBase } from '../saga/gem';
import { homeName, inHome, mine, myHome, outed, rentOf, returnHome } from '../saga/life';
import { kinOf, townOfKin } from '../saga/kin';
import { STAT } from '../saga/kinds';
import { townName } from '../saga/towns';
import { bump, keep, toast } from '../play/store';
import { sfx } from '../audio/sfx';
import { Pic } from './glyph';
import { KinTalk } from './Kin';
import { HeartTalk } from './Heart';
import { mateIs } from '../saga/heart';
import { known } from '../play/unveil';
import { GemUse, LoreDesk, Plants, Souls, TownPins, settleDeed } from './Crystal';

const ROOMS = ['暮らし', '研究', '結晶', '施設', '地下室', '街'] as const; type Room = (typeof ROOMS)[number];
export const hearth: { room: Room } = { room: '暮らし' };
export function Hearth({ g, busy }: { g: Game; busy: boolean }) {
  const lore = loreOf(g); const d = darkOf(g); const here = d.base === g.at; const list = ROOMS.filter((r) => r === '暮らし' || (r === '研究' && known(g, 'gem')) || (r === '結晶' && lore >= 1) || (r === '施設' && here) || (r === '地下室' && (lore >= 3 || d.souls.length > 0)) || (r === '街' && lore >= 5 && !isGlass(g, g.at))); const [at, setAt] = useState<Room>(hearth.room); const room = list.includes(at) ? at : '暮らし'; const go = (r: Room) => { sfx('tap'); hearth.room = r; setAt(r); };
  return <><div className="host"><b>{homeName(g)}</b></div>{list.length > 1 && <div className="seg many">{list.map((r) => <button key={r} className={room === r ? 'on' : ''} onClick={() => go(r)}>{r}</button>)}</div>}
    {room === '暮らし' && <Living g={g} busy={busy} />}{room === '研究' && <LoreDesk g={g} busy={busy} />}{room === '結晶' && <GemUse g={g} />}{room === '施設' && <Plants g={g} />}{room === '地下室' && <Souls g={g} busy={busy} />}{room === '街' && <TownPins g={g} busy={busy} />}</>;
}
function Living({ g, busy }: { g: Game; busy: boolean }) {
  const m = mine(g)!; const d = darkOf(g); const here = d.base === g.at; const w = g.life?.mate; const pal = mateIs(g) === 'pal'; const spouse = w && !pal && townOfKin(w.id) === g.at ? kinOf(g, w.id) : null; const h = myHome(g); const kin = h ? inHome(g, h).filter((k) => !outed(g, k) && m.by === 'wed' && k.id !== w?.id) : []; const cost = baseCost(g); const glass = isGlass(g, g.at);
  const back = () => { const x = returnHome(g); toast(x.ok ? [x.lines[0], x.got].filter(Boolean).join('　') : x.lines[0]!); sfx(x.ok ? 'page' : 'cancel'); keep(); bump(); };
  return <><ul className="holds"><li><Pic n="build" size={24} /><span><b>家の実入り</b><small>1日ごとに入るお金</small></span><em>{glass ? 0 : rentOf(g.at)}</em></li>{w && <li><Pic n="ring" size={24} /><span><b>伴侶　{w.name}</b><small>全員の最大HP+{MATE_HP}　{STAT[w.stat].name}+3{!spouse && !pal && `　${townName(townOfKin(w.id))}`}</small></span></li>}</ul>
    {pal && !glass && <HeartTalk g={g} id={w!.id} busy={busy} />}{spouse && !glass && <KinTalk g={g} k={spouse} busy={busy} />}{kin.length > 0 && <p className="hint">{kin.map((k) => k.name).join('・')}もいっしょに暮らしている。</p>}
    {loreOf(g) >= 1 && !here && <button className="btn main wide" disabled={g.gold < cost || !!d.rite} onClick={() => { const r = setBase(g); toast(r.text); settleDeed(r, 'base', true); }}>{d.base ? `工房を${townName(d.base)}から移す` : '工房を構える'}{cost > 0 && <small>お金 {cost}</small>}</button>}
    {m.by !== 'wed' && !here && !glass && <button className="btn wide" onClick={back}>{m.by === 'empty' && !h ? '売る' : '家を返す'}</button>}</>;
}

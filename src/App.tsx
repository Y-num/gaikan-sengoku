import { Lesson } from './ui/Learn';
import { useEffect, useState } from 'react';
import { useUI } from './play/store';
import { salvageRate } from './saga/dive';
import { canRetry, retry } from './play/battle';
import { goHome, restart } from './play/field';
import { sfx } from './audio/sfx';
import { Pick, Title } from './ui/Title';
import { Town } from './ui/Town';
import { EventCard, Field, Parley, Propose } from './ui/Field';
import { Battle } from './ui/Battle';
import { Ending, Growth } from './ui/Growth';
import { Reel } from './ui/Reel';
import { Draft, River } from './ui/River';
import { Brace, Squad } from './ui/Squad';
import { Found } from './ui/Gear';
import { Talk } from './ui/Talk';
import { Help, type Topic } from './ui/Help';
import { Settings } from './ui/Settings';
import { Dive } from './ui/Dive';
import { Fin } from './ui/Fin';
import { Sheet } from './ui/bits';
import { MainMenu, type Page } from './ui/Menu';
import { Maker } from './ui/Maker';
import { Rite } from './ui/Rite';
import { aimAt } from './ui/World';
import { came } from './ui/Trek';

export function App() {
  const st = useUI(); const [panel, setPanel] = useState<'help' | 'settings' | null>(null); const [page, setPage] = useState<Topic>('流れ'); const s = st.screen;
  const help = (n: Topic = '流れ') => { sfx('tap'); setPage(n); setPanel('help'); }; const settings = () => { sfx('tap'); setPanel('settings'); };
  /* メインメニューと、仲間をつくる画面 */
  const [menu, setMenu] = useState<Page | null>(null); const [maker, setMaker] = useState<{ id?: string } | null>(null); useEffect(() => { if (s !== 'town' && s !== 'field' && s !== 'dive') { setMenu(null); setMaker(null); } }, [s]); const openMenu = (p: Page = 'home') => { sfx('page'); setMenu(p); }; const [seek, setSeek] = useState(0); const onMap = (id: string) => { sfx('page'); aimAt(id); came.floor = false; setMenu(null); setSeek(seek + 1); }; const make = (id?: string) => { sfx('page'); setMenu(null); setMaker({ id }); };
  return (
    <div className="stage-bg"><div className="phone">
      {s === 'title' && <Title onSettings={settings} onHelp={() => help()} />}
      {s === 'pick' && <Pick />}
      {st.game && s === 'town' && !st.fin && (st.rite ? <Rite onHelp={() => help('研究')} /> : maker ? <Maker id={maker.id} onClose={() => { setMaker(null); setMenu('crew'); }} /> : <Town key={seek} onMenu={openMenu} />)}
      {st.game?.trip && s === 'field' && <Field key={st.game.trip.tale.id} onMenu={() => openMenu()} />}
      {st.battle && s === 'battle' && <Battle key={st.battle.id} onHelp={() => help('リール')} />}
      {st.game?.dive && s === 'dive' && <Dive key={st.game.dive.floor} onMenu={() => openMenu()} />}
      {st.game && s === 'growth' && !st.fin && <Growth />}{st.fin && !st.talk && !st.lesson && !st.loot.length && <Fin />}
      {st.game && s === 'ending' && <Ending />}
      {st.game && menu && !st.rite && (s === 'town' || s === 'field' || s === 'dive') && !st.fin && !maker && <MainMenu key={menu} first={menu} onClose={() => setMenu(null)} onHelp={() => help(s === 'field' ? 'マス' : '流れ')} onSettings={settings} make={make} onMap={onMap} />}
      {st.event && <EventCard />}{st.propose && <Propose />}{st.river && s === 'field' && <River key={`${st.river.cell}${st.river.way}`} />}{st.squad && s === 'field' && <Squad key={`${st.squad.job}`} />}{st.parley && s === 'field' && <Parley />}{st.brace && <Brace key={st.brace.trap.type} />}
      {s === 'field' && st.game?.trip?.draft && !st.event && !st.loot.length && !st.lesson && !st.over && !st.talk && !st.reel && <Draft key={`${st.game.trip.lv}`} />}{st.lesson && !st.loot.length && !st.talk && !st.reel && !st.event && <Lesson key={st.lesson} />}{st.loot.length > 0 && !st.talk && !st.reel && !st.event && <Found key={st.loot[0]!.id} />}
      {st.reel && <Reel key={st.reel.key} ask={st.reel} />}
      {st.talk && <Talk key={st.talk.lines[0]![1]} lines={st.talk.lines} title={st.talk.title} />}
      {st.over && <Sheet title={st.over === 'lose' ? (st.game?.trip?.split ? '分かれた隊が倒れた' : '主人公が倒れた') : '期限が尽きた'} cls="over"><p>{st.game?.run ? `第${st.game.trip?.tale.floor ?? st.game.dive!.floor}層で、潜行は終わりました。` : st.over === 'lose' ? '物語はここで途切れます。もう一度、立ち上がりますか。' : '日が落ち、引き返すしかなくなりました。拾った物とお金は残りますが、成長はできません。'}</p>
        {st.game?.run ? <button className="btn main" onClick={() => { sfx('confirm'); goHome(); }}><b>地上へ運ばれる</b><small>分け前の{Math.round(salvageRate(st.game) * 100)}%を持ち帰る</small></button> : st.over === 'lose' ? <>{canRetry() && <button className="btn main" onClick={() => { sfx('confirm'); retry(); }}><b>この戦いをやり直す</b><small>出会ったところから</small></button>}<button className="btn" onClick={() => { sfx('confirm'); restart(); }}><b>旅立つ前にもどる</b><small>冒険地やクエストで強くなる</small></button></> : <button className="btn main" onClick={() => { sfx('confirm'); goHome(); }}><b>街へもどる</b></button>}</Sheet>}
      {panel === 'help' && <Help g={st.game ?? st.saved} first={page} onClose={() => setPanel(null)} />}{panel === 'settings' && <Settings onClose={() => setPanel(null)} />}
      <div className="toast-wrap" role="status" aria-live="polite">{st.toast && <div className="toast" key={st.toast.id}>{st.toast.text}</div>}</div>
    </div></div>
  );
}

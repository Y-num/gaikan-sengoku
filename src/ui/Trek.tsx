/** 冒険1つぶんの札。目的、期限、手ごわさと、追加の目標 */
import type { Game, Tale } from '../saga/types';
import { PLACES } from '../saga/places';
import { ELEM, ELEMS } from '../saga/kinds';
import { hardOf } from '../saga/cells';
import { medalKey, medalsOf } from '../saga/medals';
import { TIPS, tipOf } from '../saga/tavern';
import { Worth } from './Tavern';
import { setOut } from '../play/field';
import { useUI } from '../play/store';
import { sfx } from '../audio/sfx';

/** 迷宮から帰ったら、迷宮の画面から続ける */
export const came = { floor: false };
export const Danger = ({ n, max = 6 }: { n: number; max?: number }) => <span className="danger-dots" aria-label={`手ごわさ${n}`}>{Array.from({ length: max }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</span>;
/** 冒険につく3つの追加の目標 */
export const Medals = ({ g, t }: { g: Game; t: Tale }) => { const k = medalKey(t); const list = medalsOf(t); return k && list.length ? <ul className="medals" aria-label="追加の目標">{list.map((m) => <li key={m.id} className={g.medals[k]?.includes(m.id) ? 'on' : ''}>{m.text}</li>)}</ul> : null; };
export function Trek({ t, main = false, busy }: { t: Tale; main?: boolean; busy: boolean }) {
  const { game } = useUI(); const p = PLACES[t.place]!; const top = [...ELEMS].sort((a, b) => p.elems[b] - p.elems[a]).slice(0, 2);
  return (
    <article className={`trek ${main ? 'main' : ''}`}><header><small>{t.floor ? '百層の迷宮' : main ? 'メインクエスト' : t.path ? '仲間の物語' : t.echo ? '語り直し' : t.site ? '冒険地' : '掲示板の仕事'}　{t.land ?? p.name}</small><h2>{t.title}</h2></header><p>{t.brief}</p>
      <dl><div><dt>目的</dt><dd>{t.goal.text}</dd></div><div><dt>期限</dt><dd>{t.turns}ターン</dd></div><div><dt>手ごわさ</dt><dd>{t.floor ? <Danger n={Math.round(hardOf(t))} max={10} /> : <Danger n={t.rank} />}</dd></div><div><dt>強い魔法</dt><dd>{top.map((e) => <i key={e} className="el" style={{ color: ELEM[e].color }}>{ELEM[e].name}</i>)}</dd></div><div><dt>お礼</dt><dd>{t.gold}</dd></div>{(t.main || t.echo || t.site || t.path) && <div className="wide"><dt>星</dt><dd>目的を果たす、期限を3割残す、だれも倒れない</dd></div>}</dl>{game && tipOf(game, t) > 0 && <p className="tip-line"><Worth n={tipOf(game, t)} />{TIPS[tipOf(game, t)]}</p>}{game && <Medals g={game} t={t} />}
      <button className={`btn ${main ? 'main' : ''}`} disabled={busy} onClick={() => { sfx('confirm'); came.floor = !!t.floor; void setOut(t); }}><b>旅立つ</b></button></article>
  );
}

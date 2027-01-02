/** 冒険の結果。星、レリック、名声、届いた実績 */
import { RELIC, relicMods } from '../saga/meta';
import { set, useUI } from '../play/store';
import { sfx } from '../audio/sfx';
import { Bust, StarRow } from './bits';
import { Mods } from './Gear';
import { Stars } from './Hall';
import { PathStep } from './Path';
import { CurioRow } from './Curio';
import { Gots } from './Gots';

export function Fin() {
  const { fin, game } = useUI(); const f = fin!; const r = f.relic && RELIC[f.relic.id]; const m = f.path && game!.members[f.path.who]; const wait = !!m && f.path!.ch < 2 && m.path.pick[f.path!.ch]! < 0;
  return <div className="screen growth fin"><header className="growth-head"><div className="growth-bust"><Bust id={f.path?.who ?? game!.hero} /></div><div><small>冒険の結果</small><h1>{f.title}</h1><p>{f.sub}</p></div></header><div className="growth-body">{f.lands?.map((x) => <div key={x.name} className="newland"><small>地図が広がった</small><b>{x.name}</b><p>{x.say}</p></div>)}{f.stars && <StarRow list={f.stars} />}{f.gots && <Gots list={f.gots.filter((x) => !x.land)} />}<dl className="spoils">{f.rows.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>{f.curios && f.curios.length > 0 && <CurioRow ids={f.curios} />}{f.path && <PathStep g={game!} id={f.path.who} ch={f.path.ch} />}{f.medals && f.medals.length > 0 && <><h3>追加の目標</h3><ul className="medals big">{f.medals.map((m) => <li key={m.text} className={m.on ? 'on' : ''}>{m.text}{m.fresh && <em>はじめて</em>}</li>)}</ul></>}
    {r && f.relic && (f.relic.fresh || f.relic.up > 0) && <div className="relic"><small>{f.relic.fresh ? 'レリックを手に入れた' : 'レリックが育った'}</small><b>{r.name}　<Stars n={f.relic.stars} /></b><p>{r.desc}</p><Mods list={relicMods(f.relic.id, f.relic.stars)} bare /></div>}
    {f.honors.length > 0 && <><h3>届いた実績</h3><ul className="got">{f.honors.map((x) => <li key={x.name}><b>{x.name}</b><small>{x.text}</small><em>名声+{x.fame}</em></li>)}</ul></>}</div>
    <footer className="solo"><button className="btn main" disabled={wait} onClick={() => { sfx('confirm'); set({ fin: null }); }}><b>{wait ? '生き方を1つ選ぶ' : 'つづける'}</b></button></footer></div>;
}

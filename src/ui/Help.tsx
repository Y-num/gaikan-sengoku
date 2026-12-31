import { useState } from 'react';
import { CHAIN } from '../saga/fight';
import { ALL_KINDS, GROUP, KINDS, type Group } from '../saga/kinds';
import { sfx } from '../audio/sfx';
import { BOON, CELL } from '../saga/cells';
import { HexBoard, Level, Mark, Sheet } from './bits';

const TABS = ['流れ', '自由', '札', 'リール', '戦い', '成長'] as const;
const SHOWN = ['chest', 'event', 'spring', 'camp', 'shop', 'shrine', 'herb', 'beast', 'pool', 'ore', 'mire', 'fog', 'ice', 'burn', 'miasma', 'warp', 'nest'] as const;
export function Help({ onClose, first = 0 }: { onClose: () => void; first?: number }) {
  const [t, setT] = useState(first);
  return (
    <Sheet title="あそびかた" onClose={onClose}><div className="seg">{TABS.map((x, i) => <button key={x} className={t === i ? 'on' : ''} onClick={() => { sfx('tap'); setT(i); }}>{x}</button>)}</div>
      {t === 0 && <ol className="guide"><li><b>町で冒険を選ぶ</b>1話が1つの冒険です。寄り道は何度でもできます。</li><li><b>札をめくって進む</b>光っている札を押すと、コマが1つ進みます。進む・休む・調べるなど、1つの行動で1ターンすぎ、敵のコマも動きます。</li><li><b>期限までに目的を果たす</b>ターンが尽きると町へもどされます。拾った物とお金は残りますが、成長はできません。</li><li><b>百層の迷宮に挑む</b>物語とは別に、いつでも潜れます。1層ずつ深くなり、10層ごとに主がいます。</li><li><b>仲間をつくる</b>町の「仲間」で、姿・育ち・得意を選んで自分だけの仲間を迎えられます。</li><li><b>札をはめて強くなる</b>経験値はありません。果たした冒険のたびに、全員が札を1枚ずつはめます。</li></ol>}
      {t === 1 && <><p>入力欄には、<b>したいことを何でも</b>書けます。GMが技能とむずかしさを決め、リールで決着をつけます。やってみる前なら書き直せます。</p><ul className="tryit">{[['獣と旅する', '馬に乗る、熊を手なずける、鹿を呼ぶ'], ['道をひらく', '木に登る、舟をつくる、壁をこわす'], ['ひと休み', '歌う、料理する、温泉を探す、昼寝する'], ['敵を前にして', '背に飛び乗る、賄賂をわたす、笑わせる、火をつける']].map(([a, b]) => <li key={a}><b>{a}</b>{b}</li>)}</ul><p>うまくいくと、続きの出来事が始まることもあります。はじめての行いは町の<b>手帖</b>に残り、お金が増えます。</p><h3>続く効き目</h3><dl className="defs">{Object.values(BOON).map((b) => <div key={b.name}><dt style={{ color: b.color }}>{b.name}</dt><dd>{b.desc}</dd></div>)}</dl></>}
      {t === 2 && <><p>札のふちの色と点の数が、その札の<b>難度</b>です。高いほど判定がきびしく、敵や罠も強く、見返りも大きくなります。</p><div className="lv-row">{[1, 2, 3, 4, 5].map((n) => <span key={n}><Level n={n} />難度{n}</span>)}</div><dl className="defs">{SHOWN.map((k) => <div key={k}><dt className={CELL[k].tone}>{CELL[k].name}</dt><dd>{CELL[k].desc}</dd></div>)}</dl></>}
      {t === 3 && <><p>罠・錠・交渉・出来事は、回るリールを止めて決めます。12の目が上から下へ流れます。</p><ul className="eyes"><li className="great"><b>◎</b>大成功　効き目が大きい</li><li className="good"><b>○</b>成功</li><li className="miss"><b>×</b>失敗</li><li className="bomb"><b>爆</b>大失敗　痛い目にあう</li></ul><p>冒険のリールは、止めたあと<b>半分の確率で1目すべります</b>。すべった先は、点線の枠の目です。枠と点線の両方が○になる所をねらいましょう。技能が高いほど○と◎が増えます。</p><p>回る速さは設定で変えられます。</p></>}
      {t === 4 && <><p><b>HPは鎧、LPは命</b>です。技を使うとHPが減り、HPが少ないほど攻撃がLPに届きます。LPが0になると倒れ、主人公が倒れると負けです。</p><p>1ターンに5つまで行動を決めます。敵がねらうのは<b>そのターンに行動した人だけ</b>。休んだ人はHPがもどります。</p><p>戦いのリールの数字は技のLVで、すべりません。止めるときに<b>つなぐ</b>と、次の技とまとめて放ち、連携になります。</p><table className="chain-table"><tbody><tr><th>連携</th>{[2, 3, 4, 5].map((n) => <td key={n}>{n}</td>)}</tr><tr><th>威力</th>{[2, 3, 4, 5].map((n) => <td key={n}>{CHAIN[n]}倍</td>)}</tr></tbody></table><p>つないでいる間に敵が割り込むと、連携がくずれて技のLVが半分になり、受ける傷も増えます。つなげるのは、ちがう仲間が同じ敵をねらうときです。</p><p>武器の技を使っていると、新しい技をひらめくことがあります。五行の強い術は威力が上がり、使うほどその力が強まります。</p></>}
      {t === 5 && <><p>札には技能とレベルがあり、はめた穴の能力も伸びます。同じ色が一列にそろうと1.5倍になり、技能も1つ上がります。</p><div className="center"><HexBoard board={[{ kind: 'sword', lv: 2 }, { kind: 'spear', lv: 1 }, { kind: 'lock', lv: 1 }, null, { kind: 'heavy', lv: 2 }, null, { kind: 'aid', lv: 1 }]} size={210} /></div>{(Object.keys(GROUP) as Group[]).map((x) => <div key={x} className="kinds"><h3 style={{ color: GROUP[x].color }}>{GROUP[x].name}の札</h3><ul>{ALL_KINDS.filter((k) => KINDS[k].group === x).map((k) => <li key={k}><Mark k={k} size={20} /><b>{KINDS[k].name}</b><small>{KINDS[k].desc}</small></li>)}</ul></div>)}</>}
    </Sheet>
  );
}

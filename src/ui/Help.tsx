import { WORKS, WORK_IDS, WORK_MAX } from '../saga/works';
import { ITEMS, MATS, MAT_FROM } from '../saga/goods';
import { useState } from 'react';
import { CHAIN } from '../saga/fight';
import { ALL_KINDS, GROUP, KINDS, type Group } from '../saga/kinds';
import { sfx } from '../audio/sfx';
import { BOON, CELL } from '../saga/cells';
import { MODS, RARITY } from '../saga/gear';
import { GIFT_MAX } from '../saga/gifts';
import { WAYS, WAY_IDS, needText } from '../saga/river';
import { HexBoard, Level, Mark, Sheet } from './bits';

const TABS = ['流れ', '自由', '札', '川', 'リール', '戦い', '成長', '装備'] as const;
const SHOWN = ['chest', 'event', 'spring', 'camp', 'shop', 'shrine', 'herb', 'beast', 'pool', 'ore', 'mire', 'fog', 'ice', 'burn', 'miasma', 'warp', 'nest'] as const;
export function Help({ onClose, first = 0 }: { onClose: () => void; first?: number }) {
  const [t, setT] = useState(first);
  return (
    <Sheet title="あそびかた" onClose={onClose}><div className="seg many">{TABS.map((x, i) => <button key={x} className={t === i ? 'on' : ''} onClick={() => { sfx('tap'); setT(i); }}>{x}</button>)}</div>
      {t === 0 && <ol className="guide"><li><b>町で冒険を選ぶ</b>1話が1つの冒険です。寄り道は何度でもできます。</li><li><b>札をめくって進む</b>光っている札を押すと、コマが1つ進みます。進む・休む・調べるなど、1つの行動で1ターンすぎ、敵のコマも動きます。</li><li><b>期限までに目的を果たす</b>ターンが尽きると町へもどされます。拾った物とお金は残りますが、成長はできません。</li><li><b>百層の迷宮に挑む</b>物語とは別に、いつでも潜れます。1層ずつ深くなり、10層ごとに主がいます。</li><li><b>仲間をつくる</b>町の「仲間」で、姿・育ち・得意を選んで自分だけの仲間を迎えられます。</li><li><b>札をはめて強くなる</b>旅の途中では天賦を、果たしたあとは札を選びます。出るものは毎回ちがいます。</li></ol>}
      {t === 1 && <><p>入力欄には、<b>したいことを何でも</b>書けます。GMが技能とむずかしさを決め、リールで決着をつけます。やってみる前に、GMがどう読んだかと、うまくいったときの結果が出ます。ちがっていたら「ねらいがちがう」から選び直せます。読み切れないときは、GMのほうからねらいを聞きます。</p><ul className="tryit">{[['仲間をふやす', '新たな仲間を募る、魔法使いを仲間に誘う、弟子をとる'], ['獣と旅する', '馬に乗る、熊を手なずける、鹿を呼ぶ'], ['物をつくる', '工場をつくる、店を開く、剣を打つ、ロボットを作る'], ['道をひらく', '木に登る、橋をかける、壁をこわす'], ['ひと休み', '歌う、料理する、温泉を探す、昼寝する'], ['敵を前にして', '背に飛び乗る、賄賂をわたす、笑わせる、火をつける']].map(([a, b]) => <li key={a}><b>{a}</b>{b}</li>)}</ul><p>うまくいくと、続きの出来事が始まることもあります。はじめての行いは町の<b>手帖</b>に残り、お金が増えます。</p><h3>物をつくる</h3><p>物づくりと術には、<b>技能と素材</b>が要ります。技能をもつ者がいなければ、まず成功しません。素材が足りないと、成功しても<b>ひどいもの</b>ができます。</p><ul className="tryit">{MATS.map((m) => <li key={m}><b>{ITEMS[m].name}</b>{ITEMS[m].desc}。{MAT_FROM[m]}</li>)}</ul><p>どれも店や宝箱にもあります。</p><p>建てた物は札に残り、旅が終わるまで実りを届けます。1つの旅に{WORK_MAX}つまで。同じ札でもう一度建てると大きくなり、実りが早まります。</p><dl className="defs">{WORK_IDS.map((id) => { const w = WORKS[id]; return <div key={id}><dt>{w.name}</dt><dd><b>{w.kinds.map((k) => KINDS[k].name).join('か')}{w.need.lv}</b>　{MATS.filter((m) => w.need.mats[m]).map((m) => `${ITEMS[m].name}${w.need.mats[m]}`).join('　')}<br />{w.every}ターンごとに{w.desc}</dd></div>; })}</dl><h3>続く効き目</h3><dl className="defs">{Object.values(BOON).map((b) => <div key={b.name}><dt style={{ color: b.color }}>{b.name}</dt><dd>{b.desc}</dd></div>)}</dl></>}
      {t === 2 && <><p>札のふちの色と点の数が、その札の<b>難度</b>です。高いほど判定がきびしく、敵や罠も強く、見返りも大きくなります。</p><div className="lv-row">{[1, 2, 3, 4, 5].map((n) => <span key={n}><Level n={n} />難度{n}</span>)}</div><dl className="defs">{SHOWN.map((k) => <div key={k}><dt className={CELL[k].tone}>{CELL[k].name}</dt><dd>{CELL[k].desc}</dd></div>)}</dl></>}
      {t === 3 && <><p>川は、<b>それに合う技能をもつ者</b>がいないと渡れません。となりの川を押すと、渡り方を選べます。渡らなくても先へは進めますが、中州には良い宝があります。</p><dl className="defs">{WAY_IDS.map((id) => <div key={id}><dt>{WAYS[id].name}</dt><dd><b>{needText(id)}</b>{WAYS[id].log ? `　木材${WAYS[id].log}` : ''}{WAYS[id].rope ? `　縄${WAYS[id].rope}` : ''}<br />{WAYS[id].desc}</dd></div>)}</dl><p>木材は茂みで木を切ると手に入ります。縄は草を編んで作れます。どちらも店や宝箱にもあります。手なずけた獣に乗っているときは、そのまま渡れます。</p></>}
      {t === 4 && <><p>罠・錠・交渉・出来事は、回るリールを止めて決めます。12の目が上から下へ流れます。</p><ul className="eyes"><li className="great"><b>◎</b>大成功　効き目が大きい</li><li className="good"><b>○</b>成功</li><li className="miss"><b>×</b>失敗</li><li className="bomb"><b>爆</b>大失敗　痛い目にあう</li></ul><p>冒険のリールは、止めたあと<b>半分の確率で1目すべります</b>。すべった先は、点線の枠の目です。枠と点線の両方が○になる所をねらいましょう。技能が高いほど○と◎が増えます。</p><p>回る速さは設定で変えられます。</p></>}
      {t === 5 && <><p><b>HPは鎧、LPは命</b>です。技を使うとHPが減り、HPが少ないほど攻撃がLPに届きます。LPが0になると倒れ、主人公が倒れると負けです。</p><p>1ターンに5つまで行動を決めます。敵がねらうのは<b>そのターンに行動した人だけ</b>。休んだ人はHPがもどります。</p><p>戦いのリールの数字は技のLVで、すべりません。止めるときに<b>つなぐ</b>と、次の技とまとめて放ち、連携になります。</p><table className="chain-table"><tbody><tr><th>連携</th>{[2, 3, 4, 5].map((n) => <td key={n}>{n}</td>)}</tr><tr><th>威力</th>{[2, 3, 4, 5].map((n) => <td key={n}>{CHAIN[n]}倍</td>)}</tr></tbody></table><p>つないでいる間に敵が割り込むと、連携がくずれて技のLVが半分になり、受ける傷も増えます。つなげるのは、ちがう仲間が同じ敵をねらうときです。</p><p>武器の技を使っていると、新しい技をひらめくことがあります。五行の強い術は威力が上がり、使うほどその力が強まります。</p></>}
      {t === 6 && <><p><b>天賦</b>：旅の経験がたまるたびに、3枚から1つ選びます。効き目はその旅のあいだだけ。無事に帰ると、1つだけ身に刻んで残せます（1人{GIFT_MAX}つまで）。</p><p><b>札</b>：冒険を果たすと、1人4枚から1枚を選んではめます。金の点がついた札には、特別な効果の銘があります。引き直しは1回だけ無料です。</p><p>札には技能とレベルがあり、はめた穴の能力も伸びます。同じ色が一列にそろうと1.5倍になり、技能も1つ上がります。</p><div className="center"><HexBoard board={[{ kind: 'sword', lv: 2 }, { kind: 'spear', lv: 1 }, { kind: 'lock', lv: 1 }, null, { kind: 'heavy', lv: 2 }, null, { kind: 'aid', lv: 1 }]} size={210} /></div>{(Object.keys(GROUP) as Group[]).map((x) => <div key={x} className="kinds"><h3 style={{ color: GROUP[x].color }}>{GROUP[x].name}の札</h3><ul>{ALL_KINDS.filter((k) => KINDS[k].group === x).map((k) => <li key={k}><Mark k={k} size={20} /><b>{KINDS[k].name}</b><small>{KINDS[k].desc}</small></li>)}</ul></div>)}</>}
      {t === 7 && <><p>武器・防具・飾りは、手に入るたびに<b>出来と効果がランダム</b>に決まります。希少度が高いほど、効果の数が増えます。</p><div className="lv-row">{RARITY.map((r) => <span key={r.name} style={{ color: r.color }}><b>{r.name}</b></span>)}</div><p>効果は{MODS.length}種類。武器についた威力や追加効果は、その武器を振るったときだけ働きます。まれに、強いかわりに代償のある<b>呪い</b>の品も出ます。</p><p>町の鍛冶では、<b>打ち直す</b>と効果が入れかわり、<b>刻む</b>と効果が1つ増えて希少度が上がります。</p></>}
    </Sheet>
  );
}

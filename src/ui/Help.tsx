import { useState } from 'react';
import { Face, Jar, Sheet } from './bits';
import { sfx } from '../audio/sfx';

const PAGES = [
  { title: '目的', art: <div className="row center"><Face id="gardrik" size={64} lord /><Face id="ignacia" size={64} lord /><Face id="violetta" size={64} lord /><Face id="zanga" size={64} lord /></div>,
    body: <><p><b>30日以内に、地図の8つの島をすべて味方にすれば勝ち</b>です。</p><p>あなたは小さな勢力「灰狼衆」のリーダー、ノア。最初の拠点は1つだけ。まわりには4つの勢力がいます。</p><p>攻めて奪っても、同盟を組んで仲間にしてもかまいません。</p></> },
  { title: '1日の流れ', art: <div className="help-flow"><span><b>①</b>作戦で<br />弱らせる</span><i /><span><b>②</b>攻めて<br />奪う</span><i /><span><b>③</b>次の日へ</span></div>,
    body: <><p>1日に<b>5回</b>行動できます。</p><ul><li><b>作戦</b>（1回）　毒、放火、買収など。敵を弱らせて、次の戦いを有利にします。</li><li><b>攻める</b>（2回）　となりの拠点に攻め込みます。</li><li><b>国づくり</b>（1回）　お金、食料、兵を増やし、島を育てます。</li></ul><p>使い切ったら「次の日へ」。行動回数が戻り、敵も動きます。</p></> },
  { title: '作戦は自由', art: <div className="row center"><Face id="noa" size={64} /><Face id="tsubame" size={64} /><Face id="melchi" size={64} /></div>,
    body: <><p>おすすめから選ぶほか、<b>思いついたことを文章で書いて実行</b>できます。</p><p className="help-ex">例：敵の大将に偽のラブレターを送って、会議をすっぽかさせる</p><p>成功するかはサイコロ2個で決まります。ボタンの<b>％が成功率</b>です。得意な仲間が自動で担当します。</p></> },
  { title: '国を育てる', art: <div className="jars"><Jar terrain="plain" growth={6} label="荒れ地" /><Jar terrain="plain" growth={48} label="若葉" /><Jar terrain="plain" growth={96} label="花ざかり" /></div>,
    body: <><p>8つの島は、器に入った小さな国です。<b>味方の島は毎朝少しずつ育ち</b>、草木と家と灯りが増えます。</p><p>育つほど<b>毎朝の収入が増えます</b>（花ざかりで+32%）。「国づくり」の「育てる」や、水路を引く、花を植えるといった作戦で早く育ちます。</p><p>火事や毒、攻め込まれた戦いでは枯れます。地図の虫めがねで近くから見られます。</p></> },
  { title: '戦い', art: <div className="row center"><Face id="garm" size={72} /><Face id="noa" size={72} /><Face id="mob:coffin:sword" size={72} /><Face id="mob:coffin:guard" size={72} /></div>,
    body: <><p>最大6人ずつで戦い、<b>敵を全員倒せば勝ち</b>です。名札の数字が兵の数で、減ると小さな駒も減ります。減るほど攻撃も弱くなります。</p><p>剣や槍は、敵の前列がいる間は後列に届きません。弓と術は届きます。</p><p>迷ったら「おまかせ」で自動で戦えます。負かした敵の将は捕まえて仲間にできます。</p></> },
];

export function HelpSheet({ onClose }: { onClose: () => void }) {
  const [i, setI] = useState(0); const p = PAGES[i]!; const last = i === PAGES.length - 1;
  return (
    <Sheet title={<><small>あそびかた {i + 1}/{PAGES.length}</small>{p.title}</>} onClose={onClose}>
      <div className="help-art">{p.art}</div>
      <div className="help">{p.body}</div>
      <div className="grid2">
        <button className="btn ghost" onClick={() => { sfx('tap'); if (i) setI(i - 1); else onClose(); }}>{i ? '戻る' : 'とばす'}</button>
        <button className="btn primary" onClick={() => { sfx('confirm'); if (last) onClose(); else setI(i + 1); }}>{last ? 'わかった' : '次へ'}</button>
      </div>
    </Sheet>
  );
}

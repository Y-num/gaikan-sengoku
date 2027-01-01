import { useState } from 'react';
import { PROVIDER_INFO, chat, isConfigured, type ProviderId } from '../gm/providers';
import { isMuted, setMuted, sfx } from '../audio/sfx';
import { erase, exportText, importText, setLLM, setOpt, toTitle, toast, useUI, type ReelSpeed } from '../play/store';
import { Sheet } from './bits';

export function Settings({ onClose }: { onClose: () => void }) {
  const st = useUI(); const llm = st.llm; const p = llm.provider; const [mute, setMute] = useState(isMuted()); const [test, setTest] = useState<string | null>(null); const [sure, setSure] = useState(false);
  const cfg = p === 'local' ? null : llm.configs[p]; const info = p === 'local' ? null : PROVIDER_INFO[p]; const edit = (f: 'endpoint' | 'key' | 'model', v: string) => { if (p !== 'local') { setTest(null); setLLM({ ...llm, configs: { ...llm.configs, [p]: { ...llm.configs[p], [f]: v } } }); } };
  const run = async () => { setTest('接続中…'); try { const t = await chat(llm, { system: 'あなたはTRPGのGMです。', user: '開幕の口上を20字以内でひとつ。', json: false }); setTest(`つながりました：${t.slice(0, 60)}`); sfx('success'); } catch (e) { setTest(`つながりません：${e instanceof Error ? e.message : e}`); sfx('fail'); } };
  const save = () => { const url = URL.createObjectURL(new Blob([exportText()], { type: 'application/json' })); const a = document.createElement('a'); a.href = url; a.download = 'gaikan-saga.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000); };
  const read = async (f?: File) => { if (!f) return; if (importText(await f.text())) { toast('記録を読み込みました'); onClose(); } else toast('このファイルは記録として読み込めません'); };
  return (
    <Sheet title="設定" onClose={onClose}>
      <section><h3>リールの速さ</h3><div className="seg">{([['slow', 'ゆっくり'], ['normal', 'ふつう'], ['fast', 'はやい']] as [ReelSpeed, string][]).map(([k, n]) => <button key={k} className={st.opt.reel === k ? 'on' : ''} onClick={() => { sfx('tap'); setOpt({ reel: k }); }}>{n}</button>)}</div></section>
      <section><h3>効果音と演出</h3><div className="row"><button className="btn" aria-pressed={!mute} onClick={() => { setMuted(!mute); setMute(!mute); if (mute) sfx('confirm'); }}>効果音　{mute ? '切' : '入'}</button><button className="btn" aria-pressed={st.opt.quick} onClick={() => { sfx('tap'); setOpt({ quick: !st.opt.quick }); }}>早送り　{st.opt.quick ? '入' : '切'}</button></div></section>
      <section><h3>自由な行動を裁くGM</h3><div className="seg">{(['local', 'gemini', 'openai', 'claude'] as ProviderId[]).map((x) => <button key={x} className={p === x ? 'on' : ''} onClick={() => { sfx('tap'); setTest(null); setLLM({ ...llm, provider: x }); }}>{x === 'local' ? '内蔵' : PROVIDER_INFO[x].label}</button>)}</div>
        {!cfg || !info ? <p className="hint">通信なしで動きます。書いた言葉から、スキルとむずかしさを決めます。</p> : <><label>エンドポイント<input value={cfg.endpoint} onChange={(e) => edit('endpoint', e.target.value)} inputMode="url" autoCapitalize="off" spellCheck={false} /></label><label>APIキー{info.keyOptional ? '（ローカルなら空でも可）' : ''}<input type="password" value={cfg.key} onChange={(e) => edit('key', e.target.value)} autoComplete="off" placeholder="このブラウザの中だけに保存" /></label><label>モデル<input value={cfg.model} onChange={(e) => edit('model', e.target.value)} list="models" autoCapitalize="off" spellCheck={false} /><datalist id="models">{info.models.map((m) => <option key={m} value={m} />)}</datalist></label><p className="hint">{info.note} キーは暗号化されずにこのブラウザへ保存され、上のエンドポイントにだけ送られます。記録の書き出しには含まれません。</p><button className="btn" disabled={!isConfigured(llm) || test === '接続中…'} onClick={() => void run()}>接続をためす</button>{test && <p className="hint strong">{test}</p>}</>}</section>
      <section><h3>記録</h3><p className="hint">行動のたびに自動で保存されます。戦いの途中で閉じると、その戦いの前からになります。記録を消しても、名声と実績は残ります。</p><div className="row"><button className="btn" disabled={!st.game} onClick={save}>書き出す</button><label className="btn file">読み込む<input type="file" accept="application/json,.json" onChange={(e) => void read(e.target.files?.[0])} /></label></div><div className="row">{st.game && <button className="btn" onClick={() => { toTitle(); onClose(); }}>タイトルへ</button>}<button className="btn danger" onClick={() => { if (!sure) { setSure(true); return; } erase(); onClose(); }}>{sure ? '本当に消す' : '記録を消す'}</button></div></section>
    </Sheet>
  );
}

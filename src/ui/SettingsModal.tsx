import { useState } from 'react';
import { backToTitle, loadGame, resetAll, setLLM, toast, useUI } from '../store/game';
import { PROVIDER_INFO, chat, isConfigured, type ProviderId } from '../gm/providers';
import { exportJson, importJson } from '../core/save';
import { isMuted, setMuted, sfx } from '../audio/sfx';
import { Sheet } from './bits';

export function SettingsModal({ onClose }: { onClose: () => void }) {
  const ui = useUI(); const llm = ui.llm; const p = llm.provider;
  const [mute, setMute] = useState(isMuted());
  const [test, setTest] = useState<string | null>(null);
  const [sure, setSure] = useState(false);
  const cfg = p === 'local' ? null : llm.configs[p]; const info = p === 'local' ? null : PROVIDER_INFO[p];
  const edit = (f: 'endpoint' | 'key' | 'model', v: string) => { if (p !== 'local') { setTest(null); setLLM({ ...llm, configs: { ...llm.configs, [p]: { ...llm.configs[p], [f]: v } } }); } };

  const runTest = async () => {
    setTest('接続中…');
    try { const t = await chat(llm, { system: 'あなたはTRPGのGMです。', user: '開幕の口上を20字以内でひとつ。', json: false }); setTest(`接続成功：${t.slice(0, 60)}`); sfx('success'); }
    catch (e) { setTest(`接続失敗：${e instanceof Error ? e.message : e}`); sfx('fail'); }
  };
  const doExport = () => {
    if (!ui.game) return;
    const url = URL.createObjectURL(new Blob([exportJson(ui.game)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = `gaikan-day${ui.game.turn}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };
  const doImport = async (f?: File) => {
    if (!f) return;
    const g = importJson(await f.text());
    if (!g) { toast('このファイルはセーブデータとして読み込めません'); return; }
    loadGame(g); toast(`${g.turn}日目から再開`); onClose();
  };

  return (
    <Sheet title="設定" onClose={onClose}>
      <section>
        <h3>ゲームマスター</h3>
        <div className="seg">{(['local', 'gemini', 'openai', 'claude'] as ProviderId[]).map((x) => <button key={x} className={p === x ? 'on' : ''} onClick={() => { sfx('tap'); setTest(null); setLLM({ ...llm, provider: x }); }}>{x === 'local' ? '擬似GM' : PROVIDER_INFO[x].label}</button>)}</div>
        {!cfg || !info ? <p className="hint">通信なしで動く内蔵GMです。自由入力もそのまま解釈します。</p> : <>
          <label>エンドポイント<input value={cfg.endpoint} onChange={(e) => edit('endpoint', e.target.value)} inputMode="url" autoCapitalize="off" spellCheck={false} /></label>
          <label>APIキー{info.keyOptional ? '（ローカルなら空でも可）' : ''}<input type="password" value={cfg.key} onChange={(e) => edit('key', e.target.value)} autoComplete="off" placeholder="このブラウザの中だけに保存" /></label>
          <label>モデル<input value={cfg.model} onChange={(e) => edit('model', e.target.value)} list="models" autoCapitalize="off" spellCheck={false} /><datalist id="models">{info.models.map((m) => <option key={m} value={m} />)}</datalist></label>
          <p className="hint">{info.note} キーは暗号化されずにこのブラウザへ保存され、上のエンドポイントにだけ送られます。セーブデータの書き出しには含まれません。</p>
          <button className="btn" disabled={!isConfigured(llm) || test === '接続中…'} onClick={() => void runTest()}>接続テスト</button>
          {test && <p className="hint strong">{test}</p>}
        </>}
      </section>
      <section>
        <h3>サウンド</h3>
        <button className="btn" onClick={() => { setMuted(!mute); setMute(!mute); if (mute) sfx('confirm'); }}>{mute ? '効果音：オフ' : '効果音：オン'}</button>
      </section>
      <section>
        <h3>セーブデータ</h3>
        <p className="hint">行動のたびに自動保存されます。</p>
        <div className="row"><button className="btn" disabled={!ui.game} onClick={doExport}>書き出す</button>
          <label className="btn file">読み込む<input type="file" accept="application/json,.json" onChange={(e) => void doImport(e.target.files?.[0])} /></label></div>
        <div className="row">{ui.game && <button className="btn" onClick={() => { backToTitle(); onClose(); }}>タイトルへ</button>}
          <button className="btn danger" onClick={() => { if (!sure) { setSure(true); return; } resetAll(); onClose(); }}>{sure ? '本当に消してやり直す' : '最初からやり直す'}</button></div>
      </section>
    </Sheet>
  );
}

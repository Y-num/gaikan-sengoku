import { useEffect, useRef, useState } from 'react';
import { continueSave, setUI, startNew, useUI } from '../store/game';
import { WORLD } from '../data/world';
import { Surface, noise } from '../render/surface';
import { getSprite } from '../render/sprite';
import { sfx } from '../audio/sfx';

/** 灰の降る丘に灰狼衆が並ぶタイトル画 */
function TitleArt() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const W = 240; const H = 332; const s = new Surface(ref.current!, H, W); let raf = 0;
    const ground = (x: number) => 272 - Math.round(Math.sin(x / 34) * 6 + Math.sin(x / 12) * 2);
    const sky = ['#120e1c', '#241a38', '#4f284c', '#983c44', '#e07a48'];
    const bg = document.createElement('canvas'); bg.width = W; bg.height = H; const g = bg.getContext('2d')!;
    const px = (x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    for (let y = 0; y < 240; y++) for (let x = 0; x < W; x++) { const v = y / 240 * 4; const i = Math.floor(v); const th = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5][(y % 4) * 4 + (x % 4)]! / 16; px(x, y, 1, 1, sky[Math.min(4, i + (v - i > th ? 1 : 0))]!); }
    for (let y = -34; y <= 34; y++) for (let x = -34; x <= 34; x++) if (x * x + y * y < 1120) px(158 + x, 148 + y, 1, 1, noise(x >> 2, y >> 2, 8) > 0.72 ? '#e8a878' : '#f8d29e');
    // 遠景の鉄棺城（天守・尖塔の並び）→ 手前の丘
    const spire = (x: number, w: number, h: number) => { px(x, 236 - h, w, h, '#2a1a38'); for (let i = 0; i < w / 2; i++) px(x + i, 236 - h - i * 2, w - i * 2, 2, '#2a1a38'); px(x + (w >> 1), 236 - h + 7, 2, 4, '#ffcf70'); };
    ([[52, 9, 30], [68, 12, 54], [84, 17, 76], [106, 12, 46], [122, 9, 60], [136, 13, 32]] as const).forEach(([x, w, h]) => spire(x, w, h));
    px(48, 212, 104, 24, '#2a1a38');
    for (let x = 0; x < W; x++) {
      const m = 16 + Math.sin(x / 25 + 2) * 9 + Math.sin(x / 9) * 2.5; px(x, 244 - Math.round(m), 1, 90, '#21162e');
      const h = ground(x); px(x, h, 1, 100, '#17111f'); if (x % 3) px(x, h, 1, 1, '#54385c');
    }
    const team = ['melchi', 'garm', 'noa', 'tsubame'];
    const loop = (t: number) => {
      s.fit(); s.p.drawImage(bg, 0, 0);
      team.forEach((id, i) => { const sp = getSprite(id); const x = 25 + i * 46; const y = ground(x + 26) - sp.h + 4 + Math.round(Math.sin(t / 420 + i * 1.7) * 0.9); s.p.drawImage(sp.canvas, x, y); });
      for (let i = 0; i < 72; i++) { const x = (noise(i, 1) * W + Math.sin(t / 1500 + i) * 10 + W) % W; const y = (noise(i, 2) * H + t * (0.007 + noise(i, 3) * 0.014)) % H; s.p.fillStyle = i % 4 ? 'rgba(220,212,226,.45)' : 'rgba(255,190,120,.8)'; s.p.fillRect(Math.floor(x), Math.floor(y), 1, 1); }
      s.present(); raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} className="title-art" aria-hidden />;
}

export function TitleScreen({ onSettings }: { onSettings: () => void }) {
  const ui = useUI();
  const [sure, setSure] = useState(false);
  return (
    <div className="title">
      <TitleArt />
      <div className="title-copy">
        <h1>{WORLD.title}</h1>
        <p className="sub">{WORLD.subtitle}</p>
      </div>
      <nav className="title-menu">
        <p className="lead">思いついた作戦を、何でも実行できる。<br />30日で8つの拠点を味方にしろ。</p>
        {ui.hasSave && <button className="btn primary" onClick={() => { sfx('confirm'); continueSave(); }}>続きから</button>}
        <button className={`btn ${ui.hasSave ? '' : 'primary'}`} onClick={() => { sfx('confirm'); if (ui.hasSave && !sure) setSure(true); else startNew(); }}>{sure ? '今の記録を消して始める' : 'はじめから'}</button>
        <div className="grid2"><button className="btn ghost" onClick={() => { sfx('tap'); setUI({ help: true }); }}>あそびかた</button><button className="btn ghost" onClick={onSettings}>設定・セーブ</button></div>
      </nav>
    </div>
  );
}

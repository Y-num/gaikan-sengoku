import { useEffect, useRef, useState } from 'react';
import { continueSave, startNew, useUI } from '../store/game';
import { WORLD } from '../data/world';
import { LW, Surface, noise } from '../render/surface';
import { getSprite } from '../render/sprite';
import { sfx } from '../audio/sfx';

/** 灰の降る丘に灰狼衆が並ぶタイトル画 */
function TitleArt() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const H = 250; const s = new Surface(ref.current!, H); let raf = 0;
    const ground = (x: number) => 205 - Math.round(Math.sin(x / 26) * 5 + Math.sin(x / 9) * 1.5);
    const sky = ['#120e1c', '#221a36', '#472a4a', '#8c3f44', '#d9774a'];
    const bg = document.createElement('canvas'); bg.width = LW; bg.height = H; const g = bg.getContext('2d')!;
    const px = (x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    for (let y = 0; y < 180; y++) for (let x = 0; x < LW; x++) { const v = y / 180 * 4; const i = Math.floor(v); const th = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5][(y % 4) * 4 + (x % 4)]! / 16; px(x, y, 1, 1, sky[Math.min(4, i + (v - i > th ? 1 : 0))]!); }
    for (let y = -26; y <= 26; y++) for (let x = -26; x <= 26; x++) if (x * x + y * y < 660) px(118 + x, 112 + y, 1, 1, noise(x >> 2, y >> 2, 8) > 0.72 ? '#e8a878' : '#f6cf9c');
    // 遠景の鉄棺城（塔の並び）→ 手前の丘
    const spire = (x: number, w: number, h: number) => { px(x, 178 - h, w, h, '#2a1a38'); for (let i = 0; i < w / 2; i++) px(x + i, 178 - h - i * 2, w - i * 2, 2, '#2a1a38'); px(x + (w >> 1), 178 - h + 6, 1, 3, '#ffcf70'); };
    ([[40, 7, 22], [52, 9, 40], [64, 13, 58], [80, 9, 34], [92, 7, 46], [102, 10, 24]] as const).forEach(([x, w, h]) => spire(x, w, h));
    px(36, 160, 78, 18, '#2a1a38');
    for (let x = 0; x < LW; x++) {
      const m = 12 + Math.sin(x / 19 + 2) * 7 + Math.sin(x / 7) * 2; px(x, 184 - Math.round(m), 1, 70, '#21162e');
      const h = ground(x); px(x, h, 1, 80, '#17111f'); if (x % 3) px(x, h, 1, 1, '#4a3450');
    }
    const team = ['melchi', 'garm', 'noa', 'tsubame'];
    const loop = (t: number) => {
      s.fit(); s.p.drawImage(bg, 0, 0);
      team.forEach((id, i) => { const sp = getSprite(id); const x = 36 + i * 30; const y = ground(x + 10) - sp.h + 3 + Math.round(Math.sin(t / 420 + i * 1.7) * 0.8); s.p.drawImage(sp.canvas, x, y); });
      for (let i = 0; i < 60; i++) { const x = (noise(i, 1) * LW + Math.sin(t / 1500 + i) * 8 + LW) % LW; const y = (noise(i, 2) * H + t * (0.006 + noise(i, 3) * 0.012)) % H; s.p.fillStyle = i % 4 ? 'rgba(220,212,226,.45)' : 'rgba(255,190,120,.8)'; s.p.fillRect(Math.floor(x), Math.floor(y), 1, 1); }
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
        <p className="lead">毒も、嘘も、恋文も。<br />思いついた策は、すべて戦場に届く。</p>
        {ui.hasSave && <button className="btn primary" onClick={() => { sfx('confirm'); continueSave(); }}>続きから</button>}
        <button className={`btn ${ui.hasSave ? '' : 'primary'}`} onClick={() => { sfx('confirm'); if (ui.hasSave && !sure) setSure(true); else startNew(); }}>{sure ? '今の記録を消して始める' : 'はじめから'}</button>
        <button className="btn ghost" onClick={onSettings}>設定・AI-GM・セーブ管理</button>
      </nav>
    </div>
  );
}

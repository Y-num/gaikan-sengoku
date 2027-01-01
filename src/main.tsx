import { createRoot } from 'react-dom/client';
import '@fontsource/cinzel/latin-700.css';
import '@fontsource/cinzel/latin-900.css';
import '@fontsource/zen-kaku-gothic-new/500.css';
import '@fontsource/zen-kaku-gothic-new/700.css';
import '@fontsource/zen-kaku-gothic-new/900.css';
import './styles.css';
import { App } from './App';
import { unlockAudio } from './audio/sfx';
import { firstLook } from './play/fame';

for (const ev of ['pointerdown', 'keydown'] as const) window.addEventListener(ev, unlockAudio, { passive: true });

/** ソフトウェアキーボード表示中も、見えている領域にぴったり収める（iOS は dvh が縮まないため必要） */
function trackViewport() {
  const vv = window.visualViewport;
  if (!vv) return;
  let tallest = vv.height;
  let width = vv.width;
  const apply = () => {
    if (vv.width !== width) { width = vv.width; tallest = vv.height; }
    tallest = Math.max(tallest, vv.height);
    // ピンチズーム中は触らない
    if (vv.scale > 1.05) return;
    const typing = document.activeElement?.matches('input:not([type=file]),textarea') ?? false;
    const kb = typing && tallest - vv.height > 120;
    document.documentElement.style.setProperty('--app-h', `${Math.round(vv.height)}px`);
    document.documentElement.classList.toggle('kb', kb);
    if (window.scrollY || vv.offsetTop) window.scrollTo(0, 0);
  };
  vv.addEventListener('resize', apply); vv.addEventListener('scroll', apply);
  document.addEventListener('focusin', () => setTimeout(apply, 60)); document.addEventListener('focusout', () => setTimeout(apply, 60));
  apply();
}
trackViewport();
firstLook();
createRoot(document.getElementById('root')!).render(<App />);

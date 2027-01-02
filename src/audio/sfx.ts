/** Web Audio だけで鳴らす効果音。1音 = [周波数, 開始, 長さ, 終端周波数?] */
type Note = [freq: number, at: number, len: number, to?: number];
interface Sound { wave: OscillatorType; vol: number; notes: Note[]; noise?: [at: number, len: number, cutoff: number, vol: number][] }

const S: Record<string, Sound> = {
  tap: { wave: 'square', vol: 0.05, notes: [[660, 0, 0.04, 880]] },
  confirm: { wave: 'square', vol: 0.07, notes: [[523, 0, 0.05], [784, 0.05, 0.09]] },
  cancel: { wave: 'square', vol: 0.05, notes: [[392, 0, 0.05], [262, 0.05, 0.08]] },
  dice: { wave: 'square', vol: 0.04, notes: [[900, 0, 0.02], [700, 0.05, 0.02], [1000, 0.1, 0.02], [620, 0.15, 0.02]], noise: [[0, 0.03, 3000, 0.1], [0.08, 0.03, 2600, 0.1], [0.15, 0.04, 2200, 0.1]] },
  diceStop: { wave: 'triangle', vol: 0.16, notes: [[220, 0, 0.08, 110]], noise: [[0, 0.05, 1400, 0.16]] },
  success: { wave: 'square', vol: 0.07, notes: [[523, 0, 0.07], [659, 0.07, 0.07], [784, 0.14, 0.07], [1047, 0.21, 0.16]] },
  critical: { wave: 'square', vol: 0.08, notes: [[523, 0, 0.06], [659, 0.06, 0.06], [784, 0.12, 0.06], [1047, 0.18, 0.06], [1319, 0.24, 0.06], [1568, 0.3, 0.06], [2093, 0.36, 0.28]], noise: [[0.36, 0.3, 6000, 0.05]] },
  fail: { wave: 'sawtooth', vol: 0.05, notes: [[294, 0, 0.12, 262], [220, 0.13, 0.22, 165]] },
  fumble: { wave: 'sawtooth', vol: 0.07, notes: [[330, 0, 0.12, 311], [294, 0.14, 0.12, 277], [262, 0.28, 0.12, 247], [233, 0.42, 0.45, 110]] },
  scheme: { wave: 'triangle', vol: 0.14, notes: [[196, 0, 0.09], [233, 0.09, 0.09], [277, 0.18, 0.18]] },
  shoot: { wave: 'square', vol: 0.05, notes: [[1200, 0, 0.09, 400]], noise: [[0, 0.06, 5000, 0.06]] },
  hit: { wave: 'square', vol: 0.06, notes: [[200, 0, 0.07, 70]], noise: [[0, 0.09, 1800, 0.17]] },
  crit: { wave: 'square', vol: 0.09, notes: [[320, 0, 0.05, 90], [160, 0.05, 0.16, 40]], noise: [[0, 0.22, 2600, 0.24]] },
  magic: { wave: 'sine', vol: 0.11, notes: [[440, 0, 0.22, 1320], [660, 0.05, 0.2, 1760]] },
  fire: { wave: 'sawtooth', vol: 0.03, notes: [[110, 0, 0.25, 60]], noise: [[0, 0.32, 1100, 0.18]] },
  poison: { wave: 'sine', vol: 0.1, notes: [[220, 0, 0.07, 330], [180, 0.08, 0.07, 290], [240, 0.16, 0.08, 360]] },
  heal: { wave: 'triangle', vol: 0.12, notes: [[659, 0, 0.07], [880, 0.07, 0.07], [1175, 0.14, 0.12]] },
  buff: { wave: 'square', vol: 0.05, notes: [[330, 0, 0.06], [440, 0.06, 0.06], [587, 0.12, 0.12]] },
  down: { wave: 'square', vol: 0.06, notes: [[330, 0, 0.3, 60]], noise: [[0.05, 0.2, 900, 0.1]] },
  capture: { wave: 'square', vol: 0.07, notes: [[784, 0, 0.06], [988, 0.06, 0.06], [784, 0.12, 0.06], [1175, 0.18, 0.2]] },
  step: { wave: 'triangle', vol: 0.05, notes: [[330, 0, 0.04, 420]] },
  land: { wave: 'triangle', vol: 0.13, notes: [[190, 0, 0.06, 95]], noise: [[0, 0.04, 900, 0.1]] },
  flip: { wave: 'triangle', vol: 0.05, notes: [[520, 0.02, 0.05, 700]], noise: [[0, 0.07, 3200, 0.07], [0.1, 0.05, 1500, 0.08]] },
  march: { wave: 'triangle', vol: 0.07, notes: [[130, 0, 0.05, 90], [130, 0.12, 0.05, 90]], noise: [[0, 0.04, 600, 0.08], [0.12, 0.04, 600, 0.08]] },
  reel: { wave: 'square', vol: 0.018, notes: [[1300, 0, 0.014]] },
  reelStop: { wave: 'triangle', vol: 0.18, notes: [[260, 0, 0.07, 120]], noise: [[0, 0.05, 2000, 0.16]] },
  slip: { wave: 'triangle', vol: 0.12, notes: [[180, 0, 0.09, 240]], noise: [[0, 0.04, 1200, 0.1]] },
  hold: { wave: 'square', vol: 0.05, notes: [[440, 0, 0.05], [660, 0.05, 0.08]] },
  chain: { wave: 'square', vol: 0.07, notes: [[392, 0, 0.06], [523, 0.06, 0.06], [784, 0.12, 0.2]], noise: [[0.12, 0.2, 4000, 0.08]] },
  spark: { wave: 'triangle', vol: 0.16, notes: [[1047, 0, 0.07], [1568, 0.07, 0.07], [2093, 0.14, 0.34]] },
  panel: { wave: 'triangle', vol: 0.16, notes: [[392, 0, 0.05, 330], [587, 0.07, 0.16]], noise: [[0, 0.05, 1700, 0.14]] },
  page: { wave: 'triangle', vol: 0.03, notes: [[600, 0, 0.03]], noise: [[0, 0.06, 2600, 0.05]] },
  gong: { wave: 'sawtooth', vol: 0.05, notes: [[392, 0, 0.11], [392, 0.13, 0.07], [523, 0.22, 0.12], [659, 0.35, 0.12], [784, 0.48, 0.4], [523, 0.48, 0.4]], noise: [[0.48, 0.25, 3000, 0.05]] },
  turn: { wave: 'triangle', vol: 0.13, notes: [[262, 0, 0.1], [392, 0.1, 0.1], [330, 0.2, 0.2]] },
  victory: { wave: 'square', vol: 0.08, notes: [[523, 0, 0.1], [523, 0.12, 0.1], [523, 0.24, 0.1], [698, 0.36, 0.24], [659, 0.62, 0.1], [698, 0.74, 0.1], [784, 0.86, 0.1], [1047, 0.98, 0.45]] },
  defeat: { wave: 'triangle', vol: 0.15, notes: [[392, 0, 0.2], [349, 0.2, 0.2], [311, 0.4, 0.2], [262, 0.6, 0.6, 247]] },
};
export type SfxName = keyof typeof S;

const KEY = 'gaikan.mute';
let ctx: AudioContext | null = null;
let muted = (() => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } })();
let noiseBuf: AudioBuffer | null = null;

export const isMuted = () => muted;
export function setMuted(m: boolean) { muted = m; try { localStorage.setItem(KEY, m ? '1' : '0'); } catch { /* 保存不可でも動作に影響なし */ } }

/** iOS/Chrome の自動再生制限を解くため、最初のタップで呼ぶ */
export function unlockAudio() {
  try { ctx ??= new AudioContext(); if (ctx.state === 'suspended') void ctx.resume(); } catch { ctx = null; }
}

export function sfx(name: SfxName) {
  if (muted || !ctx || ctx.state !== 'running') return;
  const s = S[name]; if (!s) return;
  const t0 = ctx.currentTime + 0.005;
  for (const [f, at, len, to] of s.notes) {
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = s.wave; o.frequency.setValueAtTime(f, t0 + at);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + at + len);
    g.gain.setValueAtTime(s.vol, t0 + at); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + len);
    o.connect(g).connect(ctx.destination); o.start(t0 + at); o.stop(t0 + at + len + 0.02);
  }
  for (const [at, len, cutoff, vol] of s.noise ?? []) {
    if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const n = ctx.createBufferSource(); const lp = ctx.createBiquadFilter(); const g = ctx.createGain();
    n.buffer = noiseBuf; lp.type = 'lowpass'; lp.frequency.value = cutoff;
    g.gain.setValueAtTime(vol, t0 + at); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + len);
    n.connect(lp).connect(g).connect(ctx.destination); n.start(t0 + at); n.stop(t0 + at + len + 0.02);
  }
}
/** 高さを決めて鳴らす、骨の音 */
export function tone(f: number, len = 0.5) { if (muted || !ctx || ctx.state !== 'running') return; const t0 = ctx.currentTime + 0.005; for (const [k, vol] of [[1, 0.16], [2.01, 0.05], [0.5, 0.07]] as const) { const o = ctx.createOscillator(); const g = ctx.createGain(); o.type = k === 1 ? 'triangle' : 'sine'; o.frequency.value = f * k; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + len); o.connect(g).connect(ctx.destination); o.start(t0); o.stop(t0 + len + 0.02); } }
/** 連鎖の音。つながるほど高くなる */
const SCALE = [392, 440, 523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];
export function chime(n: number) {
  if (muted || !ctx || ctx.state !== 'running') return; const t0 = ctx.currentTime + 0.005; const f = SCALE[Math.min(SCALE.length - 1, Math.max(0, n - 1) * 1)]!;
  for (const [k, vol, len] of [[1, 0.13, 0.5], [2, 0.06, 0.36], [3.01, 0.03, 0.22], [1.5, 0.05, 0.4]] as const) { const o = ctx.createOscillator(); const g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f * k; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + len); o.connect(g).connect(ctx.destination); o.start(t0); o.stop(t0 + len + 0.02); }
}

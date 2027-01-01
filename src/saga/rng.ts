/** 差し替え可能な乱数。テストではシード付きに置き換える */
let source: () => number = Math.random;

export const setRandom = (fn: (() => number) | null) => { source = fn ?? Math.random; };
export const rnd = () => source();
export const irand = (lo: number, hi: number) => lo + Math.floor(rnd() * (hi - lo + 1));
export const chance = (p: number) => rnd() < p;
export const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rnd() * arr.length)]!;
export const shuffle = <T,>(arr: readonly T[]): T[] => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
};
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 同じ言葉からは、いつも同じものを選ぶ */
export const hashPick = <T,>(arr: readonly T[], s: string): T => { let h = hashStr(s); h = Math.imul(h ^ (h >>> 15), 2246822507); return arr[((h ^ (h >>> 13)) >>> 0) % arr.length]!; };
export function hashStr(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

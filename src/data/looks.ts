/**
 * キャラクターの見た目設計。ここの1件から顔グラ(64x64)と戦闘用SDキャラの両方が描かれる。
 * 部品の形そのものは render/figure.ts にある。新キャラは部品名と色を選ぶだけで足せる。
 */
export type HairId = 'wild' | 'bald' | 'ponytail' | 'sweep' | 'long' | 'spiky' | 'veil' | 'none' | 'side' | 'updo' | 'shaggy' | 'mane' | 'hime' | 'short' | 'slick';
export type EyeId = 'big' | 'sharp' | 'soft' | 'narrow' | 'stern' | 'glow' | 'fierce';
export type MouthId = 'flat' | 'smile' | 'grin' | 'smirk' | 'open' | 'fang' | 'frown' | 'lips' | 'none';
export type ExtraId =
  | 'beard' | 'mustache' | 'scar' | 'browscar' | 'headband' | 'mask' | 'goggles' | 'glasses' | 'crown' | 'halo' | 'mitre' | 'fedora' | 'cigar' | 'witchhat'
  | 'wolfears' | 'foxears' | 'beastears' | 'moth' | 'winghelm' | 'feather' | 'mole' | 'warpaint' | 'foxmarks' | 'earring' | 'wrinkles' | 'blush' | 'stubble'
  | 'helm' | 'kettle' | 'hood' | 'cap' | 'bandana' | 'eyepatch' | 'skullmask';
export type OutfitId = 'coat' | 'armor' | 'ninja' | 'robe' | 'dress' | 'miko' | 'fur' | 'labcoat' | 'suit' | 'plain' | 'saint';
export type WeaponId = 'katana' | 'shield' | 'kunai' | 'staff' | 'scythe' | 'cannon' | 'book' | 'spear' | 'fan' | 'claw' | 'charm' | 'bow' | 'pistol' | 'sword' | 'none';

export interface Look {
  build: 'f' | 'm' | 'big'; skull?: boolean;
  skin: string; hair: HairId; hairC: string; eyes: EyeId; eyeC: string; mouth: MouthId; extra: ExtraId[];
  outfit: OutfitId; main: string; sub: string; trim: string; weapon: WeaponId;
  /** 顔グラの背景色 */
  bg: string;
}

const FAIR = '#fbd9bf'; const PALE = '#f6dfd6'; const TAN = '#d99a6a'; const OLD = '#e8bd9a'; const BONE = '#e9e2cf';

export const LOOKS: Record<string, Look> = {
  noa: { build: 'm', skin: FAIR, hair: 'wild', hairC: '#c9d3e6', eyes: 'sharp', eyeC: '#d8343f', mouth: 'smirk', extra: [], outfit: 'coat', main: '#2f4666', sub: '#f3efe6', trim: '#e9b44c', weapon: 'katana', bg: '#5d86b4' },
  garm: { build: 'big', skin: OLD, hair: 'bald', hairC: '#e6e3df', eyes: 'stern', eyeC: '#4a6a8c', mouth: 'none', extra: ['wrinkles', 'beard', 'browscar'], outfit: 'armor', main: '#7c8ca4', sub: '#3f5676', trim: '#e9b44c', weapon: 'shield', bg: '#7d97ae' },
  tsubame: { build: 'f', skin: FAIR, hair: 'ponytail', hairC: '#3a3350', eyes: 'big', eyeC: '#2fae8f', mouth: 'smirk', extra: ['headband', 'blush'], outfit: 'ninja', main: '#2f2c46', sub: '#d63646', trim: '#e9b44c', weapon: 'kunai', bg: '#d0606c' },
  melchi: { build: 'm', skin: PALE, hair: 'sweep', hairC: '#8d6cc9', eyes: 'soft', eyeC: '#37bfae', mouth: 'smile', extra: ['glasses', 'witchhat'], outfit: 'robe', main: '#4a3878', sub: '#c9a6f2', trim: '#7fe0cc', weapon: 'staff', bg: '#8468b8' },

  gardrik: { build: 'big', skull: true, skin: BONE, hair: 'none', hairC: '#6c6294', eyes: 'glow', eyeC: '#ff4a5c', mouth: 'none', extra: ['crown'], outfit: 'robe', main: '#4b3c86', sub: '#e6dcf6', trim: '#f0c04c', weapon: 'scythe', bg: '#5b4b96' },
  brunna: { build: 'f', skin: FAIR, hair: 'long', hairC: '#f3d272', eyes: 'big', eyeC: '#3c72d8', mouth: 'flat', extra: ['winghelm'], outfit: 'armor', main: '#c3cde0', sub: '#6d5cb4', trim: '#e9b44c', weapon: 'shield', bg: '#8d7cc9' },
  oswald: { build: 'm', skin: FAIR, hair: 'spiky', hairC: '#ec8438', eyes: 'fierce', eyeC: '#4db45c', mouth: 'grin', extra: ['goggles'], outfit: 'labcoat', main: '#f1ece0', sub: '#6e5844', trim: '#c78a3c', weapon: 'cannon', bg: '#8f86a8' },

  ignacia: { build: 'f', skin: PALE, hair: 'veil', hairC: '#ff9d4a', eyes: 'soft', eyeC: '#e4483c', mouth: 'smile', extra: ['halo', 'blush'], outfit: 'saint', main: '#fbf7ef', sub: '#d23440', trim: '#f0c04c', weapon: 'staff', bg: '#e8745a' },
  balthazar: { build: 'm', skin: OLD, hair: 'slick', hairC: '#77717f', eyes: 'narrow', eyeC: '#d08a28', mouth: 'frown', extra: ['wrinkles', 'mitre'], outfit: 'robe', main: '#a02438', sub: '#f2e6cc', trim: '#f0c04c', weapon: 'book', bg: '#a8463e' },
  mireille: { build: 'f', skin: FAIR, hair: 'side', hairC: '#e8404a', eyes: 'big', eyeC: '#f09a28', mouth: 'open', extra: ['feather', 'blush'], outfit: 'armor', main: '#e6b25a', sub: '#c42c3a', trim: '#fff0c0', weapon: 'spear', bg: '#f08a54' },

  violetta: { build: 'f', skin: PALE, hair: 'updo', hairC: '#6a3a94', eyes: 'narrow', eyeC: '#c558f0', mouth: 'lips', extra: ['moth', 'mole', 'earring'], outfit: 'dress', main: '#7c2f86', sub: '#e9b44c', trim: '#f4c4ff', weapon: 'fan', bg: '#b06ac0' },
  crow: { build: 'm', skin: FAIR, hair: 'shaggy', hairC: '#34303f', eyes: 'sharp', eyeC: '#e8b02e', mouth: 'none', extra: ['mask'], outfit: 'ninja', main: '#33313f', sub: '#5c5870', trim: '#b88a34', weapon: 'kunai', bg: '#77718c' },
  bruno: { build: 'big', skin: '#efbd96', hair: 'slick', hairC: '#4c3428', eyes: 'fierce', eyeC: '#6a4630', mouth: 'grin', extra: ['mustache', 'fedora', 'cigar'], outfit: 'suit', main: '#7c2e34', sub: '#f1e4c8', trim: '#f0c04c', weapon: 'pistol', bg: '#d9a13b' },

  zanga: { build: 'big', skin: TAN, hair: 'mane', hairC: '#2f9aa0', eyes: 'fierce', eyeC: '#f6c22e', mouth: 'fang', extra: ['beastears', 'warpaint'], outfit: 'fur', main: '#8a5a34', sub: '#efe6d2', trim: '#f0c04c', weapon: 'claw', bg: '#4fb39a' },
  kohaku: { build: 'f', skin: PALE, hair: 'hime', hairC: '#f4efe6', eyes: 'big', eyeC: '#e8a022', mouth: 'smile', extra: ['foxears', 'foxmarks', 'blush'], outfit: 'miko', main: '#fdfaf3', sub: '#dc3340', trim: '#f0c04c', weapon: 'charm', bg: '#e88a7c' },
  shigure: { build: 'm', skin: FAIR, hair: 'short', hairC: '#5a86ae', eyes: 'soft', eyeC: '#2fae7c', mouth: 'flat', extra: ['wolfears'], outfit: 'fur', main: '#3c7a68', sub: '#e4ebe4', trim: '#b88a54', weapon: 'bow', bg: '#79b0a4' },
};

/** 一般兵。main は勢力色で上書きする */
type MobLook = Omit<Look, 'main' | 'bg'>;
const mob = (p: Partial<MobLook>): MobLook => ({ build: 'm', skin: FAIR, hair: 'short', hairC: '#5a4438', eyes: 'stern', eyeC: '#4a4048', mouth: 'flat', extra: [], outfit: 'plain', sub: '#cfc6b6', trim: '#b9a27a', weapon: 'sword', ...p });
export const MOBS: Record<string, MobLook> = {
  guard: mob({ build: 'big', extra: ['helm'], outfit: 'armor', weapon: 'shield', mouth: 'frown' }),
  sword: mob({ extra: ['headband'], weapon: 'sword', hair: 'spiky' }),
  lancer: mob({ extra: ['kettle'], outfit: 'plain', weapon: 'spear' }),
  archer: mob({ extra: ['hood'], weapon: 'bow', hair: 'short', eyes: 'soft' }),
  mage: mob({ extra: ['witchhat'], hair: 'sweep', hairC: '#7a6a90', outfit: 'robe', weapon: 'staff', eyes: 'narrow' }),
  rogue: mob({ extra: ['hood', 'mask'], outfit: 'ninja', weapon: 'kunai', eyes: 'sharp' }),
  priest: mob({ build: 'f', extra: ['cap'], hair: 'long', hairC: '#a8805c', outfit: 'robe', weapon: 'book', eyes: 'soft', mouth: 'smile' }),
  beast: mob({ build: 'big', skin: TAN, extra: ['beastears', 'stubble'], hair: 'mane', hairC: '#6a5040', outfit: 'fur', weapon: 'claw', eyes: 'fierce', mouth: 'fang' }),
  gunner: mob({ extra: ['bandana', 'stubble'], outfit: 'plain', weapon: 'cannon', mouth: 'grin' }),
};
/** 勢力ごとの兵の特徴 */
export const MOB_STYLE: Record<string, Partial<MobLook> & { ears?: ExtraId }> = {
  wolf: { hairC: '#7c8798' },
  coffin: { skull: true, skin: BONE, hair: 'none', eyes: 'glow', eyeC: '#b48cff', mouth: 'none' },
  crimson: { hairC: '#a8543a', trim: '#f0c04c', sub: '#f4ead6' },
  banquet: { hairC: '#4a3a34', sub: '#f1e4c8', trim: '#8c5cb0' },
  fang: { skin: TAN, hairC: '#4a6c74', ears: 'wolfears' },
};

const HEADWEAR: ExtraId[] = ['helm', 'kettle', 'hood', 'cap', 'witchhat', 'beastears', 'bandana'];
/** key: 武将ID / class:兵種 / mob:勢力:兵種。color は一般兵の服に使う勢力色 */
export function lookFor(key: string, color: string): Look {
  if (Object.hasOwn(LOOKS, key)) return LOOKS[key]!;
  const p = key.split(':'); const faction = p[0] === 'mob' ? p[1]! : 'wolf'; const cls = (p[0] === 'mob' ? p[2] : p[1]) ?? 'sword';
  const base = MOBS[cls] ?? MOBS.sword!; const { ears, ...style } = MOB_STYLE[faction] ?? {};
  let extra = base.extra;
  if (ears && !extra.some((e) => HEADWEAR.includes(e))) extra = [...extra, ears];
  if (style.skull) extra = extra.filter((e) => !['mask', 'stubble', 'beastears'].includes(e));
  return { ...base, ...style, extra, main: color, bg: color };
}

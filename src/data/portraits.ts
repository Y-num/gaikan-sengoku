/**
 * 96x96 PC-98／90年代後半アリスソフト『大悪司』（織音調）高密度アニメドット顔グラ描画エンジン。
 *
 * 本物の90年代PC-98/Win美少女・悪漢SLGドットCGの技法を再現:
 * 1. 正面棒立ちではなく「斜め3/4向き」のアニメ骨格（奥側の頬のくびれ→シャープな顎先→手前の広い頬と耳）
 * 2. マーカー風の太黒ベタ線を廃し、1pxのシャープな色トレス濃色主線（まつ毛と落ち影のみ強弱2px）
 * 3. 目尻が開いた90sアニメ瞳（ヒロインは縦長11〜12pxの多層宝石虹彩＋二重線＋斜線チーク、男は鋭い三白眼と眉間シワ）
 * 4. 毛束ごとの分割線・アホ毛・縦流れのツヤハイライト＋4x4ベイヤー市松ディザ陰影
 * 5. 肩越しの日本刀柄・苦無・鉄扇・葉巻・鉢巻など『大悪司』らしいハッタリの効いた小道具
 */
import { ditherRamp, mixHex, path, PixelBuf, type Pt } from '../render/pixelArt';

export const PORTRAIT_SIZE = 96;

const INK = '#120816';
const SKIN_LINE = '#582228';

export interface PortraitSpec {
  gender: 'm' | 'f';
  jaw: 'rogue' | 'heavy' | 'fat' | 'gaunt' | 'beast' | 'skull' | 'heroine' | 'mature_f' | 'cute_f';
  skin?: [string, string, string, string]; // [highlight, base, shadow, deep]
  hair: [string, string, string]; // [shine, base, shadow]
  hairBack: 'none' | 'short' | 'wild' | 'long' | 'ponytail_r' | 'ponytail_l' | 'wavy' | 'mane';
  bangs: 'spiky_outlaw' | 'veteran_band' | 'kunoichi_bangs' | 'one_eye' | 'swept_f' | 'hime' | 'slick_boss' | 'wild_mane' | 'masked_bangs' | 'valkyrie_bangs';
  eye: 'outlaw' | 'veteran' | 'cunning' | 'boss' | 'mad' | 'inquisitor' | 'beast' | 'skull' | 'cool' | 'kunoichi' | 'noble_f' | 'saint_f' | 'valkyrie_f' | 'seductive_f' | 'kitsune_f';
  iris: [string, string, string]; // [dark, mid, bright]
  brow: 'angry' | 'thick' | 'sly' | 'noble' | 'worried' | 'arched_f' | 'fierce';
  mouth: 'wicked_grin' | 'stern_beard' | 'thin_smirk' | 'cigar_grin' | 'mad_teeth' | 'scowl' | 'roar' | 'skull_teeth' | 'calm' | 'fang_smirk' | 'gentle_f' | 'cheerful_f' | 'rouge_smirk' | 'omega_f' | 'masked';
  outfit: 'wolf_lord' | 'heavy_plate' | 'kunoichi' | 'dark_robe' | 'necro_emp' | 'valkyrie' | 'mad_coat' | 'saint_habit' | 'inquisitor' | 'boss_suit' | 'assassin' | 'beast_bare' | 'miko' | 'hunter' | 'evening_dress';
  colors: { pri: string; priDark: string; priLight: string; sec: string; secDark: string; bg: string };
  headgear?: 'none' | 'circlet_wings' | 'goggles' | 'halo_veil' | 'mitre' | 'plume_band' | 'moth_pins' | 'tophat' | 'fox_ears_w' | 'fox_ears_b' | 'beast_ears' | 'skull_crown' | 'kabuto' | 'open_kabuto' | 'witch_hat' | 'hood';
  prop?: 'katana' | 'kunai' | 'fan' | 'spear' | 'sigil' | 'none';
  scar?: 'cheek' | 'eye_l' | 'chest' | 'none';
  mole?: boolean;
  blush?: boolean;
}

const SKIN_WARM: [string, string, string, string] = ['#fff2e4', '#f8cda8', '#dc8e68', '#9e4e38'];
const SKIN_FAIR: [string, string, string, string] = ['#fff8f0', '#ffe0ca', '#e69e82', '#ac5e4c'];
const SKIN_PALE: [string, string, string, string] = ['#faf6fa', '#ebd8de', '#be98a8', '#805a6e'];
const SKIN_TAN: [string, string, string, string] = ['#f8d6ae', '#d89864', '#a46038', '#68361c'];
const SKIN_BONE: [string, string, string, string] = ['#ffffff', '#eae2d6', '#b2a89c', '#68605c'];

export const PORTRAIT_SPECS: Record<string, PortraitSpec> = {
  // ───── 灰狼衆 ─────
  noa: {
    gender: 'm', jaw: 'rogue', skin: SKIN_WARM,
    hair: ['#ffffff', '#c4d2e4', '#647690'], hairBack: 'wild', bangs: 'spiky_outlaw',
    eye: 'outlaw', iris: ['#580814', '#dc2238', '#ff8070'], brow: 'angry',
    mouth: 'wicked_grin', outfit: 'wolf_lord', scar: 'cheek', prop: 'katana',
    colors: { pri: '#2c4464', priDark: '#152236', priLight: '#5478a4', sec: '#dc2c3e', secDark: '#7e1220', bg: '#243652' },
  },
  garm: {
    gender: 'm', jaw: 'heavy', skin: SKIN_TAN,
    hair: ['#ffffff', '#d8d8d0', '#86867e'], hairBack: 'short', bangs: 'veteran_band',
    eye: 'veteran', iris: ['#182e4c', '#4472a4', '#94c8f4'], brow: 'thick',
    mouth: 'stern_beard', outfit: 'heavy_plate', scar: 'eye_l',
    colors: { pri: '#526882', priDark: '#283648', priLight: '#94acc6', sec: '#b8323c', secDark: '#6e1820', bg: '#263446' },
  },
  tsubame: {
    gender: 'f', jaw: 'heroine', skin: SKIN_FAIR,
    hair: ['#8c82c0', '#282240', '#120e22'], hairBack: 'ponytail_r', bangs: 'kunoichi_bangs',
    eye: 'kunoichi', iris: ['#0c4844', '#22b8a4', '#94fff0'], brow: 'arched_f',
    mouth: 'fang_smirk', outfit: 'kunoichi', blush: true, prop: 'kunai',
    colors: { pri: '#2e2a4e', priDark: '#17142c', priLight: '#585088', sec: '#e83448', secDark: '#8a1424', bg: '#3c1c40' },
  },
  melchi: {
    gender: 'm', jaw: 'gaunt', skin: SKIN_PALE,
    hair: ['#e6ccff', '#8a64c0', '#482c78'], hairBack: 'long', bangs: 'one_eye',
    eye: 'cunning', iris: ['#340c64', '#9e3cf4', '#eca4ff'], brow: 'sly',
    mouth: 'thin_smirk', outfit: 'dark_robe', prop: 'sigil',
    colors: { pri: '#2c2046', priDark: '#150d28', priLight: '#543e7c', sec: '#42d8c4', secDark: '#1a786c', bg: '#2a1a48' },
  },

  // ───── 鉄棺帝国 ─────
  gardrik: {
    gender: 'm', jaw: 'skull', skin: SKIN_BONE,
    hair: ['#b8b0e0', '#58507a', '#2c2444'], hairBack: 'none', bangs: 'slick_boss',
    eye: 'skull', iris: ['#700814', '#f42838', '#ffee78'], brow: 'angry',
    mouth: 'skull_teeth', outfit: 'necro_emp', headgear: 'skull_crown',
    colors: { pri: '#443472', priDark: '#20163e', priLight: '#7862b0', sec: '#f6c648', secDark: '#9a6c16', bg: '#2c1e4e' },
  },
  brunna: {
    gender: 'f', jaw: 'heroine', skin: SKIN_FAIR,
    hair: ['#fffee6', '#f4d064', '#ae8028'], hairBack: 'long', bangs: 'valkyrie_bangs',
    eye: 'noble_f', iris: ['#122870', '#3068d8', '#94ccff'], brow: 'worried',
    mouth: 'gentle_f', outfit: 'valkyrie', headgear: 'circlet_wings', blush: true,
    colors: { pri: '#624ea0', priDark: '#342664', priLight: '#9884d6', sec: '#dce4f4', secDark: '#808aa8', bg: '#2e2458' },
  },
  oswald: {
    gender: 'm', jaw: 'gaunt', skin: SKIN_PALE,
    hair: ['#ffe49c', '#ee7e2e', '#964010'], hairBack: 'wild', bangs: 'spiky_outlaw',
    eye: 'mad', iris: ['#104824', '#38bc64', '#a4ffa4'], brow: 'sly',
    mouth: 'mad_teeth', outfit: 'mad_coat', headgear: 'goggles',
    colors: { pri: '#d6ccb8', priDark: '#8a7e6a', priLight: '#f6f0e4', sec: '#74583e', secDark: '#3e2c1e', bg: '#362a3a' },
  },

  // ───── 紅蓮教国 ─────
  ignacia: {
    gender: 'f', jaw: 'heroine', skin: SKIN_FAIR,
    hair: ['#fff4c4', '#ff9a3c', '#b64e14'], hairBack: 'wavy', bangs: 'valkyrie_bangs',
    eye: 'saint_f', iris: ['#680c1c', '#e02e44', '#ffa0a0'], brow: 'worried',
    mouth: 'gentle_f', outfit: 'saint_habit', headgear: 'halo_veil', blush: true,
    colors: { pri: '#cc2636', priDark: '#74101c', priLight: '#f45664', sec: '#fcfaf5', secDark: '#b8b0a8', bg: '#4e1622' },
  },
  balthazar: {
    gender: 'm', jaw: 'gaunt', skin: SKIN_WARM,
    hair: ['#c8c4d0', '#787284', '#403c4a'], hairBack: 'short', bangs: 'slick_boss',
    eye: 'inquisitor', iris: ['#583806', '#ce901e', '#ffe47c'], brow: 'angry',
    mouth: 'scowl', outfit: 'inquisitor', headgear: 'mitre',
    colors: { pri: '#90182c', priDark: '#4c0a16', priLight: '#c8344c', sec: '#f6c648', secDark: '#9c6e18', bg: '#44101e' },
  },
  mireille: {
    gender: 'f', jaw: 'heroine', skin: SKIN_FAIR,
    hair: ['#ffb0b8', '#e63046', '#8a1222'], hairBack: 'ponytail_r', bangs: 'spiky_outlaw',
    eye: 'valkyrie_f', iris: ['#743606', '#f08a1e', '#ffe87c'], brow: 'arched_f',
    mouth: 'cheerful_f', outfit: 'valkyrie', headgear: 'plume_band', blush: true, prop: 'spear',
    colors: { pri: '#ce2636', priDark: '#78101c', priLight: '#f65866', sec: '#f6ca50', secDark: '#a0701c', bg: '#4c1a20' },
  },

  // ───── 夜宴商会 ─────
  violetta: {
    gender: 'f', jaw: 'mature_f', skin: SKIN_FAIR,
    hair: ['#c488f0', '#522472', '#260c3c'], hairBack: 'wavy', bangs: 'swept_f',
    eye: 'seductive_f', iris: ['#3e0e6c', '#ac42ec', '#f4acff'], brow: 'arched_f',
    mouth: 'rouge_smirk', outfit: 'evening_dress', headgear: 'moth_pins', mole: true, blush: true, prop: 'fan',
    colors: { pri: '#74267c', priDark: '#3c0e44', priLight: '#ac48b6', sec: '#f6ca50', secDark: '#9c6e18', bg: '#3e1644' },
  },
  crow: {
    gender: 'm', jaw: 'rogue', skin: SKIN_PALE,
    hair: ['#726e90', '#262238', '#12101c'], hairBack: 'short', bangs: 'masked_bangs',
    eye: 'cool', iris: ['#6c4206', '#eca826', '#fff28c'], brow: 'angry',
    mouth: 'masked', outfit: 'assassin', prop: 'kunai',
    colors: { pri: '#28263a', priDark: '#131120', priLight: '#4a4666', sec: '#9e6e24', secDark: '#543810', bg: '#221e34' },
  },
  bruno: {
    gender: 'm', jaw: 'fat', skin: SKIN_WARM,
    hair: ['#926850', '#4e3022', '#28160e'], hairBack: 'short', bangs: 'slick_boss',
    eye: 'boss', iris: ['#2a160a', '#704426', '#cc9c6c'], brow: 'thick',
    mouth: 'cigar_grin', outfit: 'boss_suit', headgear: 'tophat',
    colors: { pri: '#682428', priDark: '#380e12', priLight: '#983c42', sec: '#ecb23c', secDark: '#8e6012', bg: '#3e2412' },
  },

  // ───── 蒼牙の民 ─────
  zanga: {
    gender: 'm', jaw: 'beast', skin: SKIN_TAN,
    hair: ['#84e0ec', '#2a8696', '#144c58'], hairBack: 'mane', bangs: 'wild_mane',
    eye: 'beast', iris: ['#784600', '#f4b61e', '#fff68c'], brow: 'fierce',
    mouth: 'roar', outfit: 'beast_bare', headgear: 'beast_ears', scar: 'chest',
    colors: { pri: '#1e5c50', priDark: '#0e362e', priLight: '#3a907e', sec: '#98643c', secDark: '#58361c', bg: '#163c36' },
  },
  kohaku: {
    gender: 'f', jaw: 'cute_f', skin: SKIN_FAIR,
    hair: ['#ffffff', '#f0ece4', '#b4aca2'], hairBack: 'long', bangs: 'hime',
    eye: 'kitsune_f', iris: ['#7a4204', '#ee9e18', '#ffec7c'], brow: 'sly',
    mouth: 'omega_f', outfit: 'miko', headgear: 'fox_ears_w', blush: true, prop: 'fan',
    colors: { pri: '#fcfaf5', priDark: '#c0b8ae', priLight: '#ffffff', sec: '#e63244', secDark: '#8e1622', bg: '#1c3e38' },
  },
  shigure: {
    gender: 'm', jaw: 'rogue', skin: SKIN_FAIR,
    hair: ['#acd0ec', '#4e789c', '#2a4864'], hairBack: 'short', bangs: 'kunoichi_bangs',
    eye: 'cool', iris: ['#0c4a36', '#24aa7e', '#8cf8cc'], brow: 'noble',
    mouth: 'calm', outfit: 'hunter', headgear: 'fox_ears_b',
    colors: { pri: '#2a6858', priDark: '#153e34', priLight: '#4a9884', sec: '#e6eee8', secDark: '#92a29c', bg: '#183836' },
  },

  // ───── 汎用9兵種 ─────
  'class:guard': {
    gender: 'm', jaw: 'heavy', skin: SKIN_WARM,
    hair: ['#b8c4d4', '#586474', '#2c3440'], hairBack: 'short', bangs: 'slick_boss',
    eye: 'veteran', iris: ['#243448', '#58789c', '#a8ccf0'], brow: 'thick',
    mouth: 'scowl', outfit: 'heavy_plate', headgear: 'kabuto',
    colors: { pri: '#526c8c', priDark: '#2c3c52', priLight: '#82a0c4', sec: '#f0c048', secDark: '#966c18', bg: '#243042' },
  },
  'class:sword': {
    gender: 'm', jaw: 'rogue', skin: SKIN_WARM,
    hair: ['#a8785c', '#5c3c2c', '#321e16'], hairBack: 'short', bangs: 'spiky_outlaw',
    eye: 'outlaw', iris: ['#382418', '#7c5036', '#c8946c'], brow: 'angry',
    mouth: 'wicked_grin', outfit: 'heavy_plate', headgear: 'open_kabuto', prop: 'katana',
    colors: { pri: '#526c8c', priDark: '#2c3c52', priLight: '#82a0c4', sec: '#d8d0c0', secDark: '#787062', bg: '#243042' },
  },
  'class:lancer': {
    gender: 'm', jaw: 'rogue', skin: SKIN_WARM,
    hair: ['#98684c', '#523424', '#2c1a12'], hairBack: 'ponytail_r', bangs: 'spiky_outlaw',
    eye: 'cool', iris: ['#24384c', '#4e789e', '#9cc8f0'], brow: 'angry',
    mouth: 'calm', outfit: 'heavy_plate', headgear: 'plume_band', prop: 'spear',
    colors: { pri: '#526c8c', priDark: '#2c3c52', priLight: '#82a0c4', sec: '#e03c4a', secDark: '#881824', bg: '#243042' },
  },
  'class:archer': {
    gender: 'f', jaw: 'heroine', skin: SKIN_FAIR,
    hair: ['#c89860', '#78522c', '#422a14'], hairBack: 'ponytail_r', bangs: 'valkyrie_bangs',
    eye: 'valkyrie_f', iris: ['#1c4c34', '#3ca06c', '#90e8b4'], brow: 'arched_f',
    mouth: 'gentle_f', outfit: 'hunter', headgear: 'hood', blush: true,
    colors: { pri: '#526c8c', priDark: '#2c3c52', priLight: '#82a0c4', sec: '#c8bea8', secDark: '#706654', bg: '#243042' },
  },
  'class:mage': {
    gender: 'f', jaw: 'heroine', skin: SKIN_PALE,
    hair: ['#d0b0f8', '#704ca0', '#3c2460'], hairBack: 'long', bangs: 'swept_f',
    eye: 'seductive_f', iris: ['#3c1468', '#9840e0', '#e49cff'], brow: 'sly',
    mouth: 'thin_smirk', outfit: 'dark_robe', headgear: 'witch_hat', prop: 'sigil',
    colors: { pri: '#526c8c', priDark: '#2c3c52', priLight: '#82a0c4', sec: '#d8b454', secDark: '#88681c', bg: '#243042' },
  },
  'class:rogue': {
    gender: 'f', jaw: 'heroine', skin: SKIN_FAIR,
    hair: ['#7c7898', '#2e2a42', '#161424'], hairBack: 'ponytail_r', bangs: 'masked_bangs',
    eye: 'kunoichi', iris: ['#184858', '#38a0bc', '#90e8ff'], brow: 'arched_f',
    mouth: 'masked', outfit: 'assassin', prop: 'kunai',
    colors: { pri: '#526c8c', priDark: '#2c3c52', priLight: '#82a0c4', sec: '#c83444', secDark: '#781622', bg: '#243042' },
  },
  'class:priest': {
    gender: 'f', jaw: 'heroine', skin: SKIN_FAIR,
    hair: ['#fff2cc', '#dcb674', '#8e6c36'], hairBack: 'long', bangs: 'valkyrie_bangs',
    eye: 'saint_f', iris: ['#1c4464', '#4490c4', '#9cd8ff'], brow: 'worried',
    mouth: 'gentle_f', outfit: 'saint_habit', headgear: 'halo_veil', blush: true,
    colors: { pri: '#fcfaf5', priDark: '#b8b0a6', priLight: '#ffffff', sec: '#f0c048', secDark: '#966c18', bg: '#243042' },
  },
  'class:beast': {
    gender: 'm', jaw: 'beast', skin: SKIN_TAN,
    hair: ['#c89868', '#7c502c', '#442814'], hairBack: 'mane', bangs: 'wild_mane',
    eye: 'beast', iris: ['#6e3804', '#e0941c', '#ffe478'], brow: 'fierce',
    mouth: 'roar', outfit: 'beast_bare', headgear: 'beast_ears',
    colors: { pri: '#526c8c', priDark: '#2c3c52', priLight: '#82a0c4', sec: '#96633e', secDark: '#5c3820', bg: '#243042' },
  },
  'class:gunner': {
    gender: 'm', jaw: 'rogue', skin: SKIN_WARM,
    hair: ['#b08058', '#684428', '#3a2212'], hairBack: 'short', bangs: 'spiky_outlaw',
    eye: 'cunning', iris: ['#382814', '#8c6432', '#ddb474'], brow: 'sly',
    mouth: 'wicked_grin', outfit: 'mad_coat', headgear: 'goggles',
    colors: { pri: '#526c8c', priDark: '#2c3c52', priLight: '#82a0c4', sec: '#d8b454', secDark: '#88681c', bg: '#243042' },
  },
};

export function renderPortraitBuf(
  key: string,
  factionOverride?: { color: string; dark: string; light: string },
  skullOverride = false,
  bg = true,
): PixelBuf {
  const baseSpec = PORTRAIT_SPECS[key] ?? PORTRAIT_SPECS['class:sword']!;
  const spec: PortraitSpec = {
    ...baseSpec,
    ...(skullOverride ? { jaw: 'skull', eye: 'skull', mouth: 'skull_teeth', skin: SKIN_BONE } : {}),
    ...(factionOverride
      ? { colors: { ...baseSpec.colors, pri: factionOverride.color, priDark: factionOverride.dark, priLight: factionOverride.light, bg: factionOverride.dark } }
      : {}),
  };

  const fg = new PixelBuf(PORTRAIT_SIZE, PORTRAIT_SIZE);
  drawBackProp(fg, spec);
  drawBackHair(fg, spec);
  drawBustAndOutfit(fg, spec);
  drawHeadAndFace(fg, spec);
  drawEyesAndBrows(fg, spec);
  drawNoseAndMouth(fg, spec);
  drawFrontHair(fg, spec);
  drawHeadgear(fg, spec);
  drawFrontProp(fg, spec);
  // 外周はシャープな1px濃色セル輪郭（マーカー風の太ぶちにならないよう false）
  fg.outline(INK, false);

  if (!bg) {
    // 会話シーン（左立ち絵）および合戦スキルカットイン（味方左）で中央を向くよう右向きに反転して返す
    return fg.flipX();
  }

  const buf = new PixelBuf(PORTRAIT_SIZE, PORTRAIT_SIZE);
  drawPC98Backdrop(buf, spec);

  // 左上からの逆光リムライト（PC-98 CGらしい色気と立体分離）
  const rim = mixHex(spec.colors.priLight, '#fff0c8', 0.5);
  for (let y = 1; y < PORTRAIT_SIZE - 1; y++) {
    for (let x = 1; x < PORTRAIT_SIZE - 1; x++) {
      if (!fg.has(x, y) && fg.has(x + 1, y)) buf.setDither(x, y, rim, 0.5);
    }
  }
  for (let i = 0; i < fg.data.length; i += 4) {
    if (fg.data[i + 3]! > 0) {
      buf.data[i] = fg.data[i]!;
      buf.data[i + 1] = fg.data[i + 1]!;
      buf.data[i + 2] = fg.data[i + 2]!;
      buf.data[i + 3] = 255;
    }
  }
  drawInnerFrame(buf, spec);
  return buf;
}

/* ───────────────── 1. PC-98 アリスソフト風ディザ背景 ───────────────── */
function drawPC98Backdrop(buf: PixelBuf, spec: PortraitSpec) {
  const top = '#0c0712';
  const mid = mixHex('#180e24', spec.colors.bg, 0.72);
  const bot = mixHex(spec.colors.bg, spec.colors.pri, 0.55);
  buf.fillRect(0, 0, 96, 96, ditherRamp([top, mid, bot], (x, y) => (y * 0.72 + x * 0.28) / 96, 0.48));

  // PC-98特有の横スリット光＆縦格子ディザ
  const glow = mixHex(bot, '#ffd884', 0.28);
  for (let y = 6; y < 74; y++) {
    if (y % 6 < 2) {
      for (let x = 6; x < 90; x++) {
        if (x + y > 34 && x - y < 56) buf.setDither(x, y, glow, 0.32);
      }
    }
  }
}

function drawInnerFrame(buf: PixelBuf, spec: PortraitSpec) {
  const gold = '#cc9c3c';
  const dark = '#09050e';
  for (let i = 0; i < 96; i++) {
    buf.set(i, 0, dark); buf.set(i, 95, dark);
    buf.set(0, i, dark); buf.set(95, i, dark);
  }
  const corner = (cx: number, cy: number, dx: number, dy: number) => {
    for (let i = 1; i <= 6; i++) { buf.set(cx + dx * i, cy + dy, gold); buf.set(cx + dx, cy + dy * i, gold); }
    buf.set(cx + dx * 2, cy + dy * 2, spec.colors.sec);
  };
  corner(0, 0, 1, 1); corner(95, 0, -1, 1); corner(0, 95, 1, -1); corner(95, 95, -1, -1);
}

/* ───────────────── 2. 背後の武器・小道具（刀の柄・槍穂先・魔導陣） ───────────────── */
function drawBackProp(buf: PixelBuf, spec: PortraitSpec) {
  if (spec.prop === 'katana') {
    // 右肩越しに突き出す日本刀の柄巻（菱巻き）と金鍔！
    const hilt = [[74, 68], [89, 34], [94, 37], [79, 71]] as Pt[];
    buf.fillPoly(hilt, '#221824');
    buf.stroke(hilt, INK, 1, true);
    for (let i = 0; i < 6; i++) {
      const hx = 77 + i * 2.1; const hy = 63 - i * 4.8;
      buf.fillRect(hx, hy, 3, 2, spec.colors.sec);
    }
    // 金鍔
    const tsuba = [[70, 65], [82, 71], [80, 74], [68, 68]] as Pt[];
    buf.fillPoly(tsuba, '#f6c648');
    buf.stroke(tsuba, INK, 1, true);
  } else if (spec.prop === 'spear') {
    // 背後に煌めく朱槍の穂先と紅房
    const shaft = [[80, 95], [90, 26], [93, 27], [83, 95]] as Pt[];
    buf.fillPoly(shaft, '#744428'); buf.stroke(shaft, INK, 1);
    const blade = [[88, 28], [93, 5], [95, 29]] as Pt[];
    buf.fillPoly(blade, ditherRamp(['#ffffff', '#ccd8ea', '#6e7e98'], (_, y) => y / 30, 0.3));
    buf.stroke(blade, INK, 1, true);
    buf.fillPoly([[87, 28], [94, 30], [89, 41], [83, 36]], '#f43848');
  } else if (spec.prop === 'sigil') {
    // 背後に浮かぶ怪しい魔導円
    for (let a = 0; a < 48; a++) {
      const rad = (a / 48) * Math.PI * 2;
      buf.setDither(48 + Math.cos(rad) * 38, 42 + Math.sin(rad) * 36, '#64f4dc', 0.75);
      buf.setDither(48 + Math.cos(rad) * 34, 42 + Math.sin(rad) * 32, '#a858f8', 0.65);
    }
  }
}

function drawFrontProp(buf: PixelBuf, spec: PortraitSpec) {
  if (spec.prop === 'kunai') {
    // 顔横に構えた鋭く光る苦無（クナイ）
    const blade = [[78, 55], [90, 34], [87, 58], [81, 61]] as Pt[];
    buf.fillPoly(blade, ditherRamp(['#ffffff', '#c8d6ea', '#60708a'], (x) => (x - 78) / 13, 0.3));
    buf.line(81, 56, 89, 37, '#ffffff', 1);
    buf.stroke(blade, INK, 1, true);
    buf.line(81, 60, 77, 69, '#8c2030', 2);
    buf.stroke(Array.from({ length: 12 }, (_, i) => [76 + Math.cos((i / 12) * 6.28) * 3, 72 + Math.sin((i / 12) * 6.28) * 3] as Pt), '#f6c648', 1, true);
  } else if (spec.prop === 'fan') {
    // 口元〜胸元に優雅に添えた極彩色の扇子（ヴィオレッタ・コハク）
    const fanCol = spec.outfit === 'miko' ? '#e83448' : '#581868';
    const fan = path().move(68, 92).line(54, 73).quad(72, 62, 92, 71).line(74, 92).pts;
    buf.fillPoly(fan, ditherRamp([mixHex(spec.colors.sec, '#ffffff', 0.25), spec.colors.pri, fanCol], (_, y) => (y - 64) / 28, 0.35));
    buf.stroke(path().move(55, 73).quad(72, 63, 91, 71).pts, '#f6ca50', 1.4);
    for (const tx of [60, 68, 77, 85]) buf.line(71, 91, tx, 69, '#c89838', 1);
    buf.stroke(fan, INK, 1, true);
  }
}

/* ───────────────── 3. 後ろ髪（毛束の分割線入り） ───────────────── */
function drawBackHair(buf: PixelBuf, spec: PortraitSpec) {
  const [shine, base, shadow] = spec.hair;
  const darkLine = mixHex(shadow, INK, 0.65);
  const sh = ditherRamp([base, shadow, mixHex(shadow, INK, 0.38)], (_, y) => (y - 14) / 78, 0.36);

  switch (spec.hairBack) {
    case 'none': {
      if (spec.jaw === 'skull') {
        // 棺帝の背後に広がる漆黒の帝王マント襟
        const hood = path().move(14, 70).quad(12, 34, 24, 18).line(70, 18).quad(83, 34, 81, 70).pts;
        buf.fillPoly(hood, ditherRamp([spec.colors.pri, spec.colors.priDark, INK], (_, y) => (y - 18) / 52, 0.35));
        buf.stroke(hood, INK, 1, true);
      }
      break;
    }
    case 'short':
      break;
    case 'wild': {
      const p = path()
        .move(22, 24).line(10, 17).line(18, 31).line(7, 39).line(18, 48).line(10, 60).line(25, 59)
        .line(70, 61).line(86, 64).line(77, 50).line(89, 39).line(76, 30).line(85, 16).line(71, 23).pts;
      buf.fillPoly(p, sh);
      buf.stroke(p, darkLine, 1, true);
      break;
    }
    case 'long': {
      const p = path().move(22, 22).cubic(14, 40, 13, 68, 10, 95).line(86, 95).cubic(84, 68, 82, 40, 73, 22).pts;
      buf.fillPoly(p, sh);
      for (const sx of [18, 23, 72, 78]) buf.stroke(path().move(sx, 44).quad(sx + (sx < 48 ? -2 : 2), 70, sx + (sx < 48 ? -3 : 3), 95).pts, darkLine, 1);
      buf.stroke(p, darkLine, 1, true);
      break;
    }
    case 'wavy': {
      const p = path().move(20, 22).cubic(9, 38, 18, 56, 8, 74).quad(6, 86, 13, 95)
        .line(84, 95).quad(91, 84, 86, 70).cubic(77, 54, 89, 38, 74, 22).pts;
      buf.fillPoly(p, ditherRamp([mixHex(shine, base, 0.5), base, shadow], (_, y) => (y - 16) / 78, 0.36));
      for (const sx of [16, 79]) buf.stroke(path().move(sx, 40).cubic(sx - 4, 56, sx + 4, 74, sx - 2, 94).pts, darkLine, 1);
      buf.stroke(p, darkLine, 1, true);
      break;
    }
    case 'ponytail_r': {
      const p = path().move(64, 20).cubic(80, 7, 94, 20, 91, 44).cubic(89, 58, 93, 72, 94, 86)
        .cubic(84, 80, 81, 64, 77, 50).line(73, 64).cubic(69, 50, 69, 36, 62, 28).pts;
      buf.fillPoly(p, ditherRamp([shine, base, shadow], (x, y) => ((y - 12) * 0.7 + (92 - x) * 0.3) / 74, 0.36));
      buf.stroke(path().move(74, 18).cubic(86, 28, 84, 52, 89, 76).pts, darkLine, 1);
      buf.stroke(p, darkLine, 1, true);
      buf.fillOval(67, 23, 3.5, 4.5, spec.colors.sec, -0.3);
      break;
    }
    case 'ponytail_l': {
      const p = path().move(30, 20).cubic(14, 8, 4, 22, 6, 46).cubic(8, 60, 4, 72, 3, 84)
        .cubic(12, 78, 16, 64, 20, 50).line(24, 62).cubic(26, 48, 26, 36, 31, 28).pts;
      buf.fillPoly(p, ditherRamp([shine, base, shadow], (x, y) => ((y - 14) + x * 0.3) / 72, 0.36));
      buf.stroke(p, darkLine, 1, true);
      break;
    }
    case 'mane': {
      const spikes: Pt[] = [
        [46, 2], [56, 10], [68, 4], [72, 15], [86, 11], [80, 25], [93, 29], [83, 42], [94, 53], [82, 62], [89, 75],
        [70, 73], [24, 73], [7, 75], [13, 61], [3, 52], [13, 41], [4, 28], [16, 24], [9, 11], [23, 15], [27, 4], [37, 10],
      ];
      buf.fillPoly(spikes, ditherRamp([shine, base, shadow], (_, y) => y / 76, 0.34));
      buf.stroke(spikes, darkLine, 1, true);
      break;
    }
  }
}

/* ───────────────── 4. 首・鎖骨・胸元・衣装（3/4斜め構図） ───────────────── */
function drawBustAndOutfit(buf: PixelBuf, spec: PortraitSpec) {
  const [skL, sk, skS, skD] = spec.skin ?? SKIN_WARM;
  const { pri, priDark, priLight, sec, secDark } = spec.colors;
  const isF = spec.gender === 'f';

  // 3/4構図の首（顎先 x=42 に対して首中心はやや右 x=48）＋顎下のくっきりしたアニメ落ち影
  const nw = isF ? 6.5 : spec.jaw === 'fat' || spec.jaw === 'beast' ? 13.5 : 9.5;
  const neckPts = path().move(48 - nw, 57).line(47 - nw - 1, 77).line(49 + nw + 2, 77).line(48 + nw, 57).pts;
  buf.fillPoly(neckPts, ditherRamp([sk, skS, skD], (x) => (x - 36) / 26, 0.36));
  // 顎下のシャープなセル落ち影（90sアニメ特有の首元の立体感！）
  buf.fillPoly([[48 - nw, 58], [48 + nw, 58], [50, 69], [42, 71], [48 - nw, 66]], skD);
  // 首筋の胸鎖乳突筋ライン
  buf.line(48 + nw - 3, 63, 47, 74, SKIN_LINE, 1);

  const clothRamp = ditherRamp([priLight, pri, priDark], (x, y) => ((x - 14) * 0.35 + (y - 68) * 0.65) / 56, 0.35);
  const secRamp = ditherRamp([mixHex(sec, '#ffffff', 0.35), sec, secDark], (x, y) => ((x - 18) * 0.3 + (y - 68) * 0.7) / 46, 0.34);
  const steelRamp = ditherRamp(['#ffffff', '#d2dcec', '#76849c', '#364054'], (x, y) => ((x - 12) * 0.4 + (y - 68) * 0.6) / 52, 0.32);
  const goldRamp = ditherRamp(['#fff8c0', '#f6c648', '#9e6816'], (_, y) => (y - 68) / 28, 0.32);
  const linePri = mixHex(priDark, INK, 0.7);

  switch (spec.outfit) {
    case 'wolf_lord': {
      const body = path().move(6, 95).line(11, 75).quad(28, 69, 46, 73).quad(66, 68, 86, 75).line(91, 95).pts;
      buf.fillPoly(body, clothRamp);
      const inner = path().move(33, 71).line(46, 89).line(61, 70).line(55, 69).line(46, 81).line(39, 69).pts;
      buf.fillPoly(inner, secRamp); buf.stroke(inner, INK, 1, true);
      const furRamp = ditherRamp(['#ffffff', '#e6e2ec', '#9892a8'], (_, y) => (y - 64) / 32, 0.4);
      const furL = [[5, 95], [4, 82], [12, 78], [9, 71], [20, 72], [22, 65], [35, 70], [40, 87], [26, 95]] as Pt[];
      const furR = [[91, 95], [92, 81], [83, 78], [86, 70], [75, 71], [73, 64], [59, 70], [53, 87], [68, 95]] as Pt[];
      buf.fillPoly(furL, furRamp); buf.stroke(furL, '#363044', 1, true);
      buf.fillPoly(furR, furRamp); buf.stroke(furR, '#363044', 1, true);
      buf.fillOval(46, 86, 4.5, 3.5, goldRamp);
      break;
    }

    case 'kunoichi': {
      const skinTorso = path().move(12, 95).quad(15, 75, 36, 71).line(60, 71).quad(81, 75, 85, 95).pts;
      buf.fillPoly(skinTorso, ditherRamp([skL, sk, skS], (x, y) => ((x - 22) * 0.3 + (y - 70) * 0.7) / 40, 0.38));
      buf.line(37, 75, 44, 77, SKIN_LINE, 1);
      buf.line(58, 75, 50, 77, SKIN_LINE, 1);
      // 胸元の立体ハイライトと谷間ライン
      buf.fillOval(39, 87, 6, 5, ditherRamp([skL, sk], (_, y) => (y - 82) / 10, 0.5));
      buf.fillPoly([[44, 82], [47, 95], [50, 82], [47, 85]], skD);
      buf.stroke(path().move(43, 81).quad(47, 88, 47, 95).pts, SKIN_LINE, 1);
      const wrapL = [[17, 95], [23, 74], [36, 72], [45, 87], [45, 95]] as Pt[];
      const wrapR = [[79, 95], [72, 74], [58, 72], [49, 87], [49, 95]] as Pt[];
      buf.fillPoly(wrapL, clothRamp); buf.stroke(wrapL, linePri, 1, true);
      buf.fillPoly(wrapR, clothRamp); buf.stroke(wrapR, linePri, 1, true);
      for (let y = 76; y < 94; y += 2) for (let x = 13; x < 23; x += 2) if (buf.has(x, y)) buf.set(x, y, '#3e3858');
      const scarf = path().move(28, 67).quad(47, 75, 67, 66).line(88, 72).line(93, 83).quad(76, 80, 64, 74).quad(47, 80, 30, 73).pts;
      buf.fillPoly(scarf, secRamp); buf.stroke(scarf, mixHex(secDark, INK, 0.6), 1, true);
      break;
    }

    case 'evening_dress': {
      const skinChest = path().move(10, 95).quad(14, 73, 35, 70).line(61, 70).quad(82, 73, 86, 95).pts;
      buf.fillPoly(skinChest, ditherRamp([skL, sk, skS], (x, y) => ((x - 20) * 0.35 + (y - 70) * 0.65) / 38, 0.4));
      buf.fillOval(38, 86, 8, 6, ditherRamp([skL, sk], (_, y) => (y - 80) / 12, 0.5));
      buf.fillOval(56, 86, 8, 6, ditherRamp([skL, sk], (_, y) => (y - 80) / 12, 0.5));
      buf.line(37, 75, 44, 77, SKIN_LINE, 1);
      buf.line(58, 75, 50, 77, SKIN_LINE, 1);
      buf.stroke(path().move(44, 81).quad(47, 87, 47, 95).pts, SKIN_LINE, 1);
      const dress = path().move(12, 95).line(16, 84).quad(33, 77, 47, 87).quad(61, 77, 80, 84).line(84, 95).pts;
      buf.fillPoly(dress, clothRamp); buf.stroke(dress, linePri, 1, true);
      buf.stroke(path().move(17, 84).quad(33, 78, 47, 87).quad(61, 78, 79, 84).pts, sec, 1);
      buf.fillRect(40, 67, 16, 2, goldRamp);
      buf.fillOval(47, 69, 2.5, 2.5, '#ff3860');
      break;
    }

    case 'valkyrie': {
      const cape = [[6, 95], [12, 72], [84, 72], [90, 95]] as Pt[];
      buf.fillPoly(cape, clothRamp);
      buf.fillPoly([[35, 71], [47, 80], [60, 71]], ditherRamp([skL, sk, skS], (_, y) => (y - 70) / 12, 0.35));
      const armor = path().move(20, 95).line(22, 75).quad(35, 73, 47, 81).quad(59, 73, 74, 75).line(76, 95).pts;
      buf.fillPoly(armor, steelRamp); buf.stroke(armor, '#283044', 1, true);
      buf.stroke(path().move(23, 76).quad(35, 74, 47, 81).quad(59, 74, 73, 76).pts, '#f6ca50', 1);
      buf.fillOval(35, 86, 6, 4, '#ffffff');
      buf.fillOval(47, 83, 3.5, 4.5, pri);
      const pL = path().move(7, 88).quad(10, 70, 27, 71).line(24, 86).pts;
      const pR = path().move(89, 88).quad(86, 70, 69, 71).line(72, 86).pts;
      buf.fillPoly(pL, steelRamp); buf.stroke(pL, '#283044', 1, true);
      buf.fillPoly(pR, steelRamp); buf.stroke(pR, '#283044', 1, true);
      break;
    }

    case 'miko': {
      const body = [[8, 95], [15, 73], [38, 69], [58, 69], [81, 73], [88, 95]] as Pt[];
      buf.fillPoly(body, ditherRamp(['#ffffff', '#f2eee6', '#c0b8b0'], (x, y) => ((x - 16) * 0.3 + (y - 70) * 0.7) / 42, 0.36));
      const collar = [[35, 69], [47, 88], [60, 69], [55, 69], [47, 81], [40, 69]] as Pt[];
      buf.fillPoly(collar, secRamp); buf.stroke(collar, mixHex(secDark, INK, 0.5), 1, true);
      buf.fillPoly([[24, 95], [28, 85], [68, 85], [72, 95]], secRamp);
      buf.line(28, 85, 68, 85, INK, 1);
      buf.fillOval(47, 86, 4.5, 4.5, goldRamp);
      buf.line(44, 87, 50, 87, INK, 1);
      break;
    }

    case 'saint_habit': {
      const body = [[8, 95], [14, 73], [38, 69], [58, 69], [82, 73], [88, 95]] as Pt[];
      buf.fillPoly(body, clothRamp);
      const bib = [[24, 95], [28, 72], [68, 72], [72, 95]] as Pt[];
      buf.fillPoly(bib, ditherRamp(['#ffffff', '#eee8e0', '#b8b0a8'], (_, y) => (y - 72) / 24, 0.36));
      buf.stroke(bib, '#484048', 1, true);
      buf.fillRect(45, 76, 5, 17, goldRamp);
      buf.fillRect(39, 81, 17, 5, goldRamp);
      break;
    }

    case 'boss_suit': {
      const coat = [[4, 95], [8, 72], [34, 67], [62, 67], [88, 72], [92, 95]] as Pt[];
      buf.fillPoly(coat, clothRamp);
      // ピンストライプ柄（大悪司ヤクザ・成金感！）
      for (let x = 10; x < 90; x += 6) buf.line(x, 73, x + (x < 48 ? -2 : 2), 95, priLight, 1);
      buf.fillPoly([[35, 69], [47, 95], [60, 69]], '#f8f4ec');
      buf.fillPoly([[44, 72], [50, 72], [52, 95], [42, 95]], ditherRamp(['#ff5464', '#c81e2e', '#740c18'], (_, y) => (y - 72) / 24, 0.3));
      const furL = [[13, 95], [15, 71], [34, 67], [41, 95]] as Pt[];
      const furR = [[83, 95], [81, 71], [62, 67], [53, 95]] as Pt[];
      buf.fillPoly(furL, secRamp); buf.stroke(furL, INK, 1, true);
      buf.fillPoly(furR, secRamp); buf.stroke(furR, INK, 1, true);
      buf.fillOval(47, 82, 3, 3, '#fff090');
      buf.stroke(path().move(34, 83).quad(47, 91, 61, 83).pts, '#ffe070', 1);
      break;
    }

    case 'beast_bare': {
      const chest = path().move(4, 95).quad(6, 71, 32, 67).line(64, 67).quad(90, 71, 92, 95).pts;
      buf.fillPoly(chest, ditherRamp([skL, sk, skS, skD], (x, y) => ((x - 18) * 0.35 + (y - 68) * 0.65) / 48, 0.38));
      buf.stroke(path().move(19, 83).quad(33, 91, 46, 87).pts, SKIN_LINE, 1.3);
      buf.stroke(path().move(76, 83).quad(61, 91, 48, 87).pts, SKIN_LINE, 1.3);
      buf.line(47, 76, 47, 94, SKIN_LINE, 1);
      if (spec.scar === 'chest') {
        for (const d of [-3, 1, 5]) {
          buf.line(29 + d, 76, 43 + d, 91, '#8c1e2c', 1.3);
          buf.line(30 + d, 76, 44 + d, 91, skL, 1);
        }
      }
      buf.stroke(path().move(30, 69).quad(47, 79, 65, 69).pts, INK, 1.3);
      for (const fx of [35, 41, 47, 53, 59]) {
        const fang = [[fx - 2, 73], [fx + 2, 73], [fx, 81]] as Pt[];
        buf.fillPoly(fang, '#fcf8ee'); buf.stroke(fang, INK, 1, true);
      }
      break;
    }

    case 'heavy_plate':
    case 'necro_emp': {
      const plate = [[4, 95], [8, 71], [35, 67], [61, 67], [88, 71], [92, 95]] as Pt[];
      buf.fillPoly(plate, steelRamp);
      const tabard = [[27, 95], [32, 70], [63, 70], [68, 95]] as Pt[];
      buf.fillPoly(tabard, clothRamp); buf.stroke(tabard, linePri, 1, true);
      const pL = [[4, 92], [5, 70], [27, 68], [25, 88]] as Pt[];
      const pR = [[92, 92], [91, 70], [68, 68], [70, 88]] as Pt[];
      buf.fillPoly(pL, steelRamp); buf.stroke(pL, '#283044', 1, true);
      buf.fillPoly(pR, steelRamp); buf.stroke(pR, '#283044', 1, true);
      buf.line(32, 71, 63, 71, '#f6ca50', 1.4);
      if (spec.outfit === 'necro_emp') {
        // 棺帝の禍々しい棘付き肩甲と黄金襟
        const spL = [[2, 86], [0, 65], [14, 70], [18, 61], [29, 70], [25, 88]] as Pt[];
        const spR = [[94, 86], [95, 65], [82, 70], [78, 61], [67, 70], [71, 88]] as Pt[];
        const darkSteel = ditherRamp(['#d8d2f2', '#64588e', '#221a3c'], (_, y) => (y - 61) / 27, 0.34);
        buf.fillPoly(spL, darkSteel); buf.stroke(spL, INK, 1, true);
        buf.fillPoly(spR, darkSteel); buf.stroke(spR, INK, 1, true);
        buf.stroke([[27, 68], [47, 76], [68, 68]], '#f6ca50', 1.6);
        buf.fillOval(47, 83, 5.5, 5.5, '#dc2438');
        buf.set(45, 81, '#ffffff');
        buf.stroke([[41, 83], [47, 77], [53, 83], [47, 89]], '#f6ca50', 1, true);
      }
      break;
    }

    default: {
      const cloak = [[6, 95], [12, 73], [27, 63], [38, 68], [58, 68], [69, 63], [84, 73], [90, 95]] as Pt[];
      buf.fillPoly(cloak, clothRamp);
      const lapelL = [[24, 95], [27, 64], [38, 69], [43, 95]] as Pt[];
      const lapelR = [[72, 95], [69, 64], [58, 69], [51, 95]] as Pt[];
      buf.fillPoly(lapelL, secRamp); buf.stroke(lapelL, INK, 1, true);
      buf.fillPoly(lapelR, secRamp); buf.stroke(lapelR, INK, 1, true);
      if (spec.outfit === 'dark_robe') {
        buf.fillOval(47, 80, 4.5, 5.5, ditherRamp(['#ffffff', '#58f0d8', '#146860'], (_, y) => (y - 74) / 12, 0.3));
        buf.stroke([[42, 80], [47, 74], [52, 80], [47, 86]], '#f6ca50', 1, true);
      } else if (spec.outfit === 'mad_coat') {
        buf.fillOval(47, 81, 5.5, 5.5, goldRamp);
        buf.fillOval(47, 81, 2, 2, INK);
      }
      break;
    }
  }
}

/* ───────────────── 5. 斜め3/4向きのアニメ顔輪郭（奥頬のくびれ＋シャープな顎） ───────────────── */
function getJawPath(jaw: PortraitSpec['jaw']): Pt[] {
  switch (jaw) {
    case 'heroine':
    case 'cute_f': {
      // 90sアニメ美少女の斜め3/4輪郭：左（奥）の目の横でくびれ、ぷにっと頬が出て顎先(x=42)へシャープに落ちる！
      const cy = jaw === 'cute_f' ? 64 : 66;
      return path()
        .move(28, 22)
        .line(26, 36)
        .quad(28, 42, 25, 48)   // 目横の凹み→頬のふくらみ
        .quad(26, 56, 42, cy)   // 顎先（中心より左＝3/4向き！）
        .quad(56, 62, 65, 53)   // 手前の顎ライン
        .cubic(68, 45, 68, 33, 66, 22)
        .quad(47, 15, 28, 22).pts;
    }
    case 'mature_f':
      return path()
        .move(28, 21)
        .line(26, 36)
        .quad(28, 42, 25, 49)
        .quad(27, 58, 42, 67)
        .quad(57, 63, 65, 53)
        .cubic(68, 44, 68, 32, 66, 21)
        .quad(47, 15, 28, 21).pts;
    case 'heavy':
    case 'beast':
      return path()
        .move(25, 21)
        .line(24, 38)
        .line(22, 48)
        .line(27, 61)
        .line(38, 68)
        .line(52, 68)
        .line(66, 59)
        .line(70, 46)
        .line(68, 21)
        .quad(47, 15, 25, 21).pts;
    case 'fat':
      return path()
        .move(25, 22)
        .cubic(22, 36, 18, 52, 25, 63)
        .quad(35, 71, 46, 71)
        .quad(60, 70, 70, 61)
        .cubic(75, 52, 72, 36, 68, 22)
        .quad(47, 15, 25, 22).pts;
    case 'gaunt':
      return path()
        .move(27, 21)
        .line(26, 40)
        .line(24, 47)
        .line(31, 59)
        .line(43, 68)
        .line(58, 59)
        .line(66, 47)
        .line(66, 21)
        .quad(47, 15, 27, 21).pts;
    case 'skull':
      // 彫りの深いリアルな骸骨頭蓋（こめかみの窪み・頬骨の張り出し・顎骨）
      return path()
        .move(25, 20)
        .cubic(20, 28, 22, 38, 26, 42)
        .line(23, 48)
        .line(31, 53)
        .line(33, 65)
        .line(57, 65)
        .line(60, 53)
        .line(68, 48)
        .line(66, 41)
        .cubic(71, 36, 71, 27, 67, 20)
        .quad(46, 12, 25, 20).pts;
    case 'rogue':
    default:
      // 精悍な3/4青年・悪漢輪郭
      return path()
        .move(26, 22)
        .line(25, 37)
        .line(23, 47)
        .line(28, 58)
        .line(42, 67)
        .line(61, 58)
        .line(67, 47)
        .line(66, 22)
        .quad(46, 15, 26, 22).pts;
  }
}

function drawHeadAndFace(buf: PixelBuf, spec: PortraitSpec) {
  const [skL, sk, skS, skD] = spec.skin ?? SKIN_WARM;
  const jawPts = getJawPath(spec.jaw);

  // 手前側（画面右）の耳をシャープな1px色トレスで描く
  if (spec.jaw !== 'skull') {
    const ear = path().move(65, 40).quad(73, 38, 72, 48).quad(70, 55, 64, 54).pts;
    buf.fillPoly(ear, ditherRamp([sk, skS], (_, y) => (y - 39) / 15, 0.4));
    buf.stroke(ear, SKIN_LINE, 1, true);
    buf.line(68, 43, 67, 50, skD, 1);
  }

  // 3/4斜め顔のセル＆市松ディザ陰影（矩形の境界が出ないよう滑らかな楕円距離光源で計算）
  const faceShader = ditherRamp([skL, sk, sk, skS], (x, y) => {
    const rightPlane = Math.max(0, (x - 55) / 14);
    const underBrow = Math.max(0, (28 - y) / 9);
    const hd = ((x - 36) * (x - 36)) / 120 + ((y - 44) * (y - 44)) / 110;
    const highlight = hd < 1 ? -(1 - hd) * 0.34 : 0;
    return Math.max(0, Math.min(1, 0.36 + rightPlane * 0.58 + underBrow * 0.42 + highlight));
  }, 0.42);

  buf.fillPoly(jawPts, faceShader);

  // 90年代アニメ美少女特有の繊細な斜線チーク＋淡いディザ紅潮
  if (spec.blush) {
    buf.withClip(jawPts, () => {
      for (const [bx, by, rx] of [[29, 50, 4], [55, 51, 5]] as const) {
        for (let dy = -2; dy <= 2; dy++) for (let dx = -rx; dx <= rx; dx++) {
          const d = (dx * dx) / (rx * rx) + (dy * dy) / 6;
          if (d < 1) buf.setDither(bx + dx, by + dy, '#f28294', (1 - d) * 0.55);
        }
      }
      // 90sアニメ斜線ハイライト「//」
      buf.line(53, 52, 55, 49, '#e4647a', 1);
      buf.line(56, 52, 58, 49, '#e4647a', 1);
    });
  }

  if (spec.jaw === 'fat') {
    buf.stroke(path().move(32, 65).quad(45, 69, 59, 64).pts, SKIN_LINE, 1);
    buf.line(31, 53, 28, 59, skD, 1); // ほうれい線
    buf.line(57, 53, 61, 59, skD, 1);
  } else if (spec.jaw === 'gaunt') {
    buf.line(29, 49, 33, 57, skD, 1);
    buf.line(60, 49, 56, 57, skD, 1);
  } else if (spec.jaw === 'skull') {
    // 頭蓋骨のこめかみ暗部・ひび割れ・頬骨ディザ影
    buf.fillPoly([[24, 24], [30, 32], [27, 42], [23, 39]], skD);
    buf.fillPoly([[67, 24], [60, 32], [63, 42], [68, 39]], skD);
    buf.line(26, 48, 35, 53, INK, 1);
    buf.line(65, 48, 56, 53, INK, 1);
    // 頭蓋の亀裂
    buf.stroke([[37, 22], [35, 28], [38, 33]], INK, 1);
    buf.stroke([[56, 23], [58, 29], [55, 33]], INK, 1);
  }

  if (spec.scar === 'cheek') {
    buf.line(53, 49, 61, 57, '#8e202e', 1);
    buf.line(55, 48, 59, 58, '#8e202e', 1);
  } else if (spec.scar === 'eye_l') {
    buf.line(30, 30, 34, 54, '#8e202e', 1.4);
    buf.line(31, 30, 35, 54, skL, 1);
    // 歴戦の額シワ
    buf.line(35, 27, 55, 27, SKIN_LINE, 1);
    buf.line(38, 30, 52, 30, skD, 1);
  }
  if (spec.mole) buf.set(57, 52, INK);

  // 顔の輪郭線：1pxのシャープな濃茶黒ラインでアニメセル画の繊細さを出す
  buf.stroke(jawPts, SKIN_LINE, 1, true);
}

/* ───────────────── 6. 織音調の目と眉（3/4パース・目尻開放アニメ瞳・三白眼） ───────────────── */
function drawEyesAndBrows(buf: PixelBuf, spec: PortraitSpec) {
  const [, , skS] = spec.skin ?? SKIN_WARM;
  const isF = spec.gender === 'f';

  if (spec.eye === 'skull') {
    for (const [cx, cy, rx] of [[33, 41, 5.5], [53, 41, 6.8]] as const) {
      const sock = path().move(cx - rx, cy - 2).quad(cx, cy - 6, cx + rx, cy - 1).quad(cx + rx - 1, cy + 5, cx, cy + 5).quad(cx - rx + 1, cy + 4, cx - rx, cy - 2).pts;
      buf.fillPoly(sock, INK);
      // 眼窩から迸る紅の魂火
      buf.fillOval(cx, cy, 2.8, 2.4, spec.iris[1]);
      buf.fillOval(cx, cy, 1.4, 1.4, spec.iris[2]);
      buf.set(cx - 1, cy - 1, '#ffffff');
      buf.setDither(cx + 3, cy - 3, spec.iris[1], 0.8);
      buf.setDither(cx + 5, cy - 5, spec.iris[2], 0.6);
    }
    return;
  }

  // 3/4斜め向き：奥の左目(cx=32)はやや横幅が狭く、手前の右目(cx=53)は広く大きい！
  const eyes = [
    { cx: 32, cy: 42, w: isF ? 4.8 : 4.6, outer: -1 as const },
    { cx: 53, cy: 42, w: isF ? 6.6 : 6.2, outer: 1 as const },
  ];

  // ヒロインは90年代美少女ゲームらしい大きな縦長瞳（半径6.2 → 縦12px！）
  const tall = isF
    ? (spec.eye === 'seductive_f' ? 4.4 : spec.eye === 'kitsune_f' ? 5.2 : 6.2)
    : (spec.eye === 'boss' || spec.eye === 'veteran' ? 2.4 : spec.eye === 'mad' || spec.eye === 'beast' ? 3.8 : 3.2);

  const tsurime = ['outlaw', 'kunoichi', 'valkyrie_f', 'kitsune_f', 'beast', 'cool', 'cunning'].includes(spec.eye) ? 1.4
    : ['saint_f', 'noble_f'].includes(spec.eye) ? -0.6 : 0.4;

  for (const e of eyes) {
    const xL = e.cx - e.w;
    const xR = e.cx + e.w;
    const isLeftEye = e.outer < 0;
    const yL = e.cy + (isLeftEye ? -tsurime : tsurime);
    const yR = e.cy + (isLeftEye ? tsurime : -tsurime);
    const yTop = e.cy - tall;
    const yBot = e.cy + tall * 0.9;

    const eyeShape = path()
      .move(xL, yL)
      .quad(e.cx, yTop - 1.5, xR, yR)
      .quad(e.cx, yBot + 1.2, xL, yL).pts;

    // 白目＋上まぶたの青灰アニメ影
    buf.fillPoly(eyeShape, (_, y) => (y < e.cy - tall * 0.3 ? '#c4c8d8' : '#fcfaf5'));

    const sanpaku = ['outlaw', 'inquisitor', 'mad', 'beast', 'cunning'].includes(spec.eye);
    const irx = isF ? e.w * 0.76 : sanpaku ? e.w * 0.52 : e.w * 0.62;
    const iry = isF ? tall * 0.96 : sanpaku ? tall * 0.78 : tall * 0.9;
    const icy = sanpaku ? e.cy - 0.6 : e.cy + 0.3;
    const icx = e.cx - 0.5;

    buf.withClip(eyeShape, () => {
      // 宝石のような3段ディザ虹彩（上部濃暗色 → 中間鮮やか宝石色 → 下部三日月発光）
      buf.fillOval(icx, icy, irx, iry, ditherRamp(
        [spec.iris[0], spec.iris[1], spec.iris[1], spec.iris[2]],
        (_, y) => (y - (icy - iry)) / (iry * 2),
        0.4,
      ));
      // 虹彩のシャープな1px外縁（下部発光部は抜く）
      buf.stroke(
        Array.from({ length: 16 }, (_, i) => {
          const a = Math.PI * 0.85 + (i / 15) * Math.PI * 1.3;
          return [icx + Math.cos(a) * irx, icy + Math.sin(a) * iry] as Pt;
        }),
        INK, 1, false,
      );
      // 瞳孔（宝石虹彩の発色が生きる引き締まった縦楕円）
      if (spec.eye === 'kitsune_f' || spec.eye === 'beast') {
        buf.fillRect(icx - 0.5, icy - iry * 0.52, 1.5, iry * 1.04, INK);
      } else {
        buf.fillOval(icx, icy + 0.1, isF ? irx * 0.34 : 1.3, isF ? iry * 0.38 : 1.3, INK);
      }
      // 下部の発光クレセント（90s美少女瞳の輝き！）
      if (isF) {
        buf.stroke(
          path().move(icx - irx * 0.58, icy + iry * 0.42).quad(icx, icy + iry * 0.82, icx + irx * 0.58, icy + iry * 0.42).pts,
          spec.iris[2], 1.3,
        );
      }
      // 流し目（ヴィオレッタ）は上まぶたを艶っぽく下ろす
      if (spec.eye === 'seductive_f') {
        buf.fillRect(xL - 2, yTop - 3, e.w * 2 + 4, tall * 0.72, skS);
        buf.line(xL, e.cy - 1.5, xR + 1, e.cy - 2.0, INK, 1.8);
      }
    });

    // 瞳の白キャッチライト（左上大ハイライト＋右下ピンポイント光）
    if (isF) {
      const hw = isLeftEye ? 2 : 3;
      buf.fillRect(icx - irx * 0.68, icy - iry * 0.58, hw, 3, '#ffffff');
      buf.set(icx + irx * 0.45, icy + iry * 0.42, '#ffffff');
    } else {
      buf.fillRect(icx - 1.8, icy - 1.8, 2, 1, '#ffffff');
      buf.set(icx - 1.8, icy - 0.8, '#ffffff');
    }

    // 極太の上まつ毛アーチ（目尻側は開けておき、全周を囲まないことで純国産アニメ顔にする！）
    const lashTop = path()
      .move(xL - (isLeftEye && isF ? 1.5 : 0), yL)
      .quad(e.cx, yTop - 1.6, xR + (!isLeftEye && isF ? 2.2 : 0.6), yR).pts;
    buf.stroke(lashTop, INK, isF ? 2.2 : 1.9);

    if (isF) {
      // 目尻の跳ねまつ毛スパイク
      if (!isLeftEye) {
        buf.line(xR + 1, yR, xR + 3, yR - 2, INK, 1.3);
        buf.line(xR + 1, yR + 1, xR + 3, yR, INK, 1);
      } else {
        buf.line(xL - 1, yL, xL - 2, yL - 2, INK, 1);
      }
      // くっきりした二重まぶたの線
      buf.stroke(path().move(xL + 1, yL - 3).quad(e.cx, yTop - 4.0, xR - 1, yR - 3).pts, SKIN_LINE, 1);
      // 下まぶたは虹彩下端に接する淡い色トレス2pxのみ（目の下のクマに見えないようにする）
      buf.line(icx - 1, icy + iry + 0.3, icx + 1, icy + iry + 0.3, SKIN_LINE, 1);
    } else {
      // 男キャラ：鋭い下まぶた線
      buf.line(xL + 1.5, e.cy + tall * 0.85, xR - 1.5, e.cy + tall * 0.8, INK, 1);
      if (['cunning', 'inquisitor', 'mad'].includes(spec.eye)) {
        buf.line(e.cx - 2, e.cy + tall + 1.5, e.cx + 2, e.cy + tall + 1.3, skS, 1);
      }
    }
  }

  // 眉毛（3/4向きに合わせて左眉26..38、右眉46..63）
  const drawBrow = (x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, thick: number) => {
    const bp = path().move(x0, y0).quad(cx, cy, x1, y1).pts;
    buf.stroke(bp, INK, thick);
  };

  switch (spec.brow) {
    case 'angry':
    case 'fierce':
      drawBrow(25, 32, 31, 33, 38, 37, spec.brow === 'fierce' ? 2.2 : 1.7);
      drawBrow(63, 31, 54, 33, 45, 37, spec.brow === 'fierce' ? 2.4 : 1.8);
      buf.line(40, 34, 41, 38, SKIN_LINE, 1);
      buf.line(43, 34, 43, 38, SKIN_LINE, 1);
      break;
    case 'thick':
      drawBrow(25, 34, 31, 32, 38, 36, 2.6);
      drawBrow(63, 34, 54, 32, 45, 36, 2.8);
      buf.line(41, 34, 42, 38, SKIN_LINE, 1);
      break;
    case 'sly':
      drawBrow(26, 34, 32, 32, 38, 35, 1.2);
      drawBrow(62, 31, 54, 30, 46, 34, 1.3);
      break;
    case 'worried':
      drawBrow(26, 34, 32, 33, 38, 30, 1.1);
      drawBrow(62, 34, 54, 33, 46, 30, 1.2);
      break;
    case 'arched_f':
      drawBrow(26, 33, 32, 30, 38, 33, 1.1);
      drawBrow(62, 33, 54, 29, 46, 33, 1.2);
      break;
    case 'noble':
    default:
      drawBrow(26, 33, 32, 32, 38, 34, 1.4);
      drawBrow(62, 33, 54, 32, 46, 34, 1.5);
      break;
  }
}

/* ───────────────── 7. 鼻と口（3/4中心 x=40〜43 基準のアニメ配置） ───────────────── */
function drawNoseAndMouth(buf: PixelBuf, spec: PortraitSpec) {
  const [skL, , skS, skD] = spec.skin ?? SKIN_WARM;
  const isF = spec.gender === 'f';

  if (spec.jaw === 'skull') {
    buf.fillPoly([[41, 45], [38, 52], [42, 51], [45, 52], [43, 45]], INK);
    buf.fillRect(34, 56, 20, 7, '#fcf8ee');
    buf.stroke([[34, 56], [54, 56], [54, 63], [34, 63]], INK, 1, true);
    buf.line(34, 59.5, 54, 59.5, INK, 1);
    for (let x = 37; x <= 51; x += 3) buf.line(x, 56, x, 63, INK, 1);
    return;
  }

  if (spec.mouth !== 'masked') {
    if (isF) {
      // 美少女アニメの繊細なちょん鼻（3pxの小影＋1px線＋鼻先ハイライト1ドット）
      buf.fillPoly([[40, 49], [38, 52], [41, 52]], skS);
      buf.line(39, 49, 38, 51, SKIN_LINE, 1);
      buf.set(38, 52, SKIN_LINE);
      buf.set(37, 50, skL);
    } else {
      // 男キャラの彫りの深い3/4鼻梁＋シャープな小三角影
      buf.fillPoly([[40, 43], [37, 51], [41, 52], [41, 46]], skS);
      buf.line(40, 43, 37, 51, SKIN_LINE, 1);
      buf.line(37, 51, 41, 52, INK, 1);
      buf.line(37, 45, 36, 50, skL, 1);
    }
  }

  switch (spec.mouth) {
    case 'wicked_grin': {
      // 悪司・ランス調の手前右頬へグッと吊り上がる凶暴なニヤリ白歯笑い！
      const m = path().move(35, 57).quad(44, 57, 55, 52).quad(53, 61, 43, 61).quad(36, 60, 35, 57).pts;
      buf.fillPoly(m, '#fcfaf5');
      buf.line(37, 58, 53, 55, INK, 1);
      buf.line(48, 54, 48, 60, INK, 1);
      buf.stroke(m, INK, 1.2, true);
      buf.line(55, 51, 57, 53, SKIN_LINE, 1);
      break;
    }

    case 'cigar_grin': {
      const m = path().move(35, 58).quad(45, 57, 56, 55).quad(55, 63, 44, 63).quad(36, 62, 35, 58).pts;
      buf.fillPoly(m, '#fcfaf5');
      buf.fillRect(40, 58, 3, 4, '#f8cc54');
      buf.line(36, 60, 54, 59, INK, 1);
      buf.stroke(m, INK, 1.2, true);
      const cig = [[51, 58], [76, 53], [77, 58], [52, 62]] as Pt[];
      buf.fillPoly(cig, ditherRamp(['#b87c4c', '#7a4824', '#462610'], (_, y) => (y - 53) / 9, 0.3));
      buf.stroke(cig, INK, 1, true);
      buf.fillRect(75, 53, 3, 5, '#fc7828');
      buf.fillRect(76, 54, 2, 3, '#ffea78');
      for (let i = 0; i < 24; i++) {
        const sy = 49 - i * 1.6;
        const sx = 78 + Math.sin(i * 0.45) * 4;
        buf.setDither(sx, sy, '#dcd4e8', 0.65);
        buf.setDither(sx + 1, sy, '#9e96b2', 0.55);
      }
      break;
    }

    case 'mad_teeth': {
      const m = path().move(35, 56).quad(45, 57, 55, 53).quad(53, 63, 44, 63).quad(36, 62, 35, 56).pts;
      buf.fillPoly(m, '#fcfaf5');
      for (let x = 38; x <= 51; x += 3) buf.line(x, 56, x + 1, 62, INK, 1);
      buf.stroke(m, INK, 1.2, true);
      break;
    }

    case 'roar': {
      const m = path().move(34, 55).line(56, 54).line(54, 65).line(36, 65).pts;
      buf.fillPoly(m, '#6c1220');
      buf.fillOval(45, 63, 6, 2.5, '#e44c60');
      buf.fillPoly([[36, 55], [40, 55], [38, 60]], '#ffffff');
      buf.fillPoly([[50, 54], [54, 54], [52, 60]], '#ffffff');
      buf.fillPoly([[37, 65], [40, 65], [38, 61]], '#ffffff');
      buf.fillPoly([[50, 65], [53, 65], [52, 61]], '#ffffff');
      buf.stroke(m, INK, 1.4, true);
      break;
    }

    case 'fang_smirk': {
      // 小悪魔くノ一の片上がり笑み＋可愛い八重歯
      buf.stroke(path().move(38, 58).quad(43, 60, 50, 56).pts, INK, 1.2);
      buf.fillPoly([[47, 57], [50, 56], [48.5, 60]], '#ffffff');
      buf.line(47, 57, 48.5, 60, INK, 1);
      buf.line(48.5, 60, 50, 56, INK, 1);
      break;
    }

    case 'rouge_smirk': {
      const upper = path().move(38, 58).quad(41, 56, 43, 57.5).quad(46, 56, 50, 57).quad(44, 59, 38, 58).pts;
      const lower = path().move(38, 58).quad(44, 62, 50, 57).quad(44, 59, 38, 58).pts;
      buf.fillPoly(upper, '#cc1e3a');
      buf.fillPoly(lower, '#f44c6e');
      buf.set(43, 59, '#ffc0d0');
      buf.stroke(path().move(37, 58).quad(44, 58.5, 51, 56.5).pts, INK, 1);
      break;
    }

    case 'cheerful_f': {
      const m = path().move(38, 56).line(49, 55.5).quad(48, 62, 43.5, 62).quad(39, 62, 38, 56).pts;
      buf.fillPoly(m, '#9c1e30');
      buf.fillOval(43.5, 60.5, 3.5, 1.8, '#f67c90');
      buf.fillRect(39, 56, 9, 1.6, '#ffffff');
      buf.stroke(m, INK, 1.1, true);
      break;
    }

    case 'omega_f': {
      buf.stroke(path().move(38, 57).quad(40.5, 59.8, 43, 57.2).quad(45.5, 59.8, 48, 56.8).pts, INK, 1.1);
      buf.set(43, 61, skS);
      break;
    }

    case 'gentle_f': {
      buf.fillOval(43, 58.5, 3, 1.4, '#f08092');
      buf.stroke(path().move(39, 58).quad(43, 59, 47, 57.8).pts, SKIN_LINE, 1.1);
      buf.set(43, 59, '#ffd0d8');
      break;
    }

    case 'stern_beard': {
      const [hL, hB, hS] = spec.hair;
      const darkH = mixHex(hS, INK, 0.65);
      const beard = path().move(23, 49).quad(33, 57, 43, 57).quad(55, 57, 68, 49)
        .line(67, 65).line(55, 79).line(44, 85).line(34, 79).line(24, 64).pts;
      buf.fillPoly(beard, ditherRamp([hB, hB, hS], (_, y) => (y - 49) / 36, 0.36));
      for (const bx of [32, 39, 45, 52, 59]) buf.line(bx, 62, bx + (bx < 45 ? 1 : -1), 79, hS, 1);
      buf.stroke(beard, darkH, 1, true);
      // 両端がグッと下へ垂れた厳めしい歴戦の口髭（白い笑顔に見えないハの字造形！）
      const stache = path()
        .move(29, 61).quad(35, 53, 43, 53).quad(51, 53, 58, 61)
        .line(54, 62).quad(48, 57, 43, 57).quad(38, 57, 33, 62).pts;
      buf.fillPoly(stache, ditherRamp([hL, hB], (_, y) => (y - 53) / 9, 0.4));
      buf.stroke(stache, darkH, 1, true);
      // 髭の奥に結んだ一文字の渋い口元
      buf.line(37, 59, 49, 59, INK, 1.4);
      break;
    }

    case 'masked': {
      const mask = path().move(24, 47).quad(43, 44, 67, 47).line(63, 62).line(43, 69).line(27, 61).pts;
      buf.fillPoly(mask, ditherRamp([spec.colors.priLight, spec.colors.pri, spec.colors.priDark], (_, y) => (y - 45) / 24, 0.35));
      buf.stroke(mask, INK, 1.1, true);
      buf.stroke(path().move(28, 53).quad(44, 51, 61, 54).pts, INK, 1);
      break;
    }

    case 'thin_smirk':
      buf.stroke(path().move(38, 58).quad(45, 59, 52, 55).pts, SKIN_LINE, 1.2);
      break;
    case 'scowl':
      buf.stroke(path().move(36, 60).quad(43, 57, 51, 60).pts, INK, 1.3);
      buf.line(34, 56, 36, 61, SKIN_LINE, 1);
      buf.line(53, 56, 51, 61, SKIN_LINE, 1);
      break;
    case 'calm':
    default:
      buf.stroke(path().move(38, 58).quad(43, 58.5, 49, 57.5).pts, SKIN_LINE, 1.2);
      buf.set(43, 60, skD);
      break;
  }
}

/* ───────────────── 8. 前髪・毛束の彫り込み・縦ツヤ・アホ毛 ───────────────── */
function drawFrontHair(buf: PixelBuf, spec: PortraitSpec) {
  if (spec.jaw === 'skull') return;
  const [shine, base, shadow] = spec.hair;
  const [, , skS] = spec.skin ?? SKIN_WARM;
  const hairLine = mixHex(shadow, INK, 0.68);

  if (spec.bangs === 'veteran_band') {
    // 歴戦の老将ガルム：角張った生え際＋総白髪の逆立て短髪＋真紅の鉢巻！
    const hairTop = path()
      .move(21, 44).line(19, 25).line(25, 13).line(33, 15).line(40, 9).line(48, 14).line(56, 9).line(64, 14).line(71, 13).line(73, 27).line(71, 44)
      .line(66, 36).line(64, 24).line(27, 24).line(25, 36).pts;
    buf.fillPoly(hairTop, ditherRamp([shine, base, shadow], (_, y) => (y - 9) / 32, 0.35));
    buf.stroke(hairTop, hairLine, 1, true);
    // 額を締める真紅の戦国鉢巻＋なびく結び紐
    const band = [[23, 21], [70, 21], [69, 27], [24, 27]] as Pt[];
    buf.fillPoly(band, ditherRamp(['#ff5868', spec.colors.sec, spec.colors.secDark], (_, y) => (y - 21) / 6, 0.3));
    buf.stroke(band, INK, 1, true);
    const knot = [[70, 22], [86, 17], [84, 23], [89, 27], [71, 27]] as Pt[];
    buf.fillPoly(knot, spec.colors.sec); buf.stroke(knot, INK, 1, true);
    return;
  }

  const hairRamp = ditherRamp([mixHex(shine, base, 0.35), base, shadow], (x, y) => ((x - 22) * 0.25 + (y - 8) * 0.75) / 50, 0.36);

  let crown: Pt[];
  let strands: Pt[][] = [];

  switch (spec.bangs) {
    case 'spiky_outlaw':
    case 'wild_mane':
      crown = path()
        .move(19, 46).line(16, 28).line(23, 14).line(29, 6).line(36, 13).line(44, 3).line(52, 12).line(63, 5).line(67, 14).line(77, 12).line(74, 27).line(75, 48)
        .line(67, 42).line(65, 27).line(59, 39).line(54, 25).line(44, 42).line(40, 25).line(33, 39).line(29, 27).line(24, 42).pts;
      strands = [
        path().move(44, 6).quad(42, 20, 44, 40).pts,
        path().move(33, 14).quad(32, 26, 33, 38).pts,
        path().move(58, 13).quad(59, 26, 59, 38).pts,
      ];
      break;

    case 'kunoichi_bangs':
      // 斜め分けの艶やかな鋭い毛束＋頬を包む長いサイドロック
      crown = path()
        .move(19, 66).cubic(17, 44, 19, 20, 31, 10).quad(47, 4, 64, 11).cubic(74, 20, 75, 44, 72, 66)
        .line(66, 54).line(65, 31).line(57, 38).line(54, 25).line(43, 40).line(40, 25).line(31, 37).line(26, 30).line(25, 56).pts;
      strands = [
        path().move(45, 9).quad(43, 24, 43, 39).pts,
        path().move(22, 30).quad(21, 48, 22, 64).pts,
        path().move(69, 30).quad(70, 48, 69, 64).pts,
      ];
      break;

    case 'valkyrie_bangs':
      crown = path()
        .move(18, 68).cubic(16, 44, 19, 20, 31, 10).quad(47, 5, 64, 11).cubic(75, 20, 76, 44, 73, 68)
        .line(66, 58).line(65, 32).quad(58, 25, 52, 35).line(47, 23).quad(39, 34, 33, 36).line(31, 25).line(26, 35).line(24, 58).pts;
      strands = [
        path().move(47, 9).line(47, 23).pts,
        path().move(21, 32).quad(20, 50, 21, 66).pts,
        path().move(70, 32).quad(71, 50, 70, 66).pts,
      ];
      break;

    case 'hime':
      // コハクのぱっつん姫カット（パッツンの中にも繊細な毛束の切れ込みを入れる！）
      crown = path()
        .move(18, 68).line(19, 24).quad(26, 8, 47, 7).quad(68, 8, 74, 24).line(74, 68)
        .line(65, 66).line(65, 31).line(54, 31).line(53, 27).line(51, 31).line(37, 31).line(36, 28).line(34, 31).line(26, 31).line(26, 66).pts;
      strands = [
        path().move(22, 28).line(22, 66).pts,
        path().move(69, 28).line(69, 66).pts,
        path().move(44, 10).line(44, 29).pts,
      ];
      break;

    case 'one_eye':
      crown = path()
        .move(18, 64).quad(17, 20, 34, 9).quad(50, 5, 66, 12).quad(75, 22, 73, 62)
        .line(66, 48).line(65, 29).line(53, 23).line(43, 52).line(29, 54).line(25, 44).pts;
      strands = [
        path().move(46, 10).quad(39, 32, 36, 52).pts,
        path().move(36, 14).quad(31, 32, 30, 52).pts,
      ];
      break;

    case 'masked_bangs':
      crown = path()
        .move(19, 50).line(18, 24).line(29, 9).line(47, 6).line(65, 10).line(74, 24).line(72, 50)
        .line(66, 35).line(58, 41).line(53, 28).line(43, 42).line(37, 28).line(30, 40).line(25, 33).pts;
      strands = [path().move(45, 9).line(43, 40).pts];
      break;

    case 'slick_boss':
      crown = path()
        .move(22, 41).quad(20, 18, 34, 10).quad(47, 7, 61, 10).quad(73, 18, 71, 41)
        .line(66, 30).quad(57, 21, 46, 22).quad(34, 21, 26, 30).pts;
      strands = [
        path().move(36, 11).line(38, 21).pts,
        path().move(47, 10).line(47, 21).pts,
        path().move(58, 11).line(56, 21).pts,
      ];
      break;

    case 'swept_f':
    default:
      // ヴィオレッタの大人っぽいボリュームウェーブロング前髪
      crown = path()
        .move(17, 66).cubic(14, 40, 18, 18, 33, 9).quad(48, 4, 65, 11).cubic(77, 20, 77, 44, 74, 66)
        .line(66, 54).line(65, 30).quad(54, 22, 41, 37).line(39, 25).quad(30, 31, 25, 40).line(24, 56).pts;
      strands = [
        path().move(48, 9).quad(44, 22, 41, 36).pts,
        path().move(21, 32).cubic(18, 46, 23, 56, 20, 65).pts,
        path().move(70, 32).cubic(73, 46, 68, 56, 71, 65).pts,
      ];
      break;
  }

  // 前髪が額に落とすシャープなセル影
  const jawClip = getJawPath(spec.jaw);
  buf.withClip(jawClip, () => {
    buf.fillPoly(crown.map(([x, y]) => [x, y + 2] as Pt), skS);
  });

  buf.fillPoly(crown, hairRamp);

  // 毛束に沿った立体的なアニメツヤ（ベタ帯ではなく毛束ごとに縦ダイヤ型のハイライト＋ディザ！）
  buf.withClip(crown, () => {
    for (const [hx, hy, hw, hh] of [[29, 19, 3, 5], [38, 17, 3.5, 6], [49, 16, 4, 6], [60, 18, 3.5, 5], [68, 21, 2.5, 4]] as const) {
      const shard: Pt[] = [[hx, hy - hh], [hx + hw, hy], [hx, hy + hh], [hx - hw * 0.7, hy]];
      buf.fillPoly(shard, ditherRamp([shine, mixHex(shine, base, 0.5)], (_, y) => Math.abs(y - hy) / hh, 0.55));
    }
  });

  for (const st of strands) buf.stroke(st, hairLine, 1);
  buf.stroke(crown, hairLine, 1, true);

  // アホ毛（90s美少女・悪漢キャラの躍動感！）
  if (['spiky_outlaw', 'kunoichi_bangs', 'valkyrie_bangs'].includes(spec.bangs)) {
    buf.stroke(path().move(46, 8).quad(50, 1, 57, 3).pts, hairLine, 1);
  }
}

/* ───────────────── 9. 兜・骸冠・狐耳・ゴーグル・帽子 ───────────────── */
function drawHeadgear(buf: PixelBuf, spec: PortraitSpec) {
  const goldRamp = ditherRamp(['#fffac8', '#f6c648', '#9c6614'], (_, y) => y / 30, 0.32);
  const steelRamp = ditherRamp(['#ffffff', '#cdd8e8', '#66748c'], (_, y) => y / 30, 0.32);

  switch (spec.headgear) {
    case 'skull_crown': {
      // 頭蓋骨に食い込む禍々しく重厚な5連尖塔の《骸冠》
      const crown = [
        [22, 23], [16, 7], [27, 16], [33, 3], [40, 14], [46, 1], [53, 14], [61, 3], [67, 16], [78, 7], [71, 23],
        [63, 21], [54, 24], [46, 20], [38, 24], [30, 21],
      ] as Pt[];
      buf.fillPoly(crown, goldRamp);
      buf.stroke(crown, '#4a2e08', 1, true);
      for (const gx of [33, 46, 60]) buf.fillOval(gx, gx === 46 ? 15 : 17, gx === 46 ? 3.2 : 2, gx === 46 ? 3.5 : 2, '#e42438');
      break;
    }

    case 'circlet_wings': {
      const band = [[27, 20], [46, 16], [65, 20], [64, 24], [46, 20], [28, 24]] as Pt[];
      buf.fillPoly(band, goldRamp); buf.stroke(band, '#4a2e08', 1, true);
      const wingL = [[26, 23], [10, 11], [15, 19], [9, 21], [23, 27]] as Pt[];
      const wingR = [[66, 23], [83, 11], [78, 19], [84, 21], [69, 27]] as Pt[];
      buf.fillPoly(wingL, '#fcfaf5'); buf.stroke(wingL, '#485068', 1, true);
      buf.fillPoly(wingR, '#fcfaf5'); buf.stroke(wingR, '#485068', 1, true);
      buf.fillOval(46, 19, 2.8, 3.2, '#3474e8');
      break;
    }

    case 'goggles': {
      buf.fillRect(23, 20, 48, 5, '#3c2a1e');
      for (const [gx, rx] of [[34, 7], [54, 8]] as const) {
        buf.fillOval(gx, 22, rx, 6.5, goldRamp);
        buf.fillOval(gx, 22, rx - 2.2, 4.3, ditherRamp(['#ffffb8', '#54dc88', '#125434'], (_, y) => (y - 17) / 10, 0.3));
        buf.fillRect(gx - 3, 19, 2, 2, '#ffffff');
        buf.stroke(Array.from({ length: 18 }, (_, i) => [gx + Math.cos((i / 18) * 6.28) * rx, 22 + Math.sin((i / 18) * 6.28) * 6.5] as Pt), INK, 1, true);
      }
      break;
    }

    case 'halo_veil': {
      for (let a = 0; a < 42; a++) {
        const rad = (a / 42) * Math.PI * 2;
        const hx = 47 + Math.cos(rad) * 32;
        const hy = 13 + Math.sin(rad) * 8;
        if (hy < 18) { buf.set(hx, hy, '#ffec7c'); buf.set(hx, hy + 1, '#f09024'); }
      }
      const veilL = [[19, 20], [8, 54], [13, 72], [21, 48], [27, 18]] as Pt[];
      const veilR = [[74, 20], [86, 54], [81, 72], [72, 48], [66, 18]] as Pt[];
      const vRamp = ditherRamp(['#ffffff', '#ece6de', '#b6aea6'], (_, y) => (y - 18) / 54, 0.36);
      buf.fillPoly(veilL, vRamp); buf.stroke(veilL, '#585058', 1, true);
      buf.fillPoly(veilR, vRamp); buf.stroke(veilR, '#585058', 1, true);
      break;
    }

    case 'mitre': {
      const mitre = [[22, 25], [25, 8], [46, 1], [68, 8], [71, 25]] as Pt[];
      buf.fillPoly(mitre, ditherRamp([spec.colors.priLight, spec.colors.pri, spec.colors.priDark], (_, y) => y / 25, 0.32));
      buf.fillRect(44, 4, 5, 19, goldRamp);
      buf.fillRect(36, 11, 21, 4, goldRamp);
      buf.fillRect(22, 21, 49, 4, goldRamp);
      buf.stroke(mitre, INK, 1, true);
      break;
    }

    case 'plume_band': {
      buf.fillRect(25, 21, 42, 3.5, goldRamp);
      buf.stroke([[25, 21], [67, 21], [67, 24.5], [25, 24.5]], '#4a2e08', 1, true);
      const plume = path().move(64, 22).quad(77, 5, 89, 3).quad(85, 17, 67, 24).pts;
      buf.fillPoly(plume, ditherRamp(['#fff68c', '#fc8c28', '#d82638'], (_, y) => (y - 3) / 21, 0.35));
      buf.stroke(plume, '#58141c', 1, true);
      break;
    }

    case 'moth_pins': {
      for (const [sx, dir] of [[22, -1], [71, 1]] as const) {
        const w1 = [[sx, 22], [sx + dir * 14, 8], [sx + dir * 15, 20], [sx + dir * 8, 26]] as Pt[];
        buf.fillPoly(w1, ditherRamp(['#f6bcff', '#aa48e4', '#461268'], (_, y) => (y - 8) / 18, 0.35));
        buf.fillOval(sx + dir * 9, 16, 2, 2, '#ffea78');
        buf.stroke(w1, '#28083c', 1, true);
      }
      break;
    }

    case 'tophat': {
      const crown = [[24, 20], [22, 2], [70, 2], [68, 20]] as Pt[];
      buf.fillPoly(crown, ditherRamp(['#523c4a', '#261a24', '#120a14'], (x) => (x - 22) / 48, 0.36));
      buf.fillRect(24, 15, 44, 5, goldRamp);
      buf.stroke(crown, INK, 1, true);
      const brim = path().move(12, 22).quad(46, 17, 80, 22).quad(46, 26, 12, 22).pts;
      buf.fillPoly(brim, '#1c121c');
      buf.stroke(brim, INK, 1.2, true);
      break;
    }

    case 'fox_ears_w':
    case 'fox_ears_b':
    case 'beast_ears': {
      const [hL, hB, hS] = spec.hair;
      const earRamp = ditherRamp([hL, hB, hS], (_, y) => y / 24, 0.35);
      const inCol = spec.headgear === 'fox_ears_w' ? '#ea4c62' : spec.headgear === 'beast_ears' ? '#b86854' : '#d68286';
      for (const [bx, tipX, dir] of [[25, 11, -1], [67, 83, 1]] as const) {
        const outer = dir < 0
          ? path().move(17, 23).quad(11, 13, tipX, 2).quad(22, 7, 33, 17).pts
          : path().move(59, 17).quad(71, 7, tipX, 2).quad(83, 13, 75, 23).pts;
        const inner = dir < 0
          ? path().move(20, 20).line(tipX + 3, 6).line(29, 17).pts
          : path().move(63, 17).line(tipX - 3, 6).line(72, 20).pts;
        buf.fillPoly(outer, earRamp);
        buf.fillPoly(inner, ditherRamp([inCol, '#641824'], (_, y) => y / 22, 0.4));
        buf.line(bx, 19, bx + dir * 3, 13, '#fcfaf5', 1);
        buf.stroke(outer, mixHex(hS, INK, 0.65), 1, true);
      }
      // 獣王ザンガには野性味あふれる頬髯（もみあげ髭）を追加
      if (spec.headgear === 'beast_ears') {
        const ruffL = [[23, 40], [16, 48], [22, 54], [18, 60], [27, 61], [26, 46]] as Pt[];
        const ruffR = [[69, 40], [77, 48], [70, 54], [75, 60], [65, 61], [67, 46]] as Pt[];
        buf.fillPoly(ruffL, earRamp); buf.stroke(ruffL, mixHex(hS, INK, 0.65), 1, true);
        buf.fillPoly(ruffR, earRamp); buf.stroke(ruffR, mixHex(hS, INK, 0.65), 1, true);
      }
      break;
    }

    case 'kabuto':
    case 'open_kabuto': {
      const bowl = path().move(20, 27).quad(21, 9, 46, 8).quad(71, 9, 72, 27).pts;
      buf.fillPoly(bowl, steelRamp); buf.stroke(bowl, INK, 1, true);
      const shikoroL = [[20, 25], [12, 42], [20, 43], [24, 27]] as Pt[];
      const shikoroR = [[72, 25], [80, 42], [72, 43], [68, 27]] as Pt[];
      buf.fillPoly(shikoroL, spec.colors.pri); buf.stroke(shikoroL, INK, 1, true);
      buf.fillPoly(shikoroR, spec.colors.priDark); buf.stroke(shikoroR, INK, 1, true);
      const horns = path().move(46, 18).line(27, 3).line(35, 19).line(46, 22).line(57, 19).line(65, 3).pts;
      buf.fillPoly(horns, goldRamp); buf.stroke(horns, '#4a2e08', 1, true);
      break;
    }

    case 'witch_hat': {
      const hat = [[10, 24], [41, 10], [50, 1], [59, 12], [84, 24]] as Pt[];
      buf.fillPoly(hat, ditherRamp([spec.colors.priLight, spec.colors.pri, spec.colors.priDark], (_, y) => y / 24, 0.35));
      buf.stroke(hat, INK, 1, true);
      buf.stroke(path().move(9, 24).quad(46, 18, 85, 24).pts, INK, 1.5);
      break;
    }

    case 'hood': {
      const hood = path().move(16, 64).quad(12, 24, 29, 8).quad(46, 4, 64, 9).quad(80, 24, 76, 64)
        .line(69, 54).quad(69, 22, 46, 17).quad(23, 22, 23, 54).pts;
      buf.fillPoly(hood, ditherRamp([spec.colors.priLight, spec.colors.pri, spec.colors.priDark], (_, y) => y / 64, 0.35));
      buf.stroke(hood, INK, 1, true);
      break;
    }

    default:
      break;
  }
}

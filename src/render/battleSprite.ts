/**
 * 戦場・タイトル画面・編成用の PC-98／大悪司テイスト高密度SDキャラドット描画エンジン（52x56）。
 * 96x96 顔グラ（PORTRAIT_SPECS）と同じ色設計・ベイヤー市松ディザ・濃い目鼻立ちを共有し、
 * 右向き3/4構図の約2.2頭身アニメSDキャラ＋大ぶりな戦国武器を描画する。
 */
import { LOOKS, MOBS, type WeaponId } from '../data/looks';
import { PORTRAIT_SPECS, type PortraitSpec } from '../data/portraits';
import { ditherRamp, mixHex, path, PixelBuf, type Pt } from './pixelArt';

export const SD_W = 52;
export const SD_H = 56;

const INK = '#120816';
const SKIN_LINE = '#542026';
const BOSS_IDS = new Set(['gardrik', 'ignacia', 'violetta', 'zanga']);

export function renderBattleUnitBuf(
  key: string,
  weapon: WeaponId,
  isBoss: boolean,
  factionOverride?: { color: string; dark: string; light: string },
  skullOverride = false,
): PixelBuf {
  const baseSpec = PORTRAIT_SPECS[key] ?? PORTRAIT_SPECS['class:sword']!;
  const spec: PortraitSpec = {
    ...baseSpec,
    ...(skullOverride ? { jaw: 'skull', eye: 'skull', mouth: 'skull_teeth', skin: ['#ffffff', '#eae2d6', '#b2a89c', '#68605c'] } : {}),
    ...(factionOverride
      ? { colors: { ...baseSpec.colors, pri: factionOverride.color, priDark: factionOverride.dark, priLight: factionOverride.light } }
      : {}),
  };

  const buf = new PixelBuf(SD_W, SD_H);

  // 基準点（右向き3/4視点：左が背中・マント側、右が正面・武器側）
  const cx = isBoss ? 25 : 24;
  const headY = isBoss ? 20 : 21;
  const bodyY = isBoss ? 34 : 35;
  const legY = isBoss ? 47 : 46;
  const isF = spec.gender === 'f';

  const [skL, sk, skS] = spec.skin ?? ['#fff2e4', '#f8cda8', '#dc8e68', '#9e4e38'];
  const [hL, hB, hS] = spec.hair;
  const { pri, priDark, priLight, sec, secDark } = spec.colors;
  const priRamp = ditherRamp([priLight, pri, priDark], (_, y) => (y - bodyY) / 18, 0.38);
  const secRamp = ditherRamp([mixHex(sec, '#ffffff', 0.3), sec, secDark], (_, y) => (y - bodyY) / 18, 0.38);
  const steelRamp = ditherRamp(['#ffffff', '#cdd8ea', '#6c7a92'], (_, y) => (y - bodyY) / 18, 0.35);
  const goldRamp = ditherRamp(['#fff8c0', '#f6c648', '#9c6614'], (_, y) => (y - 4) / 38, 0.35);
  const hairRamp = ditherRamp([hL, hB, hS], (_, y) => (y - 5) / 26, 0.38);

  // 1. 背後オーラ・翼・マント・後ろ髪
  if (isBoss && key === 'violetta') {
    const wing = path().move(cx - 2, bodyY + 1).cubic(2, 11, 1, 29, 7, 38).quad(3, 45, 13, 48).line(cx, bodyY + 10).pts;
    buf.fillPoly(wing, ditherRamp(['#f6bcff', '#a844e4', '#421066'], (_, y) => (y - 12) / 36, 0.38));
    buf.fillOval(10, 26, 2.5, 2.5, '#ffea78');
    buf.stroke(wing, INK, 1, true);
  } else if (isBoss && key === 'ignacia') {
    for (let a = 0; a < 30; a++) {
      const r = (a / 30) * Math.PI * 2;
      buf.set(cx + Math.cos(r) * 14, 6 + Math.sin(r) * 3.5, '#ffea78');
    }
    for (const [fx, fy] of [[6, 22], [45, 18], [8, 37]] as const) {
      buf.fillPoly([[fx, fy - 4], [fx + 3, fy + 1], [fx, fy + 3], [fx - 3, fy + 1]], ditherRamp(['#fff488', '#fc8828', '#d82438'], (_, y) => (y - fy + 4) / 8, 0.4));
    }
  }

  // マント・後ろ髪（ポニーテール・鬣・ロングをキャラクターごとに描き分け）
  if (['wolf_lord', 'valkyrie', 'necro_emp', 'dark_robe', 'inquisitor'].includes(spec.outfit)) {
    const cape = [[cx - 6, bodyY - 2], [4, bodyY + 14], [14, bodyY + 16], [cx + 2, bodyY + 5]] as Pt[];
    buf.fillPoly(cape, spec.outfit === 'valkyrie' ? priRamp : secRamp);
    buf.stroke(cape, INK, 1, true);
  }
  if (spec.hairBack === 'ponytail_r' || spec.hairBack === 'ponytail_l') {
    const pt = path().move(cx - 7, headY - 10).cubic(cx - 18, headY - 16, cx - 22, headY + 2, cx - 17, bodyY + 6).line(cx - 8, headY + 2).pts;
    buf.fillPoly(pt, hairRamp);
    buf.stroke(pt, mixHex(hS, INK, 0.65), 1, true);
  } else if (spec.hairBack === 'mane' || spec.hairBack === 'wild') {
    const mn = [[cx - 7, headY - 12], [cx - 18, headY - 10], [cx - 13, headY - 2], [cx - 19, headY + 5], [cx - 12, headY + 10], [cx - 16, bodyY + 6], [cx - 5, bodyY + 3]] as Pt[];
    buf.fillPoly(mn, hairRamp);
    buf.stroke(mn, mixHex(hS, INK, 0.65), 1, true);
  } else if (spec.hairBack === 'long' || spec.hairBack === 'wavy') {
    const bh = path().move(cx - 8, headY - 6).quad(cx - 17, headY + 6, cx - 14, bodyY + 10).line(cx - 3, bodyY + 5).pts;
    buf.fillPoly(bh, hairRamp);
    buf.stroke(bh, mixHex(hS, INK, 0.65), 1, true);
  }

  // 2. 脚・ブーツ（前後に開いた力強い戦国スタンス）
  const bootCol = isF && spec.outfit === 'miko' ? '#e63244' : '#241a2c';
  buf.fillRect(cx - 7, legY, 5, 7, isF && spec.outfit === 'kunoichi' ? sk : priDark);
  buf.fillRect(cx - 8, legY + 4, 6, 4, bootCol);
  buf.fillRect(cx + 2, legY, 5, 7, isF && spec.outfit === 'kunoichi' ? sk : pri);
  buf.fillRect(cx + 2, legY + 4, 7, 4, bootCol);

  // 3. 胴体・衣装（男女の体格・大悪司テイストの衣装差）
  if (spec.outfit === 'kunoichi') {
    const torso = [[cx - 5, bodyY - 2], [cx + 6, bodyY - 2], [cx + 7, legY + 1], [cx - 6, legY + 1]] as Pt[];
    buf.fillPoly(torso, priRamp);
    buf.fillPoly([[cx, bodyY - 1], [cx + 4, bodyY - 1], [cx + 2, bodyY + 5]], skL);
    buf.fillRect(cx - 5, bodyY + 5, 11, 2, sec);
    const scarf = [[cx - 6, bodyY - 3], [cx + 7, bodyY - 2], [cx - 15, bodyY + 4], [cx - 13, bodyY + 8]] as Pt[];
    buf.fillPoly(scarf, secRamp);
  } else if (spec.outfit === 'miko') {
    buf.fillPoly([[cx - 7, bodyY - 2], [cx + 7, bodyY - 2], [cx + 9, bodyY + 6], [cx - 9, bodyY + 6]], '#fcfaf5');
    buf.fillPoly([[cx - 7, bodyY + 5], [cx + 8, bodyY + 5], [cx + 9, legY + 3], [cx - 8, legY + 3]], secRamp);
    buf.fillOval(cx + 2, bodyY + 4, 2, 2, '#f6c648');
  } else if (spec.outfit === 'evening_dress') {
    buf.fillPoly([[cx - 5, bodyY - 2], [cx + 6, bodyY - 2], [cx + 6, bodyY + 2], [cx - 5, bodyY + 2]], skL);
    const gown = [[cx - 6, bodyY + 1], [cx + 7, bodyY + 1], [cx + 10, legY + 5], [cx - 9, legY + 5]] as Pt[];
    buf.fillPoly(gown, priRamp);
    buf.line(cx - 6, bodyY + 1, cx + 7, bodyY + 1, '#f6c648', 1);
  } else if (spec.outfit === 'beast_bare') {
    const torso = [[cx - 9, bodyY - 3], [cx + 9, bodyY - 3], [cx + 7, legY + 1], [cx - 7, legY + 1]] as Pt[];
    buf.fillPoly(torso, ditherRamp([skL, sk, skS], (_, y) => (y - bodyY) / 14, 0.4));
    buf.line(cx - 3, bodyY + 1, cx + 4, bodyY + 7, '#8c1e2c', 1);
    buf.fillRect(cx - 7, legY - 2, 14, 3, '#f6c648');
  } else if (['valkyrie', 'heavy_plate', 'necro_emp'].includes(spec.outfit)) {
    const torso = [[cx - 7, bodyY - 2], [cx + 8, bodyY - 2], [cx + 9, legY + 1], [cx - 8, legY + 1]] as Pt[];
    buf.fillPoly(torso, steelRamp);
    buf.fillPoly([[cx - 4, bodyY + 5], [cx + 6, bodyY + 5], [cx + 8, legY + 2], [cx - 6, legY + 2]], priRamp);
    buf.fillOval(cx - 7, bodyY, 4, 3.5, steelRamp);
    buf.line(cx - 6, bodyY - 1, cx + 7, bodyY - 1, '#f6c648', 1);
  } else {
    const torso = [[cx - 7, bodyY - 2], [cx + 7, bodyY - 2], [cx + 9, legY + 2], [cx - 8, legY + 2]] as Pt[];
    buf.fillPoly(torso, priRamp);
    buf.fillPoly([[cx - 2, bodyY - 2], [cx + 4, bodyY - 2], [cx + 4, legY + 1], [cx - 2, legY + 1]], secRamp);
    if (spec.outfit === 'wolf_lord') {
      buf.fillOval(cx - 5, bodyY - 2, 5, 3, '#fcfaf5');
      buf.fillOval(cx + 5, bodyY - 2, 4, 3, '#fcfaf5');
    }
  }
  // 前腕と拳（武器を握る右手＋添える左手）
  buf.fillRect(cx - 10, bodyY + 1, 4, 6, priDark);
  buf.fillOval(cx - 8, bodyY + 7, 2.2, 2.2, sk);
  buf.fillRect(cx + 6, bodyY + 1, 5, 5, pri);
  buf.fillOval(cx + 10, bodyY + 5, 2.3, 2.3, sk);

  // 4. 大きな2.2頭身アニメ顔（右向き3/4顔：耳＋シャープな顎＋濃い織音調表情！）
  if (spec.jaw !== 'skull') {
    buf.fillOval(cx - 9, headY + 2, 2.2, 3, skS);
  }
  const facePts = path()
    .move(cx - 9, headY - 8)
    .line(cx + 9, headY - 8)
    .line(cx + 10, headY + 3)
    .quad(cx + 8, headY + 10, cx + 3, headY + 11)
    .quad(cx - 6, headY + 10, cx - 9, headY + 3).pts;
  buf.fillPoly(facePts, ditherRamp([skL, sk, skS], (x) => (cx + 8 - x) / 20, 0.42));
  buf.stroke(facePts, SKIN_LINE, 1, true);

  // 右向き3/4の目（手前左目 cx-1、奥右目 cx+6）
  if (spec.eye === 'skull') {
    buf.fillRect(cx - 3, headY - 1, 4, 4, INK);
    buf.fillRect(cx + 4, headY - 1, 3, 4, INK);
    buf.set(cx - 1, headY, '#ff3848'); buf.set(cx - 1, headY + 1, '#ffee78');
    buf.set(cx + 5, headY, '#ff3848');
    buf.fillRect(cx - 1, headY + 6, 8, 3, '#fcf8ee');
    buf.line(cx - 1, headY + 7, cx + 7, headY + 7, INK, 1);
  } else {
    const eh = isF ? 5 : 3;
    // 手前目（大きく多層虹彩）
    buf.fillRect(cx - 4, headY - 1, 5, eh, '#fcfaf5');
    buf.fillRect(cx - 3, headY - 1, 4, Math.ceil(eh * 0.5), spec.iris[0]);
    buf.fillRect(cx - 3, headY + Math.floor(eh * 0.4), 4, Math.ceil(eh * 0.6), spec.iris[1]);
    if (isF) buf.line(cx - 2, headY + eh - 2, cx, headY + eh - 2, spec.iris[2], 1);
    buf.set(cx - 1, headY + 1, INK);
    buf.set(cx - 3, headY - 1, '#ffffff');
    buf.line(cx - 5, headY - 2, cx + 1, headY - 1, INK, 1.6);

    // 奥目
    buf.fillRect(cx + 4, headY - 1, 4, eh, '#fcfaf5');
    buf.fillRect(cx + 5, headY - 1, 3, Math.ceil(eh * 0.5), spec.iris[0]);
    buf.fillRect(cx + 5, headY + Math.floor(eh * 0.4), 3, Math.ceil(eh * 0.6), spec.iris[1]);
    buf.set(cx + 5, headY - 1, '#ffffff');
    buf.line(cx + 4, headY - 2, cx + 8, headY - 1, INK, 1.6);

    // 眉（怒り眉・太眉・美少女アーチ眉）
    const angry = ['angry', 'fierce', 'thick'].includes(spec.brow);
    buf.line(cx - 4, headY - (angry ? 5 : 4), cx + 1, headY - (angry ? 3 : 4), INK, spec.brow === 'thick' ? 1.8 : 1.1);
    buf.line(cx + 4, headY - (angry ? 3 : 4), cx + 8, headY - (angry ? 5 : 4), INK, spec.brow === 'thick' ? 1.8 : 1.1);

    if (spec.blush) {
      buf.set(cx - 4, headY + 5, '#f2788c'); buf.set(cx - 3, headY + 5, '#f2788c');
      buf.set(cx + 7, headY + 5, '#f2788c');
    }
    if (spec.mouth === 'wicked_grin' || spec.mouth === 'mad_teeth') {
      buf.fillRect(cx, headY + 6, 6, 2, '#ffffff');
      buf.line(cx - 1, headY + 5, cx + 6, headY + 6, INK, 1);
    } else if (spec.mouth === 'cigar_grin') {
      buf.fillRect(cx, headY + 6, 5, 2, '#ffffff');
      buf.fillRect(cx + 5, headY + 5, 8, 2, '#7a4824');
      buf.set(cx + 13, headY + 5, '#ffea78');
    } else if (spec.mouth === 'roar') {
      buf.fillRect(cx, headY + 5, 6, 4, '#7c1422');
      buf.set(cx + 1, headY + 5, '#ffffff'); buf.set(cx + 5, headY + 5, '#ffffff');
    } else if (spec.mouth === 'stern_beard') {
      // 頬を残した彫りの深い白髭＋ハの字口髭（マスクに見えない立体造形）
      const beard = [[cx - 6, headY + 6], [cx + 8, headY + 6], [cx + 7, headY + 13], [cx + 2, headY + 16], [cx - 5, headY + 12]] as Pt[];
      buf.fillPoly(beard, ditherRamp([hB, hS], (_, y) => (y - headY - 5) / 11, 0.4));
      buf.stroke(beard, mixHex(hS, INK, 0.65), 1, true);
      buf.line(cx - 2, headY + 6, cx + 6, headY + 6, hL, 1.4);
      buf.line(cx, headY + 8, cx + 5, headY + 8, INK, 1);
    } else if (spec.mouth === 'masked') {
      buf.fillRect(cx - 8, headY + 3, 18, 8, priDark);
      buf.line(cx - 8, headY + 3, cx + 9, headY + 3, INK, 1);
    } else {
      buf.line(cx + 2, headY + 7, cx + (isF ? 4 : 5), headY + 7, isF ? '#d83850' : SKIN_LINE, 1);
    }
  }

  // 5. 前髪と頭飾り（キャラごとの個性的なシルエットを描き分け！）
  if (spec.jaw !== 'skull') {
    const hairLine = mixHex(hS, INK, 0.68);
    if (spec.bangs === 'veteran_band') {
      buf.fillPoly([[cx - 10, headY - 7], [cx - 9, headY - 13], [cx - 3, headY - 15], [cx + 3, headY - 15], [cx + 9, headY - 13], [cx + 10, headY - 7]], hairRamp);
      buf.fillRect(cx - 10, headY - 8, 20, 3, sec);
      buf.line(cx - 10, headY - 8, cx - 16, headY - 10, sec, 1.6);
    } else if (spec.bangs === 'spiky_outlaw' || spec.bangs === 'wild_mane') {
      // ノア・オズワルド・ミレイユ・ザンガのツンツン逆立ちアニメヘア！
      const spiky = path()
        .move(cx - 10, headY + 3)
        .line(cx - 14, headY - 6)
        .line(cx - 9, headY - 10)
        .line(cx - 11, headY - 17)
        .line(cx - 4, headY - 13)
        .line(cx, headY - 19)
        .line(cx + 4, headY - 13)
        .line(cx + 11, headY - 17)
        .line(cx + 9, headY - 10)
        .line(cx + 14, headY - 8)
        .line(cx + 10, headY - 3)
        .line(cx + 7, headY - 6)
        .line(cx + 3, headY - 3)
        .line(cx, headY - 7)
        .line(cx - 4, headY - 3)
        .line(cx - 7, headY - 6).pts;
      buf.fillPoly(spiky, hairRamp);
      buf.line(cx - 5, headY - 11, cx + 5, headY - 11, hL, 1.2);
      buf.stroke(spiky, hairLine, 1, true);
    } else if (spec.bangs === 'one_eye') {
      // メルキオールの片目隠れ長前髪
      const oneEye = path()
        .move(cx - 11, headY + 7)
        .quad(cx - 12, headY - 14, cx, headY - 16)
        .quad(cx + 11, headY - 15, cx + 11, headY + 4)
        .line(cx + 3, headY + 5)
        .line(cx + 2, headY - 6)
        .line(cx - 5, headY - 5)
        .line(cx - 8, headY + 5).pts;
      buf.fillPoly(oneEye, hairRamp);
      buf.line(cx - 5, headY - 11, cx + 5, headY - 10, hL, 1.2);
      buf.stroke(oneEye, hairLine, 1, true);
    } else if (spec.bangs === 'hime') {
      // コハクのぱっつん姫カット＋長いサイドロック
      const hime = path()
        .move(cx - 11, headY + 10)
        .line(cx - 11, headY - 10)
        .quad(cx, headY - 17, cx + 10, headY - 10)
        .line(cx + 11, headY + 8)
        .line(cx + 8, headY + 8)
        .line(cx + 8, headY - 5)
        .line(cx - 7, headY - 5)
        .line(cx - 7, headY + 10).pts;
      buf.fillPoly(hime, hairRamp);
      buf.line(cx - 6, headY - 10, cx + 6, headY - 10, hL, 1.4);
      buf.stroke(hime, hairLine, 1, true);
    } else {
      const sideLen = isF ? 9 : 4;
      const hairCrown = path()
        .move(cx - 11, headY + sideLen)
        .line(cx - 12, headY - 8)
        .line(cx - 6, headY - 15)
        .line(cx + 2, headY - 16)
        .line(cx + 10, headY - 13)
        .line(cx + 11, headY + (isF ? 6 : -3))
        .line(cx + 8, headY - 6)
        .line(cx + 4, headY - 3)
        .line(cx, headY - 7)
        .line(cx - 4, headY - 3)
        .line(cx - 8, headY - 6).pts;
      buf.fillPoly(hairCrown, hairRamp);
      buf.line(cx - 6, headY - 11, cx + 6, headY - 11, hL, 1.4);
      buf.stroke(hairCrown, hairLine, 1, true);
    }
  }

  // 頭装備
  if (spec.headgear === 'skull_crown') {
    const cr = [[cx - 9, headY - 7], [cx - 11, headY - 16], [cx - 3, headY - 11], [cx + 1, headY - 18], [cx + 5, headY - 11], [cx + 11, headY - 16], [cx + 10, headY - 7]] as Pt[];
    buf.fillPoly(cr, goldRamp); buf.stroke(cr, INK, 1, true);
  } else if (spec.headgear === 'tophat') {
    buf.fillRect(cx - 8, headY - 18, 17, 10, '#1e1420');
    buf.fillRect(cx - 8, headY - 11, 17, 2, '#f6c648');
    buf.fillRect(cx - 12, headY - 9, 25, 2, '#140c16');
  } else if (spec.headgear === 'mitre') {
    const mt = [[cx - 9, headY - 7], [cx - 7, headY - 16], [cx + 1, headY - 19], [cx + 9, headY - 16], [cx + 10, headY - 7]] as Pt[];
    buf.fillPoly(mt, priRamp); buf.fillRect(cx, headY - 17, 3, 9, '#f6c648'); buf.fillRect(cx - 9, headY - 9, 19, 2, '#f6c648');
  } else if (spec.headgear === 'goggles') {
    buf.fillOval(cx - 2, headY - 9, 3.5, 3, '#54dc88');
    buf.fillOval(cx + 5, headY - 9, 3.5, 3, '#54dc88');
  } else if (spec.headgear === 'fox_ears_w' || spec.headgear === 'fox_ears_b' || spec.headgear === 'beast_ears') {
    for (const ex of [cx - 6, cx + 6]) {
      buf.fillPoly([[ex - 4, headY - 10], [ex + (ex < cx ? -3 : 4), headY - 19], [ex + 3, headY - 11]], hairRamp);
      buf.set(ex, headY - 14, '#e8485c');
    }
  } else if (spec.headgear === 'halo_veil') {
    buf.fillPoly([[cx - 11, headY - 9], [cx - 15, headY + 9], [cx - 9, headY + 9], [cx - 8, headY - 8]], '#fcfaf5');
    buf.fillRect(cx - 9, headY - 11, 18, 3, '#fcfaf5');
  } else if (spec.headgear === 'plume_band') {
    buf.fillRect(cx - 9, headY - 8, 18, 2, '#f6c648');
    buf.fillPoly([[cx - 8, headY - 8], [cx - 16, headY - 17], [cx - 5, headY - 12]], '#fc8828');
  } else if (spec.headgear === 'circlet_wings') {
    buf.fillRect(cx - 8, headY - 9, 17, 2, '#f6c648');
    buf.fillPoly([[cx - 9, headY - 8], [cx - 15, headY - 15], [cx - 8, headY - 12]], '#ffffff');
  } else if (spec.headgear === 'moth_pins') {
    buf.fillPoly([[cx - 8, headY - 9], [cx - 15, headY - 16], [cx - 12, headY - 8]], '#c864f8');
    buf.fillPoly([[cx + 8, headY - 9], [cx + 14, headY - 16], [cx + 12, headY - 8]], '#c864f8');
  } else if (spec.headgear === 'kabuto' || spec.headgear === 'open_kabuto') {
    buf.fillPoly([[cx - 10, headY - 6], [cx - 8, headY - 15], [cx + 8, headY - 15], [cx + 10, headY - 6]], steelRamp);
    buf.line(cx + 5, headY - 12, cx + 11, headY - 17, '#f6c648', 1.5);
  } else if (spec.headgear === 'witch_hat') {
    buf.fillPoly([[cx - 13, headY - 7], [cx, headY - 19], [cx + 13, headY - 7]], priRamp);
  } else if (spec.headgear === 'hood') {
    buf.stroke(path().move(cx - 11, headY + 3).quad(cx - 12, headY - 16, cx, headY - 16).quad(cx + 11, headY - 15, cx + 10, headY - 5).pts, pri, 2.2);
  }

  // 6. 大ぶりな戦国武器（全 WeaponId 完全対応）
  drawUnitWeapon(buf, weapon, cx, bodyY, isBoss, sec);

  buf.outline(INK, false);
  return buf;
}

function drawUnitWeapon(buf: PixelBuf, weapon: WeaponId, cx: number, bodyY: number, isBoss: boolean, accent: string) {
  const wx = cx + (isBoss ? 11 : 10);
  const wy = bodyY + 4;
  const steel = ditherRamp(['#ffffff', '#d0dcec', '#687690'], (x) => (x - wx) / 11, 0.3);

  switch (weapon) {
    case 'katana':
    case 'sword': {
      const blade = path().move(wx, wy - 1).quad(wx + 8, wy - 14, wx + 10, wy - 27).quad(wx + 5, wy - 14, wx - 2, wy - 2).pts;
      buf.fillPoly(blade, steel);
      buf.line(wx + 1, wy - 2, wx + 9, wy - 25, '#ffffff', 1);
      buf.fillRect(wx - 3, wy - 2, 6, 2, '#f6c648');
      buf.line(wx - 1, wy, wx - 3, wy + 5, weapon === 'katana' ? '#b82438' : '#5c3824', 2);
      break;
    }
    case 'scythe': {
      // 棺帝ガルドリクの巨大死神大鎌（顔に被らず前方へ大きく弧を描く三日月刃）
      buf.line(wx - 2, wy + 12, wx + 4, wy - 27, '#48405c', 2);
      const blade = path().move(wx + 2, wy - 28).quad(wx + 15, wy - 29, wx + 15, wy - 14).quad(wx + 10, wy - 23, wx + 2, wy - 23).pts;
      buf.fillPoly(blade, steel);
      buf.stroke(blade, INK, 1, true);
      buf.fillOval(wx + 4, wy - 25, 2.2, 2.2, '#f42838');
      break;
    }
    case 'spear': {
      buf.line(wx - 6, wy + 12, wx + 9, wy - 22, '#8c5432', 2);
      const tip = [[wx + 7, wy - 20], [wx + 12, wy - 30], [wx + 11, wy - 18]] as Pt[];
      buf.fillPoly(tip, '#ffffff');
      buf.fillOval(wx + 7, wy - 18, 2.5, 2, '#e83448');
      break;
    }
    case 'shield': {
      buf.line(wx - 16, wy - 1, wx - 19, wy - 14, '#dfe8f6', 2);
      const sh = [[wx - 2, wy - 8], [wx + 10, wy - 8], [wx + 9, wy + 9], [wx + 4, wy + 13], [wx - 2, wy + 9]] as Pt[];
      buf.fillPoly(sh, steel);
      buf.stroke(sh, '#f6c648', 1, true);
      buf.fillOval(wx + 4, wy + 1, 3, 4, accent);
      break;
    }
    case 'bow': {
      const arc = path().move(wx + 1, wy - 14).quad(wx + 11, wy - 2, wx + 1, wy + 10).pts;
      buf.stroke(arc, '#a86c3c', 2);
      buf.line(wx + 1, wy - 13, wx + 1, wy + 9, '#fcfaf5', 1);
      buf.line(wx - 1, wy - 2, wx + 11, wy - 2, '#f6c648', 1);
      break;
    }
    case 'cannon': {
      buf.fillRect(wx - 4, wy - 3, 15, 6, '#505c72');
      buf.fillRect(wx - 7, wy, 7, 4, '#8c5432');
      buf.fillRect(wx + 9, wy - 4, 4, 8, '#f6c648');
      break;
    }
    case 'pistol': {
      buf.fillRect(wx - 1, wy - 3, 11, 4, '#505c72');
      buf.fillRect(wx - 2, wy, 4, 4, '#8c5432');
      buf.fillRect(wx + 8, wy - 4, 3, 4, '#f6c648');
      break;
    }
    case 'kunai': {
      buf.fillPoly([[wx + 1, wy - 1], [wx + 11, wy - 10], [wx + 5, wy + 2]], '#ffffff');
      buf.fillPoly([[wx - 16, wy + 1], [wx - 22, wy - 7], [wx - 13, wy + 3]], '#d0dcec');
      break;
    }
    case 'fan': {
      const fan = [[wx, wy + 2], [wx + 9, wy - 9], [wx + 12, wy + 1]] as Pt[];
      buf.fillPoly(fan, accent);
      buf.stroke([[wx + 9, wy - 9], [wx + 12, wy + 1]], '#f6c648', 1.5);
      break;
    }
    case 'book': {
      buf.fillRect(wx, wy - 6, 9, 10, '#a81c30');
      buf.stroke([[wx, wy - 6], [wx + 9, wy - 6], [wx + 9, wy + 4], [wx, wy + 4]], '#f6c648', 1, true);
      buf.line(wx + 4, wy - 4, wx + 4, wy + 2, '#f6c648', 1);
      break;
    }
    case 'claw': {
      for (const dy of [-3, 0, 3]) buf.line(wx, wy + dy, wx + 10, wy + dy - 3, '#ffffff', 1.2);
      break;
    }
    case 'charm': {
      for (const [ox, oy] of [[3, -10], [8, -3], [4, 4]] as const) {
        buf.fillRect(wx + ox, wy + oy, 4, 6, '#fcfaf5');
        buf.line(wx + ox + 2, wy + oy + 1, wx + ox + 2, wy + oy + 4, '#e63244', 1);
      }
      break;
    }
    case 'none':
      break;
    case 'staff':
    default: {
      buf.line(wx + 2, wy + 12, wx + 5, wy - 19, '#7c4c2c', 2);
      buf.fillOval(wx + 5, wy - 21, 4, 4, '#f6c648');
      buf.fillOval(wx + 5, wy - 21, 2.2, 2.2, accent);
      break;
    }
  }
}

export function resolveUnitVisual(key: string): { specKey: string; weapon: WeaponId; isBoss: boolean } {
  if (Object.hasOwn(LOOKS, key)) {
    const look = LOOKS[key]!;
    return { specKey: key, weapon: look.weapon, isBoss: BOSS_IDS.has(key) };
  }
  const [kind, a, b] = key.split(':');
  const cls = kind === 'mob' ? (b ?? 'sword') : (a ?? 'sword');
  const mob = MOBS[cls] ?? MOBS.sword!;
  return { specKey: `class:${cls}`, weapon: mob.weapon, isBoss: false };
}

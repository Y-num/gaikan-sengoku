/**
 * ドット絵データ。すべて「1文字=1ピクセル」のパレット方式。
 * - 頭・胴は左半分だけを定義し、左右反転で合成する（20x20）
 * - 総大将は 24x24 の専用絵（こちらも左半分のみ）
 * 輪郭線は sprite.ts が自動で付ける。
 */

/** 共通パレット。キャラごとの palette で上書きする */
export const BASE_PALETTE: Record<string, string> = {
  k: '#120e18', s: '#f0c6a0', S: '#c98f6c', h: '#6a4a3a', H: '#43302a', a: '#56708c', A: '#36485e', b: '#c9c2b4', B: '#7d7568',
  m: '#a9b4c2', M: '#687386', g: '#f2c14e', G: '#a87a24', e: '#241a2c', w: '#f4f0e6', W: '#b9b2a6', r: '#d8374a', R: '#8c1f33',
  o: '#f58a2c', y: '#ffe07a', p: '#8a4fbf', P: '#54307c', t: '#8b5e3c', T: '#5a3a26',
};

export const HEADS: Record<string, string[]> = {
  short: ['.......', '...hhhh', '..hhhhh', '.hhhhhh', '.hhhhhh', '.hhshsh', '.hssess', '.Hssess', '..sssss', '...SSSS'],
  long: ['.......', '...hhhh', '..hhhhh', '.hhhhhh', '.hhhhhh', 'hhhshsh', 'hhssess', 'hhssess', 'hhsssss', 'hH.SSSS'],
  hood: ['.......', '...aaaa', '..aaaaa', '.aaaaaa', '.aaAAAA', '.aAhhhh', '.aAsess', '.aAsess', '.aabbbb', '..aabbb'],
  helm: ['......r', '...mmmr', '..mmmmm', '.mmmmmw', '.mmmmmw', '.mMMMMM', '.mMeekk', '.mMMMMk', '.mmmmMk', '..MMMMM'],
  openhelm: ['.g.....', '.gg.mmm', '..gmmmm', '.mmmmmm', '.mMMMMg', '.mMhshs', '.mMsess', '.mMsess', '..Mssss', '...SSSS'],
  fox: ['.hh....', '.hrh...', '.hrrhhh', '.hhhhhh', 'hhhhhhh', 'hhhshsh', 'hhssess', 'hhssess', 'hhsssss', 'hH.SSSS'],
  beard: ['.......', '...hhhh', '..hhsss', '.hhssss', '.hsssss', '.hhhshs', '.hssess', '.hhssss', '.hhhhhh', '..hhhhh'],
  tophat: ['...aaaa', '...aaaa', '...aaaa', '...rrrr', '.aaaaaa', '..hhshh', '..hsess', '..Hsess', '..hhhhh', '...SSSS'],
  witch: ['.....aa', '....aaa', '...aaaa', '..bbbbb', 'aaaaaaa', '.hhhshs', '.hhsess', '.hhsess', '.hhssss', '.hHSSSS'],
  goggle: ['.h...h.', '.hh.hhh', '..hhhhh', '.hhhhhh', '.Mggyyg', '.hMggsM', '.hssess', '.Hssess', '..sssss', '...SSSS'],
  mitre: ['......g', '....aag', '...aaag', '...aagg', '..aaaag', '..ggggg', '..Hsess', '..Hsess', '..sssss', '...SSSS'],
  plume: ['....rr.', '...rroo', '..hhhhh', '.hhhhhh', '.gggggg', 'hhhshsh', 'hhssess', 'hhssess', 'hhsssss', 'h..SSSS'],
  skull: ['.......', '...wwww', '..wwwww', '.wwwwww', '.wwwwww', '.wwkkww', '.wwkekw', '.Wwkkwk', '..wwwww', '...wWwW'],
  crow: ['.......', '...hhhh', '.hhhhhh', '..hhhhh', '.hhhhhh', '.hhhhsh', '.hhhess', '.Hkkkkk', '..kkkkk', '...kkkk'],
};

export const BODIES: Record<string, string[]> = {
  armor: ['..mmmmm', '.mmMmmm', 'mmMmmmg', 'mMMmmmg', 'sMMmMMM', 's.aaaab', '..aaAab', '..MMM..', '..MMM..'],
  light: ['...aaaa', '..aaaab', '.aaaaab', '.aAaaab', '.s.bbbb', '.s.aaaa', '...AAA.', '...AAA.', '...BBB.'],
  robe: ['...aaaa', '..aaaab', '.aaAaab', '.aaAaab', '.asAaab', '..aAaab', '..aaaab', '.aaAaab', '.AAAAAB'],
  coat: ['..aaabw', '.aaaabw', '.aaAabw', '.aAAabg', '.aAaabw', '.saaabg', '..aaAbb', '..aaBB.', '...BBB.'],
  fur: ['.wwwwww', 'wwwwwww', '.wWaaaW', '.saAaaa', '.ssAaaa', '..sbbbb', '...aaaa', '...sss.', '...www.'],
};

export interface Overlay { x: number; y: number; rows: string[] }
export const WEAPONS: Record<string, Overlay[]> = {
  none: [],
  sword: [{ x: 15, y: 4, rows: ['..w', '.ww', '.wm', '.wm', '.wm', '.wm', '.wm', '.wm', 'ggg', '.t.', '.g.'] }],
  bigsword: [{ x: 15, y: 1, rows: ['.ww.', '.wwm', '.wwm', '.wwm', '.wwm', '.wwm', '.wwm', '.wwm', '.wwm', '.wwm', 'gggg', '..t.', '..t.', '..g.'] }],
  shield: [
    { x: 0, y: 9, rows: ['mmmmmm', 'maggam', 'mgaagm', 'mgaagm', 'magagm', 'maggam', '.maam.', '..mm..'] },
    { x: 16, y: 8, rows: ['mm.', 'mmm', 'mm.', 't..', 't..', 't..', 't..'] },
  ],
  spear: [{ x: 15, y: 0, rows: ['..w.', '.ww.', '.wwm', '..r.', '..t.', '..t.', '..t.', '..t.', '..t.', '..t.', '..t.', '..t.', '..t.', '..t.', '..t.', '..t.', '..t.', '..T.'] }],
  bow: [{ x: 15, y: 5, rows: ['tt..', 'wtt.', 'w.tt', 'w..t', 'w..t', 'w..t', 'w..t', 'w.tt', 'wtt.', 'tt..'] }],
  staff: [{ x: 15, y: 3, rows: ['.r..', 'rwr.', '.r..', 'gtg.', '.t..', '.t..', '.t..', '.t..', '.t..', '.t..', '.t..', '.t..', '.t..', '.T..'] }],
  daggers: [
    { x: 1, y: 11, rows: ['w..', 'wm.', '.wm', '.gg', '..t'] },
    { x: 16, y: 11, rows: ['..w', '.mw', 'mw.', 'gg.', 't..'] },
  ],
  gun: [{ x: 8, y: 13, rows: ['.......mmmm', 'ttMMMMMMMMk', 'tttt.g.....', 'tt.........'] }],
  claws: [
    { x: 0, y: 14, rows: ['.ss.', 'wsww', 'w.w.'] },
    { x: 16, y: 14, rows: ['.ss.', 'wwsw', '.w.w'] },
  ],
  tome: [{ x: 14, y: 11, rows: ['rrrrr', 'rwgwr', 'rwwwr', 'rrrrr'] }],
  fan: [{ x: 14, y: 8, rows: ['..r.r', '.rrrr', 'rrryr', '.ryr.', '..t..', '..t..'] }],
  scythe: [{ x: 14, y: 2, rows: ['mmmm.', '.wwmt', '...mt', '....t', '....t', '....t', '....t', '....t', '....t', '....t', '....t', '....t', '....t'] }],
};

/** 総大将の 24x24 専用絵（左12列） */
export const BOSSES: Record<string, string[]> = {
  coffinlord: [
    '........g..g', '.......gg.gg', '.......ggggr', '......mmmmmm', '.....mmmmmmm', '.....mwwwwww', '.....mwwwwww', '.....mwkkkww',
    '.....mwkrkww', '......wwkwwk', '..mm..wwwwww', '.mmmm..kwkwk', 'mmwmmm.WwWwW', 'mmmmmmMMMMMg', 'mMMMmMaaaagg', '.MMM.Maaaagr',
    '.mmm.Maaaagg', '.mmm.MMaaaag', '.www.mmmmmmm', '.w.w.aaAaaaA', '.....aaAaaaA', '....aaAAaaaA', '....aaAaaaAA', '...AAAAAAAAA',
  ],
  saint: [
    '.....y..yyyy', '...oo.yy....', '..oy.y......', '..o..y.wwwww', '.oy...wwwwww', '.o...wwwgggg', '.oy.wwwhhhhh', '..o.wwhhhshs',
    '.oy.wwhsssss', '.o..wwhssess', '..o.wwhssess', '...owwhsssss', '....wwwwSSSS', '...wwwwwaaag', '..wwWwwaaagg', '..wWWwwaaaag',
    '.owWsswaaaaa', 'oyo.sswwaaaa', '.o...wwwwaaa', '.....wwWwaaa', '....wwwWwwaa', '....wwWwwwaa', '...wwwWwwwwa', '...WWWWWWWWA',
  ],
  mothlady: [
    '...p.....h..', '....p....h..', '.....p..hhhh', 'pp....hhhhhh', 'pppp..hhhhhh', 'pgppp.hhhhsh', 'pggppphhssss', 'ppgPpphhsess',
    '.ppPPphhsess', '.pppPPhhssrs', '..ppPPhhSSSS', '.pppPp.ssssg', 'ppgPp.sAaaag', 'pggPp.sAaaaa', 'pgpPp.s.aaaa', '.ppP..s.gggg',
    '..pp...saaaA', '.......aaaaA', '......aaAaaA', '......aaAaaA', '.....aaaAaaa', '.....aaAaaaa', '....aaaAaaaa', '....AAAAAAAA',
  ],
  beastking: [
    '..hh........', '.hsh.hhhhhhh', '.hshhhhhhhhh', '.hhhhhhhhhhh', 'hhhhhhhhhhhh', 'hhhhhsssssss', 'hhhhskksssss', 'hhhhsyesssss',
    'hhhhsssssskk', 'hhhhhsswwwkk', '.hhhhswkwkwk', '.hhhhhsssrrr', '..hhhhhhhhhh', '.sshhhhhhhhh', 'sssshhhhhhhh', 'ssSsssshhhhh',
    'sssSssssssSs', '.sss.sssssSs', '.sss.bbbbbbg', 'wssw.aaaaaag', 'w.w.waaaaaaa', '.....sssss..', '.....ssss...', '....wsssw...',
  ],
};

export interface SpriteSpec {
  boss?: string; head?: string; body?: string; weapon?: string; pal: Record<string, string>;
}

/** 名前付き武将の見た目 */
export const CHARACTER_SPRITES: Record<string, SpriteSpec> = {
  noa: { head: 'short', body: 'coat', weapon: 'sword', pal: { h: '#c9d3de', H: '#8693a3', a: '#3d5470', A: '#26374d', b: '#9fb4c8', B: '#2a2a38', e: '#c8323c' } },
  garm: { head: 'beard', body: 'armor', weapon: 'shield', pal: { h: '#d9d9d2', H: '#a5a59c', a: '#4a6078', A: '#31435a', b: '#9fb4c8', m: '#8f9db0' } },
  tsubame: { head: 'hood', body: 'light', weapon: 'daggers', pal: { a: '#33324e', A: '#201f36', b: '#c8323c', B: '#7d2026', h: '#1d1a2c', e: '#49c0b6' } },
  melchi: { head: 'witch', body: 'robe', weapon: 'staff', pal: { h: '#7a5fa8', H: '#4f3c78', a: '#2d2440', A: '#1c162b', b: '#b48cf0', B: '#6a4fa0', r: '#4fd0c0', e: '#7a2fd0' } },
  gardrik: { boss: 'coffinlord', pal: { a: '#42366e', A: '#2a2148', m: '#7a7f96', M: '#474b60' } },
  brunna: { head: 'openhelm', body: 'armor', weapon: 'shield', pal: { h: '#e8d08a', H: '#b39a55', a: '#5a4a94', A: '#3b2f68', b: '#c7bbee', m: '#b9c2d4', M: '#6c7590', e: '#3557a8' } },
  oswald: { head: 'goggle', body: 'coat', weapon: 'gun', pal: { h: '#e07b39', H: '#9c4e1f', a: '#6b5a48', A: '#483b2e', b: '#d8c9a8', B: '#3a3040' } },
  ignacia: { boss: 'saint', pal: { h: '#ffb35c', H: '#d9772c', a: '#c8323c', A: '#7d2026', e: '#e0584a' } },
  balthazar: { head: 'mitre', body: 'robe', weapon: 'tome', pal: { a: '#8c1f33', A: '#5a1322', b: '#f2c14e', B: '#a87a24', H: '#555', s: '#d9b79c', S: '#a5806a' } },
  mireille: { head: 'plume', body: 'armor', weapon: 'spear', pal: { h: '#d8374a', H: '#8c1f33', a: '#c8323c', A: '#7d2026', b: '#f2c14e', m: '#e3c08e', M: '#9a7444', r: '#f58a2c', e: '#7a2b10' } },
  violetta: { boss: 'mothlady', pal: { h: '#3a1f4f', H: '#241233', a: '#6b2a6e', A: '#431846', p: '#c78adf', P: '#7b4a9c', e: '#7a2fd0' } },
  crow: { head: 'crow', body: 'light', weapon: 'daggers', pal: { h: '#23212e', H: '#15131d', a: '#2b2a3a', A: '#1a1926', b: '#75501a', B: '#3a2a16', e: '#e9b44c' } },
  bruno: { head: 'tophat', body: 'coat', weapon: 'gun', pal: { h: '#4a3226', H: '#33221a', a: '#5e2b2b', A: '#3f1a1a', b: '#d9a13b', B: '#2a2020', r: '#d9a13b', s: '#e0ac86', S: '#b07c5c' } },
  zanga: { boss: 'beastking', pal: { h: '#2f7f8c', H: '#1f5b63', s: '#c9925e', S: '#94643a', a: '#1f5b50', A: '#133d36', b: '#8b5e3c' } },
  kohaku: { head: 'fox', body: 'robe', weapon: 'fan', pal: { h: '#f4f0e6', H: '#c8c0b2', a: '#f4f0e6', A: '#c8c0b2', b: '#d8374a', B: '#d8374a', r: '#e05a6a', e: '#d99a1b' } },
  shigure: { head: 'fox', body: 'fur', weapon: 'bow', pal: { h: '#4a6f8f', H: '#304c66', a: '#2f6b5d', A: '#1d463c', b: '#8b5e3c', w: '#cfd8d4', W: '#98a5a0', r: '#304c66', e: '#1f7a5b' } },
};

/** 一般兵の見た目（色は勢力色で上書きされる） */
export const CLASS_SPRITES: Record<string, Omit<SpriteSpec, 'pal'>> = {
  guard: { head: 'helm', body: 'armor', weapon: 'shield' },
  sword: { head: 'openhelm', body: 'light', weapon: 'sword' },
  lancer: { head: 'helm', body: 'light', weapon: 'spear' },
  archer: { head: 'hood', body: 'light', weapon: 'bow' },
  mage: { head: 'witch', body: 'robe', weapon: 'staff' },
  rogue: { head: 'hood', body: 'light', weapon: 'daggers' },
  priest: { head: 'mitre', body: 'robe', weapon: 'staff' },
  beast: { head: 'fox', body: 'fur', weapon: 'claws' },
  gunner: { head: 'goggle', body: 'coat', weapon: 'gun' },
};
/** 帝国兵は骸骨にする等、勢力固有の頭部差し替え */
export const FACTION_HEADS: Record<string, Partial<Record<string, string>>> = {
  coffin: { sword: 'skull', archer: 'skull', lancer: 'skull', gunner: 'skull', beast: 'skull' },
  fang: { sword: 'fox', archer: 'fox', lancer: 'fox', rogue: 'fox' },
};

/* ───── マップ用 ───── */
export const BASE_ICONS: Record<string, string[]> = {
  fort: ['t......t', 'tt....tt', 'tWWWWWWW', 'tWwwWWWW', '.WWWWWkk', '.WWkWWkk', '.WWWWWkk', 'tttttttt'],
  ferry: ['......t.', '......tw', '.....wtw', '....wwtw', '......t.', 'tttttttt', '.TTTTTTT', '..a..a..'],
  port: ['...g....', '..aaa...', '.aaaaa.g', '.wywywaa', '.wwwwaaa', 'wywywwyw', 'wwwwwwkk', 'TTTTTTTT'],
  cathedral: ['.......o', '.......y', '......aa', '..o..aaa', '..a..awa', '.aaaawww', '.awawwrr', 'awwwwwrr'],
  castle: ['......pP', '.P...PPP', '.P..PPPP', 'PPP.PkPP', 'PkPPPPPP', 'PPPPPPkk', 'PkPPPkrr', 'PPPPPkrr'],
  mine: ['....WWWW', '...WWWWW', '..WwWWWW', '.WWWkkkk', '.WWtkkkk', 'WWWtkkkk', 'WwWtkkTT', 'WWWtkkkk'],
  gate: ['tt......', 'tTt....r', 'tTtaaaaa', 'tTtAAAAA', 'tTt.kkkk', 'tTttkkkk', 'tTttkTkT', 'tTttkTkT'],
  forest: ['....aaaa', '..aaaaaa', '.aaAaaaA', '.aAaaaaa', '..AaAaaA', '.....ttt', '.y...tkk', '.t..ttkk'],
};

/** 1文字=12x12タイル。g:草 f:森 m:山 w:水 a:灰地 s:沼 r:赤土 l:溶岩 n:黒土 */
export const MAP_TILES = [
  'wwwwfffffmmnnnn',
  'wwwgffffffmmnnn',
  'wwggfffffmmnnnn',
  'wwgggfggmmmnnmn',
  'wwwggggsaammnmm',
  'wwggssssgaamrrm',
  'wggsssggggmrrrr',
  'mggggsgggrrrlrr',
  'mgggggggrrmrrrl',
  'mmgggggmrrrmrrr',
];

export const TILE_COLORS: Record<string, [string, string, string]> = {
  g: ['#3c4a37', '#445440', '#33402f'], f: ['#264036', '#2d4b3e', '#1f352d'], m: ['#4b4754', '#565261', '#3d3a46'],
  w: ['#23344f', '#2a3e5e', '#1d2b42'], a: ['#5a5560', '#645f6b', '#4d4952'], s: ['#3a4448', '#435055', '#2f383c'],
  r: ['#6a3c30', '#774537', '#583027'], l: ['#c2481f', '#ec7a2d', '#8c2c14'], n: ['#2c2838', '#353044', '#24202e'],
};

export const TILE_DECOR: Record<string, string[]> = {
  f: ['....TT......', '...TTTT.....', '..TTTTTT.TT.', '...tTTt.TTTT', '..TTTTTTTTTT', '....kk..tTTt', '....kk...kk.', '............'],
  m: ['.....W......', '....WWM.....', '...WWMMM....', '..WMMMMKK.W.', '.MMMMKMMKWWM', 'MMMKMMMMKKMM', 'MKMMMMKMMMMK', '............'],
  w: ['............', '..~~........', '.~..~~......', '............', '.......~~...', '......~..~~.', '............', '............'],
  s: ['............', '...i........', '..ii.i...~~.', '..i.ii......', '.~~~~~..i...', '.......ii.i.', '........~~~.', '............'],
  a: ['............', '..W.........', '.WwW...W....', '........W...', '......WwwW..', '............', '...W........', '............'],
};

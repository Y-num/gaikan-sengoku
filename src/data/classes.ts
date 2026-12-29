import type { ClassId, FxKind } from '../core/types';

export interface ClassDef {
  id: ClassId; name: string; mob: Record<string, string>;
  atk: number; def: number; mag: number; spd: number;
  style: 'melee' | 'ranged' | 'magic'; row: 'front' | 'back'; fx: FxKind; skills: string[];
  /** 後衛への近接攻撃が可能 */
  flank?: boolean;
}

export const CLASSES: Record<ClassId, ClassDef> = {
  guard: { id: 'guard', name: '盾兵', mob: { wolf: '灰狼盾隊', coffin: '棺盾兵', crimson: '贖罪盾兵', banquet: '用心棒', fang: '甲羅武者' },
    atk: 9, def: 15, mag: 2, spd: 5, style: 'melee', row: 'front', fx: 'slash', skills: ['taunt'] },
  sword: { id: 'sword', name: '剣士', mob: { wolf: '灰狼剣隊', coffin: '死剣兵', crimson: '聖剣兵', banquet: '傭兵剣士', fang: '牙剣士' },
    atk: 14, def: 9, mag: 3, spd: 9, style: 'melee', row: 'front', fx: 'slash', skills: ['heavy'] },
  lancer: { id: 'lancer', name: '槍兵', mob: { wolf: '灰狼槍隊', coffin: '骨槍兵', crimson: '火槍兵', banquet: '港湾槍兵', fang: '角槍兵' },
    atk: 13, def: 10, mag: 2, spd: 8, style: 'melee', row: 'front', fx: 'pierce', skills: ['pierce'] },
  archer: { id: 'archer', name: '弓兵', mob: { wolf: '灰狼弓隊', coffin: '骸骨弓兵', crimson: '火矢兵', banquet: '弩使い', fang: '森弓兵' },
    atk: 12, def: 6, mag: 3, spd: 10, style: 'ranged', row: 'back', fx: 'arrow', skills: ['snipe'] },
  mage: { id: 'mage', name: '術師', mob: { wolf: '灰血術師', coffin: '死霊術師', crimson: '焔術師', banquet: '呪詛屋', fang: '精霊使い' },
    atk: 4, def: 5, mag: 14, spd: 7, style: 'magic', row: 'back', fx: 'dark', skills: ['firestorm'] },
  rogue: { id: 'rogue', name: '忍び', mob: { wolf: '灰狼忍び', coffin: '影骸', crimson: '密偵', banquet: '暗殺者', fang: '黒豹' },
    atk: 12, def: 6, mag: 4, spd: 14, style: 'melee', row: 'back', fx: 'slash', skills: ['venom'], flank: true },
  priest: { id: 'priest', name: '癒し手', mob: { wolf: '従軍医', coffin: '縫合師', crimson: '聖火司祭', banquet: '闇医者', fang: '薬師' },
    atk: 5, def: 7, mag: 10, spd: 6, style: 'magic', row: 'back', fx: 'holy', skills: ['heal'] },
  beast: { id: 'beast', name: '獣戦士', mob: { wolf: '灰狼獣隊', coffin: '屍獣', crimson: '焼獣', banquet: '闘獣', fang: '蒼牙戦士' },
    atk: 15, def: 8, mag: 2, spd: 11, style: 'melee', row: 'front', fx: 'claw', skills: ['rampage'] },
  gunner: { id: 'gunner', name: '銃砲兵', mob: { wolf: '灰狼砲隊', coffin: '棺砲兵', crimson: '炸薬兵', banquet: '海賊砲手', fang: '投石兵' },
    atk: 15, def: 6, mag: 2, spd: 4, style: 'ranged', row: 'back', fx: 'shot', skills: ['cannon'] },
};

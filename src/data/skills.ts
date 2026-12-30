import type { FxKind, StatusKey } from '../core/types';

export interface SkillDef {
  id: string; name: string; desc: string; cd: number;
  kind: 'damage' | 'heal' | 'support' | 'debuff';
  target: 'enemy' | 'enemyAll' | 'enemyFront' | 'enemyBack' | 'ally' | 'allyAll' | 'self';
  power?: number; magic?: boolean; pierceRow?: boolean;
  status?: { key: StatusKey; turns: number; chance?: number };
  drain?: number; fx: FxKind; style: 'melee' | 'ranged' | 'magic' | 'self';
}

const S = (d: SkillDef) => d;
const list: SkillDef[] = [
  // 汎用
  S({ id: 'taunt', name: '挑発', desc: '2ターン敵の攻撃を引きつけ防御上昇', cd: 3, kind: 'support', target: 'self', status: { key: 'taunt', turns: 2 }, fx: 'smoke', style: 'self' }),
  S({ id: 'heavy', name: '強撃', desc: '1人に1.6倍', cd: 2, kind: 'damage', target: 'enemy', power: 1.6, fx: 'slash', style: 'melee' }),
  S({ id: 'pierce', name: '貫き', desc: '前列全体に0.8倍', cd: 3, kind: 'damage', target: 'enemyFront', power: 0.8, fx: 'pierce', style: 'melee' }),
  S({ id: 'snipe', name: '狙撃', desc: 'どの敵でも狙える。1.6倍', cd: 2, kind: 'damage', target: 'enemy', power: 1.6, pierceRow: true, fx: 'arrow', style: 'ranged' }),
  S({ id: 'firestorm', name: '火嵐', desc: '敵全体に魔法0.6倍', cd: 3, kind: 'damage', target: 'enemyAll', power: 0.6, magic: true, fx: 'fire', style: 'magic' }),
  S({ id: 'venom', name: '毒刃', desc: '1人に1.1倍＋毒3ターン', cd: 2, kind: 'damage', target: 'enemy', power: 1.1, pierceRow: true, status: { key: 'poison', turns: 3 }, fx: 'poison', style: 'melee' }),
  S({ id: 'heal', name: '手当て', desc: '味方1人の兵数を回復', cd: 2, kind: 'heal', target: 'ally', power: 1.5, fx: 'heal', style: 'magic' }),
  S({ id: 'rampage', name: '狂奔', desc: '1人に1.8倍、自分の防御低下', cd: 3, kind: 'damage', target: 'enemy', power: 1.8, fx: 'claw', style: 'melee' }),
  S({ id: 'cannon', name: '斉射', desc: '後列全体に0.8倍', cd: 3, kind: 'damage', target: 'enemyBack', power: 0.8, fx: 'shot', style: 'ranged' }),
  // 固有
  S({ id: 'wolfhowl', name: '灰狼の号令', desc: '味方全体の攻撃上昇3ターン', cd: 4, kind: 'support', target: 'allyAll', status: { key: 'atkUp', turns: 3 }, fx: 'holy', style: 'self' }),
  S({ id: 'ashblade', name: '灰血刃', desc: '1人に1.9倍、与えた半分を吸収', cd: 3, kind: 'damage', target: 'enemy', power: 1.9, drain: 0.5, fx: 'dark', style: 'melee' }),
  S({ id: 'ironwall', name: '不落の構え', desc: '味方全体の防御上昇3ターン', cd: 4, kind: 'support', target: 'allyAll', status: { key: 'defUp', turns: 3 }, fx: 'smoke', style: 'self' }),
  S({ id: 'nightswallow', name: '夜燕', desc: 'どの敵でも狙える。2.0倍', cd: 3, kind: 'damage', target: 'enemy', power: 2.0, pierceRow: true, fx: 'slash', style: 'melee' }),
  S({ id: 'smokebomb', name: '煙玉', desc: '敵前列を混乱させる', cd: 4, kind: 'debuff', target: 'enemyFront', status: { key: 'confuse', turns: 1, chance: 0.65 }, fx: 'smoke', style: 'ranged' }),
  S({ id: 'blackrain', name: '黒雨', desc: '敵全体に魔法0.6倍＋毒', cd: 3, kind: 'damage', target: 'enemyAll', power: 0.6, magic: true, status: { key: 'poison', turns: 2, chance: 0.6 }, fx: 'dark', style: 'magic' }),
  S({ id: 'soulstitch', name: '魂縫い', desc: '1人を2ターン行動不能', cd: 4, kind: 'debuff', target: 'enemy', pierceRow: true, status: { key: 'stun', turns: 1, chance: 0.85 }, fx: 'dark', style: 'magic' }),
  S({ id: 'deathmarch', name: '死の行軍', desc: '敵全体に0.7倍、吸収', cd: 3, kind: 'damage', target: 'enemyAll', power: 0.7, drain: 0.25, fx: 'dark', style: 'magic' }),
  S({ id: 'coffinlid', name: '棺閉じ', desc: '1人に1.5倍＋行動不能', cd: 4, kind: 'damage', target: 'enemy', power: 1.5, status: { key: 'stun', turns: 1, chance: 0.5 }, fx: 'slash', style: 'melee' }),
  S({ id: 'gearstorm', name: '歯車嵐', desc: '敵全体に0.6倍＋防御低下', cd: 3, kind: 'damage', target: 'enemyAll', power: 0.6, status: { key: 'defDown', turns: 2, chance: 0.6 }, fx: 'shot', style: 'ranged' }),
  S({ id: 'purge', name: '浄火', desc: '敵全体に魔法0.75倍＋炎上', cd: 3, kind: 'damage', target: 'enemyAll', power: 0.75, magic: true, status: { key: 'burn', turns: 2, chance: 0.6 }, fx: 'fire', style: 'magic' }),
  S({ id: 'saintheal', name: '聖女の涙', desc: '味方全体を回復', cd: 4, kind: 'heal', target: 'allyAll', power: 0.8, fx: 'heal', style: 'magic' }),
  S({ id: 'inquisition', name: '異端宣告', desc: '1人に1.3倍＋攻撃低下', cd: 3, kind: 'damage', target: 'enemy', power: 1.3, magic: true, pierceRow: true, status: { key: 'atkDown', turns: 3 }, fx: 'holy', style: 'magic' }),
  S({ id: 'flamelance', name: '火走り', desc: '前列全体1.0倍＋炎上', cd: 3, kind: 'damage', target: 'enemyFront', power: 1.0, status: { key: 'burn', turns: 2, chance: 0.7 }, fx: 'fire', style: 'melee' }),
  S({ id: 'mothdust', name: '毒鱗粉', desc: '敵全体に毒と混乱', cd: 4, kind: 'debuff', target: 'enemyAll', status: { key: 'poison', turns: 3, chance: 0.9 }, fx: 'poison', style: 'magic' }),
  S({ id: 'sweetword', name: '甘い囁き', desc: '1人を混乱させる', cd: 3, kind: 'debuff', target: 'enemy', pierceRow: true, status: { key: 'confuse', turns: 2, chance: 0.8 }, fx: 'charm', style: 'magic' }),
  S({ id: 'debt', name: '取り立て', desc: '1人に1.4倍、吸収', cd: 2, kind: 'damage', target: 'enemy', power: 1.4, drain: 0.5, fx: 'shot', style: 'ranged' }),
  S({ id: 'beastking', name: '獣王拳', desc: '1人に2.2倍', cd: 3, kind: 'damage', target: 'enemy', power: 2.2, fx: 'claw', style: 'melee' }),
  S({ id: 'roar', name: '咆哮', desc: '敵全体の攻撃低下', cd: 4, kind: 'debuff', target: 'enemyAll', status: { key: 'atkDown', turns: 2, chance: 0.8 }, fx: 'smoke', style: 'self' }),
  S({ id: 'foxfire', name: '狐火', desc: '1人に魔法1.6倍＋混乱', cd: 3, kind: 'damage', target: 'enemy', power: 1.6, magic: true, pierceRow: true, status: { key: 'confuse', turns: 1, chance: 0.5 }, fx: 'fire', style: 'magic' }),
  S({ id: 'rainarrow', name: '時雨撃ち', desc: '敵全体に0.7倍', cd: 3, kind: 'damage', target: 'enemyAll', power: 0.7, fx: 'arrow', style: 'ranged' }),
];

export const SKILLS: Record<string, SkillDef> = Object.fromEntries(list.map((s) => [s.id, s]));

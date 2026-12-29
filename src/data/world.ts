import type { Stance } from '../core/types';

export const WORLD = {
  title: '骸冠戦国',
  subtitle: '灰狼戦記',
  deadline: 30,
  intro:
    '魔王が討たれて百日。その骸から流れ出た「灰血」は大地を侵し、浴びた者に異能を与えた。' +
    '砕けた魔王の冠——《骸冠》の欠片を集めた者が、次の冥州の主となる。\n\n' +
    'お前は取り潰された小領・灰狼家の当主。残されたのは崩れかけの砦と、癖の強い三人の配下だけだ。\n\n' +
    '英雄として迎えられるか、暴君として恐れられるか。毒でも、金でも、色でも、嘘でもいい。——好きにやれ。GMはすべてを裁定する。',
};

export interface FactionDef {
  id: string; name: string; short: string; color: string; dark: string; motto: string; desc: string;
  capital: string; stance: Stance; relation: number; aggression: number; aliases: string[];
}

export const PLAYER = 'wolf';

export const FACTIONS: FactionDef[] = [
  { id: 'wolf', name: '灰狼衆', short: '灰狼', color: '#9fb4c8', dark: '#4a5b70', motto: '牙なき者に明日はなし', desc: '滅びた灰狼家の残党。プレイヤー勢力。',
    capital: 'fort', stance: 'neutral', relation: 0, aggression: 0, aliases: ['灰狼衆', '灰狼'] },
  { id: 'coffin', name: '鉄棺帝国', short: '鉄棺', color: '#8d7cc9', dark: '#42366e', motto: '死してなお、軍役は続く', desc: '死者を兵に変える軍事帝国。守りは堅いが、恐怖で縛られた将の忠誠は脆い。',
    capital: 'castle', stance: 'war', relation: -40, aggression: 0.34, aliases: ['鉄棺帝国', '鉄棺', '帝国'] },
  { id: 'crimson', name: '紅蓮教国', short: '紅蓮', color: '#e0584a', dark: '#7d2026', motto: '灰は灰に、罪は炎に', desc: '灰血を「浄化」と称して焼き払う狂信国家。火力は冥州一だが、互いに異端を疑い合う。',
    capital: 'cathedral', stance: 'neutral', relation: -10, aggression: 0.24, aliases: ['紅蓮教国', '紅蓮', '教国', '教団'] },
  { id: 'banquet', name: '夜宴商会', short: '夜宴', color: '#d9a13b', dark: '#75501a', motto: '値札のないものは、まだ値切られていないだけ', desc: '毒と借金で港を支配する闇商人の連合。金で動くが、金で裏切られもする。',
    capital: 'port', stance: 'neutral', relation: 5, aggression: 0.18, aliases: ['夜宴商会', '夜宴', '商会'] },
  { id: 'fang', name: '蒼牙の民', short: '蒼牙', color: '#4fb39a', dark: '#1f5b50', motto: '強き者と、よく食う者を敬え', desc: '灰血で獣の相を得た森の民。力と義理を重んじ、宴には弱い。',
    capital: 'forest', stance: 'neutral', relation: 10, aggression: 0.12, aliases: ['蒼牙の民', '蒼牙', '獣人', '部族'] },
];

export const FACTION: Record<string, FactionDef> = Object.fromEntries(FACTIONS.map((f) => [f.id, f]));

export const STANCE_LABEL: Record<Stance, string> = { war: '交戦', neutral: '中立', truce: '停戦', alliance: '同盟', vassal: '従属' };

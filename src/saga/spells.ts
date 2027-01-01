/** 盤の上で使う魔法。はなれたマスをねらい、地形・灯・敵を変える */
import type { Cell, Elem, Game, Grade, Token, Trip } from './types';
import { ELEM, KINDS } from './kinds';
import { sheetOf } from './grow';
import { arrive, gap, neighbors, rumor, steps } from './board';
import { addMote, schoolLv } from './lab';
import { joinUp } from './band';
import { isOk } from './reel';
import { nameOf } from './people';
import { gain } from './gifts';
import { alive, call, check, did, hardness, here, hurt, kindle, mark, shown, type Check, type Note } from './trip';
import { clamp, chance, pick } from './rng';
import { addBoon, riding } from './trip';
import { aloft, hurtText, sap, sapped, spent, wound } from './edge';

export const SCHOOLS: Elem[] = ['fire', 'metal', 'water', 'wood', 'earth'];
export const SPELL_COLOR: Record<Elem, string[]> = { fire: ['#ff7a2c', '#ffd36a', '#f2542a'], metal: ['#fff6b0', '#b9d8ff', '#ffe14a'], water: ['#cfefff', '#8fd0ff', '#ffffff'], wood: ['#d8f5c8', '#9fdc9a', '#ffffff'], earth: ['#c9a06a', '#8a7660', '#e8cd8f'] };
interface Done { text: string; flips?: number[]; cells?: number[] }
interface Use { id: string; el: Elem; /** 行いの名 */ name: string; /** 得られること */ gives: string; diff: number; ok: (t: Trip, c: Cell, k: Token | undefined, dark: boolean) => boolean; run: (g: Game, c: Cell, k: Token | undefined, great: boolean) => Done; /** 自由に書いた文との照らし合わせ */ re: RegExp; /** 研究所で究めると使える段 */ need?: number }

const clear = (c: Cell, kind: Cell['kind'] = 'plain') => { c.kind = kind; c.done = false; delete c.beast; };
const light = (t: Trip, at: number, r: number) => { const d = steps(t.cells, at, true); const o = t.cells.filter((x) => !x.seen && (d.get(x.id) ?? 99) <= r); o.forEach((x) => { x.seen = true; }); return o.map((x) => x.id); };
const shut = (c: Cell, ...types: string[]) => !!c.block && !c.block.open && types.includes(c.block.type);
/** つながった同じマスへ、順にひろがる */
const spread = (t: Trip, from: Cell, kind: Cell['kind'], p: number, max: number) => { const out = [from]; for (const c of out) for (const n of neighbors(t.cells, c)) if (n.kind === kind && !out.includes(n) && out.length < max && chance(p)) out.push(n); return out; };
const open = (c: Cell, by: string) => { c.block!.open = true; c.block!.by = by; c.seen = true; };
const foe = (k: Token | undefined): k is Token => !!k && !k.boss;
/** 魔法の傷。スキルと、研究で究めた段で深くなる */
const bite = (g: Game, el: Elem, k: Token, great: boolean, rate = 1) => { wound(k, (0.13 + bestOf(g, el) * 0.02 + schoolLv(g, el) * 0.025 + (great ? 0.08 : 0)) * rate); return hurtText(k); };
const fell = (t: Trip, k: Token) => { if (k.foes.length > 1) { k.foes = k.foes.slice(1); return '1体が倒れた。'; } t.tokens = t.tokens.filter((x) => x !== k); t.wins += 1; return '敵は1体も残っていない。'; };
const u = (el: Elem, id: string, name: string, gives: string, diff: number, re: RegExp, ok: Use['ok'], run: Use['run'], need?: number): Use => ({ id, el, name, gives, diff, re, ok, run, ...(need ? { need } : {}) });
/** 何もない、歩けるマス */
const bare = (t: Trip, c: Cell, k: Token | undefined) => (c.kind === 'plain' || c.kind === 'ash') && c.seen && c.id !== t.at && !k && !(c.trap?.live && c.trap.known) && !t.tokens.some((x) => x.at === c.id);
const lord = (k: Token | undefined, c: Cell): k is Token => !!k?.boss && c.seen;

export const USES: Use[] = [
  /* ───── 火 ───── */
  u('fire', 'grove', '深い森を焼く', '視界がひらける。となりの森にも燃えうつる', 2, /森|木|茂|林|樹|視界/, (_, c) => c.kind === 'wood' && c.seen, (g, c, _k, great) => { const t = g.trip!; const o = spread(t, c, 'wood', great ? 1 : 0.7, great ? 8 : 4); let hit = 0; for (const x of o) { clear(x, 'ash'); for (const k of t.tokens) if (k.at === x.id && !k.boss) { bite(g, 'fire', k, great, 1.6); hit++; } } did(t, 'grove', o.length); const flips = [...new Set(o.flatMap((x) => light(t, x.id, great ? 3 : 2)))]; return { text: `火は枝から枝へわたり、深い森を${o.length}マス焼きはらった。${flips.length ? `視界がひらけ、マスが${flips.length}枚めくれた。` : '見晴らしがよくなった。'}${hit ? `\n煙にまかれ、敵${hit}組が弱った` : ''}`, flips, cells: o.map((x) => x.id) }; }),
  u('fire', 'torch', 'はなれた灯をともす', '歩かずに灯がつき、まわりが見える', 2, /灯|明かり|ランプ|ともす|点/, (_, c) => c.kind === 'lamp' && !c.done && c.seen, (g, c, _k, great) => { const r = kindle(g, c.id, great ? 1 : 0); return { text: `火の玉が、灯の皿にすとんとおさまった。${r.text}`, flips: r.flips }; }),
  u('fire', 'thorn', 'いばらを焼く', '道がひらける', 2, /いばら|茨|とげ/, (_, c) => shut(c, 'thorn') && c.seen, (g, c) => { open(c, 'burn'); return { text: `いばらは、ぱちぱちと鳴って灰になった。${seen(light(g.trip!, c.id, 1))}` }; }),
  u('fire', 'thaw', '氷をとかす', 'すべらずに歩ける', 1, /氷|とか|溶/, (_, c) => c.kind === 'ice' && c.seen, (g, c, _k, great) => { const o = spread(g.trip!, c, 'ice', great ? 1 : 0.6, 5); o.forEach((x) => clear(x)); return { text: `氷がとけて、${o.length}マスが歩きやすくなった。`, cells: o.map((x) => x.id) }; }),
  u('fire', 'nest', '巣を焼きはらう', '敵がとび出さなくなる', 2, /巣/, (_, c) => c.kind === 'nest' && !c.done && c.seen, (g, c) => { clear(c, 'ash'); gain(g, 3); return { text: '巣は燃えおち、中のものは遠くへ逃げていった。' }; }),
  u('fire', 'gas', '瘴気に火をつける', 'つながった瘴気がまとめて消える', 3, /瘴気|毒|ガス/, (_, c) => c.kind === 'miasma' && c.seen, (g, c) => { const t = g.trip!; const o = spread(t, c, 'miasma', 1, 9); o.forEach((x) => clear(x, 'ash')); const hit = t.tokens.filter((k) => !k.boss && o.some((x) => x.id === k.at || neighbors(t.cells, x).some((n) => n.id === k.at))); hit.forEach((k) => { bite(g, 'fire', k, true, 1.8); }); return { text: `瘴気が音を立てて燃えあがり、${o.length}マスが晴れた。${hit.length ? '近くの敵も、ただではすまなかった。' : ''}`, cells: o.map((x) => x.id) }; }),
  u('fire', 'scorch', '敵に火をはなつ', '敵のHPが減る。何度でも重なる', 3, /敵|魔物|群れ/, (_, c, k) => foe(k) && c.seen, (g, _c, k, great) => { const deep = spent(k!); const s = bite(g, 'fire', k!, great); k!.mode = 'hunt'; return { text: `炎が敵をつつんだ。${great && deep ? fell(g.trip!, k!) : `${s}\n敵がこちらに気づいた`}` }; }),
  u('fire', 'glow', '暗がりを照らす', '伏せたマスと、そのまわりがめくれる', 1, /照ら|暗|見え|先/, (_, _c, _k, dark) => dark, (g, c, _k, great) => { const f = light(g.trip!, c.id, great ? 2 : 1); return { text: `火の玉がゆっくりと飛び、先を照らした。${seen(f)}`, flips: f }; }),
  /* ───── 雷 ───── */
  u('metal', 'power', '装置に雷を流す', '装置が動き、遠くまで明かりがともる', 2, /装置|機械|電気|電力|動か|昇降/, (_, c) => c.kind === 'engine' && !c.done && c.seen, (g, c, _k, great) => { const t = g.trip!; const r = kindle(g, c.id, great ? 2 : 1); const near = t.tokens.filter((k) => !k.boss && gap(t.cells[k.at]!, c) <= 2); near.forEach((k) => { bite(g, 'metal', k, great, 1.3); k.hold = 2; }); did(t, 'power'); return { text: `稲妻が装置をたたき起こした。${r.text}${near.length ? `\nそばにいた敵${near.length}組がしびれた` : ''}`, flips: r.flips }; }),
  u('metal', 'bulb', '街灯に電気を通す', '歩かずに灯がつき、まわりが見える', 2, /灯|明かり|電気|電球|街灯|ランプ/, (_, c) => c.kind === 'lamp' && !c.done && c.seen, (g, c, _k, great) => { const t = g.trip!; const r = kindle(g, c.id, great ? 1 : 0); const o = great ? t.cells.filter((x) => x.kind === 'lamp' && !x.done && x.seen && gap(x, c) <= 5)[0] : undefined; const more = o ? kindle(g, o.id) : null; return { text: `青白い光が走り、灯の中でじじっと鳴った。${r.text}${more ? `\n光は次の灯へも飛びうつった。${more.text}` : ''}`, flips: [...r.flips, ...(more?.flips ?? [])], cells: o ? [c.id, o.id] : [c.id] }; }),
  u('metal', 'lock', '錠と封印を焼き切る', '門や封印がひらく', 3, /門|封印|錠|鍵|扉/, (_, c) => shut(c, 'gate', 'ward') && c.seen, (g, c) => { const on = c.block!.type; open(c, 'smash'); return { text: `${on === 'gate' ? '錠の中で火花が散り、門がひとりでにひらいた。' : '封印の文字が1つずつはじけて消えた。'}${seen(light(g.trip!, c.id, 1))}` }; }),
  u('metal', 'stun', '敵に雷を落とす', '敵のHPが減り、しびれて止まる。水辺なら、まわりにも届く', 2, /敵|魔物|群れ|しび/, (_, c, k) => foe(k) && c.seen, (g, c, k, great) => { const t = g.trip!; const wet = [c, ...neighbors(t.cells, c)].some((x) => x.kind === 'pool' || x.kind === 'mire' || x.block?.type === 'water'); const o = wet ? t.tokens.filter((x) => !x.boss && gap(t.cells[x.at]!, c) <= 3) : [k!]; o.forEach((x) => { bite(g, 'metal', x, great, wet ? 0.9 : 0.6); sap(x, 'stun'); x.hold = great ? 5 : 3; }); return { text: `雷が落ち、敵はしびれて動けない。${wet ? `水をつたって、敵${o.length}組に届いた。` : ''}${great ? '長く止まりそうだ。' : ''}`, cells: o.map((x) => x.at) }; }),
  u('metal', 'vein', '鉱脈に雷を落とす', '鉄が手に入る', 2, /鉱|鉄/, (_, c) => c.kind === 'ore' && !c.done && c.seen, (g, c, _k, great) => { c.done = true; const n = great ? 3 : 2; g.bag.iron += n; return { text: `岩がはじけ、鉄のかたまりが足もとまで転がってきた。鉄+${n}` }; }),
  u('metal', 'flash', '稲光で見わたす', '伏せたマスが広くめくれ、ひそむ敵もわかる', 2, /照ら|稲光|見え|先|暗/, (_, _c, _k, dark) => dark, (g, c, _k, great) => { const t = g.trip!; const f = light(t, c.id, great ? 3 : 2); const n = t.tokens.filter((k) => f.includes(k.at) && shown(t, k)).length; return { text: `一瞬、昼のように明るくなった。${seen(f)}${n ? `敵の影が${n}つ見えた。` : ''}`, flips: f }; }),
  /* ───── 水と氷 ───── */
  u('water', 'freeze', '川を凍らせる', '氷の橋になり、歩いて渡れる', 2, /川|水|凍|渡/, (_, c) => shut(c, 'water') && c.seen, (g, c, _k, great) => { const t = g.trip!; const o = [c, ...(great ? t.cells.filter((x) => x !== c && shut(x, 'water') && x.seen && gap(x, c) <= 3) : [])]; o.forEach((x) => open(x, 'ice')); did(t, 'freeze', o.length); return { text: `白い霜が走り、川が${o.length > 1 ? `${o.length}か所で` : ''}厚く凍った。もう歩いて渡れる。${seen(light(t, c.id, 1))}`, cells: o.map((x) => x.id) }; }),
  u('water', 'douse', '燃える床を消す', '傷つかずに歩ける', 1, /火|炎|燃|消/, (_, c) => c.kind === 'burn' && c.seen, (g, c, _k, great) => { const o = spread(g.trip!, c, 'burn', great ? 1 : 0.7, 6); o.forEach((x) => clear(x)); return { text: `大きな湯気が上がり、${o.length}マスの火が消えた。`, cells: o.map((x) => x.id) }; }),
  u('water', 'firm', 'ぬかるみを凍らせる', 'ふつうに歩ける', 1, /ぬかるみ|泥|沼/, (_, c) => c.kind === 'mire' && c.seen, (g, c, _k, great) => { const o = spread(g.trip!, c, 'mire', great ? 1 : 0.7, 6); o.forEach((x) => clear(x)); return { text: `泥がかちりと固まった。${o.length}マスが歩きやすくなった。`, cells: o.map((x) => x.id) }; }),
  u('water', 'hold', '敵の足を凍らせる', '敵がその場から動けなくなる', 2, /敵|魔物|群れ|足/, (_, c, k) => foe(k) && c.seen, (g, _c, k, great) => { k!.hold = great ? 8 : 5; sap(k!, 'soft'); const s = bite(g, 'water', k!, great, 0.5); return { text: `足もとから氷がはい上がり、敵は動けない。${s}　${k!.hold}ターンは止まっている。` }; }),
  u('water', 'nurse', '薬草をうるおす', '薬草が育ち、ポーションが手に入る', 2, /薬草|草|育/, (_, c) => c.kind === 'herb' && !c.done && c.seen, (g, c, _k, great) => { c.done = true; const n = great ? 2 : 1; g.bag.salve += n; return { text: `しげみがみるみる伸びて、葉がこちらへたおれてきた。ポーション+${n}` }; }),
  /* ───── 風 ───── */
  u('wood', 'soar', '風をまとって飛ぶ', '川も崖も越えられ、敵には空から襲いかかる', 3, /空|飛|浮/, (t, c) => c.id === t.at && !t.split && !riding(t) && !aloft(t), (g, _c, _k, great) => { const n = great ? 9 : 6; addBoon(g.trip!, { id: 'wing', name: '風の翼', left: n }); did(g.trip!, 'soar'); return { text: `足もとから風がわき、隊がふわりと浮いた。${n}ターンのあいだ、空を進める。` }; }),
  u('wood', 'clear', '霧や瘴気を吹きはらう', '安全に歩け、先も見える', 1, /霧|瘴気|毒|はら|払/, (_, c) => (c.kind === 'fog' || c.kind === 'miasma') && c.seen, (g, c, _k, great) => { const t = g.trip!; const o = spread(t, c, c.kind, great ? 1 : 0.8, 7); o.forEach((x) => clear(x)); const f = [...new Set(o.flatMap((x) => light(t, x.id, 1)))]; return { text: `ひと吹きで、${o.length}マスが晴れた。${seen(f)}`, flips: f, cells: o.map((x) => x.id) }; }),
  u('wood', 'part', '枝に道をあけさせる', '森やいばらが通れるようになる', 2, /森|枝|いばら|茨|木/, (_, c) => (c.kind === 'wood' || shut(c, 'thorn')) && c.seen, (g, c, _k, great) => { const t = g.trip!; if (c.block) open(c, 'part'); else clear(c); const f = light(t, c.id, great ? 2 : 1); return { text: `枝がおじぎをするように左右へ分かれた。${seen(f)}`, flips: f }; }),
  u('wood', 'push', '敵を吹きとばす', '敵が遠くへ飛ばされ、こちらを見失う', 2, /敵|魔物|群れ|飛ば/, (_, c, k) => foe(k) && c.seen, (g, c, k, great) => { const t = g.trip!; const me = here(t); const d = steps(t.cells, c.id); const o = t.cells.filter((x) => (d.get(x.id) ?? 99) <= (great ? 4 : 3) && x.id !== 0 && !x.block && x.kind !== 'goal' && !t.tokens.some((y) => y.at === x.id) && gap(x, me) > gap(c, me)).sort((a, b) => gap(b, me) - gap(a, me)); if (o[0]) k!.at = o[0].id; k!.mode = 'roam'; bite(g, 'wood', k!, great, 0.6); return { text: o[0] ? '突風が敵をさらい、ずっと向こうへ運んでいった。' : '突風に目をやられ、敵はこちらを見失った。', cells: [c.id, k!.at] }; }),
  u('wood', 'listen', '風に先をたずねる', '遠くのマスが広くめくれる', 2, /先|遠|見え|さぐ|探/, (_, _c, _k, dark) => dark, (g, c, _k, great) => { const f = light(g.trip!, c.id, great ? 3 : 2); const t = g.trip!; const lamp = t.cells.find((x) => (x.kind === 'lamp' || x.kind === 'engine') && !x.done && !x.seen); if (great && lamp) { lamp.seen = true; f.push(lamp.id); } return { text: `風がもどってきて、先のようすを耳もとで話した。${seen(f)}${great && lamp ? '消えた灯のありかもわかった。' : ''}`, flips: f }; }),
  /* ───── 土 ───── */
  u('earth', 'span', '川や崖に石の道をつくる', '障害を越えられる', 3, /川|崖|橋|階段|飛び石/, (_, c) => shut(c, 'water', 'cliff') && c.seen, (g, c) => { open(c, c.block!.type === 'water' ? 'stone' : 'stair'); return { text: `地の底から石がせり上がり、道になった。${seen(light(g.trip!, c.id, 1))}` }; }),
  u('earth', 'fill', '足もとを固める', 'ぬかるみ・火・氷・ゆがみが、ただの道になる', 1, /ぬかるみ|泥|固め|火|埋め|ゆがみ/, (_, c) => ['mire', 'burn', 'ice', 'warp'].includes(c.kind) && !c.done && c.seen, (g, c, _k, great) => { const o = spread(g.trip!, c, c.kind, great ? 1 : 0.6, 5); o.forEach((x) => clear(x)); return { text: `土がもり上がり、${o.length}マスをならした。`, cells: o.map((x) => x.id) }; }),
  u('earth', 'bury', '罠や巣を埋める', '罠と巣が働かなくなる', 2, /罠|巣|埋/, (_, c) => c.seen && ((!!c.trap?.live && c.trap.known) || (c.kind === 'nest' && !c.done)), (g, c) => { if (c.trap) c.trap.live = false; if (c.kind === 'nest') clear(c); gain(g, 2); return { text: 'どさりと土がかぶさり、あぶない物は見えなくなった。' }; }),
  u('earth', 'wall', '敵を石の壁でかこむ', '敵がしばらく出てこられない', 2, /敵|魔物|群れ|壁|かこ|囲/, (_, c, k) => foe(k) && c.seen, (g, _c, k, great) => { const s = bite(g, 'earth', k!, great, 0.6); k!.hold = great ? 10 : 6; if (k!.mode === 'hunt') k!.mode = 'roam'; return { text: `石の壁が敵をかこんだ。${s}　${k!.hold}ターンは出てこられない。` }; }),
  /* ───── 研究所で究めて使えるようになるもの ───── */
  u('metal', 'fuse', '宝箱の仕掛けを焼き切る', '錠がひらき、罠も働かなくなる', 3, /宝箱|箱/, (_, c) => c.kind === 'chest' && !!c.chest && !c.chest.open && c.seen && (c.chest.locked || (!!c.chest.trap && c.chest.read)), (_g, c) => { const b = c.chest!; b.locked = false; b.trap = null; b.read = true; return { text: '細い稲妻が鍵穴へすべりこみ、箱の中でかちりと鳴った。錠も罠も、もう働かない。' }; }, 1),
  u('fire', 'lure', '火の影を踊らせる', '近くの敵が、そこへ引き寄せられる', 2, /影|おびき|囮|おとり|引き寄せ/, bare, (g, c, _k, great) => { const t = g.trip!; const ear = great ? 8 : 6; t.noise = { at: c.id, left: great ? 6 : 4, ear }; const d = steps(t.cells, c.id); for (const k of t.tokens) if (k.mode === 'hunt' && (d.get(k.at) ?? 99) <= ear) k.mode = 'roam'; return { text: '人の形をした炎が立ち、ゆらゆらと踊りはじめた。敵はそちらへ向かう。' }; }, 1),
  u('water', 'well', '泉をわかせる', '全員の傷をいやす泉ができる。1つの旅に1度', 3, /泉|わき水|湧/, (t, c, k) => !t.did?.well && bare(t, c, k), (g, c, _k, great) => { clear(c, 'spring'); if (c.trap) c.trap.live = false; if (!great || g.trip!.did?.well2) did(g.trip!, 'well'); else did(g.trip!, 'well2'); return { text: `地面がしめり、澄んだ水があふれ出した。泉ができた。${great ? 'まだ、もう1つわかせられそうだ。' : ''}` }; }, 1),
  u('wood', 'carry', '風に乗って飛ぶ', '隊がそのマスへ移る。川も崖も越えられる', 3, /飛|乗|運/, (t, c, k) => !t.split && !t.away && gap(here(t), c) >= 2 && bare(t, c, k), (g, c) => { const t = g.trip!; const f = arrive(t, c.id); joinUp(t); did(t, 'carry'); return { text: `足が地面をはなれ、気がつくと向こうに立っていた。${seen(f)}`, flips: f }; }, 1),
  u('earth', 'raise', '鉱脈を呼び起こす', '鉄のとれる岩が出る。1つの旅に2度まで', 2, /鉱|鉄|岩/, (t, c, k) => (t.did?.raise ?? 0) < 2 && bare(t, c, k), (g, c) => { clear(c, 'ore'); if (c.trap) c.trap.live = false; did(g.trip!, 'raise'); return { text: '地面が盛り上がり、黒く光る岩が頭を出した。' }; }, 1),
  u('fire', 'kfire', '主に火をはなつ', '主のHPが減る。何度でも重なる', 4, /主|ボス|親玉|大将/, (_, c, k) => lord(k, c) && !spent(k), (g, _c, k, great) => { const s = bite(g, 'fire', k!, great, 1.5); sap(k!, 'burn'); return { text: `火の玉は長い弧をえがき、奥にいる主の背を焼いた。${s}` }; }, 3),
  u('metal', 'kstun', '主に雷を落とす', '戦いのはじめ、主が動けない', 4, /主|ボス|親玉|大将/, (_, c, k) => lord(k, c) && !sapped(k, 'stun'), (g, _c, k, great) => { bite(g, 'metal', k!, great); sap(k!, 'stun'); return { text: '雷は主をまっすぐに打った。しびれは、しばらく抜けない。' }; }, 3),
  u('water', 'kchill', '主を凍えさせる', '戦いのはじめ、主の攻めが弱い', 4, /主|ボス|親玉|大将/, (_, c, k) => lord(k, c) && !sapped(k, 'weak'), (g, _c, k, great) => { bite(g, 'water', k!, great); sap(k!, 'weak'); return { text: '冷気が床をはい、主の手足にからみついた。力が入らないようだ。' }; }, 3),
  u('wood', 'kgas', '主に毒の風を送る', '戦いのはじめ、主が毒を受けている', 4, /主|ボス|親玉|大将/, (_, c, k) => lord(k, c) && !sapped(k, 'poison'), (g, _c, k, great) => { bite(g, 'wood', k!, great); sap(k!, 'poison'); return { text: '沼の瘴気をのせた風が、主の寝床へ流れこんだ。せきこむ声がする。' }; }, 3),
  u('earth', 'kcrack', '主の足もとを割る', '戦いのはじめ、主の守りが低い', 4, /主|ボス|親玉|大将/, (_, c, k) => lord(k, c) && !sapped(k, 'soft'), (g, _c, k, great) => { bite(g, 'earth', k!, great); sap(k!, 'soft'); return { text: '足もとが割れ、主の鎧にひびが走った。' }; }, 3),
];
const seen = (f: number[]) => (f.length ? `マスが${f.length}枚めくれた。` : '');
export const USE: Record<string, Use> = Object.fromEntries(USES.map((x) => [x.id, x]));

const skill = (g: Game, id: string, el: Elem) => sheetOf(g.members[id]!).skills[el] ?? 0;
/** とどく枚数。スキルが高いほど遠い */
export const reachOf = (lv: number) => (lv ? Math.min(6, 2 + Math.ceil(lv / 2)) : 0);
/** 研究で究めた分をのせた、とどく枚数と疲れ */
const farOf = (g: Game, el: Elem, lv: number) => (lv ? reachOf(lv) + Number(schoolLv(g, el) >= 2) : 0);
export const tollOf = (g: Game, el: Elem) => (schoolLv(g, el) >= 4 ? 2 : TOLL);
/** その属性を使える者のうち、いちばん高い段 */
export const bestOf = (g: Game, el: Elem) => Math.max(0, ...alive(g).map((m) => skill(g, m.id, el)));
/** 隊が使える属性 */
export const schools = (g: Game) => SCHOOLS.filter((el) => bestOf(g, el) > 0);
export interface Aim { cell: number; use: Use; check: Check }
/** いまねらえるマスと、その使い道。1つのマスには、いちばん合う使い道が1つ */
export function aims(g: Game, el: Elem, only?: string[]): Aim[] {
  const t = g.trip!; const far = farOf(g, el, bestOf(g, el)); const deep = schoolLv(g, el); if (!far || t.meet !== null) return []; const me = here(t); const dim = rumor(t); const memo = new Map<string, Check>(); const fit = (use: Use, d: number) => { const k = `${castDiff(t, use, d)}|${d}`; const had = memo.get(k); if (had) return { ...had, title: use.name }; const c = castCheck(g, use, d); memo.set(k, c); return c; };
  return t.cells.flatMap((c): Aim[] => { const d = gap(me, c); if (d > far || (c.id === me.id && c.kind !== 'lamp' && c.kind !== 'engine' && el !== 'wood')) return []; const k = t.tokens.find((x) => x.at === c.id && shown(t, x)); const use = USES.find((x) => x.el === el && (x.need ?? 0) <= deep && (!only || only.includes(x.id)) && (el !== 'wood' || (x.id === 'soar') === (c.id === me.id)) && x.ok(t, c, k, !c.seen && dim.has(c.id))); return use ? [{ cell: c.id, use, check: fit(use, d) }] : []; }).sort((a, b) => rank(a) - rank(b) || (gap(me, t.cells[a.cell]!) - gap(me, t.cells[b.cell]!)) * (a.use.id === 'carry' ? -1 : 1));
}
const rank = (a: Aim) => USES.indexOf(a.use);
/** 土地の属性が強いほど、やさしい。遠いほど、むずかしい */
const castDiff = (t: Trip, use: Use, d: number) => clamp(use.diff + Math.floor(Math.max(0, d - 2) / 2) + Math.floor(hardness(t) / 4) - (t.elems[use.el] >= 6 ? 1 : 0), 1, 6);
export function castCheck(g: Game, use: Use, d: number): Check { const diff = castDiff(g.trip!, use, d); const far = alive(g).filter((m) => farOf(g, use.el, skill(g, m.id, use.el)) >= d); return (far.length ? far : alive(g)).map((m) => check(g, use.el, diff, use.name, m.id)).sort((a, b) => b.rate - a.rate)[0]!; }
/** 唱えた者の疲れ */
export const TOLL = 5;
export function cast(g: Game, a: Aim, grade: Grade): Note & { flips: number[]; cells: number[] } {
  const t = g.trip!; const m = g.members[a.check.who]!; const who = nameOf(m.id); const el = a.use.el; mark(m, el, grade); m.hp = Math.max(1, m.hp - tollOf(g, el)); const no = { flips: [], cells: [] };
  if (grade === 'bomb') { const n = call(t, 6); const bad = el === 'fire' ? `火の粉が自分たちにふりかかった。${alive(g).map((x) => hurt(x, 7)).join('、')}` : el === 'metal' ? `雷が${who}に落ちた。${hurt(m, 18)}` : el === 'water' ? `足もとが凍りつき、時間をとられた。` : el === 'wood' ? '風がさかさに吹き、荷がとび散った。' : `石が頭の上から降ってきた。${hurt(m, 14)}`; if (el === 'water' || el === 'wood') t.turn += 1; return { text: `${bad}${n ? '\n音で敵に気づかれた' : ''}`, tone: 'bad', ...no }; }
  if (!isOk(grade)) return { text: `${who}の魔法は、とどく前に消えた。`, tone: 'info', ...no };
  const c = t.cells[a.cell]!; const r = a.use.run(g, c, t.tokens.find((k) => k.at === a.cell && shown(t, k)), grade === 'great'); did(t, 'cast'); gain(g, 2); addMote(g, el, 1); t.elems[el] = Math.min(9, t.elems[el] + 1); return { text: r.text, tone: 'good', flips: r.flips ?? [], cells: r.cells ?? [a.cell] };
}
/** 書いた文が、盤の魔法のことか。属性と、ねらいの手がかりを読む */
export function spoken(g: Game, s: string): { el: Elem; only: string[] } | null {
  const el = /雷|稲妻|電気|電撃|いなずま/.test(s) ? 'metal' : /凍|氷|水の魔法|水魔法/.test(s) ? 'water' : /(火|炎).{0,6}(魔法|放|はな|飛ば|つけ|焼|ともす|で)|燃や|もや|焼き?(はら|払|く|い)/.test(s) ? 'fire' : /風|空(を|へ|に|から).{0,4}(飛|と|浮|舞)|飛んで/.test(s) ? 'wood' : /(土|石|岩|地)の?魔法/.test(s) ? 'earth' : null; if (!el || !bestOf(g, el)) return null;
  if (/肉|魚|料理|鍋|焚き火|たき火|キャンプ|のろし|狼煙|煙|武器|剣|槍|合図|祈/.test(s)) return null;
  const only = USES.filter((x) => x.el === el && x.re.test(s)).map((x) => x.id); const plain = /魔法|となえ|唱え/.test(s); const ids = only.length ? only : plain ? USES.filter((x) => x.el === el).map((x) => x.id) : []; return ids.length && aims(g, el, ids).length ? { el, only: only.length ? ids : [] } : null;
}
export const schoolName = (el: Elem) => `${KINDS[el].name}`; export const elemName = (el: Elem) => ELEM[el].name; export const anyAim = (g: Game) => schools(g).some((el) => aims(g, el).length > 0); export const randomAim = (g: Game) => { const o = schools(g).flatMap((el) => aims(g, el)).filter((a) => a.check.rate >= 45); return o.length ? pick(o) : null; };

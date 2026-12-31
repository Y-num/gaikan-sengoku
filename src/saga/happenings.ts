/** 寄り道の冒険で起きる出来事 */
import type { Happening } from './types';
export const HAPPENINGS: Happening[] = [
  { title: '行き倒れの商人', lines: [[null, '荷車のかげに、商人が倒れている。息はある。']], choices: [
    { label: '手当てする', kind: 'aid', diff: 2, ok: '目を開けた商人は、売り物の薬をわけてくれた。', ng: '手当ては効かず、商人は自分で薬を飲んで起き上がった。', good: { item: 'salve', hp: 20 }, bad: { turn: 1 } },
    { label: '荷を調べる', kind: 'eye', diff: 2, ok: '荷車の底に、忘れられた銀貨の袋。礼の前払いということにした。', ng: '「泥棒！」と、意外に元気な声がした。', good: { gold: 60 }, bad: { foe: 'anger' } }] },
  { title: '古い祠', lines: [[null, '苔むした祠に、小さな灯がともっている。誰が灯したのだろう。']], choices: [
    { label: '祈る', kind: 'focus', diff: 2, ok: '灯がひとまわり大きくなり、体があたたまった。', ng: '灯が消えた。背中が寒い。', good: { hp: 45 }, bad: { hp: -12 } },
    { label: '裏をのぞく', kind: 'lore', diff: 2, ok: '裏の石に、このあたりの道が刻まれていた。', ng: '蜂の巣だった。', good: { reveal: 4 }, bad: { hp: -16 } }] },
  { title: '壊れた橋', lines: [[null, '谷にかかる橋が、真ん中で落ちている。綱だけが残っていた。']], choices: [
    { label: '綱を渡る', kind: 'swift', diff: 3, ok: '向こう岸の小屋で、誰かの置いていった砥石を見つけた。', ng: '綱が切れた。', good: { item: 'whet' }, bad: { hp: -24 } },
    { label: '崖を下りて登る', kind: 'climb', diff: 2, ok: '谷底に、落ちた荷がそのまま残っていた。', ng: '下りるだけで日が暮れそうだ。', good: { gold: 70 }, bad: { turn: 2 } }] },
  { title: '賭けをする子ども', lines: [[null, '三つの椀を伏せた子どもが、にやりと笑う。「豆はどーこだ」']], choices: [
    { label: '目で追う', kind: 'eye', diff: 3, ok: '当たり。子どもは泣きそうな顔で、銅貨の山を押しだした。半分だけもらった。', ng: '外れ。財布が少し軽くなった。', good: { gold: 50 }, bad: { gold: -30 } },
    { label: '仕掛けを見破る', kind: 'trap', diff: 3, ok: '豆は最初から、袖の中だった。口止め料に煙玉をくれた。', ng: '「証拠は？」と言われて、言葉につまった。', good: { item: 'smoke' }, bad: { turn: 1 } }] },
  { title: '眠る大熊', lines: [[null, '道いっぱいに、大きな熊が寝ている。腹の下に、何か光るものがある。']], choices: [
    { label: 'そっと引きぬく', kind: 'sneak', diff: 3, ok: 'まだ使える傷薬の包みだった。熊は鼻を鳴らしただけだった。', ng: '目が合った。', good: { item: 'salve', gold: 40 }, bad: { hp: -28 } },
    { label: '子守歌を歌う', kind: 'talk', diff: 2, ok: '熊は寝返りを打ち、道があいた。こちらまで気持ちが落ちついた。', ng: '熊は起きて、歌の下手さに首をふった。', good: { hp: 30 }, bad: { turn: 1 } }] },
  { title: '封じられた井戸', lines: [[null, '井戸の蓋に、色あせた札が何枚も貼られている。中から水音がする。']], choices: [
    { label: '札を読む', kind: 'lore', diff: 3, ok: '「飲め」と書いてあった。冷たくて、うまい水だった。', ng: '「飲むな」と書いてあった。読み終えたのは、飲んだあとだった。', good: { hp: 60 }, bad: { hp: -20 } },
    { label: '縄で下りる', kind: 'climb', diff: 3, ok: '底に、投げこまれた銭が積もっていた。', ng: '縄がすべり、手のひらの皮がむけた。', good: { gold: 80 }, bad: { hp: -22 } }] },
];

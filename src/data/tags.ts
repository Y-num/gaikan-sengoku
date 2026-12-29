/** 拠点・キャラの状態タグ。未知のタグは「flavor」として表示され、混乱要因として扱う */
export interface TagDef { ttl: number; tone: 'good' | 'bad' | 'info' | 'dark'; desc: string }

export const BASE_TAGS: Record<string, TagDef> = {
  炎上: { ttl: 3, tone: 'bad', desc: '毎ターン守備兵-10%・収入半減' },
  毒汚染: { ttl: 4, tone: 'dark', desc: '毎ターン守備兵-8%・兵糧収入なし' },
  内通者: { ttl: 6, tone: 'info', desc: 'この拠点への工作の目標値-2' },
  要塞化: { ttl: -1, tone: 'good', desc: '防衛戦の守備力が上がる' },
  闇市: { ttl: -1, tone: 'info', desc: '毎ターン金+25' },
  暴動: { ttl: 3, tone: 'bad', desc: '毎ターン守備兵-10%・収入なし' },
  厳戒: { ttl: 3, tone: 'bad', desc: 'この拠点への工作の目標値+2' },
  疫病: { ttl: 4, tone: 'dark', desc: '毎ターン守備兵-8%' },
  飢餓: { ttl: 3, tone: 'dark', desc: '毎ターン守備兵-8%・士気低下' },
  祝福: { ttl: 5, tone: 'good', desc: '毎ターン兵糧+20' },
  民心掌握: { ttl: 6, tone: 'good', desc: '毎ターン予備兵+15' },
  恐怖支配: { ttl: 6, tone: 'dark', desc: '税収1.5倍' },
  借金: { ttl: 6, tone: 'bad', desc: '毎ターン金-25' },
  疑心暗鬼: { ttl: 4, tone: 'info', desc: 'この拠点への工作の目標値-1' },
};

export const CHAR_TAGS: Record<string, TagDef> = {
  負傷: { ttl: 3, tone: 'bad', desc: '戦闘時の兵数上限-20%' },
  弱点看破: { ttl: -1, tone: 'info', desc: '弱点が判明している' },
  疑心暗鬼: { ttl: 4, tone: 'info', desc: '調略の目標値-1' },
  籠絡: { ttl: 5, tone: 'info', desc: '調略の目標値-2' },
  弱み: { ttl: -1, tone: 'dark', desc: '脅迫の目標値-2' },
  忠義: { ttl: -1, tone: 'good', desc: '離反しない' },
  毒: { ttl: 3, tone: 'dark', desc: '毎ターン兵数-10%' },
  恨み: { ttl: 6, tone: 'bad', desc: '調略の目標値+2' },
};

export const tagTtl = (table: Record<string, TagDef>, name: string) => (Object.hasOwn(table, name) ? table[name]!.ttl : 4);
export const tagTone = (name: string) =>
  (Object.hasOwn(BASE_TAGS, name) ? BASE_TAGS[name] : Object.hasOwn(CHAR_TAGS, name) ? CHAR_TAGS[name] : null)?.tone ?? 'info';
export const tagDesc = (name: string) =>
  (Object.hasOwn(BASE_TAGS, name) ? BASE_TAGS[name] : Object.hasOwn(CHAR_TAGS, name) ? CHAR_TAGS[name] : null)?.desc ?? '前代未聞の事態。工作の目標値-1';

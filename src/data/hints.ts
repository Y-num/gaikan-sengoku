/** 画面で使う「成功すると何が起きるか」の短い説明。効果の実体は gm/localGM.ts の EFFECTS */
import type { ModType } from '../core/types';

export const EFFECT_HINT: Record<string, string> = {
  poison: '敵兵が減り、次の戦いで敵が弱る', assassinate: '敵将の兵が大きく減る', bribe: '敵将がこちらに寝返りやすくなる（お金を使う）', seduce: '敵将が仲間になりやすくなる',
  threaten: '敵兵が逃げ、敵将がおびえる', arson: '敵兵と城の守りが減る', disinfo: '次の戦いで敵が同士討ちする', rumor: '敵兵が減り、敵将の忠誠が下がる',
  cultivate: '自分の島が育ち、毎朝の収入が増える',
  negotiate: 'その勢力と仲良くなる。停戦や同盟も', surrender: '敵兵が減る。守りが薄ければ無血で奪える', persuade: '敵将が仲間になりやすくなる', trade: 'お金と食料が手に入る',
  train: '味方が強くなる', pillage: 'お金と食料を奪う（悪人に近づく）', charity: '民に好かれ、味方の忠誠が上がる', infiltrate: '敵将の弱みが分かり、以後の作戦が成功しやすい',
  raid: '次の戦いで味方が先に動ける', sabotage: '城の守りが下がる', recruit: '控えの兵が増える', fortify: '自分の拠点の守りが固くなる', explore: 'お金や道具が見つかる',
  ritual: '次の戦いで敵が弱り、敵将が動けない', rescue: '兵が増え、敵将に感謝される', kidnap: '敵将を捕まえる', feast: '相手と仲良くなる', duel: '勝てば敵将の兵が大きく減る', flood: '敵兵と城の守りが大きく減る',
  revolt: '敵の町で暴動が起き、毎日兵が減る', pray: '味方の士気が上がる', gamble: 'お金が増える（負けると減る）', craft: '次の戦いで使える仕掛けを作る',
  independ: '新しい勢力として独立する', submit: '強い勢力の子分になる（毎日お金を納める）', declare_war: 'その勢力と戦争になる', other: '思いがけない効果が起きる',
};

export const MOD_HINT: Record<ModType, string> = {
  poison: '開戦時に敵の兵が減る', burn: '開戦時に敵の兵が減る', weaken: '開戦時に敵の兵が減る', defect: '敵将が味方になって戦う', first_strike: '味方が先に動く', ambushed: '敵が先に動く',
  disable_class: '敵の一部隊が動けない', confuse: '敵が同士討ちする', gate_open: '城の守りを無視できる', reinforce: '援軍が来る', buff_atk: '味方の攻撃が上がる', buff_def: '味方の守りが上がる',
  alert: '敵が守りを固めている', stun_lord: '敵将がしばらく動けない',
};

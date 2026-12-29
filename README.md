# 骸冠戦国 ─灰狼戦記─

スマホ縦画面向けの1人用ブラウザゲーム。自由入力できるTRPG × 8拠点の地域制圧 × 6vs6ドット絵バトル。

```bash
npm install
npm run dev      # http://localhost:5173 （同じWi-Fiのスマホからは表示される Network の URL）
npm run build    # 型チェック + dist/ へビルド
npm run preview  # ビルド結果の確認
npm test         # ルールの単体テスト + 全編自動プレイ
```

## 遊び方
- **策**：提案をタップするか、何でも書いて「実行」（1手 = AP1）。敵への工作は次の戦いの開幕に発動する。
- **出陣**：地図で拠点を選び、編成して攻める（AP2）。戦闘中の「奇策」で降伏勧告・捕獲・自由行動。
- **夜を明かす**：APが回復し、敵も動く。30日以内に全拠点を平定（制圧・同盟・従属）すれば勝利。

## AI-GM（任意）
既定は通信不要の内蔵GM。設定から Gemini / OpenAI互換（Ollama・LM Studio など）/ Claude に切り替えられる。
キーはこのブラウザの localStorage に平文で保存され、指定したエンドポイントにだけ送られる。ブラウザから直接APIを呼ぶため、キーを入れた状態で他人に端末を渡したり、キーを埋め込んで公開したりしないこと。通信に失敗した手は内蔵GMが引き継ぐ。

## 拡張する場所
| 変えたいもの | ファイル |
|---|---|
| 世界観・勢力 / 拠点 / 武将 | `src/data/world.ts` / `bases.ts` / `characters.ts` |
| ドット絵 / 兵種 / スキル | `src/data/sprites.ts` / `classes.ts` / `skills.ts` |
| イベント / 行動の解釈・語り | `src/data/events.ts` / `intents.ts` |
| AI-GMへの指示 | `src/gm/prompt.ts` |
| 状態変更の検証 | `src/core/patch.ts`（GMの出力は必ずここを通る） |

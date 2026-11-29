# shared/session-log — セッションログ解析の共通部品

ココフォリアのログ（HTML / テキスト）から判定ロールを取り出す部品。画面（DOM）には触らない。

| ファイル | グローバル | 使っているツール | 中身 |
|---|---|---|---|
| `growth-parser.js` | `TrpgSessionLog.growth` | CoC成長チェッカー、CoC GMセッションモニター | 成長チェッカー v2.72 の解析部分（`parseRolls`、`buildGrowthCandidates(rolls, mode, includeParamRolls)`、`sortSkillsByPriority` など）。文言は `setTranslator(fn)` で差し替え |
| `dice-parser.js` | `TrpgSessionLog.dice` | ダイス解析アナライザー、CoC GMセッションモニター | ダイス解析 v1.385 の parser.js 全体と判定分類（`classifyRoll(roll, options)`、`getOutcomeCounts`）、`countCocCommandTypes`、画面なしで同じ手順を行う `analyzeText(raw, options)` |

2ツールの解析は元々別物で、数え方も違う（成長チェッカーは1行1ロール、ダイス解析は `x2`・`CBRB` を複数ロールとして数えるなど）。移したときに挙動を変えないことを優先して、2つは別ファイルのまま共通化している。

## 回帰テスト

`tests/fixtures/` は架空のログ（6版・7版、テキスト・HTML、エスケープされた改行）。`tests/expected.json` は、移す前の2ツールを実ブラウザで動かして記録した結果（成長は4つの出し方×能力値ロール有無、ダイスはSAN・素の1D100のクリファン設定4通り）。

```sh
node --test shared/session-log/tests/session-log.test.mjs
```

Node では DOMParser が無いので、HTMLのログはテキストとしてしか比べられない。HTMLの分は移行時にブラウザで全パターン一致を確認した。

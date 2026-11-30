# shared/color-names — 色名データ（和名・英名）

テーマカラー検索（CoC GMセッションモニター v0.50〜）で使う色名データ。ブラウザから `fetch` で読むだけの静的JSON。

| ファイル | 件数 | 形式 |
|---|---|---|
| `colors-ja.json` | 977 | `{ meta, colors: [{ n: 色名, h: 色コード(6桁), k: 読み(ひらがな), r: ローマ字, e: 英訳・別名, s: 出典キー, j: JIS慣用色名なら1 }] }` |
| `colors-en.json` | 35,759 | `{ meta, colors: [[名前, 色コード(6桁), 出典の番号]] }`（番号は `meta.sources` の順） |

`meta.sources` に出典・ライセンス・URLを入れてある。画面では出典の一覧をリンクつきで表示すること。

## 出典とライセンス

npm パッケージ [color-name-lists](https://github.com/meodai/color-name-lists) 3.34.0 と [color-name-list](https://github.com/meodai/color-names) 14.86.0 から、ライセンスがはっきりしたリストだけを使う。

| キー | リスト | ライセンス |
|---|---|---|
| wpjp | 英語版Wikipedia「Traditional colors of Japan」（和名・ローマ字・英訳、228色） | CC BY-SA（帰属表示・継承） |
| wpja | 日本語版Wikipedia「[色名一覧](https://ja.wikipedia.org/wiki/色名一覧)」（あ〜わ）と「[日本の色の一覧](https://ja.wikipedia.org/wiki/日本の色の一覧)」（749色。伝統色・JIS慣用色名・カタカナ色名、読みつき） | CC BY-SA 4.0 |
| css | CSS / HTML named colors | MIT |
| xkcd | XKCD color survey | CC0 |
| wada | 和田三造『配色総鑑』Vol. I（英名） | CC0 |
| werner | Werner's Nomenclature of Colours | CC0 |
| ridgway | Ridgway's Color Standards and Color Nomenclature (1912) | CC0 |
| iscc | ISCC-NBS Universal Color Language | CC0 |
| thesaurus | The Color Thesaurus | CC0 |
| ntc | Name That Color (ntc.js) | MIT |
| cnl | Color Name List (meodai/color-names) | MIT |

- `colors-ja.json` は Wikipedia 由来なので CC BY-SA。wpja は `build/wikipedia-ja.tsv`（2026-11-30 にブラウザで表から色コード・名前・別名・JIS印だけを抜き出したもの）から作る。再配布・改変する場合は出典を明記し、同じライセンスで公開すること。
- 検討して使わなかったサイト：原色大辞典（colordic.org）・カラーサイト.com は再利用の許諾が無く All Rights Reserved、paletadecolores.org は利用規約で大量コピー（スクレイピング）を禁止しているため取り込まない。
- 使っていないもの：nippon-colors（元データの出所が不明確）、英語版 Wikipedia / X11 / Crayola 系（CC BY-SA や出所不明）、RAL・Windows（ライセンス不明）。
- 英名は大小文字を無視した「名前＋色コード」で重複を除いた（同じ名前でも色が違えば両方残る）。優先は表の上から。
- wpjp の読み `k` はローマ字（ヘボン式）からの自動変換。長音は「う」（ō → おう）。原典の読みとは違うことがある。

## 作り直し

```sh
npm pack color-name-lists@3.34.0 color-name-list@14.86.0   # 適当な作業用フォルダで
# それぞれ展開して package/ を渡す
node shared/color-names/build/build.mjs <color-name-lists/package> <color-name-list/package>
```

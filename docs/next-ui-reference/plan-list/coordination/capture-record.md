# Plan List — 撮影・比較記録（2026-11-19）

この記録は作業側の検証資料であり、製品UIの引き渡し対象には含めない。

## 対象の固定

- PR: #103、Branch: `next/ui-reference/plan-list`
- 静的HTMLの撮影・独立レビュー対象: `194cdd435c9c8146b44e36b0fe26b478e7beff2a`
- 元実装の固定SHA: `eb66e7d7633b07992219306c168cfc0b762b61fc`
- 独立したDetached HEADの検証用Cloneで撮影。対象PRの変更は `docs/next-ui-reference/plan-list/` のみであり、元実装の `app/`、`server/`、`shared/`、依存関係・起動設定は固定SHAと同じ。元画面はこの同一の実装からproduction buildして配信した。
- この追加変更はPNGと撮影記録のみ。HTML・CSS・挙動仕様の修正、Ready化、Mergeは行わない。

## 環境と成果物

Google Chrome 157.0.8103.79 / macOS / headless / Playwrightで実ブラウザ撮影。Desktop 1440×1000、Mobile 390×844 CSS px、DPR 1、Zoom 100%、ja-JP / Asia/Tokyo / Light。Mobileは狭幅Viewportの検証であり、実機検証ではない。

撮影時間は2026-11-19 21:00–21:03 JST。個別時刻・PNG寸法・ファイルのSHA-256は [capture-manifest.json](../package/screenshots/capture-manifest.json)、画像一覧と中立な撮影条件は [screenshots/README.md](../package/screenshots/README.md) に記録した。PNG 22枚を直接保存し、加工していない。

Font・画像の読込と2回の描画フレームを待ち、ポインタを画面左上へ移して保存。DM SansとNoto Serif JPの使用Faceは読込成功。撮影中のpageerror・requestfailedは0件。HTTP 503による意図的な失敗応答はrequestfailedとは区別した。SpinnerのAnimationは停止していない。

## 状態の再現方法

| 画像Prefix | 再現条件 |
| --- | --- |
| `static-normal` | 未変更の `package/index.html`。表示Fixtureの順序・表紙 |
| `static-empty/error/loading` | 未変更の `package/states/*.html` |
| `original-normal` | 元アプリを新規起動、`/travel-plans` を直接開く。初期Seed 5件、全Visitが空 |
| `original-matched-fixture` | ホームから一覧へSPA遷移し、一覧GETの応答だけを比較用データへ差し替える。表示順を静的Fixtureと同じにし、地中美術館 / 清水寺 / 大通公園 / 兼六園のVisitを割り当て、最後の1件はVisitなし。元のRendererを使う |
| `original-empty` | ホームから一覧へSPA遷移し、一覧GETへ `200 []` を返す |
| `original-error` | 同じ遷移で一覧GETへHTTP 503を返す。Inline AlertとToastの出現・入場Animation完了を待つ |
| `original-loading` | 同じ遷移で一覧GETを未完了のまま保持。初回のカードなしLoadingを保存 |
| `original-refresh-loading` | 初期Seedの通常表示後、Keyboardで更新を実行し、一覧GETを未完了のまま保持。既存5カードが背後に残る |
| `original-refresh-error` | 上記の保留GETをHTTP 503で完了。Alert・Toast表示後に保存 |

差し替えはBrowserのRequest interceptionのみ。Serverの保存データ、ソースコード、HTML/CSSを変更していない。SSRで最初の文書を返す際の取得は完了を待つため、初回Loading画像はSPA遷移時のものと区別する。

## 比較時の観測

| 観点 | 観測結果 |
| --- | --- |
| 通常表示 | 同一Fixture比較では、採取したWorkspace / Heading / Card / Image / Status / Dates / Cue / Refreshの寸法・Computed Styleが両Viewportで一致。DesktopのNav横位置は説明用ラベル除外に伴って移動し、Footerも意図的に除外されている |
| SeedとFixture | 元の順番は島とアート→金沢→京都→雪景色→冬の海。静的Fixtureは島とアート→京都→雪景色→金沢→冬の海。元のSeedは全Fallback、Fixtureは複数の画像例。この差をCSS差と扱わない |
| Empty / Inline Error | 文言と表示位置・寸法を照合。元画面のErrorには別途Toastが表示される |
| Loading | 元のBackdropは `rgba(28,29,28,.62)`、静的Previewは `.74`。DesktopのSpinner要素上端は元477px / 静的423px、Label上端は元615px / 静的553px。Mobileは元399px / 静的345px、Labelは元537px / 静的475px。Spinner寸法110pxは一致 |
| 再取得失敗 | 両Viewportで、成功5件→更新中5件→HTTP 503完了後0件。AlertとToastを表示。更新ボタンは再び有効になり、Keyboard Focusも戻る |
| Error通知 | 503では「現在、一覧を読み込めません。少し時間をおいてお試しください。」を表示。3秒後も残り、再試行成功後も残る。Adapter設定はErrorの `autoClose: false` |
| 画像 | SVG 12点（Illustration 11点＋更新アイコン）の原本とコピー、およびSpinnerのライセンスがByte一致 |
| CSS | shared.cssの58規則は元Global / Layoutの規則と一致。Page 11・Card 16・LoadingOverlay 19・LoadingIndicator 11規則もScope解除後に一致。Refreshの7規則はAsset URLの相対位置調整を除いて一致。追加の `.static-loading-preview` は元Loadingと別の外観を適用している |

## 追加の操作・表示検証

- 320 / 390 / 560 / 561 / 620 / 621 / 820 / 821 / 1440pxで元画面・静的HTMLを確認。横Overflowなし。560pxのHeader折返し、620pxのCard 2カラム境界、WorkspaceのPaddingが対応する。
- 320pxで80文字のTitle・9地域・30カードを、Browser内のDOMだけへ一時的に設定したStress検証。元画面・静的HTMLとも横Overflowなし。この合成ケースの画像は追加していない。
- 元Rendererで「先頭Visitに割当あり」「先頭未割当・後続に割当あり」「全Visit未割当」「Visitなし」をRequest fixtureで確認。後続の兼六園を採用し、未割当 / VisitなしではFallback。複数地域は「関西・中国」。
- Desktop / Mobileとも、KeyboardによるCardの外周Focus（2px / Offset 3px）と、Title以外のCard余白からの詳細Navigationを確認。静的HTMLもFocus CSSが一致。作成・Headerリンクの目的URLとLink/Button semanticsはDOM・ソースで照合した。
- 元のLoading中に更新ButtonがDisabled、WorkspaceがBusy、Tab / EscapeでもModalが開いたままであることを確認。Errorから更新による回復も確認した。
- `npm ci --offline`、`npm run build` が成功。既存の `tests/ui/PlaceIllustration.test.ts` と `tests/ui/LoadingOverlay.test.ts` は計19件成功。Full suite / Typecheckはこの資料・画像の追加Scopeでは再実行していない。

## 残る範囲

Loading外観、失敗後のカード・Toast仕様、訪問先とAssetの対応表についてはPRの独立Reviewで指摘する。撮影の完了はPackageの受入完了を意味しない。静的ページは操作実装ではなく、Modalの抑止を静的HTMLで実装済みとは扱わない。Chrome以外、Touch実機、スクリーンリーダー、すべての遷移先のE2Eは未検証。

`original-*` は比較用に元の説明ラベル・Footerを残す。製品UIだけを引き渡す際は除外する。今回の画像・記録追加後も、HTML/CSS/behaviorの修正と再確認は別の作業として残る。

## P2対応後の保存場所（追加記録）

撮影時点のPNG22枚のうち、技術紹介文言を含む元画面の14枚と、修正前の静的Error/Loading計4枚は `coordination/evidence/screenshots/` に同一Git Blobのまま保存する。元のCapture Manifest全件も `coordination/evidence/capture-manifest-review.json` に移管した。引き渡し用 `package/screenshots/` には有効な通常・Empty各Desktop/Mobileのみを残す。

元画面のスクリーンショットを加工して文字だけ消したわけではない。製品UIのみの独立参照は静的HTMLで表現し、変更後のError/Loadingは新たな実ブラウザ撮影とReviewer照合が必要。

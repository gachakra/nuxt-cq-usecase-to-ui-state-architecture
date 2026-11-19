# 旅行プラン一覧 — 製品UI用スクリーンショット

製品向けの参照に、内部アーキテクチャを紹介する文字を含む画像は入れない。画像の特定部分を塗りつぶすなどの後加工はせず、元実装の比較用画像は作業側で別に保管する。

## 現在含まれている、実ブラウザ撮影済み画像

| 状態 | Desktop | Mobile |
| --- | --- | --- |
| 通常表示 | [画像](static-normal-desktop.png) | [画像](static-normal-mobile.png) |
| 0件表示 | [画像](static-empty-desktop.png) | [画像](static-empty-mobile.png) |

上記は2026-11-19、macOSのHeadless Chrome 157.0.8103.79、DPR 1、Light Mode、ja-JP、Asia/Tokyo、Desktop 1440×1000 / Mobile 390×844で撮影。Google Fontsは読込成功。個別画像のSHA-256と条件は [capture-manifest.json](capture-manifest.json) を参照する。

## 再撮影待ち（未完了）

- **Error**：修正した `states/error.html` には右上のError Toastを追加した。Desktop・Mobileで再撮影し、元の製品UIの通知と外観を照合する。旧スクリーンショットは更新前のため同梱しない。
- **Loading**：修正した `states/loading.html` / CSSでは元のBackdrop透過率・Spinner・Label配置を再現する。Desktop・Mobileで再撮影・検証する。旧スクリーンショットは同梱しない。
- 元画面（技術紹介文言を含む）と、修正前Error / Loadingの旧画像は作業側 `coordination/evidence/screenshots/` にそのまま隔離し、証拠として保持している。正式な製品向け資料には含めない。

**画像が再撮影されるまでは、Loading・ErrorについてブラウザのVisual受入完了とは扱わない。** スクリーンショットはアプリの動作実装ではない。

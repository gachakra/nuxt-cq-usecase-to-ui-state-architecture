# 実ブラウザのスクリーンショット

2026-11-19に撮影したPNG 22枚。すべてブラウザの描画を直接保存したもので、画像の生成・合成・修整は行っていない。画像ごとの撮影時刻、寸法、表示条件、SHA-256は [capture-manifest.json](capture-manifest.json) に記録する。

## 共通条件

| 項目 | 条件 |
| --- | --- |
| ブラウザ | Google Chrome 157.0.8103.79、macOS、headless |
| Desktop | Viewport 1440 × 1000 CSS px |
| Mobile | Viewport 390 × 844 CSS px。画面幅の確認であり、実機・Touch端末の検証ではない |
| 拡大率・密度 | Zoom 100%、devicePixelRatio 1 |
| 言語・表示 | ja-JP、Asia/Tokyo、Light、reduced-motion: no-preference |
| Font | Google Fontsへの通信に成功。使用文字に必要なDM Sans 400/600、Noto Serif JP 500/600の読込を確認 |
| 配信 | ローカルHTTP。元画面はproduction build、静的HTMLは同梱ファイルをそのまま配信 |
| 保存範囲 | 通常・Empty・Error・同一Fixture比較はfull-page。LoadingはViewport全体 |
| 撮影時 | Fontと画像の読込後、ポインタは画面左上。Spinnerは稼働中の任意の位相で保存 |

`static-*` がこのパッケージの静的HTML、`original-*` が比較用の元画面。**製品UIの外観参照には `static-*` を用いる。** `original-*` には元画面の説明用ラベル・Footerもそのまま写っており、比較検証用として扱う。製品UIのみを引き渡す際は `original-*` を同梱対象から除く。

## 画像一覧

各行にDesktopとMobileの2枚がある。

| 対象・状態 | Desktop | Mobile |
| --- | --- | --- |
| 静的HTML・通常 | [画像](static-normal-desktop.png) | [画像](static-normal-mobile.png) |
| 静的HTML・Empty | [画像](static-empty-desktop.png) | [画像](static-empty-mobile.png) |
| 静的HTML・Error | [画像](static-error-desktop.png) | [画像](static-error-mobile.png) |
| 静的HTML・Loading | [画像](static-loading-desktop.png) | [画像](static-loading-mobile.png) |
| 元画面・通常の初期データ | [画像](original-normal-desktop.png) | [画像](original-normal-mobile.png) |
| 元画面・静的HTMLと同じ表示Fixture | [画像](original-matched-fixture-desktop.png) | [画像](original-matched-fixture-mobile.png) |
| 元画面・Empty | [画像](original-empty-desktop.png) | [画像](original-empty-mobile.png) |
| 元画面・初回取得失敗 | [画像](original-error-desktop.png) | [画像](original-error-mobile.png) |
| 元画面・初回取得中 | [画像](original-loading-desktop.png) | [画像](original-loading-mobile.png) |
| 元画面・再取得中 | [画像](original-refresh-loading-desktop.png) | [画像](original-refresh-loading-mobile.png) |
| 元画面・再取得失敗 | [画像](original-refresh-error-desktop.png) | [画像](original-refresh-error-mobile.png) |

## 表示条件と比較の読み方

- 静的HTMLは `index.html` と `states/{empty,error,loading}.html` を変更せず撮影した。通常表示は `fixtures/sample-plans.json` に対応する5件。
- 元画面の通常表示は、再起動直後の初期データ5件。順番は「島とアート → 金沢 → 京都 → 雪景色 → 冬の海」で、すべて訪問先未登録のためFallback画像となる。静的HTMLの順番・表紙とは表示条件が異なる。
- `original-matched-fixture-*` は、静的HTMLと同じタイトル順・日付・地域・状態・表紙になるテストデータを元画面へ渡した比較。表紙の例を含むため、通常の保存データを示す画像ではない。
- 元画面のEmpty / 初回Error / 初回Loadingは、ホームから一覧へ遷移し、一覧の取得結果をそれぞれ0件・失敗・未完了に制御した。初回Loadingはページ内遷移時の観測であり、最初の文書取得中の画面ではない。
- 再取得中 / 再取得失敗は、通常表示の後で更新ボタンを操作し、その取得を未完了・失敗にした。元画面のHTML・CSS・表示ロジックは変更していない。
- 元画面のError画像には実際の通知も写る。静的Error HTMLはInline Alertのみ。Loadingの背景・配置にも差がある。画像が揃ったことはVisual受入条件の完了を意味しない。

本撮影はChromeによる確認。ほかのブラウザ、実機、スクリーンリーダーの確認結果を含まない。

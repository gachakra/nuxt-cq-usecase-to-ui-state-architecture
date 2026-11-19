# 状態別スクリーンショットの撮影条件

通常・0件・Error・LoadingのDesktop / Mobile、計8枚の実ブラウザ画像を収録する。個別の撮影時刻・Viewport・PNG寸法・SHA-256は [capture-manifest.json](capture-manifest.json) を参照。

## 条件

| 項目 | 条件 |
| --- | --- |
| 撮影日 | 2026-11-19 |
| ブラウザ | macOS、Headless Google Chrome 157.0.8103.79 |
| Desktop | Viewport 1440 × 1000 CSS px |
| Mobile | Viewport 390 × 844 CSS px。実機ではなく狭幅での描画確認 |
| 密度・表示 | DPR 1、Zoom 100%、Light、ja-JP、Asia/Tokyo、reduced-motion: no-preference |
| Font | Google Fontsの使用Face読込成功。DM Sans / Noto Serif JP |
| 配信 | 同梱HTML・CSS・SVGを変更せずローカルHTTPで配信 |
| 撮影時 | Font・画像の読込と描画を待ち、ポインタを画面左上へ移動。PNGを直接保存し、加工していない |
| 保存範囲 | 通常・0件・Errorはfull-page、LoadingはViewport全体。SpinnerのAnimationは稼働中の任意の位相 |

## 状態と画像

| 状態 | 表示元 | Desktop | Mobile |
| --- | --- | --- | --- |
| 通常 | `index.html` | [画像](static-normal-desktop.png) | [画像](static-normal-mobile.png) |
| 0件 | `states/empty.html` | [画像](static-empty-desktop.png) | [画像](static-empty-mobile.png) |
| Error | `states/error.html` | [画像](static-error-desktop.png) | [画像](static-error-mobile.png) |
| Loading | `states/loading.html` | [画像](static-loading-desktop.png) | [画像](static-loading-mobile.png) |

通常表示は `fixtures/sample-plans.json` に対応する5件。ErrorはInline Alertと503時の通知文言を持つ静的HTML、Loadingはカードなしの静的HTMLを撮影した。通常・0件は21時台、Error・Loadingは23時台（JST）の撮影である。

すべて静的HTMLの外観参照であり、Navigation・再取得・通知を閉じる操作・Modalの抑止動作を実装した画像ではない。これらの操作は `behavior.md` を参照する。

## 外観照合の範囲

LoadingはBackdropの `rgba(28,29,28,.62)` と、Spinner・Labelの位置・寸法が両Viewportで一致することを確認した。

**ErrorのToastは外観確定前。** 390pxでは比較対象が画面上端から全幅390pxで表示するのに対し、この静的HTMLは上14px・右14pxの320px幅で表示する。文字も比較対象の16pxに対し14pxであり、Desktopの通知の高さ・文字折返し・アイコン配置にも差がある。今回のError画像は同梱HTMLの実際の描画記録であり、外観の一致が完了した参照とは扱わない。

この記録はChromeによる描画確認。ほかのブラウザ、Touch実機、スクリーンリーダーの検証結果は含めない。

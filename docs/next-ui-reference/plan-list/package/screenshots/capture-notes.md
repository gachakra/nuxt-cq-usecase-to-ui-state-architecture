# 状態別スクリーンショットの撮影条件

この資料の画像は静的HTMLをChromeで実際に描画したものです。画像は加工していません。現在のPackageに残る通常・0件・Loadingの**6枚**は撮影時点のHTML/CSSに対応します。**ErrorのDesktop / MobileはToastのレイアウト変更後の再撮影待ち**です。

## 撮影条件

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
| 保存範囲 | 通常・0件はfull-page、LoadingはViewport全体。SpinnerのAnimationは稼働中の任意の位相 |

## 画像

| 状態 | 表示元 | Desktop | Mobile |
| --- | --- | --- | --- |
| 通常 | `index.html` | [画像](static-normal-desktop.png) | [画像](static-normal-mobile.png) |
| 0件 | `states/empty.html` | [画像](static-empty-desktop.png) | [画像](static-empty-mobile.png) |
| Loading | `states/loading.html` | [画像](static-loading-desktop.png) | [画像](static-loading-mobile.png) |
| Error | `states/error.html` | 再撮影待ち | 再撮影待ち |

個別画像の撮影時刻・Viewport・PNG寸法・SHA-256は [capture-manifest.json](capture-manifest.json) を参照します。

Loadingは背景の透明度とSpinner・Labelの寸法・座標が元画面と一致することをDesktop/Mobileで確認しています。Error Toastの文字・余白・SVG・Mobile全幅表示は元Styleに合わせて更新したものの、**更新後の実ブラウザ比較はまだ行われていません**。対応するスクリーンショットが再撮影されるまでは外観の受入完了を主張しません。

このPackageのHTMLは見た目の参照であり、Notificationの閉じる操作・Navigation・再取得・Modal抑止などの実動作を実装したものではありません。詳しくは `behavior.md` を参照します。

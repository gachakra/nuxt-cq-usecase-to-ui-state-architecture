# 状態別スクリーンショットの撮影条件

この資料の画像は静的HTMLをChromeで実際に描画したものです。画像は加工していません。通常・0件・Loading・ErrorのDesktop / Mobile、**計8枚**を収録します。ErrorはToastのレイアウト変更後のHTMLをそのまま撮影したものです。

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
| 保存範囲 | 通常・0件・Errorはfull-page、LoadingはViewport全体。SpinnerのAnimationは稼働中の任意の位相 |

## 画像

| 状態 | 表示元 | Desktop | Mobile |
| --- | --- | --- | --- |
| 通常 | `index.html` | [画像](static-normal-desktop.png) | [画像](static-normal-mobile.png) |
| 0件 | `states/empty.html` | [画像](static-empty-desktop.png) | [画像](static-empty-mobile.png) |
| Loading | `states/loading.html` | [画像](static-loading-desktop.png) | [画像](static-loading-mobile.png) |
| Error | `states/error.html` | [画像](static-error-desktop.png) | [画像](static-error-mobile.png) |

個別画像の撮影時刻・Viewport・PNG寸法・SHA-256は [capture-manifest.json](capture-manifest.json) を参照します。

Loadingは背景の透明度とSpinner・Labelの寸法・座標が元画面と一致することをDesktop/Mobileで確認しています。

Errorは2026-11-19 23:57 JSTに再撮影しました。Toastの位置・寸法はDesktopで x=1108 / y=20 / 312×100px、Mobileで x=0 / y=0 / 390×76pxとなり、比較対象と一致します。文字の折返し、Error / CloseのSVG形状、Closeの44×44px操作領域とFocus表示も照合済みです。

**収録済みError画像2枚には、本文が比較対象より1px上に表示される差が残っています。** これは固定行高指定を持つ旧CSSで撮影した画像です。現在のCSSでは固定`line-height: 24px`を削除し、元画面と同じ`normal`へ戻していますが、**その修正後の画像はまだ再撮影されていません**。したがって、この2枚は撮影時点の忠実な記録であり、最新CSSの描画結果や完全な画素一致を示すものではありません。

このPackageのHTMLは見た目の参照であり、Notificationの閉じる操作・Navigation・再取得・Modal抑止などの実動作を実装したものではありません。詳しくは `behavior.md` を参照します。

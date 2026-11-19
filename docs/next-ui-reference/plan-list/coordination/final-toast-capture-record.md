# Plan List — Toast最終再撮影・再レビュー

2026-11-19 23:57 JSTの撮影と、2026-11-20の再レビューの記録。作業側の資料であり、製品UIの引き渡し対象には含めない。

## 対象

- 修正対象: `bda4027fb8b3f2cbc29cb67a6ab1a8131b23a66c`
- 撮影・再レビュー対象: `af0d7656857e0ac9caa14df0792c43a11f2b0895`。後続差分は製品向けREADME 2ファイルの整理のみで、撮影したHTML/CSSは同じ。
- 元実装: `eb66e7d7633b07992219306c168cfc0b762b61fc`
- 独立CloneのDetached HEADで検証。Application / Server / 依存関係 / 起動設定は元実装と不変。既に確認済みのLoading・Refresh失敗・画像選択は、所有ファイルが変わっていないため前回結果を維持した。
- 今回の追加変更はスクリーンショット、Manifest、撮影記録のみ。HTML / CSS / behavior / Fixture / READMEの編集は行わない。

## 撮影条件と証拠

macOS、Headless Google Chrome 157.0.8103.79、Desktop 1440×1000 / Mobile 390×844 CSS px、DPR 1、Zoom 100%、ja-JP、Asia/Tokyo、Light、reduced-motion: no-preference。Google Fontsと画像の読込を待ち、ポインタを左上へ移してfull-page PNGを直接保存した。Browserのpageerror / requestfailedは0件。画像の加工は行っていない。

静的HTMLは `package/states/error.html` を未変更で配信。元画面は同じproduction buildでホームから一覧へSPA遷移し、一覧GETだけをHTTP 503へ制御した。Toastの入場Animation完了後に撮影した。

| 対象 | Desktop | Mobile |
| --- | --- | --- |
| 当時のStatic Error（行高修正前） | [画像](evidence/screenshots/before-normal-line-height-static-error-desktop.png) | [画像](evidence/screenshots/before-normal-line-height-static-error-mobile.png) |
| 今回の元画面 | [画像](evidence/screenshots/toast-final-original-desktop.png) | [画像](evidence/screenshots/toast-final-original-mobile.png) |

製品向けManifestは今回のStatic Error 2枚を追加し、計8枚とした。旧Error画像と元画面の比較証拠は作業側に保持する。元画面の説明用ラベル・Footerを製品向け画像へ混入させていない。

## 一致した点

| 対象 | Desktop（元 / 静的とも同値） | Mobile（元 / 静的とも同値） |
| --- | --- | --- |
| Container x / y / 幅 / 高さ | 1104 / 16 / 320 / 124 | 0 / 0 / 390 / 76 |
| Toast x / y / 幅 / 高さ | 1108 / 20 / 312 / 100 | 0 / 0 / 390 / 76 |
| Message x / y / 幅 / 高さ | 1152 / 34 / 210 / 72 | 44 / 14 / 288 / 48 |
| Error SVG x / y / 幅 / 高さ | 1122 / 60 / 20 / 20 | 14 / 28 / 20 / 20 |
| Close Button x / y / 幅 / 高さ | 1368 / 28 / 44 / 44 | 338 / 8 / 44 / 44 |
| Close SVG x / y / 幅 / 高さ | 1383 / 42 / 14 / 16 | 353 / 22 / 14 / 16 |

Font 16px / sans-serif / #757575、本文の折返し、ToastのPadding・Shadow・角丸が一致。Error / CloseのSVG Pathも文字列一致。FocusのOpacity Transitionと描画を待った後は、CloseのFocus表示が双方とも2px solid #526d5c / Offset 2px / Opacity 1となった。Focus直後の途中状態を最終表示として比較していない。

`vue3-toastify-MIT.txt` はインストール済み `vue3-toastify@0.2.9` のLICENSEとByte一致する。Packageに元Repository URL・Commit SHA・Nuxt/CQの説明・作業側へのPathを含む箇所は検出していない。前回の内部作業文言は整理されている。

## 残る本文の1px差

`.static-toast__message` は `line-height: 24px`、元の本文は `normal`。要素矩形と行間の長さが同じでも、文字の実際の描画位置が異なる。

| Text Rangeの各行上端 | 元画面 | 静的HTML |
| --- | --- | --- |
| Desktop | 38 / 62 / 86 | 37 / 61 / 85 |
| Mobile | 18 / 42 | 17 / 41 |

保存した未変更HTMLのPNGで、本文領域の差分はDesktop 3489 / 15120 pixels、Mobile 3504 / 13824 pixels。Staticの文字を比較上で下へ1pxずらすと、両Viewportとも本文領域の差分は0となった。

原因確認のため、**検証環境内のBrowserだけ**でStaticの行高を `normal` に変更する実験を追加した。Text Range上端は元画面と一致し、本文領域のPNG差分はDesktop / Mobileとも0。これはソース修正や納品画像ではなく、原因を確認する一時実験である。製品向けPNGにはこの実験を使わず、現行HTMLのまま保存している。

Toast矩形全体のPNG差分はDesktop 3517 / 31200 pixels、Mobile 3528 / 29640 pixels。本文以外ではError SVGの外縁24 pixelsに最大1階調差を観測した。SVG Pathと矩形は一致しており、この小さなRaster差の原因までは確定していない。Close SVG領域の差分は0。画面全体には、意図的な説明ラベル・Footer除外に伴う差があるため、全画面のPNG一致は主張しない。

本文の行高を元と同じ `normal` に戻す、または24px指定を削除する修正をPRで提案する。前回の大きな位置・幅・文字サイズ・SVG・FocusのP2は解消し、現在の残差は本文1pxのP3として報告する。Nuxt側Referenceは忠実性を確認するScopeであり、Next側でReact版Libraryの細部差を許容する方針とは混同しない。

## 残作業と検証範囲

README 2ファイルの内部作業文言は整理済み。今回Error 2枚を追加したため、収録数6枚 / Error再撮影待ちの記述は、8枚 / 撮影済み・本文1px残差ありへ更新する必要がある。RepositoryのREADME個別承認規則に従い、この追加ではREADMEを編集せず、具体案をレビューへ残す。

`npm ci --offline` とproduction buildに成功。Full suite / Typecheckや、変更されていない既存UIテストの再実行は行っていない。Chrome以外、Touch実機、スクリーンリーダーは未検証。React版LibraryをこのPRへ追加・評価していない。

PRはDraft・未Mergeを維持。元画面との完全な画素一致・Handoff受入完了は主張しない。

## 後続の修正・受入記録

上記は行高修正前の結果。旧Static Error 2枚はByteを変えず作業側へ保管し、リンクもその保存先を示す。`7fe7a4194141f565e06b2a49b63e8a1eeae20f25` で行高指定が削除され、最新ファイルの再撮影・受入結果は [handoff-acceptance-record.md](handoff-acceptance-record.md) に記録した。

## 今回の元画面PNGのSHA-256

| File | SHA-256 |
| --- | --- |
| `toast-final-original-desktop.png` | `6e97b55da9776298d34035caf9ecaab661b2e1755d8f657ee5451dc68db5dd35` |
| `toast-final-original-mobile.png` | `84e7e6f1358ed8d4f0d3a86e620fdcce661fe4923ac9a29c46007d3f72a56b4a` |

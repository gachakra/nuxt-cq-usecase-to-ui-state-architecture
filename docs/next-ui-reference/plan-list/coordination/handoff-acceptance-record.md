# Plan List UI Reference — 最終撮影・Handoff受入（2026-11-20）

作業側の記録。製品UIの引き渡し対象には含めない。

## 結論と範囲

**このNuxt側Reference PackageはHandoff受入可。未解決の実質的なP2 / P3はない。** 前回の本文1px差は修正後ファイルの撮影で解消を確認し、最大1階調のエッジRaster差はユーザー指定の許容範囲として明示する。Merge承認やNext実装の検証を意味しない。PRはDraft・未Mergeを維持する。

- 固定した修正・撮影対象: `7fe7a4194141f565e06b2a49b63e8a1eeae20f25`
- 前回レビュー対象: `dd76768f3d47a3eb10ad1b88a0cd5f36294093cb`
- 元実装: `eb66e7d7633b07992219306c168cfc0b762b61fc`
- 差分はToast本文の固定行高1行の削除と、撮影状態に関する文書のみ。Application / Server / dependencies / 起動設定、HTML、behavior、Fixture、Loadingの所有ファイルは変わっていない。
- Reviewerは単独で独立Cloneを使い、HTML / CSS / behavior / Fixtureを変更していない。README 2ファイルの撮影状況同期は [ユーザーの明示承認](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/103#issuecomment-7020577846) の範囲内で反映した。

## 実ブラウザ撮影

2026-11-20 05:03 JST、macOS / Headless Chrome 157.0.8103.79、Desktop 1440×1000 / Mobile 390×844 CSS px、DPR 1、Zoom 100%、ja-JP / Asia/Tokyo / Light、reduced-motion: no-preference。Fontと画像の読込・描画を待ち、ポインタを左上へ移し、full-page PNGを直接保存した。画像加工・Browser内のStyle上書きは行っていない。

Staticは修正後 `package/states/error.html` をそのままローカルHTTPで配信。元画面は同一のproduction buildからホーム→一覧へSPA遷移し、一覧GETだけをHTTP 503に制御した。Toastの入場Animation完了後に撮影した。Browserのpageerror / requestfailedは0件。

| 対象 | Desktop | Mobile |
| --- | --- | --- |
| 修正後Static Error | [画像](../package/screenshots/static-error-desktop.png) | [画像](../package/screenshots/static-error-mobile.png) |
| 同条件の元画面 | [画像](evidence/screenshots/accepted-toast-original-desktop.png) | [画像](evidence/screenshots/accepted-toast-original-mobile.png) |

旧Static Error 2枚は `evidence/screenshots/before-normal-line-height-static-error-*` にByteを変えず保管。過去の測定記録の参照先も旧画像へ修正し、新しい画像と混同させていない。新旧の撮影時刻・PNG寸法・SHA-256を区別した。

## 比較結果

| 確認項目 | Desktop | Mobile |
| --- | --- | --- |
| Toast x / y / 幅 / 高さ（CSS px） | 双方1108 / 20 / 312 / 100 | 双方0 / 0 / 390 / 76 |
| 本文の各行上端（CSS px） | 双方38 / 62 / 86 | 双方18 / 42 |
| 本文領域のPNG差分 | 0 / 15120 pixels | 0 / 13824 pixels |
| Toast矩形全体のPNG差分 | 28 / 31200 pixels、最大1階調 | 24 / 29640 pixels、最大1階調 |
| Error SVG外縁のPNG差分 | 24 / 400 pixels、最大1階調 | 24 / 400 pixels、最大1階調 |
| Close SVG領域のPNG差分 | 0 / 224 pixels | 0 / 224 pixels |
| Close操作領域 | 双方44×44px | 双方44×44px |
| Close Focus | 双方2px solid #526d5c / Offset 2px / Opacity 1 | 同左 |

Container / Toast / Body / Message / Error SVG / Close Button / Close SVGの全矩形が一致。Font・行高は16px / sans-serif / normal、文字色#757575、Padding・Shadow・角丸も一致し、Error / CloseのSVG Pathは文字列一致した。FocusはTransitionと描画完了を待って比較した。

微小差はエッジに限られ、最大でも色成分1階調。配置・形状・Path・色の指定が一致し、本文とCloseは画素差0であるため、形状不一致とは判定しない。ユーザーが明示したRaster差の許容範囲に含める。内部のRaster処理の原因特定や、すべてのPNG画素の完全一致は主張しない。

## Checklistと資料整合

| Checklistの範囲 | 受入に用いた証拠 |
| --- | --- |
| 参照元・DOM・文言 | 固定元SHAと対応Path、初回のDOM・文言比較を維持。説明用ラベル・Footer除外は意図した差として記録済み |
| CSS・Assets | 今回のToast再比較に加え、SVG 12点と原本のByte一致、相対Asset / CSS / HTMLの参照先存在、Toastライセンスと原本LICENSEのByte一致を再確認 |
| Responsive・Focus | 1440px / 390pxでToastの再撮影とFocus一致。既存の320～1440pxの境界・長文・多数カード・カード全体Navigationの確認結果は所有ファイルが不変のため維持 |
| Behavior | Loading、成功・Empty・失敗、更新Pending中5件→失敗確定後0件、通知の非自動消去・閉じる操作・再試行後の残存は前回結果を維持。behaviorは変更なし |
| 画像選択 | 割当11件・未割当14件・5探索ケース・Sample Plans 5件の照合結果を維持。Fixtureと元の画像選択実装は変更なし |
| 引き渡し境界 | 製品側は現行静的HTMLに対応する8枚のみ。元画面と旧画像は作業側へ分離。Package内に元Repository URL / Commit SHA / Nuxt・CQ説明 / Agent議論・作業側Pathの混入を検出していない |
| 撮影記録 | Error 2枚を実際の新しいPNGへ更新。Manifestの時刻・寸法・SHA-256、capture-notes、README 2件を同じ事実へ同期した |

この範囲で既存P2 / P3はすべて解消。新たな実質的な指摘はない。

## 検証の限界とPR状態

`npm ci --offline` とproduction buildに成功。今回の新しい検証は修正後ファイルのChrome描画・画素比較・資料/Asset整合。Application / dependenciesは不変のため既存UIテストやFull suite / Typecheckは再実行していない。Chrome以外、Touch実機、スクリーンリーダーは未検証であり、今回の受入範囲には含めない。

Next側のReact版Loading / Toastで細かな外観差を許容する判断は別の受入基準。本PRでReact実装・Library適合性・Directory構成を検証・指定していない。PRをReady化・Merge・Closeしない。

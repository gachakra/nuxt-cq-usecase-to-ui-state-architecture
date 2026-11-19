# Plan List — P2対応後の再撮影・再比較（2026-11-19）

作業側の記録。製品UIの引き渡し対象に含めない。

## 固定した対象

- 修正・再撮影対象: `242cbcd4e165418aad25e4168649e4163ea7269b`
- 初回レビュー対象: `45a0bf99cefe1786ab1901d775dc10da52db0b85`
- 元実装: `eb66e7d7633b07992219306c168cfc0b762b61fc`
- 独立したDetached HEADのCloneを使用。`app/`、`server/`、`shared/`、依存関係・起動設定は元実装から変更されていないことを確認した。
- この追加変更は撮影したPNG 4枚、Manifest、撮影・比較記録のみ。HTML/CSS/behavior、Fixture、既存READMEは変更しない。

## 撮影

2026-11-19 23:21–23:22 JST、macOS / Headless Chrome 157.0.8103.79、1440×1000 / 390×844 CSS px、DPR 1、Zoom 100%、ja-JP、Asia/Tokyo、Light。Google Fontsの使用Face読込成功。Fontと画像の読込・描画を待ち、ポインタを左上へ移動して保存した。画像加工やSpinnerの停止は行っていない。

`package/states/error.html` と `package/states/loading.html` をそのまま配信し、各2枚、計4枚を `package/screenshots/` へ追加した。Errorはfull-page、LoadingはViewport保存。旧Error/Loadingの画像を上書きしたものではない。既存の通常・Empty 4枚と併せ、製品向け画像は8枚となる。[撮影条件](../package/screenshots/capture-notes.md)と[Manifest](../package/screenshots/capture-manifest.json)に実際のファイル・時刻・寸法・SHA-256を記録する。

元画面も同じproduction build・Viewportで再表示し、ホームから一覧へのSPA遷移時に一覧GETをHTTP 503 / 未完了へ制御して比較した。元画面の新規比較画像は検証環境内だけへ保存し、Packageへ混入させていない。初回撮影22枚は、製品向けに残った4枚と `coordination/evidence/` へ移された18枚の全SHA-256を照合し、保持されていることを確認した。

## 独立した再比較

座標はCSS px、原点はViewport左上。Spinnerは110×110pxの要素矩形を測定する。Animationの位相による円の輪郭差は位置差と扱わない。

| 対象 | 元画面 | 修正後の静的HTML |
| --- | --- | --- |
| Desktop Loading Backdrop | rgba(28,29,28,.62) | 同じ |
| Desktop Spinner上端 | 477 | 477 |
| Desktop Label上端 | 615 | 615 |
| Mobile Loading Backdrop | rgba(28,29,28,.62) | 同じ |
| Mobile Spinner上端 | 399 | 399 |
| Mobile Label上端 | 537 | 537 |
| Desktop Toast矩形 x / y / 幅 / 高さ | 1108 / 20 / 312 / 100 | 1106 / 14 / 320 / 72 |
| Mobile Toast矩形 x / y / 幅 / 高さ | 0 / 0 / 390 / 76 | 56 / 14 / 320 / 72 |
| Toast文字 | sans-serif、16px、#757575 | DM Sansを先頭とするFont指定、14px、#333 |
| Desktop ToastのIcon上端 | 60（本文と中央揃え） | 28（上揃え） |
| Desktop Toastの角丸 | 4px | 6px |
| Mobile Toastの角丸 | 0 | 6px |

Loadingに関する初回P2は解消。Toastの外観には差が残り、実装担当へStyle/DOMの修正提案として返す。元の通知はContainer / Toast / Body / Icon / Closeの構造を持ち、Containerの320px幅・4px Paddingの内側にToastを置く。480px以下ではContainerを上端・全幅・Padding 0にし、Toastの角丸と下Marginを0にする。静的参照にはこのResponsive規則がない。

## 挙動と画像Fixture

- 両Viewportで成功5件→更新Pending中5件→503完了後0件を再確認。Pending中のBusy/Disabled、失敗後の再試行による回復が仕様と一致。
- 503時の通知文言は「現在、一覧を読み込めません。少し時間をおいてお試しください。」。3秒後・再試行成功後も1件残り、通知本文クリックで閉じること、Close ButtonをFocusしてEnterで閉じることを両Viewportで確認。通知の挙動に関する初回P2は解消。
- `place-illustrations.json` の割当11件・未割当14件を、元のPlace Seeds / Illustration対応と完全照合。全5探索ケースとSample Plans全5件の期待値を独立に計算して一致を確認した。
- さらに元Rendererへ5探索ケースの訪問先を含む応答を渡し、先頭割当・後続割当・全未割当・Visitなし・同一画像の共有を実ブラウザで確認。描画された5枚すべてが期待SVGと一致した。画像選択に関する初回P2は解消。

## 引き渡しと残差

元画面14枚と旧静的Error/Loading 4枚は作業側へ隔離され、PackageのPNG 8枚には元画面の技術紹介ラベル・Footerが写らない。Package内に元Repository URL・Commit SHA・Nuxt/CQの説明を含む箇所は検出していない。

ただし既存READMEのError/Loading「再撮影待ち」表記は今回の撮影後も残る。また `package/screenshots/README.md` は `coordination/evidence/screenshots/` を示し、`package/styles/plan-list.css` L424は「独立Reviewerの比較」を記載する。これらの作業側の記述を製品向け資料から除き、現在の撮影状況を反映することを再レビューで提案する。README内容変更は事前承認規則があるため、本追加では編集せず、新しい撮影記録を追加した。

`npm ci --offline` とproduction buildが成功。Application / dependenciesは初回検証から不変のため、19件の既存UIテストは機械的に繰り返していない。今回新たに実施した証拠は上記の固定SHAに対するBuild・Browser比較・Fixture照合。Full suite / Typecheck、Chrome以外、Touch実機、スクリーンリーダーは未実施。

残るP2はToastのVisual Parity。P3の資料整理も提案する。PRはDraft・未Mergeを維持し、Handoff受入完了とは扱わない。


## Toast外観修正（独立レビュー2回目への対応）

- 変更前静的Errorスクリーンショット2枚を、Git Blobを変更せず作業側の `coordination/evidence/screenshots/` へ移管した。修正後のError画面との混同を避ける。
- 原本にある通知の **Container → Toast → Body(Icon/Message) + Close** を、フレームワーク中立な静的HTMLとして再現。
- Desktopは320px Container / padding 4px / top-right 16px、その内側Toast 312pxを描画。Toast padding 8px、Body padding 6px、Icon 20px + 10px margin、文字16px #757575 sans-serif、Close 44px、元の2層ShadowとSVG shapeを使用する。
- 480px以下はContainerを画面上端の横幅100vwへ移し、Toastの角丸と下Marginを0にする。
- Toast高さは固定しない。表示文言の折り返しから自然に決める。
- **修正後のDesktop/Mobile実ブラウザ再撮影と画素比較は未実施**。Reviewerに追加の修正要否を判定してもらう。
- `package/README.md` と `package/screenshots/README.md` の撮影完了記述は現在古い。RepositoryのREADME事前承認規則に従い、ユーザーの個別承認までは編集しない。

## 最新Toastの再撮影

`af0d7656857e0ac9caa14df0792c43a11f2b0895` に対してError Desktop / Mobileを再撮影。主要寸法・SVG・FocusのP2差分は解消し、本文の固定行高に由来する1pxの残差を確認した。[最終Toast撮影・比較記録](final-toast-capture-record.md)を参照する。元画面の新規2枚は作業側へ、Static Error 2枚は製品向けManifestへ登録する。

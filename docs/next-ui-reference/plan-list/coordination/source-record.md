# Plan List UI Reference — 参照元・変換・検証記録

## 参照元の固定

- 作業元: `gachakra/nuxt-cq-usecase-to-ui-state-architecture`
- 固定したmainのSHA: `eb66e7d7633b07992219306c168cfc0b762b61fc`
- 作業Branch: `next/ui-reference/plan-list`
- 参照パッケージ実ファイル追加Commit: `c16607a9be5d05f88113890a46617b82bc926097`
- 固定SHAを無断で更新しない。元の画面が変更されても差分は別途判断する。

## 抽出対象

| 参照元 | 抽出した内容 |
| --- | --- |
| `app/ui/pages/travel-plans/index.vue` | Page構造、一覧Header/状態/操作、画面固有CSS |
| `app/ui/components/TravelPlanListCard.vue` | Card HTML/画像/Status/Date/リンク、CSS |
| `app/ui/layouts/default.vue` | 共通Header/Navigation、Layout CSS |
| `app/ui/assets/styles/main.css` | Color/Font/共通UI・Responsive CSS |
| `app/ui/parts/RefreshButton.vue` | 更新アイコンButton、44pxの操作領域、CSS |
| `app/ui/parts/LoadingOverlay.vue` / `LoadingIndicator.vue` | Loadingの外観。Modal操作契約はbehaviorへ |
| `app/ui/assets/illustrations/*.svg`、`app/ui/assets/icons/refresh-cw.svg` | 同一Git Blobでコピー（オリジナルを再描画しない） |
| `licenses/epic-spinners-MIT.txt` | Indicatorのライセンスとして同一Blobで同梱 |

## 生成物の位置

`docs/next-ui-reference/plan-list/package/` 以下。

- `index.html` — 通常表示の純粋HTML5
- `states/empty.html`、`states/error.html`、`states/loading.html` — 状態別の静的HTML
- `styles/shared.css`、`styles/plan-list.css` — 元のstyleを結合・Scoped CSS解除・相対Path調整
- `assets/*.svg` — Illustration11点＋更新アイコン1点（原本のBlobそのまま）
- `fixtures/sample-plans.json` — 表示用のSample。元の実Visit保存状態ではない
- `README.md`、`behavior.md` — 日本語の説明と挙動仕様

## 意図的な差分

- Headerの `Architecture prototype`、FooterのNuxt/CQ・開発仮説の説明を**製品UI参照から除外**する。新たなキャッチコピーは創作しない。
- Vue/NuxtのDirective、Component、Scoped CSS、Query/Command等の内部実装詳細は渡さない。
- CardのVisual Fixtureでは複数Illustrationの例を見せるため、実Seedと同じTitle/日付を使いつつ、画像割当は**合成した表示例**とする。
- `Loading` の別HTMLはブラウザ表示のための静的レイヤー。Native modalのFocus抑止・復帰の実装を模したものではない。挙動契約は `behavior.md` を参照する。
- 抽出CSSには元のGoogle FontsのImportがある。オフライン環境の描画ではFont Fallbackの可能性がある。

## 検証状況

以下は抽出時点の記録。2026-11-19の実ブラウザ撮影・比較結果と残差は [capture-record.md](capture-record.md) を参照する。

- HTML・CSSの抽出とGitへの登録: **実施済み**
- SVG/Imageの同一Blobでの登録: **実施済み**
- 全HTML・CSS/SVGの静的検証: **Reviewerが元DOM/Style/Assetを照合済み、修正分は再検証待ち**
- Desktop / Mobileの実ブラウザスクリーンショット: **22枚撮影・登録済み（元画面14枚と旧Error/Loading4枚は作業側へ隔離）**
- 元アプリ実画面とのブラウザ視覚比較: **2026-11-19にIndependent Reviewer実施、P2が4件指摘され修正中**
- Nuxt側独立ReviewerとのPR議論: **初回Review済み、修正後の再レビュー待ち**

この作業記録は完成を主張しない。ScreenshotとVisual Parityを実際に確認してから、受入チェックを完了にできる。

## Reviewer P2指摘への対応（2026-11-19）

1. Loading静的HTMLの見た目: Backdrop alpha .62、既存のSpinner+Label位置に合わせた構造・CSSへ変更。視覚再撮影は別途必要。
2. Refresh失敗時のデータ: 再取得Pendingでは旧カード維持、失敗確定後は0件＋Alert/Toast、と文書を訂正。
3. Error Toast: 右上、503時の文言、非自動消去、閉じる操作、再試行後の残存をbehaviorへ記載し、Error静的HTMLのToast外観を追加。正確なVisual Parityは再レビュー待ち。
4. Visit→Illustration: 製品向け名称/画像対応表と未割当例、探索ケースをFixtureへ追加。

証拠画像に対する後加工はせず、元画面14枚＋更新前Error/Loading4枚は `coordination/evidence/` へ隔離。正式パッケージには元の技術文言を含む画像が混入しない。

## 修正後の再撮影（2026-11-19）

`242cbcd4e165418aad25e4168649e4163ea7269b` のStatic Error / LoadingをDesktop / Mobileで計4枚再撮影し、製品向けManifestへ追加した。Loadingの位置・Backdrop、失敗後の表示と通知の操作仕様、画像割当・探索ケースを再確認。Toastの外観には差が残る。[再撮影・再比較記録](recheck-capture-record.md)とPRの再レビューを参照する。

Toast再修正後の `af0d7656857e0ac9caa14df0792c43a11f2b0895` について、Error 2枚を再撮影し、元画面と矩形・SVG・Focus・画素を再比較した。主要なP2差分は解消し、本文の1px残差が残る。現在の条件・証拠・未完了事項は[最終Toast撮影・比較記録](final-toast-capture-record.md)を参照する。

## 最終受入（2026-11-20）

`7fe7a4194141f565e06b2a49b63e8a1eeae20f25` の行高修正後ファイルを実際に再撮影した。本文の1px差は解消し、両Viewportの文字領域は画素差0。エッジの最大1階調差は指定の許容範囲内で、未解決の実質的なP2 / P3はない。撮影資料と承認済みREADMEを同期し、Nuxt側Reference PackageはHandoff受入可と判断する。詳細は [handoff-acceptance-record.md](handoff-acceptance-record.md) を参照。PRはDraft・未Mergeを維持する。

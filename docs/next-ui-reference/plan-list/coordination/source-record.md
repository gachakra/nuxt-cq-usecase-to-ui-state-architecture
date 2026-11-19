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
- 全HTML・CSS/SVGの静的検証: **確認中**
- Desktop / Mobileの実ブラウザスクリーンショット: **未撮影・未登録**
- 元アプリ実画面とのブラウザ視覚比較: **未実施**
- Nuxt側独立ReviewerとのPR議論: **未実施**

この作業記録は完成を主張しない。ScreenshotとVisual Parityを実際に確認してから、受入チェックを完了にできる。

# Home「旅のつづき」Reference — 参照元・作業記録

## 固定参照元

- Nuxt Repository: `gachakra/nuxt-cq-usecase-to-ui-state-architecture`
- 参照元 `main` Commit: `6e38007419f992b5f192ee13cdbe6db3e72048cb`（2026-11-20確認）
- 作業Branch: `next/ui-reference/home-journey`
- 参照パッケージ: [静的Package初版Commit `67516bddd3ab`](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/commit/67516bddd3abc9af3a8a39cc6f0efea6900d880c) で作成。**元画面との実Browser一致検証・独立Reviewerの受入は未実施**。
- 開始時の参照元SHAを以後暗黙に変更しない。

## 調査する所有ファイル

| 固定SHAの元ファイル | 観測・抽出する内容 |
| --- | --- |
| `app/ui/pages/index.vue` | Home「旅のつづき」の見出し/状態/操作、Preview選別、Home専用CSS。対象外の新規作成エリアとの境界 |
| `app/ui/components/TravelPlanListCard.vue` | HomeのCard構造、`h3`、日程・地域・状態・表紙、リンク |
| `app/ui/layouts/default.vue` | 製品向けHeader、Navigation、Layout |
| `app/ui/assets/styles/main.css` | 共通Token・色・書体・ナビ/カードに関わるCSS |
| `app/ui/assets/illustrations/*` | Product UIで表示するIllustrationの原本 |
| 共通Button/Toast等 | Error/Retryに関する見た目・操作とAccessibility |
| `docs/next-ui-reference/plan-list/package/`（PR #103の受入版） | 共通Header/Card/色/画像のReference再利用候補。完成品は独立して受入判定する |

## 固定SHAで確認した現在の表示仕様（初期調査メモ）

- `HOME_PREVIEW_PLAN_LIMIT = 3`。
- `useTodayYmd()`が日本時間の暦日を提供する。初回表示ではSSR/Hydrationの暦日一致、SPA再訪時は取り直す想定。
- `endDate >= today` を適格条件とする。旅行中 `startDate <= today` を終了日昇順にし、出発前を後ろへ置き、合計3件で切る。
- `travel-plan:home-preview`は一覧ページとは独立した状態として取得する。実際の利用者向けPackageには内部Key/Execution名を含めず、表示状態のみ記載。
- Loading: `旅行プランを読み込み中…`。全件0: `旅行プランはまだありません。`。対象0: `旅行中またはこれから出発する旅行プランはありません。`
- 失敗: `旅行プランの読み込みに失敗しました。` と `再試行` Button。失敗のUI通知はClient側Toastも使用。実際の見え方はBrowserで確認する。
- Preview Card: `TravelPlanListCard`（見出しは `h3`）。全一覧リンク: `すべてのプランを見る`。
- 現行HomeはHeroと「新しい旅をはじめる」と開発向けArchitecture説明を同時表示している。**今回の引き渡しは「旅のつづき」だけ**。Heroの扱い・周辺余白・削除によるレイアウト差は実ブラウザとProduct Scopeに基づいて記録する。

## Package制作時の差分・検証記録（2026-11-20）

**静的Package初版**: [`67516bddd3abc9af3a8a39cc6f0efea6900d880c`](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/commit/67516bddd3abc9af3a8a39cc6f0efea6900d880c)。

- `package/index.html`: Normalの3 Card。 `states/{loading,empty,no-eligible,error}.html`: 4つの状態別静的HTML。
- `styles/shared.css`: PR #103で受入済みの同じGit Blobを複製。 `styles/home-journey.css`: 元Homeのセクション用Style、受入済みPlan ListのCard Style、静的Error Toast Styleを抽出。
- `assets/*.svg`: PR #103に同梱されているIllustration 11点を同じGit Blobのまま複製。ライセンス `vue3-toastify-MIT.txt` も原本のGit Blobと同一。
- `fixtures/sample-plans.json`・`place-illustrations.json`: 受入済み表示サンプルを同一Git Blobで複製。 `fixtures/scenarios.json`: 固定日付・期待3件・状態別条件を新設。
- `behavior.md`・`README.md`: UIの表示・操作契約と静的資料の利用方法を記載。
- 静的コードの検証ではHTML5の各状態におけるStyle相対参照、Home現在地のNav、対象外文字列の混入、Normalの3 Card、Card/Toast CSS存在、Fixtureの固定日付で計算した表示対象ID一致を確認。Normalは日本時間 `2026-10-12`、`sample-naoshima` → `sample-kyoto` → `sample-hokkaido`。**実ブラウザでの表示確認ではない。**

### 意図的な製品Scope差分

- 現行Home全体に含まれるHero・「新しい旅をはじめる」・Architecture紹介領域を参照Packageから除外。製品向けコピーを創作しない。
- 単独で開くHTMLとして共通Headerと「旅のつづき」のみを構成。元のHomeで先行セクションが作る位置関係を失うため、Static HTMLの周辺余白やSection上端は**未照合**。元画面との比較はセクションの内容・寸法・状態・操作を中心に行う。
- 元HomeのHero `h1` を省くため、静的参照には視覚的に隠したHome用 `h1` を置いた。元のDOMと完全一致とは主張しない。
- `index.html` の3件表示は既存5件の表示サンプルと固定日付 `2026-10-12` による参照結果。現在のProduction Seedや2026-11-20の実プラン一覧ではない。
- Cardは共通表示用CSSを抽出・コピーしたが、実際のNuxt HomeでのScoped Styleと異なるSelectorやStyleの差はReviewerがBrowserで確認する。

### 未完了

- Desktop/Mobileの実Browserキャプチャ（元画面・静的HTML）。 `package/screenshots/` のファイルは**未作成**。
- 取得失敗からの再試行、ToastのClose/Focus、Loadingの発火タイミング、SSR/Hydrationを元画面で実観測してからの再確認。
- Scoped CSS由来のStyleと各Viewportでの矩形・Text Layout・Error ToastのParity検証。
- 固定SHAでの独立ReviewerによるHandoff受入判定。

Browserで確認した結果・スクリーンショットのViewport/日時/Fixture/対象固定SHAを記録する。未検証を検証済みとせず、内部の検証資料を`package/`へ複製しない。

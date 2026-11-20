# Home「旅のつづき」Reference — 参照元・作業記録

## 固定参照元

- Nuxt Repository: `gachakra/nuxt-cq-usecase-to-ui-state-architecture`
- 参照元 `main` Commit: `6e38007419f992b5f192ee13cdbe6db3e72048cb`（2026-11-20確認）
- 作業Branch: `next/ui-reference/home-journey`
- 参照パッケージ: **未作成**。この時点のCommitは抽出指示とReview基準のみであり、引き渡し可能なPackageではない。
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

## Package制作時の差分・検証記録

- Pure HTMLへ変換した時のDOM/Selector差分: **未記録**
- Asset/ライセンス/共通Styleのコピー: **未着手**
- 状態別Fixtureと固定日付: **未作成**
- Desktop/Mobileの元画面/静的HTML撮影と一致比較: **未実施**
- Reviewerの固定SHA独立確認・Handoff受入: **未実施**

参照元の状態に関する仮説でなく、Browserで確認した結果とスクリーンショットのViewport/日付/条件/保存先を後続作業で追記する。内部の検証資料を`package/`へ複製しない。

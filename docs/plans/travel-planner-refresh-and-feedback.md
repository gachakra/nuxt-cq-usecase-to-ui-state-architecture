# TravelPlanner Refresh / Feedback Simplification — Implementation Brief

> **Implementation brief for PR #45** — baseline: main `e6b74d50` (PR #44 merge). This document records the implementation intent and acceptance criteria, not the live GitHub PR state.
>
> この文書は次の Vertical Slice の **実装指示**。PR #44 の確定 Domain / Error / Execution contract を変更する意図はない。
> [Query 再取得と Error Feedback の UI Policy](../architecture/planned/query-refresh-and-error-feedback.md) は背景と比較案を記録した Proposal。実装後に採用した部分だけを現行 Specification / Agent Rules と同期する。

## 目的と境界

1. **必須 P2**: Visit Add / Remove 成功直後に、古い Plan GET が pending であっても、保存済み Visit に表示を必ず追いつかせる。
2. **TravelPlanner UI の適量化**: 旅行プラン一覧・Place 一覧・旅行プラン詳細の手動更新は残し、その他の不要な更新導線や重複 Loading を減らす。詳細は Content と Visit[] を一つの Plan Query から取得する更新ボタンを一つだけ持つ。
3. **通知の統一**: Query / Command の failure は両方の watcher の onFailure から原則 Error Toast。Command success は既存の Success Toast。取得データ不在時の declarative fallback と Form Validation は別責務とする。

**Architecture は大規模アプリ向けの実行・再取得能力を維持する。** 現状の個人向け TravelPlanner に、未来の共同編集・外部 refresh・自動同期の UI をすべて先回り実装しない。

## 1. Reviewer P2 — 最優先の修正

- 事後レビュー: [PR #44 / P2](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/44#issuecomment-6390166867)。
- 現行箇所: [Detail Page](../../app/ui/pages/travel-plans/%5Bid%5D/index.vue) の `refreshPlan()`、`notifyVisitAdded()`、`notifyVisitRemoved()`。
- **原因**: 手動 refresh の二重クリック防止用 `canRefreshPlan = !planQuery.isPending` を Command 成功後にも使っている。旧 GET pending 中の成功では更新がスキップされる。
- **保存の成功と Query 同期の成功は別**。POST / DELETE が成功したなら成功通知は成立するが、表示が追いつかないなら UI の再同期は欠落させない。

### 再現順序

```text
Detail: visits = []
  → Add Command POST を実行、Server 到達前に保留
  → 手動 GET が旧 visits=[] を取得し、応答だけ保留
  → POST 201 / Server へ Visit 保存成功
  → notifyVisitAdded → refreshPlan() は pending guard で return
  → 旧 GET の応答 → UI に visits=[] が表示される（stale）
  → 再追加 409
```

Remove Command でも同じ。

### 実装指示

- **手動再取得 action と Command 成功後の関連 Query 同期を区別する。** 例えば手動 UI は `refreshPlan()`（必要なら pending guard）、成功 callback は `void planQuery.refresh()` を直接呼ぶか、guard のない別の意味が明瞭な同期 action を呼ぶ。
- 既に pending でも **mutation 成功後の要求を絶対に捨てない**。Nuxt AsyncData の現在の default dedupe `cancel` を使い、旧 GET の result が新しい Query State を上書きしない動作を検証する。実際の HTTP 停止は `AbortSignal` を伝播しない限り別問題。
- **QueryExecution を Command と同じ個別 invocation モデルに変更しない**。CommandExecution の全 invocation completion も変更しない。汎用 Queue / Revision / Invalidation Manager は追加しない。
- 手動更新ボタンは Detail の画面右上に一つ残す。ただし **mutation success の同期は別経路として残す**。同じ QueryExecution を利用していても、手動 refresh の二重クリック抑止を Command success に適用せず、最終結果をテストする。
- 同期用 Query refresh が失敗した場合は、保存済み Command を再実行しない。表示の未更新を説明し、必要に応じて Query だけを再試行できるようにする。

### 必須の回帰テスト

- Visit Add と Remove の両方で、**旧 snapshot GET を保留し、mutation 成功 → 旧 GET 完了**を独立に制御する。最終的な UI は Server に確定した visits を表示する。
- 再同期の Query が旧 GET 後に開始された、または Nuxt の dedupe で旧 result を無効化できたことを確認する。単なる呼出回数より **最終 UI の正しさ**を最重要 assertion とする。
- `tests/ui/TravelPlanPages.test.ts` の現在の `useAsyncData` mock は `status` / `data` 更新順を簡易模倣するが、**dedupe/cancel を再現しない**。これをそのまま使うと旧 GET の完了が新しい結果を上書きする誤ったテストになる。対象を絞った dedupe 相当の mock 改善・別 integration test を行い、production browser でも実通信の順序制御で再現／回復を検証する。
- 同一 tick の手動 refresh 連打防止だけをテストしても、この P2 の検証にはならない。

## 2. 画面ごとの再取得 UI 見直し

UI 削減は **Capability や QueryExecution.refresh() の削除ではない**。利用者がその操作を必要とするかで判断する。

### 更新 UI の確定方針（2026-10-25）

- **旅行プラン一覧（TravelPlan List）・場所一覧（Place List）・旅行プラン詳細には手動更新を残す。** 各画面一つだけ、右上寄りの位置に配置し、同じ丸矢印アイコンと操作感に揃える。
- 更新は **円形の矢印（refresh / reload）アイコンの Button** とする。右上の見通しのよい位置に置き、`aria-label`（例: 「旅行プランを更新」）と必要な `title` 等を用意し、マウス・キーボード・スクリーンリーダーで識別できるようにする。処理中の多重クリックは UI と handler の両側で防ぐ。
- **詳細の一つの更新ボタンは `planQuery.refresh()` に接続する**。TravelPlan の Query Result が基本情報（Content）と `visits: TravelPlanVisit[]` を合わせて返すため、**一回の Plan 再取得で両方が同じ snapshot として更新される**。Content 用と Visit 用にボタンや取得元を分けない。
- 詳細 Page 下部の「最新の状態を読む」、Visit Widget の常設「訪問予定を更新」など、**詳細画面内の重複する平常時 refresh UI は撤去する**。必要な Place seed Query の取得失敗時の復旧は別問題として最小限の例外を評価し、常設更新ボタンを増やさない。
- Visit Add/Remove 成功時の **自動 Plan refresh は必須**。右上ボタンの handler guard に妨げられないよう独立した同期経路を使う。二重の Query Source of Truth を作らない。
- アイコンの実装に際しては既存の UI / SVG 実装規約に従い、円形矢印のためだけに新しい大きなアイコンライブラリや汎用コンポーネント体系を追加しない。

この節は以前の「一覧・詳細の常設更新は削除候補」という未決 Proposal に優先する**今回の UX 決定**である。Place 一覧も一覧 UI の一貫性を理由に更新アイコンを残す。

| 対象 | 基本方針 | 必須 / 例外 |
| --- | --- | --- |
| Overview の Plan 表示 / Rename | 常設「最新の状態を読む」は削除候補 | Rename 成功で stale な Plan を同期する処理は維持 |
| TravelPlan List | **手動更新を残す。右上の円形矢印アイコン一つ** | 初回取得、データなし失敗時の案内は維持。`listQuery.refresh()` を呼ぶ |
| Place List | **手動更新を残す。右上の円形矢印アイコン一つ** | 一覧 UI の操作感を TravelPlan List と揃える。Place Query の `refresh()` を呼び、初回取得・失敗時の案内も維持 |
| Create | Place の平常時更新を提供しない | Place 初回取得に失敗して入力が塞がれる場合、**入力を消さない Place 専用 Retry** は維持 |
| Edit | **編集中の Plan 手動 refresh は削除**。Form の意図しない上書きを避ける | Plan / Place 初回取得、Place 失敗の **局所 Retry**、未保存 Form 保護、保存後 Detail 遷移を維持 |
| Detail | **手動更新を画面右上の円形矢印アイコン一つに統合する** | 一回の `planQuery.refresh()` で Content と Visit[] を一緒に更新。**Visit 成功後の Plan refresh は別の必須同期**。失敗時の復旧 UX もこの一つの操作を優先して考える |
| Detail Visits Widget | **常設「訪問予定を更新」は撤去** | Visit[] は親 Plan Query が所有。Place Query 取得失敗や未知 Place の復旧は平常時更新と区別し、必要最小限にする |

- Retry ボタンを全箇所から一律削除する指示ではない。初回失敗で全画面が空になるときは常に説明が必要。軽量な UI（ページ再読み込みの案内等）で十分な場合はその選択も可能。
- **Command 失敗の再実行**は残す。Create / Edit の未保存入力が消えるブラウザ Reload を一律推奨しない。Server 側の結果不明による二重作成・上書きは idempotency 等の将来議題であり、現行操作の実装に隠れた保証を書かない。
- Action を削除したら `canRefresh...`、Widget props / emit、関連 Error clear / tests、Local Loading 表示も必要性を見て削る。不要な derived state を残さない。
- 書込 Command の成功後に stale になる Query を同期する原則は、手動更新 UI 削減とは独立に維持する。

## 3. Error / Success Toast の UI Policy

### 通知の責務

- **Query / Command の `watch.onFailure(UiError)` を両方使える一貫した UI reaction とする**。一方だけ特別な Error Message `ref` を必須にしない。
- Command `onSuccess` → Success Toast、`onFailure` → Error Toast。Create/Edit 失敗後は Form の入力と選択を残し、再実行を許す。
- Query `onFailure` → 原則 Error Toast。初回取得が失敗し `data` を表示できない画面では、**Toast に依存せず** `isError` / `hasData` から Inline の取得失敗・空画面防止を表示する。
- Validation は Field/Form 内。内部 Error / trace / cause を Toast の文字列へ露出しない。既存 `Toast.error(UiError)` を利用。
- Toast の生成は UI Page / Widget の setup で `Toast.use()`、callback では保持した instance を使用する。UseCase / Execution / Repository / Presenter に通知実装を移さない。
- `watchQueryExecution.onFailure` は `immediate: true` で SSR / hydration の既存 Error を初期観測し得る。Browser-only Toast は runtime guard が必要。Hydration で意図せぬ重複通知が出ないことと、同じ Error を Inline/Toast の両方で過剰に繰り返さないことを検証する。**`import.meta.server ? inline : toast` のような runtime のみの判定を用いない**。
- UI 固有の Feedback state が本当に独立 lifecycle を持つ場合に限り `ref` を維持してよい。単なる最新 Error snapshot の mirror は避ける。
- `errorMessage` を CQ Execution の read-only computed として公開する案は [Planned](../architecture/planned/query-refresh-and-error-feedback.md) に保持し、**この PR の必須 API 追加にはしない**。Command の aggregate Pending 中の個別失敗 Toast は watcher が持つ。対称性のためだけに新 API を増やさない。

### 補足：Query 失敗後の state

Nuxt AsyncData の status と Error の更新順は watcher 内と template 時点で異なり得る。UI reaction は callback の `UiError` を利用する。画面内の state は `query.isError` / `hasData` から宣言的に判断する。表示のためだけに `query.clear()` を呼んで既存 data / status を破壊しない。

## 4. Query refresh の入口

- TravelPlanner が Query を明示再実行する場合は、その **QueryExecution.refresh()** を通常の入口とする。
- Nuxt の `refreshNuxtData()` / `app:data:refresh` の使用を TravelPlanner の基本動線に追加しない。外部入口の想定だけで各 Page に状態消去を繰り返さない。
- 将来の横断再取得は対象 key、データの所有者、Form 上書き方針、発火契機を docs で特定してから設計する。Nuxt / QueryExecution そのものの機能は変更しない。
- この P2 の本質は**現在存在する手動 GET と Visit mutation 成功同期が衝突すること**。まだ使っていない `refreshNuxtData` の危険性と同列に扱わない。

## 5. 実装順と検証

1. **P2 修正＋再現テストを先行**。動作が旧 GET の完了順に依存しなくなることを示す。
2. **TravelPlan 一覧・Place 一覧・TravelPlan 詳細の右上 refresh アイコンを統一して実装**し、詳細は Content と Visit[] を一回の `planQuery.refresh()` で更新する。Detail の重複 refresh UI / Widget emit を除去。残す局所 Retry と mutation success refresh の責務を分ける。
3. Query / Command の failure を Toast 中心へ移行し、データ不在時の Inline と Form Validation を維持。必要がなくなった watcher->feedback `ref` / clear 処理を撤去。
4. 変更を反映したテスト、**npm test / npm run typecheck / npm run build / git diff --check** を実行。SSR / hydration、SPA navigation、Form 保持、Toast、GET/POST/DELETE の遅延競合を production build の Browser でも確認。
5. **採用した UI Policy だけ** `docs/architecture/04-presentation-and-ui.md`、`docs/agent/presentation-rules.md` 等に同期。Planned 全体を既定ルールへ格上げしない。

### 受け入れ条件

- Reviewer's P2（Add / Remove 両方）の最終表示が修正される。
- Command success 後に stale Query synchronization を pending guard で捨てない。
- 前回の Edit 一括保存・Place 初期取得・Validation・Form 保護・Error hierarchy・HTTP DTO / Domain boundary・Command completion は維持する。
- TravelPlan 一覧・Place 一覧・TravelPlan 詳細の右上に同じ更新アイコンが各一つあり、詳細の常設更新は一つのみ。Content と Visit[] が同じ Plan Query snapshot から一緒に更新され、必要な失敗回復の経路も破壊しない。
- Query / Command 双方の error Toast（browser-only）と、データなし Query 失敗時の宣言的表示を検証。
- Tests / typecheck / build の結果は **実行した head SHA** とともに報告する。CDX helper/bot CI は application tests の代替ではない。

## 非目標・保留

- 新しい generic invalidation / retry / concurrency framework
- QueryExecution の dedupe / Nuxt AsyncData の lifecycle の独自再実装
- CommandExecution の invocation semantics / cancellation / error snapshot の変更
- `errorMessage` 公開 API の確定実装
- 自動共同編集同期、Polling、Optimistic Concurrency、Idempotency の先行実装
- 保存された別 Page Query の cache を、直接 `ref` 書換えで同期すること

## 参照

- [Reviewer 最終指摘](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/44#issuecomment-6390166867)
- [PR #44 マージ判断](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/44#issuecomment-6390073672)
- [CQ Execution Specification](../architecture/03-cq-usecases-and-execution.md)
- [Presentation Specification](../architecture/04-presentation-and-ui.md)
- [Planned UI Policy](../architecture/planned/query-refresh-and-error-feedback.md)

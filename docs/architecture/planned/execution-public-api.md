# CQ Execution Public API（協議案）

> **Status: Discussion proposal / Not decided.**
>
> この文書は CQ Execution の UI 向け公開 API を見直すための議題であり、**現在の Architecture Specification を上書きしない**。合意前に runtime code / test / 確定仕様を変更しない。Nuxt / Vue における既存 Execution の意味規則は保つ。

## 背景と目的

現在、Query / Command の Execution は `data` / `error` / `status` / `pending`、`hasSucceeded` / `hasFailed` 等を公開し、UI Reaction は `watchQueryExecution(execution, callbacks)` / `watchCommandExecution(execution, callbacks)` によって登録する。

UI 側で実際に利用する状態判定や購読の読みやすさを高めるため、次の3点を**一緒に協議するが、各論点を独立して判断**したい。

1. `query.watch(callbacks)` / `command.watch(callbacks)` の追加。
2. Command の `pendingCount`（未完了 invocation 件数）の公開。
3. Status Boolean の命名整理。**`is` 付きと `is` なしを両方候補に残す**。

新しい Execution Engine、共通 Query/Command 基底クラス、汎用 Watcher Registry、Page-local loading state は導入しない。

## 1. `.watch(callbacks)` を追加する案

UI の利用例:

```ts
const planFindQuery = createQueryExecution(...)
const planUpdateCommand = createCommandExecution(...)

planFindQuery.watch({
  onDataUpdated(data) {
    form.value = TravelPlanEditForm.fromPlan(data)
  },
  onFailure(error) {
    errorMessage.value = error.userMessage
  },
})

planUpdateCommand.watch({
  onSuccess() {
    notifications.success('保存しました。')
    void planFindQuery.refresh()
  },
  onFailure(error) {
    errorMessage.value = error.userMessage
  },
})
```

### 提案する契約

- `QueryExecution.watch(watcher: QueryExecutionWatcher<Data>): WatchStopHandle`。
- `CommandExecution.watch(watcher: CommandExecutionWatcher<Data>): WatchStopHandle`。
- 既存の `watchQueryExecution(execution, watcher)` / `watchCommandExecution(execution, watcher)` は **Standalone API として残す**。
- 実装は既存 Watcher に委譲し、購読・通知 semantics と `UiError` 変換を重複実装しない。
- `watch()`（引数なしで束縛済み Watch 関数を返す Overload）は今回**追加しない**。具体的な利用箇所が現れたら再検討する。
- `createQueryExecution` / `createCommandExecution` の引数に callback を増やす案は今回の提案に含めない。

### 維持する意味規則

**Query**: `onDataUpdated` は current runtime における **data synchronization** であり、invocation ごとの成功通知ではない。既存 `data` / `error` の初期観測を含む `immediate: true`、`flush: 'sync'`、`undefined` 無視・有効な `null` 通知、SSR / hydration 上の意味を維持する。

**Command**: `onSuccess` / `onFailure` は **invocation-specific completion**。登録前の過去 completion を replay しない。並行実行・同一 Output・同一 Error instance・`void` Output でも、すべての invocation の completion を1回ずつ通知する。既存 `flush: 'sync'` を維持する。

**UI boundary**: `onFailure` は既存と同じ `UiError` を受け取り、Toast / Navigation / Form replacement 等の browser-only operation の guard は callback 利用側が行う。Execution が Toast 等の具体実装を知るようにはしない。

### 実装時の検証事項

`create*Execution` が Watcher に依存するため、現在の Standalone Function → Execution の依存方向に Method Facade の依存が追加される。型と runtime import を分け、実行時循環依存や UI Error の変換責務の逆流が起きないことを確認する。

`watch()` は Vue の Watcher と同じく、同期的な `setup()` 内で登録した場合の Effect Scope / stop semantics を維持する。新しい購読ライフサイクル管理機構は作らない。

## 2. Command の `pendingCount` を追加する案

```ts
command.pendingCount.value // 0, 1, 2, ...
command.pending.value      // count > 0 と同じ意味（現行 API）
```

目的は、既存の aggregate `pending` が伝えない **実行中件数**を必要な UI から参照できるようにすること。Query は複数 invocation の独立した aggregate model を持たないため、対称性だけを理由に `pendingCount` を追加しない。

維持する不変条件:

- `pendingCount >= 0`。
- 未完了 invocation が1件開始するたびに +1、success / failure completion で -1。
- `pendingCount > 0` と `status === ExecutionStatus.Pending`（および `pending`、改名後は該当する Pending Boolean）が常に一致する。
- `clear()` は `pendingCount` を変更しない。進行中の invocation を cancel せず、後続 completion も抑制しない。
- `data / error` はこれまでどおり **latest completed result snapshot** であり、件数では左右されない。
- `flush: 'sync'` watcher から count / status の矛盾した中間状態を見せない。既存の shared state snapshot と一貫して更新する実装を検討する。

現行実装では内部の `inFlightCount` は通常の変数であり、単純に `computed(() => inFlightCount)` としても reactive にならない。公開する場合は実際の reactive state に接続し、同じ意味の独立 state を不必要に二重管理しない。

## 3. Status Boolean の命名比較（**未決定**）

現在の `hasSucceeded` / `hasFailed` は、過去の履歴でも `data` / `error` の Snapshot 存在判定でもない。

```ts
hasSucceeded = status === ExecutionStatus.Success
hasFailed    = status === ExecutionStatus.Error
pending      = status === ExecutionStatus.Pending
```

両 Execution で揃えることはできるが、Boolean の読みやすさと `ExecutionStatus` の語彙、既存の `error` Object との区別を議論したい。

| status | 案A: `is` 付き | 案B: `is` なし |
| --- | --- | --- |
| Idle | `isIdle` | `idle` |
| Pending | `isPending` | `pending` |
| Success | `isSuccess` | `success` |
| Error | `isError` | `failure` |

### 案A — `is` 付きで統一

```ts
execution.isIdle.value
execution.isPending.value
execution.isSuccess.value
execution.isError.value
```

- 全 Status Boolean が `is*` に揃い、`error`（Error Object）と `isError`（状態）が区別しやすい。
- `ExecutionStatus.Idle / Pending / Success / Error` にそのまま対応する。
- 既存 `pending`、`hasSucceeded`、`hasFailed` を改名するため利用箇所の移行が必要。

### 案B — `is` なしで統一

```ts
execution.idle.value
execution.pending.value
execution.success.value
execution.failure.value
```

- 現在の `pending` の語感・API を維持でき、短い。
- `execution.error` はすでに Error Object なので Boolean `error` とはできない。`failure` は `ExecutionStatus.Error` の名称と一致しない点がトレードオフ。
- `hasSucceeded` / `hasFailed` の改名、および `idle` の追加が必要。

**この PR では A / B を先に確定しない。** `idle` 相当を公開する必要性、`success` と `failure` の自然さもレビュー対象。どちらを採る場合も、同じ意味の旧称 Alias を恒久的に併存させず、利用箇所・テスト・仕様を合わせて整理する。

### Status 判定と Snapshot 存在判定は混同しない

- `hasData` は Query の `data.value !== undefined`。有効な `null` / `false` / `0` を欠損扱いしない。**維持**する。
- `hasError` は今回**追加しない**。もし導入するなら `error.value !== undefined` の Snapshot 存在判定と定義すべきで、`isError` / `failure` と同義ではない。
- Command で未完了 invocation が残ると `status === Pending` のまま、`data` または `error` には直近 completion が保持され得る。
- Query でも refresh pending 時に retained data を持てる。Status Boolean を単なる data / error presence へ置き換えない。

## レビューで決めたいこと

1. `query.watch(callbacks)` / `command.watch(callbacks)` の Facade 追加は、Standalone Watcher と併存しても責務・依存方向の面で妥当か。別案があれば具体的なメリットとともに比較したい。
2. `pendingCount` の公開は Command の aggregate lifecycle を明確にするか。atomic snapshot と `clear()` に関して欠けているケースはないか。
3. Status Boolean は **案A（`isIdle` / `isPending` / `isSuccess` / `isError`）と案B（`idle` / `pending` / `success` / `failure`）のどちらが UI で自然か**。特に `error` Object と `failure` 名の整合性を検討したい。
4. 決定後の実装・回帰テストをこの Draft PR で進めるか、合意文書に限定して別 PR とするか。

## Scope / Non-goals

現段階では **提案文書のみ**。runtime、tests、現在確定している Architecture Rule に変更なし。UseCase / Domain / Repository、Query key、SSR / Hydration、Query / Command 実行 semantics、Command Error traceability、`clear()` の違い、Watcher の既存反応規則を変更しない。

合意して実装する場合は、Interface / Factory / Page 使用箇所 / Docs / Unit Tests を一貫して更新し、特に並行 Command、clear during pending、再入、SSR/hydration、watch stop を確認する。

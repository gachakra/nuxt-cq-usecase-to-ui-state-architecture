# CQ Execution Public API（採用方針と検討経緯）

> **Status: Accepted in PR #35 / Implemented in this change.**
>
> [architect の実装方針](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/35#issuecomment-6217871419) に基づき、`.watch(callbacks)`、Command の `pendingCount`、案Aの Status Boolean を採用した。この文書は当初の提案と不採用案の検討経緯を残す。現在の仕様は [CQ UseCases and Execution](../03-cq-usecases-and-execution.md)、実装時の規約は [Architecture Rules](../../agent/architecture-rules.md) / [Framework Rules](../../agent/framework-rules.md) を参照する。

## 背景と決定

従来の Execution は `data` / `error` / `status` / `pending`、`hasSucceeded` / `hasFailed` 等を公開し、UI Reaction は Standalone の `watchQueryExecution(execution, callbacks)` / `watchCommandExecution(execution, callbacks)` で登録していた。

UI で使う状態判定や購読の読みやすさを高めるため、次の3点を独立して検討し、採用した。

1. `query.watch(callbacks)` / `command.watch(callbacks)` を追加し、Standalone Watcher も維持する。
2. Command の未完了 invocation 件数を `pendingCount` として公開する。
3. Status Boolean は案Aの `isIdle` / `isPending` / `isSuccess` / `isError` に統一する。

新しい Execution Engine、共通 Query/Command 基底クラス、汎用 Watcher Registry、Page-local loading state は導入しない。

## 1. `.watch(callbacks)`

```ts
planFindQuery.watch({
  onDataUpdated(data) {
    form.value = TravelPlanContentForm.fromPlan(data)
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

採用した契約:

- `QueryExecution.watch(watcher: QueryExecutionWatcher<Data>): WatchStopHandle`。
- `CommandExecution.watch(watcher: CommandExecutionWatcher<Data>): WatchStopHandle`。
- Method は既存の `watchQueryExecution` / `watchCommandExecution` へ同期的に委譲する。購読・通知、`UiError` 変換、Logger、`flush: 'sync'` を重複実装しない。
- Query は current runtime の data synchronization。SSR / hydration の初期観測を含む `immediate: true`、`undefined` 無視、有効な `null` 通知を維持する。
- Command は invocation-specific completion。登録前の過去 event は replay せず、並行実行・同一 Output・同一 Error instance・`void` Output でも各 completion を1回通知する。
- 購読は Execution 生成時ではなく Method 呼び出し時の active effect scope に属する。scope 外では caller が stop handle で解除する。Method と Standalone の各登録は独立し、統合・重複排除しない。
- Interface と callback 型の依存は type-only import、Factory から Watcher は runtime import とする。Watcher から Factory を import しない。

Form / ViewModel synchronization は SSR と hydration の両方で行う。`import.meta.client` 等で guard するのは DOM / focus / Toast / Navigation の browser 操作等、実際に browser-only な処理だけとする。当初の提案で Form replacement を browser-only の例に含めていた記述は撤回した。

引数なし `watch()` overload と Factory callback option は追加しない。独自の購読 lifecycle 管理機構も作らない。

## 2. Command の `pendingCount`

```ts
command.pendingCount.value // 0, 1, 2, ...
command.isPending.value    // count > 0 と同じ意味
```

`readonly pendingCount: ComputedRef<number>` は未完了 invocation 件数を表す。Query へ対称性だけを理由に追加しない。

- `pendingCount >= 0`。
- 開始ごとに +1、success / failure completion ごとに -1。
- `(pendingCount > 0) === (status === ExecutionStatus.Pending)` と `isPending` の一致を維持する。
- `clear()` は件数を変更せず、実行の取消しや後続 completion の抑制もしない。
- `data / error` は latest completed result snapshot として、他の実行が残っていても更新する。

従来の通常変数 `inFlightCount` は廃止し、件数 / data / error / status を単一の reactive `CommandState` snapshot で所有する。別 Ref と二重管理せず、同期 observer に count / status の矛盾した中間状態を見せない。snapshot 更新後に個別 completion を発行し、count 自身の同期 watcher が `execute()` / `clear()` へ再入しても元の処理で新しい snapshot を上書きしない。

## 3. Status Boolean の命名比較と採用理由

| status | 案A: `is` 付き（採用） | 案B: `is` なし（不採用） |
| --- | --- | --- |
| Idle | `isIdle` | `idle` |
| Pending | `isPending` | `pending` |
| Success | `isSuccess` | `success` |
| Error | `isError` | `failure` |

案Aは現在の状態判定であることが名前から分かり、`ExecutionStatus` の4値に対応する。`error` オブジェクトと `isError` Boolean を区別できるため採用した。

案Bは短く、従来の `pending` を維持できる利点があった。一方、Boolean `success` に対して `error` は Error Object、失敗 Boolean は別語の `failure` となる非対称さと、`ExecutionStatus.Error` との語彙の不一致が残るため不採用とした。

従来の `pending` / `hasSucceeded` / `hasFailed` は新名へ置き換え、恒久 alias を追加しない。`isIdle` / `isSuccess` / `isError` は status predicate とし、`isIdle` は clear 後も true になり得る。未実行履歴ではない。Query の `isPending` は AsyncData の既存 pending Ref をそのまま公開し、Nuxt が所有する Ref の更新順序を変えない。

### Status 判定と Snapshot 存在判定

- Query の `hasData` は `data.value !== undefined` を維持する。`null` / `false` / `0` / 空文字を欠損扱いしない。
- `hasError` は追加しない。error snapshot の存在は `isError` と同義ではない。
- Command は未完了 invocation が残れば `status === Pending` / `isPending === true` のまま、`data` または `error` に直近 completion が残り得る。
- Query でも refresh 中に retained data を持てる。同期 callback 内では data / error 更新後でも status は未更新の場合があるため、`isSuccess` / `isError` を reaction の追加条件にしない。

## 実装範囲と検証

同じ PR で Interface / Factory / Page / Tests / 確定規約・仕様を更新する。UseCase / Domain / Repository / HTTP、Query key / SSR policy、Command concurrency / completion / clear / Error traceability の意味は変更しない。実装・検証の完了後に Ready for review とし、実装差分のレビューを受ける。

重点検証は、両 watcher 入口の通知・stop・scope dispose、SSR Form 同期と hydration、Command の異順・混在 completion、clear during pending、count watcher からの再入と completion の非欠落とする。UI の Retry / canSave / LoadingOverlay / Toast、typecheck / tests / build も確認する。

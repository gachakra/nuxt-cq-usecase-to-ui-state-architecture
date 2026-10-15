# CQ Execution Public API — Discussion Proposal

> **Status: Proposal / Discussion only.** この文書は確定済み Architecture Specification ではない。
> QueryExecution / CommandExecution の既存 semantics を変えず、公開 API の利用性と命名を検討する。
> 合意までは Runtime / Interface / Tests の実装変更を行わない。

## Background

現在の UI は `createQueryExecution` / `createCommandExecution` で Execution を構築し、
`watchQueryExecution` / `watchCommandExecution` を別途呼び出す。
Reactive State は `data`, `error`, `status`, `pending`, `hasSucceeded`,
`hasFailed`（Query のみ `hasData`）として公開する。

今回の検討テーマは次の三つ。

1. Execution instance から `.watch(callbacks)` を呼べるようにする。
2. Command の未完了 invocation 数 `pendingCount` を公開する。
3. Status-derived Boolean の命名を **`is` 付き / `is` 無しの両案**で比較する。

**前提:** UseCase / Domain / HTTP boundary、Nuxt AsyncData と独自 CommandExecution の分離、
Error traceability、Query と Command の異なる lifecycle、Execution State → Declarative UI /
Watcher → Imperative UI reaction の原則は維持する。

## Proposal A — Execution instance の `.watch(callbacks)`

UI 側の利用例:

```ts
const planFindQuery = createQueryExecution(/* ... */)
const planUpdateCommand = createCommandExecution(/* ... */)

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

### Intent

- `query.watch(...)` / `command.watch(...)` で購読対象を読みやすくする。
- 既存の Standalone API（`watchQueryExecution(query, callbacks)` /
  `watchCommandExecution(command, callbacks)`）も維持する。
- Watcher の callback 型・戻り値（`WatchStopHandle`）と意味を変えない。
- 引数無しの `query.watch()` / `command.watch()`（購読関数を返す overload）は **今回追加しない**。
  実際の利用例が現れたら別途検討する。

### Semantics to preserve

| Query.watch | Command.watch |
| --- | --- |
| `onDataUpdated` は current data の synchronization。invocation ごとの成功通知ではない | `onSuccess` は invocation ごとの成功完了 |
| `onFailure` は観測された Query Error に対する reaction | `onFailure` は各 invocation の失敗完了 |
| `immediate: true` により登録済み data / error も観測 | 過去の completion を購読登録時に replay しない |
| `flush: 'sync'` により既存の観測 timing を保つ | `flush: 'sync'` により completion を batching で欠落させない |
| callback には `UiError` を渡す | callback には `UiError` を渡す |

- Browser-only な Toast / Navigation / Focus 等は従来どおり callback 利用側が guard する。
- Watcher は Command をキャンセルせず、Execution の Reactive State を別 `ref` に mirror しない。
- `watch` は Vue の effect scope に従い、明示停止もできる。

### Dependency / implementation discussion

Thin facade として既存 Watcher に委譲する案:

```ts
watch: callbacks => watchCommandExecution(execution, callbacks)
```

ただし factory / returned Execution が `watch*Execution` の実装と、その実装の
`UiError` 変換・Logging に依存することになる。UI-facing Reaction API を
Execution が公開することの責務上の妥当性、および型 import / runtime import の循環回避をレビューしたい。
Standalone Watcher の重複実装は行わない。

## Proposal B — `CommandExecution.pendingCount`

```ts
command.pendingCount.value // 0, 1, 2, ...
```

未完了 invocation の総数を `ComputedRef<number>` として読み取り専用公開する案。
Boolean の `pending` だけでは取得できない情報を公開する。

不変条件:

```ts
command.pendingCount.value >= 0
command.pending.value === (command.pendingCount.value > 0)
command.status.value === ExecutionStatus.Pending
  === (command.pendingCount.value > 0) // 意図する論理関係（実装では比較式として記述する）
```

上記の厳密な条件は、`(status === Pending) === (pendingCount > 0)` とする。

- `execute()` ごとに増え、各成功・失敗 settlement ごとに減る。
- 複数 invocation の完了順序が逆転しても正しく集約する。
- `clear()` は count を減らさない。未完了 invocation は継続する。
- `status` / `pendingCount` は、同期 Watcher に矛盾した部分更新を見せない同一 snapshot から導出することを検討する。
- Query に `pendingCount` を機械的に追加しない。
- 追加はあくまで情報公開であり、Server-side concurrency / cancellation / request ordering は扱わない。

## Proposal C — Status-derived Boolean naming (both options open)

現在:

```ts
execution.pending        // status === Pending
execution.hasSucceeded   // status === Success
execution.hasFailed      // status === Error
```

`hasSucceeded` / `hasFailed` は「過去に一度でも成功 / 失敗したか」とも読めるが、
実際には現在の aggregate lifecycle に対応するフラグ。
Query が retained data を保持して refresh 中の場合や、Command が別 invocation を
実行中の場合は `false` となる。

### Option 1 — `is` を統一して付ける

```ts
execution.isIdle
execution.isPending
execution.isSuccess
execution.isError
```

- Status predicate / Boolean であることが明確。
- `ExecutionStatus.Idle / Pending / Success / Error` と 1:1 対応する。
- `error` は既存の `Error | undefined` Snapshot のまま。
- 現行 `pending` も `isPending` に改名する必要がある。

### Option 2 — `is` を一切付けない

```ts
execution.idle
execution.pending
execution.success
execution.failure
```

- 現行 `pending` と表現が揃い、利用側が簡潔。
- `error` は既存の Error Object と衝突するので、Boolean は `failure` とする。
- `ExecutionStatus.Error` と Property 名 `failure` は 1:1 の同一名にはならない。
- `hasSucceeded` / `hasFailed` を改名し、`idle` を追加する。

### Shared semantics / non-goals

いずれの案でも、Boolean は **`status === ExecutionStatus.Xxx`** から導出する。
`data` / `error` の存在、過去の成功・失敗履歴、個別 Command の completion を示すものではない。

- `hasData`（Query）は `data !== undefined` の存在判定なので命名を維持する。
- `hasError` は今回追加しない。`error !== undefined` と `status === Error` は別の意味。
- `pendingCount` はいずれの案でも同名とし、採用する pending predicate との不変条件を保証する。
- 新旧名の alias を両方維持するか、Breaking Rename として一斉移行するかもレビュー対象とする。
  二重語彙の恒久的な並立は避けたい。
- `status` 自体、および `Idle / Pending / Success / Error` の意味は変えない。

## Review questions

1. `query.watch(callbacks)` / `command.watch(callbacks)` は UI-facing facade として自然か。
   既存 standalone API の再利用と依存方向をどう整理すべきか。
2. `pendingCount` に実際の UI / diagnostics 上の十分な利用価値があるか。
   count / status の atomic snapshot と `clear()` の既存 semantics をどう保つか。
3. **Option 1（is 付き）と Option 2（is 無し）はどちらが読みやすく、より誤解が少ないか。**
   `error` object との衝突と、`ExecutionStatus.Error` / `failure` の語彙差も含め評価したい。
4. `idle` predicate を対称性のために追加する価値はあるか。新旧フラグの併存は避けられるか。
5. Existing Query / Command public API、Architecture Docs、Test と Page の移行範囲をどう設計するか。

## Out of scope

- Production Execution / Page / Test の変更
- Query / Command concurrency, completion, retry, clear の semantics 変更
- 新しい generic Watcher framework、重複 Reactive State、`hasError` の追加
- SSR / hydration policy、HTTP、Domain / UseCase、Error cause chain の設計変更

合意後に、同じ PR を実装 PR へ進めるか、別 PR に実装を切り出すかを決める。

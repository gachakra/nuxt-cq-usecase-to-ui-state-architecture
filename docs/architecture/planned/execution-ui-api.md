# Execution UI API: Watch Method / Lifecycle Flags / Pending Count

> Status: **Proposal / Discussion only**
>
> これは現在の Architecture Specification ではない。レビューで方針が確定するまでは、既存の
> `QueryExecution` / `CommandExecution`、`watchQueryExecution` /
> `watchCommandExecution` の contract を変更しない。

## 背景と目的

現在、UI は `createQueryExecution` / `createCommandExecution` が返す Execution
State を宣言的に参照し、必要な imperative UI reaction を別関数で購読する。

```ts
const findQuery = createQueryExecution(...)
const updateCommand = createCommandExecution(...)

watchQueryExecution(findQuery, {
  onDataUpdated(data) { /* Form adaptation */ },
})

watchCommandExecution(updateCommand, {
  onSuccess() { /* toast / related Query refresh */ },
})
```

現在の State API は `status` / `pending` /
`hasSucceeded` / `hasFailed`（Query のみ `hasData`）。
Command の未完了 invocation 数は内部で管理するが UI へ公開していない。

今回の目的は、**Execution を所有する UI コードの発見可能性・読みやすさと、
CQ ごとの既存 semantics を維持したままの公開 API 整理**。
Query / Command を同一内部機構へ統一する提案ではない。

## 議題 A: `query.watch(callbacks)` / `command.watch(callbacks)`

### 提案する利用形

```ts
const findQuery = createQueryExecution(...)
const updateCommand = createCommandExecution(...)

const stopQuery = findQuery.watch({
  onDataUpdated(data) { /* Form adaptation */ },
  onFailure(error) { /* UI feedback */ },
})

const stopCommand = updateCommand.watch({
  onSuccess(data) { /* toast / navigation / refresh */ },
  onFailure(error) { /* UI feedback */ },
})
```

- `watch(callbacks)` は現在の `watchQueryExecution(execution, callbacks)` /
  `watchCommandExecution(execution, callbacks)` と同じ callback contract と
  `WatchStopHandle` を返す。
- **Standalone の両関数は残す**方向を第一候補とする。
  Method は別 watcher engine を実装せず既存の機構に委譲し、同一イベントを二重発火させない。
  ただし Method と standalone を両方登録した場合は、それぞれ独立した購読なのでそれぞれ反応する。
- 引数なしの `execution.watch()` から関数を取り出す overload は **今回追加しない**。
  購読関数を他 Composable に渡す実需が明確になったら別途検討する。
- Vue Effect Scope / StopHandle、SSR / hydration、callback の browser-only guard は現状維持。

### Semantics を変えない

**Query**: `onDataUpdated` は current data observation / Form adaptation 用。
`immediate: true`、`flush: 'sync'`、`undefined` の除外と `null` の許容、
existing data / error の初期観測を維持する。
これは Query invocation の success completion notification ではない。

**Command**: `onSuccess` / `onFailure` は invocation-specific completion。
`flush: 'sync'`、登録時に過去の completion を再通知しないこと、
複数実行中でも各 invocation につき一度通知することを維持する。

両者とも UI-facing failure callback は `UiError` を受け取る。
Execution の `error` State は従来どおり raw Error / Query 正規化 Error を保持し、
UseCase に UI API を流入させない。

### 明示的な設計論点: 依存方向

現在の standalone watcher は Execution interface に依存している。
Method から watcher 関数へ直接委譲すると `create*Execution` 実装が
UI-facing watcher（およびその `UiError` 変換）を参照する。

```text
Current:
watchCommandExecution → CommandExecution interface

Method facade:
createCommandExecution → watchCommandExecution → CommandExecution interface
```

依存を増やしても `Execution` が Vue / Nuxt UI-side mechanism
であることを踏まえて許容するか、それとも反応登録を standalone に留めるか。
また、`UiError` を直接知る依存を防ぐためにさらに層を増やす価値があるか。
**この点はレビューで判断する**。Method 採用のためだけに汎用 subscription framework
や追加の状態管理を導入しない。

## 議題 B: Lifecycle Boolean API の命名統一（未決定）

現在の `hasSucceeded` / `hasFailed` は履歴フラグではなく、
以下の **現在の `status` の一致判定**である。

```ts
status.value === ExecutionStatus.Success
status.value === ExecutionStatus.Error
```

`data` / `error` snapshot の存在判定とも独立する。
特に Command は再実行中も前回 snapshot を保持し、
Query は Nuxt AsyncData の更新順序から同期 watcher callback 時点で
data / error と status の更新が一時的に前後する。

以下の **2案を対等に比較し、レビュー前に確定しない**。

| Status | **案 A: `is` あり** | **案 B: `is` なし** |
| --- | --- | --- |
| `Idle` | `isIdle` | `idle` |
| `Pending` | `isPending` | `pending` |
| `Success` | `isSuccess` | `success` |
| `Error` | `isError` | `failure` |

- 案 A は Boolean predicate と `ExecutionStatus` との対応が明確。
  既存の `pending` を `isPending` へ変更するため利用箇所の更新が必要。
- 案 B は既存の `pending` を維持し、短い vocabulary に揃う。
  ただし `failure` と `ExecutionStatus.Error` で語彙が異なる。
  `error` は **Error Object の Property として既に使用中**なので Boolean 名には使えない。
  `failed` を代案とする場合も、`success` との対称性や英語としての読みやすさを確認する。
- いずれの案も `hasSucceeded` / `hasFailed` を置き換える想定。
  Deprecated alias を長期的に二重公開するかどうかも、既存 Repository 内の利用範囲と
  API 互換性の必要性から検討する。両案を同時に追加して表現を重複させる方針ではない。
- `hasData` は Query current data snapshot の `data !== undefined` 判定として**維持**。
  `null` / `false` / `0` / 空文字を data と扱う。
- `hasError` は今回**追加しない**。仮に追加するなら `error !== undefined` の
  snapshot existence を表し、`status === Error` とは異なる contract になる。

### 共有したい不変条件

採用する名前にかかわらず、各 Boolean は `status` の派生値とする。
`Idle` / `Pending` / `Success` / `Error` は各 snapshot 時点で排他的。
Query / Command の lifecycle は別々の backing mechanism のまま。
Query `clear()` は Nuxt AsyncData の既存仕様、
Command `clear()` は **表示 State の reset であり invocation の cancel ではない**。

## 議題 C: `CommandExecution.pendingCount` の公開

Command の内部に存在する未完了 invocation 件数を、
読み取り専用の `ComputedRef<number>` として公開する提案。

```ts
command.pendingCount.value // 0, 1, 2, ...
```

- `pendingCount >= 0`。
- 案 A なら `isPending.value === (pendingCount.value > 0)`、
  案 B なら `pending.value === (pendingCount.value > 0)`。
- 全 invocation が完了していない間、`status === Pending`。
  成功・失敗の途中 completion では件数を一つ減らすが、残件があれば `Pending` を維持する。
- `clear()` では件数を減らさない。実行中 invocation とその完了通知は継続する。
- `pendingCount` と `status` の組み合わせに矛盾した snapshot を同期 watcher に見せない。
  現在の単一 `CommandState` snapshot を活用する等、状態更新の原子性を保つ。
  非 Reactive な内部 `inFlightCount` をそのまま Computed に包むだけでは不十分。
- Query に対称性だけのための `pendingCount` は追加しない。
- 多重送信を許可する UI で件数表示・操作制御が必要な場合に有用。
  現状の TravelPlan Form は保存中の再送信を止めるため、必須ではない点もレビュー対象。

## 採用時に必要な確認

1. TypeScript の interface / 型推論: Query / Command それぞれの callback payload、`WatchStopHandle`。
2. Method / standalone の双方で Query initial data / SSR hydration / error と Command 各 completion を観測できる。
3. 連続・重複 Command invocation（後発先着、同一結果、success / failure 混在）で completion を失わない。
4. `pendingCount`、`status`、状態 Boolean の一貫性。clear 中・clear 後の未完了 invocation も含める。
5. `error` snapshot の存在と `status === Error` を混同しない。Query の同期 watcher 更新順序も維持。
6. Page、README、Architecture Specification、agent rules、テストで採用した公開名を統一する。
7. Method → Watcher 依存と `UiError` の境界、循環 import / SSR scope に問題がないことを検証する。

## レビューで確認したいこと

1. **Method Facade** を追加して standalone watcher を併存させる価値と依存方向の妥当性。
2. **命名案 A（is あり）/ B（is なし）** のどちらを採るべきか。その根拠を status / snapshot semantics から説明できるか。
3. **pendingCount** を現在公開するか、具体的な並行 UI が必要になるまで待つか。
4. alias を残す場合の移行コストと semantic duplication のバランス。

### 今回の PR Scope

- 追加するのはこの **未決定 Proposal** と Architecture 入口のリンクだけ。
- 実装、既存仕様、Runtime、テスト、API、既存の Page code は変更しない。
- レビューで方針がまとまった場合に、同じ branch / PR で実装へ進むか、
  別 PR に切り出すかを判断する。

# QueryExecution Reactive Options と Cancellation — 設計提案

> **Status: Proposal / Planned Candidates (2026-11-18).** `watch` Option、`dedupe` 公開、AbortSignal 伝播は**いずれも未採用・未実装**。Query の同期 Factory、明示 `await` / `lazy` / SSR 方針は現行仕様を維持する検証対象。
>
> 参照: [CQ UseCases and Execution](../03-cq-usecases-and-execution.md)、[Query Refresh / Error Feedback](query-refresh-and-error-feedback.md)、[Query Data Mutation](query-data-mutation.md)。

## 1. 現行 Contract / 共通の設計基準

`createQueryExecution(key, useCase, queryBuilder, options)` は Nuxt `useAsyncData` を **await せず** `QueryExecution` を同期返却する。現在の `options` は `initial: 'server' | 'client' | 'manual'`、`lazy`、`deep`。明示的な `query.execute()` / `refresh()` は `Promise<void>` を返し、Caller が `await` できる。

- `query.watch({ onDataUpdated, onFailure })` は **Data / Error の UI Reaction・Synchronization の購読 API** である。以下の Nuxt `watch` Factory Option とは別意味。
- Query Key は `data` だけでなく `error / status / isPending` を含む **共有 State Identity** を所有する。
- Query の `dedupe: 'cancel'`（Nuxt の結果優先の Policy）と、実際の HTTP Request を止める AbortSignal は別の議題。
- Command 成功後に行う authoritative Query `refresh()` の機会を失わせてはならない。
- 取得済み Data / Error の Reactive State と Imperative Reaction を二重保存しない。

## 2. Proposal B — Factory の Reactive `watch` Option

### 問題点と必要性

検索 / Filter 等で Input が変わる場合、Caller 側で `watch(input, () => void query.refresh())` を書く現行方式に加え、Factory に `watch: [keyword]` を渡して Nuxt の既存 API に委譲する案がある。これは UI Reaction `query.watch(...)` と混同しやすい。

### 比較

| 案 | 方法 | 利点 | 懸念 |
| --- | --- | --- | --- |
| A | Caller の Vue `watch()` で `refresh()` | 要件ごとに明示・Debounce しやすい | 単純ケースの重複 |
| B | `createQueryExecution(..., { watch: [...] })` | Reactive Input との連動を宣言できる | 固定 Key の共有 Consumer 間で設定が衝突し得る |
| C | Reactive Query Key と連動させる | Input ごとの Identity を分けられる | 公開 API / Cache Semantics の変更規模が大きい |

**選択の本質:** 「Input 変更を同じ Query Identity の再実行として扱うか」「異なる Identity を発生させるか」。現 Factory の `key` は固定 `string`。Reactive Key は `watch` の前提条件として機械的に導入しない。

### Review 項目

同じ Key を共有する Component の Watch 設定、`initial:'manual'` / `lazy` / `deep`、最新 `queryBuilder()` の取得タイミング、Nuxt SSR / Hydration、自動再取得中の Error / Data、Debounce / Throttle の Owner、未保存 Form の上書き防止。実際の Search / Filter Slice を候補とする。

## 3. Proposal C — `dedupe` Policy の公開

### 問題点

現状の `execute()` / `refresh()` は Nuxt の既定 Deduplication に委譲する。`cancel` は古い取得結果を無効化して新しい結果を優先し、`defer` は進行中の同一取得に重なる新要求を開始しない。**`defer` は Queue ではない**。

Command 完了後の必須 Refresh に `defer` を適用すると、最新の Server State を再取得する要求が抑止される可能性がある。

| 案 | 方法 | 利点 / 懸念 |
| --- | --- | --- |
| A | 現状維持（default `cancel`） | 単純で必須 Refresh を維持しやすい。特殊用途で選択不可 |
| B | `query.refresh({ dedupe:'defer' })` | **Invocation 単位**で Policy が明確。共有 Key の Caller 間の影響を検討 |
| C | Factory Option `dedupe` | Execution 全体の既定を表せる。1回だけ変える操作に不向き |
| D | Factory Default + Invocation Override | 柔軟だが公開 API が過剰になり得る |

必要性が出た場合、**B を優先的に検討する候補**だが未採用。Nuxt の使用 Version で対応する `execute / refresh` 実行 Option を確認し、固定 Key の共有 State、必須 Sync、手動 / 自動 Refresh の競合、Error / Pending / `clear()`、`defer` 時の Promise の意味をテストする。**default を変更することは別判断**。

## 4. Proposal D — Query 側の AbortSignal 伝播

### 問題点と目的

Nuxt の Request / AsyncData が古い結果の採用を抑えても、UseCase → Repository → HTTP の通信そのものが継続する場合がある。連続検索等で古い通信を停止できる価値があるか検証する。

```text
Nuxt AsyncData ({ signal })
  → QueryExecution
  → QueryUseCase (framework-independent options)
  → Repository
  → HttpApiClient
  → $fetch / fetch
```

提案 Contract の一例（**未採用**）:

```ts
interface QueryInvocationOptions {
  readonly signal?: AbortSignal
}

interface QueryUseCase<Query, Output> {
  execute(query: Query, options?: QueryInvocationOptions): Promise<Output>
}
```

`AbortSignal` 自体は Vue / Nuxt 固有 API ではない。ただしこれだけで全 Domain / Application Port への `signal` 追加を正当化しない。

| 案 | 意味 | 留意点 |
| --- | --- | --- |
| A | Nuxt State 上の結果優先のみ | 不要な HTTP が継続し得る |
| B | QueryUseCase へ `signal` を明示的に渡す | Boundary が明確。UseCase / Repository / HTTP Contract と Cancellation Error Semantics を確認 |
| C | Infrastructure 内で個別 Cancel | UseCase から Invocation を識別する別の暗黙 Mechanism が必要になり得る |

### Cancellation / Error Semantics

- User が Input を変えたために古い Query を Abort しても、通常の Application Failure として Error Toast を出さない契約が必要。
- 既存の UseCase Error 変換、Nuxt Error Normalization、`onFailure` 通知条件、original `cause` と SSR / Hydration を保つ。新しい Cancellation Error Class の先行導入は未決。
- HTTP Abort は Server-side 処理・Transaction の中止を保証しない。**Query Cancellation ≠ Command Cancellation / Server Rollback**。
- `dedupe:'cancel'` の結果優先と、Request の実 Cancellation は独立して評価する。

### 検証点

Signal の入口、UseCase / Repository の Option の所有先、HTTP Client の伝播、非 HTTP Repository、Abort と通常 Failure の区別、SSR / Client、Query Key 変更、Abort 後の Data / Error / Status、`onFailure`、Dev latency での連続 Search。導入のためだけの不自然な UI / Generic Cancel Registry を作らない。

### 追加候補：Optional Signal と Factory Option（2026-11-22）

> **Status: Proposal / 未採用・未実装。** 上記の AbortSignal 伝播案を拡張する検討記録。以下の型名・オプション名・既定値・実装例は確定契約ではない。

#### 問題・狙い

全 QueryUseCase の `execute` に AbortSignal を必須とすると、非 HTTP Query や Cancellation 非対応の UseCase にまで不要な契約を課す。UseCase 固有の Query Input と、実行ごとに付随する任意の Cancellation 情報を区別したい。

さらに UI 側で Signal を個別に構築・指定するのでなく、**`createQueryExecution` の生成時に、Nuxt AsyncData の Signal を UseCase へ転送するか選ぶ**方式も候補とする。これは HTTP Abort を保証する設定ではなく、Signal **forwarding policy** を指定するもの。

#### 構想 API と使用例（実装済みコードではない）

```ts
// Named Constant Set はあくまで命名・型の候補。
export const QueryExecutionSignal = {
  None: 'none',
  Forward: 'forward',
} as const
export type QueryExecutionSignal =
  typeof QueryExecutionSignal[keyof typeof QueryExecutionSignal]

export interface QueryInvocationOptions {
  readonly signal?: AbortSignal
}

// 案 A: 既存 QueryUseCase に任意の第2引数を追加する。
// 案 B: Signal 対応 UseCase のみが別の Contract を実装する。
// いずれも未決定。現行契約は execute(query) のみ。
export interface QueryUseCase<Query, Output> {
  execute(query: Query, options?: QueryInvocationOptions): Promise<Output>
}

// 現行 QueryExecutionOptions への追加候補（他の option は省略）。
export interface QueryExecutionOptions {
  readonly signal?: QueryExecutionSignal
}

// Signal を UseCase へ渡す候補。
const travelPlanFindQuery = createQueryExecution(
  key,
  travelPlanFindUseCase,
  () => travelPlanId.value,
  { signal: QueryExecutionSignal.Forward },
)

// 既定値を None として後方互換を保つ候補。
const otherQuery = createQueryExecution(
  otherKey,
  otherUseCase,
  () => otherQueryInput.value,
)
```

#### Factory の内部接続イメージ（擬似実装）

```ts
// Nuxt の対象 Version で Handler の signal が取得できることを
// 型定義と実測で確認してから採用する。Error normalization 等は省略。
const asyncData = useAsyncData(
  key,
  async (_nuxtApp, { signal }) => {
    const query = queryBuilder()
    if (options.signal === QueryExecutionSignal.Forward) {
      return queryUseCase.execute(query, { signal })
    }
    return queryUseCase.execute(query)
  },
)
```

Signal に対応する UseCase / Repository の構想例（以下も未実装）：

```ts
class TravelPlanFindUseCase {
  constructor(private readonly repository: TravelPlanRepository) {}

  async execute(id: TravelPlanId, options?: QueryInvocationOptions) {
    // Repository 側で signal を受け取れるようにする変更が別途必要。
    return this.repository.find(id, options)
  }
}
```

**注記：**上記 `repository.find(id, options)` は新しい Repository Contract の一例であり、現行の `TravelPlanRepository.find` がこのシグネチャを持つという意味ではない。

#### 比較・未決事項

| 候補 | 意味 | 検討事項 |
| --- | --- | --- |
| `signal?: QueryExecutionSignal` | Named Concept として `None` / `Forward` を定義 | `signal` が実際の Signal 値と誤読されないか |
| `abortSignal?: QueryExecutionSignal` | Option が Cancellation Forwarding と伝わりやすい | 具体名はまだ未確定 |
| `forwardAbortSignal?: boolean` | 二者択一なら最小限 | 将来 Mode が増えると変更が必要 |

- `None` と Option 省略を既定とする案は **既存互換の候補**。正式な既定値は未採用。
- `QueryUseCase` の Optional 第2引数を全UseCaseに公開するか、Signal 対応UseCaseだけに適用するかは未決。Optional 引数だけでは、実装が Signal を実際に処理することを TypeScript は保証しない。
- 現行 `QueryUseCase<Query, Output>.execute(query)` を維持する案も比較対象。`signal?: AbortSignal` をすべての UseCase の最後の必須/任意位置引数へ機械的に追加しない。
- Signal 転送と stale result suppression / `dedupe:'cancel'` は別概念。UseCase / HTTP が Signal を無視すれば、通信の実停止は保証されない。Server-side 処理の取消も保証しない。
- Cancel を通常 Failure / Toast として扱わない Error Semantics、`UseCaseError` cause、`onFailure`、SSR / Hydration、`refresh()`、Query Key と共有 State、Strict Mode / Abort 競合を確認する。
- `useAsyncData` Handler が実際に渡す `signal` の型・対応 Version、Repository / HttpApiClient / `$fetch` への伝播を小さな Vertical Slice で検証する。既存 `execute` / `refresh` の Return Semantics と同期 Factory は変えない。

---
## 5. Existing Policy Review — `await` / Suspense / SSR

**ここは新機構の Proposal ではない。** 現行の同期 Factory は Pending 中も Query State と Watcher を構築できる。`await createQueryExecution(...)` は Query 完了を待たず、明示的な `await query.execute()` / `await query.refresh()` は対応する Operation 完了を待つ。

Page の `<script setup>` でトップレベル `await query.execute()` を用いると async setup / Suspense / SPA Navigation に影響する。イベントハンドラ内の `await` と区別する。現行 Architecture Specification の Nuxt 4.6.2 検証と Hydration の注意点を維持する。

`watch` / `dedupe` / AbortSignal の導入候補が、同期 Factory、Watcher 登録時の Effect Scope、SSR / Hydration、`lazy`、共有 Query Key、Client / Server 実行の意味を変更しないことを確認する。

## 6. Proposal 同士の関係と決定方法

- `watch` / `dedupe` / AbortSignal の必要性は関連するが、**一括採用・一括実装は不要**。
- `watch` なしで Deduplication を選べる。Factory の `dedupe` を公開せずに Signal を伝播できる。
- Core Architecture を「何でもできる Query Framework」へ変更するための提案ではない。
- それぞれ A / B / C 案について、**問題点 → なぜ問題か → 代替案 → 現 Architecture を維持する場合の実装案**を実用 Vertical Slice から評価する。
- 採用時のみ Interface / Factory / Tests / 正式 Specification を同期する。現在は**すべて Pending Decision**。

## 関連

- [Query Key Identity](../03-cq-usecases-and-execution.md)
- [Query Refresh / Error Feedback](query-refresh-and-error-feedback.md)
- [Query Data Mutation](query-data-mutation.md)
- [Command Invocation Result と Instance Ownership](command-execution-invocation-result.md)
- [Topics Inventory](topics-inventory.md)

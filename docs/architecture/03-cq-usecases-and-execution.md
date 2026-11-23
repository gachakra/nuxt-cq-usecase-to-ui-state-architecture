# CQ UseCases and Execution（コマンド / クエリのユースケースと実行状態）

この Architecture の中心は、命令的な Query / Command UseCase を Vue / Nuxt の Reactive State へ適応し、UI が 宣言的に利用できる形へ接続することにある。

```text
Imperative CQ UseCases
        ↓
Reactive Execution State
        ↓
Declarative UI
```

## UseCase boundary（ユースケース境界）

Query と Command は UseCase レベル で意味を分離する。

```text
Query   = read
Command = state change request
```

UseCase は Vue / Nuxt Reactive API を知らない。

UseCase 実装内で使用しない例:

```text
ref
reactive
computed
watch
useAsyncData
useFetch
navigateTo
useRouter
```

Router / toast / modal / focus 等の UI 操作 を UseCase が所有しない。

具体的な UseCase は Context が所有し、Architecture 共通の `QueryUseCase` / `CommandUseCase` 契約 は `app/framework/cq-execution/` が所有する。

## 最小実装例：UseCase → Execution → UI

この Architecture の核は **Imperative CQ UseCases → Reactive Execution State → Declarative UI** である。小さな機能でもこの境界を維持する一方、`domain/`、Repository、専用の Input / Output 型、独立した Adapter 等を一式そろえる必要はない。

次の例では、**HTTP で値を取得し、Zod で検証した結果を QueryExecution 経由で表示する**。最小の関係を分かりやすくするため、`$fetch` と `parse()` を UseCase 内にまとめている。これは **Architecture の成立を示す概念例であり、HTTP Schema / Mapper を Context Infrastructure が所有する現行 Transport 規約に沿った配置の推奨例ではない**。実際のアプリでは [Transport and API Boundary](05-transport-and-api-boundary.md) に従う。ここで示したいのは、追加の Domain / Repository 等がなくても UseCase と Execution の接続が成立する、という点である。

`server/api/greeting.get.ts`（サンプル用の HTTP endpoint）:

```ts
import { defineEventHandler } from 'h3'

export default defineEventHandler(() => ({ message: 'Hello!' }))
```

`app/contexts/Demo/kernel/Greeting/usecases/useGreetingFindUseCase.ts`:

```ts
import { $fetch } from '#imports'
import { z } from 'zod'

import type { QueryUseCase } from '~/framework/cq-execution/usecases/QueryUseCase'

const greetingResponseSchema = z.object({
  message: z.string(),
})

/**
 * QueryUseCase は Promise で結果を返し、Vue の Reactive API を使用しない。
 * この概念例では HTTP 通信と検証を一か所にまとめている。
 * （本来は catch して Application Meaning を持つ Error に変換）
 */
class GreetingFindUseCase implements QueryUseCase<void, string> {
  public async execute(_query: void): Promise<string> {
    const response = await $fetch<unknown>('/api/greeting')
    return greetingResponseSchema.parse(response).message
  }
}

export function useGreetingFindUseCase(): QueryUseCase<void, string> {
  return new GreetingFindUseCase()
}
```

`app/ui/pages/greeting.vue`:

```vue
<script setup lang="ts">
import { useGreetingFindUseCase } from '~/contexts/Demo/kernel/Greeting/usecases/useGreetingFindUseCase'
import { createQueryExecution } from '~/framework/cq-execution/query/createQueryExecution'

const greetingFindUseCase = useGreetingFindUseCase()
const greetingFindQuery = createQueryExecution(
  'demo-greeting-find',
  greetingFindUseCase,
  () => undefined,
)

// Ref を取り出しているだけで、Execution State を別 ref にコピーしていない。
const { data, hasData, isError, isPending } = greetingFindQuery
</script>

<template>
  <p v-if="isPending">Loading...</p>
  <p v-else-if="isError">取得に失敗しました</p>
  <p v-else-if="hasData">{{ data }}</p>
</template>
```

`QueryUseCase<void, string>` は入力や専用 Domain Entity を必要とせず、`string` を Output にできる。HTTP Response として受け取った `unknown` は検証してから利用し、Execution は UseCase の戻り値を `data` として UI に公開する。実際の業務要件に応じて Domain / Repository / Infrastructure の責務を個別に追加できる。Command では同じ境界の下で `createCommandExecution` と Custom CommandExecution を使い、Query の AsyncData を流用しない。

**template 内の Ref**：トップレベルに取り出した `isPending` / `data` / `hasData` 等は自動アンラップされる。一方、`greetingFindQuery` は通常のオブジェクトであり、その内部の `isPending` は Ref のままなので、分割代入しない場合は `v-if="greetingFindQuery.isPending.value"` とする。`v-if="greetingFindQuery.isPending"` では Ref オブジェクトそのものが truthy となり、意図した loading 判定にならない。

## QueryExecution（クエリの実行状態）

```text
QueryUseCase
→ createQueryExecution
→ Nuxt AsyncData
→ Reactive Execution State
```

Query は 読み取り向け ライフサイクル を持ち、次と自然に結びつく。

```text
Keyed Data Reuse
SSR Execution
Payload Hydration
Deduplication
Refresh / Revalidation
```

`createQueryExecution` は現在、次の順で 依存関係 / 方針 を受け取る。

```text
key
useCase
queryBuilder
options
```

`queryBuilder` は初回だけでなく `execute()` / `refresh()` のたびに 現在の状態 から Query Input を組み立て直す。

### Public vocabulary（公開ボキャブラリ）

```text
data
error
uiError
uiErrorMessage
status
hasData
isIdle
isError
isSuccess
isPending
key
execute
clear
refresh
watch
```

`hasData` は `ComputedRef<boolean>` として、current data snapshot が `undefined` 以外かだけを
`computed(() => data.value !== undefined)` から導出する。Output 型に含まれる `null` / `false` /
`0` / 空文字も値ありとし、truthiness で判定しない。

`isSuccess` は最新 Query lifecycle の success 判定であり、data の存在とは別の意味を持つ。
現在の factory は AsyncData の default 値を指定しないため、状態の関係は次のようになる。

| 状態 | current data | hasData | isSuccess |
| --- | --- | --- | --- |
| cache がない初回未取得・取得中 | `undefined` | false | false |
| success で Output がある | Output（falsy 値も含む） | true | true |
| refresh pending で前回 data を保持 | retained Output | true | false |
| failure で default 値へ戻った後 | `undefined` | false | false |
| `clear()` 後 | `undefined` | false | false |

`hasData` は freshness、Form の取得元履歴・validity、編集・Save permission を保証しない。
AsyncData の handler / payload reuse policy を変更する API でもなく、CommandExecution には追加しない。
具体的な操作可否は Page が Execution lifecycle と Form validity 等を組み合わせて判断する。

### Initial execution policy（初回実行方針）

```text
initial: 'server'
→ SSR で自動実行
→ client-side navigation でも必要に応じて自動実行

initial: 'client'
→ SSR では実行しない
→ browser の準備後に自動実行

initial: 'manual'
→ server / client とも自動実行しない
→ execute() / refresh() の 呼び出し側 が timing を決める
```

既定値:

```text
initial: 'server'
lazy: false
deep: false
```

`lazy` は automatic execution の navigation blocking 方針。

`deep` は取得 object のネストした property を同じ identity を保ったまま変更し、その変更を リアクティブに観測する必要がある場合だけ `true` にする。既定は shallow な `false`。

`initial: 'server'` の Query Output は Nuxt payload を通って browser へ渡り得るため、serialize 可能かつ browser へ公開してよい Domain / Application representation でなければならない。Execution は payload 化のために Presentation representation へ変換しない。

### Synchronous Factory and asynchronous Query（同期 Factory と非同期 Query）

`createQueryExecution()` は **同期 Factory** であり、`QueryExecution<Output>` を取得処理の完了前に返す。内部で Nuxt `useAsyncData()` を **await せず**に呼び、`QueryUseCase.execute()` の非同期結果を `data` / `error` / `status` / `isPending` に適応する。

`QueryExecution` は「取得完了後の Output」ではなく、**取得中から観測できる Reactive Execution State** である。このため、Page / PageModel は初回通信を待たずに `computed` と `watch()`、Loading / 操作可否の projection を同期的に構成できる。

`async` な Query handler は `useAsyncData` の内部で実行される。一方、Factory 自身は `Promise<QueryExecution<Output>>` を返さない。`await createQueryExecution(...)` と書いても Factory が取得完了を待つようにはならない。

`QueryExecution.execute()` / `refresh()` は別で、`Promise<void>` を返す非同期 Operation である。**Factory の同期性と Query の非同期性は区別する。**

Factory を安易に `async` 化すると、初回 Query の並行開始方法だけでなく、後続の PageModel / Page setup や `watch()` の登録タイミングも変わる。特に通常の非同期関数の `await` 後は、Vue の active effect scope への同期的な watcher 登録を当然視できない。現在はこの追加 complexity を導入しない。

### SSR, SPA Navigation and lazy（初回描画と遷移）

**「Navigation を待つ」**とは、SPA で次の Page の async setup / data を待ち、**旧 Page を表示したまま遷移先の表示確定を保留する**ことを指す。JavaScript のメインスレッド全体を占有して停止する意味ではない。待たなければ、新 Page を先に表示し、その Page が `isPending` などから Loading / Error を描画する。

`initial: 'server'` は内部の `server: true` に対応する。通常の **初回 URL 直接アクセス / リロード（SSR）** では、`lazy` と `useAsyncData` の `await` の有無にかかわらず、Nuxt が Query 完了を待って HTML を返す。このため、その **HTML が届く前** に同一 Page の `LoadingOverlay` を先行表示することはできない。これは SSR response の境界であり、SPA Navigation や画面内 `refresh()` の Loading とは異なる。SSR Streaming など別の配信方式は、この標準的な `useAsyncData` 契約の対象外とする。

`lazy` は **自動取得の Navigation 方針**。`lazy: false` は通常 setup 中に取得を開始し、取得の Promise を await する構成では Suspense が遷移先の表示を待つ。`lazy: true` は non-blocking Navigation を明示し、client-side の自動取得を Page 読み込み後へ遅らせる。**現在の Factory は `useAsyncData` を await しないため、`lazy: false` でも SPA 遷移先の Pending / Loading が表示され得る。** `lazy: true` は Spinner 表示の必要条件ではない。

Nuxt 4.6.2 での [Designer の独立比較](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/72#issuecomment-6451811047)（`server: true`、API を意図的に 3 秒遅延、初回 cache なし）は次のとおり。**この表は `useAsyncData` を直接呼んだ試験であり、`createQueryExecution` を非同期化した試験ではない。** 「直後」は setup 中の呼び出し / await の直後を指す。

| `useAsyncData` 呼び出し | `lazy` | 直後の `status` | SPA 遷移中の表示 | 初回 SSR |
| --- | --- | --- | --- | --- |
| await なし | `false` | `pending` | 遷移先 Page + Loading | 取得完了後に HTML |
| await なし | `true` | `idle` | 遷移先 Page + Loading | 取得完了後に HTML |
| await あり | `false` | `success` | 旧 Page を保持して待つ | 取得完了後に HTML |
| await あり | `true` | `idle` | 遷移先 Page + Loading | 取得完了後に HTML |

`lazy: true` の `idle` は「まだ自動取得を開始していない」時点の snapshot であり、その後 `pending` になり得る。`lazy` だけで通信速度を改善するわけではない。Page の Loading が見えるかは、取得開始・遷移先の mount・応答完了のタイミングや cache の有無にも依存する。

現在の同期 Factory を使う Page は、例えば次の形で **自動実行と Loading を Execution State から導出**する。

```ts
const findQuery = createQueryExecution(
  key,
  planFindUseCase,
  () => planId,
  { initial: 'server', lazy: false },
)

const isLoading = computed(() => findQuery.isPending.value)
```

`initial: 'client'`（内部は `server: false`）なら通常 SSR で自動取得しないため、初回 HTML を早く返し、hydration 後の browser 取得中に Loading を表示する構成を検討できる。ただし SSR 時は `idle` になり得るため `isPending` だけでは先行表示の条件にならず、SSR / hydration の描画一致と payload / Form 初期化を別途設計・検証する必要がある。現在の `LoadingOverlay` の native `dialog.showModal()` も mount 後の操作であり、hydration 前にモーダルを開けるわけではない。

### Explicit execution, await and void（明示実行と待機）

`initial: 'manual'` は自動取得を無効化する。明示実行の Promise は `lazy` にかかわらず、**caller が `await` すれば待つ**。

```ts
const findQuery = createQueryExecution(
  key,
  planFindUseCase,
  () => planId,
  { initial: 'manual' },
)

findQuery.watch({ onFailure: error => showQueryError(error) })

await findQuery.execute() // 明示 Query の完了後に次の行へ進む
```

ここでの `await findQuery.execute()` は、`await useAsyncData(..., { lazy: true })` と同じ意味ではない。Page の `<script setup>` の **トップレベル**で await すると async setup / Suspense の待機条件になり、SPA 遷移先 Page 内の初回 Loading が描画される前に Query が終わる場合がある。イベントハンドラ内の await は、そのハンドラの続きを待たせるが、それだけで Page Navigation をブロックするわけではない。

`void findQuery.execute()` は、明示 Query を開始して Promise の戻り値を破棄し、**caller の続きは待たない**という指定である。`void` が並行実行・キャンセル・例外処理を実装するわけではない。通常の Query failure は Nuxt AsyncData の `error` / `status` と watcher で扱うが、予期しない Promise rejection まで `void` が握りつぶすことはない。

`initial: 'server'` 等ですでに自動実行される Query に、初回取得のためだけの `execute()` を追加する必要はない。意図せず自動実行と明示実行が重ならないようにする。複数の独立 Query を明示実行して両方の完了が必要な場合は、逐次 await による不要な直列化にも注意する。

### Current policy and verification boundary（現行方針と検証境界）

- `createQueryExecution` は **同期 Factory のまま維持**する。`initial: 'server'` と `lazy: false` の既定値も今回変更しない。
- SSR でデータ入り HTML を返す方針と、初回 Loading を優先して client で取得する方針は別の Product / Page policy とする。Loading 表示だけを理由に全 Query を client-only 化しない。
- Designer の `initial: 'client', lazy: true` 試作では browser の Loading は観測できた一方、Overview で **hydration mismatch** も観測された。`initial: 'manual'` + トップレベル `await execute()` の試作でも属性の hydration mismatch が観測された。いずれも一般的に常に mismatch するという意味ではなく、**現状の Page をそのまま切り替えてよい根拠にはならない**。
- Nuxt の仕様、`useAsyncData` 直接比較、現行 QueryExecution の初回 SSR 比較、試作 Page 固有の現象を混同しない。測定条件と結果は [Implementation Notes](../implementation-notes.md#query-execution--ssr--spa-navigation-調査pr-72) に記録する。

参考: [Nuxt 4.6.2 `useAsyncData` 公式ドキュメント](https://github.com/nuxt/nuxt/blob/v4.6.2/docs/4.api/2.composables/use-async-data.md#usage) / [Designer 最終報告](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/72#issuecomment-6451811047)。

## Query identity（クエリの同一性）

QueryExecution の `key` は Query State の同一性。

```text
same key
→ same 論理 Query 契約
→ same Query State / cache identity
→ 状態共有 の意図を持つ
```

同じ key が共有するのは `data` だけではない。現在の QueryExecution は Nuxt AsyncData を backing mechanism とするため、`error` / `status` / `isPending` を含む Query lifecycle も同じ State identity として共有する。

したがって、同じ Domain resource / UseCase / input を読むことだけでは same key の十分条件にならない。

```text
same resource
+ same UseCase
+ same input
≠ 必ず same key
```

same key は、独立した複数 consumer が **同じ取得 lifecycle を意図的に共有したい** 場合に使用する。

例えば、Header の通知 badge と Notification drawer が別々に同じ通知 Query を構成し、片方の refresh / failure / pending ももう片方から同じ状態として観測したい場合は same key が自然。

```text
Header Notification Badge
        ↘
         same Notification Query State
        ↗
Notification Drawer

refresh / pending / error / data
→ 両 consumer で共有
```

ただし、共通の親が一度 Query を構成して子へ props で data / state を渡せる単純な構成では、same key を使って暗黙に共有するよりその方が明示的でよい。same key は prop passing の代替として機械的に使わない。

一方、ページ / route ごとに freshness expectation、error / retry、loading、Form 初期化等の lifecycle が異なるなら別 key とする。別ページへ入った時点で最新の authoritative state を取得し直したい場合も、前ページの Query State を共有しない。

例えば TravelPlan の overview page と edit page は同じ TravelPlan を読むが、edit page は現在値から Form を構築し直す必要があり、overview page の failure / pending を引き継ぐ理由もない。この場合は UI scope ごとに別 key を使う。

同じ key を共有する 呼び出し側 は、Query の意味、返す data 契約、execution function、`deep` 等の 共有 State に影響する設定を整合させる。

UseCase + input から key を暗黙生成しない。

```text
UseCase
→ Query key を知らない

createQueryExecution 呼び出し側
→ 論理 Query 契約 / 状態共有 の意図を key として明示
```

同じ UseCase / input でも、UI スコープ が異なり state sharing を意図しないなら別 key を使う。

### Budgeting の具体例（PR #66）

Budget Page は Plan ID と Budget 用途を含む Query key を用い、同じ Plan の Detail / Edit と `data / error / status / isPending` を共有しない。`BudgetQuery` は Application Read Port、`BudgetOverviewFindUseCase` は命令的な取得 operation、`createQueryExecution` は reactive execution mechanism という別の責務を持つ。Query は SSR / hydration に安全な plain snapshot を返す。

見積の Create / Update / Remove と上限の Set はそれぞれ CommandExecution を利用する。各成功 completion から Overview Query を直接 refresh し、手動更新用の pending guard で必須同期を捨てない。Query 結果は computed / template で使い、編集中 Form は独立した未保存入力として再取得で暗黙破棄しない。Execution の concurrency semantics や Nuxt の dedupe policy は変更しない。

## CommandExecution（コマンドの実行状態）

```text
CommandUseCase
→ createCommandExecution
→ Custom CommandExecution
→ Reactive Execution State
```

Command は 呼び出し自体に意味がある 操作単位の ライフサイクル を持つ。過去 result の存在を理由に新しい state change request を省略してはならないため、AsyncData を流用しない。

### Public vocabulary（公開ボキャブラリ）

```text
data
error
uiError
uiErrorMessage
status
isIdle
isError
isSuccess
isPending
pendingCount
execute
clear
watch
```

Query 固有の `refresh` / キャッシュ規則 を対称性のためだけに持ち込まない。

両 Execution の `isIdle` / `isSuccess` / `isError` は、それぞれ現在の `status` が
`Idle` / `Success` / `Error` かを表す。`isIdle` は未実行履歴ではなく、clear 後にも true に
なり得る。`error` オブジェクトの存在と `isError` は異なり、Query の `hasData` は
current data snapshot の存在判定として維持する。`hasError` は公開しない。

Query の `isPending` は Nuxt AsyncData の pending Ref をそのまま公開する。Nuxt が所有する
data / error / status / pending の更新順序を変更しない。Command の `isPending` は
aggregate status から導出する。旧 Status Boolean の恒久 alias は設けない。

## Command concurrency semantics（コマンドの並行実行セマンティクス）

各 `execute()` 呼び出しは独立した Application Operation として扱う。

```text
completion       → invocation-specific event
data / error     → latest completed 結果スナップショット
status / isPending → 実行全体のライフサイクル
```

### Invariants（不変条件）

- 各 invocation は success / failure completion を1回通知する。
- 後発 invocation が先に完了しても、先発 completion を クライアント側 revision 等で無効化しない。
- 未完了 invocation が1件以上あれば `status = pending`。
- `isPending === (status === Pending)` を維持する。
- `pendingCount: ComputedRef<number>` は未完了件数で、常に0以上。`pendingCount > 0` と `isPending` が一致する。
- 開始ごとに +1、各 completion で -1。件数 / data / error / status は単一 reactive snapshot で所有し、別の件数変数と二重管理しない。
- `data / error` は最後に完了した invocation の 結果スナップショット。
- 新しい execution 開始時に既存 `data / error` を自動 clear しない。

```text
Success
→ data = result
→ error = undefined

Failure
→ data = undefined
→ error = failure
```

したがって次は正当な state。

```text
isPending = true
data != undefined
```

新しい invocation が実行中でも、直前に完了した 結果スナップショット を表示し続けられる。

### `clear()`（表示用状態のクリア）

`clear()` は表示用 Reactive State と直近 completion snapshot の reset。

```text
clear()
≠ request cancellation
≠ Command cancellation
≠ sent invocation invalidation
≠ completion suppression
```

実行中 invocation は継続し、その completion は後から通常どおり反映される。
`pendingCount` は変更せず、件数が残る間は `isPending` も true を維持する。
count / data / status 等の同期 watcher から `execute()` / `clear()` へ再入しても、元の
処理は新しい snapshot を上書きしない。snapshot 更新後に個別 completion を発行する。

### Invocation identity（呼び出しの識別）

CommandExecution に Query key と同じ意味の State の同一性 は導入しない。

内部 correlation が必要な場合は per-Execution の monotonic `invocationId` / `invocationSequence` を利用する。

```text
CommandExecution A
├─ invocationId 1
├─ invocationId 2
└─ invocationId 3
```

これは デバッグ / ログ相関のための識別子。

```text
× latest-only control
× older completion invalidation
× cancellation
× system-wide unique ID
```

`clear()` で sequence を再利用しない。異なる Execution instance 間では同じ numeric ID が存在し得る。

具体的な UI 要件 がない限り 公開 completion / watcher / execute return へ露出させない。

### UI-facing Error Projection（Query / Command共通）

両 Execution は、既存の `error` と `isError` から **read-only `ComputedRef`** として
`uiError: ComputedRef<UiError | undefined>` /
`uiErrorMessage: ComputedRef<string | undefined>` を公開する。

- `uiError` は `isError.value === true` かつ `error.value !== undefined` のときだけ `UiError.from(error.value)` とする。その他は `undefined`。
- `uiErrorMessage` は `uiError.value?.userMessage`。元の `error` や `status` に別Refの履歴を作らず、`clear()` / retry用の独自policyを持たない。
- QueryはNuxt AsyncDataのError normalization / hydrationをそのまま扱い、前回のError Refが残っていてもrefresh pending中は表示しない。Error更新後にstatusが遷移する更新順序を変えない。
- Commandは個別invocationのerror snapshotが残ったままaggregate pendingになり得る。その間は投影を表示せず、個別failureごとのToast等は従来どおり`watchCommandExecution.onFailure`で扱う。
- Query/Commandとも、元のError instanceとcause chainを保持し、browser payloadへinternal Errorのmessage/stack/causeを新たに公開しない。
- このProjectionは現在のError lifecycleに対応する**宣言的な表示値**であり、独立した寿命を持つToastやForm validationを置き換えない。

`isReady` / `isRefetching` 等の新しいState Predicate、CommandへのQuery固有`hasData`、汎用`hasError`はこの追加に含めない。

## State-driven UI（状態駆動UI）

Execution State を UI State の 主要な情報源 とする。

```ts
const plan = computed(() => planFindQuery.data.value)
const isFetching = computed(() => planFindQuery.isPending.value)
const isSaving = computed(() => planUpdateCommand.isPending.value)
const isLoading = computed(() => isFetching.value || isSaving.value)
```

UI 上の意味を持つ `computed` は Execution State の 二重管理 ではない。

避ける形:

```text
Execution.isPending
→ watcher
→ another ref isLoading
```

Execution が既に所有する `data / error / status / isPending` を同じ意味の別 `ref` に mirror しない。

## Execution watchers（実行状態の監視）

`watchQueryExecution` / `watchCommandExecution` は Vue `watch` を CQ 語彙 へ構造化する 仕組み。

Execution 自身の `.watch(callbacks)` からも同じ購読を登録できる。

```ts
findQuery.watch({
  onDataUpdated(data) {
    form.value = TravelPlanContentForm.fromPlan(data)
  },
  onFailure(error) {
    errorMessage.value = error.userMessage
  },
})

updateCommand.watch({
  onSuccess() {
    notifications.success('保存しました。')
    void findQuery.refresh()
  },
})
```

Method は対応する Standalone Watcher へ同期的に委譲する。UiError 変換、Logger、
flush policy を重複実装しない。購読は `.watch()` 呼び出し時の active effect scope に属し、
Execution の生成時の scope へ固定しない。scope 外では返された stop handle で caller が
解除する。各呼び出しは独立した購読で、Method と Standalone の二重登録も統合しない。
引数なし `.watch()` overload、Factory callback option、独自 registry / lifecycle は持たない。

```text
Execution State / Completion
        ↓
Watcher
        ↓
Imperative UI reaction / Presentation projection
```

最小契約:

```text
Query
- onDataUpdated
- onFailure

Command
- onSuccess
- onFailure
```

`isPending` / `status` / `isError` / `isSuccess` は 宣言的に利用するため、`onStarted` / `onSettled` は 具体的な必要性 が出るまで追加しない。

### Query watcher（クエリの監視）

`onDataUpdated` は data 同期 / Presentation への適応 hook。

`immediate: true` の意味規則 により、SSR 中に取得した data、hydration 時点ですでに利用可能な data も 現在の実行環境での初回観測 として通知され得る。

Form / ViewModel への synchronization はここで行ってよい。
これは SSR と hydration の両方で行う。browser-only の guard を Form 同期へ一律に付けない。

`onDataUpdated` は `undefined` を通知しない。同期 watcher は AsyncData の data 更新時、
status が success になる前に呼ばれ得るため、callback の data を根拠に反映し、
`isSuccess` を追加 guard にしない。data の存在と操作可否の判定は別に導出する。
同様に `onFailure` は error 更新時、status が error になる前に呼ばれ得るため、
callback の error を利用し、`isError` を追加 guard にしない。

### Command watcher（コマンドの監視）

各 invocation の completion event を観測する。

同じ Output value、同じ Error instance、`undefined` Output でも invocation ごとの completion を失わない。

### Browser-only operations（ブラウザ専用操作）

Watcher 自体は SSR / client を隠蔽しない。

```text
navigation
toast
modal close
focus
scroll
DOM operation
```

を行う場合は callback 利用側が `import.meta.client` 等で 実行環境 を guard する。

## Command → Query synchronization（コマンド → クエリの同期）

Command 成功によって Query result が stale になる場合、`watchCommandExecution(...).onSuccess` を 同期点 として関連 Query の `refresh()` を行うことを 既定 とする。

```text
Command 変更 success
→ watchCommandExecution.onSuccess
→ related QueryExecution.refresh()
→ 正となるデータ源 から再取得
```

Command result を `query.data` へ 場当たり的に直接代入することを 既定 にしない。Query State ライフサイクル の 責務の所在 が曖昧になるため。

楽観的更新や取得済み Query data の直接同期が具体的な要件になった場合のみ、QueryExecution-owned な明示的 mechanism を Vertical Slice で設計する。

`QueryExecution.data` 専用の client-side mutation mechanism は [Query Data Mutation](planned/query-data-mutation.md) で Planned specification として検討する。現在の Architecture Rule として確定した API ではない。

Query 再取得の入口（`QueryExecution.refresh()` と Nuxt の `refreshNuxtData()`）、
TravelPlanner での手動更新 UI の必要性、Error Toast と `errorMessage` 派生 API の案は
[Query 再取得と Error Feedback](planned/query-refresh-and-error-feedback.md) に
比較案と保留案を整理する。TravelPlanner で採用した UI Policy は
[Presentation and UI](04-presentation-and-ui.md#travelplanner-の再取得-ui) を参照する。
保存成功後の必須同期は手動操作の pending guard で捨てず、現在の Nuxt default dedupe `cancel`
により旧 GET の result が新しい Query state を上書きしない。HTTP の停止は別であり、
既存 Execution semantics を変更したり、Queue / revision / invalidation framework を追加したりしない。

## Server-side concurrency（サーバー側の並行制御）

CommandExecution は サーバー側の順序 / 並行制御 を所有しない。

必要なら サーバー契約 として次を使う。

```text
version check
optimistic concurrency
idempotency
serialization
transaction
```

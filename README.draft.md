# Nuxt 4 CQ-Separated UseCases to UI-Oriented State Architecture

**命令的な Query / Command UseCase を Reactive State へ適応し、UI から宣言的に扱う**ための Nuxt 4 / Vue 3 / TypeScript Architecture Starter です。

Query と Command では、求められる cache / reuse / execution semantics が異なります。  
それぞれに適した実行方式を維持しながら、**UI からは `data` / `error` / `status` / `pending` を持つ共通した Reactive State として扱えること**が、このリポジトリの特長です。

```text
Communication / Transport / DTO Schemas
(通信・送受信スキーマなど、UseCase の背後で扱う詳細)
        ↑
Imperative Command / Query UseCases
(取得・状態変更を行う命令的な UseCase)
        ↓
Reactive Execution State
(取得データ・通信や処理のエラー・実行状態)
        ↓
Declarative UI
(状態に応じて表示を決める UI)
```

**然るべき場所で然るべきことを行い、各責務を UI まで淀みなくつなぐ**ことを設計の目的としています。

例えば、Communication / Transport は原則として UseCase の背後で扱われ、**UI は通信や送受信スキーマの都合に振り回されません。**

## What this looks like in UI

### 1. UseCase を Reactive Execution State へ接続する

```ts
// UseCase は QueryUseCase / CommandUseCase いずれかのシンプルな contract を持つ

// この repo では探索性のため Domain-first naming
const planFindUseCase = useTravelPlanFindUseCase()
const placeListUseCase = useRelatedPlaceListUseCase()
const planUpdateUseCase = useTravelPlanUpdateUseCase()

const planFindQuery = createQueryExecution(
  `travel-plan:detail:${travelPlanId}`, // Query は cache 管理用の key が必要 logging にも利用可能
  planFindUseCase,
  () => ({ id: travelPlanId }),
  {
    initial: 'server', // Server で初回実行
    lazy: true,        // navigation を block しない
  },
)

const placeListQuery = createQueryExecution(
  `travel-plan:related-places:${travelPlanId}`,
  placeListUseCase,
  buildSearchFilter,
  {
    initial: 'client', // 任意のタイミングで実行する 'manual' も指定可能
  },
)

const planUpdateCommand = createCommandExecution(
  planUpdateUseCase,
)
```

Query は Nuxt AsyncData-backed、Command は custom execution state として別々に実装します。

UseCase 自身は Vue / Nuxt の Reactive API を知りません。Execution が実行方式の違いを吸収し、UI 向けの Reactive State へ適応します。

### 2. Execution State から UI を宣言的に導出する

```ts
const plan = computed(() => planFindQuery.data.value)
const places = computed(() => placeListQuery.data.value)

const isLoading = computed(() =>
  planFindQuery.pending.value || placeListQuery.pending.value || planUpdateCommand.pending.value,
)
```

Page ごとに取得データや loading 用の `ref` を二重管理せず、Execution が既に持つ State から UI を導出します。

### 3. 状態遷移に反応する命令的な UI 操作だけ watcher へ接続する

```ts
const form = ref<PlanEditForm>(PlanEditForm.new()) // UI 上でのみ扱う ViewModel
const errorMessage = ref<string | null>(null)

watchQueryExecution(planFindQuery, {
  onDataUpdated(plan) {
    form.value = PlanEditForm.fromPlan(plan)
  },
  onFailure(error) {
    errorMessage.value = error.userMessage
  },
})

watchCommandExecution(planUpdateCommand, {
  onSuccess() {
    toast.success('更新しました。')

    void planFindQuery.refresh() // 再取得
    void placeListQuery.refresh()
  },
  onFailure(error) {
    errorMessage.value = error.userMessage
  },
})
```

loading / data / error の source of truth は Execution State に残します。

Query data から Form への同期、Command 成功後の Query 再取得、error feedback、navigation、focus、scroll、modal close など、**State Transition に反応して行う imperative UI operation** だけを watcher へ接続します。

### 4. ユーザー操作から Command を明示的に実行する

```ts
async function updatePlan(): Promise<void> {
  errorMessage.value = null

  await planUpdateCommand.execute(
    PlanEditForm.toUpdateInput(form.value),
  )
}
```

```vue
<button @click="updatePlan">
  更新
</button>
```

Command の開始は UI event から明示し、その後の loading / success / failure は CommandExecution の State と watcher に任せます。

## What this replaces

ここでは、この Architecture が解決しようとしている問題を、**Nuxt で実装を始めたときに生まれやすい典型的なコード例**で示します。

どれも小さいうちは扱いやすい実装ですが、機能が増えるにつれて責務や State の ownership が Page に集まり、変更箇所や依存関係を追いづらくなっていきます。

### Communication / Transport から UI までが Page に集まる

Nuxt の `useFetch` を使えば、Query の取得結果や loading / error は Reactive State として簡単に扱えます。

一方、それだけでは Communication / Transport、Application Operation、編集用の UI State までが分離されるわけではありません。

```vue
<script setup lang="ts">
interface Plan {
  id: string
  name: string
  status: 'draft' | 'confirmed'
  budget: number
}

// ありがちな例1: Query data / Form state / 状態変更が Page に混在
// ここに Place などの別の Query も加わるとなれば、さらに混乱する

const route = useRoute()

const planResponse = await useFetch<Plan>(
  `/api/travel-plans/${route.params.id}`,
)

const plan = planResponse.data
const errorMessage = ref<string | null>(null)

// Transport / Execution の状態解釈まで Page に入り込む
if (planResponse.error.value) {
  if (planResponse.error.value.statusCode === 404) {
    errorMessage.value = 'プランが見つかりません。'
  } else {
    errorMessage.value = '取得に失敗しました。'
  }
}

if (planResponse.status.value === 'success') {
  if (plan.value?.status === 'confirmed') {
    prepareForPublish()
  }
}

function prepareForPublish(): void {
  if (!plan.value) {
    return
  }

  // 状態変更が Page 内の条件分岐へ混ざる
  if (plan.value.budget > 100000) {
    plan.value.status = 'confirmed'
  }
}
</script>

<template>
  <div v-if="plan">
    <!-- Query data と Form state の境界がない -->
    <!-- 更新箇所が散らばり、どこで変更される State なのか追いづらい -->
    <input v-model="plan.name">
    <input
      v-model.number="plan.budget"
      type="number"
    >
    <button @click="prepareForPublish">
      公開準備
    </button>

    <p v-if="errorMessage">
      {{ errorMessage }}
    </p>
  </div>
</template>
```

最初はシンプルでも、機能が増えるにつれて、

```text
useFetch で取得
        ↓
response.status / error を Page で判定
        ↓
template の v-model から直接変更
        ↓
Page 内の関数や条件分岐から変更
        ↓
別の UI 操作からさらに変更
```

のように、**同じ State に対する更新箇所だけでなく、通信結果の解釈まで Page 内へ散らばり、「何が更新対象で、どこで状態やエラーが判断されるのか」を追いづらくなります。**

さらに Page が endpoint、Response shape、HTTP / Execution の状態、状態変更の意味、Form state まで知るようになると、機能追加とともに責務も Page へ積み上がっていきます。

このリポジトリでは Communication / Transport を UseCase の背後へ置き、取得したデータを必要に応じて Presentation の ViewModel へ適応することで、それぞれの責務と State の ownership を明確にします。

### Command だけ命令的な state management に戻る

通信や Application Operation を UseCase の背後へ分離していても、Command を Execution State へ適応しない場合、Page ごとに次のような実装を持ちやすくなります。

```vue
<script setup lang="ts">
// ありがちな例2: Query と非対称なコード 状態管理が散らかる
// 更新後の Query 再取得も増えるとなれば、依存関係がさらに Page に広がる

const isSaving = ref(false)
const errorMessage = ref<string | null>(null)

async function updatePlan(): Promise<void> {
  if (!plan.value) {
    return
  }

  isSaving.value = true
  errorMessage.value = null

  try {
    const updateResponse = await $fetch.raw(
      `/api/travel-plans/${plan.value.id}`,
      {
        method: 'PATCH',
        // Request shape も Page が直接組み立てる
        body: {
          name: plan.value.name,
          status: plan.value.status,
          budget: plan.value.budget,
        },
      },
    )

    // Transport の status を Page 側で解釈
    if (updateResponse.status === 200) {
      if (updateResponse._data?.status === 'confirmed') {
        toast.success('プランを確定しました。')
      } else {
        toast.success('更新しました。')
      }

      // 更新後にどの Query を再取得するかも Page が知る
      void planResponse.refresh()
    }
  } catch (error) {
    // Error の種類や HTTP status の解釈も Page に積み上がる
    if (error instanceof FetchError) {
      if (error.response?.status === 409) {
        errorMessage.value = '他の更新と競合しました。'
      } else if (error.response?.status === 403) {
        errorMessage.value = '更新する権限がありません。'
      } else {
        errorMessage.value = '更新に失敗しました。'
      }
    } else {
      errorMessage.value = '更新に失敗しました。'
    }
  } finally {
    isSaving.value = false
  }
}
</script>

<template>
  <button
    :disabled="isSaving"
    @click="updatePlan"
  >
    更新
  </button>

  <p v-if="errorMessage">
    {{ errorMessage }}
  </p>
</template>
```

処理が増えるにつれて、

```text
try / catch
  ├─ response.status の判定
  │    └─ Response data の状態判定
  │
  └─ error の判定
       └─ HTTP status の判定
            └─ UI feedback の決定
```

のように条件分岐がネストし、**Command の実行、Transport の解釈、Application 上の意味、UI feedback が1つの Page 処理へ集まりやすくなります。**

Query は `useAsyncData` / `useFetch` によって Reactive State として扱えても、Command だけ `try/catch` と loading / error 用の `ref` を Page ごとに持つと、Query と Command で UI の programming model も非対称になります。

このリポジトリでは Command も Reactive Execution State へ適応し、Transport / Application Error の意味変換を Page の外へ置きながら、Query / Command を UI から一貫した vocabulary で扱います。

### この repo では

例1・2の処理は、責務を分けながら次のように短く記述できます。

```vue
<script setup lang="ts">
/* == Dependencies == */
const route = useRoute()
const travelPlanId = TravelPlanId.parse(route.params.id as string)

const planFindUseCase = useTravelPlanFindUseCase()
const planUpdateUseCase = useTravelPlanUpdateUseCase()

/* == Command / Query Executions == */
const planFindQuery = createQueryExecution(
  `travel-plan:detail:${travelPlanId}`,
  planFindUseCase,
  () => ({ id: travelPlanId }), // UseCase へ渡す引数を実行時に生成
  { initial: 'server' }, // 即時実行
)

const planUpdateCommand = createCommandExecution(planUpdateUseCase)

/* == View Model / Derived State == */
const form = ref<PlanEditForm>(PlanEditForm.new())
const errorMessage = ref<string | null>(null)

const isLoading = computed(() =>
  planFindQuery.pending.value || planUpdateCommand.pending.value,
)

/* == Reactions == */
watchQueryExecution(planFindQuery, {
  onDataUpdated(plan) {
    form.value = PlanEditForm.fromPlan(plan)
  },
  onFailure(error) {
    errorMessage.value = error.userMessage
  },
})

watchCommandExecution(planUpdateCommand, {
  onSuccess() {
    toast.success('更新しました。')
    void planFindQuery.refresh()
  },
  onFailure(error) {
    errorMessage.value = error.userMessage
  },
})

/* == Actions == */
async function updatePlan(): Promise<void> {
  errorMessage.value = null

  await planUpdateCommand.execute(
    PlanEditForm.toUpdateInput(form.value),
  )
}
</script>

<template>
  <div>
    <input v-model="form.name">
    <input
      v-model.number="form.budget"
      type="number"
    >
    <button
      :disabled="isLoading"
      @click="updatePlan"
    >
      更新
    </button>

    <p v-if="errorMessage">
      {{ errorMessage }}
    </p>
  </div>
</template>
```

Query data を直接編集せず、UI 上の編集対象は ViewModel として分離します。表示上の判定や編集用 State は ViewModel / Derived State へ寄せ、業務上の状態判定・変更はその意味に応じて UseCase / Domain 側で扱います。

Communication / Transport、状態変更の意味、Query / Command の実行状態をそれぞれの責務へ戻し、Page は Execution State と UI operation の接続に集中します。

## Why this architecture exists

この Architecture は、大きく3つの問題意識から構成されています。

```text
1. Meaningful Structure / Ownership
   (意味と責務に沿った整理)

   → 通信、業務処理、状態管理、UI 向けデータ変換、
     概念や型の定義を「何のためのコードか」が分かる場所へ置く


2. Query / Command Execution Semantics
   (取得 / 状態変更ごとの実行特性)

   → Query と Command では cache / reuse / execution lifecycle が異なる
   → それぞれに適した実行方式を使う


3. Consistent UI Programming Model
   (UI から見た一貫した扱い方)

   → 実行方式は違っても Reactive Execution State として UI へ公開する
   → loading / data / error / status を同じ vocabulary で扱う
```

フロントエンドで散らかりがちな責務を、意味と責務に沿って整理し、それぞれを適切な場所へ配置します。

このリポジトリでは DDD / Clean Architecture の考え方をベースに責務と依存関係を整理していますが、**それらの定型的な Layer 構成をそのまま適用することは目的としていません。**

**UseCase の背後は必要な責務だけを持ち、**実際の Domain や Vertical Slice に応じて構造を組み立てます。小さな機能に不要な Layer や Abstraction を先回りして追加することも避けます。

## Error Architecture

一貫した Execution / watcher 機構と併せて Error Architecture を提供することで、Query / Command の error handling も同じ vocabulary で記述でき、Page ごとの実装をシンプルに保てます。

`UseCaseError` / `UiError` / `traceId` などによって Error の意味と責務を保ちながら変換し、original cause / stack trace を辿れる traceability を可能な限り維持します。

## Human Readable / AI Friendly

もしプロジェクト構築の初期段階から、ある程度決まった方法で責務・境界・依存関係を明示的に構造化できれば、それは Human Readable であるだけでなく、AI Friendly な Architecture にもつながります。

AI が必要なコードを特定しやすくなり、不要な探索や Context 消費を抑えやすくなることが期待できます。

## First vertical slice (最初の縦断実装)

旅行プラン領域を仮題材に、1つの機能を UI から通信まで縦に通す最初の Vertical Slice を実装しています。

```text
app/ui/pages/index.vue
  ↓
app/framework/cq-execution
  ↓
TravelPlanFindUseCase / TravelPlanRenameUseCase
  ↓
HttpTravelPlanRepository
  ↓
/api/travel-plans/demo
```

現在の旅行プラン領域は仮実装です。Context / Kernel の境界を保ったまま、実際のプロダクト定義に応じて Kernel や Capability を追加します。

## Documentation

- [Architecture Motivation](docs/architecture-motivation.md) — なぜこの Architecture が必要なのか
- [Architecture Specification](docs/architecture-specification.md) — Context / Domain / CQ Execution / Presentation などの設計概要
- [AGENTS.md](AGENTS.md) / [docs/agent/](docs/agent/) — 実装時の operational rules

## Repository structure

このリポジトリでは、例えば次のように責務を配置しています。

Pending.

## Setup

Node.js 22 以上を使用します。

```bash
npm install
npm run dev
```

開発サーバーは通常 `http://localhost:3000` で起動します。

## Verification

```bash
npm run typecheck
npm test
npm run build
```

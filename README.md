# Nuxt 4 CQ-Separated UseCases to UI-Oriented State Architecture

**命令的な UseCase をシームレスに UI へ接続し、宣言的に扱うための Nuxt 4 / Vue 3 / TypeScript Architecture Starter です。**

UseCase は Query と Command に分かれますが、どちらも Reactive State へ適応され、UI からは一貫した vocabulary で扱えます。また、小さく始めながら、機能・Domain・コード量が増えても責務と依存関係を追いやすい構造を想定しています。

## Core idea (中心となる考え方)

Query と Command では、求められる cache / reuse / execution semantics が異なります。それぞれに適した実行方式を維持しながら、`data` / `error` / `status` / `pending` を持つ Reactive State として UI へ接続します。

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

同時に、フロントエンドで散らかりがちな責務を、その意味と役割に沿って整理し、それぞれを適切な場所へ配置します。

全体として、**然るべき場所で然るべきことを行い、各責務を UI まで淀みなくつなぐ**ことを設計の目的としています。

例えば、Communication / Transport は原則として UseCase の背後で扱われ、**UI は通信や送受信スキーマの都合に振り回されません。**

## What this looks like in UI (UI でどう見えるか)

取得・編集・更新を行う Page は、Nuxt AsyncData や Command 用 state management の実装詳細を直接管理せず、Query / Command の Execution State と UI operation の接続に集中します。

```vue
<script setup lang="ts">


/* ===== Inputs ===== */

const planId = TravelPlanId.parse(useRoute().params.id as string)


/* ===== Dependencies ===== */

const planFindUseCase = useTravelPlanFindUseCase()
const planUpdateUseCase = useTravelPlanUpdateUseCase()


/* ===== Command / Query Executions ===== */

const planFindQuery = createQueryExecution(
  `travel-plan:detail:${planId}`, // State sharing の意図を明示するため key は暗黙生成しない
  planFindUseCase,
  () => ({ id: planId }), // UseCase へ渡す引数を実行時に生成
  { initial: 'server' }, // Server で初回実行
)

const planUpdateCommand = createCommandExecution(planUpdateUseCase)


/* ===== View Model / Derived State ===== */

const form = ref<TravelPlanEditForm>(TravelPlanEditForm.new())
const errorMessage = ref<string | null>(null)

const plan = computed(() => planFindQuery.data.value)

const isFetching = computed(() => planFindQuery.pending.value)
const isSaving = computed(() => planUpdateCommand.pending.value)
const isLoading = computed(() => isFetching.value || isSaving.value)


/* ===== Synchronization / Reactions ===== */

watchQueryExecution(planFindQuery, {
  onDataUpdated(plan) {
    form.value = TravelPlanEditForm.fromPlan(plan)
    // DOM 操作を伴う場合は import.meta.client で guard し、hydration 後など必要に応じて DOM 更新を待つ
  },
  onFailure(error) {
    errorMessage.value = error.userMessage
  },
})

watchCommandExecution(planUpdateCommand, {
  onSuccess() {
    toast.success('更新しました。')
    void planFindQuery.refresh() // 再取得
  },
  onFailure(error) {
    errorMessage.value = error.userMessage
  },
})


/* ===== Actions ===== */

async function updatePlan(): Promise<void> {
  errorMessage.value = null

  await planUpdateCommand.execute(
    TravelPlanEditForm.toUpdateInput(form.value),
  )
}
</script>

<template>
  <div>
    <Loading v-if="isLoading" />

    <header v-if="plan">
      <h1>{{ plan.name }}</h1>
      <span>{{ plan.status }}</span>
    </header>

    <input v-model="form.name">
    <input
      v-model.number="form.budget"
      type="number"
    >
    <button
      :disabled="!plan || isSaving"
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

Query は Nuxt AsyncData-backed、Command は custom CommandExecution として別々に実装します。UseCase 自身は Vue / Nuxt の Reactive API を知りません。

取得結果や loading は Execution State から `computed` で導出し、編集用 State は ViewModel として分離します。Query の `onDataUpdated` は current data を Presentation へ同期し、Command の success / failure などに対する imperative UI operation は reaction として接続します。

表示上の判定や編集用 State は ViewModel / Derived State へ寄せ、業務上の状態判定・変更はその意味に応じて UseCase / Domain 側で扱います。

## What this replaces (何を置き換えるのか)

この Architecture が何を置き換えるのかを、Page 直書きから Execution 導入までの3段階で比較します。

<details>
<summary>
<strong>1. Communication / Transport から UI までを Page に直接書く</strong><br>
<sub>コードを表示</sub>
</summary>

Nuxt の `useFetch` を使えば Query の取得結果や loading / error は Reactive State として扱えます。一方、それだけでは Communication / Transport、Application Operation、Form、Command の実行状態までが分離されるわけではありません。

```vue
// 例1:
// 少し極端だが、実際によく見かけるコード
// Query data / Form state / Command / Transport / Error handling を Page が直接扱う

<script setup lang="ts">
interface Plan {
  id: string
  name: string
  status: 'draft' | 'confirmed'
  budget: number
}

const route = useRoute()

const planResponse = await useFetch<Plan>(
  `/api/travel-plans/${route.params.id}`,
)

const plan = planResponse.data
const isSaving = ref(false)
const errorMessage = ref<string | null>(null)

const isLoading = computed(
  () => planResponse.pending.value || isSaving.value,
)

if (planResponse.error.value) {
  if (planResponse.error.value.statusCode === 404) {
    errorMessage.value = 'プランが見つかりません。'
  } else {
    errorMessage.value = '取得に失敗しました。'
  }
}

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
        body: {
          name: plan.value.name,
          status: plan.value.status,
          budget: plan.value.budget,
        },
      },
    )

    if (updateResponse.status === 200) {
      if (updateResponse._data?.status === 'confirmed') {
        toast.success('プランを確定しました。')
      } else {
        toast.success('更新しました。')
      }

      void planResponse.refresh()
    }
  } catch (error) {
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
  <div>
    <Loading v-if="isLoading" />

    <div v-if="plan"> <!-- 取得後の Response data を直接編集するため、取得前は Form を表示しない -->
      <header>
        <h1>{{ plan.name }}</h1>
        <span>{{ plan.status }}</span>
      </header>

      <input v-model="plan.name">
      <input
        v-model.number="plan.budget"
        type="number"
      >
      <button
        :disabled="isSaving"
        @click="updatePlan"
      >
        更新
      </button>
    </div>

    <p v-if="errorMessage">
      {{ errorMessage }}
    </p>
  </div>
</template>
```

小さいうちは扱いやすくても、Page が endpoint、Request / Response shape、HTTP error、Form state、Command lifecycle、Query synchronization まで知るようになると、機能追加とともに責務も積み上がっていきます。

</details>

<br>

<details>
<summary>
<strong>2. UseCase を導入しても Command State を Page で管理する</strong><br>
<sub>コードを表示</sub>
</summary>

Communication / Transport を UseCase の背後へ分離しても、Command を Execution State へ適応しなければ、Query と Command の UI programming model はまだ非対称です。

```ts
// 例2: Command 部分のみ抜粋
// かなり構造化されているが、Queryと非対称 状態管理が散らばる
// 宣言的なコードと命令的なコードが混在

const planResponse = await useAsyncData(
  `travel-plan:detail:${planId}`,
  () => planFindUseCase.execute({ id: planId }),
)

// ...（省略）

const isSaving = ref(false)
const errorMessage = ref<string | null>(null)

async function updatePlan(): Promise<void> {
  isSaving.value = true
  errorMessage.value = null

  try {
    await planUpdateUseCase.execute(
      TravelPlanEditForm.toUpdateInput(form.value),
    )

    toast.success('更新しました。')
    void planResponse.refresh()
  } catch {
    errorMessage.value = '更新に失敗しました。'
  } finally {
    isSaving.value = false
  }
}
```

Transport の詳細は Page から消えても、Command ごとの `try/catch`、loading / error 用の `ref`、success / failure lifecycle の管理は Page に残ります。

Query は Reactive State として扱えても Command だけ命令的な state management に戻るため、UI から見た扱い方が揃いません。

</details>

<br>

<details>
<summary>
<strong>3. Query / Command を Execution State へ適応する</strong><br>
<sub>コードを表示</sub>
</summary>

Query / Command をそれぞれの実行特性に適した Execution へ接続すると、[冒頭の canonical sample](#what-this-looks-like-in-ui) の形になります。

```ts
// 例3: 冒頭のサンプルとほとんど同じコード template は省略
// Query と Command を共通の vocabulary で扱う
// 状態管理も簡素になる

/* ===== Command / Query Executions ===== */

const planFindQuery = createQueryExecution(
  `travel-plan:detail:${planId}`, // State sharing の意図を明示するため key は暗黙生成しない
  planFindUseCase,
  () => ({ id: planId }), // UseCase へ渡す引数を実行時に生成
  { initial: 'server' }, // Server で初回実行
)

const planUpdateCommand = createCommandExecution(planUpdateUseCase)


/* ===== View Model / Derived State ===== */

const form = ref<TravelPlanEditForm>(TravelPlanEditForm.new())
const errorMessage = ref<string | null>(null)

const plan = computed(() => planFindQuery.data.value)

const isLoading = computed(
  () => planFindQuery.pending.value || planUpdateCommand.pending.value,
)


/* ===== Synchronization / Reactions ===== */

watchQueryExecution(planFindQuery, {
  onDataUpdated(plan) {
    form.value = TravelPlanEditForm.fromPlan(plan)
  },
  onFailure(error) {
    errorMessage.value = error.userMessage
  },
})

watchCommandExecution(planUpdateCommand, {
  onSuccess() {
    toast.success('更新しました。')
    void planFindQuery.refresh() // 再取得
  },
  onFailure(error) {
    errorMessage.value = error.userMessage
  },
})


/* ===== Actions ===== */

async function updatePlan(): Promise<void> {
  errorMessage.value = null

  await planUpdateCommand.execute(
    TravelPlanEditForm.toUpdateInput(form.value),
  )
}
```

1. Query / Command の実行状態は Execution が所有する
2. UI は Execution State から data / loading を宣言的に導出する
3. 取得した Query data と、ユーザーが編集中の Form State を分離する
4. Query data の Form への同期や、success / failure 後の処理は reaction として明示的に接続する
5. Command の実行は UI event から明示的に開始する

これにより、Query / Command 固有の semantics を保ちながら、UI からは一貫した vocabulary で扱えます。

</details>

## Why this architecture exists (なぜこの設計が必要なのか)

この Architecture は、小さな機能に必要以上の構造を持ち込まずに始められる一方で、**機能・Domain・コード量・開発者が増えた場合にも、責務と依存関係を追い続けられる構造**を想定しています。

規模が大きくなるほど、個々のコードの短さだけではなく、何のためのコードなのか、どこに置かれるべきなのか、何に依存しているのかを一貫して判断できることが重要になります。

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

このリポジトリでは DDD / Clean Architecture の考え方をベースに責務と依存関係を整理していますが、特定の Layer 構成をそのまま再現することを目的としているわけではありません。

UseCase の背後には必要な責務だけを持たせることができ、実際の Domain や Vertical Slice に応じて柔軟に構造を組み立てられます。小さな機能に不要な Layer や Abstraction を先回りして追加することも避けられます。

ただし、**不要な Layer を増やさないことと、構造を持たないことは別です。**

どのような Architecture でも、適切な Model の抽出と、一貫した責務・配置のルールがなければ、機能の成長とともにプロジェクトは次第に混沌へ向かいます。

このリポジトリでは、フロントエンド固有の役割についてもできる限り責務を分け、それぞれの ownership を明確にする試みをしています。

完璧な分類はありませんが、責務をどう分け、どこへ配置し、いかに UI までつなぐかについて一定のルールを持つことで迷いを減らし、Architecture を考えるうえでの整理につながればと考えています。

## Human Readable / AI Friendly (人にも AI にも読みやすい構造)

もしプロジェクト構築の初期段階から、ある程度決まった方法で責務・境界・依存関係を明示的に構造化できれば、それは Human Readable であるだけでなく、AI Friendly な Architecture にもつながります。

AI が必要なコードを特定しやすくなり、不要な探索や Context 消費を抑えやすくなることが期待できます。

## Naming and coding style (命名とコードの書き味)

このリポジトリの Naming、Object structure、File placement、Import style には、一般的な Frontend の慣習とは少し異なる部分があります。そのため、最初はコードの書き味に違和感を覚える箇所があるかもしれません。

ここでは既存の Convention をそのまま出発点とするのではなく、**何が人にとって読みやすいか、Concept の意味や ownership を追いやすいか、関連するコードを発見しやすいか**を改めて考え、それぞれのルールを決めています。

例えば、Domain-first naming、Concept に属する operation の配置、明示的な dependency、責務ごとの File organization なども、その考え方に基づいています。

特にこの Architecture は、小規模な画面だけで完結する構成ではなく、機能・Domain・開発者が増えた場合にも、コードの意味と配置を追い続けられる構造を想定しています。

そのため、短いコードでの簡潔さや一般的な Frontend convention への適合だけではなく、規模が大きくなったときの Semantic consistency、Responsibility separation、Explicit dependency、IDE discoverability を重視しています。

同じ理由から、small internal Domain / Application API では、micro-level な tree-shaking を常に最優先にはしていません。例えば Concept に自然に属する operation は、細かな bundle optimization のためだけに standalone function へ分解せず、`TravelPlan.new()` や `UserId.parse()` のように Conceptual Namespace、Readability、IDE Discoverability、Semantic Cohesion を優先します。

一方で、large optional dependency や実際に bundle size へ影響する境界では、module boundary、ESM、dynamic import、code splitting、side effects、実測した bundle size を重視します。

## Error Architecture (エラーの設計)

一貫した Execution / watcher 機構と併せて Error Architecture を提供することで、Query / Command の error handling も同じ vocabulary で記述でき、Page ごとの実装をシンプルに保てます。

`UseCaseError` / `UiError` / `traceId` などによって Error の意味と責務を保ちながら変換し、original cause / stack trace を辿れる traceability を可能な限り維持します。

また、**Error の変換だけでなく、ユーザーへ表示する message をどの責務で生成・決定するかも追える構造**とし、lower-level Error や HTTP response から Page が直接 message を組み立てないようにします。

## First vertical slice (最初の縦断実装)

旅行プラン領域を仮題材に、1つの機能を UI から通信まで縦に通す最初の Vertical Slice を実装しています。

```text
Composition
app/plugins/repository-dependencies.ts
→ registerTravelPlanRepository(nuxtApp.vueApp, publicConfig)

providers/travelPlanRepository.ts
→ createHttpApiClient() で HTTP client を生成
→ TravelPlanHttpApi を選択・生成
→ vueApp.provide() で application-level DI scope へ binding

TravelPlanHttpApi
→ TravelPlanRepository を直接実装
→ HttpApiClient で request / response を検証して HTTP API へ接続

app/ui/pages/index.vue
→ useTravelPlanFindUseCase / useTravelPlanRenameUseCase
→ useTravelPlanRepository
→ module-private TravelPlan UseCase

Execution
app/ui/pages/index.vue
→ createQueryExecution / createCommandExecution
→ TravelPlan UseCase
→ provider-scoped TravelPlanRepository
→ /api/travel-plans/demo
```

現在の旅行プラン領域は仮実装です。Context / Kernel の境界を保ったまま、実際のプロダクト定義に応じて Kernel や Capability を追加します。

## Documentation (ドキュメント)

- [Architecture Motivation](docs/architecture-motivation.md) — なぜこの Architecture が必要なのか
- [Architecture Specification](docs/architecture-specification.md) — Context / Domain / CQ Execution / Presentation などの設計概要
- [AGENTS.md](AGENTS.md) / [docs/agent/](docs/agent/) — 実装時の operational rules

## Repository structure (リポジトリ構成)

このリポジトリでは、例えば次のように責務を配置しています。

Pending.

## Setup (セットアップ)

Node.js 22 以上を使用します。

```bash
npm install
npm run dev
```

開発サーバーは通常 `http://localhost:3000` で起動します。

## Verification (検証)

```bash
npm run typecheck
npm test
npm run build
```

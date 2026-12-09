# Nuxt 4 CQ-Separated UseCases to UI-Oriented State Architecture

*A living reference implementation of CQ-separated use cases and UI-oriented state architecture.*

```mermaid
flowchart TD
    QUERY["QueryUseCase<br/>imperative read operation"] --> QEXEC["createQueryExecution<br/>Nuxt AsyncData-backed"]
    COMMAND["CommandUseCase<br/>imperative mutation request"] --> CEXEC["createCommandExecution<br/>Custom CommandExecution"]
    QUERY -.->|"Promise-based I/O (via Repository when needed)"| IOB["Infrastructure / Transport<br/>HTTP DTO + Zod boundary"]
    COMMAND -.->|"Promise-based I/O (via Repository when needed)"| IOB
    QEXEC --> QSTATE["Reactive Query State"]
    CEXEC --> CSTATE["Reactive Command State"]
    QSTATE -->|"computed / template"| UI["Declarative UI"]
    CSTATE -->|"computed / template"| UI
    QSTATE -.->|"watcher"| REACTION["Imperative UI reaction<br/>toast / navigation / refresh"]
    CSTATE -.->|"watcher"| REACTION
```

**命令的な UseCase をシームレスに UI へ接続し、宣言的に扱うための Nuxt 4 / Vue 3 / TypeScript Architecture Reference Implementation です。**

UseCase は Query と Command に分かれますが、どちらも Reactive State へ適応され、UI からは一貫した語彙で扱えます。

また、このリポジトリは、ミニマルなアプリから大規模な開発までを見据えた構造の実現に挑戦しています。

小さく始められる柔軟性を持ちながら、多様なフロントエンドの責務をどのように分類するか、拡張に対しても整合性を損なわず、破綻を招かない一貫したルールをアプリケーション全体でいかに確立できるかを、実際の実装と検証を通して探求する試みでもあります。

さらに、AI 時代における Architecture のあり方を考えるとともに、AI Agent を活用した開発プロセスそのものも検証の対象とし、開発ルールやドキュメントの整備、計測・分析を通じて継続的な改善を行っています。

### Next.js version（Next版）

[Next.js 版](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture) も実装を進めています。

同じアプリケーションを題材とし、共通する設計思想を持ちながらも、それぞれの Framework の特性に応じて Architecture がどのように発展していくのかを探求しています。

Next.js 版は独立した設計・実装からスタートしました。その後、旅行プランの新規作成を題材に、**UseCase からその背後の Domain / Repository / HTTP Boundary に至るまで、対象機能に必要な実装コードそのものを Nuxt 版から原則として直接移植する試み**を行い、Next.js / React 上の実際の UI・保存・一覧取得で動作することを確認しています。対象外機能の除外や Framework / 実行環境に応じた適応は行っています。

Execution と UI State の管理はそれぞれの Framework の実行モデルに適応させており、Next.js 版で得られた知見も Nuxt 版に還元していきます。Next.js 版は Query / Command の基本的な利用を限られた機能で検証している段階であり、アプリケーションの機能も Architecture の適用範囲もまだ発展途上です。

開発の経緯、今後の実装・検証予定や Nuxt 版との関係については、Next.js 版の README をご覧ください。直接移植の詳細は [Next.js 版の移植記録](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/blob/3b06dac3185cd01c8f7ae4e1d2fed9be52f068c3/docs/plans/travel-plan-create-migration-record.md) を参照してください。

<details>
<summary><strong>Table of Contents（目次）</strong></summary>

- [Core idea（中心となる考え方）](#core-idea中心となる考え方)
- [Example application（サンプルアプリケーション）](#example-applicationサンプルアプリケーション)
  - [Setup（セットアップ）](#setupセットアップ)
- [What this looks like in UI（UI でどう見えるか）](#what-this-looks-like-in-uiui-でどう見えるか)
- [What this replaces（何を置き換えるのか）](#what-this-replaces何を置き換えるのか)
- [Why this architecture exists（なぜこの設計が必要なのか）](#why-this-architecture-existsなぜこの設計が必要なのか)
- [Repository structure（リポジトリ構成）](#repository-structureリポジトリ構成)
- [Human Readable / AI Friendly（人間にも AI にも読みやすい構造）](#human-readable--ai-friendly人間にも-ai-にも読みやすい構造)
- [Naming and coding style（命名とコードの書き味）](#naming-and-coding-style命名とコードの書き味)
- [End-to-End Error Semantics & Traceability（境界を越えたエラーの意味と追跡可能性）](#end-to-end-error-semantics--traceability境界を越えたエラーの意味と追跡可能性)
- [End-to-End Value Semantics（境界を越えた値の意味の一貫性）](#end-to-end-value-semantics境界を越えた値の意味の一貫性)
- [AI Agent Infrastructure（AI Agent 開発基盤）](#ai-agent-infrastructureai-agent-開発基盤)
- [Documentation（ドキュメント）](#documentationドキュメント)
- [License and reuse（ライセンスと再利用）](#license-and-reuseライセンスと再利用)
- [A note on TanStack Query（CQ Execution と TanStack Query との違い）](#a-note-on-tanstack-querycq-execution-と-tanstack-query-との違い)

</details>

## Core idea（中心となる考え方）

Query と Command では、求められる キャッシュ / 再利用 / 実行特性 が異なります。それぞれに適した実行方式を維持しながら、`data` / `error` / `status` / `isPending` を持つ Reactive State として UI へ接続します。

同時に、フロントエンドで散らかりがちな責務を、その意味と役割に沿って整理し、それぞれを適切な場所へ配置します。

全体として、**然るべき場所で然るべきことを行い、Error も含めた各責務を UI まで淀みなくつなぐ**ことを設計の目的としています。

例えば、Communication / Transport は原則として UseCase の背後で扱われ、**UI は通信や送受信スキーマの都合に振り回されません。**

### A side note（余談）

ちなみに、Nuxt での開発を通じて感じていた課題を、自分なりに少しずつ解決していくうちに、いつの間にか Architecture 全体の設計とともに、Query / Command の実行状態を Reactive State として扱うこの仕組みもかなり作り込んでいました。そして TanStack Query の存在を知ったのは、その後のことです。

もう少し早くこの便利なライブラリの存在に気づいておけばよかった気もしますが、せっかくなので、この Architecture ならではの責務分離や実行モデルを引き続き探求しています。（両者の違いについては [A note on TanStack Query](#a-note-on-tanstack-querycq-execution-と-tanstack-query-との違い) を参照してください。）

## Example application（サンプルアプリケーション）

このリポジトリでは、旅行プランを管理するアプリケーションを題材に、Architecture の実装と検証を行っています。

### Setup（セットアップ）

`.node-version` に合わせて Node.js を使用します。

```bash
npm install
npm run dev
# DEV_API_DELAY_MS=3000 npm run dev  # Loading や SSR / SPA navigation の挙動を確認する場合（API 応答を3秒遅延）
```

開発サーバーは通常 `http://localhost:3000` で起動します。

## What this looks like in UI（UI でどう見えるか）

取得・編集・更新を行う Page は、Nuxt AsyncData や Command 用の状態管理 の実装詳細を直接管理せず、Query / Command の Execution State と UI 操作 の接続に集中します。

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

const form = ref<TravelPlanContentForm>(TravelPlanContentForm.new())

const plan = computed(() => planFindQuery.data.value)

const isFetching = computed(() => planFindQuery.isPending.value)
const isSaving = computed(() => planUpdateCommand.isPending.value)
const isLoading = computed(() => isFetching.value || isSaving.value)

const errorMessage = computed(
  () => planUpdateCommand.uiErrorMessage.value ?? planFindQuery.uiErrorMessage.value,
)


/* ===== Synchronization / Reactions ===== */

planFindQuery.watch({
  onDataUpdated(plan) {
    form.value = TravelPlanContentForm.fromPlan(plan)
    // DOM 操作は import.meta.client で guard し、必要に応じて DOM 更新を待つ
  },
  onFailure(error) {
    if (import.meta.client) { // Query 側は SSR での実行もあり得るため
      toast.error(error.userMessage)
    }
  },
})

planUpdateCommand.watch({
  onSuccess() {
    toast.success('更新しました。')
    void planFindQuery.refresh() // 再取得
  },
  onFailure(error) {
    toast.error(error.userMessage)
  },
})


/* ===== Actions ===== */

async function updatePlan(): Promise<void> {
  await planUpdateCommand.execute(
    TravelPlanContentForm.toInput(form.value),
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

取得結果や loading は Execution State から宣言的に導出し、編集用 State は独立した ViewModel として扱います。

Form の同期や Toast、再取得などの命令的な UI 操作は reaction として接続します。

UseCase 自身は Vue / Nuxt の Reactive API を知りません。

## What this replaces（何を置き換えるのか）

この Architecture が何を置き換えるのかを、Page 直書きから Execution 導入までの3段階で比較します。

<details>
<summary>
<strong>1. Communication / Transport （通信とデータ送受信）から UI までを Page に直接書く</strong><br>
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

watch(planResponse.error, (error) => {
  if (error) {
    if (error.statusCode === 404) {
      errorMessage.value = 'プランが見つかりません。'
    } else {
      errorMessage.value = '取得に失敗しました。'
    }

    if (import.meta.client) { // Query 側は SSR での実行もあり得るため
      toast.error(errorMessage.value)
    }
  }
}, { immediate: true })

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

      void planResponse.refresh() // 再取得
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

    toast.error(errorMessage.value)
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

小さいうちは扱いやすくても、Page が endpoint、Request / Response shape、HTTP error、Form state、Command ライフサイクル、Query synchronization まで知るようになると、機能追加とともに責務も積み上がっていきます。

</details>

<br>

<details>
<summary>
<strong>2. UseCase を導入しても Command State を Page で管理する</strong><br>
<sub>コードを表示</sub>
</summary>

Communication / Transport を UseCase の背後へ分離しても、Command を Execution State へ適応しなければ、Query と Command の UI 扱い方 はまだ非対称です。

```ts
// Query 側は Reactive State による宣言的な UI 管理
const planResponse = await useAsyncData(
  `travel-plan:detail:${planId}`,
  () => planFindUseCase.execute({ id: planId }),
)

const plan = planResponse.data
const isFetching = planResponse.pending

// ...（省略）

// Command 側は try / catch による命令的な状態管理
const isSaving = ref(false)
const errorMessage = ref<string | null>(null)

watch(planResponse.error, (error) => {
  if (error) {
    errorMessage.value = '取得に失敗しました。'

    if (import.meta.client) { // Query 側は SSR での実行もあり得るため
      toast.error(errorMessage.value)
    }
  }
}, { immediate: true })

async function updatePlan(): Promise<void> {
  isSaving.value = true
  errorMessage.value = null

  try {
    await planUpdateUseCase.execute(
      TravelPlanContentForm.toInput(form.value),
    )

    toast.success('更新しました。')
    void planResponse.refresh() // 再取得
  } catch {
    errorMessage.value = '更新に失敗しました。'
    toast.error(errorMessage.value)
  } finally {
    isSaving.value = false
  }
}
```

Transport の詳細は Page から消えても、Command ごとの `try/catch`、loading / error 用の `ref`、成功 / 失敗 ライフサイクル の管理は Page に残ります。

Query は Reactive State として扱えても Command だけ命令的な 状態管理 に戻るため、UI から見た扱い方が揃いません。

</details>

<br>

<details>
<summary>
<strong>3. Query / Command を Execution State へ適応する</strong><br>
<sub>コードを表示</sub>
</summary>

Query / Command をそれぞれの実行特性に適した Execution へ接続すると、[冒頭の canonical sample](#what-this-looks-like-in-uiui-でどう見えるか) の形になります。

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

const form = ref<TravelPlanContentForm>(TravelPlanContentForm.new())

const plan = computed(() => planFindQuery.data.value)

const isLoading = computed(
  () => planFindQuery.isPending.value || planUpdateCommand.isPending.value,
)

const errorMessage = computed(
  () => planUpdateCommand.uiErrorMessage.value ?? planFindQuery.uiErrorMessage.value,
)


/* ===== Synchronization / Reactions ===== */

planFindQuery.watch({
  onDataUpdated(plan) {
    form.value = TravelPlanContentForm.fromPlan(plan)
  },
  onFailure(error) {
    if (import.meta.client) { // Query 側は SSR での実行もあり得るため
      toast.error(error.userMessage)
    }
  },
})

planUpdateCommand.watch({
  onSuccess() {
    toast.success('更新しました。')
    void planFindQuery.refresh() // 再取得
  },
  onFailure(error) {
    toast.error(error.userMessage)
  },
})


/* ===== Actions ===== */

async function updatePlan(): Promise<void> {
  await planUpdateCommand.execute(
    TravelPlanContentForm.toInput(form.value),
  )
}
```

1. Query / Command の実行状態は Execution が所有する
2. UI は Execution State から data / loading を宣言的に導出する
3. 取得した Query data と、ユーザーが編集中の Form State を分離する
4. Query data の Form への同期や、成功 / 失敗 後の処理は 反応 として明示的に接続する
5. Command の実行は UI event から明示的に開始する

これにより、Query / Command 固有の実行特性 を保ちながら、UI からは一貫した語彙で扱えます。

</details>

## Why this architecture exists（なぜこの設計が必要なのか）

規模が大きくなるほど、個々のコードの短さだけではなく、何のためのコードなのか、どこに置かれるべきなのか、何に依存しているのかを一貫して判断できることが重要になります。

この Architecture は、大きく3つの問題意識を軸とし、それらを横断する End-to-End Error Semantics & Traceability と End-to-End Value Semantics によって、一貫した責務と意味の維持を目指しています。

```mermaid
---
config:
  flowchart:
    nodeSpacing: 20
    rankSpacing: 15
---
flowchart TB
subgraph CORE["Core Principles"]
direction LR

subgraph P1[" "]
direction TB
A["<div style='width:250px'><b>1. Meaningful Structure<br/>/ Ownership</b><br/>意味と責務に沿った整理</div>"]
AD["<div style='width:250px;text-align:left'>通信、業務処理、状態管理、UI 向けデータ変換、概念や型の定義を「何のためのコードか」が分かる場所へ置く</div>"]
A ~~~ AD
end

subgraph P2[" "]
direction TB
B["<div style='width:250px'><b>2. Query / Command<br/>Execution Semantics</b><br/>取得 / 状態変更ごとの実行特性</div>"]
BD["<div style='width:250px;text-align:left'>Query と Command では cache / reuse / execution lifecycle が異なるため、それぞれに適した実行方式を使う</div>"]
B ~~~ BD
end

subgraph P3[" "]
direction TB
C["<div style='width:250px'><b>3. Consistent UI<br/>Programming Model</b><br/>UI から見た一貫した扱い方</div>"]
CD["<div style='width:250px;text-align:left'>実行方式は違っても Reactive Execution State として UI へ公開し、loading / data / error / status を同じ語彙で扱う</div>"]
C ~~~ CD
end

P1 ~~~ P2 ~~~ P3
end

E["<div style='width:870px'><b>End-to-End Error Semantics & Traceability</b><br/>境界を越えたエラーの意味と追跡可能性</div>"]
V["<div style='width:870px'><b>End-to-End Value Semantics</b><br/>境界を越えた値の意味と変換責務の一貫性</div>"]

CORE --- E
E ~~~ V

style CORE fill:none,stroke:#888,stroke-width:1px
style P1 fill:none,stroke:none
style P2 fill:none,stroke:none
style P3 fill:none,stroke:none

classDef heading font-size:18px
classDef description fill:none,stroke:none,font-weight:normal,font-size:16px

class A,B,C,E,V heading
class AD,BD,CD description
```

### 構造と柔軟性の両立

このリポジトリでは、DDD / Clean Architecture の考え方をベースに、責務と依存関係を整理しています。ただし、特定の Layer 構成をそのまま再現することが目的ではなく、すべての機能に同じ Layer や抽象を強制するわけではありません。

一方で、**不要な Layer を増やさないことと、構造を持たないことは別です。**

どのような Architecture でも、適切な Model の抽出と一貫した責務・配置のルールがなければ、機能の成長とともにコードの所在や依存関係が曖昧になり、全体を把握しにくくなります。

### 責務の分類と拡張性

フロントエンドにおいても、Domain や Application の責務だけでなく、フォーム・表示用データ・状態管理・画面操作など、固有の役割をできる限り整理し、それぞれの責務の所在を明確にすることが重要だと考えています。

そのため、大枠の境界や代表的な責務配置をあらかじめ構造化し、機能ごとに配置をゼロから考える負担を減らすことを目指しています。同時に、実際の Domain や機能の複雑さに応じて抽象化の粒度を選択し、小さな機能に不要な Layer や抽象を機械的に要求しない柔軟性も重視しています。

**規模ごとに別の Architecture へ切り替えるのではなく、同じ分類体系の中で必要な粒度を選べること**が、この設計の重要な考え方です。

その具体例として、[最小構成から責務分離への発展](docs/architecture-scaling.md) では、単純な QueryUseCase から始め、必要に応じて Repository / Infrastructure / Presenter / ViewModel / PageModel などへ責務を分離する構成を紹介しています。

### 人間と AI が追いやすい構造

責務の分類や配置のルールが明確であることは、人にとっての理解や発見のしやすさだけでなく、AI Agent がコードの構造を把握し、変更すべき場所を判断する際の助けにもなります。これは後述する Human Readable / AI Friendly にもつながる考え方です。

完璧な分類はありません。それでも、責務をどう分け、どこへ配置し、どのように UI までつなぐかについて一貫したルールを持ち、実装を通じて検証・改善を重ねることで、設計上の迷いを減らし、機能が成長しても構造の整合性と発見しやすさを保つことを目指しています。

## Repository structure（リポジトリ構成）

以下は、この Architecture で想定する代表的なディレクトリ構成です。現在の実装に存在しない配置先も含みますが、固定の Scaffold ではありません。各機能の責務と規模に応じて、必要なものだけを導入します。

Kernel と Capability は上下の Layer 関係ではなく、それぞれ必要に応じて同じ種類の責務を持てます。

```text
app/
├─ contexts/                    # 旅行計画・トラッキング・通知・認証など、意味の異なる領域を分ける境界
│  └─ <Context>/
│     ├─ kernel/                   # 基本となる Domain 概念（旅行プラン・場所・費用見積など）
│     │  └─ <Kernel>/
│     │     ├─ providers/             # Repository などの生成・依存注入
│     │     ├─ usecases/              # データ取得・作成・更新などの Application 操作
│     │     │  ├─ queries/               # データの取得・検索用 UseCase
│     │     │  ├─ commands/              # データの作成・更新・削除用 UseCase
│     │     │  ├─ inputs/                # UseCase に渡す入力オブジェクト
│     │     │  ├─ outputs/               # UseCase が返す結果オブジェクト
│     │     │  └─ errors/                # UseCase の失敗を表す Error
│     │     ├─ domain/                # 業務上の概念・ルール・不変条件
│     │     │  ├─ entities/              # 識別子を持つ業務オブジェクト
│     │     │  ├─ value-objects/         # 金額・期間など値に意味を持つオブジェクト
│     │     │  ├─ ids/                   # 業務オブジェクトの識別子
│     │     │  ├─ enums/                 # 状態・種類などの名前付き定数
│     │     │  ├─ repositories/          # 業務データの取得・保存に関する契約
│     │     │  └─ errors/                # 業務ルール違反などの Error
│     │     ├─ infrastructure/        # API・DB など外部とのデータのやり取り
│     │     │  ├─ repositories/          # 実際の通信などによるデータの取得・保存
│     │     │  ├─ schemas/               # Request / Response の構造と値の検証
│     │     │  ├─ mappers/               # HTTP DTO と Domain / UseCase I/O の相互変換
│     │     │  └─ errors/                # 通信・レスポンス検証などの Error
│     │     └─ presentation/          # Domain / UseCase の結果を UI 向けに適応
│     │        ├─ presenters/            # Domain / UseCase の結果を UI 用データへ適応
│     │        ├─ view-models/           # フォーム・表示用オブジェクトなど
│     │        ├─ converters/            # Domain / UseCase I/O と ViewModel の値変換
│     │        ├─ states/                # Context 固有の Presentation State
│     │        ├─ options/               # 選択肢の生成・並び順・選択可否など
│     │        └─ validations/           # フォーム入力などの UI 向け検証
│     │
│     ├─ capabilities/             # 複数 Kernel を組み合わせた機能（予算管理など）
│     │  └─ <Capability>/             # Kernel と同じ責務構成（各配下も同様）
│     │     ├─ providers/
│     │     ├─ usecases/
│     │     ├─ domain/
│     │     ├─ infrastructure/
│     │     └─ presentation/
│     │
│     └─ shared/                   # 同一 Context 内で共有する概念や処理
│        ├─ domain/                   # 複数 Kernel / Capability で共有する業務概念
│        ├─ errors/                   # 共通の業務・Repository Error
│        └─ infrastructure/           # Context 内で共有する外部接続関連の処理
│           └─ schemas/                  # 共有する通信 Schema
│
├─ framework/                   # CQ Execution や Error など Architecture 共通の仕組み
│  ├─ cq-execution/                # UseCase の実行結果を Reactive State に接続
│  │  ├─ usecases/                    # Query / Command UseCase の共通契約
│  │  ├─ query/                       # Nuxt AsyncData による Query の実行・状態管理
│  │  ├─ command/                     # Command の実行・状態管理・完了通知
│  │  └─ shared/                      # Query / Command Execution 共通の定義
│  └─ error/                       # AppError / UseCaseError / UiError など
│
├─ support/                     # Domain 非依存の技術的な処理・ユーティリティ
│  ├─ DateTime/
│  ├─ Error/
│  ├─ Http/
│  ├─ Logging/
│  ├─ Number/
│  ├─ Object/
│  ├─ String/
│  ├─ Tracing/
│  ├─ Uuid/
│  └─ ...
│
├─ stores/                      # アプリケーション全体で共有する Reactive State
├─ plugins/
│
└─ ui/
   ├─ assets/
   ├─ layouts/
   ├─ pages/
   │  └─ <Route>/
   │     └─ <PageModel>                  # Page 固有の処理・状態・UI 操作の調整
   ├─ parts/                       # Button・Modal・Input などの汎用 UI 部品
   ├─ components/                  # Page / Widget の一部分となる表示・入力 UI
   ├─ widgets/                     # 独立した機能として利用できる UI
   │  └─ <Widget>/
   │     ├─ <WidgetModel>                # Widget 固有の処理・状態の調整
   │     └─ components/                  # Widget 内で使用する専用 Component
   └─ support/                     # 表示・操作に関する UI 専用の非描画処理
      ├─ date/
      │  └─ formatters/                  # 日付の表示形式への変換
      ├─ currency/
      │  └─ formatters/                  # 金額・通貨の表示形式への変換
      ├─ feedback/                    # Toast などユーザーへの通知表示
      ├─ navigation/                  # Route 名・画面遷移に関する処理
      └─ ...

server/
shared/

# <PageModel> / <WidgetModel> はディレクトリではなく、Page / Widget の近くに配置する任意の Module
# 責務ごとのディレクトリ分類は一律に必須ではなく、必要に応じて設ける
# 特に queries/ / commands/ / inputs/ / outputs/ などの細かな分類は、必要な場合のみ導入する
```

Context は最上位の Domain Boundary です。Context 内では **Capability → Kernel の依存を許可し、Kernel → Capability の依存は禁止**します。Kernel 間の依存は、それぞれの Domain Concept の意味や所有権に基づいて判断します。

また、前述のとおり、**UseCase は Vue / Nuxt の Reactive API に依存せず**、Execution がその実行結果を UI 向けの Reactive State に適応します。

詳細な構造・責務・依存ルールは [Structure and Ownership](docs/architecture/01-structure-and-ownership.md) と [Contexts and Domain](docs/architecture/02-contexts-and-domain.md)、UseCase と Execution の境界については [CQ UseCases and Execution](docs/architecture/03-cq-usecases-and-execution.md) を参照してください。

## Human Readable / AI Friendly（人間にも AI にも読みやすい構造）

もしプロジェクト構築の初期段階から、ある程度決まった方法で責務・境界・依存関係を明示的に構造化できれば、それは Human Readable であるだけでなく、AI Friendly な Architecture にもつながります。

AI が必要なコードを特定しやすくなり、不要な探索や Context 消費を抑えやすくなることが期待できます。

また、AI Agent が概念や責務の関係を把握しやすくするため、[Concept Map](docs/agent/architecture-concept-map.md) などのドキュメント構造も試しています。こうした取り組みの効果はまだ明らかではありませんが、実際の開発を通じて有用性を探っています。

## Naming and coding style（命名とコードの書き味）

このリポジトリの命名、Object 構造、File 配置、Import style には、一般的な Frontend の慣習とは少し異なる部分があります。そのため、最初はコードの書き味に違和感を覚えるかもしれません。

ここでは既存の Convention をそのまま出発点とするのではなく、**何が人にとって読みやすいか、Concept の意味や責務の所在を追いやすいか、関連するコードを発見しやすいか**を改めて考え、それぞれのルールを決めています。

特にこの Architecture は、小規模な画面だけで完結する構成ではなく、機能・Domain・開発者が増えた場合にも、コードの意味と配置を追い続けられる構造を想定しています。

そのため、短いコードでの簡潔さや一般的な Frontend の慣習への適合だけでなく、規模が大きくなったときの **意味の一貫性、責務分離、明示的な依存関係、IDE での発見しやすさ**を重視しています。

例えば、Domain Object や Form の生成・変換など、Concept に自然に属する操作は、その Concept 自身に持たせることを優先します。

**独立した関数による表現**

```ts
const plan = createTravelPlan(input)
const form = createTravelPlanEditForm(plan)
const userId = createUserId(rawId)
```

**Concept に属する操作としての表現**

```ts
const plan = TravelPlan.new(input)
const form = TravelPlanEditForm.fromPlan(plan)
const userId = UserId.parse(rawId)
```

独立した関数も単体では問題ありませんが、Concept や操作が増えるにつれて、関数名が冗長になったり、主語となる Concept や操作の意味が分かりにくくなったり、動詞の選択に迷いが生じたりします。

後者では、Concept を起点に new / fromPlan / parse などの操作を整理でき、命名の一貫性や IDE での発見しやすさにもつながります。また、ファイル名も基本的に Concept の名前に揃えられるため、命名や配置に迷いにくくなります。

なお、これらは class の static method ではなく、Object Literal を Concept の名前空間として利用したものです。（生成ロジックが複雑になる場合は、Converter などに処理を切り出すこともできます）

同じ考え方から、Domain-first の命名、明示的な Import、責務ごとの File 分離も重視しています。

**Nuxt の Auto Import も意図的に使用していません。** Composable や Component、Vue / Nuxt API などの依存を明示的に Import することで、File 単位で依存元や責務の境界を把握できるようにしています。Import 文は IDE で折りたたむこともできるため、記述量の削減よりも、依存関係の可視性や追跡・発見のしやすさを優先しています。

また、小規模な内部 Domain / Application API では、細粒度の tree-shaking よりも意味の一貫性や可読性を優先します。一方で、大きな任意依存や実際に Bundle Size へ影響する箇所では、モジュール境界やコード分割、実測に基づく最適化を重視します。

## End-to-End Error Semantics & Traceability（境界を越えたエラーの意味と追跡可能性）

この Architecture では、Infrastructure から UI まで一貫した Error Architecture を設け、**Error の意味と責務を保ちながら、必要な Boundary で変換する**ことを重視しています。

例えば、UseCase では Repository の Error を Application の意味へ変換します。

```ts
try {
  return await this.repository.find(id)
}
catch (error) { // Repository Error。HTTP / Schema Error などから変換済み
  throw TravelPlanFindUseCaseError.from(error)
}
```

実際の実装では、`@UseCaseErrorTranslation` などの Decorator を利用し、Error 変換の仕組みを横断的に適用しています。（詳細は [Errors and Traceability](docs/architecture/06-errors-and-traceability.md) を参照）

UI では、Query / Command ともに Execution watcher が `UiError` への変換を担うため、同じ語彙で Error を扱えます。

```ts
planQuery.watch({
  onFailure(error) { // watcher 内で UiError に変換済み
    if (import.meta.client) {
      errorDialog.open(error.userMessage) // ユーザーに表示してよいメッセージ
    }
  },
})

visitAddCommand.watch({
  onFailure(error) { // watcher 内で UiError に変換済み
    toast.error(error) // UiError を受け取り、内部で userMessage を利用
  },
})
```

`UiError.userMessage` はユーザーに表示してよいメッセージです。メッセージの内容は Application Error の定義で決定され、Page が HTTP Response や内部 Error から直接組み立てる必要はありません。

また、**SSR で発生した Error についても、サーバー側では original cause / stack trace を可能な限り保持**します。Hydration を越える際には安全な Error 情報を引き継ぎ、`traceId` などを通じてサーバー側の原因まで追跡できる構造を目指しています。

以下は SSR で Query が失敗した際のサーバー側 console 出力例です。（現行実装に基づく例示。Stack Trace は一部省略）

```text
Query execution failed
boundary: QueryExecution
useCase: TravelPlanFindUseCase
key: travel-plan:detail:123
runtime: server

[H3Error]
QueryUseCase execution failed.
    at createExecutionError (createQueryExecution.ts:...)
    at ...

[TravelPlanFindUseCaseError]
The requested travel plan does not exist.
    at TravelPlanFindUseCaseError.from (...)
    at ...

[TravelPlanRepositoryError]
The requested travel plan was not found.
    at TravelPlanRepositoryError.from (...)
    at ...

[HttpApiError]
HTTP API request failed.
    at HttpApiClient.request (...)
    at ...

[FetchError]
[GET] "/api/travel-plans/123": 404 Not Found
    at $fetchRaw (...)
    at ...
```

詳細は [Logging and Observability](docs/architecture/07-logging-and-observability.md) を参照してください。

## End-to-End Value Semantics（境界を越えた値の意味の一貫性）

この Architecture では、`undefined` / `null` / `''` / `[]` / `{}` / Property Absence などを安易に同一視せず、UI から Application、HTTP Transport、Server まで、値の意味と変換責務に一貫したルールを設けています。

例えば、アプリケーション内部では原則として `null` を使用せず、「値なし」は `undefined` で表現します。また、部分更新では Property が存在しないことと、`undefined` が明示されていることを区別し、必要な変換は Infrastructure などの適切な Boundary で行います。

```ts
const unchanged = {}
const cleared = { description: undefined }
const empty = { description: '' }

Object.hasOwn(unchanged, 'description') // false: 更新対象外
Object.hasOwn(cleared, 'description')   // true: 値なしを明示
Object.hasOwn(empty, 'description')     // true: 空文字を明示

JSON.stringify(cleared) // '{}' — undefined が消え、unchanged と区別できなくなる
```

このように、アプリケーション内部では区別できる値も、JSON への変換で意味が失われる場合があります。

特に、POST による新規作成、PUT による全体更新、PATCH による部分更新などでは、Property の省略や「値なし」の意味が異なるため、**それぞれの API Contract に従い**、Transport Boundary で明示的に変換します。

**値の意味を明確にすることで、Boundary を越える際の意図しない情報の欠落や、更新処理の不整合を防ぐことを目指しています。**

上記の部分更新は値の意味を説明するための設計例です。現行の TravelPlan の PATCH はタイトル変更に限られ、説明の解除を含む全体編集は PUT で行います。

具体的な設計方針や検討状況については [API Value Semantics](docs/architecture/planned/api-value-semantics.md)、現行の HTTP 契約については [Transport and API Boundary](docs/architecture/05-transport-and-api-boundary.md#travelplan-の-operation-ごとの-http-契約) を参照してください。

## AI Agent Infrastructure（AI Agent 開発基盤）

本リポジトリでは、Application Architecture に加え、AI Agent を活用した開発プロセスそのものも研究・検証の対象としています。

サブエージェントによる協業や、GitHub Actions Workflow を介した Bot による投稿・開発操作などを行っており、それらを支える開発基盤も公開しています。

こうした仕組みについては、安全性や情報の保護、権限管理、意図しない操作の防止にもできる限り留意し、継続的な検証と改善を行っていますが、これらは本リポジトリの開発環境と運用方針に合わせて構成されているため、利用する AI Agent や実行環境によって、動作や安全性が異なる可能性があります。

Clone や、特に Fork したリポジトリで AI Agent を初めて利用する際は、まずは外部サービスへの書き込み権限や認証情報を与えない独立した環境で、動作確認をすることをおすすめします。

利用条件および免責事項については [LICENSE.md](LICENSE.md) を参照してください。

## Documentation（ドキュメント）

Architecture の理解を助けるため、図・フローチャート・比較表などを文章やコード例と併用しています。図表の作成方針は [Documentation Rules](docs/agent/documentation-rules.md) を参照してください。

- [Architecture Motivation](docs/architecture-motivation.md) — なぜこの Architecture が必要なのか
- [Architecture Specification](docs/architecture/README.md) — 構造 / Context / CQ Execution / Presentation / Transport / Error / Logging などの 現在の仕様
- [AGENTS.md](AGENTS.md) / [Agent 運用ドキュメント](docs/agent/README.md) — 実装規則、Codex の役割分担・GitHub Bot 運用
- [DESIGN.md — UX 方針](DESIGN.md) — Designer の Interaction・画面遷移・Visual Consistency・UX Audit の判断基準
- [Codex Multi-Agent 運用](docs/agent/codex-orchestration.md) — Coordinator と Developer / Reviewer / Designer の協働・レビュー方針
- [Codex の定量計測](docs/agent/codex-metrics.md) — トークン・PR・Review・CI の追加推論を伴わない集計方法
- [CONTRIBUTING.md](CONTRIBUTING.md) — 開発参加・お問い合わせ

## License and reuse（ライセンスと再利用）

本リポジトリは Architecture Reference Implementation であり、Open Source License は適用していません。

学習・研究・評価・実験を目的とした利用を許可しており、Architecture の設計思想や原則を参考にした独自実装も、商用・非商用を問わず歓迎しています。

具体的な利用条件は [LICENSE.md](LICENSE.md)、開発参加やお問い合わせについては [CONTRIBUTING.md](CONTRIBUTING.md) を参照してください。

## A note on TanStack Query（CQ Execution と TanStack Query との違い）

ここで比較している CQ Execution とは、この Architecture において CQ UseCase を UI へ接続するための中核的な仕組みのことを指します。

CQ Execution と [TanStack Query](https://tanstack.com/query/latest/docs/framework/vue/overview) は、実行特性や設計上の責務には違いがあるものの、読み取りと状態変更を分け、それぞれの実行状態を宣言的に UI から扱うという点では、共通する考え方があります。

両者の主な違いは以下です。

| 観点 | TanStack Query | CQ Execution |
|---|---|---|
| Execution Target | `queryFn` / `mutationFn` | `QueryUseCase` / `CommandUseCase` |
| Query State Management | 独自のキャッシュ・状態管理機構 | Nuxt AsyncData に委譲 |
| Command State Management | `useMutation` は最後に開始した Mutation の状態を観測 | 個々の実行完了と全体の実行状態を区別して管理 |
| Query Synchronization | キャッシュ無効化・自動再取得 | 明示的な `refresh()` / `execute()` |
| UI Error Handling | Error State を公開 | Error State に加え、UI 向けの `uiError` / `uiErrorMessage` を提供 |
| UI Reaction | Callback や Reactive State の監視 | 専用の Execution Watcher による命令的な UI Reaction |

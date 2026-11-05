# Nuxt 4 CQ-Separated UseCases to UI-Oriented State Architecture

**命令的な UseCase をシームレスに UI へ接続し、宣言的に扱うための Nuxt 4 / Vue 3 / TypeScript Architecture Starter です。**

UseCase は Query と Command に分かれますが、どちらも Reactive State へ適応され、UI からは一貫した語彙で扱えます。また、小さく始めながら、機能・Domain・コード量が増えても責務と依存関係を追いやすい構造を想定しています。

また、このリポジトリは Starter であると同時に、多様なフロントエンドの責務をどのように分類するか、拡張に対しても整合性を損なわず、破綻を招かない一貫したルールをアプリケーション全体でいかに確立できるか、実際の実装と検証を通して探求する試みでもあります。

## Core idea（中心となる考え方）

Query と Command では、求められる キャッシュ / 再利用 / 実行特性 が異なります。それぞれに適した実行方式を維持しながら、`data` / `error` / `status` / `isPending` を持つ Reactive State として UI へ接続します。

```mermaid
flowchart TD
    QUERY["QueryUseCase<br/>imperative read operation"] --> QEXEC["createQueryExecution<br/>Nuxt AsyncData-backed"]
    COMMAND["CommandUseCase<br/>imperative mutation request"] --> CEXEC["createCommandExecution<br/>Custom CommandExecution"]
    QUERY -.->|"Promise-based I/O via Repository"| IOB["Infrastructure / Transport<br/>HTTP DTO + Zod boundary"]
    COMMAND -.->|"Promise-based I/O via Repository"| IOB
    QEXEC --> QSTATE["Reactive Query State"]
    CEXEC --> CSTATE["Reactive Command State"]
    QSTATE -->|"computed / template"| UI["Declarative UI"]
    CSTATE -->|"computed / template"| UI
    QSTATE -.->|"watcher"| REACTION["Imperative UI reaction<br/>toast / navigation / refresh"]
    CSTATE -.->|"watcher"| REACTION
```

図の実線は UseCase の Execution への適応と State から UI への接続、破線は UseCase 背後の通信と UI reaction を示します。 破線の Repository / Infrastructure I/O は **必要な場合に限る任意の接続**であり、すべての UseCase に Repository や HTTP Transport が必須という意味ではありません。UseCase は HTTP DTO を直接所有せず、通信が必要なら Repository / Infrastructure Boundary に委ねます。Query と Command の Execution は内部実装を統一せず、Watcher は表示用 State の複製ではなく命令的な UI 操作のために使います。詳細は [CQ UseCases and Execution](docs/architecture/03-cq-usecases-and-execution.md) を参照してください。

同時に、フロントエンドで散らかりがちな責務を、その意味と役割に沿って整理し、それぞれを適切な場所へ配置します。

全体として、**然るべき場所で然るべきことを行い、各責務を UI まで淀みなくつなぐ**ことを設計の目的としています。

例えば、Communication / Transport は原則として UseCase の背後で扱われ、**UI は通信や送受信スキーマの都合に振り回されません。**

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
const errorMessage = ref<string>()

const plan = computed(() => planFindQuery.data.value)

const isFetching = computed(() => planFindQuery.isPending.value)
const isSaving = computed(() => planUpdateCommand.isPending.value)
const isLoading = computed(() => isFetching.value || isSaving.value)


/* ===== Synchronization / Reactions ===== */

planFindQuery.watch({
  onDataUpdated(plan) {
    form.value = TravelPlanContentForm.fromPlan(plan)
    // DOM 操作を伴う場合は import.meta.client で guard し、hydration 後など必要に応じて DOM 更新を待つ
  },
  onFailure(error) {
    errorMessage.value = error.userMessage
  },
})

planUpdateCommand.watch({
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
  errorMessage.value = undefined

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

Query は Nuxt AsyncData-backed、Command は custom CommandExecution として別々に実装します。UseCase 自身は Vue / Nuxt の Reactive API を知りません。

上の比較例は独立した Feedback ref を持つ UI も表現しています。現在の TravelPlanner は Query / Command の `onFailure` から Error Toast を通知し、データ不在の Query failure を `isError` / `hasData` による Inline / Retry でも示します。旅行プラン一覧・場所一覧・詳細は右上の共通更新アイコンで再取得し、詳細の Content と Visit[] は同じ Plan Query から更新します。保存成功後の必須 Query 同期は pending guard で捨てません。採用済みの UI Policy は [Presentation and UI](docs/architecture/04-presentation-and-ui.md#travelplanner-の再取得-ui) を参照してください。

取得結果や loading は Execution State から `computed` で導出し、編集用 State は ViewModel として分離します。Query の `onDataUpdated` は 現在の data を Presentation へ同期し、Command の 成功 / 失敗 などに対する imperative UI 操作 は 反応 として接続します。

表示上の判定や編集用 State は ViewModel / Derived State へ寄せ、業務上の状態判定・変更はその意味に応じて UseCase / Domain 側で扱います。

## What this replaces（何を置き換えるのか）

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
      TravelPlanContentForm.toInput(form.value),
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
const errorMessage = ref<string>()

const plan = computed(() => planFindQuery.data.value)

const isLoading = computed(
  () => planFindQuery.isPending.value || planUpdateCommand.isPending.value,
)


/* ===== Synchronization / Reactions ===== */

planFindQuery.watch({
  onDataUpdated(plan) {
    form.value = TravelPlanContentForm.fromPlan(plan)
  },
  onFailure(error) {
    errorMessage.value = error.userMessage
  },
})

planUpdateCommand.watch({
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
  errorMessage.value = undefined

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
   → loading / data / error / status を同じ語彙 で扱う
```

このリポジトリでは DDD / Clean Architecture の考え方をベースに責務と依存関係を整理していますが、特定の Layer 構成をそのまま再現することを目的としているわけではありません。

UseCase の背後には必要な責務だけを持たせることができ、実際の Domain や機能の複雑さに応じて、各部分の抽象化の粒度を柔軟に選択できます。小さな機能へ不要な Layer や抽象 を機械的に要求する必要はありません。

ただし、**不要な Layer を増やさないことと、構造を持たないことは別です。**

Context / Framework / Support / UI といった大枠の 境界や代表的な責務配置を最初からある程度構造化しておけば、機能ごとに配置をゼロから考える負担を減らし、一貫性と発見しやすさを保ちやすくなります。その大枠が適切に分かれていれば、各機能で Repository / Presenter / ViewModel / PageModel 等を使うかどうかは、必要性や読みやすさに応じて柔軟に選べます。

このため、ミニマルな機能では `Page → Execution → UseCase` のような小さい構成を選べます。

**最小構成の例**

例えば、HTTP から取得した値を返すだけの単純な QueryUseCase なら、次のような小さい実装でも Architecture の中心となる仕組みを表現できます。

`useGreetingFindUseCase.ts`（Import は省略）:

```ts
const greetingResponseSchema = z.object({
    message: z.string(),
})

class GreetingFindUseCase implements QueryUseCase<string, string> {
    public async execute(id: string): Promise<string> {
        // 本来は catch して Application Meaning を持つ Error に変換する。
        const response = await $fetch<unknown>(`/api/greeting/${id}`)
        return greetingResponseSchema.parse(response).message
    }
}

export function useGreetingFindUseCase(): QueryUseCase<string, string> {
    return new GreetingFindUseCase()
}
```

この UseCase を既存の `createQueryExecution` に渡せば、取得結果と実行状態を Reactive State として UI から宣言的に扱えます。機能固有のファイル構成も、例えば次の程度に抑えられます。

```text
app/
├─ contexts/
│  └─ Demo/
│     └─ kernel/
│        └─ Greeting/
│           └─ usecases/
│              └─ useGreetingFindUseCase.ts
└─ ui/
   └─ pages/
      └─ greeting.vue
```

これは **UseCase → Execution → UI の最小の関係を説明する概念例**であり、現行 Transport 規約に沿った推奨実装ではありません。実際の HTTP I/O では Request / Response Schema と通信処理は Context Infrastructure が所有し、UseCase は lower-level Error を Application Meaning に変換します。

**責務を分離した構成の例**

一方、Domain やチーム、外部接続、UI の連携処理が増えた場合は、同じ 境界 / 責務の所在の考え方を保ったまま Repository / Infrastructure / Presenter / ViewModel / PageModel 等へ責務を分けていけます。

例えば同じ Greeting 取得処理を Repository へ分離すると、UseCase は Application Operation と Error の意味変換に集中できます。

`useGreetingFindUseCase.ts`（Import は省略）:

```ts
class GreetingFindUseCase implements QueryUseCase<GreetingId, string> {
    public constructor(
        private readonly repository: GreetingRepository,
    ) {}

    public async execute(id: GreetingId): Promise<string> {
        try {
            return await this.repository.find(id)
        } catch (error) {
            throw GreetingFindUseCaseError.from(error)
        }
    }
}

export function useGreetingFindUseCase(): QueryUseCase<GreetingId, string> {
    const repository = useGreetingRepository()
    return new GreetingFindUseCase(repository)
}
```

`useGreetingFindUseCase()` が Repository を取得して Constructor Injection で渡します。UseCase の `execute()` は DI の仕組みを知らず、注入された Repository の契約を利用します。`GreetingId` は Greeting Kernel が所有する ID であり、HTTP の文字列表現の検証・変換は Transport Boundary が担当します。

```text
app/
├─ contexts/
│  └─ Demo/
│     └─ kernel/
│        └─ Greeting/
│           ├─ domain/
│           │  ├─ ids/
│           │  │  └─ GreetingId.ts
│           │  └─ repositories/
│           │     └─ GreetingRepository.ts
│           ├─ usecases/
│           │  ├─ useGreetingFindUseCase.ts
│           │  └─ errors/
│           │     └─ GreetingFindUseCaseError.ts
│           ├─ providers/
│           │  └─ greetingRepository.ts
│           └─ infrastructure/
│              ├─ repositories/
│              │  └─ GreetingHttpApi.ts
│              └─ schemas/
│                 └─ GreetingResponseSchema.ts
└─ ui/
   └─ pages/
      └─ greeting.vue
```

Repository を導入しても、UI 側は同じ `createQueryExecution` と Execution State を利用します。Repository / Domain Object / Presenter 等の追加は必須の手順ではなく、実際に意味のある責務が生じたときに選択します。

**規模ごとに別の Architecture へ切り替えるのではなく、同じ分類体系の中で必要な粒度を選べること**を狙います。

Vertical Slice は、その構造や選択が実際のアプリケーションの処理の流れとして自然かを確認し、必要に応じて調整するための有力な方法として利用します。Vertical Slice 自体を常に最初の設計手順として強制することが目的ではありません。

どのような Architecture でも、適切な Model の抽出と、一貫した責務・配置のルールがなければ、機能の成長とともにプロジェクトは次第に混沌へ向かいます。

このリポジトリでは、フロントエンド固有の役割についてもできる限り責務を分け、それぞれの責務の所在を明確にする試みをしています。

完璧な分類はありませんが、責務をどう分け、どこへ配置し、いかに UI までつなぐかについて一定のルールを持つことで迷いを減らし、Architecture を考えるうえでの整理につながればと考えています。

## Human Readable / AI Friendly（人にも AI にも読みやすい構造）

もしプロジェクト構築の初期段階から、ある程度決まった方法で責務・境界・依存関係を明示的に構造化できれば、それは Human Readable であるだけでなく、AI Friendly な Architecture にもつながります。

AI が必要なコードを特定しやすくなり、不要な探索や Context 消費を抑えやすくなることが期待できます。

## Naming and coding style（命名とコードの書き味）

このリポジトリの 命名、Object 構造、File 配置、Import style には、一般的な Frontend の慣習とは少し異なる部分があります。そのため、最初はコードの書き味に違和感を覚える箇所があるかもしれません。

ここでは既存の Convention をそのまま出発点とするのではなく、**何が人にとって読みやすいか、Concept の意味や責務の所在 を追いやすいか、関連するコードを発見しやすいか**を改めて考え、それぞれのルールを決めています。

例えば、Domain-first の命名、Concept に属する操作 の配置、明示的な依存関係、責務ごとの ファイル構成 なども、その考え方に基づいています。

特にこの Architecture は、小規模な画面だけで完結する構成ではなく、機能・Domain・開発者が増えた場合にも、コードの意味と配置を追い続けられる構造を想定しています。

そのため、短いコードでの簡潔さや一般的な Frontend の慣習 への適合だけではなく、規模が大きくなったときの 意味の一貫性、責務分離、明示的な依存関係、IDE での発見しやすさ を重視しています。

同じ理由から、小規模な内部 Domain / Application API では、細粒度の tree-shaking を常に最優先にはしていません。例えば Concept に自然に属する操作 は、細かなバンドル最適化 のためだけに 独立した関数 へ分解せず、`TravelPlan.create()` や `UserId.parse()` のように 概念上の名前空間、可読性、IDE での発見しやすさ、意味的な凝集性を優先します。

一方で、大きな任意依存 や実際に バンドルサイズ へ影響する境界では、モジュール境界、ESM、動的 import、コード分割、副作用、実測した バンドルサイズ を重視します。

## Error Architecture（エラー設計）

一貫した Execution / watcher 機構と併せて Error Architecture を提供することで、Query / Command の エラー処理 も同じ語彙 で記述でき、Page ごとの実装をシンプルに保てます。

`UseCaseError` / `UiError` / `traceId` などによって Error の意味と責務を保ちながら変換し、original cause / stack trace を辿れる traceability を可能な限り維持します。

また、**Error の変換だけでなく、ユーザーへ表示する message をどの責務で生成・決定するかも追える構造**とし、lower-level Error や HTTP response から Page が直接 message を組み立てないようにします。

## Consistent Value Semantics（値の意味の一貫性）

この Architecture では、`undefined` / `null` / `''` / `[]` / `{}` / Property Absence などを安易に同一視せず、UI から Application、HTTP Transport、Server まで、値の意味が一貫して保たれることを重視しています。

Form / Domain を含むアプリケーション内部では、原則として `null` を許容せず、値なしは `undefined` で表現します。これにより、同じ意味を複数の値で表すことによる曖昧さや、値の意味が各所でばらつくことを防ぎます。

例えば、部分更新では Property が存在しない場合は「更新対象外」、`undefined` が明示されている場合は「値なしを適用する」と区別します。HTTP / JSON では、後者を必要に応じて `null` に変換してその意味を維持します。この変換は Infrastructure が責務を持ち、Transport 固有の表現をアプリケーション内部へ持ち込みません。

また、Form の `''` は入力表現、`[]` は明示的な空 Collection、`{}` はデータ構造の契約を満たす場合には有効な空 Object として扱われ、必要な変換は各 Field や Boundary の責務に応じて行います。

**値の意味と変換責務を明確にすることで、Boundary を越える際の意図しない情報の欠落や、更新処理の不整合を防ぎます。**

一方、Response では API の拡張や表現の差異に対して、互換性を損なわない範囲で柔軟に受け入れることも検討します。その際も、必要な検証と変換を Infrastructure が担い、アプリケーション内部では値の意味と表現の一貫性を維持します。

この方針の一部は TravelPlan の編集機能で実装・検証しており、詳細と未検証の事項は [API Value Semantics](docs/architecture/planned/api-value-semantics.md) に整理しています。

## First vertical slice（最初の縦断実装）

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

app/ui/pages/travel-plans/[id]/edit.vue
→ useTravelPlanFindUseCase / useTravelPlanUpdateUseCase
→ useTravelPlanRepository
→ module-private TravelPlan UseCase

Execution
app/ui/pages/travel-plans/[id]/edit.vue
→ createQueryExecution / createCommandExecution
→ TravelPlan UseCase
→ provider-scoped TravelPlanRepository
→ /api/travel-plans/:id
```

現在の旅行プラン領域は in-memory persistence を使う prototype です。TravelPlan / Place / CostEstimate の Kernel と、予算管理目的の Budgeting Capability を通して Domain Repository と Application Read Port の分離を実装しています。

## Documentation（ドキュメント）

図・フローチャート・Sequence / State Diagram・比較表を、Architecture の意味と判断を読み取りやすくするために積極的に活用します。README、正式仕様、横断的な設計文書、Agent規則、Planned、Reportで、改善できる箇所を見つけたときに段階的に図表化します。**図は正式なContractの代用ではなく、文章・コード例・Invariantと併用**し、矢印や状態の意味を明示します。MarkdownではMermaidを第一候補とし、詳細は [Documentation Rules](docs/agent/documentation-rules.md) に記録しています。

- [Architecture Motivation](docs/architecture-motivation.md) — なぜこの Architecture が必要なのか
- [Architecture Specification](docs/architecture/README.md) — 構造 / Context / CQ Execution / Presentation / Transport / Error / Logging などの 現在の仕様
- [AGENTS.md](AGENTS.md) / [Agent 運用ドキュメント](docs/agent/README.md) — 実装規則、Codex の役割分担・GitHub Bot 運用
- [DESIGN.md — UX 方針](DESIGN.md) — Designer の Interaction・画面遷移・Visual Consistency・UX Audit の判断基準
- [Codex Multi-Agent 運用](docs/agent/codex-orchestration.md) — Coordinator と Developer / Reviewer / Designer の協働・レビュー方針
- [Codex の定量計測](docs/agent/codex-metrics.md) — トークン・PR・Review・CI の追加推論を伴わない集計方法

## Repository structure（リポジトリ構成）

Client の Context は `app/contexts/TravelPlanner/`、Kernel は `kernel/TravelPlan/` / `kernel/Place/` / `kernel/CostEstimate/`、Capability は `capabilities/Budgeting/`。
Server は `server/contexts/TravelPlanner/{persistence,seeds,http}/` に整理し、`server/api/` から explicit import で接続する。
Client / Server の Zod Schema は各 boundary が独立して所有する。`app/support/` は技術的な意味での分類であり、
Server 利用可否は各 module の runtime contract で判断する。

## Demo routes（デモ画面）

旅行プランは固定 UUID v7 を持つ5件の Seed を利用し、新規作成時は Server が UUID v7 を発行します。
ID は小文字 canonical text のみ受理し、`demo`・大文字・余分な空白・他 version は拒否します。

- `/`: 新規作成・旅行プラン一覧へのリンクがある Home。日本時間で旅行中のプランを終了日順に、その次にこれからのプランを開始日順に、合わせて最大2件表示する。
- `/travel-plans`: SSR 対応の一覧。Home と同じカードで、旅行開始日昇順、同日は ID 順に全件を表示する。
- `/places`: 場所一覧。Seed の Place ID に対応する Illustration を表示する。
- `/travel-plans/new`: 未保存 Create Form。成功した invocation の発行済み ID で詳細へ SPA 遷移する。
- `/travel-plans/:id`: 読み取り専用の詳細。一覧・編集へ移動できる。
- `/travel-plans/:id/edit`: 独立した Query で初期化する基本情報・訪問予定の一括編集。保存成功後は Toast を表示して詳細へ SPA 遷移する。
- `/travel-plans/:id/budget`: 見積の作成・更新・削除、任意の予算上限の設定・解除。旅行全体 / 特定 Visit の見積と、合計・残額・超過を表示する。

旧 `/travel-plan/edit` は廃止済みで、アクセスすると 404 になります。
編集画面は `/travel-plans/:id/edit` を使用してください（旧 URL からの自動転送はありません）。

直島の ID は `01a162e1-5b04-708d-b034-8f69ae651789`。全 Seed ID の参照元は
[TravelPlanDemoIds](shared/demo/TravelPlanDemoIds.ts)、値は [TravelPlanSeeds](server/contexts/TravelPlanner/seeds/TravelPlanSeeds.ts) にある。
Server / Client が共有するのは immutable なデモ ID metadata のみで、Schema や reactive state は共有しない。

HTTP は `GET /api/travel-plans`（一覧）、`POST /api/travel-plans`（作成）、
`GET /api/travel-plans/:id`（取得）、`PUT /api/travel-plans/:id`（既存プランの基本情報・訪問予定の全体置換）、`PATCH /api/travel-plans/:id`（title-only Rename）。
Create body は `plan_title` / `destination` / `start_date` / `end_date` / `highlights` / `place_ids_to_visit` が必須、
`description` は省略・null・文字列を区別する。`id` / `status` は受け付けず、初期 status は Draft とする。
PUT は description を含む基本6項目と `visits: { id?: string, place_id: string }[]` が必須で、null は説明の消去、
各配列の [] はその項目の全削除を表す。Create / Edit はそれぞれ一 Command・一 HTTP Request で保存する。
未知 ID は404で upsert せず、ID / status は維持する。PATCH は余分な項目を拒否する。
Create / Edit は共通の `TravelPlanContentForm` を使用し、作成は `TravelPlanInput`、更新は既存 Visit ID を明示する `TravelPlanUpdateInput` に変換する。Form と Execution は Page ごとに独立する。
Domain Content / Application Input の description は optional。全 Content 更新では省略 / undefined のどちらも
説明の消去として扱い、Mapper が必ず PUT の null へ写す。Form の空欄も明示 undefined として同じ経路を通す。
Repository の create / update は分離し、部分変更を全値更新へ流用しない。
保存は process 内 Map に限り、新規作成・編集結果は再起動で失われる。Seed の ID / 初期値は再起動後も一定。

List / Detail / Edit は Query key / lifecycle を分離し、Query の共通 cache semantics は変更していない。
Route の不正 ID は Nuxt 404、有効な未知 UUID は画面内 NotFound + Retry。API は不正 ID が400、未知 ID が404。

### Place と訪問予定

`/places` は登録済みの場所（清水寺・伏見稲荷大社・地中美術館）を表示する read-only Page。
旅行プラン詳細・編集の内容に訪問予定を含め、候補から場所を選んで追加し、各行の × で訪問予定から削除できる。Place は複数 Plan で共有するが、
Visit は Server 発行の UUID v7 を identity とし、同一 Plan の同じ Place の二重登録禁止は維持する。旅全体の `destination` と
6基本項目の `TravelPlanContent` は維持し、成立済み `TravelPlan` が `visits` を所有する。

`GET /api/places`、`GET / POST /api/travel-plans/:id/visits`、`DELETE /api/travel-plans/:id/visits/:visitId` を使用し、
追加成功は201、同一組の重複は409、未知 Plan / Place は404、body schema 不正は422。
削除は指定 Visit ID の関係だけを消し、削除済みでも204。Place 本体と他 Plan の関係、関連する見積は保持する。同じ Place を再追加しても新 Visit ID となり、古い削除要求の再試行で消えない。
Detail は `TravelPlanVisits` の追加・削除を即時保存し、成功後にその Page の Plan Query を再取得する。
Create / Edit は通信しない `TravelPlanVisitInput` で未保存の Place ID を編集し、基本情報と一度に確定する。
Edit の PUT は既存 Visit ID を含む全選択を送る。ID なしは新規 Visit、既存 ID は同じ Plan / Place の有効 Visit のみ保持できる。保存せず離れると両方の入力を破棄し、Server は変わらない。
HTTP response の `visits: { id, place_id }[]` は外側の Plan ID とともに Domain Visit へ写す。
Server は全入力・Place の存在を検証し、Content と Visit を一つのレコード、一回の Map.set で確定する。
`TravelPlanVisitStore` は同じレコードを操作する facade であり、独立した Relation Map を持たない。
削除済み Visit ID の復活・他 Plan / Place への転用は拒否する。全体 PUT が他画面で新規追加された Visit を除く可能性は残り、一般的な version / precondition による競合検出は未導入。
Prototype の保存値は process restart で失われる。Visit の日時・順序・独立 Kernel 化・同 Place 複数回訪問は対象外。
限定的な Kernel 間の公開 ID 依存は [Place / Visit](docs/architecture/02-contexts-and-domain.md#place--visit) を参照する。
Nuxt / H3 の先行 decode による誤参照を防ぐ raw URL guard / SSR 補正も維持する。
検証内容は [PR #41 の実装記録](docs/implementation-notes.md#travelplanner--contentform--http-operationpr-41) を参照。
未保存 Form の破棄確認・Navigation Guard・DB / 認証 / paging は別 scope とする。

### 見積と予算管理

Detail の予算管理リンクから、JPY の見積費用と任意の上限を操作できる。上限未設定でも見積を保存でき、0円の上限と区別する。合計は見積から導出し、上限超過は表示して保存を許可する。実支出・通貨換算は扱わない。

`CostEstimateRepository` は見積の取得・変更、`BudgetSettingRepository` は上限の保存、`BudgetQuery.findOverview` は Plan / Visit / Place / 設定 / 見積の Application snapshot を取得する別契約。Domain Repository から Application Output を逆参照せず、共通の汎用 Repository Framework は追加しない。

Visit 関連は VisitId + 関連時点の PlaceId として残り、Visit 削除後も金額を合計する。同じ Place の再追加とは自動で結び直さない。過去の Place を取得できる場合は名称を表示し、取得不能を Place 削除済みとは断定しない。Budget Query の key / lifecycle は Detail / Edit と分離し、各 Command completion から refresh する。未保存の Form は再取得で暗黙に破棄しない。

API / 入力の省略・null / snapshot と保存保証は [Transport](docs/architecture/05-transport-and-api-boundary.md#budgeting--costestimate-の-http-契約pr-66)、Domain と Port の所有は [Contexts and Domain](docs/architecture/02-contexts-and-domain.md#budgeting--costestimatepr-66) を参照する。

## Setup（セットアップ）

`.node-version` に合わせて Node.js 24 の最新安定版を使用します。
対応範囲は Nuxt 4 の要件に合わせて `^22.22.3 || ^24.15.0 || >=26.0.0` です。

```bash
npm install
npm run dev
```

開発サーバーは通常 `http://localhost:3000` で起動します。

### 開発時の API 遅延観測

Query / Command の Pending や SSR / SPA navigation を観測するときだけ、Server-only の環境変数で API を遅延させます。

```bash
DEV_API_DELAY_MS=3000 npm run dev
```

未設定・空文字・`0` は無効です。ASCII 数字だけの整数 `1`〜`3000`（ms）を受け付け、負数・小数・空白・範囲外等の異常値は遅延を無効にします。
変更・無効化するときは環境変数を変更または外して開発サーバーを再起動します。
`CI` が空でない場合（`false` / `0` という文字列も含む）は無効です。Production build は Nitro の compile-time dev flag で無条件に除外するため、起動時に環境変数が残っていても待機しません。

対象は raw pathname が `/api` または `/api/` で始まる request だけです。Page HTML・`/api-other`・Nuxt internal・Assets・DevTools 自体は遅延しません。
各 request が独立して待機し、body / URL / response / Error / traceId の内容は変更しません。SSR 中の内部 API fetch への到達と UI の待機挙動は、実際の開発サーバーで観測した結果を PR Conversation に記録します。
これは開発用の観測機構であり、Query の `lazy`、Loading UI、navigation、CQ Execution Contract の変更を伴いません。

## Verification（検証）

```bash
npm run typecheck
npm test
npm run build
```

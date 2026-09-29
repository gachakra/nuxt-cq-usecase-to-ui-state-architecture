# Nuxt 4 CQ-Separated UseCases to UI-Oriented State Architecture

Nuxt 4 / Vue 3 / TypeScript で、**命令的な Query / Command UseCase を Reactive State へ適応し、UI から宣言的に扱う**ための Architecture Starter です。

**然るべき場所で然るべきことを行い、各責務を UI まで淀みなくつなぐ**ことを設計の目的としており、
フロントエンドで散らかりがちな通信、業務処理、状態管理、UI 向けデータ変換、概念や型の定義などを、意味と責務に沿って整理し、それぞれを適切な場所へ配置しています。

例えば、Communication / Transport は原則として UseCase の背後で扱われ、**UI は通信や送受信スキーマの都合に振り回されません。**

また、このリポジトリでは、UseCase の背後は DDD / Clean Architecture の考え方をベースに実装されていますが、固定的な Layer 構成は強制せず、必要な責務に応じて柔軟に組み立てられます。

旅行プラン領域を仮題材に、最初の Vertical Slice（1つの機能を UI から通信まで縦に通した最小実装）を実装しています。

```text
Imperative Command / Query UseCases
(取得・状態変更を行う命令的な UseCase)
        ↓
Reactive Execution State
(取得データ・通信や処理のエラー・実行状態)
        ↓
Declarative UI
(状態に応じて表示を決める UI)
```

## What this looks like in UI

Query と Command は実行特性、特に求められる cache / reuse semantics が異なります。

Query は取得結果の再利用や refresh を前提とする Nuxt AsyncData-backed、Command は呼び出し自体に意味があり過去結果を再利用しない custom execution state として別々に実装します。通常、Query は Reactive State として扱えても、Command は `try/catch` を中心とした命令的な実装になりがちです。

**実行方式の違いを吸収し、UI からは共通した Reactive State として扱えることが、このリポジトリの特長です。**

### 1. UseCase を UI 向け Reactive Execution State へ接続する

```ts
// UseCase は QueryUseCase / CommandUseCase いずれかのシンプルな contract を持つ

const travelPlanId = TravelPlanId.parse(useRoute().params.id as string)

// この repo では探索性のため Domain-first naming / local variable は語順を保ったまま簡略化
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
  buildSearchFilter, // 実行時に検索条件を組み立てる
  {
    initial: 'client', // Client で初回実行。任意のタイミングで実行する 'manual' も指定可能
  },
)

const planUpdateCommand = createCommandExecution(
  planUpdateUseCase,
)
```

UseCase 自身は Vue / Nuxt の Reactive API を知りません。

UI 側の Execution が、命令的な UseCase を `data` / `error` / `status` / `pending` を持つ Reactive State へ適応します。

### 2. Execution State から UI を宣言的に導出する

```ts
const plan = computed(() => planFindQuery.data.value)
const places = computed(() => placeListQuery.data.value)

const isLoading = computed(() =>
  planFindQuery.pending.value || placeListQuery.pending.value || planUpdateCommand.pending.value,
)
```

Page ごとに取得データや loading 用の `ref` を二重管理せず、Execution が既に持っている state から UI を導出します。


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

    void planFindQuery.refresh()
    void placeListQuery.refresh()
  },
  onFailure(error) {
    errorMessage.value = error.userMessage
  },
})
```

loading / data / error の source of truth は Execution State に残します。

一方、Command 成功後の Query 再取得、エラーメッセージ更新、navigation、focus、scroll、modal close など、**state transition に反応して行う imperative UI operation** だけを watcher へ接続します。

Command を Execution State へ適応しない場合、例えば Page ごとに次のような実装を持ちやすくなります。

```ts
// ありがちな例: Query と非対称なコード 状態管理が散らかる

const isSaving = ref(false) // loading 用の場当たり的な ref
const errorMessage = ref<string | null>(null) // error 用の場当たり的な ref

async function updatePlan(): Promise<void> {
  isSaving.value = true
  errorMessage.value = null

  try {
    await planUpdateUseCase.execute(
      PlanEditForm.toUpdateInput(form.value),
    )
  } catch (error) {
    errorMessage.value = UiError.from(error).userMessage
  } finally {
    isSaving.value = false
  }
}
```

このような `try/catch` と loading / error 用の場当たり的な `ref` を Page ごとに繰り返すことで生じる Query との非対称性を、Command も Reactive Execution State として扱うことで解消します。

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

Command の実行開始は UI event から明示的に行い、その後の loading / success / failure は `CommandExecution` の Reactive State と watcher に任せます。

## Why this architecture exists

この Architecture は、次の3つの実務上の問題を解決することを目的としています。

```text
1. Meaningful Structure / Ownership (意味と責務に沿った整理)
   → 通信、送受信データの型、業務処理、UI 用データや UI の処理を
     「何のためのコードか」が分かる場所へ整理する

2. Query / Command Execution Semantics (取得 / 状態変更ごとの実行特性)
   → データ取得と状態変更では cache / reuse / execution lifecycle が異なるため、
     それぞれに適した実行方式を使う

3. Consistent UI Programming Model (UI から見た一貫した扱い方)
   → 実行方式は違っても、取得データ・通信や処理のエラー・実行中状態などを
     Reactive Execution State として UI から一貫して扱う
```

冒頭で述べたとおり、**然るべき場所で然るべきことを行い、各責務を UI まで淀みなくつなぐ**ことを目指しています。

また、一貫した Execution / watcher 機構と併せて Error Architecture を提供することで、Query / Command の error handling も同じ vocabulary で記述でき、Page ごとの実装をシンプルに保てます。
`UseCaseError` / `UiError` / `traceId` などによって Error の意味と責務を保ちながら変換し、original cause / stack trace を辿れる traceability を可能な限り維持します。

このように、プロジェクト構築の初期段階から、ある程度決まった方法で責務・境界・依存関係を明示的に構造化することは、Human Readable であるだけでなく、AI Friendly な Architecture にもつながります。
AI が必要なコードを特定しやすくなり、不要な探索や Context 消費を抑えやすくなることが期待できます。

詳しくは次を参照してください。

- [Architecture Motivation](docs/architecture-motivation.md) — なぜこの Architecture が必要なのか、用語と3つの主要な動機
- [Architecture Specification](docs/architecture-specification.md) — Context / Domain / CQ Execution / Presentation などの設計概要
- [AGENTS.md](AGENTS.md) / [docs/agent/](docs/agent/) — 実装時の最新 operational rules

## First vertical slice (最初の縦断実装)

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

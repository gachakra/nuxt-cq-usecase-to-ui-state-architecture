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

    void planFindQuery.refresh()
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

Query は Reactive State で扱えても、Command だけ Page ごとの `try/catch` と state management に戻る構成は珍しくありません。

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

このような `try/catch` と loading / error 用の場当たり的な `ref` を Page ごとに繰り返すことで生じる Query との非対称性を、**Command も Reactive Execution State として扱う**ことで解消します。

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

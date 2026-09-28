# Nuxt 4 CQ UI State Architecture

旅行プラン領域を仮題材にした、Nuxt 4 の CQ-separated UI State Architecture Starter です。ドメイン名や詳細は後から差し替えられるよう、最初の Vertical Slice だけを実装しています。

中心となる考え方は次のとおりです。

```text
Imperative CQ UseCases
        ↓
Reactive Execution State
        ↓
Declarative UI
```

- Query は `createQueryExecution` で Nuxt AsyncData に接続する
- Query の `server` / `lazy` は Execution concern とし、UseCase へ渡さない
- Command は独自の `createCommandExecution` で実行状態を持つ
- UI は `data` / `error` / `status` / `pending` から描画状態を導出する
- Infrastructure は `$fetch` 相当の Promise-based client のみを受け取り、`useFetch` を使わない
- HTTP request / response の両境界を Zod で検証する
- Command Error は same runtime で original Error を保持する。Query Error は Nuxt/H3-normalized Error を保持し、same runtime では `cause`、SSR hydration を越える場合は validated `error.data` の browser-safe payload で追跡する
- Nuxt / Vue / Component を含むすべての依存を明示 import する
- Architecture-defined file は PascalCase、UseCase は Domain-first で命名する

## Why Query / Command are separated

この Architecture で Query / Command を分ける主要な実務上の理由は、**read と mutation で Execution lifecycle、特に cache / reuse semantics が異なるため**です。

```text
Query
→ read-oriented lifecycle
→ keyed data reuse / SSR payload hydration / dedupe / refresh
→ Nuxt AsyncData

Command
→ operation-oriented lifecycle
→ invocation ごとに UseCase を実行
→ Query 向け cache semantics を持ち込まない
→ custom CommandExecution
```

Command は「同じ結果が既にあるから実行を省略する」対象ではありません。過去の result の reuse によって mutation 自体が省略されないよう、CommandExecution に AsyncData を流用しません。

もう一つの重要な動機は、**Query / Command で UI の programming model を急に変えないこと**です。

Query では AsyncData により `data` / `error` / `status` / `pending` を宣言的に扱えるのに、Command になった途端に各 Page が `try/catch`、loading flag、error ref を個別に管理する形にはしません。

```text
Avoid:

QueryUseCase
→ AsyncData
→ Reactive State
→ Declarative UI

CommandUseCase
→ Promise
→ try/catch
→ ad-hoc refs
→ imperative state management
```

代わりに Query / Command は異なる lifecycle を保ったまま、どちらも Execution を介して Reactive State へ適応します。

```text
QueryUseCase
→ QueryExecution
→ Reactive Execution State

CommandUseCase
→ CommandExecution
→ Reactive Execution State

→ Declarative UI
```

つまり、**execution semantics は分けるが、UI が Application Operation を扱う vocabulary は可能な範囲で揃える**ことがこの Architecture の狙いです。

この separation は、将来 read model / write model をより明確に分けたくなった場合にも、Query / Command それぞれの UseCase 以降の Application / Domain / Repository / Infrastructure を独立して発展させやすくします。ただし、現時点で完全な CQRS-style model separation を要求するものではありません。

Command によって既存 Query が stale になった場合は、Command 自体を cache するのではなく、Command completion を synchronization point として Query を更新します。default は authoritative source からの再取得です。

```ts
watchCommandExecution(updateCommand, {
  onSuccess() {
    void detailQuery.refresh()
    void listQuery.refresh()
  },
})
```

Command result を `query.data` へ直接代入することは default にしません。将来、optimistic update や cache の直接更新が必要になった場合のみ、Query lifecycle を所有する explicit synchronization API を設計します。

設計概要は [docs/architecture.md](docs/architecture.md)、最新の実装規約は
[AGENTS.md](AGENTS.md) と [docs/agent/](docs/agent/) を参照してください。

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

## First vertical slice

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

## Source conventions

- Nuxt の composable / utility auto-import と component directory scan は無効化する
- Nuxt API は `#imports`、組み込み component は `#components` から明示 import する
- 一つの named architecture abstraction を表すファイルは、その symbol と同じ PascalCase 名にする
- UseCase は `{Subject}{Operation}UseCase` の順で命名し、CQ の意味は `QueryUseCase` / `CommandUseCase` contract で表す
- named constant set は原則として同名の `as const` object と literal union type を使い、Domain factory は `TravelPlan.new()` のように概念へ所属させる
- CQ Execution と architecture-level Error vocabulary は `app/framework/` が所有する
- PageModel が必要な場合は対応する Nuxt page と同じ route directory に置く

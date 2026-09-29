# Nuxt 4 CQ UI State Architecture

旅行プラン領域を仮題材にした、Nuxt 4 の CQ-separated UI State Architecture Starter です。ドメイン名や詳細は後から差し替えられるよう、最初の Vertical Slice だけを実装しています。

中心となる考え方は次のとおりです。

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

- Query は `createQueryExecution` で Nuxt AsyncData に接続する
- Query の `server` / `lazy` は Execution concern とし、UseCase へ渡さない
- Command は独自の `createCommandExecution` で実行状態を持つ
- UI は `data` / `error` / `status` / `pending` から描画状態を導出する
- Infrastructure は `$fetch` 相当の Promise-based client のみを受け取り、`useFetch` を使わない
- HTTP request / response の両境界を Zod で検証する
- Command Error は same runtime で original Error を保持する。Query Error は Nuxt/H3-normalized Error を保持し、same runtime では `cause`、SSR hydration を越える場合は validated `error.data` の browser-safe payload で追跡する
- Nuxt / Vue / Component を含むすべての依存を明示 import する
- Architecture-defined file は PascalCase、UseCase は Domain-first で命名する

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

一言でまとめると、**然るべき場所で然るべきことを行い、それらを UI と淀みなく接続する**ことを目指しています。

背景、用語、Context / Domain / Presentation / Presenter / ViewModel / PageModel / Widget、Query / Command Execution の詳細は
[Architecture Motivation](docs/architecture-motivation.md) を参照してください。

設計仕様の概要は [docs/architecture-specification.md](docs/architecture-specification.md)、最新の実装規約は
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

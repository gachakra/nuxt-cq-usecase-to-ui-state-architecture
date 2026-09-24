# Repository Agent Instructions

このファイルは、この Repository で作業する Coding Agent が常に守る実行規約を定義する。

詳細規約:

- Architecture / boundary / CQ / Error: `docs/agent/architecture-rules.md`
- Framework ownership / placement: `docs/agent/framework-rules.md`
- TypeScript / Vue / Nuxt の記述、命名、Formatting、Module Design: `docs/agent/coding-rules.md`

関連領域を変更する場合は、実装前に該当文書を確認すること。

## Documentation priority

現在の `docs/architecture.md` は初期 Vertical Slice 時点の設計書であり、今後人間向けに再構成予定である。

それまでの間、`AGENTS.md` と `docs/agent/` は最新の operational rule として扱う。

既存 `docs/architecture.md` と `docs/agent/` が明示的に衝突する場合、`docs/agent/` に記載された対象については `docs/agent/` を優先する。

既存コードには旧命名・旧ファイル配置・旧 formatting が残っている可能性がある。既存コードを新規コードの前例として扱わず、本資料を優先する。ただし、依頼されていない一括リファクタリングは行わない。

## Core architecture

```text
Imperative CQ UseCases
→ Reactive Execution State
→ Declarative UI
```

- UseCase は imperative な Application Operation。
- Execution は UseCase を Vue / Nuxt の Reactive State へ適応する UI-side mechanism。
- UI は Execution State を declarative に利用する。
- Execution State を別 `ref` へ複製して二重管理しない。

## Top-level ownership

主要な top-level role は次の通り。

```text
app/
├─ contexts/
├─ framework/
├─ support/
├─ stores/
└─ ui/
```

- `contexts/`: concrete Domain / Application / Infrastructure / Presentation meaning。
- `framework/`: この Repository が定義する reusable architectural contract / mechanism。
- `support/`: Architecture Rule を定義しない domain-agnostic technical utility。
- `ui/`: concrete UI composition / rendering。
- `stores/`: 特定 Context に自然に所有されない application-wide shared reactive state。Store は semantic role であり、Pinia / `useState` 等の実装方式を意味しない。

「複数 Context から使う」だけを理由に `framework/` へ移動しない。

## Presentation state ownership

Context 内で完結する UI state は、原則としてその Context の Presentation が所有する。

```text
contexts/.../presentation/
├─ presenters/
└─ view-models/
```

必要に応じて `presentation/presenters/` 配下の `useXxx` API から UI-purpose ViewModel / reactive state を公開する。

Consumer は、その state が local な `ref` / `reactive` なのか、Nuxt `useState`、Pinia、provide/inject 等による shared state なのかを知る必要がない設計を優先する。

`app/stores/` は、特定 Context ではなく Application Shell / cross-context UI が所有する shared reactive state に限定する。

例:

```text
navigation
sidebar / drawer
command palette
global overlay / modal host
app-wide UI preference
```

Context 内で自然に所有できる state を、単に shared にしたいという理由だけで `app/stores/` へ移動しない。

Execution が既に所有する `data` / `error` / `status` / `pending` 等は Presentation state として複製しない。

## Framework

現時点で framework が所有する中心概念:

```text
app/framework/
├─ cq-execution/
└─ error/
```

`cq-execution` は CQ UseCase contract と Reactive Execution mechanism を所有する。

`error` は AppError / UseCaseError / UiError 等の architecture-wide Error vocabulary を所有する。

Architecture-specific な concept を `support/` に generic utility として置かない。

## Context / Kernel / Capability

- 最上位の Domain Boundary は Context。
- Kernel は Context 内の irreducible Core Domain。
- Capability は複数 Kernel を組み合わせる能力が必要な場合のみ導入する。
- `Capability → Kernel` は許可する。
- `Kernel → Capability` は禁止する。
- Kernel / Capability は Clean Architecture の Layer ではない。
- generic な top-level `domain/application/infrastructure/presentation` 構成へ勝手に変更しない。

## CQ UseCases

- Query と Command を UseCase level で分離する。
- `QueryUseCase` / `CommandUseCase` contract は `app/framework/cq-execution/` が所有する。
- Query は `createQueryExecution` で Nuxt AsyncData-backed state へ接続する。
- Command は custom `createCommandExecution` を使用する。
- CommandExecution に AsyncData を流用しない。
- UseCase 内で Vue / Nuxt Reactive API を使用しない。

## Infrastructure

- Infrastructure では `useFetch` / `useAsyncData` を使用しない。
- HTTP I/O は `$api` / `$fetch` 等による Promise-based I/O とする。
- Request / Response transport boundary では Zod Schema を使用する。
- Domain Entity / UI ViewModel を HTTP DTO として直接流用しない。
- Context-specific Request / Response Schema は Context の `infrastructure/schemas/` に置く。
- generic Zod helper は `support/` に置ける。
- Architecture-wide transport protocol は、複数 Context で共通 contract が実証された場合のみ `framework/transport/` への抽出を検討する。先に作らない。

## Naming

UseCase は Domain-first naming:

```text
Subject + Operation + UseCase
```

generic retrieval operation では `Get` より `Find` を優先する。

`Search` / `List` / `Exists` / `Resolve` 等の方が意味的に正しい場合は、それらを使用する。

Concrete UseCase 名へ機械的に `Query` / `Command` を追加しない。

## Imports

- Nuxt Auto Import に依存しない。
- Vue / Nuxt / Component / Composable / Store / Project Module は明示 Import する。
- type-only dependency は `import type` を使用する。
- 巨大な Barrel File で Dependency Origin を隠さない。

## Composable placement

`app/composables/` は使用しない。

Vue composable 自体を禁止するわけではない。`useXxx()` のような Composition API-based function は、Composable であることではなく Architecture 上の responsibility / ownership に基づいて配置する。

例:

```text
contexts/.../presentation/presenters/useTravelPlanEditor.ts
app/stores/useAppShellStore.ts
app/framework/cq-execution/...
app/support/...
```

理由:

- `composable` は architectural responsibility ではなく implementation form を表す語で、意味が広すぎる。
- reusable function への切り出しは通常の module design として自明であり、専用の top-level category を必要としない。
- generic `composables/` は Domain / Presentation / Framework / Store / Support の ownership を曖昧にし、dependency boundary を bypass する dumping ground になりやすい。
- Nuxt の `composables/` convention は auto-import と結びつきやすく、この Repository の explicit import policy と合わない。
- state lifetime / sharing mechanism は purpose-oriented API の内部へ隠し、directory category で固定しない。

## Files

- Architecture-defined file で Named Abstraction が中心なら PascalCase を使用し、Primary Export と Filename を一致させる。
- Nuxt / Vue filesystem convention が意味を持つ filename は Framework Convention を優先する。
- `QueryUseCase` と `QueryExecution`、`CommandUseCase` と `CommandExecution` は別 responsibility / 別 file とする。
- Rule は `1 export = 1 file` ではなく `1 coherent architectural responsibility per file`。

## Errors

- Application-defined Error の最上位 abstraction は `AppError`。
- `AppError` / `UseCaseError` / `UiError` の architecture-level contract は `app/framework/error/` が所有する。
- Concrete Domain / Infrastructure / UseCase / Presentation Error は意味を所有する Context 側へ置く。
- UseCase は lower-level Error を catch し、Application Meaning を持つ Concrete UseCaseError へ変換する。
- semantics を generic な `toUseCaseError()` 一箇所へ集約しない。
- Presentation 側では UseCaseError を `UiError` へ変換する。
- UiError へ変換する直前までは original cause / traceability を保持する。
- `traceId` は Error 専用ではなく request / operation / distributed trace 全体を相関付ける identifier として扱う。
- Error 発生時は、その Error が属する trace の `traceId` を Error metadata / response に含めてもよい。
- 個別 Error Event 自体を識別する必要がある場合は `errorId` 等を別概念として使用する。

## Named constant sets

Named Constant Set は原則として `as const` object + same-name literal union type を使用する。

`const enum` は禁止しないが default にしない。

## Concept-owned operations

Operation が自然に Named Concept に属する場合は `Concept.operation()` を優先する。

```text
TravelPlan.new(...)
TravelPlan.copy(...)
UserId.from(...)
UserId.parse(...)
SomeError.from(...)
```

Tree-shaking のためだけにこれらを standalone function へ変更しない。

## Execution placement

Execution の physical ownership は確定済み。

```text
app/framework/cq-execution/
```

へ配置する。

Execution は UI-side adapter という責務を持つが、concrete UI の一部ではなく、この Architecture が提供する reusable mechanism として `framework/` が所有する。

旧 `app/ui/execution/` を新規コードの配置基準にしない。

既存ファイルの移動は、明示的に依頼された refactor の中で行う。

## Source readability

- minimum line count より Human Readability を優先する。
- semantic に異なる declaration / processing step の間には空行を入れる。
- Architecture Contract の member は視覚的に分離する。
- simple な return object の property 間には機械的な空行を入れない。
- return object 内に substantial logic を直接書かず、derived state / operation は可能な限り先に名前を付けて定義する。

## Branch naming

- 通常の機能実装: `feature/...`
- Bug fix: `fix/...`
- 振る舞いを変えない構造変更: `refactor/...`
- Agent instruction、CI、設定、依存更新など feature/fix/refactor に属さない保守作業: `chore/...`
- Documentation は通常、対応する feature / fix / refactor に含める。Documentation だけのための branch category は要求しない。

## Architecture changes

既存 Architecture に問題を発見しても一般的な Pattern へ独断で置き換えない。

問題がある場合は次を示すこと。

1. 問題点
2. なぜ問題なのか
3. 代替案
4. 現 Architecture を維持する場合の実装案

Architecture Framework を先に大量実装せず、実際の Vertical Slice を通して設計を検証する。

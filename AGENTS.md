# Repository Agent Instructions

このファイルは、この Repository で作業する Coding Agent が常に守る実行規約を定義する。

詳細規約:

- Architecture / boundary / CQ / Error: `docs/agent/architecture-rules.md`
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
- Query は `createQueryExecution` で Nuxt AsyncData-backed state へ接続する。
- Command は custom `createCommandExecution` を使用する。
- CommandExecution に AsyncData を流用しない。
- UseCase 内で Vue / Nuxt Reactive API を使用しない。

## Infrastructure

- Infrastructure では `useFetch` / `useAsyncData` を使用しない。
- HTTP I/O は `$api` / `$fetch` 等による Promise-based I/O とする。
- Request / Response transport boundary では Zod Schema を使用する。
- Domain Entity / UI ViewModel を HTTP DTO として直接流用しない。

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

## Files

- Architecture-defined file で Named Abstraction が中心なら PascalCase を使用し、Primary Export と Filename を一致させる。
- Nuxt / Vue filesystem convention が意味を持つ filename は Framework Convention を優先する。
- `QueryUseCase` と `QueryExecution`、`CommandUseCase` と `CommandExecution` は別 responsibility / 別 file とする。
- Rule は `1 export = 1 file` ではなく `1 coherent architectural responsibility per file`。

## Errors

- Application-defined Error の最上位 abstraction は `AppError`。
- UseCase は lower-level Error を catch し、Application Meaning を持つ Concrete UseCaseError へ変換する。
- semantics を generic な `toUseCaseError()` 一箇所へ集約しない。
- Presentation 側では UseCaseError を `UiError` へ変換する。
- UiError へ変換する直前までは original cause / traceability を保持する。
- HTTP boundary を跨ぐ場合は `traceId` / `errorId` 等で Server-side Error と関連付ける。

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

Execution の Architecture 上の責務は確定しているが、最終的な physical directory placement は未確定。

現在の実装は `app/ui/execution/` にある。明示的な決定が行われるまでは既存配置を維持し、`app/support/execution/` 等へ独断で移動しない。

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

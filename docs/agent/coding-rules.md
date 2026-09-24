# Coding Rules for Agents

この文書は、この Repository で TypeScript / Vue / Nuxt Code を生成・変更する Coding Agent 向けの実装規約である。

優先するもの:

```text
Dependency Visibility
Human Readability
Architecture Clarity
IDE Discoverability
Maintainability
```

## 1. Explicit imports

Nuxt Auto Import に依存しない。

Vue / Nuxt / Component / Composable / Store / Project Module を明示 Import する。

type-only dependency には `import type` を使用する。

Import の多さを理由に dependency を暗黙化しない。

## 2. Barrel files

巨大な Barrel File で Dependency Origin を隠さない。

小さく意図的な Public Boundary としての Barrel は、明確な理由がある場合のみ使用してよい。

## 3. Filename

Architecture-defined file で Named Abstraction が中心の場合は PascalCase。

Primary Export と Filename を一致させる。

```text
UserFindUseCase.ts
UserUpdateUseCase.ts
UserRepository.ts
HttpUserRepository.ts
UserId.ts
UiError.ts
QueryExecution.ts
QueryUseCase.ts
```

Nuxt / Vue filesystem convention に意味がある場合は Framework Convention を優先する。

CQ Execution framework directory は:

```text
app/framework/cq-execution/
```

を使用する。

`command-query-execution` / `CommandQueryExecution` を directory name として新規導入しない。

## 4. UseCase naming

UseCase は `Subject + Operation + UseCase`。

```text
UserFindUseCase
UserSearchUseCase
UserCreateUseCase
UserUpdateUseCase
OrderFindUseCase
```

generic retrieval では `Get` より `Find` を優先する。

`Search` / `List` / `Exists` / `Resolve` 等の方が semantics に合う場合はそちらを使う。

Concrete UseCase 名へ機械的に `Query` / `Command` を追加しない。

## 5. File responsibility

Rule は `one export per file` ではない。

Rule は `one coherent architectural responsibility per file`。

`QueryUseCase` と `QueryExecution`、`CommandUseCase` と `CommandExecution` を同一 file にまとめない。

## 6. Human-readable vertical spacing

minimum line count より scanability を優先する。

異なる conceptual unit の間には空行を入れる。

Architecture-facing contract の member は原則として member 間を空行で分離する。

```ts
export interface QueryExecution<
  Data,
  Failure extends Error,
  UiFailure,
> {
  clear(): void

  readonly data: Ref<Data | undefined>

  readonly error: ComputedRef<UiFailure | undefined>

  execute(): Promise<void>

  readonly failure: Ref<Failure | undefined>

  readonly pending: Ref<boolean>

  refresh(): Promise<void>

  readonly status: Ref<ExecutionStatus>
}
```

## 7. Function body spacing

Function 内では meaningful processing step の間に空行を入れる。

典型的な phase:

```text
input normalization

dependency / setup

derived state

operations

framework adaptation

return public shape
```

空行だけで十分に構造が見える場合、section comment を追加しない。

## 8. Do not add empty lines mechanically

Whitespace を最大化することが目的ではない。

Block 開始直後・終了直前の空行を Rule として要求しない。

Formatter と継続的に衝突する Formatting Rule を作らない。

## 9. Return object readability

複数 member を返す Architecture Factory では、return object を Public API Shape として読みやすく保つ。

Substantial logic を return object 内へ直接記述しない。

```ts
const error = computed(() => {
  const currentFailure = failure.value

  return currentFailure === undefined
    ? undefined
    : presentError(currentFailure)
})

const execute = async (): Promise<void> => {
  await asyncData.execute()
}

const refresh = async (): Promise<void> => {
  await asyncData.refresh()
}

return {
  clear,
  data,
  error,
  execute,
  failure,
  pending,
  refresh,
  status,
}
```

Simple な return object の property 間には機械的に空行を入れない。

単純 alias を必ず local variable 化する必要はない。目的は return expression 内に implementation logic を混在させないことである。

## 10. JSDoc / TSDoc

Architecture Abstraction には比較的厚めの Documentation を付ける。

特に次を対象とする。

```text
Domain Object
UseCase
Repository
Provider
Execution
Presenter
Error
Factory Method
important exported type
non-trivial support utility
```

必要に応じて次を説明する。

```text
What it represents
Why it exists
Boundary
Invariant
Side effects
Error semantics
SSR / Client behavior
Forbidden dependencies
```

Code を言い換えるだけの Comment は避ける。

## 11. Named constant sets

Named Constant Set は原則として次を使用する。

```ts
export const TravelPlanStatus = {
  Draft: 'draft',
  Confirmed: 'confirmed',
  Cancelled: 'cancelled',
} as const

export type TravelPlanStatus =
  typeof TravelPlanStatus[
    keyof typeof TravelPlanStatus
  ]
```

Runtime Value と Type は同じ名前を使用してよい。

`const enum` は禁止しないが default にしない。

Magic String や意味のある Anonymous Literal Union を必要以上にばらまかない。

## 12. Concept-owned operations

Operation が自然に Named Concept に属する場合は `Concept.operation()` を優先する。

```text
TravelPlan.new(...)
TravelPlan.copy(...)
UserId.from(...)
UserId.parse(...)
SomeError.from(...)
```

目的:

```text
Conceptual Namespace
IDE Discoverability
Readability
Shorter Operation Names
Semantic Cohesion
```

Domain Behavior と UseCase Orchestration を混同しない。

## 13. Tree-shaking and module design

Standalone ESM export が object property より fine-grained tree-shaking に有利な場合があることは理解する。

ただし small internal Domain / Application API では、Tree-shaking のためだけに `TravelPlan.new()` 等を standalone function へ変更しない。

優先順位:

```text
1. Correct semantics
2. Correct dependency direction
3. Responsibility separation
4. Readability
5. IDE discoverability
6. Maintainability
7. Measured bundle/performance impact
8. Hypothetical micro-level tree-shaking
```

Responsibility-focused file separation と explicit imports によって細かな ESM Dependency Graph を維持する。

Import-time side effects は可能な限り避ける。

Large Optional Dependency では次を重視する。

```text
narrow ESM imports
dynamic import
code splitting
lazy loading
module boundary
actual bundle measurement
```

Domain / Application API を hypothetical bundle concern だけで redesign しない。

## 14. Formatting principle

> Vertical whitespace を使って conceptual boundary を可視化する。

Blank Line を wasted space と扱わない。

同時に、Blank Line を機械的に増やさない。

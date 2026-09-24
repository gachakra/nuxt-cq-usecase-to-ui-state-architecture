# Architecture Rules for Coding Agents

この文書は、この Repository の Architecture を変更・実装する Coding Agent 向けの詳細規約である。

## 1. Core model

```text
Imperative CQ UseCases
→ Reactive Execution State
→ Declarative UI
```

### 1.1 UseCase

UseCase は Application Operation を表す Plain TypeScript API とする。

Vue / Nuxt の Reactive State を知らない。

### 1.2 Execution

Execution は UseCase を Vue / Nuxt Reactive State へ適応する mechanism である。

Execution は UI-side concern だが Component / Page そのものではない。

### 1.3 UI

UI は Execution が公開する state を declarative に利用する。

loading / data / error 等を Component 側で二重管理しない。

## 2. Context boundary

```text
Context
├─ kernel/
├─ capabilities/
└─ shared/
```

- Kernel は Context 内の irreducible Core Domain。
- Capability は複数 Kernel を組み合わせて成立する能力が必要な場合のみ導入する。
- `Capability → Kernel` のみ許可する。
- `Kernel → Capability` は禁止する。
- Kernel / Capability は Layer 名ではない。

Kernel / Capability は必要に応じて次を持てる。

```text
providers/
usecases/
domain/
infrastructure/
presentation/
```

これらを Context より上位へ取り出して generic layer-first structure へ変更しない。

## 3. CQ UseCases

Query と Command は UseCase level で意味を分離する。

### 3.1 Query

```text
QueryUseCase
→ createQueryExecution
→ Nuxt AsyncData
→ Reactive State
```

QueryExecution は可能な限り次の vocabulary を維持する。

```text
data
error
status
pending
execute
clear
refresh
```

### 3.2 Command

```text
CommandUseCase
→ createCommandExecution
→ Custom CommandExecution
→ Reactive State
```

CommandExecution に AsyncData を流用しない。

可能な限り次の vocabulary を QueryExecution と揃える。

```text
data
error
status
pending
execute
clear
```

Query 固有 API を Command へ無理に持ち込まない。

## 4. UseCase boundary

UseCase は Vue / Nuxt API を知らない。

UseCase 内で使用しない例:

```text
ref
reactive
computed
watch
useAsyncData
useFetch
navigateTo
useRouter
```

UseCase が toast / modal / router 等を操作してはならない。

## 5. QueryExecution options

Nuxt と同じ vocabulary を使用する。

```text
server
lazy
```

独自の `ssr` option 名を作らない。

`server` / `lazy` は Execution concern であり UseCase に漏らさない。

特別な理由がない限り Nuxt と同じ既定値を使う。

```ts
server: true
lazy: false
```

## 6. State driven UI

Execution State を UI State の primary source とする。

```ts
const isLoading = computed(() => query.pending.value)
```

Execution が持つ state を別 `ref` へ mirror しない。

## 7. Execution watchers

`watchQueryExecution` / `watchCommandExecution` は State Mirroring に使用しない。

State Transition に応じた imperative UI operation に限定する。

例:

```text
toast
modal close
focus
scroll
navigation
animation
selection synchronization
```

## 8. Presentation

Presentation は UseCase より UI 側に位置する。

```text
presentation/
├─ presenters/
└─ view-models/
```

ViewModel は UI purpose-oriented naming を使う。

```text
UserEditForm
UserEditOverview
UserListItem
UserSearchResult
UserDetailHeader
```

## 9. Infrastructure and transport

Infrastructure は simple Promise-based I/O を使用する。

Repository / Infrastructure 内に `useFetch` / `useAsyncData` を入れない。

Transport boundary:

```text
Domain/Application Value
→ Request Mapper
→ Request Zod Schema
→ HTTP
→ Response Zod Schema
→ Response Mapper
→ Domain/Application Value
```

Domain Entity / UI ViewModel / Raw API Response を transport shape と直接流用しない。

## 10. Error architecture

Application-defined Error の最上位 abstraction は `AppError`。

UseCase は lower-level Error を catch して Boundary を越える。

Generic な `toUseCaseError(error)` に Application semantics を集約しない。

Concrete UseCaseError が lower-level Error を解釈し、必要に応じて `static from(...)` を持つ。

UseCase Error は原則として `usecases/errors/` に置く。

同じ Application Meaning を持つ Error は複数 UseCase で共有してよい。

## 11. Traceability and UiError

UiError へ変換する直前までは original Error まで辿れるようにする。

同一 process 内では `cause` chain / stack を利用する。

HTTP boundary を跨ぐ場合は Server Stack を Browser へ公開せず、`traceId` / `errorId` / `correlationId` 等で接続する。

Presentation 側では Application Error を `UiError` へ変換する。

`UserFacingError` を Architecture 標準名にはしない。

Execution が `failure` と `error` を分離する場合:

- `failure`: traceable Application Error
- `error`: UI-facing representation

## 12. Stores and support

`app/stores/` は UI-side shared reactive state。

Store から Repository / HTTP を直接呼び UseCase Boundary を bypass しない。

`app/support/` は technical support code のために使用する。

Domain / Application Meaning を generic utility として `support/` へ逃がさない。

Execution の最終配置は未確定。現在の `app/ui/execution/` を明示的な Decision なしに移動しない。

## 13. Vertical slice policy

Architecture Framework を先に大量実装しない。

Query:

```text
UI
→ createQueryExecution
→ useAsyncData
→ QueryUseCase
→ Repository
→ HTTP
→ Zod
→ Mapper
→ Presenter
→ Reactive State
→ UI
```

Command:

```text
UI
→ createCommandExecution
→ CommandExecution
→ CommandUseCase
→ Repository
→ HTTP
→ Zod
→ Mapper
→ Presenter
→ Reactive State
→ UI
```

## 14. Architecture modification policy

問題を発見しても一般的 Pattern へ独断で置き換えない。

必要な場合は次を示す。

1. 問題点
2. なぜ問題なのか
3. 代替案
4. 現 Architecture を維持する場合の実装案

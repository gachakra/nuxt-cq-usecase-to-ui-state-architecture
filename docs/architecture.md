# Architecture Specification

## Goal

このリポジトリは、Nuxt 4 / Vue 3 / TypeScript と DDD / Clean Architecture の考え方を利用しつつ、一般的な layer-first 構成にはしない。

```text
Context
  ↓
Kernel / Capability
  ↓
Domain / Infrastructure
  ↓
CQ UseCase
  ↓
Presentation
  ↓
Execution
  ↓
Reactive UI State
  ↓
Declarative UI
```

> UseCase は命令的。Execution は reactive。UI は宣言的。Error は意味を変えても trace を切らない。

## Boundaries

- `app/contexts/{Context}/kernel/{Kernel}` は、それ以上意味のある単位へ分解できない Core Domain を表す。
- Capability は複数 Kernel に跨る能力が必要な場合だけ作る。
- `Capability -> Kernel` は許可し、`Kernel -> Capability` は禁止する。
- Kernel / Capability は Clean Architecture の layer 名ではない。
- Presentation は UseCase より UI 側に置き、UI-purpose-oriented な ViewModel を作る。
- concrete UI の page / layout / component / widget は `app/ui` に置く。
- reusable CQ Execution mechanism と architecture-level Error vocabulary は `app/framework` に置く。
- Store は application-wide shared reactive state のために使い、Repository や HTTP を直接呼ばない。

## CQ execution

Query と Command は UseCase level で分離する。大規模な CQRS infrastructure や Event Sourcing は前提にしない。

```text
QueryUseCase
  -> createQueryExecution
  -> Nuxt AsyncData
  -> data / failure / error / status / pending

CommandUseCase
  -> createCommandExecution
  -> custom reactive state
  -> data / failure / error / status / pending
```

- Query option は `initial` / `lazy` / `deep` とする。
- `initial` は `Server` / `Client` / `Manual` から選び、既定値は `Server` とする。
- `lazy` / `deep` の既定値は `false` とする。
- initial execution runtime / lazy / deep / hydration / navigation は UseCase に漏らさない。
- `createQueryExecution` は `key / useCase / queryBuilder / options` の順で受け取り、実行ごとに query を組み立てる。
- QueryExecution は AsyncData identity と同じ `key` を保持する。
- Infrastructure で `useFetch` / `useAsyncData` / Vue Ref を使わない。
- `watchQueryExecution` / `watchCommandExecution` は focus、toast、selection sync など imperative UI operation にだけ使う。
- loading など state から導出できる値を watch callback で二重管理しない。

`QueryUseCase` / `CommandUseCase` と `QueryExecution` / `CommandExecution` は
`app/framework/cq-execution/` が所有し、それぞれ別ファイル・別責務に置く。

## Transport boundary

```text
Domain/Application Value
  -> Request Mapper
  -> Request Zod Schema
  -> $fetch-compatible Promise client
  -> Response Zod Schema
  -> Response Mapper
  -> Domain/Application Value
```

外部 transport shape、Domain Entity、UI ViewModel を相互に直接流用しない。

## Errors

```text
Original Error
  -> InfrastructureError (cause + traceId)
  -> Concrete UseCaseError.from(error) (cause + traceId)
  -> CQ Execution failure
  -> Error Presenter
  -> UiError
```

- application-defined error の最上位 abstraction は、native `Error` を直接継承する abstract class `AppError` とする。
- Application-defined Error は `AppError` を継承し、`instanceof AppError` で識別可能にする。
- `AppError` の optional な `code` / `traceId` は、それだけでは browser-safe を保証しない。browser-safe invariant は `UseCaseError` が所有し、`userMessage` は `AppError` へ持たせない。
- UseCase は内部 error を必ず catch し、UseCase-specific error の static factory で意味を翻訳する。
- 万能な global UseCase error converter に application semantics を集約しない。
- 同一 process 内では `cause` / stack chain を保持する。
- HTTP 境界を跨ぐ場合は `traceId` で client failure と server log を接続する。
- Server stack、repository detail、内部 cause は response に公開しない。
- `failure` は追跡可能な application error、`error` は UI-facing representation とする。

## Directory shape

```text
app/
├─ contexts/
│  └─ Travel/
│     ├─ kernel/
│     ├─ capabilities/   # 必要になった時だけ
│     └─ shared/         # 必要になった時だけ
├─ framework/
│  ├─ cq-execution/
│  └─ error/
├─ stores/               # 必要になった時だけ
├─ support/
└─ ui/
   ├─ pages/
   ├─ layouts/
   ├─ components/
   └─ widgets/
```

空 directory は設計図のためだけに作らず、Vertical Slice で必要になった時に追加する。

## Explicit dependency and naming rules

- `imports.autoImport: false` と `components.dirs: []` を維持し、Nuxt / Vue / component / project module を必ず明示 import する。
- Architecture-defined abstraction の filename は primary exported symbol と一致する PascalCase にする。
- UseCase は `{Subject}{Operation}UseCase` の Domain-first 順序で命名する。CQ の意味は実装する `QueryUseCase` / `CommandUseCase` contract で示す。
- UseCase error は `usecases/errors/`、application DTO は `usecases/dto/` に置く。
- PageModel は必要になった場合だけ導入し、対応する `app/ui/pages/` の route directory に co-locate する。
- ファイルは行数ではなく responsibility で分け、UseCase と Execution のような別概念を同居させない。
- named constant set は原則として同名の `as const` object と literal union type を組み合わせ、意味を持つ magic literal を散在させない。
- construction / copy / conversion が concept に属する場合は、`TravelPlan.new()`、`TravelPlan.copy()`、`TravelPlanId.parse()` のように concept namespace へ置く。
- exported architecture abstraction には、その boundary、意図、error や lifecycle semantics を説明する JSDoc を付ける。

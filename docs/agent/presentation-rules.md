# Presentation Rules for Coding Agents

この文書は、Context Presentation と App UI coordination の責務を分けるための規約である。

## 1. Presentation ownership

Context-specific な UI representation / editing meaning は Context の `presentation/` が所有する。

責務が実際に存在する場合、次のような purpose-oriented directory を使用できる。

```text
contexts/.../presentation/
├─ presenters/
├─ view-models/
├─ converters/       # optional
├─ states/           # optional
├─ options/          # optional
└─ validations/      # optional
```

この tree を preset scaffold として要求しない。空 directory や将来用 category を先に作らず、Vertical Slice で責務が実際に生じた時だけ導入する。

Form 専用の `forms/` umbrella directory は作らない。Form は ViewModel の一種として扱い、周辺責務は model type ではなく responsibility ごとに horizontal に分ける。

## 2. Presenter

Presenter は UseCase Output / Domain Object / Application Value を read-only な表示用 ViewModel へ変換する pure transformation を基本とする。

ただし Presenter は必須ではない。Execution data を template / computed から直接利用して十分な read-only UI では導入しない。

Presenter は label / formatting / display decision 等、表示目的の projection を所有できる。

Presenter は原則として次を所有しない。

```text
reactive editing state
draft / dirty / reset lifecycle
UseCase execution
Repository / HTTP
navigation
toast / notification
page-wide workflow orchestration
```

例:

```text
UserPresenter
```

UiError 自体を UI-facing error representation として扱い、UI 表示には browser-safe な `UiError.userMessage` を使用する。通常の error message 表示のためだけに `XxxErrorPresenter` を追加しない。Command の raw Error と Query の Nuxt/H3-normalized Error は、どちらも `UiError.from()` で安全な表示用 Error へ変換する。

## 3. ViewModel and Form

ViewModel は Entity-oriented ではなく UI purpose-oriented naming を使用する。

`XxxForm` は UI が編集するための Presentation data model であり、ViewModel の一種とする。Canonical placement は `presentation/view-models/`。

例:

```text
presentation/view-models/
├─ UserSummary.ts
├─ TravelPlanEditForm.ts
├─ TravelPlanListItem.ts
├─ TravelPlanStatusOption.ts
└─ UserSearchResult.ts
```

Form が plain object か class か、Vue で reactive に扱うかは、Form が ViewModel であることとは別の判断。

単純な ViewModel / Form は plain object を default とし、単純な生成・標準変換だけのために class を要求しない。

TypeScript の type/value namespace を利用した same-name companion object を使用してよい。

```ts
export type TravelPlanEditForm = {
  id: string
  title: string
}

export const TravelPlanEditForm = {
  new(): TravelPlanEditForm {
    return {
      id: '',
      title: '',
    }
  },
}
```

Class は禁止しない。Construction control、複数 field にまたがる invariant、model-specific behavior、immutable update 等を encapsulate する必要がある場合に選択する。

### 3.1 Standard editing flow

Form を伴う標準的な CQ flow は次とする。

```text
QueryExecution.data
→ useAsXxxForm
→ reactive XxxForm
→ XxxForm.toXxxInput(...)
→ CommandExecution
→ CommandUseCase
```

Query Output が Frontend Domain Object そのもので十分な場合は、例えば次の形になる。

```text
User
→ UserEditForm.fromUser(...)
→ reactive UserEditForm
→ UserEditForm.toUpdateInput(...)
→ UserUpdateInput
```

原則:

- Form は UI-purpose editing representation。
- `XxxForm.fromXxx(...)` / `XxxForm.toXxxInput(...)` のような standard / unique / pure conversion は Form の same-name companion object が所有してよい。
- `XxxUpdateInput` 等は HTTP DTO ではなく Command UseCase の Application Input。Presentation からこの型を参照してよい。
- Form から HTTP Request DTO、Response DTO、transport schema、endpoint representation を参照しない。
- Form の conversion が multiple source / destination / policy を持ち、独立 responsibility になった場合のみ Converter へ分離する。
- Form の reactive lifecycle は通常 Form 用 reactive adapter が扱う。Form とは別の named Presentation State を機械的に追加しない。

### 3.2 Reactive Form adaptation

別 representation から reactive Form を作る場合は、`useAsXxxForm` という naming を使用できる。

```ts
const form = useAsUserEditForm(query.data)
```

`useAsUserEditForm` は reactive adaptation / editing lifecycle を所有し、内部で `UserEditForm.fromUser(...)` 等を利用してよい。

ただし conversion rule 自体の semantic owner は `UserEditForm` に残す。

```text
UserEditForm.fromUser(...)
= pure representation conversion

useAsUserEditForm(...)
= reactive adaptation / editing lifecycle
```

`useAsXxxForm` に `QueryExecution` object 全体を渡すことを default にしない。Execution mechanism ではなく、原則として `query.data` 等の reactive source / value を入力とする。

Query data の再取得時に編集中 Form を自動 replace するか、初期化だけに使うかは observable lifecycle semantics である。Form adapter ごとに意図を明示し、dirty な編集を暗黙に破棄しない。

### 3.3 Form と persisted Draft の境界

`XxxForm` は現在の UI が編集する Presentation data model であり、Domain の persisted Draft とは別概念。

```text
UserEditForm
= page / component が現在編集している Presentation representation

UserCreationDraft / UserEditDraft
= server-side に永続化され、独立 identity / lifecycle を持つ work-in-progress snapshot
```

画面を開いて submit するまでの一時的な入力だけなら Domain Draft を作らず、`XxxForm` に留める。

次のような要件が成立した場合にのみ、Domain 側の `XxxCreationDraft` / `XxxEditDraft` を検討する。

```text
persistence
resume
autosave
sharing / ownership
expiration / cleanup
independent authorization
concurrency control
```

Presentation State が持つ `current draft` 等の語は reactive editing state を指す場合がある。Domain persisted Draft と混同しないよう、architecture-facing concept では purpose を含む具体名を使用する。

## 4. Presentation conversion

UseCase Output / Application Value / Domain Object と Presentation model 間の変換は Presentation Boundary の責務。

変換がその ViewModel / Form にとって standard かつ一意なら、same-name companion object の concept-owned operation を第一選択にできる。

```text
TravelPlanEditForm.fromXxx(...)
TravelPlanEditForm.toXxx(...)
```

次の場合は `presentation/converters/` への分離を検討する。

```text
multiple source / destination representations
multiple conversion policies
large conversion logic
UseCase-specific dependency growth
external dependency required by conversion
```

この Repository では語彙を次のように使い分ける。

```text
Presenter
= read-only display purpose への projection

Converter
= Presentation model と Application / Domain representation 間の conversion

Mapper
= transport / persistence representation と Domain / Application value 間の mapping
= Infrastructure ownership
```

例:

```text
UserPresenter.toSummary(...)
TravelPlanEditFormConverter.fromDetails(...)
TravelPlanEditFormConverter.toUpdateInput(...)
TravelPlanMapper.toDomain(...)
```

Form conversion を Presenter に混ぜない。

Generic `Converter<S, D>` / `Mapper<S, D>` abstraction は先回りで作らない。

## 5. Presentation State

`presentation/states/` は Context Presentation が所有する **reactive lifecycle mechanism** の optional directory とする。

ここには次の2種類を置ける。

```text
useAsXxxForm.ts
= 既存 representation を reactive XxxForm へ適応する Form lifecycle adapter

XxxState.ts / useXxxState.ts
= Form とは別に独立 identity / lifecycle contract が成立する Presentation State
```

`useAsXxxForm` を置くために独立した `XxxState` concept を作る必要はない。

一方、`XxxState` / `useXxxState` を導入する場合は、単に `ref` / `reactive` を使用したこと、Form が dirty / reset / replace を持つこと、値が state であることだけを理由にしない。

導入条件:

- plain ViewModel だけでは表せない identity / lifecycle がある。
- `initial snapshot` / `current draft` / `dirty` / `touched` / `reset` / `replace` 等が一つの coherent contract を形成する。
- その意味が concrete Page 固有ではなく Context Presentation に属する。
- local per invocation / provider-scoped 等の scope と reset / dispose owner を説明できる。

独立 State が本当に必要な場合の例:

```text
presentation/
└─ states/
   ├─ TravelPlanComparisonState.ts
   └─ useTravelPlanComparisonState.ts
```

`useXxxState` のように `State` を名前へ含める場合は、`XxxState` という Form とは別の独立 contract を説明できることを条件とする。単に stateful function だから `State` を付けない。

Form 自体を reactive に適応する場合は `presentation/states/useAsTravelPlanEditForm.ts` のように、先行 concept である `TravelPlanEditForm` への adaptation を名前で表してよい。これは独立 `TravelPlanEditState` の導入を意味しない。

`states/` へ置かないもの:

```text
component-local な小さな state
page-specific coordination
Execution data / error / status / pending の mirror
application-wide shared state
Repository / HTTP
UseCase orchestration
```

それぞれの owner:

```text
component-local state
→ component

page-specific coordination
→ page / PageModel

Execution state
→ Execution

application-wide shared identity
→ app/stores/

Repository / HTTP / UseCase orchestration
→ corresponding Domain / Application / Infrastructure / PageModel responsibility
```

## 6. Selectable option policy

Selectable UI representation 自体は ViewModel。

例:

```text
view-models/TravelPlanStatusOption.ts
```

単純かつ標準的な option generation は、まず same-name companion object を優先する。

```ts
export type TravelPlanStatusOption = {
  label: string
  value: TravelPlanStatus
}

export const TravelPlanStatusOption = {
  all(): readonly TravelPlanStatusOption[] {
    // ...
  },
}
```

`presentation/options/` は、option-set policy が独立した responsibility として成立した場合だけ導入する。

例:

```text
ordering
availability
disabled state / disabled reason
context-dependent filtering
label / localization policy
multiple UI surfaces で共通する selectable set
```

その場合:

```text
view-models/TravelPlanStatusOption.ts
options/TravelPlanStatusOptions.ts
```

`options/` を arbitrary array / `const []` の置き場にしない。

## 7. Presentation validation

`presentation/validations/` は user editing experience のための validation policy を置く optional directory。

Frontend の validation と Server の authoritative rule は、同じ condition を参照する場合でも responsibility が異なる。

```text
Frontend Presentation validation
= 現在保持している Query / Domain state を使った UX feedback / operation suppression

Server authoritative validation
= 最新の authoritative state に対する business rule enforcement
```

例えば Query で得た `User.status === UserStatus.Suspended` を使って、email field を disable したり Form validation で変更不可 message を表示してよい。ただし、その Frontend state は stale になり得るため Server 側の authoritative check を削除しない。

Presentation validation は server-authoritative business rule の代替にしない。

単純かつ Form 固有で一意な pure validation は same-name companion object に置いてよい。

```text
TravelPlanEditForm.validate(form)
```

rule 数が増える、複数 policy がある、複数 UI で再利用する、message construction が独立する等の場合のみ `validations/` へ分離する。

```text
validations/TravelPlanEditFormValidation.ts
```

Validation は「何が invalid か」を判定する。Presentation State は `touched` 等の lifecycle と「いつ error を表示するか」を所有する。

Server / UseCase から返る validation failure を Presentation validation で再判定しない。必要に応じて UiError や Form error representation へ変換する。

## 8. Meaning of useXxx / useAsXxx

`useXxx` / `useAsXxx` は concept 自体ではない。

> `useXxx` は、先に定義された `Xxx` capability / model / state を現在の Vue/Nuxt context で利用可能にする accessor / adapter。
>
> `useAsXxx` は、別 representation を `Xxx` として reactive に適応することを名前で明示する。

`useXxx` / `useAsXxx` だけが存在し、対応する `Xxx` の意味を説明できない状態を避ける。

例:

```text
useAsTravelPlanEditForm
→ Domain / Query representation を reactive TravelPlanEditForm へ適応

useTravelPlanComparisonState
→ TravelPlanComparisonState の accessor / reactive adapter

useAppShellStore
→ application-wide AppShell state の accessor

provider-owned useXxxRepository
→ provider が所有する DI 済み shared Repository instance への accessor

useXxxUseCase
→ provider-scoped dependency を取得し、stateless な Application Operation を都度 compose
```

単純な pure factory / constructor なら `useXxx` ではなく `createXxx` または concept-owned operation を使う。

## 9. PageModel

PageModel は concrete page component に増えすぎた page-specific coordination / orchestration を分離するための extraction boundary。

新しい UI modeling layer を追加すること自体を目的にしない。

PageModel は Nuxt Page ごとの必須 abstraction ではない。

Page Component が Execution / Context Presentation API を直接 declarative に composition して十分読みやすい場合は、PageModel を作らない。

複数 Execution、Form、refresh、navigation、notification、focus / scroll、page-specific derived state 等の coordination が実際に組み合わさり、Page Component から orchestration responsibility を分離する必要が生じた時点で導入する。

将来複雑になりそう、再利用できそう、といった予測だけを理由に先回りで作らない。

例:

```text
QueryExecution
CommandExecution
Form
refresh
navigation
notification
focus / scroll
page-specific derived state
```

PageModel は Domain / Infrastructure を直接 bypass せず、UseCase / Execution / Presentation API を composition する。

### 9.1 Placement

PageModel は専用の top-level / shared `page-models/` directory に集約しない。

Configured Nuxt pages directory（この Repository では `app/ui/pages/`）内で、対応する Nuxt page file の近くへ colocate する。

```text
app/ui/pages/
├─ index.vue
├─ useIndexPageModel.ts
└─ users/
   ├─ index.vue
   ├─ new.vue
   ├─ useUserIndexPageModel.ts
   ├─ useUserNewPageModel.ts
   ├─ creation-drafts/
   │  ├─ [draftId].vue
   │  └─ useUserCreationDraftPageModel.ts
   └─ [id]/
      ├─ index.vue
      ├─ edit.vue
      ├─ useUserDetailPageModel.ts
      └─ useUserEditPageModel.ts
```

PageModel は page-specific であり、その page の route / information architecture に ownership を持つため、page と同じ directory に置く。

Application 自体が Travel Planner で root page がその main page なら、PageModel の名前空間を作る目的だけで `pages/travel-planner/` を追加しない。

```text
app/ui/pages/index.vue
→ useIndexPageModel
```

`app/ui/pages/travel-planner/` を作るのは、実際の route / information architecture 上 `travel-planner` という section が存在する場合。

### 9.2 Naming

PageModel は route / filesystem structure と UI purpose を基本に命名する。

Resource-oriented area では stable identity を中心に resource / identity first route を default とする。REST API の path を UI へコピーする規則ではなく、UI information architecture を優先する。

```text
app/ui/pages/index.vue
→ useIndexPageModel

app/ui/pages/travel-planner/index.vue
→ useTravelPlannerIndexPageModel

app/ui/pages/users/index.vue
→ useUserIndexPageModel

app/ui/pages/users/new.vue
→ useUserNewPageModel

app/ui/pages/users/[id]/index.vue
→ useUserDetailPageModel

app/ui/pages/users/[id]/edit.vue
→ useUserEditPageModel

app/ui/pages/users/creation-drafts/[draftId].vue
→ useUserCreationDraftPageModel

app/ui/pages/users/[userId]/edit-drafts/[draftId].vue
→ useUserEditDraftPageModel
```

Naming / route rules:

- Root / collection の `index.vue` は `Index` を明示する。
- Identity-bound な `[id]/index.vue` は resource の default/detail representation とみなし、PageModel 名は `Detail` 等の UI purpose へ semantic normalization してよい。
- Static directory / static filename は原則として PageModel 名の context に反映する。
- Dynamic route parameter は routing mechanism なので、`[id]` / `[draftId]` → `Id` のように機械的には含めない。
- Route が `users` のような plural segment でも、code symbol は semantic concept に合わせて `User` のように singular へ正規化してよい。
- Collection / multiple resource instances は plural route、singleton resource / singleton application area は singular route を default とする。
- `/users/new` はまだ persisted identity がない create UI destination。実際の creation は Command UseCase が担う。
- Persisted CreationDraft が独立 identity を持つ場合は `/users/creation-drafts/:draftId` 等、identity の種類が判別できる route を使う。通常の一時編集は `/users/:userId/edit` + `XxxForm` で足り、persisted EditDraft が必要な場合のみ `edit-drafts` 等を導入する。
- `new` 等の static operation segment と dynamic slug / id が衝突し得る場合は reserved value または衝突しない route design を選ぶ。
- Dashboard / cross-resource search / wizard / report 等、task / experience-oriented UI は resource route を強制せず、その information architecture を優先する。
- 名前を作るためだけに route directory を追加しない。Route structure は URL / information architecture を優先する。

PageModel filename は function-primary module rule に従い、export function と同じ lower camel case を使用する。

## 10. State mechanism vs scope

Concrete state-management mechanism は consumer から隠蔽してよい。

```text
ref
reactive
Nuxt useState
Pinia
provide / inject
```

ただし、scope / identity / lifetime は observable semantics であり implementation detail ではない。

各 stateful API は必要に応じて次のどれに相当するかを contract / documentation で明示する。

```text
local per invocation
provider-scoped
request-scoped
application-wide shared
```

同じ `useXxx()` を複数回呼んだときに同じ identity を返すかどうか、reset / dispose の owner、SSR request 間で共有されるかどうかは API semantics の一部。

Module-scope の mutable reactive singleton は SSR request 間で state leak を起こし得るため禁止する。

## 11. App-wide stores

`app/stores/` は特定 Context に自然に所有されない application-wide shared reactive state のみに使用する。

ここでいう application-wide は process-wide singleton を意味しない。SSR server 上では request / Nuxt app instance ごとに隔離し、hydration 後の client では current app instance の lifetime で共有する。

例:

```text
application navigation
sidebar / drawer
command palette
global overlay / modal host
app-wide UI preference
```

Store は semantic role であり Pinia を意味しない。

Store implementation は `useState` / Pinia 等へ変更できるが、application-wide shared という identity / lifetime contract は維持する。

Context 内で自然に所有できる state を単に shared にしたいという理由だけで `app/stores/` へ移動しない。

## 12. Execution state

Execution が所有する state を Presentation で mirror しない。

```text
data
error
status
pending
```

Presentation / PageModel は computed / template から Execution State を参照する。Execution の `error` を表示する場合は `UiError.from()` から declaratively 導出し、別 error ref へ mirror しない。Query の `error` は Nuxt/H3-normalized Error であり得るため、concrete UseCaseError の `instanceof` を Presentation 側の前提にしない。

Query の `onDataUpdated` は current runtime の data synchronization / Presentation adaptation に利用できる。Command の `onSuccess` と両 watcher の `onFailure` は imperative reaction に利用する。browser-only operation は callback 側で runtime guard を行う。

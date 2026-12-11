# Presentation Rules for Coding Agents

UI の操作性・Navigation・Visual Consistency の評価指針は [DESIGN.md](../../DESIGN.md) を参照する。この文書が定義する Presentation の Ownership / Lifecycle / State / Dependency Boundary は DESIGN.md によって変更されない。

この文書は、Context Presentation と App UI coordination の責務を分けるための規約である。

## 1. Presentation ownership

Context-specific な UI representation / adaptation / editing meaning は Context の `presentation/` が所有する。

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

この Repository では各 category を次の意味で使う。

```text
Presentation
= UI で必要なデータモデルと、それらへ適応する処理を所有する領域

Presenter
= Application / Domain 側のデータや状態を、
  UI が扱いやすいデータモデルやリアクティブ状態へ適応する処理

ViewModel
= 画面の用途に合わせたデータモデル。Form、ListItem、Option 等

Converter
= Presentation model と Application / Domain representation 間の
  独立した pure conversion responsibility

Presentation State
= Presenter / ViewModel だけでは表せない、
  独立 identity / lifecycle / sharing semantics を持つ UI state concept
```

Form 専用の `forms/` umbrella directory は作らない。Form は ViewModel の一種として扱い、周辺責務は model type ではなく responsibility ごとに horizontal に分ける。

`ref` / `reactive` を使うかどうかは file placement の第一基準にしない。pure だった Presenter が reactive lifecycle を持つようになったことだけを理由に `presenters/` から `states/` へ移動するような分類は避ける。

## 2. Presenter

Presenter は Application / Domain 側の data / value / reactive source を、UI が扱いやすい ViewModel や reactive Presentation state へ適応する responsibility を持つ。

Presenter は pure function に限定しない。Presenter の中心責務は、Application / Domain 側の data / state を UI が扱いやすい representation / reactive state へ適応し、その Presentation-side lifecycle を必要に応じて所有することにある。

例えば次を所有できる。

```text
QueryExecution.data → reactive Form adaptation
source data update → ViewModel / Form synchronization
UI-purpose reactive lifecycle
display-oriented derivation tied to Presentation adaptation
```

一方、stateless な source → ViewModel の pure conversion だけで責務が完結する場合は Presenter とせず、ViewModel の same-name companion object または `presentation/converters/` を owner とする。

例:

```text
presentation/presenters/
├─ useAsTravelPlanContentForm.ts
└─ useAsUserSearchResult.ts
```

`useAsXxxForm` のような reactive adapter は Presenter として扱う。reactive であることだけを理由に `presentation/states/` へ置かない。

Presenter は ViewModel の pure conversion rule を所有するためだけに作らない。Presenter 内部で pure conversion を利用することはよいが、pure conversion だけで abstraction の責務が完結するなら Presenter ではない。

standard / unique / pure conversion がその ViewModel に自然に属する場合は same-name companion object を使用する。

```text
TravelPlanContentForm.fromPlan(...)
TravelPlanContentForm.toInput(...)
```

conversion が複数 source / destination / policy を持つ等、独立 responsibility になった場合は `presentation/converters/` へ分離する。

Presenter は原則として次を所有しない。

```text
UseCase execution semantics
Repository / HTTP
transport DTO / schema
navigationそのものの実行
toast / notification service
page-wide workflow orchestration
application-wide shared state
```

navigation、focus、feedback 等を行う契機となる Presentation projection / reactive adaptation は所有できるが、page-wide workflow の orchestration owner は Page / PageModel とする。

Presenter は必須ではない。Execution data や Domain / Application representation を template / computed から直接利用して十分明瞭な UI では導入しない。

UiError 自体を UI-facing error representation として扱い、UI 表示には browser-safe な `UiError.userMessage` を使用する。通常の error message 表示のためだけに `XxxErrorPresenter` を追加しない。Command の raw Error と Query の Nuxt/H3-normalized Error は、どちらも `UiError.from()` で安全な表示用 Error へ変換する。

## 3. ViewModel and Form

ViewModel は Entity-oriented ではなく UI purpose-oriented naming を使用する。

`XxxForm` は UI が編集するための Presentation data model であり、ViewModel の一種とする。Canonical placement は `presentation/view-models/`。

例:

```text
presentation/view-models/
├─ UserSummary.ts
├─ TravelPlanContentForm.ts
├─ TravelPlanListItem.ts
├─ RegionOption.ts
└─ UserSearchResult.ts
```

Form が plain object か class か、Vue で reactive に扱うかは、Form が ViewModel であることとは別の判断。

単純な ViewModel / Form は plain object を default とし、単純な生成・標準変換だけのために class を要求しない。

TypeScript の type/value namespace を利用した same-name companion object を使用してよい。

```ts
export type TravelPlanRenameForm = {
  readonly title: string
}

export const TravelPlanRenameForm = {
  new(): TravelPlanRenameForm {
    return {
      title: '',
    }
  },
}
```

上記は title 一項目の Rename Form の生成例である。`TravelPlanContentForm` は別の Form で、
title / destinationRegionIds / startDate / endDate / description / highlights の6基本項目と
`visits` を持ち、Plan の ID は編集対象に含めない。選択の既存 Visit ID は更新時の identity として保持し、新規選択には付けない。Create は `TravelPlanInput.placeIdsToVisit`、Edit は `TravelPlanUpdateInput.visits` に変換する。基本情報と訪問予定は一回の保存まで未確定入力として保持する。帰着日未定は date input 用の空文字で保持し、Application Input の `endDate` を `undefined` に変換する。
`TravelPlanRenameForm.copy(source, title)` は元 Form を変更せず新しい Form を返す。
title は必須の raw string として受け取り、空文字を保持し、trim / validation は行わない。

Class は禁止しない。Construction control、複数 field にまたがる invariant、model-specific behavior、immutable update 等を encapsulate する必要がある場合に選択する。

### 3.1 Standard editing flow

Form を伴う標準的な CQ flow は次とする。

```text
QueryExecution.data
→ useAsXxxForm
→ reactive XxxForm
→ CommandExecution.execute(...inputs)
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
- Command UseCase の少数の必須入力は位置引数で直接渡してよい。入力 object や Form conversion は必要な場合に導入する。
- `XxxForm.fromXxx(...)` / `XxxForm.toXxxInput(...)` のような standard / unique / pure conversion は Form の same-name companion object が所有してよい。
- `XxxUpdateInput` 等を導入する場合、それは HTTP DTO ではなく Command UseCase の Application Input。Presentation からこの型を参照してよい。
- Form から HTTP Request DTO、Response DTO、transport schema、endpoint representation を参照しない。
- Form の conversion が multiple source / destination / policy を持ち、独立 responsibility になった場合のみ Converter へ分離する。
- Form の reactive lifecycle は通常 Form 用 reactive adapter が扱う。Form とは別の named Presentation State を機械的に追加しない。

### 3.2 Reactive Form adaptation

別 representation から reactive Form を作る場合は、`useAsXxxForm` という naming を使用できる。

```ts
const form = useAsUserEditForm(query.data)
```

`useAsUserEditForm` は Presenter であり、canonical placement は `presentation/presenters/` とする。

```text
presentation/
├─ presenters/
│  └─ useAsUserEditForm.ts
└─ view-models/
   └─ UserEditForm.ts
```

`useAsUserEditForm` は reactive adaptation / editing lifecycle を所有し、内部で `UserEditForm.fromUser(...)` 等を利用してよい。

ただし pure conversion rule 自体の semantic owner は `UserEditForm` または、独立 responsibility が成立する場合の Converter に残す。

```text
UserEditForm.fromUser(...)
= ViewModel-owned pure representation conversion

useAsUserEditForm(...)
= Presenter-owned reactive adaptation / editing lifecycle
```

`useAsXxxForm` に `QueryExecution` object 全体を渡すことを default にしない。Execution mechanism ではなく、原則として `query.data` 等の reactive source / value を入力とする。

Query data の再取得時に編集中 Form を自動 replace するか、初期化だけに使うかは observable lifecycle semantics である。Presenter ごとに意図を明示し、dirty な編集を暗黙に破棄しない。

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

UseCase Output / Application Value / Domain Object と Presentation model 間の pure conversion は Presentation Boundary の責務。

変換がその ViewModel / Form にとって standard かつ一意なら、same-name companion object の concept-owned operation を第一選択にできる。

```text
TravelPlanContentForm.fromXxx(...)
TravelPlanContentForm.toXxx(...)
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
= Application / Domain 側の data / state を
  UI 用 ViewModel / reactive Presentation state へ適応する

Converter
= Presentation model と Application / Domain representation 間の
  independent pure conversion

Mapper
= transport / persistence representation と
  Domain / Application value 間の mapping
= Infrastructure ownership
```

Presenter が内部で ViewModel companion / Converter を呼ぶことはよい。ただし pure conversion だけを担当する object を Presenter と呼ばない。

既存コードに pure conversion だけを担当する Presenter が残っている場合、それは旧 convention の実装として扱う。例えば現在の `TravelPlanPresenter.toOverview(...)` は新規実装の前例にせず、その Vertical Slice を変更する際に、標準かつ一意な変換なら ViewModel companion、独立した変換責務なら Converter へ移すことを検討する。

Generic `Converter<S, D>` / `Mapper<S, D>` abstraction は先回りで作らない。

## 5. Presentation State

`presentation/states/` は禁止しない。ただし **reactive なものを置く directory** ではない。

Presenter / ViewModel / PageModel / component-local state / app-wide Store のどれにも自然に所有されず、Context Presentation に属する独立した state concept が成立する場合のみ使用する。

導入条件の例:

- plain ViewModel だけでは表せない independent identity / lifecycle がある。
- 複数の Presentation consumer から同じ state identity を共有する意味がある。
- reset / replace / dispose 等の lifecycle owner を説明できる。
- scope が local per invocation / provider-scoped 等の observable contract として説明できる。
- Page 固有 orchestration ではなく、Context Presentation に reusable meaning がある。

候補になり得る例:

```text
Context-specific Navigation Selection
(同じ機能領域の複数 UI で共有するナビゲーション選択状態)

Comparison State
(複数画面 / Widget で共有する比較対象の選択状態)

Reusable Interaction Mode
(機能領域内で共有する表示・操作モード)
```

ただし ownership を優先する。

```text
page-specific navigation / workflow state
→ Page / PageModel

component-local state
→ Component

application-wide navigation / sidebar / drawer
→ app/stores/

Execution data / error / status / isPending
→ Execution

Query / Domain data → reactive Form adaptation
→ Presenter
```

例えば application navigation 全体、sidebar、drawer 等は Context-specific Presentation State ではなく `app/stores/` の候補とする。

server から menu / selectable options を取得する場合も、「server data だから State」にはしない。

```text
Server Data (サーバー取得データ)
→ QueryExecution (取得 lifecycle)
→ ViewModel (UI 用の menu / option data model。必要な場合)
→ Presenter (UI 用 representation / reactive state への適応。必要な場合)
```

named Presentation State が別途必要かどうかは、その menu data とは独立した identity / lifecycle / sharing semantics が存在するかで判断する。

`useAsXxxForm` を置くために `states/` を使わない。Form が reactive かどうかは Presenter / ViewModel ownership を変えない。

具体例は TravelPlan の `TravelPlanStartForm`（ViewModel）と `useTravelPlanStartFormState`（Context Presentation State）。Home / Create が共有する State identity と作成成功時の reset が成立するため、後者を `presentation/states/` に置く。Nuxt の `useState` は共有 mechanism であり、意味上の App-wide Store ではない。保持・初期化・URL の役割は [Presentation State の実装契約](../architecture/04-presentation-and-ui.md#travelplanstartform-と共有-statepr-110) に従う。

`states/` へ置かないもの:

```text
component-local な小さな state
page-specific coordination
Execution data / error / status / isPending の mirror
Application / Domain → UI の adaptation mechanism
application-wide shared state
Repository / HTTP
UseCase orchestration
```

## 6. Selectable option policy

Selectable UI representation 自体は ViewModel。

例:

```text
view-models/RegionOption.ts
```

単純かつ標準的な option generation は、まず same-name companion object を優先する。

```ts
export type RegionOption = {
  label: string
  value: RegionId
}

export const RegionOption = {
  matching(input: string): readonly RegionOption[] {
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
view-models/ExampleOption.ts
options/ExampleOptions.ts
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
TravelPlanContentForm.isValid(form)
```

rule 数が増える、複数 policy がある、複数 UI で再利用する、message construction が独立する等の場合のみ `validations/` へ分離する。

```text
validations/TravelPlanContentFormValidation.ts
```

現在の TravelPlan Create / Edit は、複数 field にまたがる独立 policy を共有する具体例とする。
Page の公開 API は `TravelPlanContentForm.isValid(form)` に残し、Form companion は
`TravelPlanContentFormValidation.isValid(form)` へ薄く委譲する。常に専用 Validation file を分離する
強制ルールにはしない。判定は pure / non-mutating とし、Execution lifecycle や Save permission を含めない。

Validation は Create / Edit に共通する入力 field の構造だけを受け取る。runtime dependency は
Form → Validation の一方向とし、Validation → Form companion の呼び戻しで cycle を作らない。

この例では responsibility を次のように分ける。

- `support/DateTime/DateTimes.isValidYmd`: 固定幅の実在する年月日を検査する汎用 utility。
  default は `YYYY-MM-DD`、対応形式は `YmdFormat` が所有し、Form や日付間の順序を知らない。
- `TravelPlanContentFormValidation`: 必須の出発日の実在性と、帰着日を指定した場合の実在性・`startDate <= endDate`、他 field の content validity。
  HTTP Request Schema を参照せず、server-authoritative business rule の代替にしない。
- `TravelPlanContentForm.orderDates`: 両日付が有効で逆順のときだけ交換した新しい Form を返す。
  元の Form と他 field を変更せず、不要なら元の参照を返す。Form 全体の validity は前提にしない。
- Page: 両 date input の `change` で、通常の `v-model` 更新後の Form に調整を明示適用する。
  `fromPlan` / `isValid` / `toInput` や Form 全体の watch に暗黙の swap を入れない。

この input adjustment と Save policy は TravelPlan Edit の具体要件であり、他の Form へ一律適用しない。

Validation は「何が invalid か」を判定する。

Form-local な `touched` / `dirty` / error 表示 timing 等の editing lifecycle は、通常、その Form を reactive に適応する Presenter / Form adapter、または scope が Component 内だけなら Component-local state が所有する。

それらが複数 consumer で共有される独立した identity / lifecycle / sharing semantics を持つ state concept として成立した場合のみ、Presentation State へ分離する。

Server / UseCase から返る validation failure を Presentation validation で再判定しない。必要に応じて UiError や Form error representation へ変換する。

## 8. Meaning of useXxx / useAsXxx

`useXxx` / `useAsXxx` は concept 自体ではない。

> `useXxx` は、先に定義された `Xxx` capability / model / state / dependency を現在の Vue/Nuxt context で利用可能にする accessor / adapter。
>
> `useAsXxx` は、別 representation / reactive source を `Xxx` として UI から扱えるよう適応することを名前で明示する。

`useXxx` / `useAsXxx` だけが存在し、対応する `Xxx` の意味を説明できない状態を避ける。

例:

```text
useAsTravelPlanContentForm
→ Query / Domain representation を reactive TravelPlanContentForm へ適応する Presenter

useTravelPlanComparisonState
→ 独立した TravelPlanComparisonState が実際に存在する場合の accessor

useAppShellStore
→ application-wide AppShell state の accessor

provider-owned useXxxRepository
→ provider が所有する DI 済み shared Repository instance への accessor

useXxxUseCase
→ provider-scoped dependency を取得し、stateless な Application Operation を都度 compose
```

単純な pure factory / constructor なら `useXxx` ではなく `createXxx` または concept-owned operation を使う。

`useAsXxx` が reactive lifecycle を持っていても、それだけを理由に `states/` へ置かない。何へ適応する API なのかという semantic responsibility を placement の基準にする。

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

Execution が所有する state を、同じ意味の Presentation state として mirror しない。

```text
data
error
status
isPending
```

例えば `execution.error` の Error object 自体を別 `ref` へ複製して source of truth を二重化しない。

一方、Presentation が実際に必要とする別の UI meaning へ projection することは許可する。

```text
Execution Error
→ UiError
→ feedback message / alert state

Query Data
→ Presenter
→ Form / selection / UI-purpose ViewModel
```

この場合、feedback message、Form、selection 等は Execution State の duplicate ではなく purpose-specific Presentation state である。

Query の `onDataUpdated` は current runtime の data synchronization / Presentation adaptation に利用できる。Command の `onSuccess` と両 watcher の `onFailure` は imperative reaction / Presentation projection に利用できる。browser-only operation は callback 側で runtime guard を行う。

独立した UI lifecycle を持つ `errorMessage` が必要な場合は `ref` を用意し、
`query.watch()` / `command.watch()` の `onFailure(error)` が渡す `error.userMessage` を設定する。
Page / Widget の computed で Execution Error に `UiError.from()` を繰り返し適用しない。
再試行開始・data 更新時のメッセージ解除は、その UI の lifecycle に合わせて所有する。
複数 Query の failure を表示する場合、一方の data 更新だけで他方の failure を隠さない。

現在の TravelPlanner は Query / Command 双方の `watch.onFailure` から `Toast.error(error)` を
呼び、単なる最新 Error 文言の転記や事前 clear のための ref を持たない。Query の取得不能は
`isError` / `hasData` から Inline に表示し、Form の未保存入力・選択は別の state として保つ。
Query の `onDataUpdated` は Form synchronization 等に使い、未使用の外部 refresh を想定した
Error 文言消去には使わない。表示を消すためだけに `Query.clear()` を呼ばない。

Browser-only Toast は callback で runtime guard する。SSR でも取得不能の Inline を描画し、
client hydration では同じ watcher の初期観測から一件の Error Toast を通知できる。
通知 state / 重複排除を独自に追加せず、各 Command invocation の failure を通知する。
`errorMessage` の Execution API は未採用であり、この UI Policy を理由に追加しない。

TravelPlanner の Query 再取得は `QueryExecution.refresh()` を入口とする。
Plan 一覧・Place 一覧・詳細は、右上の共通更新アイコンを平常時の手動更新と取得失敗時の再試行に使う。
詳細は一つの Plan Query から Content と Visit[] を同時更新し、Visits Component に別の常設更新を置かない。
Home / Create / Edit の常設更新は置かず、Home ではプレビューの局所 Retry、Create / Edit では入力を保持する Place Retry を用意する。
編集中の Plan を手動で再取得して Form を上書きしない。
Detail の Place Query と Visit Commands は Page / PageModel が所有する。Visits Component の追加候補 Retry Action は Place Query のみ、Visit 成功後の同期は Plan Query のみを
再取得する。登録済み Visit は Find の nested Place から表示し、候補 Query failure でも削除を維持する。追加は両 Query の成功を要する。Visit 成功後の必須同期は pending guard で捨てず Nuxt の dedupe `cancel` に旧 GET を委ねる。
`refreshNuxtData` / `app:data:refresh` を TravelPlanner の通常動線に使わず、将来の例外は
対象 key・発火元・Form への影響を明示する。Nuxt / Execution の能力自体は禁止・変更しない。

Execution State から template / computed で直接導出できるだけの loading / status 等を watcher で別 state に複製しない。

## 13. UI feedback

Domain / 機能に依存しない汎用 Part は `app/ui/parts/`、親 Page / Widget の画面領域を表す
Component は `app/ui/components/` が所有する。分類の詳細は [UI Composition Units](../architecture/10-ui-composition-units.md) に従う。
すべての名前への `App` prefix を必須にしない。現在の button は `Button.vue` / `ButtonVariant.ts`、CSS は `.ui-button` とする。

Loading は `QueryExecution.isPending` / `CommandExecution.isPending` から declarative に導出し、
`LoadingOverlay.active` へ渡す。この Part は Execution の具体型、UseCase、cancellation、
request ordering、多重実行 policy を知らない。範囲は Query / Command の分類ではなく、
処理中に操作を止める必要がある UI 範囲で決める。初回取得は Inline / Skeleton、
領域の再取得は Local、Form 保存は Full-screen を積極的に検討してよい。

`LoadingOverlay` の default slot が対象領域。Local は slot を `inert` にして pointer / keyboard /
focus を抑止し、領域外は操作できる。`below-header` は対象 slot を `inert` にした上で、Layout が
提供する Header 下端から viewport 下端まで覆う。Header の操作と利用者が移動した Focus を維持する。
Full-screen は native `dialog.showModal()` の top layer と
document の inert semantics を利用する。Tab / Escape で解除せず、CSS で document scroll を止める。
inactive / unmount で dialog を終了する。`canEdit` / `canSave`、直接 submit の guard、Button の
`busy` は Overlay と独立して保持する。独立 spinner の利用要件がなければ分離しない。

TravelPlanner は Home の一覧データ依存領域に局所表示を使い、全一覧 Link・新規作成の入口・document scroll を利用可能に保つ。
他 Page の単独取得では `below-header` を使い、Header と Toast の操作を保ったまま本文と document scroll を抑止する。
画面を離れると操作の継続を妨げる変更では `full-screen` を優先する。その変更が開始する必須再取得や
保存後の遷移も Page / PageModel が同じ範囲として管理する。扱う LoadingOverlay は対象 Page に一つとする。

操作可否は、その workflow を所有する Page / Widget が `canSave` / `canRefreshPlaces` 等の
意味を持つ computed として一度定義する。template は `:disabled="!canSave"`、handler は
`if (!canSave.value) return` のように同じ判定を参照し、同じ条件式を別々に記述しない。
`disabled` は利用者へ操作不可を示し、handler guard は DOM 更新前の再呼び出しや
直接 submit 等でも操作を開始しないために保持する。単純な field 入力のすべてへ
機械的に guard を追加することは要求しない。

入力・保存・再取得の条件は区別する。例えば Place の入力は取得成功を要するが、再取得は
失敗状態でも許可する。子 Widget へ委譲するときも、この二つを別の可否として渡す。
項目の削除等、対象によって条件が変わる場合は `canRemoveVisit(placeId)` のような
predicate を template と handler で共有する。`busy` は処理中の表示も担うため、
明示的な操作可否と併用してよい。これは UI の実行方針であり、CommandExecution 全体の
多重実行を禁止したり Server の競合制御を代替したりするものではない。

Toast は Page / PageModel / Widget が Command completion / Query failure から追加する imperative
UI reaction。Application / Infrastructure / Execution / Context Presenter 内で直接操作しない。
Error 通知は watcher が渡す `UiError` を利用し、データ不在の Query failure は Inline / Retry でも示す。
Command success と後続 Query refresh failure は別の outcome とする。

Global Toast は app-wide の表示 lifetime を意味し、自前 Store を要求しない。
現在は `app/ui/support/feedback/Toast` の薄い UI adapter を通して `vue3-toastify` を利用し、
library が identity / timer / rendering を所有する。Domain / UI 非依存の `app/support/` や `app/framework/` には置かず、
独自 reactive state と library state を二重管理しない。
`app/plugins/toast.client.ts` が `createToastAdapter` を app 初期化時に一度だけ呼んで登録し、library 自身が body に
通知を描画する。自前 Host や root の ToastContainer は追加しない。SSR の未登録は stateless no-op とし、
新しい browser app の初期化と app unmount で以前の通知を終了する。Page unmount では終了しない。

`Toast` interface と same-name companion object が UI-facing contract / registration / acquisition を
所有する。`Toast.use()` は setup 等の有効な injection context で取得し、completion callback は
取得済み API を利用する。登録済みなら SSR / client とも current app の adapter 自体を返す。
未登録なら SSR だけ DOM / library import のない stateless no-op を返し、client では
`Error('Toast provider is not registered in the client app.')` を投げる。これは app の構成不備であり、
`AppError` hierarchy へ追加しない。`inject(key, undefined)` で正常な SSR の未登録 warning を抑えるが、
有効な injection context 外の利用は隠蔽しない。旧名 `ToastNotifications` の恒久 alias は公開しない。

`app/ui/support/feedback/createToastAdapter.ts` は `vue3-toastify` を `Toast` contract へ適応する生成・初期化を
所有する。既存 library state の終了、`app.use` と `app.onUnmount` による app lifecycle への接続を伴う。
この browser-only factory を `Toast.use()` から呼ばず、API の取得で library を再初期化しない。
通知ごとの設定 `ToastNotificationOptions` と `ui/support/feedback/` の ownership は維持する。

標準は success が2500msで自動消去、error は自動消去なし。両方で Close Button と本文 click による終了を有効にする。
通知ごとの `autoClose: false` は自動消去なし、正の有限値は指定時間（ms）を使い、0以下 / 非有限値は自動消去なしとする。
Hover / window focus loss では library の timer を停止する。表示件数の制限を設けず、
`limit` は指定しない。件数による Queue 待機や押し出しは行わず、新しい通知を上へ追加する。
同じ type / message でも呼び出しごとに独立した通知を追加し、
2 回の Command completion を文言の一致だけで 1 件へまとめない。
通知領域の高さは viewport 内に収め、縦スクロールで古い通知も直接閲覧・個別 Close できるようにする。
独自の重複排除・件数管理は追加しない。画面の占有等の UX 問題が実際に生じた時点で再検討する。
SPA navigation では維持し、full reload では復元しない。
Page 破棄後に Command が完了した場合の通知保証、Modal identity、reload 後の outcome recovery
は今回の保証対象にせず、PR #27 の Planned な論点を確定仕様へ昇格させない。

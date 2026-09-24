# Presentation Rules for Coding Agents

この文書は、Context Presentation と App UI coordination の責務を分けるための規約である。

## 1. Presentation ownership

Context-specific な UI representation / editing meaning は Context の `presentation/` が所有する。

必要に応じて次のような purpose-oriented directory を使用する。

```text
contexts/.../presentation/
├─ presenters/
├─ view-models/
├─ forms/
└─ converters/
```

Directory を先に固定して空の Architecture Framework を作らない。実際の Vertical Slice で必要になった責務だけ導入する。

## 2. Presenter

Presenter は UseCase Output / Domain Object / Application Value を read-only な表示用 ViewModel へ変換する pure transformation を基本とする。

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
TravelPlanPresenter
TravelPlanErrorPresenter
```

## 3. ViewModel and Form

ViewModel / Form は Entity-oriented ではなく UI purpose-oriented naming を使用する。

例:

```text
TravelPlanOverview
TravelPlanForm
UserEditForm
UserListItem
UserSearchResult
```

単純な ViewModel / Form は plain object を default とする。

単純な生成・標準変換だけのために class を要求しない。

TypeScript の type/value namespace を利用した same-name companion object を使用してよい。

```ts
export type TravelPlanForm = {
  id: string
  title: string
}

export const TravelPlanForm = {
  new(): TravelPlanForm {
    return {
      id: '',
      title: '',
    }
  },
}
```

Class は禁止しない。Construction control、複数 field にまたがる invariant、model-specific behavior、immutable update 等を encapsulate する必要がある場合に選択する。

## 4. Form conversion

UseCase Output / Domain Object と Form の変換は Presentation Boundary の責務。

変換がその Form にとって standard かつ一意なら、same-name companion object の concept-owned operation を第一選択にできる。

```text
TravelPlanForm.fromXxx(...)
TravelPlanForm.toXxx(...)
```

次の場合は `presentation/converters/` への分離を検討する。

```text
multiple source / destination representations
multiple conversion policies
large conversion logic
UseCase-specific dependency growth
external dependency required by conversion
```

Form conversion を Presenter に混ぜない。

## 5. Reactive Form adapter

Form model と、その Form を Vue reactive editing state として扱う adapter は、`presentation/forms/` に co-locate する。

例:

```text
presentation/forms/
├─ TravelPlanForm.ts
└─ useTravelPlanForm.ts
```

`useTravelPlanForm` は draft / dirty / reset / snapshot 等を所有できる。

一方で次を所有しない。

```text
UseCase execution
Repository / HTTP
page navigation
toast / notification
multiple Execution workflow
```

これらは PageModel 等、より上位の UI coordination responsibility とする。

## 6. Meaning of useXxx

`useXxx` は concept 自体ではない。

> `useXxx` は、先に定義された `Xxx` capability / model / state を、現在の Vue/Nuxt context で利用可能にする accessor または reactive adapter。

`useXxx` だけが存在し、対応する `Xxx` の意味を説明できない状態を避ける。

例:

```text
useTravelPlanForm
→ TravelPlanForm の reactive adapter

useAppShellStore
→ application-wide AppShell state の accessor

provider-owned useXxx
→ provider が所有する DI 済み instance への accessor
```

単純な pure factory / constructor なら `useXxx` ではなく `createXxx` または concept-owned operation を使う。

## 7. PageModel

PageModel は concrete page が必要とする複数責務を composition する UI coordination boundary。

ただし PageModel は Nuxt Page ごとの必須 abstraction ではない。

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

### 7.1 Placement

PageModel は専用の top-level / shared `page-models/` directory に集約しない。

Configured Nuxt pages directory（この Repository では `app/ui/pages/`）内で、対応する Nuxt page file の近くへ colocate する。

```text
app/ui/pages/
├─ index.vue
├─ useIndexPageModel.ts
└─ user/
   ├─ index.vue
   ├─ useUserIndexPageModel.ts
   ├─ details/
   │  ├─ [id].vue
   │  └─ useUserDetailPageModel.ts
   └─ edit/
      ├─ [id].vue
      └─ useUserEditPageModel.ts
```

PageModel は page-specific であり、その page の route / information architecture に ownership を持つため、page と同じ directory に置く。

Application 自体が Travel Planner で root page がその main page なら、PageModel の名前空間を作る目的だけで `pages/travel-planner/` を追加しない。

```text
app/ui/pages/index.vue
→ useIndexPageModel
```

`app/ui/pages/travel-planner/` を作るのは、実際の route / information architecture 上 `travel-planner` という section が存在する場合。

### 7.2 Naming

PageModel は route / filesystem structure と UI purpose を基本に命名する。

```text
app/ui/pages/index.vue
→ useIndexPageModel

app/ui/pages/travel-planner/index.vue
→ useTravelPlannerIndexPageModel

app/ui/pages/user/index.vue
→ useUserIndexPageModel

app/ui/pages/user/details/[id].vue
→ useUserDetailPageModel

app/ui/pages/user/edit/[id].vue
→ useUserEditPageModel
```

Naming rules:

- `index.vue` は `Index` を明示する。例: `pages/user/index.vue → useUserIndexPageModel`。
- Static directory / static filename は、原則として PageModel 名へ反映する。
- Dynamic route parameter は routing mechanism なので、`[id]` → `Id` のように機械的には含めない。
- Route segment が plural / technical wording の場合は、`details` → `Detail` のように UI purpose として自然な semantic name へ正規化してよい。
- 名前を作るためだけに route directory を追加しない。Route structure は URL / information architecture を優先する。

PageModel filename は function-primary module rule に従い、export function と同じ lower camel case を使用する。

## 8. State mechanism vs scope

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

## 9. App-wide stores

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

## 10. Execution state

Execution が所有する state を Presentation で mirror しない。

```text
data
error
failure
status
pending
```

Presentation / PageModel は computed / template から Execution State を参照する。

Watcher は toast、navigation、focus、scroll 等の imperative UI operation に限定する。

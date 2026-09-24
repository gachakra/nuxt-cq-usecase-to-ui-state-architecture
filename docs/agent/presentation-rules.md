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

Form を Vue reactive editing state として扱う必要がある場合は、purpose-oriented な adapter を Form responsibility の近くに置く。

例:

```text
presentation/forms/
├─ TravelPlanForm.ts      # view-models/ に置く設計でもよい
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

Page-specific coordination は `app/ui/page-models/` が所有する。

PageModel は concrete page が必要とする複数責務を composition する UI coordination boundary。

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

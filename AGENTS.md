# Repository Agent Instructions

このファイルは、この Repository で作業する Coding Agent が常に守る実行規約を定義する。

詳細規約:

- Architecture / boundary / CQ / Error: `docs/agent/architecture-rules.md`
- Framework ownership / placement: `docs/agent/framework-rules.md`
- Presentation / Form / ViewModel / PageModel / State scope: `docs/agent/presentation-rules.md`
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
- `stores/`: 特定 Context に自然に所有されない application-wide shared reactive state。Store は semantic role であり、Pinia / `useState` 等の実装方式を意味しない。SSR server 上では request / Nuxt app instance 間で隔離し、client hydration 後は current app instance の lifetime で共有する。

「複数 Context から使う」だけを理由に `framework/` へ移動しない。

## Presentation ownership

Context-specific Presentation の詳細は `docs/agent/presentation-rules.md` を参照する。

- Presenter は UseCase Output / Domain Object から read-only な表示用 ViewModel への pure transformation を基本とする。
- `XxxForm` は UI-purpose ViewModel の一種であり、canonical placement は `presentation/view-models/` とする。Form 専用の `forms/` umbrella directory は作らない。
- Context Presentation に属する named reactive identity / lifecycle contract が必要な場合のみ `presentation/states/` を導入する。単に `ref` / `reactive` を使うことは導入理由にしない。
- `options/` / `validations/` / `converters/` は独立した policy / conversion responsibility が生じた場合のみ導入し、単純かつ一意な operation は ViewModel / Form の same-name companion object を優先する。
- `useXxx` は、それ自体を concept にせず、先に意味が定義された `Xxx` への Vue/Nuxt accessor / reactive adapter として扱う。
- PageModel は Nuxt Page ごとの必須 abstraction ではない。Page が Execution / Context Presentation API を直接 declarative に composition して十分読みやすい場合は作らない。複数 Execution、Form、refresh、navigation、notification 等の page-specific orchestration が実際に生じ、Page から分離する意味が出た時点で導入する。導入時は configured Nuxt pages directory（この Repository では `app/ui/pages/`）内の対応 page file の近くへ colocate し、専用の `page-models/` 集約 directory は作らない。将来必要になりそうという理由だけで先回りして作らない。
- Context 内で完結する state は Context Presentation に残し、Application-wide shared state のみ `app/stores/` の候補とする。
- `ref` / `reactive` / `useState` / Pinia / provide-inject 等の mechanism は隠蔽してよいが、local / provider / request / application-wide という scope / lifetime は observable contract として明示する。
- SSR で request 間共有され得る module-scope mutable reactive state を作らない。
- Execution が既に所有する `data` / `error` / `status` / `pending` 等は Presentation state として複製しない。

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

## Persisted Draft modeling

この Repository で server-side に永続化し、再開 / autosave / retention / ownership 等の独立 lifecycle を持つ作業途中データは、Entity の単なる `Draft` status ではなく purpose を持つ WIP snapshot として扱う。

- 曖昧な裸の `Draft` を避け、作成途中なら `XxxCreationDraft`、既存 Entity の編集途中なら `XxxEditDraft` のように目的を名前へ含める。
- 画面内だけの未保存入力は Domain Draft にせず、Presentation の `XxxForm` として扱う。
- `XxxCreationDraftId` と登録後の `XxxId` は別 identity。register は Draft の status 変更ではなく、新しい Entity を成立させる Application Operation とする。
- register は atomic / idempotent に設計し、同じ Draft から複数 Entity を生成しない。成功後も `DraftId → EntityId` を追跡できる durable correlation を保持する。
- Persisted EditDraft を apply する場合は、必要に応じて base version / revision を保持し、競合検出・merge / reject policy を明示する。
- Registration / Publication / Editing Draft / Revision 等の異なる axis を一つの status enum に押し込まない。同じ identity / invariant / lifecycle 上の相互排他的 state である場合のみ単一 status として扱う。
- 別 table は必須 Architecture Rule ではない。Domain 上の identity / lifecycle / invariant / transaction boundary を先に決め、storage mapping は Infrastructure が選択する。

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
- Client-side Context Infrastructure が利用する Request / Response Schema は、その Context の `infrastructure/schemas/` に置く。
- generic Zod helper は `support/` に置ける。
- Architecture-wide transport protocol は、複数 Context で共通 contract が実証された場合のみ `framework/transport/` への抽出を検討する。先に作らない。
- Nitro server ingress / egress schema は server boundary が所有する。Client Context の `infrastructure/schemas/` を server から直接 import して共有しない。
- Client / Server 間で schema 自体を共有する場合は、neutral cross-runtime contract module として明示的に設計判断する。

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
- `defineProps` / `defineEmits` / `defineExpose` / `withDefaults` 等の Vue `<script setup>` compiler macro は import しない。
- type-only dependency は `import type` を使用する。
- 巨大な Barrel File で Dependency Origin を隠さない。

## Composable placement

`app/composables/` は使用しない。

Vue composable 自体を禁止するわけではない。`useXxx()` のような Composition API-based function は、Composable であることではなく Architecture 上の responsibility / ownership に基づいて配置する。

例:

```text
contexts/.../presentation/states/useTravelPlanEditState.ts
app/stores/useAppShellStore.ts
app/framework/cq-execution/...
app/support/...
```

理由:

- `composable` は architectural responsibility ではなく implementation form を表す語で、意味が広すぎる。
- reusable function への切り出しは通常の module design として自明であり、専用の top-level category を必要としない。
- generic `composables/` は Domain / Presentation / Framework / Store / Support の ownership を曖昧にし、dependency boundary を bypass する dumping ground になりやすい。
- Nuxt の `composables/` convention は auto-import と結びつきやすく、この Repository の explicit import policy と合わない。
- concrete state-management mechanism は purpose-oriented API の内部へ隠す。ただし state scope / identity / lifetime は observable semantics なので API contract として明示する。

## Files

- class / interface / type / concept companion object が Primary Export なら PascalCase filename とし、Primary Export 名と一致させる。
- function が Primary Export なら lower camel case filename とし、export function 名と一致させる。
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

### Migration policy

Target layout と legacy layout を同一 mechanism 内で混在させない。

- Placement 変更だけが目的でない小さな fix は、migration が scope 外なら legacy path 内で完結してよい。
- Legacy mechanism へ新しい architecture member を追加する場合は、可能ならその mechanism を coherent unit として先に target layout へ移す。
- Task scope 上 migration できない場合は legacy path に留め、target path 側へ同一 mechanism の parallel implementation を作らない。
- Migration を開始した場合は、同一 mechanism の files と imports を同じ change でまとめて移し、旧 path と新 path を split-brain 状態にしない。
- `cq-execution` は Query / Command / shared / UseCase contracts を含む framework module 全体を migration unit とする。

## Source readability

- minimum line count より Human Readability を優先する。
- semantic に異なる declaration / processing step の間には空行を入れる。
- named class / interface declaration が複数 member を持つなど compact でなくなる場合は、opening brace と最初の member の間に空行を入れる。単一 member の very small declaration では省略してよい。
- function declaration / method / constructor が複数 statement / declaration / processing phase を持つなど compact でなくなる場合は、opening brace と最初の statement の間に空行を入れる。単一 statement の very small body では省略してよい。
- opening spacing は固定の line count threshold ではなく scanability を基準に判断する。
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

## GitHub review operations

Pull request review を GitHub へ投稿・編集する場合は、Repository の `.github/workflows/cdx-review.yml` を使用し、`gachakra-cdx-review[bot]` identity から操作する。

- Coding Agent / Codex は `CDX_REVIEW_PRIVATE_KEY` を直接扱わない。
- GitHub App private key を prompt、comment、log、artifact、repository file に出力しない。
- Review 作成時に渡すのは対象 Pull Request number と review body のみとする。
- Review workflow の作成 dispatch には `bash scripts/cdx-review.sh <PR_NUMBER> "<REVIEW_BODY>"` を使用する。
- 既存 review を編集する場合は `bash scripts/cdx-review.sh <PR_NUMBER> --review-id <REVIEW_ID> "<REVIEW_BODY>"` を使用する。
- 複数行の review body は stdin から helper へ渡してよい。
- Review 編集は `gachakra-cdx-review[bot]` が所有する review に限る。workflow は更新前に owner を検証し、他 identity の review は編集しない。
- helper が GitHub CLI の未認証・権限不足等で dispatch できない場合、別 identity で直接 review を投稿・編集して迂回しない。失敗理由を報告する。
- 現在の review workflow は `COMMENT` review の作成と本文編集のみを許可する。
- `APPROVE` / `REQUEST_CHANGES` を自動化する場合は、別途明示的な設計判断と workflow 変更を行う。


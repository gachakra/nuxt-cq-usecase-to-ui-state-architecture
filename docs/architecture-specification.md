# Architecture Specification

## Goal

この Repository は Nuxt 4 / Vue 3 / TypeScript を使い、一般的な layer-first 構成ではなく、意味と責務の ownership を先に表現する。

設計の背景と3つの主要な動機は [Architecture Motivation](architecture-motivation.md) を参照する。

中心となる接続は次である。

```text
Communication / Transport (通信 / 外部とのデータのやり取り)
        ↓
UseCases (取得・状態変更を行うアプリケーション処理)
        ↓
Reactive Execution State (取得データ・通信や処理のエラー・実行状態)
        ↓
Declarative UI (状態に応じて表示を決める UI)
```

> 然るべき場所で然るべきことを行い、それらを UI と淀みなく接続する。

## Semantic boundaries

最上位の Domain Boundary は Context とする。

```text
Context
(同じ意味・概念を共有する業務や機能を、ひとつの領域としてまとめる境界)

├─ kernel/
│  └─ Kernel
│     (Context 内で、それ以上意味のある単位へ分けにくい中核)
├─ capabilities/
│  └─ Capability
│     (複数 Kernel を組み合わせて成立する能力)
└─ shared/
```

- `Capability → Kernel` は許可する。
- `Kernel → Capability` は禁止する。
- Kernel / Capability は Clean Architecture の Layer 名ではない。
- Kernel / Capability は必要に応じて `providers/`、`usecases/`、`domain/`、`infrastructure/`、`presentation/` を持つ。
- Domain は、その機能の概念的な核となる業務上の意味・データ・ルールを所有する。
- 責務が存在しない directory / abstraction を scaffold として先に作らない。

## Communication and transport boundary

UI から HTTP endpoint、Request / Response DTO、transport schema、parsing 等を分離する。

```text
UI (画面)
→ UseCase (取得・更新など画面から呼び出す処理)
→ Domain / Repository Boundary (業務上の意味と通信・保存処理の境界)
→ Infrastructure (HTTP 通信や外部サービスとの接続処理)
→ Communication / Transport (通信 / 外部とのデータのやり取り)
```

Repository を導入する場合は、業務側から通信や保存方法の詳細を隠す consumer-owned boundary とする。

Infrastructure では `useFetch` / `useAsyncData` を使用せず、`$fetch` / `$api` 等の Promise-based I/O を使用する。

HTTP Request / Response の transport boundary では Zod Schema を使用し、Domain Object や UI ViewModel をそのまま HTTP DTO として扱わない。

## CQ execution

Query (データ取得) と Command (作成・更新・削除などの状態変更) は UseCase level で分離する。

### Query

```text
QueryUseCase (データ取得の UseCase)
→ createQueryExecution
→ Nuxt AsyncData
→ Reactive Execution State (取得データ・通信や処理のエラー・実行状態)
```

Query は read-oriented lifecycle を持ち、keyed reuse、SSR、hydration、dedupe、refresh / revalidation と自然に結びつく。

### Command

```text
CommandUseCase (状態変更の UseCase)
→ createCommandExecution
→ Custom CommandExecution
→ Reactive Execution State (処理結果・通信や処理のエラー・実行状態)
```

Command は invocation 自体に意味がある operation-oriented lifecycle を持つ。過去 result の reuse によって状態変更そのものが省略されてはならないため、AsyncData を流用しない。

Query / Command は backing mechanism を同一化しない。一方、UI へ公開する vocabulary は可能な範囲で揃える。

```text
data     # Result Data (取得データ / 処理結果)
error    # Communication / Application Error (通信・処理エラー)
status   # Execution Status (実行状態)
pending  # In Progress (実行中かどうか)
execute  # Execute (実行)
clear    # Clear (実行状態のクリア)
refresh  # Refresh (再取得。Query 固有)
```

UI では Execution State を declarative に利用し、Command だけを Page ごとの `try/catch` と ad-hoc loading / error state で管理する形に戻さない。

## Execution watchers

`watchQueryExecution` は Query state の観測、`watchCommandExecution` は各 Command invocation の completion に対する反応を CQ vocabulary で構造化する。

利用例:

```text
Navigation (画面遷移)
Focus (フォーカス)
Scroll (スクロール)
Modal Close (モーダルを閉じる)
Feedback (ユーザーへのメッセージ表示)
Related Query Refresh (関連する取得データの再取得)
Form Synchronization (フォームへのデータ同期)
```

Execution が既に所有する `data` / `error` / `status` / `pending` を、同じ意味の別 state として mirror しない。

一方、Error message、Form、selection 等の purpose-specific Presentation state へ projection することは、独立した UI meaning がある場合に許可する。

## Presentation

Context-specific な UI representation / adaptation / editing meaning は Context の `presentation/` が所有する。

主要な語彙:

```text
Presentation
(UI で必要なデータモデルと、それらへ適応する処理を所有する領域)

Presenter
(Application / Domain 側のデータや状態を、
 UI が扱いやすいデータモデルやリアクティブ状態へ適応する処理)

ViewModel
(画面の用途に合わせたデータモデル。フォームや一覧項目など)

PageModel
(ページ単位の処理をまとめるオーケストレーション)

Widget
(複数の UI 部品を組み合わせた、再利用可能な機能単位)
```

Presenter は pure function に限定しない。`useAsXxxForm` のように Application / Domain / Query 側のデータを reactive Form へ適応し、UI-side lifecycle を扱う処理も Presenter とする。一方、stateless な pure conversion だけで責務が完結する場合は ViewModel companion / Converter を owner とする。

```text
presentation/
├─ presenters/
│  └─ useAsXxxForm.ts
├─ view-models/
│  └─ XxxForm.ts
├─ converters/   # 独立した pure conversion responsibility がある場合のみ
└─ states/       # 独立した state concept がある場合のみ
```

ViewModel に自然に属する standard / unique / pure conversion は、`XxxForm.fromXxx(...)` / `XxxForm.toXxxInput(...)` のように ViewModel 自身が所有してよい。

Pure conversion が独立 responsibility になった場合は `presentation/converters/` へ分離する。

`presentation/states/` は禁止しないが、reactive なものを置く directory ではない。独立した identity / lifecycle / sharing semantics を持つ Presentation State が実際に成立する場合のみ使用する。

例えば Context 固有の navigation selection や複数 UI で共有する interaction state は候補になり得る。一方、application-wide navigation / sidebar / drawer 等は `app/stores/` を検討する。

サーバーから menu / selectable options を取得する場合、取得 lifecycle は QueryExecution が所有する。UI purpose の representation が必要なら ViewModel、そこへの adaptation が必要なら Presenter を検討する。server data であること自体を Presentation State の導入理由にしない。

## UI ownership

Concrete UI は `app/ui/` が所有する。

```text
app/ui/
├─ pages/        # Route 単位の画面
├─ layouts/      # Layout
├─ components/   # より小さな再利用可能 UI 部品
└─ widgets/      # 複数 UI 部品を組み合わせた再利用可能な機能単位
```

PageModel は必須ではない。Page に Execution / Form / refresh / navigation / feedback 等の page-specific orchestration が増え、Page Component から責務を分離する意味が生じた場合のみ導入し、対応する page の近くへ colocate する。

## Errors

Domain / Application / Context Infrastructure で Application Meaning を持つ Application-defined Error の最上位 abstraction は `AppError` とする。`support/` の domain-agnostic technical Error は native `Error` を直接継承してよく、Context-defined Error へ意味変換する際に original failure を `cause` に保持する。

- Error を layer / boundary ごとに意味変換しても original cause / traceability を失わない。
- UseCase は内部 Error を catch し、Concrete UseCaseError が lower-level Error を解釈する。
- Generic な `toUseCaseError()` へ Application semantics を集約しない。
- HTTP boundary を跨ぐ場合は browser-safe payload と `traceId` / `errorId` 等で server-side trace と接続する。
- Presentation boundary では `UiError.from(...)` により UI-safe representation へ変換する。

## Optional abstractions

次は必須 scaffold ではない。

```text
Domain Object (業務上の意味を持つデータや概念)
Repository (通信や保存方法を隠す窓口)
Mapper (通信・保存形式と内部データの変換)
Presenter (UI 用データ・状態への適応)
ViewModel (フォームや一覧項目など画面用途のデータモデル)
Converter (独立した純粋変換)
Presentation State (独立した UI 状態概念)
PageModel (ページ単位の処理をまとめるオーケストレーション)
Widget (複数 UI 部品を組み合わせた再利用可能な機能単位)
Capability (複数 Kernel を組み合わせて成立する能力)
```

Vertical Slice で concrete responsibility が生じた場合のみ導入する。

## Explicit dependency and naming rules

- Nuxt Auto Import に依存せず、Vue / Nuxt / Component / Project Module を明示 import する。
- Import は Dependency Graph を可視化する Architecture Documentation として扱う。
- UseCase は `Subject + Operation + UseCase` の Domain-first naming とし、generic retrieval では `Get` より `Find` を優先する。
- Architecture-defined file は、1つの Named Abstraction が中心なら Primary Export と一致する PascalCase とする。
- Function-primary module は primary function と一致する lower camel case とする。
- Rule は `1 Export 1 File` ではなく、`1 coherent architectural responsibility per file` とする。
- named constant set は原則として `as const` Object + 同名 Literal Union Type を使う。
- concept に自然に属する operation は `Concept.operation()` を優先する。

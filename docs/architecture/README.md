# Architecture（アーキテクチャ）

このディレクトリは、この Repository の **人間向けの現在の Architecture Specification** を領域ごとに整理した入口である。

設計の背景・動機は [`../architecture-motivation.md`](../architecture-motivation.md) を参照する。実装時に Coding Agent が従う運用ルール は `AGENTS.md` と `docs/agent/` が所有する。

文書・既存のASCII構造図は、正確な意味を保てる場合に随時 Mermaid や Markdown Table へ改善する。図表化の原則は [Documentation Rules](../agent/documentation-rules.md) を参照し、図が正式な詳細Contractを置き換えるものとはしない。

```text
Architecture Motivation
→ なぜこの設計を採るか

Architecture Specification（このディレクトリ）
→ 現在の Architecture は何か

AGENTS.md / docs/agent/
→ 実装時に何を守るか

implementation-notes.md
→ 検討履歴・未確定事項・将来候補
```

## Core flow（中心となる流れ）

この Architecture の中心は、Communication / Application Operation と UI を、Query / Command ごとの正しい実行ライフサイクル を保ったまま Reactive State で接続することにある。

```mermaid
flowchart TD
    QUC["QueryUseCase"] --> QEX["createQueryExecution<br/>Nuxt AsyncData-backed QueryExecution"]
    CUC["CommandUseCase"] --> CEX["createCommandExecution<br/>Custom CommandExecution"]
    QUC -.->|"Promise-based Repository I/O"| API["Infrastructure / Transport<br/>Zod DTO boundary"]
    CUC -.->|"Promise-based Repository I/O"| API
    QEX --> QSTATE["Query Reactive Execution State"]
    CEX --> CSTATE["Command Reactive Execution State"]
    QSTATE -->|"computed / template"| UI["Declarative UI"]
    CSTATE -->|"computed / template"| UI
    QSTATE -.->|"watch"| REACT["Imperative UI reaction<br/>toast / navigation / related refresh"]
    CSTATE -.->|"watch"| REACT
```

**図の意味:** 実線は UseCase → Execution → Reactive State → 宣言的UIの適応、破線はUseCase背後の通信とWatcherによる命令的UI操作を表す。 Repository / Infrastructure 通信は必要なUseCaseでのみ利用する任意の接続で、UseCaseがHTTP DTOやTransportを直接所有することは意味しない。**Query と Command は内部実装の仕組みを無理に共通化しない。** UI vocabularyは可能な範囲で揃えるが、Commandの各invocation completionとaggregate pending、QueryのAsyncData semanticsは維持する。

一方、UI から見た語彙 は、意味を歪めない範囲で揃える。

```text
data
error
uiError
uiErrorMessage
status
isIdle
isError
isSuccess
hasData  # Query only: current data snapshot の存在
isPending
pendingCount  # Command only: 未完了 invocation 件数
execute
clear
refresh  # Query only
watch
```

## Reading order（読み進める順序）

1. [Structure and Ownership](01-structure-and-ownership.md)
   - 最上位ディレクトリ、Context / Framework / Support / Store、依存方向
2. [Contexts and Domain](02-contexts-and-domain.md)
   - Kernel / Capability、Domain、Repository、Provider、UseCase の構成
3. [CQ UseCases and Execution](03-cq-usecases-and-execution.md)
   - Query / Command、Execution の実行特性、watcher、SSR / hydration、同一性
4. [Presentation and UI](04-presentation-and-ui.md)
   - Presenter、ViewModel / Form、Converter、Presentation State、PageModel、UI 構成概説
5. [Transport and API Boundary](05-transport-and-api-boundary.md)
   - HTTP、Zod schema、DTO、HttpApiClient、Nitro、SSR での認証情報引き継ぎ
6. [Errors and Traceability](06-errors-and-traceability.md)
   - AppError、UseCaseError、UiError、cause、traceId / errorId
7. [Logging and Observability](07-logging-and-observability.md)
   - 終端境界、ExecutionLogger、Loggers、実行環境 / 出力先方針
8. [Cross-Context Integration](08-cross-context-integration.md)
   - Context 間の組み合わせ、Port / Adapter、Event、Auth、Observability
9. [Coding and Module Conventions](09-coding-and-module-conventions.md)
   - 明示 import、composables 非採用、命名、ファイル責務、ドキュメント
10. [UI Composition Units](10-ui-composition-units.md)
    - Part / Component / Widget / Page、Ownership、分類例、議論の変遷

採用済み API の検討経緯は [CQ Execution Public API](planned/execution-public-api.md) に残す。
現在の契約は [CQ UseCases and Execution](03-cq-usecases-and-execution.md) を参照する。

採用済みの Toast API / Provider 契約の検討経緯は [Toast Feedback API](planned/toast-feedback-api.md) に残す。
現在の契約は [Presentation and UI](04-presentation-and-ui.md#ui-feedbackloading--toast) を参照する。

## Planned specifications（策定予定の仕様）

次は重要な設計テーマだが、まだ 現在の仕様 として確定していない。

横断的な疑問・実装候補・既存議論へのリンクは [Planned Topics Inventory](planned/topics-inventory.md) に集約する。
この一覧は優先順位や採用決定ではなく、個別の Planned 文書と現在の Specification を置き換えない。

- [Kernel / Capability の意味境界と進化パターン](planned/kernel-capability-boundaries-and-evolution.md)
  - Context 内の意味的 Ownership、依存規則、Capability-first / Kernel-first、責務の進化と命名の検討
- [UseCase 契約の配置と Frontend Domain Rule の責務](planned/usecase-contracts-and-frontend-domain-rules.md)
  - CQ の契約と Directory 分割、Application I/O、Domain Model / Policy、Validation と Server Authorization の検討
- [API Value Semantics](planned/api-value-semantics.md)
  - `undefined` / `null` / プロパティなし / `[]` / `''` / `false` 等の 契約上の意味
- [API Schema DSL](planned/api-schema-dsl.md)
  - Zod 上の薄い契約語彙。Value Semantics の確定後に Vertical Slice から抽出する
- [Query Data Mutation](planned/query-data-mutation.md)
  - `QueryExecution.data` の client-side 局所更新を、安全な mutation vocabulary と共通 guard で扱う mechanism 候補
- [Form Editing Lifecycle](planned/form-editing-lifecycle.md)
  - Form / source / validity / operation availability の整理。TravelPlan Edit の検証済み例と、dirty / baseline 等の将来候補を区別する
- [Modal Flow and Cross-Page Toast Lifecycle](planned/modal-flow-and-toast-lifecycle.md)
  - 分岐 Modal、Command の完了と画面遷移・リロード、画面横断 Toast の所有範囲と寿命を検討する

策定予定の文書に書かれた候補を、確定済み Architecture Rule として扱わない。

## Design principles（設計原則）

全領域で次を優先する。

```text
Semantic consistency
Responsibility separation
Explicit dependency
Appropriate structural baseline
Local flexibility
IDE discoverability
Human readability
Vertical Slice validation
```

大枠の 境界 / 責務の所在 は、開発時の迷いを減らせる程度に最初から構造化してよい。その大枠の中では、個々の抽象 を機能ごとの必要性・読みやすさ・責務の明確さに応じて柔軟に選択する。

ミニマルな構成と、責務を細かく分離した構成は別 Architecture ではない。同じ分類体系の中で 責務 の粒度が異なるだけであり、規模が増えても同じ 責務配置 / 依存規則 を使って構造を拡張できることを目指す。

Architecture Framework を先回りで大量実装することは避けるが、最小構成そのものを目的にはしない。Vertical Slice は構造や抽象の選択を実際の Application の処理の流れで検証・調整するために利用し、常に最初の設計手順として強制しない。

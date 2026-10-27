# Repository Agent Instructions

この Repository の Coding Agent が守る、**初期読込用の必須契約と作業別の読込経路**。具体的な責務・例外・手順は、下記の正式 Owner 文書を必要な Operation の**前に実際に読む**。詳細規則を省略・緩和するための短縮ではない。

## 正式規則の優先順位と作業別の必読経路

- [DOC-01] 実装上の Operational Rule は `AGENTS.md` と `docs/agent/` が所有する。`docs/architecture-specification.md` / `docs/architecture-motivation.md` は人間向けの仕様・動機を表し、矛盾時は運用規則を優先して文書を整合させる。古いコードを規則の根拠とせず、依頼外の移行はしない。
- [DOC-02] 作業前に関連する Owner 文書を**実際に読む**。Context / Domain / CQ / Error → `docs/agent/architecture-rules.md`。Framework の配置・**契約・実行機構**（Watcher、SSR / Hydration、Command の重複実行等）→ `docs/agent/framework-rules.md`。Presentation / Form / PageModel / UI State → `docs/agent/presentation-rules.md`。Code / Import / 命名 / Formatting → `docs/agent/coding-rules.md`。Designer UX → `DESIGN.md`。Coordinator の**委譲・レビュー計画・検証・GitHub 操作に先立ち** → `docs/agent/codex-orchestration.md`。GitHub 操作 / PR Stage / Comment / Review → `docs/agent/github-operations.md`。計測 → `docs/agent/codex-metrics.md`。リンクの記載だけでは読了と扱わない。

## Architecture の不変条件

- [ARCH-01] **Imperative CQ UseCases → Reactive Execution State → Declarative UI** を維持する。一般的な Top-level Layer 構造へ独断で置換しない。
- [ARCH-02] Domain の最上位境界は Context。Kernel は irreducible な Core Domain であり Clean Architecture Layer ではない。Capability は複数 Kernel を組み合わせた独立業務目的が必要な場合に導入する。他 Kernel を参照するだけで導入しない。**Capability → Kernel は可、Kernel → Capability は不可**。単一 Kernel Capability / Capability → Capability は標準化しない。
- [ARCH-03] **必要な Kernel → Kernel の Domain Concept 参照は条件付きで許容**し、意味・Ownership・循環を審査する。可能なら ID を優先し、他 Kernel の Provider / Infrastructure / 内部実装に依存しない。
- [ARCH-04] Domain Object、Repository、Mapper、Presenter、PageModel、Draft、Capability を一律に Scaffold しない。責務・Owner が明確なら初期導入も可能。不要な汎用 Framework を先回りしない。
- [ARCH-05] 確定済み Architecture を独断で置換しない。問題がある場合は (1) 問題点 (2) 理由 (3) 代替案 (4) 現 Architecture を維持する実装案を提示する。決定後は正式文書を整合させ、未決論点は Architect に戻す。
- [OWN-01] `contexts/`、`framework/`、`support/`、`stores/`、`ui/` の Owner を混同しない。Framework は `app/framework/cq-execution/` と `error/` を含む Architecture-specific contract/mechanism、Support は Domain 非依存 Utility。Store は State の Owner / Lifetime で決める。
- [OWN-02] Presentation は UseCase より UI 側にあり、ViewModel は UI Purpose で命名する。Form / Presenter / PageModel / 全体 State の Owner と Lifetime を守る。
- [OWN-03] Place / Visit / TravelPlan や Persisted Draft の変更では Context 固有契約を読む。永続化 WIP Draft は独立した ID / Lifecycle を持ち、Entity の Status や画面内 Form と同一視しない。
- [CQ-01] Query と Command の UseCase を分離し、UseCase は命令的で Vue / Nuxt Reactive・Router API を使わない。QueryExecution は Nuxt AsyncData-backed で、公開 Option は `initial` / `lazy` / `deep`（`initial`: `server` / `client` / `manual`）。内部 Nuxt の `server` / `immediate` は派生設定。CommandExecution は独立した Custom Mechanism とし、AsyncData を流用しない。
- [CQ-02] Command は invocation ごとに completion を通知する。`data/error` は最後に完了した結果、`status/pending` は未完了全体の Lifecycle。Pending と Data の共存は正当。`clear()` は表示 State の Reset であり Cancellation / Completion Suppression ではない。過去 Completion を Client Revision で無効化しない。
- [UI-01] Declarative UI は Execution の Data / Loading / Error から導出し、同じ意味の Ref に複製しない。
- [UI-02] Execution Watcher は Imperative UI Reaction 専用。Query の現在値同期・SSR / Hydration と Command の invocation completion の違い、Watcher の Scope / Flush Semantics を維持する。
- [HTTP-01] Infrastructure は Promise-based I/O とし、`useFetch` / `useAsyncData` を使わない。HTTP Request / Response は Zod で検証し、Domain Entity / UI ViewModel を DTO として流用しない。Repository は必須 Scaffold ではない。
- [ERR-01] Application-defined Error の Root は `AppError`。Concrete UseCaseError は Lower Error を意味変換し、Original Cause / Traceability を維持する。Presentation で `UiError` へ変換し、Execution は Error Instance を不要に再生成しない。
- [DESIGN-01] Designer は Markup / Style / Presentation を編集できるが、Application Semantics、UseCase / Execution Lifecycle、Validation の意味を独断変更せず Developer と協議する。

## Coding 規約

- [CODE-01] Nuxt Auto Import に依存せず、Type-only を含む明示 Import を使う。Vue Compiler Macro は例外。UseCase 命名は Domain-first とし、`Find` / `Search` / `List` は意味で選ぶ。
- [CODE-02] `app/composables/` を作らないが Composable 自体は禁止しない。責務 Owner に置き、1 File に coherent responsibility を保持する。命名と Nuxt / Vue Filesystem Convention を優先する。
- [CODE-03] as-const Named Set、Concept.operation()、Readability、意図を説明する比較的厚い JSDoc / TSDoc は詳細 Coding 規約に従う。機械的な空行追加や Tree-shaking 目的だけの関数分離は避ける。
- [CODE-04] Legacy と Target Mechanism を不用意に混在させず、小さな修正のついでに Scope 外の移行を強制しない。

## Agent の独立性・レビュー・GitHub 安全規則

- [AGENT-01] Architect / Developer / Reviewer / Designer は独立に Architecture を評価する。他者を無批判に追認せず、形式的な反論・全会一致も作らない。判断の権利と公開権限は別。
- [REV-01] Reviewer は Review Target、共有 Checkout、Remote Code を変更しない。独立検証用の一時 Clone / 安全な Detached SHA Worktree 内では Test / 生成物を扱える。Sandbox / Approval を迂回しない。
- [REV-02] Coordinator は独立 Reviewer の評価を代筆しない。対象 Scope / SHA / 実際の検証 / 未解決 Blocker / 最終報告・保留報告を区別し、単独 Reviewer Chat の例外を維持する。
- [REV-03] Early Risk Review と最終固定 SHA の検証を分ける。以前の検証を変更後 HEAD へ**無条件に自動転用しない**。Diff・依存・設定・Fixture・環境を確認し、不変の範囲と未確認箇所を記録する場合は根拠付き再利用が可能。ただし旧 SHA の Test を新 SHA で実行済みと報告しない。必要なフル検証に回数上限を設けない。
- [AGENT-02] Tool では先に必要な Metadata を確認し、巨大 Diff / Log は必要な範囲を取得する。打切りを全文確認済みと扱わず、出力抑制より正確性・独立検証を優先する。
- [BRANCH-01] Branch 作成前に正式な GitHub Operation の命名規則を読む。`feature/` / `fix/` / `refactor/` / `chore/` を目的に応じて選び、Documentation 専用 Prefix は必須としない。
- [AUTH-01] Commit / Push は**対象 PR ごとのユーザー明示許可**が必要。他 PR へ持越さず、相談や一般的な実装依頼だけで公開許可としない。
- [AUTH-02] `main` / `master` へ直接 Code Publication しない。GitHub 書き込みは委譲 Role の Bot Helper / Workflow を使い、Task / Ref / SHA Guard を維持する。Coordinator は任意の Bot Identity を持たない。
- [AUTH-03] GitHub App Secret / Token を取得・公開しない。Helper / 権限 / Sandbox が失敗しても個人 Identity や別 Role で迂回しない。
- [PR-01] PR 本文は継続する設計・意図を記し、一時的な進捗・SHA・検証実績は時系列コメントへ記録する。ただし委譲 Reviewer の中間議論は Agent Thread に置いてよい。
- [PR-02] Consultation-only は GitHub Comment / Review を投稿しない。通常 Comment と Review は別操作で Role ごとに所有し、Reviewer の COMMENT は APPROVE / REQUEST_CHANGES ではない。
- [PR-03] 実装・必要な検証が完了し PR HEAD に反映され、Blocker がなければ、許可された Lifecycle 経路で追加確認を求めず Ready 化する。**ユーザーが Draft 維持を指定した場合や Blocker・未公開変更が残る場合は Draft を維持**。Ready は Merge / Approve ではない。
- [PR-04] PR Lifecycle 操作では Task Association と期待 Ref / SHA Guard を守る。汎用 Write、Merge、Base 変更、Approve を追加しない。
- [DOC-02] GitHub への実書き込み・PR lifecycle / comment / review の前には**`docs/agent/github-operations.md` を直接読み**、対象 Task・ユーザーの公開許可・役割別 Helper・Head Ref/SHA・権限・禁止事項を確認する。初期指示に後半の詳細が読み込まれたと仮定しない。
- [METRIC-01] 利用量調査は正式 Metrics 規則に従う。Cached Input は Input の内数、Reasoning Output は Output の内数。5分 Bucket は観測値であり、Token だけから利用枠消費やレビュー品質を断定しない。Private な Raw Session を公開しない。

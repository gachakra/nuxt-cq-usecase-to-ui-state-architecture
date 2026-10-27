# Candidate A: compact root AGENTS.md (English)

> **NOT ACTIVE. REVIEW-ONLY.** This is a proposed replacement text, not an instruction file recognized by Codex. **Do not adopt until all detailed owner documents, especially the proposed `docs/agent/github-operations.md`, exist and have passed independent review.** Source-of-truth precedence stays unchanged.

## Governing precedence and must-read routing

- [DOC-01] For implementation, `AGENTS.md` and `docs/agent/` own operational rules. Human-facing `docs/architecture/` describes the specification and rationale; resolve inconsistencies by the operational rules and reconcile documentation. Do not infer current policy from legacy code or perform unsolicited migrations.
- [DOC-02] Before changing relevant code or making decisions, actually read the owner documents: Context/Domain/CQ/Error → `docs/agent/architecture-rules.md`; framework placement, **contracts or execution behavior** (including watcher, SSR/hydration and Command concurrency) → `docs/agent/framework-rules.md`; Presentation/Form/PageModel/UI state → `docs/agent/presentation-rules.md`; code, imports, naming, formatting → `docs/agent/coding-rules.md`; Designer UX → `DESIGN.md`; Coordinator delegation/review planning → `docs/agent/codex-orchestration.md`; GitHub mutations/PR stages/comments/reviews → **proposed** `docs/agent/github-operations.md`; metrics analysis → `docs/agent/codex-metrics.md`. A link is not evidence that a document was read.

## Architecture invariants

- [ARCH-01] Preserve **Imperative CQ UseCases → Reactive Execution State → Declarative UI**. Do not replace this with a generic layered top-level layout.
- [ARCH-02] Context is the top Domain boundary. Kernel is an irreducible Core Domain, not a Clean Architecture layer. Capability is introduced for an independent business purpose combining multiple Kernels, not merely because one Kernel references another. **Capability → Kernel is allowed; Kernel → Capability is forbidden.** No automatic Capability → Capability or single-Kernel Capability expansion.
- [ARCH-03] Necessary **Kernel → Kernel references to another Kernel's Domain Concepts may be allowed** after reviewing meaning, ownership and cycles. Prefer ID references when suitable; do not depend on another Kernel's Provider, Infrastructure or internals.
- [ARCH-04] Do not mandate Domain Objects, Repository, Mapper, Presenter, PageModel, Draft or Capability scaffolding in every vertical slice. Introduce abstractions when responsibility and ownership justify them, including early when already clear; avoid speculative frameworks.
- [ARCH-05] Do not independently replace the decided architecture. On a problem, report (1) issue (2) reason (3) alternative (4) implementation retaining the architecture. Keep formal docs aligned with approved changes; route unresolved meaning to the Architect.
- [OWN-01] Distinguish `contexts/`, `framework/`, `support/`, `stores/`, `ui/`. Framework owns architecture-specific reusable contracts/mechanisms, including `app/framework/cq-execution/` and `error/`; support is domain-agnostic technical utility, and stores depend on state ownership/lifetime.
- [OWN-02] Presentation is UI-side of UseCase; name ViewModels by UI purpose. Respect Form/Presenter/PageModel ownership and app-wide state lifetime.
- [OWN-03] Read Context-specific contracts before Place/Visit/TravelPlan changes. Persistent work-in-progress Draft has independent identity/lifecycle; it is not an Entity status or an in-memory UI Form.
- [CQ-01] Separate Query and Command UseCases. UseCases are imperative and cannot call Vue/Nuxt reactive/router APIs. Query execution is Nuxt AsyncData-backed; its public options are `initial` / `lazy` / `deep` (`initial` = `server` / `client` / `manual`), while Nuxt's internal `server` / `immediate` settings are derived. Command execution uses an independent custom mechanism, not AsyncData.
- [CQ-02] Each Command invocation yields its own completion. `data/error` reflect the last completed result, `status/pending` aggregate outstanding executions; pending may coexist with data. `clear()` resets displayed state, never cancels pending requests or suppresses their completion. Do not silently invalidate older completions client-side.
- [UI-01] Derive loading/data/error UI from Execution state; never shadow the same state with another ref.
- [UI-02] Use Execution watchers for imperative UI reactions only. Respect Query's current-state/SSR/hydration synchronization and Command's invocation-completion semantics, watcher scope and flush behavior.
- [HTTP-01] Infrastructure uses Promise-based I/O, not `useFetch` or `useAsyncData`. Validate HTTP request and response boundaries with Zod; Domain objects and UI ViewModels are not transport DTOs. Repository is conditional, not mandatory.
- [ERR-01] `AppError` is the application error root. Concrete UseCase errors interpret lower-layer errors and preserve original cause/traceability; Presentation transforms to `UiError`. Execution preserves thrown Error instances.
- [DESIGN-01] Designer may edit markup/style and interaction presentation without silently changing Application semantics, UseCase/Execution lifecycle, or form validation meaning; coordinate such changes with Developer.

## Coding conventions

- [CODE-01] Use explicit imports (including type-only), not Nuxt auto-imports; Vue compiler macros are exempt. Use Domain-first UseCase naming; select `Find`, `Search`, `List` by meaning.
- [CODE-02] No `app/composables/` dumping ground; composables are allowed in semantic owners. Keep one coherent responsibility per file, respect named abstraction filenames and Nuxt/Vue filesystem conventions.
- [CODE-03] Read detailed coding rules for as-const named sets, Concept.operation(), source readability and substantial intent-focused JSDoc/TSDoc; avoid mechanical whitespace or premature tree-shaking refactors.
- [CODE-04] Do not intermix legacy and target mechanisms or execute unrelated migration as part of a small fix.

## Independent agents, review and GitHub safety

- [AGENT-01] Architect, Developer, Reviewer and Designer independently evaluate architecture; do not rubber-stamp other roles or invent disagreement. Role authority and publication rights remain separate.
- [REV-01] Reviewer must not alter the reviewed target, existing shared checkout, or remote code. For independent validation, an isolated temporary clone or safe detached-SHA worktree may contain generated files/tests; never bypass sandbox or authorization restrictions.
- [REV-02] Coordinator never impersonates the independent Reviewer's evaluation. Preserve review scope, SHA, genuine evidence, unresolved blocker, final/hold report and the exception for independent reviewer chats.
- [REV-03] Distinguish early risk review from final fixed-SHA validation. Old validation does not automatically prove a changed HEAD; **evidence can be reused only after examining changed code, dependencies, config, fixtures and environment, documenting unchanged scope and remaining gaps**. Never report old tests as executed on the new SHA. No automatic limit on required tests.
- [AGENT-02] During tool use, inspect relevant metadata before displaying giant diffs/logs; retrieve required details and do not call truncated results verified. Tool output reduction never overrules correctness or independent verification.
- [BRANCH-01] Before branch creation, read the canonical GitHub branch-naming rules. Use intent-based `feature/` / `fix/` / `refactor/` / `chore/` prefixes; a docs-only prefix is not required.
- [AUTH-01] Commit/push requires explicit user permission scoped to the exact PR; consent is not inherited by a different PR and general consultation/implementation does not imply publication permission.
- [AUTH-02] Never publish code directly to `main`/`master`. GitHub writes use the explicitly assigned Developer, Reviewer or Designer Bot helper/workflow, with task/ref/SHA guards. Coordinator has no arbitrary publication identity.
- [AUTH-03] Never access or expose GitHub App private keys/tokens; never bypass a failed helper, insufficient permission or sandbox restriction using a personal identity or another role.
- [PR-01] Keep PR descriptions durable and put transient progress, SHA and validation outcomes in chronological comments, except intermediate delegated reviewer discussions can stay in agent threads.
- [PR-02] Consultation-only does not publish reviews/comments. Review and conversation comments are separate operations; designated role must own posting/editing, and Reviewer COMMENT is not APPROVE/REQUEST_CHANGES.
- [PR-03] When a development task is actually complete, validated, on PR HEAD and unblocked, mark Draft ready using the authorized lifecycle operation without asking for additional confirmation; **keep Draft when the user requests it or blocking/unpublished work remains**. Ready never means approve or merge.
- [PR-04] PR lifecycle needs task association and exact expected ref/SHA guards; do not add arbitrary GitHub write, merge, base change or approval operations.
- [DOC-02] Before any actual GitHub mutation, **read and verify the detailed official operation rules and helper/credential restrictions**; `github-operations.md` must exist and be validated before this candidate can become operational.
- [METRIC-01] Read metrics rules when investigating usage. Cached input is part of input, reasoning output is part of output, 5-minute buckets are observational, and neither token counts nor agent participation imply quota burn or review quality. Never publish raw private session logs.

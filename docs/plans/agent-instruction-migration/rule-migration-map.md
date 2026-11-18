# Agent Instruction Migration: rule-level traceability (design proposal)

**Status: draft / no production instruction changes.** Compare with [PR #71](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/71), including independent [Reviewer](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/71#issuecomment-6438934274) and [Architect](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/71#issuecomment-6438944282) assessments. The source line numbers refer to **PR #71 commit `34e416c` before the P2 insertion**, so the ranges remain unambiguous. The P2 entry was committed as `12f8f81` in #71.

This proposal follows the confirmed architecture. It does **not** authorize deleting existing rules or changing GitHub publication rights. A path marked *proposed* has no official operational status yet.

## Required decisions before replacing root AGENTS.md

1. **Canonical GitHub operation owner:** create `docs/agent/github-operations.md` as a permanent description of existing (not newly granted) PR-scoped publication, identity, lifecycle, review and comment contracts. Until this file is complete and verified against the current `AGENTS.md`, candidate A/B must remain inactive.
2. **Source-of-truth precedence:** `AGENTS.md` and `docs/agent/` remain operational authority; `docs/architecture/` remains human-readable specification / rationale. Do not reverse precedence by moving prose.
3. **Instruction routing:** a concise root must carry non-negotiable safety rules, and a task-dependent must-read map for scope-specific details. `project_doc_max_bytes` applies to the combined instruction chain; splitting into more automatically discovered AGENTS files alone does not eliminate the constraint.
4. **Semantic parity and exceptions:** trace each rule (including permission exemptions and conditional dependencies) from existing source to owner and candidate root. The root does not need every detailed step, but detailed owner must actually retain it and be read before the operation.
5. **Comparison:** A/B contain the same 35 Rule IDs. A's measured UTF-8 byte length is **9622**, B's is **10011**; no model Tokenizer measurement has been performed. Byte count is not quota cost. These are experimental full candidate *texts*, not deployable configuration.

## Rule migration registry

| ID | Original source / span | Canonical owner (proposed where indicated) | Root must preserve | Important exception / guard |
|---|---|---|---|---|
| DOC-01 | AGENTS.md L15–24 | Root + docs/agent/README.md | Operational precedence of AGENTS.md / docs/agent over human-facing specification | Legacy examples are not authority; no unsolicited rewrite |
| DOC-02 | AGENTS.md L1–14; PR #71 P2 12f8f81 | Root task-based must-read map | Read actual scope-specific owner docs before work | Links alone are not evidence of reading; full AGENTS.md may truncate |
| ARCH-01 | AGENTS.md L25–68 | architecture-rules.md §1 | Imperative CQ UseCase → Reactive Execution State → Declarative UI | Kernel/Capability are not Clean Architecture layers |
| ARCH-02 | AGENTS.md L227–244 | architecture-rules.md §3 | Context is highest Domain boundary; Capability → Kernel allowed; Kernel → Capability forbidden | Capabilities require meaningful independent multi-kernel purpose; single-kernel capabilities not default |
| ARCH-03 | AGENTS.md L227–259 | architecture-rules.md §3/3.1 | Required Kernel → Kernel Domain Concept reference is conditional, not categorically prohibited | Prefer ID where meaningful; no Provider/Infrastructure/internal imports; review new dependencies/cycles |
| ARCH-04 | AGENTS.md L129–155 | architecture-rules.md §17/18 | Use vertical slice to justify responsibilities instead of mandatory scaffolding | Early abstraction is allowed when ownership/responsibility is already clear |
| ARCH-05 | AGENTS.md L470–486 | architecture-rules.md §17/18 + codex-orchestration.md | Do not replace architecture unilaterally; present problem, reason, alternative, compatible option | Architect owns unresolved architecture judgment; formal docs follow decided implementation |
| OWN-01 | AGENTS.md L156–176, L211–226, L415–430 | framework-rules.md §2–4/11–13 | Keep Context, framework, support, stores, ui responsibilities separate | framework is architecture contract, not merely reused utility; execution lives framework/cq-execution |
| OWN-02 | AGENTS.md L177–210 | presentation-rules.md §1–13 | Presentation is UI-side of UseCase; ViewModel is UI-purpose-oriented | Presenter/Form/PageModel/store lifetime and UI feedback scope matter |
| OWN-03 | AGENTS.md L245–295 | architecture-rules.md §3.1/10; presentation-rules.md §3.3 | Read specific Context contracts when editing Place/Visit/TravelPlan or persisted draft | Persistent WIP Draft differs from Entity status and in-memory Form; full-update semantics retained |
| CQ-01 | AGENTS.md L69–128, L296–308 | architecture-rules.md §1.5/4–8 | Keep Query and Command operations and execution mechanisms separate | UseCase no Vue/Nuxt reactive APIs; Query Nuxt AsyncData-backed, Command custom; public QueryExecution options are initial/lazy/deep (`initial`: server/client/manual); internal Nuxt `server`/`immediate` settings are derived |
| CQ-02 | AGENTS.md L69–93 | architecture-rules.md §1.5; framework-rules.md §3 | Command completion invocation-specific; state snapshot/lifecycle has aggregate semantics | Pending may coexist with data; clear is not cancellation or completion suppression; no client-side revision drop |
| UI-01 | AGENTS.md L94–128, L198–210 | architecture-rules.md §7–8; presentation-rules.md §12–13 | Derive declarative UI from Execution state | No duplicative loading/data/error state; watch for imperative reaction only |
| UI-02 | AGENTS.md L94–128, L198–210 | framework-rules.md §3; presentation-rules.md §12–13 | Preserve Query/Command watcher and SSR/hydration/command-completion distinction | Watcher semantics include initial sync vs per-invocation events; scope and UI side effects matter |
| HTTP-01 | AGENTS.md L309–322 | architecture-rules.md §11 | Infrastructure Promise I/O; validate HTTP DTO request/response with Zod | No useFetch/useAsyncData in Infrastructure; DTO ≠ Domain Entity/ViewModel; Repository optional |
| ERR-01 | AGENTS.md L376–395 | architecture-rules.md §12–13; framework-rules.md §3.2 | AppError root, UseCase semantic translation and original cause trace | UseCase catches; UiError at Presentation; execution preserves original Error instance |
| CODE-01 | AGENTS.md L323–344 | coding-rules.md §1/5 | Explicit imports and Domain-first naming | Vue compiler macros exception; import type; Find vs Search/List meaning |
| CODE-02 | AGENTS.md L345–375 | coding-rules.md §2–6 | Placement by responsibility and coherent file boundary | No app/composables/ directory, but composables allowed elsewhere; Nuxt filesystem names win |
| CODE-03 | AGENTS.md L396–414, L441–461 | coding-rules.md §7–15 | Read coding style, named constants, concept-owned operations, documentation rules | Thick JSDoc, Japanese comments currently, avoid mechanical whitespace or standalone functions for micro tree-shaking |
| CODE-04 | AGENTS.md L431–440 | architecture-rules.md §16; framework-rules.md | Legacy migration is scoped and deliberate | Do not force unrelated relocations; no target/legacy mixing inside same mechanism |
| BRANCH-01 | AGENTS.md L462–469 | **proposed** github-operations.md | Before branch creation, consult intent-based branch naming rules | `feature/` features, `fix/` bugs, `refactor/` behavior-preserving changes, `chore/` maintenance. Documentation-only branch category is NOT required. |
| AUTH-01 | AGENTS.md L509–540 | proposed github-operations.md (not yet existing) | Commit/push requires explicit user permission per target PR | Permission does not carry to another PR; consult/implementation request alone is not permission |
| AUTH-02 | AGENTS.md L509–540, L594–620 | proposed github-operations.md | No direct main/master code publication; role-specific Bot helper/workflow | Coordinator has no arbitrary Bot identity; task association and SHA/ancestry guard retained |
| AUTH-03 | AGENTS.md L509–540, L621–635 | proposed github-operations.md; codex-github-app-migration.md history | Never expose GitHub App secrets; do not bypass denied helper with other identity | Workflow handles secrets; Developer/Reviewer/Designer publication scope differs |
| PR-01 | AGENTS.md L541–593 | proposed github-operations.md | Keep PR body durable, progress in timeline comments | No temporary status in body; delegated reviewer back-and-forth can remain in thread |
| PR-02 | AGENTS.md L541–571, L621–647 | proposed github-operations.md; codex-orchestration.md | Comments/reviews authored by designated role; consultation-only does not post | COMMENT review only; owner restrictions for edits/deletes; no fabricated approvals |
| PR-03 | AGENTS.md L594–620 | proposed github-operations.md; codex-orchestration.md §Ready | Ready once implementation/verification conditions met; no additional approval needed to stage when allowed | Keep Draft if user requests or blocker/unpublished work persists; Ready ≠ merge/approve |
| PR-04 | AGENTS.md L594–620 | proposed github-operations.md | PR association and expected SHA/ref guard are mandatory | No base rewrite, auto-merge, generic write API, forced state change |
| REV-01 | AGENTS.md L487–495 | codex-orchestration.md §Reviewer read-only | Reviewer does not change reviewed target, shared checkout or remote code | Independent temporary clone/detached SHA validation may write locally; sandbox not bypassed |
| REV-02 | AGENTS.md L636–647 | codex-orchestration.md §Delegated Reviewer | Independent reviewer evaluation is never substituted by coordinator paraphrase | Scope, fixed SHA, unresolved blocker and final/hold report distinction |
| REV-03 | PR #71 codex-orchestration.md L122–132 | codex-orchestration.md §Early/Final | Early review and final-SHA validation are separate phases | Re-use evidence only after comparing diff/deps/config/fixtures/environment and recording limits; never relabel old test as run on new SHA |
| AGENT-01 | AGENTS.md L496–508 | codex-orchestration.md §Roles | Architect, Developer, Reviewer, Designer have independent technical judgment | No forced dissent nor artificial consensus; authority distinct from opinions |
| AGENT-02 | PR #71 codex-orchestration.md L111–121 | codex-orchestration.md §Tool Response | Show metadata first, request diffs/logs as justified | Truncated evidence not fully reviewed; no token/test/tool-call cap |
| DESIGN-01 | AGENTS.md L648–651 | DESIGN.md; presentation-rules.md; codex-orchestration.md | Designer reads DESIGN.md and may modify UI within semantic boundary | No independent changes to Application semantics, Query/Command/validation meaning |
| METRIC-01 | AGENTS.md L662–667; PR #71 codex-metrics.md | codex-metrics.md | Use collector consistently; label input/cached/output and uncertainty | Never equate cached input or 5-minute buckets with quota; no private raw log publication |

## Review of feedback from #71

- **Framework must-read condition:** candidate `DOC-02` covers Framework *contract and execution behavior*, not only file placement. `UI-02` retains watchers/SSR and Command completion rules.
- **Kernel relationships:** `ARCH-02` distinguishes Capability → Kernel permission and Kernel → Capability prohibition. `ARCH-03` expressly permits reviewed Kernel → Kernel *Domain Concept* references, with ID preference and no Provider/Infrastructure/internal dependency.
- **Evidence reuse:** `REV-03` bans **automatic transfer**, permits reasoned reuse after checking diff/deps/config/fixtures/environment, and forbids claiming tests ran on the new SHA when they did not.
- **Both sides of conditions:** `ARCH-04` permits early clear-responsibility abstractions; `PR-03` allows auto-Ready when complete but respects user-required Draft and blockers.
- **Branch naming:** `BRANCH-01` preserves `AGENTS.md` L462–469 and the documentation-only branch prefix exception, with the proposed GitHub operations owner.
- **Query options:** `CQ-01` now names public `initial` / `lazy` / `deep`; Nuxt `server` / `immediate` are derived and not public wrapper options.
- **GitHub publication details:** `AUTH-01..03`, `PR-01..04`, `REV-01..03` are only **routing/root summaries**. They cannot replace the detailed original `AGENTS.md` GitHub operations text until the proposed permanent owner has complete clauses and independent signoff.

## Verification matrix for next implementation phase

| Check | Status | Evidence needed |
|---|---|---|
| Rule ID equality across A/B and registry | **Static check passed** | 35 same IDs in both candidates |
| UTF-8 byte counts | **Static check passed** | Measured on exact candidate strings; see README |
| Model tokens under identical tokenizer | Not run | Same exact tokenizer/model and method; record settings |
| Ownership parity to old AGENTS.md line-by-line | In progress | Check actual owner documents and missing exception text |
| Full GitHub operations migration including helpers | Not begun | No authorization widening, omissions or retired path revival |
| Root / Developer / Reviewer / Designer behavior tests | Not run | Fresh Root + distinct cwd/worktree; task-based document loading |
| New startup instruction limit confirmation | Not run | Real Codex configuration and effective injection measurement |
| Quality and token comparison in real vertical slices | Not run | Same model/effort/tools, task scope, Root+subagents, correctness |
| Reviewer + independent Architect design review | Requested next | Evaluate semantics before considering activation |

**Non-goals:** reducing independent review scope, hard-capping tests, changing Bot identity, deleting source rules without a verified new owner, standardizing an unrelated architecture, or setting token budgets as proxy for quality.

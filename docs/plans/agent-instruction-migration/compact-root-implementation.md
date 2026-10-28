# Compact Root AGENTS.md — implementation and validation

**Base:** [`main@3ac9531d2685f59f094712404be410c0a9ede3cf`](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/commit/3ac9531d2685f59f094712404be410c0a9ede3cf) after #71/#73/#74.
**Validation boundary:** Static migration checks are recorded below. They do not establish fresh-session instruction reading, model token savings, or absence of semantic regressions.

## Decision

- Adopted **Japanese Candidate B**, with production-only corrections for the source precedence, current GitHub Operations owner, coordinator pre-read and direct GitHub mutation pre-read. This follows the primarily Japanese normative instructions, easier clause review and maintenance. The English candidate A remains inactive; its marginally shorter UTF-8 size is **not** established evidence of lower tokens or runtime use.
- Old Root: **670 lines / 67227 UTF-8 bytes**. Implemented compact Root: **52 lines / 10125 UTF-8 bytes**. Savings **57102 bytes (84.9%)**. The Codex instruction chain may include other files and settings, so **this is not a measured model token reduction**.
- The new Root contains **all 35 unique Rule IDs** in [the #73 registry](rule-migration-map.md) and retains the task-based must-read routes. Dynamic behavior and exceptional cases remain governed by each owner below.

## Rule-to-owner trace and preserved edges

| Rule family | Owner / literal path | Required distinction or exception |
|---|---|---|
| DOC-01/02 | `AGENTS.md` + `docs/agent/README.md` | Root provides entry rules and owner lookups; reference links alone do not count as reading |
| ARCH-01..05, CQ-01/02, HTTP-01, ERR-01 | `docs/agent/architecture-rules.md` | Kernel→Kernel Domain Concept is conditional; Kernel→Capability forbidden; Query public `initial/lazy/deep`; Command independent completion; preserve error cause |
| OWN-01, CQ runtime, UI-02 | `docs/agent/framework-rules.md` | SSR/hydration, watchers, overlapping invocations and framework placement trigger actual mandatory read |
| OWN-02/03, UI-01/02 | `docs/agent/presentation-rules.md` | Presentation/UseCase boundary, State derived from Execution, Form vs persisted Draft, imperative UI reactions |
| CODE-01..04 | `docs/agent/coding-rules.md` | Explicit imports, Domain-first naming, coherent files, JSDoc, Composable placement and formatting |
| BRANCH-01, AUTH-01..03, PR-01..04 | `docs/agent/github-operations.md` | Source text of Root Branch L465–472 and GitHub Operations L512–650 from `main@a3de362` copied exactly; new Designer `update-branch` remains a separately defined operation |
| AGENT-01/02, REV-01..03 | `docs/agent/codex-orchestration.md` | Consultation-only, independent reviewer SHA/sandbox, Early vs Final, defensible prior validation reuse and user-requested Draft |
| DESIGN-01 | `DESIGN.md` + `docs/agent/presentation-rules.md` | Visual / template work without unilateral use-case semantics |
| METRIC-01 | `docs/agent/codex-metrics.md` | Cached Input nested in Input, observation limits, do not disclose private session logs |

## Static verifications on generated texts

- Rule IDs: **35 registry = 35 English candidate = 35 deployed Japanese Root** (exact set equality).
- Old GitHub Branch / Operations literal blocks: **present in** `docs/agent/github-operations.md` without textual changes to those blocks.
- Document references: every `docs/agent/*.md` named by the Root exists in the repository.
- Root bytes: **10125**, below an internal 16 KiB static budget. The Codex default `project_doc_max_bytes` is a **combined instruction-chain** limit and may differ by session.
- The inactive header / planned-new-owner language is absent from the deployed Root. A dedicated static regression test is added in `tests/scripts/test_agent_root_instructions.py`.
- **Reviewer P2 (latest follow-up):** The old Root's same-change formal documentation update and Code/Contract/Documentation review requirement now live under `architecture-rules.md` §18. The temporary `docs/plans/` Handoff cleanup / no sole source-of-truth rule now lives under `codex-orchestration.md` §議論・履歴・継続コンテキスト. A regression test checks those specific owners. The **Root text and its 10,125 UTF-8-byte measurement remain unchanged**.

## Still required before declaring operational rollout complete

1. Reviewer: compare Root clauses and edge cases with source Root and owner documents, including security/GitHub permissions and no accidental widening of owner read conditions. Architect: assess responsibilities and source precedence.
2. Open fresh Codex sessions for Coordinator, Developer, Reviewer, Designer and root/nested cwd / Worktree cases. Verify actual *read behavior* for Domain, Query runtime, Designer and GitHub mutation tasks. Record observed instructions, effective settings, limitations.
3. If an identical model Tokenizer is available, compare old and new complete instruction chain for token counts; measure whole-task usage/cost separately. Do not infer quotas from UTF-8 bytes.
4. Fix regressions in this PR before Ready/Merge; Root may not be made permanent on unreviewed static coverage alone.

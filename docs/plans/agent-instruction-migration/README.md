# AGENTS.md migration — candidates and implementation evidence

This directory contains **inactive bilingual candidate artifacts** and the compact-root implementation evidence. The operational instructions remain at root `AGENTS.md` and `docs/agent/`; the candidate files here are not instruction sources. The Japanese candidate informed the active short Root, but neither candidate file is auto-discovered as `AGENTS.md`. See [implementation evidence](compact-root-implementation.md).

- [Rule registry and migration ownership](rule-migration-map.md): line-level pointers from PR #71's known baseline, intended owners, root summary and non-negotiable exceptions. **35 Rule IDs**.
- [English root candidate](AGENTS.en.candidate.md): non-active reference text, **9622 UTF-8 bytes**.
- [Japanese root candidate](AGENTS.ja.candidate.md): same rule set, non-active reference text, **10011 UTF-8 bytes**.

The A/B values are **actual UTF-8 byte counts**, not tokenizer-derived token counts. Reviewers should not claim lower Codex quota use from bytes alone. Root file 32 KiB is not the entire budget: the instruction chain may include other AGENTS files.

### Relationship to PR #71

PR #71 fixes the urgent P2 startup entry into `docs/agent/codex-orchestration.md`. This separate proposal must **not** block that small fix. Both independent Reviewer and Architect accepted the broader direction while requesting explicit Kernel → Kernel exceptions, Framework runtime coverage, validated evidence reuse and a permanent GitHub operation owner.

### Original adoption sequence (historical plan; see implementation evidence for current progress)

1. Have Reviewer and an independent Architect assess these candidates and owner mapping.
2. Create the permanent `docs/agent/github-operations.md` from the **complete** existing operation instructions; validate user authorization, role identity, secrets, lifecycle, task association and SHA guards clause by clause.
3. Reconcile each rule with its detailed owner, including exceptions and old source code paths; assess task-specific Must Read behavior.
4. Compare English/Japanese token lengths using **the same actual tokenizer** if available. Evaluate meaningful correctness/security edge cases, not merely bytes.
5. Only after quality gates, replace root `AGENTS.md` in a separately reviewed implementation PR and remove these planning artifacts when superseded. Preserve the original operational rule ownership.

### Explicit test cases for a future new Codex session

- Branch: preserve `feature/`, `fix/`, `refactor/`, `chore/` and the lack of a mandatory documentation-only prefix.
- Query: public `initial` / `lazy` / `deep` (`initial`: `server` / `client` / `manual`) is distinct from Nuxt internal settings.
- Architecture: Kernel → Kernel `PlaceId` reference is permitted under its conditions, but Kernel → Capability is not.
- Framework: watcher subscription scope / SSR hydration / Command overlap fixes load `framework-rules.md` even without relocation.
- Review: intermediate SHA verification may be reused with evidence and limits, but is never mislabelled as final-SHA execution.
- GitHub: a consultation-only task cannot publish; bot failure cannot be bypassed, and a new PR cannot inherit a past PR's commit/push authorization.
- Ready: complete unblocked implementation becomes Ready through its allowed workflow, but user-requested Draft remains Draft.
- Cwd: Root, role subagents, distinct nested directories and detached worktrees resolve required owner documents in a safe and consistent way.

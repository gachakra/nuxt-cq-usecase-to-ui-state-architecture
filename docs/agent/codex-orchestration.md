# Codex Multi-Agent coordination

The existing Architecture Specification and AGENTS.md are authoritative. The ChatGPT Architect retains the final design/merge judgment. A Codex Coordinator delegates to peer Developer, Reviewer and Designer specialists, reconciles work and reports unresolved issues; it does not silently redefine architecture or receive a separate GitHub writing identity.

## Peer roles

- Developer owns application operations, UseCase/Execution, Domain, Infrastructure, ViewModel/Presenter, Vue behavior and tests. Challenge proposals when justified.
- Reviewer independently evaluates design, correctness, security, errors, concurrency, dependency boundaries, tests, regression and past design rationale; it is not a Developer subordinate.
- Designer evaluates visual hierarchy, semantic HTML, accessibility, responsive layouts and UX; may implement CSS, Vue template/style and presentational components, but must propose Application Semantics changes to Developer.

For material architectural decisions, collect independent first opinions before sharing proposals between specialists. Avoid manufactured objections/consensus. Do not automatically spawn all three roles. Serialize edits to the same Vue SFC. Re-review changed code; escalate material unresolved disagreements to Architect. No autonomous merge.

## Consultation and long-term context

Consultation-only means read-only: no file changes, commits, PRs, GitHub reviews or comments. Route only to requested specialist. Keep prior design PR discussions and formal documentation as historical source of truth. Project custom-agent TOML files persist, but do **not guarantee** long-lived subagent thread continuity across PRs. Verify thread reuse, browser/tool availability, independence and workspace conflicts in the actual Codex client; preserve existing standalone chats until verified.

## Identity, credentials and authorization

Standalone chats retain their declared Bot identity. Coordinator is an explicit, controlled exception: the delegated specialist's named operation must use only that role's dedicated workflow, without arbitrary API calls or switching to a different identity.
- Developer: `gachakra-cdx-develop[bot]`, `cdx-develop.yml` and `scripts/cdx-develop*.sh`. Legacy `gachakra-cdx-dev[bot]` / `cdx-dev*` paths remain temporarily for in-flight PRs.
- Reviewer: `gachakra-cdx-review[bot]`, `cdx-review.yml`, `scripts/cdx-review*.sh`.
- Designer: `gachakra-cdx-design[bot]`, `cdx-design.yml`, `scripts/cdx-design*.sh`, COMMENT-only `cdx-design-review.sh`.

GitHub App private keys stay only in Actions Secrets. Per-PR explicit commit/push authorization remains mandatory. Never fall back to the connected personal account to bypass Bot identity. Named PR operations require branch/head SHA validation; no merge/approve/arbitrary API operations. Close/reopen only when explicitly asked or unambiguously required; Ready for review requires actual readiness. Designer workflow refuses mutation of `.github/`, `.codex/`, `scripts/`, root `AGENTS.md` and `docs/agent/`.

Coordinator final handoff includes actual PR links, commits, tests, UI observations, independent opinions, disagreements, decisions and outstanding Architect questions. See `docs/agent/codex-github-app-migration.md` for setup and migration.

## Evidence-based adoption check

Compare the independent-chat baseline with Coordinator pilot using the optional read-only collector described in `docs/agent/codex-metrics.md`. Neither specialist consults nor Bot publishing should trigger new inference for telemetry. Do not infer review correctness from comment counts, or attribute session tokens to individual PRs without verified linkages.

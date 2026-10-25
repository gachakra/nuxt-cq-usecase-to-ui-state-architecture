# Codex multi-agent effectiveness metrics

## Purpose

Measure the migration to Coordinator + Developer / Reviewer / Designer against the existing independent chat workflow **without manual scorecards or additional model inference**. This collector is a development-operations tool, not an application-layer CQ UseCase, and does not alter production behavior or GitHub Bot workflows.

The script is passive: it reads existing Codex JSONL session files locally and uses authenticated **read-only** GitHub API calls through gh CLI. No OTel server, paid monitoring product, npm package, AI classifier or additional Codex run is required. Parsing files and API access still cost minor CPU, disk and network resources.

## Running it on your Mac

Prerequisites: Node.js >=22, GitHub CLI gh authenticated with read access to the repository, Codex session files accessible to the local user.

~~~sh
node scripts/codex-metrics.mjs --repo-dir "$PWD"
node scripts/codex-metrics.mjs --since 2026-09-01 --limit 30 --json \
  --output .codex-metrics/report.json
node scripts/codex-metrics.mjs --since 2026-09-01 \
  --cutover 2026-11-01 --output .codex-metrics/report.json
node scripts/codex-metrics.mjs --local-only --json
node --test scripts/tests/codex-metrics.test.mjs
~~~

Run periodically, or schedule this same command on your Mac after validating the output. GitHub history is read again each time, so no per-PR form entry or persistent database is needed. The default cutoff is the last 90 days and the default PR limit is 40. The report is written **only** when --output is specified; its default folder is ignored by Git. Do not publish raw report files without checking them.

Use --repo-dir to select the repository directory; --extra-repo-dir may be repeated for additional known local worktrees. By default the current directory is used. If CODEX_HOME is set, it is respected; otherwise ~/.codex/sessions and ~/.codex/archived_sessions are scanned.

## Comparing before/after

The **one-time** cutover date (--cutover or CODEX_METRICS_CUTOVER) must be the date the Coordinator workflow actually became operational, **not merely the PR creation date**. Do not silently label all PRs after #47 as new-system work before activation. PRs are assigned by creation date; long-lived PRs that straddle the cutover still require interpretation.

Until this date is known, output uses "unclassified". After cutover, the report groups GitHub PR activity as baseline versus pilot and lists token usage **by UTC day**, not per PR. It is not valid to divide total Codex session tokens by number of PRs and claim a precise cost per PR without verified attribution.

GitHub counts include PR review submissions (excluding PENDING), unique reviewers, commits after the first review submission, human/Bot conversation comments, and CI runs associated by PR number where Actions read access is available. Elapsed-to-merge includes waits and draft time, **not active implementation time**. Review submission count and follow-up commit count are proxies; they do not demonstrate review quality, defect detection, causation, or human effort in Codex chat.

Codex is read from session_meta.payload.cwd and cumulative event_msg/token_count information. The per-session difference between cumulative records is counted once; cached input is part of input and reasoning output is part of output, never counted twice. Each delta is assigned to the record's UTC calendar day. The collector deliberately does not read/write prompt text or upload tool outputs.

## Coverage limitations and safety

- Sessions with unavailable cwd, sessions executed in unlisted worktrees, deleted records, non-standard Codex clients that do not write local JSONL, and logging format changes produce incomplete measurements.
- Subagent threads may have separate rollouts or different cwd; the collector counts only those that can be independently identified as belonging to this repo and cannot reliably break out token use by role. Avoid declaring Coordinator improvements on this basis alone.
- A forked or archived session may duplicate historical usage records across files; the parser deduplicates a matching session id but cannot guarantee all fork copies are identifiable.
- GitHub comments only approximate user interventions. Review correctness and developer/Architect time spent outside GitHub cannot be measured from these counts.
- The GitHub Actions run list and GitHub API results may be paginated; this tool requests all available pages. Actions metrics are null when read access is unavailable.
- Run the script in a trusted local environment; never put GitHub credentials, PEM secrets or raw Codex transcripts into public artifacts. .codex-metrics/ is Git-ignored.
- Enabling Codex OpenTelemetry is **not required** for this first measurement. If chosen later, [otel] must be configured in user-level ~/.codex/config.toml; project .codex/config.toml ignores otel settings.

To avoid delaying the application project, this implementation is **explicitly an opt-in local command**, not a background process added to development/Review/Design workflows. It adds no AI model calls and requires no data labeling. Future dashboard improvements should be driven by measured need.

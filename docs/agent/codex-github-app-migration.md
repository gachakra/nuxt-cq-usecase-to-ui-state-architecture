# Codex Bot setup and safe Developer rename

## Two-stage rename: dev → develop

1. **Merge the compatibility PR before renaming** `gachakra-cdx-dev`. Older workflows validate the old App slug.
2. Repository Settings → Secrets and variables → Actions: add Variable `CDX_DEVELOP_CLIENT_ID` and Secret `CDX_DEVELOP_PRIVATE_KEY` with the **same existing** App Client ID/PEM key. Keep `CDX_DEV_CLIENT_ID` and `CDX_DEV_PRIVATE_KEY` during migration.
3. GitHub personal Settings → Developer settings → GitHub Apps → `gachakra-cdx-dev` → General: rename the existing App to `gachakra-cdx-develop`. Confirm the slug; do not recreate App or rotate key just for the rename.
4. Smoke-test authorized `scripts/cdx-develop.sh`, `scripts/cdx-develop-pr.sh`, `scripts/cdx-develop-comment.sh`; verify Bot actor, branch/head SHA checks and results.
5. Continue supporting already-running PRs with `cdx-dev.yml` / `scripts/cdx-dev*.sh`. Both workflows temporarily accept either slug and fallback from new to old Actions settings.
6. In a **later reviewed PR**, after in-flight PRs finish, delete legacy helpers/workflow and old Actions Variable/Secret. Do not do it during this PR.

## Design GitHub App

1. Create private `gachakra-cdx-design` App in personal account; homepage `https://github.com/gachakra`, no Callback/Webhook, Device Flow OFF, install only on this account.
2. Repository permissions **Contents: Read & write**, **Pull requests: Read & write**; Metadata read is implicit. No Issues/Workflows/Actions access for basic PR discussions and reviews.
3. Install App on this architecture repository only and Generate a private key (PEM).
4. Add repository Actions Variable `CDX_DESIGN_CLIENT_ID` and Secret `CDX_DESIGN_PRIVATE_KEY`. Keep the key out of chat, logs and git.
5. After merge, dispatch `cdx-design.yml` with `operation=verify-identity` to verify token/app identity.
6. On explicitly authorized test PR, check `scripts/cdx-design-review.sh` (COMMENT review), `scripts/cdx-design-comment.sh` and `scripts/cdx-design.sh` for a small CSS/Vue patch. Confirm author and restrictions.

## Codex activation

Open a fresh Coordinator session with `.codex/config.toml` and `.codex/agents/{developer,reviewer,designer}.toml`. Test independent first assessments, consultation-only, review handoff, real browser access and shared SFC editing. Long-lived subagent thread reuse is unverified and must not be assumed.

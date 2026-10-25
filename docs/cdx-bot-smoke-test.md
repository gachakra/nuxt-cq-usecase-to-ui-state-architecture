# Develop / Design GitHub App Smoke Test

> **Temporary fixture for PR-only verification. Do not merge to main.**
>
> Created as a test workspace. The initial fixture commit is authored by the
> connected personal account, **not** by either GitHub App; it does not prove
> Bot publishing works.

## Target

Validate the renamed `gachakra-cdx-develop[bot]` and new
`gachakra-cdx-design[bot]` publishing paths through the checked-in
`cdx-develop*` and `cdx-design*` helpers.

This documentation-only change is the Develop Bot commit/push probe for
PR #55. Verify the resulting remote commit and workflow before recording success.

## Checks

- [ ] Develop Bot: post/update/delete a PR conversation comment (already tested separately on PR #45, per owner; optional to repeat here)
- [ ] Design Bot: post/update/delete a PR conversation comment (already tested separately on PR #45, per owner; optional to repeat here)
- [x] Develop Bot: publish a non-UI documentation change using `scripts/cdx-develop.sh`, verify Commit author
- [ ] Design Bot: publish a CSS-only edit to `app/ui/assets/styles/cdx-bot-smoke.css` using `scripts/cdx-design.sh`, verify Commit author
- [ ] Develop Bot: use `scripts/cdx-develop-pr.sh update-title` on this draft PR; verify operation and identity
- [ ] Design Bot: post a COMMENT-only review using `scripts/cdx-design-review.sh`
- [ ] Negative case: Designer protected-path mutation is rejected (avoid any destructive test against production branches)
- [ ] If separately desired: Develop Bot-created PR, draft/ready/close/reopen, and legacy Dev compatibility on another disposable PR/branch

## Rules

- Never commit GitHub App private keys, access tokens, real user data, or local Codex session logs.
- Do not approve, auto-merge, or modify production code as part of this test.
- A GitHub Actions `pull_request` CI success **does not** demonstrate
  a `workflow_dispatch` publication, or that its GitHub App author is correct.
- Keep the PR draft and close it unmerged when the smoke test is complete.

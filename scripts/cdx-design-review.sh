#!/usr/bin/env bash
# COMMENT-only Design review via GitHub Actions
set -euo pipefail
pr="${1:-}"
[[ "$pr" =~ ^[1-9][0-9]*$ ]] || { echo 'Usage: cdx-design-review.sh <PR> [--review-id ID] [BODY]' >&2; exit 64; }
shift
operation=review
review_id=''
if [[ "${1:-}" == '--review-id' ]]; then
  review_id="${2:-}"
  [[ "$review_id" =~ ^[1-9][0-9]*$ ]] || exit 64
  operation=update-review
  shift 2
fi
(( $# <= 1 )) || exit 64
if (( $# == 1 )); then body="$1"; else body="$(cat)"; fi
[[ -n "${body//[[:space:]]/}" ]] || exit 64
command -v gh >/dev/null || exit 69
gh auth status >/dev/null || exit 69
gh workflow run cdx-design.yml --ref main -f "operation=$operation" -f "pull_request_number=$pr" -f "review_id=$review_id" -f "review_body=$body"

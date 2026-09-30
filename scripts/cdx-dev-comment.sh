#!/usr/bin/env bash

set -euo pipefail

usage() {
  cat <<'EOF'
Usage:
  bash scripts/cdx-dev-comment.sh <pull-request-number> "<comment body>"
  bash scripts/cdx-dev-comment.sh <pull-request-number> --ref <branch> "<comment body>"
  printf '%s\n' "<comment body>" | bash scripts/cdx-dev-comment.sh <pull-request-number>

Posts a pull request conversation comment as gachakra-cdx-dev[bot].
The workflow ref defaults to main. Use --ref for an unmerged workflow change.
EOF
}

pull_request_number="${1:-}"

if [[ ! "$pull_request_number" =~ ^[1-9][0-9]*$ ]]; then
  usage >&2
  exit 64
fi

shift

workflow_ref='main'

if [[ "${1:-}" == '--ref' ]]; then
  workflow_ref="${2:-}"

  if [[ -z "$workflow_ref" ]]; then
    echo "--ref requires a branch name." >&2
    exit 64
  fi

  shift 2
fi

git check-ref-format --branch "$workflow_ref" >/dev/null

if (( $# > 0 )); then
  comment_body="$*"
elif [[ ! -t 0 ]]; then
  comment_body="$(cat)"
else
  usage >&2
  exit 64
fi

if [[ -z "${comment_body//[[:space:]]/}" ]]; then
  echo "Comment body must not be empty." >&2
  exit 64
fi

if ! command -v gh >/dev/null 2>&1; then
  echo "GitHub CLI (gh) is required." >&2
  exit 127
fi

if ! gh auth status >/dev/null 2>&1; then
  echo "GitHub CLI is not authenticated." >&2
  exit 77
fi

gh workflow run cdx-dev.yml \
  --ref "$workflow_ref" \
  -f 'operation=comment' \
  -f "comment_pull_request_number=$pull_request_number" \
  -f "comment_body=$comment_body"

echo "Dispatched CDX Dev comment for PR #$pull_request_number."

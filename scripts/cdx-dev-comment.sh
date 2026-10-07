#!/usr/bin/env bash

set -euo pipefail

usage() {
  cat <<'EOF'
Usage:
  bash scripts/cdx-dev-comment.sh <pull-request-number> [--ref <branch>] "<comment body>"
  bash scripts/cdx-dev-comment.sh <pull-request-number> [--ref <branch>] --comment-id <comment-id> "<comment body>"
  printf '%s\n' "<comment body>" | bash scripts/cdx-dev-comment.sh <pull-request-number> [--comment-id <comment-id>]

Without --comment-id, posts a new pull request conversation comment as gachakra-cdx-dev[bot].
With --comment-id, updates an existing conversation comment owned by gachakra-cdx-dev[bot].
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
comment_id=''

while (( $# > 0 )); do
  case "$1" in
    --ref)
      workflow_ref="${2:-}"
      if [[ -z "$workflow_ref" ]]; then
        echo "--ref requires a branch name." >&2
        exit 64
      fi
      shift 2
      ;;
    --comment-id)
      comment_id="${2:-}"
      if [[ ! "$comment_id" =~ ^[1-9][0-9]*$ ]]; then
        echo "--comment-id requires a positive integer." >&2
        exit 64
      fi
      shift 2
      ;;
    *)
      break
      ;;
  esac
done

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

operation='comment'
workflow_args=(
  workflow run cdx-dev.yml
  --ref "$workflow_ref"
  -f "comment_pull_request_number=$pull_request_number"
  -f "comment_body=$comment_body"
)

if [[ -n "$comment_id" ]]; then
  operation='update-comment'
  workflow_args+=(-f "comment_id=$comment_id")
fi

workflow_args+=(-f "operation=$operation")

gh "${workflow_args[@]}"

if [[ "$operation" == 'update-comment' ]]; then
  echo "Dispatched CDX Dev comment update for PR #$pull_request_number, comment #$comment_id."
else
  echo "Dispatched CDX Dev comment for PR #$pull_request_number."
fi

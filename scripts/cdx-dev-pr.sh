#!/usr/bin/env bash

set -euo pipefail

usage() {
  cat <<'EOF'
Usage:
  bash scripts/cdx-dev-pr.sh update-title <PR_NUMBER> [--ref <BRANCH>] "<TITLE>"
  bash scripts/cdx-dev-pr.sh close <PR_NUMBER> [--ref <BRANCH>]
  bash scripts/cdx-dev-pr.sh reopen <PR_NUMBER> [--ref <BRANCH>]

Title may also be supplied on stdin. The workflow ref defaults to main.
Only gachakra-cdx-dev[bot]-owned PRs can be managed. Merge, base/body changes,
review operations, and arbitrary API requests are not supported.
EOF
}

operation="${1:-}"
pull_request_number="${2:-}"

case "$operation" in
  update-title|close|reopen) ;;
  *) usage >&2; exit 64 ;;
esac

if [[ ! "$pull_request_number" =~ ^[1-9][0-9]*$ ]]; then
  usage >&2
  exit 64
fi

shift 2
workflow_ref='main'

if [[ "${1:-}" == '--ref' ]]; then
  workflow_ref="${2:-}"
  if [[ -z "$workflow_ref" ]]; then
    echo '--ref requires a branch name.' >&2
    exit 64
  fi
  shift 2
fi

git check-ref-format --branch "$workflow_ref" >/dev/null
title=''

if [[ "$operation" == 'update-title' ]]; then
  if (( $# == 1 )); then
    title="$1"
  elif (( $# == 0 )) && [[ ! -t 0 ]]; then
    title="$(cat)"
  else
    usage >&2
    exit 64
  fi

  if [[ -z "${title//[[:space:]]/}" ]]; then
    echo 'update-title requires a non-empty title.' >&2
    exit 64
  fi
elif (( $# != 0 )); then
  usage >&2
  exit 64
fi

if ! command -v gh >/dev/null 2>&1; then
  echo 'GitHub CLI (gh) is required.' >&2
  exit 127
fi

if ! gh auth status >/dev/null 2>&1; then
  echo 'GitHub CLI is not authenticated.' >&2
  exit 77
fi

workflow_args=(
  workflow run cdx-dev.yml
  --ref "$workflow_ref"
  -f "operation=$operation"
  -f "pull_request_number=$pull_request_number"
)

if [[ "$operation" == 'update-title' ]]; then
  workflow_args+=(-f "pull_request_title=$title")
fi

gh "${workflow_args[@]}"
echo "Dispatched CDX Dev $operation for PR #$pull_request_number."

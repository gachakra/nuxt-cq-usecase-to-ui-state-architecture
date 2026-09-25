#!/usr/bin/env bash

set -euo pipefail

usage() {
  cat <<'EOF'
Usage:
  bash scripts/cdx-review.sh <pull-request-number> "<review body>"
  printf '%s\n' "<review body>" | bash scripts/cdx-review.sh <pull-request-number>

Dispatches .github/workflows/cdx-review.yml on main.
The workflow, not this script, owns the GitHub App credential boundary.
EOF
}

pull_request_number="${1:-}"

if [[ -z "${pull_request_number}" || ! "${pull_request_number}" =~ ^[1-9][0-9]*$ ]]; then
  usage >&2
  exit 64
fi

shift

if (( $# > 0 )); then
  review_body="$*"
elif [[ ! -t 0 ]]; then
  review_body="$(cat)"
else
  usage >&2
  exit 64
fi

if [[ -z "${review_body//[[:space:]]/}" ]]; then
  echo "Review body must not be empty." >&2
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

gh workflow run cdx-review.yml \
  --ref main \
  -f "pull_request_number=${pull_request_number}" \
  -f "review_body=${review_body}"

echo "Dispatched CDX Review for PR #${pull_request_number}."

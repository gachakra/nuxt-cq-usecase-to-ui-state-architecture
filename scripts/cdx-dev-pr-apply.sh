#!/usr/bin/env bash

# Workflow 内部の実行経路。caller が指定できる operation / payload をここでも制限し、
# token 発行前の --validate-only と実更新の双方で同じ validation を適用する。
set -euo pipefail

PR_TITLE="${PR_TITLE:-}"

if (( $# > 1 )) || { (( $# == 1 )) && [[ "$1" != '--validate-only' ]]; }; then
  echo 'Only --validate-only is accepted.' >&2
  exit 64
fi

case "${PR_OPERATION:-}" in
  update-title)
    if [[ -z "${PR_TITLE//[[:space:]]/}" ]]; then
      echo 'update-title requires a non-empty title.' >&2
      exit 64
    fi
    ;;
  close|reopen)
    if [[ -n "${PR_TITLE:-}" ]]; then
      echo 'A title is only accepted for update-title.' >&2
      exit 64
    fi
    ;;
  *)
    echo "Unsupported pull request operation: ${PR_OPERATION:-}" >&2
    exit 64
    ;;
esac

if [[ ! "${PR_NUMBER:-}" =~ ^[1-9][0-9]*$ ]]; then
  echo 'pull_request_number must be a positive integer.' >&2
  exit 64
fi

if [[ ! "${GH_REPO:-}" =~ ^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$ ]]; then
  echo 'GH_REPO must identify the workflow repository.' >&2
  exit 64
fi

# Development / comment 用の field を management request へ混在させない。
# base_branch の main は既存 dispatch schema の default であり、PATCH には渡さない。
for field in BRANCH_NAME SOURCE_SHA COMMIT_MESSAGE PATCH_GZIP_BASE64 PR_BODY COMMENT_PR_NUMBER COMMENT_BODY; do
  if [[ -n "${!field:-}" ]]; then
    echo "$field is not accepted for pull request management." >&2
    exit 64
  fi
done

if [[ "${CREATE_PULL_REQUEST:-false}" != 'false' || "${BASE_BRANCH:-main}" != 'main' ]]; then
  echo 'Creation and base branch changes are not accepted for pull request management.' >&2
  exit 64
fi

if [[ "${1:-}" == '--validate-only' ]]; then
  exit 0
fi

if [[ "${APP_SLUG:-}" != 'gachakra-cdx-dev' ]]; then
  echo "Unexpected GitHub App slug: ${APP_SLUG:-}" >&2
  exit 65
fi

endpoint="repos/${GH_REPO}/pulls/${PR_NUMBER}"
snapshot="$(gh api --method GET "$endpoint")"
author="$(jq -r '.user.login' <<< "$snapshot")"
expected_author='gachakra-cdx-dev[bot]'

if [[ "$author" != "$expected_author" ]]; then
  echo "Refusing to manage PR #${PR_NUMBER}: owned by ${author}, expected ${expected_author}." >&2
  exit 65
fi

if [[ "$PR_OPERATION" != 'update-title' && "$(jq -r '.merged' <<< "$snapshot")" != 'false' ]]; then
  echo "Refusing to change the state of merged PR #${PR_NUMBER}." >&2
  exit 65
fi

# endpoint / method / field は固定する。merge、base/body、review、任意の API 引数を受け取らない。
api_args=(api --method PATCH "$endpoint")
case "$PR_OPERATION" in
  update-title) api_args+=(--raw-field "title=$PR_TITLE") ;;
  close) api_args+=(--raw-field 'state=closed') ;;
  reopen) api_args+=(--raw-field 'state=open') ;;
esac

api_args+=(--jq '{url: .html_url, title: .title, state: .state, author: .user.login}')
gh "${api_args[@]}"

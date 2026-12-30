#!/usr/bin/env bash
# Does this pull request, or this merge-queue entry, change nothing outside specs/?
#
# Prints `specs_only=true` or `specs_only=false`, and writes the same line to
# $GITHUB_OUTPUT. No test, build or gate reads specs/, so the jobs that build and test
# the product have nothing to find in such a change and skip their work.
#
# Every doubt answers false, which runs everything: another event (a push to main, a run
# by hand), a base commit that can't be read, or a change with no files. A file moved
# into specs/ counts as deleted from where it was (--no-renames).
#
# Needs a checkout with `fetch-depth: 2`: on a pull request HEAD is GitHub's merge of the
# branch into main, and its first parent is the main it was merged into. BASE_SHA is the
# merge group's base.
set -uo pipefail

specs_only() {
  local base files
  case "${GITHUB_EVENT_NAME:-}" in
    pull_request)
      git rev-parse --quiet --verify 'HEAD^2' >/dev/null || return 1 # not a merge commit
      base="$(git rev-parse --quiet --verify 'HEAD^1')" || return 1
      ;;
    merge_group)
      base="${BASE_SHA:-}"
      [ -n "$base" ] || return 1
      git cat-file -e "$base^{commit}" 2>/dev/null ||
        git fetch --quiet --no-tags --depth=1 origin "$base" || return 1
      ;;
    *) return 1 ;;
  esac
  files="$(git diff --name-only --no-renames "$base" HEAD)" || return 1
  [ -n "$files" ] || return 1
  ! grep -qv '^specs/' <<<"$files"
}

if specs_only; then answer=true; else answer=false; fi
echo "specs_only=$answer" | tee -a "${GITHUB_OUTPUT:-/dev/null}"
if [ "$answer" = true ]; then
  echo "::notice::Only specs/ changed: the build and test steps are skipped"
fi

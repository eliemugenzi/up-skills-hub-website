#!/usr/bin/env bash
# Read-only: everything needed to write a PR for the current branch against main.
set -uo pipefail
cd "$(git rev-parse --show-toplevel)"
base=${1:-main}
branch=$(git branch --show-current)
echo "branch: $branch   base: $base"
[ "$branch" = "$base" ] && echo "BLOCK: on $base. PRs come from a feat-/chore-/bug- branch."
git fetch --quiet origin "$base" 2>/dev/null
ref=origin/$base; git rev-parse --verify --quiet "$ref" >/dev/null || ref=$base
echo
echo "== uncommitted changes =="
git status --short | head -30
echo
echo "== commits on this branch (oldest first) =="
git log --reverse --format='--- %h %s%n%b' "$ref..HEAD"
echo
echo "== files changed =="
git diff --stat "$ref...HEAD" | tail -40
echo
echo "== requirement IDs mentioned =="
{ git log --format='%s %b' "$ref..HEAD"; git diff "$ref...HEAD"; } | grep -oE '\b(FR|NFR)-[A-Z]*-?[0-9]+\b' | sort -u | tr '\n' ' '; echo
echo
echo "== push state =="
if git rev-parse --verify --quiet "origin/$branch" >/dev/null; then
  echo "on origin; ahead $(git rev-list --count "origin/$branch..HEAD"), behind $(git rev-list --count "HEAD..origin/$branch")"
else
  echo "not pushed yet"
fi
echo
echo "== existing PR for this branch =="
gh pr view "$branch" --json number,state,url,title 2>/dev/null || echo "none"

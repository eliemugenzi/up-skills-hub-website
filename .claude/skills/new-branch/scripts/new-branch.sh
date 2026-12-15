#!/usr/bin/env bash
# Create a work branch from an up-to-date main, carrying any uncommitted changes.
# Usage: new-branch.sh <feat|chore|bug> <short description or slug>
# Example: new-branch.sh feat "employer registration form"  ->  feat-employer-registration-form
set -euo pipefail

die() { printf 'error: %s\n' "$*" >&2; exit 1; }

[ $# -ge 2 ] || die "usage: new-branch.sh <feat|chore|bug> <short description>"
type=$1; shift
case "$type" in
  feat|chore|bug) ;;
  fix|bugfix|hotfix) type=bug ;;
  feature) type=feat ;;
  *) die "type must be feat, chore or bug (got '$type')" ;;
esac

# Slug: lowercase ASCII, words joined by single hyphens, at most 48 characters, no trailing hyphen.
slug=$(printf '%s' "$*" | tr '[:upper:]' '[:lower:]' | sed -E 's/[^a-z0-9]+/-/g; s/^-+//; s/-+$//' | cut -c1-48 | sed -E 's/-+$//')
[ -n "$slug" ] || die "the description gives an empty branch name"
case "$slug" in
  feat-*|chore-*|bug-*) slug=${slug#*-} ;;   # do not double the prefix
esac
branch="$type-$slug"

cd "$(git rev-parse --show-toplevel)"
current=$(git branch --show-current)

if [ "$current" != "main" ]; then
  die "you are on '$current', not main. Finish or commit that work first, or switch to main (git switch main) before starting a new branch."
fi
git show-ref --verify --quiet "refs/heads/$branch" && die "branch '$branch' already exists locally"

# Bring main up to date when possible. Uncommitted changes are kept and move to the new branch.
if git remote get-url origin >/dev/null 2>&1; then
  git fetch --quiet origin main || echo "warning: could not fetch origin; branching from local main" >&2
  git ls-remote --exit-code --heads origin "$branch" >/dev/null 2>&1 && die "branch '$branch' already exists on origin; pick another name"
  if git rev-parse --verify --quiet origin/main >/dev/null; then
    if git merge-base --is-ancestor HEAD origin/main; then
      git merge --ff-only --quiet origin/main 2>/dev/null \
        || echo "warning: could not fast-forward main (uncommitted changes touch files that changed upstream); branching from local main" >&2
    else
      echo "warning: local main has commits that are not on origin/main; branching from local main" >&2
    fi
  fi
fi

git switch --quiet -c "$branch"
echo "created and switched to $branch (from main at $(git rev-parse --short HEAD))"
dirty=$(git status --porcelain | wc -l | tr -d ' ')
[ "$dirty" = 0 ] || echo "$dirty uncommitted change(s) came with you onto $branch"

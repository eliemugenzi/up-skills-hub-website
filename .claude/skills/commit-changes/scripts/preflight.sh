#!/usr/bin/env bash
# Read-only summary of what a commit would contain, with warnings. Never stages or commits.
set -uo pipefail
cd "$(git rev-parse --show-toplevel)"
branch=$(git branch --show-current)
echo "branch: ${branch:-<detached HEAD>}"
[ "$branch" = main ] && echo "BLOCK: on main. Create a branch first (.claude/skills/new-branch)."
echo
echo "== changes (staged and unstaged) =="
git status --short --untracked-files=all
echo
echo "== size =="
git diff HEAD --shortstat 2>/dev/null
untracked=$(git ls-files --others --exclude-standard | wc -l | tr -d ' ')
echo "$untracked untracked file(s)"
echo
echo "== warnings =="
warn=0
while IFS= read -r f; do
  [ -z "$f" ] && continue
  case "$f" in
    *.env|*.env.*|*/.env|.env) [[ "$f" == *.env.example ]] || { echo "SECRET? $f (env files are never committed)"; warn=1; } ;;
    *.pem|*.key|*id_rsa*|*credentials*.json|*.p12|.claude/settings.local.json) echo "SECRET? $f"; warn=1 ;;
    node_modules/*|*/node_modules/*|*/.next/*|*/dist/*|*/coverage/*|*test-results/*|*playwright-report/*|*.tsbuildinfo|*.log) echo "BUILD OUTPUT? $f"; warn=1 ;;
  esac
  if [ -f "$f" ]; then
    size=$(wc -c <"$f" | tr -d ' ')
    [ "$size" -gt 1048576 ] && { echo "LARGE: $f is $((size / 1024)) KB"; warn=1; }
  fi
done < <( { git diff HEAD --name-only 2>/dev/null; git ls-files --others --exclude-standard; } | sort -u)
# Secret-looking strings in added lines (tracked and untracked text files).
if { git diff HEAD 2>/dev/null; git ls-files --others --exclude-standard -z | xargs -0 cat 2>/dev/null; } \
  | grep -nEi '(api[_-]?key|secret|password|token)["'"'"' ]*[:=] *["'"'"'][A-Za-z0-9_\-]{16,}|-----BEGIN [A-Z ]*PRIVATE KEY|AKIA[0-9A-Z]{16}' >/dev/null; then
  echo "SECRET-LIKE STRING in the changes; inspect before committing"; warn=1
fi
[ $warn = 0 ] && echo "none"
echo
echo "== recent commits (style reference) =="
git log --oneline -8

#!/usr/bin/env bash
# Runs the project's checks in order and prints a pass/fail table.
#   check.sh            format, lint, typecheck, unit tests, build, e2e (API + Playwright)
#   check.sh --quick    format, lint, typecheck, unit tests
# Each step's full output is saved; the last lines of a failing step are printed.
source "$(dirname "$0")/../../run-project/scripts/lib.sh"

quick=false; [ "${1:-}" = "--quick" ] && quick=true
LOG_DIR="${TMPDIR:-/tmp}/up-skills-hub-checks"; mkdir -p "$LOG_DIR"
results=(); failed=0

step() {
  local name=$1; shift
  local log="$LOG_DIR/$name.log"
  printf '▶ %-12s' "$name"
  local start=$SECONDS
  if "$@" >"$log" 2>&1; then
    printf ' \033[32mpass\033[0m (%ss)\n' $((SECONDS-start)); results+=("$name: pass")
  else
    printf ' \033[31mFAIL\033[0m (%ss)  log: %s\n' $((SECONDS-start)) "$log"
    grep -vE '^\s*$' "$log" | tail -25 | sed 's/^/    /'
    results+=("$name: FAIL ($log)"); failed=$((failed+1))
  fi
}

step format    pnpm format:check
step lint      pnpm lint
step typecheck pnpm typecheck
step test      pnpm test

if ! $quick; then
  step build pnpm build
  if docker compose exec -T postgres pg_isready -U ush >/dev/null 2>&1; then
    # Playwright starts its own Next.js server on :3100, but two `next dev`
    # processes cannot share apps/web. Reuse this project's server on :3000 if one runs.
    export PLAYWRIGHT_PORT=3100
    for pid in $(lsof -nP -tiTCP:"$WEB_PORT" -sTCP:LISTEN 2>/dev/null); do
      cwd=$(lsof -a -p "$pid" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p')
      case "$cwd" in "$ROOT"*) export PLAYWRIGHT_PORT=$WEB_PORT ;; esac
    done
    step e2e pnpm test:e2e
  else
    printf '▶ %-12s \033[33mskipped\033[0m: Postgres is not running (run-project/scripts/up.sh)\n' e2e
    results+=("e2e: skipped (Postgres not running)"); failed=$((failed+1))
  fi
fi

echo
printf '%s\n' "${results[@]}"
[ "$failed" -eq 0 ] && echo "All checks passed." || { echo "$failed step(s) failed or skipped."; exit 1; }

#!/usr/bin/env bash
# Stops what this project runs: the dev servers on :3000/:4000 (only if they
# are this project's node processes) and, with --all, the Docker services.
# Docker data (the database volume) is kept; nothing is deleted.
source "$(dirname "$0")/lib.sh"
for port in "$WEB_PORT" "$API_PORT"; do
  for pid in $(lsof -nP -tiTCP:"$port" -sTCP:LISTEN 2>/dev/null); do
    cwd=$(lsof -a -p "$pid" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p')
    case "$cwd" in
      "$ROOT"*) kill "$pid" && ok "stopped pid $pid on :$port" ;;
      *) warn ":$port is used by pid $pid outside this project ($cwd); left running" ;;
    esac
  done
done
# turbo and the watchers it started for this repo
pkill -f "$ROOT/node_modules/.*turbo" 2>/dev/null && ok "stopped turbo" || true
if [ "${1:-}" = "--all" ]; then docker compose stop >/dev/null 2>&1 && ok "Docker services stopped (data kept)"; fi
true

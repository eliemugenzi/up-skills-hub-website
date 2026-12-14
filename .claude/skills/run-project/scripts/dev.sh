#!/usr/bin/env bash
# Starts the API (:4000) and web app (:3000) in watch mode through Turborepo.
# Runs in the foreground until stopped. Pass `api` or `web` to start only one.
source "$(dirname "$0")/lib.sh"
case "${1:-all}" in
  all) exec pnpm dev ;;
  api) pnpm --filter @up-skills-hub/shared build >/dev/null && exec pnpm --filter api dev ;;
  web) pnpm --filter @up-skills-hub/shared build >/dev/null && exec pnpm --filter web dev ;;
  *) echo "usage: dev.sh [all|api|web]"; exit 2 ;;
esac

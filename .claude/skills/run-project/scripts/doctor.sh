#!/usr/bin/env bash
# Checks everything the dev stack needs and says what to fix. Changes nothing.
source "$(dirname "$0")/lib.sh"
problems=0

echo "Tools"
node_major=$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)
if [ "$node_major" -ge 22 ]; then ok "Node $(node -v)"; else fail "Node 22+ needed (found $(node -v 2>/dev/null || echo none)); see .nvmrc"; problems=$((problems+1)); fi
if [ -n "${SHIM_DIR:-}" ]; then
  if command -v pnpm >/dev/null 2>&1; then warn "pnpm $(pnpm -v) via a temporary corepack shim; to install it for good run: corepack enable pnpm"
  else fail "pnpm unavailable and corepack could not provide it"; problems=$((problems+1)); fi
else ok "pnpm $(pnpm -v)"; fi
if docker info >/dev/null 2>&1; then ok "Docker daemon running"; else fail "Docker daemon not running: start Docker Desktop"; problems=$((problems+1)); fi

echo "Files"
for app in api web; do
  if [ -f "apps/$app/.env" ]; then ok "apps/$app/.env"; else warn "apps/$app/.env missing: up.sh copies it from .env.example"; fi
done
if [ -d node_modules ]; then ok "dependencies installed"; else warn "node_modules missing: up.sh runs pnpm install"; fi

echo "Containers"
if docker info >/dev/null 2>&1; then
  for svc in postgres storage mailpit; do
    state=$(docker compose ps -a --format '{{.Service}} {{.State}}' 2>/dev/null | awk -v s="$svc" '$1==s {print $2}')
    case "$state" in
      running) ok "$svc running" ;;
      "") warn "$svc not created: up.sh starts it" ;;
      *) warn "$svc is $state: up.sh starts it" ;;
    esac
  done
fi

echo "Ports"
for pair in "web:$WEB_PORT" "api:$API_PORT"; do
  name=${pair%%:*}; port=${pair##*:}; who=$(listener "$port")
  if [ -z "$who" ]; then ok "$port free ($name)"; else warn "$port in use by $who: fine if it is this project's $name; otherwise stop it"; fi
done
for pair in "postgres:$PG_PORT" "s3:$S3_PORT" "mail-ui:$MAIL_UI_PORT" "storage-ui:$STORAGE_UI_PORT"; do
  name=${pair%%:*}; port=${pair##*:}; who=$(listener "$port")
  if [ -z "$who" ]; then ok "$port free ($name)"
  elif echo "$who" | grep -qiE 'docker|com\.docke|vpnkit'; then ok "$port served by Docker ($name)"
  else fail "$port taken by $who: set the matching *_HOST_PORT variable (docker-compose.yml) and update apps/api/.env"; problems=$((problems+1)); fi
done

echo
if [ "$problems" -eq 0 ]; then echo "No blocking problems."; else echo "$problems blocking problem(s) above."; exit 1; fi

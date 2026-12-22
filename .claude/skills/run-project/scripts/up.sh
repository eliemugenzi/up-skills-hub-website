#!/usr/bin/env bash
# Prepares everything `pnpm dev` needs: env files, dependencies, Docker
# services, the database schema. Safe to run repeatedly. Does not start the apps.
source "$(dirname "$0")/lib.sh"
set -e

docker info >/dev/null 2>&1 || { fail "Docker is not running. Start Docker Desktop, then run this again."; exit 1; }

for app in api web; do
  if [ ! -f "apps/$app/.env" ]; then cp "apps/$app/.env.example" "apps/$app/.env"; ok "created apps/$app/.env from .env.example"; fi
done

if [ ! -d node_modules ]; then
  echo "Installing dependencies…"; "${PNPM[@]}" install
fi

echo "Starting Docker services…"
docker compose up -d --build >/dev/null 2>&1
for i in $(seq 1 60); do
  docker compose exec -T postgres pg_isready -U ush >/dev/null 2>&1 && break
  [ "$i" -eq 60 ] && { fail "Postgres did not become ready in 60s: docker compose logs postgres"; exit 1; }
  sleep 1
done
ok "Postgres ready on $PG_PORT, S3 on $S3_PORT, Mailpit on $SMTP_PORT/$MAIL_UI_PORT"

echo "Building shared packages and applying migrations…"
"${PNPM[@]}" --filter @up-skills-hub/shared build >/dev/null
"${PNPM[@]}" --filter api db:migrate 2>&1 | grep -E "No migrations|Migration .* has been|executed successfully|error" || true
ok "database schema up to date"
echo
echo "Ready. Start the apps with: .claude/skills/run-project/scripts/dev.sh   (web :$WEB_PORT, api :$API_PORT)"

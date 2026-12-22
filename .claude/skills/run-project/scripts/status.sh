#!/usr/bin/env bash
# Shows what is running and whether it answers.
source "$(dirname "$0")/lib.sh"

echo "Containers"
docker compose ps -a --format '  {{.Service}}: {{.State}} {{.Status}}' 2>/dev/null || warn "Docker not running"

echo "Apps"
code=$(http_code "http://localhost:$API_PORT/api/health")
case "$code" in
  200) ok "API http://localhost:$API_PORT/api/health → 200 (database reachable)" ;;
  503) warn "API answers but the database is down (503): start Docker services" ;;
  000|"") fail "API not answering on $API_PORT" ;;
  *) warn "API health → $code" ;;
esac
code=$(http_code "http://localhost:$WEB_PORT/")
case "$code" in
  200) ok "Web http://localhost:$WEB_PORT/ → 200" ;;
  000|"") fail "Web not answering on $WEB_PORT" ;;
  *) warn "Web / → $code" ;;
esac
[ "$(http_code "http://localhost:$API_PORT/docs")" = "200" ] && ok "Swagger UI http://localhost:$API_PORT/docs"
[ "$(http_code "http://localhost:$MAIL_UI_PORT/")" = "200" ] && ok "Mailpit (dev emails) http://localhost:$MAIL_UI_PORT"
[ "$(http_code "http://localhost:$STORAGE_UI_PORT/buckets/")" = "200" ] && ok "Uploaded files http://localhost:$STORAGE_UI_PORT/buckets/up-skills-hub/"
true

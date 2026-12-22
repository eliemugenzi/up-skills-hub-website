# Shared helpers for the scripts in this folder (bash only; they source it).
# To get pnpm in your own shell, source pnpm-env.sh instead.
set -u
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
cd "$ROOT"

source "$ROOT/.claude/skills/run-project/scripts/pnpm-env.sh"
PNPM=(pnpm)

# Host ports: the defaults in docker-compose.yml and the app scripts.
WEB_PORT=3000
API_PORT=4000
PG_PORT="${POSTGRES_HOST_PORT:-5434}"
S3_PORT="${S3_HOST_PORT:-9100}"
SMTP_PORT="${MAILPIT_SMTP_HOST_PORT:-1025}"
MAIL_UI_PORT="${MAILPIT_UI_HOST_PORT:-8025}"
STORAGE_UI_PORT="${STORAGE_UI_HOST_PORT:-8888}"

ok()   { printf '  \033[32m✓\033[0m %s\n' "$*"; }
warn() { printf '  \033[33m!\033[0m %s\n' "$*"; }
fail() { printf '  \033[31m✗\033[0m %s\n' "$*"; }

# Prints the process listening on a TCP port, or nothing.
listener() { lsof -nP -iTCP:"$1" -sTCP:LISTEN 2>/dev/null | awk 'NR==2 {print $1" (pid "$2")"}'; }

http_code() { curl -s -o /dev/null -m 5 -w '%{http_code}' "$1" 2>/dev/null || true; }

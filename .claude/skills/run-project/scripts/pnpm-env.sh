# Makes `pnpm` available in the current shell (bash or zsh) without
# installing it globally. Turborepo runs `pnpm` by name, so `corepack pnpm`
# alone is not enough; this puts a corepack shim in a temp folder on PATH.
#   source .claude/skills/run-project/scripts/pnpm-env.sh
# For a permanent fix the user can run: corepack enable pnpm
if ! command -v pnpm >/dev/null 2>&1; then
  SHIM_DIR="${TMPDIR:-/tmp}/up-skills-hub-pnpm-shim"
  if [ ! -x "$SHIM_DIR/pnpm" ]; then
    mkdir -p "$SHIM_DIR" && corepack enable --install-directory "$SHIM_DIR" pnpm >/dev/null 2>&1
  fi
  export PATH="$SHIM_DIR:$PATH"
fi

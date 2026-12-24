---
name: run-project
description: Start, stop, check on and troubleshoot the Up Skills Hub dev stack (Docker services, NestJS API on :4000, Next.js web on :3000). Use this whenever the user wants to run, start, launch, boot, open or "spin up" the project, app, site, API or database; see a page in the browser; check whether things are running; or fix a stack that will not start (port in use, "pnpm: command not found", "Unable to find package manager binary", database connection refused, API health 503, containers exited). Also use it before screenshots or Playwright runs that need a running server, and when stopping everything at the end of a session.
---

# Run the Up Skills Hub stack

The stack is three Docker services plus two apps that Turborepo starts together:

| Piece | Where | Notes |
|---|---|---|
| Postgres 17 | `localhost:5434` | databases `up_skills_hub` and `up_skills_hub_test` |
| SeaweedFS (S3 API) | `localhost:9100` | file storage, built from `docker/seaweedfs` (the same image as on Railway); keys `dev`/`dev` |
| SeaweedFS file browser | `http://localhost:8888/buckets/up-skills-hub/` | browse, download and delete uploads (this machine only, no login) |
| Mailpit | SMTP `1025`, inbox `http://localhost:8025` | every email the API sends lands here |
| API (NestJS) | `http://localhost:4000` | health `/api/health`, Swagger `/docs` |
| Web (Next.js) | `http://localhost:3000` | forwards `/api/*` to the API |

Host ports for the Docker services can be changed with `POSTGRES_HOST_PORT`, `S3_HOST_PORT`, `MAILPIT_SMTP_HOST_PORT`, `MAILPIT_UI_HOST_PORT` and `STORAGE_UI_HOST_PORT` (see `docker-compose.yml`); if you change the Postgres port, update `DATABASE_URL` and `TEST_DATABASE_URL` in `apps/api/.env` too.

All scripts live in `.claude/skills/run-project/scripts/` and run from any folder. They find pnpm on their own: the machine may not have pnpm installed globally, and Turborepo calls `pnpm` by name, so `corepack pnpm dev` fails with "Unable to find package manager binary". The scripts work around that with a temporary corepack shim; to fix it for good the user can run `corepack enable pnpm` (a global change, so suggest it rather than running it).

## Start

1. **Diagnose** (read-only, a few seconds):
   ```bash
   .claude/skills/run-project/scripts/doctor.sh
   ```
   It checks Node 22+, pnpm, the Docker daemon, the `.env` files, dependencies, containers and ports. A `✗` line is blocking; `!` lines are handled by the next step. If Docker is not running, ask the user to start Docker Desktop: you cannot start it for them.

2. **Prepare** (idempotent):
   ```bash
   .claude/skills/run-project/scripts/up.sh
   ```
   Creates missing `.env` files from `.env.example`, installs dependencies if `node_modules` is missing, starts the Docker services and waits for Postgres, builds `packages/shared`, and applies pending migrations. It never resets or deletes data.

3. **Start the apps** with the Bash tool's `run_in_background: true`, because the command runs until stopped:
   ```bash
   .claude/skills/run-project/scripts/dev.sh        # both apps; or: dev.sh api | dev.sh web
   ```
   Then wait for them to answer instead of sleeping blindly, for example:
   ```bash
   for i in $(seq 1 60); do [ "$(curl -s -o /dev/null -w '%{http_code}' localhost:4000/api/health)" = 200 ] && [ "$(curl -s -o /dev/null -w '%{http_code}' localhost:3000/)" = 200 ] && break; sleep 2; done
   .claude/skills/run-project/scripts/status.sh
   ```
   The first request to each page is slow while Next.js compiles it; later ones are fast.

4. **Tell the user** what is running and where (web, API docs, Mailpit), and how to stop it.

## Status

```bash
.claude/skills/run-project/scripts/status.sh
```

Shows container states and whether the API, web app, Swagger and Mailpit answer. `API … 503` means the API runs but cannot reach Postgres.

## Stop

```bash
.claude/skills/run-project/scripts/stop.sh          # the dev servers only
.claude/skills/run-project/scripts/stop.sh --all    # and the Docker services (data is kept)
```

`stop.sh` only stops processes whose working directory is inside this repository, because the user runs other Node projects on the same machine. Stop what you started in this session; ask before stopping anything else. Never run `docker compose down -v`: it deletes the database volume.

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| `Unable to find package manager binary` | pnpm not on PATH. Use the scripts (they add a shim), or ask the user to run `corepack enable pnpm`. |
| Port 3000 or 4000 in use | `doctor.sh` names the process. If it is this project's old dev server, `stop.sh`; if it belongs to something else, ask the user. |
| Port 5434 / 9100 / 8025 taken by something other than Docker | Set the matching `*_HOST_PORT` variable and update `apps/api/.env`. |
| `ECONNREFUSED` to Postgres, health 503 | Containers stopped (Docker Desktop restarts or sleep can stop them): run `up.sh`. |
| Containers `Exited` | `docker compose logs <service>`; then `up.sh`. |
| Pages that call the API error or show no data | The API is not running or crashed: check the `dev.sh` output, then `status.sh`. |
| Changes in `packages/shared` not picked up | `pnpm --filter @up-skills-hub/shared build` (the apps import its build output), then reload. |
| Next.js "another instance is running" / stale behaviour | Two `next dev` processes sharing `apps/web/.next`: `stop.sh`, then start again. (Playwright's own server on :3100 builds into `.next-e2e`, so it does not clash with the dev server.) |
| Migration errors | Read the error; fix the migration. Do not revert or drop data without asking the user. |

## Other useful commands

- New migration: `pnpm --filter api db:migration:generate <Name>` (diffs entities against the database) or `db:migration:create <Name>` (empty).
- Seed data: `pnpm --filter api db:seed`.
- After an API contract change: `pnpm --filter api openapi:export` then `pnpm --filter web api:generate`.
- Run `pnpm` commands through the shim from your own shell: `source .claude/skills/run-project/scripts/pnpm-env.sh` first.

To verify work (lint, typecheck, tests, build, e2e), use the **check-project** skill.

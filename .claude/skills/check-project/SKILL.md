---
name: check-project
description: Run Up Skills Hub's quality checks (Prettier, ESLint, TypeScript, Jest and Vitest unit tests, production build, API e2e with Supertest and Playwright user flows) and report the results honestly. Use this before saying any code change is done, finished, ready or working (CLAUDE.md requires lint, typecheck and tests for both apps), before committing or opening a PR, and whenever the user asks to run tests, run the checks, lint, typecheck, build, verify, "make sure nothing broke", or asks why a test or the build fails.
---

# Check the Up Skills Hub project

CLAUDE.md: "Before saying work is done, run lint, typecheck and tests for both apps, and say what you could not verify." This skill does that in one command and helps you read failures.

## Run

```bash
.claude/skills/check-project/scripts/check.sh            # everything (about 2 minutes)
.claude/skills/check-project/scripts/check.sh --quick    # format, lint, typecheck, unit tests (about 30 s)
```

Steps, in order: `format` (`prettier --check`), `lint`, `typecheck`, `test` (Jest for the API, Vitest for the web app and shared package), then without `--quick`: `build`, and `e2e` (API e2e against the `up_skills_hub_test` database, then Playwright on desktop and 360px). Turborepo builds `packages/shared` first where needed.

Use `--quick` while iterating; run the full set before saying work is done, before a commit, and whenever you touched the API, routes, forms or anything a Playwright spec covers.

The script finds pnpm on its own (see the run-project skill) and prints a table at the end. A failing step shows the last 25 lines of its output and the path of the full log; read the full log when that is not enough.

## What e2e needs

- **Postgres running.** If it is not, the script skips e2e and says so. Start it with `.claude/skills/run-project/scripts/up.sh`.
- **Nothing else.** Both suites use only the test database (`TEST_DATABASE_URL`). Playwright starts its own API on :4100 (`apps/web/e2e/start-api.mjs` wipes and rebuilds `up_skills_hub_test`, then serves it with a test bucket and a test mail sender) and its own Next.js server on :3100 (built into `.next-e2e`, so it runs beside the dev server). The dev stack on :3000/:4000 can keep running and is never used. **Never set `PLAYWRIGHT_PORT` or otherwise point Playwright at the dev servers: that writes test data into the dev database.**
- **One suite at a time.** `pnpm test:e2e` runs the API e2e suite, then Playwright; they share the test database, so don't start one by hand while the other runs.
- **Chromium for Playwright.** If Playwright says the browser is missing: `pnpm --filter web exec playwright install chromium`.

To run one spec or test while fixing something (after `source .claude/skills/run-project/scripts/pnpm-env.sh` so `pnpm` resolves):

```bash
cd apps/web && pnpm exec vitest run src/components/ui/button.test.tsx
cd apps/web && pnpm exec playwright test e2e/courses.spec.ts   # starts its own test servers
pnpm --filter web test:e2e:ui       # the user can watch: Playwright UI mode (same test servers and test database)
pnpm --filter web test:e2e:report   # last run's HTML report with traces of failed tests
pnpm --filter api exec jest src/modules/health
pnpm --filter api test:e2e
```

## Reading failures

- **format**: run `pnpm format` (it writes changes). Markdown files are excluded on purpose, so hand-written docs are never reformatted.
- **lint / typecheck**: fix the code; do not add `eslint-disable` or `@ts-expect-error` to get green unless there is a real reason, and then explain it in a comment.
- **Playwright timeouts** while the dev server compiles a page for the first time can be slowness rather than a bug. Re-run the single spec; if it passes repeatedly on its own, say it was flaky and why. Do not raise timeouts to hide a real failure.
- **API e2e `ECONNREFUSED`**: Postgres is down; see run-project.
- **A test fails in code you did not touch**: say so rather than changing that test to pass.

## Report

Give the user the table from the script, in words: what passed, what failed (with the cause, and whether you fixed it), and what was skipped or could not be verified, such as e2e without Docker or pages only checked at one width. Never describe skipped checks as passing.

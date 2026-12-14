# Up Skills Hub

Website and Talent Marketplace for Up Skills Hub, an IT training centre in Kigali, Rwanda.

- Requirements: [`docs/SRD.md`](docs/SRD.md)
- Design system: [`DESIGN.md`](DESIGN.md)
- Engineering conventions: [`CLAUDE.md`](CLAUDE.md)

## Stack

| Part              | Technology                                                              |
| ----------------- | ----------------------------------------------------------------------- |
| `apps/api`        | NestJS 11, TypeORM 1.x, PostgreSQL 17, nestjs-zod, Swagger              |
| `apps/web`        | Next.js 16 (App Router), React 19, Tailwind CSS 4, next-intl            |
| `packages/shared` | Zod schemas, enums, error shape and the RWF formatter used by both apps |
| `packages/config` | Shared TypeScript, ESLint and Prettier settings                         |

## Getting started

Requirements: Node 22+, Docker.

```bash
corepack enable pnpm                 # once, puts the pinned pnpm on your PATH
pnpm install
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
docker compose up -d                 # Postgres :5434, S3 :9100, Mailpit :8025
pnpm --filter api db:migrate
pnpm dev                             # web http://localhost:3000, API http://localhost:4000/api
```

API docs: http://localhost:4000/docs. Emails sent in development: http://localhost:8025.

## Checks

```bash
pnpm lint && pnpm typecheck && pnpm test
pnpm --filter web exec playwright install chromium   # once
pnpm test:e2e                                        # needs docker compose running
```

See the Commands section of `CLAUDE.md` for migrations, seeding and regenerating the typed API client.

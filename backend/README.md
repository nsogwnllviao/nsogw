# Novis Backend

NestJS modular monolith for the Edu Smart / Novis platform (Scope 1).

## Stack

- NestJS 11 + Fastify
- PostgreSQL 16 + pgvector (via Docker)
- Prisma 7
- Redis 7 + BullMQ (ready)
- MinIO (S3-compatible object storage)
- OpenAPI / Swagger at `/docs`

## Prerequisites

- Node.js 20+
- Docker Desktop (for Postgres, Redis, MinIO)

## Quick start

```bash
# 1. Copy env (already present as .env.example)
cp .env.example .env

# 2. Start infrastructure
docker compose up -d

# 3. Generate Prisma client & apply schema
npm run prisma:generate
npm run prisma:migrate

# 4. Run API (default http://localhost:3001)
npm run start:dev
```

Useful endpoints:

- Liveness: `GET /health`
- Readiness: `GET /ready`
- Swagger: `http://localhost:3001/docs`
- API prefix: `/api/v1`

## Scripts

| Script | Description |
|---|---|
| `npm run start:dev` | Watch mode |
| `npm run build` | Compile |
| `npm run start:prod` | Run compiled app |
| `npm run prisma:generate` | Generate Prisma Client |
| `npm run prisma:migrate` | Create/apply migrations |
| `npm run prisma:studio` | Prisma Studio |
| `docker compose up -d` | Start Postgres, Redis, MinIO |

## Project layout

```
backend/
  src/
    common/          # config, shared utilities, auth primitives
    modules/         # bounded-context modules (health, profile, …)
    prisma/          # Prisma Nest module
    generated/       # Prisma Client (generated, gitignored)
  prisma/            # schema & migrations
  docker-compose.yml
```

## Profile module (`/api/v1/me`)

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/v1/me` | Current user profile |
| `PATCH` | `/api/v1/me` | Update / complete profile (student grade+subjects, parent child invite) |
| `GET` | `/api/v1/me/children` | Linked children (parent only) |

Auth (temporary until Identity JWT): allowed **only** when `NODE_ENV` is `development` or `test`, via `Authorization: Bearer <user-uuid>`.

Any other environment (including `production`, `staging`, or unset) **always rejects** UUID-bearer auth. There is no escape hatch — use Identity JWT before deploying.

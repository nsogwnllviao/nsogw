---
name: nowvis-env
description: Detect whether the checkout runs on a local machine or on the staging/production server, and gate server-only actions.
---

# nowvis-env — local vs server detection

Load this skill FIRST whenever a task may touch staging, production, docker deploy, migrations, or real user data. The assistant is usually on a local machine with no server access; sometimes it runs on the server. Never assume — always detect.

## Detect (read-only, never print secrets)

1. From the repo root run `sh ops/staging/env-detect.sh`. It prints `NOWVIS_WHERE=local|server` and `NOWVIS_ENV=...`.
2. Trust order: `NOWVIS_ENV` env var → gitignored `.server-marker` file at repo root (contains `staging` or `production`) → `NOWVIS_ENV`/`NOWVIS_WHERE` inside the gitignored `.env` or `.env.staging` → running `nowvis-*` containers as a hint only (and only when nothing above was set). `NOWVIS_ENV` names the environment (`local|staging|production`); `NOWVIS_WHERE` is just a `server|local` hint: in `.env.staging` it implies `staging`, in `.env` it needs `NOWVIS_ENV` (never guessed).
3. Never `cat` an env file. If you must inspect one, redact values: `sed 's/=.*/=<redacted>/' .env.staging | head -30`.
4. Server setup (run once per server checkout, by a human): `echo staging > .server-marker` (or `production`), or set `NOWVIS_WHERE=server` (+ `NOWVIS_ENV=staging`) in `.env.staging`, or export `NOWVIS_ENV=staging` in the shell profile. Local setup: `NOWVIS_WHERE=local` in `.env`.

## Gate

- `NOWVIS_WHERE=local` (the default — including right now, no server access): do NOT run `docker compose up`, remote `prisma migrate deploy`, or any SSH/deploy step. Prepare everything locally and print the exact server handoff commands instead.
- `NOWVIS_WHERE=server`: announce `NOWVIS_ENV` (staging vs production) before doing anything mutating. Production needs explicit human `CONFIRM_PROD=yes` for every mutating step; staging proceeds after a fresh backup.
- Ambiguous (containers running but no marker/var): stop and ask the human which environment this is. Never guess production.

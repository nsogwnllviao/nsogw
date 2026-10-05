# Novis multi-agent workflow (OpenCode)

## Project recap

NestJS modular monolith (`backend/`: identity, profile, media, billing,
ai-tutor, analytics, workspace, exam, health, mail; Fastify; Prisma 7 +
Postgres pgvector) + Next.js 16 app (`frontend/`: `lib/`, `stores/`,
`app/`) behind `nginx/` as the only public port. No root workspace.
Launch-gate issues (epic #4) run in number order; manual-verification /
human-test issues were deleted 2026-10-06, so only technical work remains.
The out-of-scope list
(teacher plans, `schools`/`classrooms`, SMS/push, microservices, …) is
never built. CI jobs `backend`, `frontend`, `integration`, `docker` must
all pass. Full conventions live in `AGENTS.md` + the issues;
`opencode.json` injects `AGENTS.md` as instructions for every agent —
agent prompts only add role-specific deltas.

## Topology

| Agent | Mode | Model | Owns |
|---|---|---|---|
| `novis-orchestrator` | primary (default) | Muse Spark 1.3 Free | plan, decompose, dispatch, conflict resolution, final gate |
| `novis-backend` | subagent | Muse Spark 1.3 Free | `backend/**`, `prisma/**` |
| `novis-frontend` | subagent | Muse Spark 1.3 Free | `frontend/**` |
| `novis-explorer` | subagent, read-only | space Bunny free | recon, `file:line` findings |
| `novis-reviewer` | subagent, read-only | Muse Spark 1.3 Free | standards + security gate |
| `novis-ops` | subagent, read-only | space Bunny free | CI-parity verification |
| `novis-deploy` | subagent, no edits | space Bunny free | staging deploy on server (backup-first), handoff print on local |

Model rationale: strong model (Spark) where reasoning matters
(decomposition, NestJS/Next.js implementation, security review); fast
model (Bunny) where work is mechanical (scouting, running lint/test/
build). `subagent_depth: 1` prevents nested spawning. Directory-scoped
edit permissions give each implementer exactly one tree, so parallel
subagents cannot clobber each other; the curriculum pair
(`frontend/src/lib/curriculum` ↔
`backend/src/modules/ai-tutor/domain/subjects.ts`) is always a single
subtask with a sync check.

## Standard flow

```
/novis-task <item or issue, e.g. "item 10" / "#14">
  orchestrator → explorer (scout) → backend + frontend (parallel,
    contract-first) → reviewer → ops → report
/novis-next            # next open launch-gate issue in order → task flow above,
                       # then deploy via @novis-deploy (server/staging) or print
                       # the server handoff (local)
/novis-review [scope]   # read-only gate, VERDICT + fix table
/novis-verify [e2e]     # CI parity sweep, no edits
```

Environment rule: `novis-env` skill decides local vs server on every run
that may touch staging/prod. Local = prepare + print handoff, never deploy.
Staging flow lives in the `novis-staging` skill, `ops/staging/README.md`,
and `.env.staging.example`; `@novis-deploy` executes it after green gates.

Manual equivalent: `@novis-backend …`, `@novis-frontend …`, etc.
Subagents return short handoffs (files, behavior, test evidence,
open questions) — never full file dumps.

## Files

- `opencode.json` — default model Spark, `small_model` Bunny,
  `default_agent: novis-orchestrator`, `instructions: [AGENTS.md]`, safe bash baseline (`ask` default, allowlist for
  lint/test/build/prisma/compose, `rm -rf` denied).
- `.opencode/agents/novis-*.md` — role prompts with scoped permissions.
- `.opencode/commands/novis-{task,next,verify,review}.md` — slash commands.
- `.opencode/skills/novis-{env,staging}/SKILL.md` — env detection + staging deploy.
- `ops/staging/{README.md,env-detect.sh}` + `.env.staging.example` — server guide.

## Maintenance

- New module or convention? Update `AGENTS.md` once — all agents inherit
  it. Touch agent prompts only for role-behavior changes.
- New repeatable workflow? Add one `.opencode/commands/*.md` file.
- After any config/agent/command change: quit and restart OpenCode
  (config loads once at startup).

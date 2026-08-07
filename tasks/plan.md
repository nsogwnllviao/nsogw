# Implementation Plan: Resolve Profile Code-Review Findings

## Overview

Address the **Critical** and **Required** findings from the Profile module `/code-review-and-quality` review, plus a small set of high-value **Optional/Nit** cleanups that reduce future debt. Scope is backend-only hardening of the existing Profile module and temporary auth bridge — not new Profile features, not Identity JWT replacement.

## Architecture Decisions

- **Keep check-then-act phone lookup**, but treat DB unique violations as the source of truth: catch Prisma `P2002` on `users.phone` (and `students.invite_code` if hit) and map to `ProfileDomainError('CONFLICT', …)` so races never become 500s.
- **Auth allowlist**, not JWT yet: UUID-bearer is allowed only when `NODE_ENV` is `development` or `test`. All other values (including unset, `production`, `staging`) reject the bridge. Real JWT stays Identity’s job.
- **Parent completion stays derived** from linked children count — remove unused `markCompleted` from the parent persist path rather than inventing a second completion flag.
- **Defer** curriculum subject allowlisting and invite-code enumeration hardening (Optional/FYI) unless product asks; they are not merge blockers from the review.

## Task List

### Phase 1: Correctness (Required)

- [x] Task 1: Map Prisma unique-constraint errors to profile CONFLICT
- [x] Task 2: Strengthen `profileCompletedAt` regression test
- [x] Task 3: Remove dead parent `markCompleted` field

### Checkpoint: Correctness
- [x] Profile tests pass (`npm test -- --testPathPattern=profile`)
- [x] `npx tsc --noEmit` succeeds
- [x] Phone race / duplicate phone returns 409, not 500

### Phase 2: Auth safety (Critical)

- [x] Task 4: Fail closed on bearer-UUID auth in production
- [x] Task 5: Unit-test AuthGuard UUID rejection + production gate

### Checkpoint: Auth
- [x] Non-UUID bearer → 401
- [x] Production without escape hatch → auth bridge disabled / 401
- [x] Development/test behavior unchanged for existing Profile HTTP tests

### Phase 3: Small polish (Optional, same PR if still S/M)

- [x] Task 6: Deduplicate Prisma user-field updates
- [x] Task 7: Count children via Prisma `_count`

### Checkpoint: Complete
- [x] All Required + Critical acceptance criteria met
- [x] Full `npm test` green
- [x] Ready for re-review / merge

## Risks and Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Prisma 7 error import path differs from Prisma 5 | Med | Inspect generated client / `@prisma/client` exports before coding; wrap one helper used by all save methods |
| Production gate breaks a mistaken prod deploy using UUID bearer | Low (intended) | Document escape hatch in README; default fail-closed |
| Over-scoping into Identity JWT | High | Explicitly out of scope — gate only |

## Open Questions

- ~~Should the production escape hatch be `ALLOW_DEV_BEARER_AUTH=true`, or should production **always** reject bearer-UUID with no override?~~ → **Resolved:** always reject in production; no escape hatch.
- ~~Include Optional Tasks 6–7 in this PR, or ship Required+Critical only?~~ → **Resolved:** include both.

## Out of Scope (this plan)

- Full JWT Identity module
- Curriculum subject allowlist validation
- Softening `INVITE_NOT_FOUND` enumeration
- Frontend wiring to real Profile API

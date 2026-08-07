# Todo: Resolve Profile Code-Review Findings

Source: `/code-review-and-quality` on Profile module + uncommitted hardening.

**Status:** Complete (2026-08-07)

Decisions applied:
- Production always rejects UUID-bearer (no escape hatch)
- Optional Tasks 6–7 included

---

## Task 1: Map Prisma unique-constraint errors to profile CONFLICT — DONE

## Task 2: Strengthen `profileCompletedAt` regression test — DONE

## Task 3: Remove dead parent `markCompleted` field — DONE

## Checkpoint: After Tasks 1–3 — DONE

## Task 4: Fail closed on bearer-UUID auth in production — DONE

## Task 5: Unit-test AuthGuard UUID rejection + production gate — DONE

## Checkpoint: After Tasks 4–5 — DONE

## Task 6: Deduplicate Prisma user-field updates — DONE

## Task 7: Count children via Prisma `_count` — DONE

## Checkpoint: Complete — DONE

Verification:
- [x] `npx prisma validate`
- [x] `npx tsc --noEmit`
- [x] `npm test` — 38 passed

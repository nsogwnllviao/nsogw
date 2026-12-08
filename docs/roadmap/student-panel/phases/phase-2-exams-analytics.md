# Phase 2 — Exam attempts, scoring, and analytics

- **Status:** planned
- **Goal:** students can take practice exams, get auto-graded results, and see exam analytics; creators get per-question analysis.
- **Depends on:** phase 0
- **Estimate:** 8–10 days
- **Feature mapping:** capability 3 (exam builder + grade/exam analytics)

## Preconditions

- [ ] Phase 0 merged (schema + navigation)
- [ ] Existing exam builder and question bank still green

## Tasks

### 1. Domain

- [ ] `backend/src/modules/exam/domain/attempt.ts`: statuses, transitions (`in_progress → submitted → graded`), one-active-attempt rule, timer/duration helpers.
- [ ] `backend/src/modules/exam/domain/scoring.ts`: MC grading, blanks, essay handling, decimal rounding, counts, percent, topic breakdown.
- [ ] `backend/src/modules/exam/domain/exam-access.ts` (or extend `question-access.ts`): `owner|cohort|public` policy with parent/creator rules.
- [ ] `backend/src/modules/exam/domain/analytics.ts`: distribution buckets, per-question correct rate, misconception (most-picked wrong choice), topic rates, timeline.
- [ ] Specs for every rule, including denial and idempotency.

### 2. Persistence

- [ ] `ExamAttemptRepository` interface + Prisma + in-memory double.
- [ ] Methods: `createAttempt`, `findAttemptForStudent`, `findActiveAttempt`, `saveAnswers`, `submit`, `listAttemptsForExam`, `listAttemptsForStudent`, `attemptStats`.
- [ ] Efficient queries for analysis (aggregate in SQL where obvious; no N+1).
- [ ] Extend `ExamRepository` for `access`, `durationMinutes`, and public/cohort lists.

### 3. Use cases

- [ ] `start-exam-attempt.use-case.ts` (access + one active + snapshot maxScore).
- [ ] `save-attempt-answers.use-case.ts` (ownership, in-progress, question belongs to exam, choice validation).
- [ ] `submit-exam-attempt.use-case.ts` (idempotent, scoring, duration).
- [ ] `get-exam-attempt.use-case.ts` (taker serializer, no key).
- [ ] `get-exam-result.use-case.ts` (key only after submit).
- [ ] `list-exam-attempts.use-case.ts` (creator/staff).
- [ ] `get-exam-analysis.use-case.ts`.
- [ ] `get-student-exam-analytics.use-case.ts`.
- [ ] Facade methods for analytics/planner: `getStudentExamSignals`, `getRecentAttempts`.

### 4. Controllers, DTOs, serializers

- [ ] Extend `exam.controller.ts` or add `exam-attempts.controller.ts` with the routes from `03-api-contracts.md`.
- [ ] Add `serializeExamForAttempt` that strips `correctKey`, `essayRubric`, `source`, `visibility`.
- [ ] Extend `CreateExamDto`/`GenerateExamDto` with `access` and `durationMinutes`.
- [ ] Autosave throttle 60/60s; submit idempotent.
- [ ] Tests: serializer never leaks keys; 403/404 for wrong access; conflict after submit.

### 5. Integrate with analytics

- [ ] Add `examPerformance` to the progress payload (additive): attempts count, average percent, last score, topic accuracy.
- [ ] Make `build-progress` accept exam signals; keep existing score fields/behavior for clients that only use chat data (adjust gradually, documented in the DTO).
- [ ] Desktop `lastExamScore` and `nextExam` sections now populate.

### 6. Frontend

- [ ] Extend `lib/api/exams.ts` and `lib/exams/types.ts` with attempt/result/analysis types.
- [ ] `ExamTabs`: my exams / take / analytics.
- [ ] `ExamTakeWorkspace`: navigator, timer, debounced autosave, submit confirm, unload guard, no key rendering.
- [ ] `ExamResultWorkspace`: score ring, counts, per-question review, essay pending, topic CTA.
- [ ] `ExamAnalyticsWorkspace`: student trend + teacher analysis (role-aware).
- [ ] Update `ExamDetailWorkspace` with "شروع آزمون" when allowed.
- [ ] Loading/error/empty states; mobile layout.

### 7. PDF (optional in this phase)

- [ ] Single-attempt result PDF using the existing font/RTL helper.
- [ ] Filename: `novis-exam-result-<attemptSlug>.pdf`.

### 8. E2E

- [ ] Create public exam → start → autosave → submit → result shows key → analysis counts.
- [ ] Before submit, response has no key.
- [ ] Non-owner student/parent denied.
- [ ] Double submit returns the same result.

## Acceptance criteria

- [ ] Student can take a ready public/cohort exam end-to-end.
- [ ] Auto-grading is correct for correct/wrong/blank; essays are not auto-scored.
- [ ] Answer key is never exposed before submit (unit + e2e).
- [ ] Creator sees participant list and per-question analysis; unrelated users get 403/404.
- [ ] Exam signals feed the dashboard/desktop without breaking existing fields.
- [ ] Gates green.

## Out of scope

- Proctoring, anti-cheat, scheduled high-stakes exams.
- LLM essay grading (flag exists, implementation later).
- Assignment model (see decision D2).

## Verification

```bash
cd backend && npm run lint:check && npm run test:ci && npm run build
npm run test:e2e -- --runInBand --forceExit
cd ../frontend && npm run lint && npm run build
```

## Suggested PRs

1. `feat(exam): attempt domain, scoring, and access policy`
2. `feat(exam): attempt endpoints and analytics`
3. `feat(exam): take/result/analysis UI`

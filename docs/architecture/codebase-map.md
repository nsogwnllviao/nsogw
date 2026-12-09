# Novis codebase map

Evidence-backed module index. Commands, gates, and conventions live in the root `AGENTS.md` — this file only maps **what lives where** so agents can find owners fast. Every path below was verified against the tree; if a path stops existing, fix this file when you touch that code.

## Backend — `backend/src/` (NestJS 11 + Fastify, prefix `/api/v1`, `main.ts` → `app.module.ts`)

| Module | Owns | Entry / key files | Tests |
|---|---|---|---|
| `common/auth` | JWT guard, `Bearer <uuid>` dev/test bypass | `auth.guard.ts` (+ `auth.guard.spec.ts`) | `auth.guard.spec.ts` |
| `common/config` | env validation, boot hard-fails | `env.validation.ts`, `configuration.ts` | `env.validation.spec.ts` |
| `common/http` | throttler/rate limits, multipart | `rate-limit.spec.ts`, `register-multipart.ts` | `rate-limit.spec.ts` |
| `common/logging` | Pino, error reporting, redaction | `error-report.ts` | `pino-transport.spec.ts`, `error-report.spec.ts` |
| `modules/identity` | register/login/refresh/logout, password reset, email verify | `application/`, `dto/`, `infrastructure/` | `testing/` + `*.spec.ts` |
| `modules/profile` | user profile, student onboarding, invite codes, parent-child link, weekly study target | `application/`, `dto/` | `testing/` + `*.spec.ts` |
| `modules/media` | uploads, MinIO signed URLs | `application/`, `infrastructure/` | `testing/` + `*.spec.ts` |
| `modules/billing` | Zarinpal checkout/callback/webhook, fake gateway (non-prod only), plans | `application/`, `domain/`, `dto/` | `testing/` + `*.spec.ts` |
| `modules/ai-tutor` | conversations, Socratic FA tutoring, quotas, OCR states | `application/`, `domain/subjects.ts`, `infrastructure/` | `testing/` + `*.spec.ts` |
| `modules/analytics` | dashboards, widget prefs, `/dashboard/desktop` aggregate, weekly PDF + Persian font asset | `application/`, `domain/desktop.ts`, `assets/NotoNaskhArabic-Regular.ttf` | `testing/` + `*.spec.ts` |
| `modules/workspace` | tasks, study sessions/stats (`/study/*`), `StudyController`, `getStudyOverview` facade | `application/`, `domain/study-*.ts`, `dto/` | `testing/` + `*.spec.ts` |
| `modules/exam` | exams, question bank, attempts/autosave/auto-grading, exam analytics + student exam signals | `application/*attempt*`, `domain/{attempt,scoring,exam-access,analytics}.ts`, `exam-attempts.controller.ts`, `dto/exam-attempt*.ts` | `testing/` + `*.spec.ts` |
| `modules/health` | `GET /health`, `/ready` (unprefixed) | module dir | — |
| `modules/mail` | console (dev) / SMTP (prod) mail driver | `domain/`, `infrastructure/` | `testing/` |
| `prisma/` | schema, migrations, question-bank seed | `schema.prisma`, `migrations/`, `run-seed-questions.cjs` | — |

Unit specs: 58 `*.spec.ts` under `backend/src` (rootDir `src`). E2E: single suite `backend/test/app.e2e-spec.ts` (needs live Postgres).

## Sync hazards (single-subtask updates, never two parallel edits)

- **Curriculum duplication**: `frontend/src/lib/curriculum/` (`grades.ts`, `subjects.ts`, `textbooks.ts`, `types.ts`, `index.ts`) ↔ `backend/src/modules/ai-tutor/domain/subjects.ts`.
- **Persian PDF font** must exist in both `backend/src/modules/analytics/assets/` and `dist/...` after build (CI asserts).

## Frontend — `frontend/src/` (Next.js 16, RTL Persian UI)

- `app/`: routes — `login`, `register`, `forgot-password`, `reset-password`, `verify-email`, `home`, `study`, `chat/[conversationId]`, `exams`, `exams/[id]/take`, `exams/attempts/[attemptId]/result`, `exams/analysis`, `question-bank`, `tasks`, `billing/result`, `profile`, `terms`, `privacy`.
- `lib/`: `api/client.ts` (single 401 retry + cross-tab refresh lock), `auth`, `billing`, `chat`, `curriculum`, `dashboard`, `desktop`, `study`, `exams`, `tasks`, `calendar`, `legal`.
- `components/desktop/`: prefs-ordered widget home (`StudentDesktop`, `WidgetGrid`, `WidgetShell`, `CustomizeDrawer`); `components/study/`: timer, session form/stats/list workspace; `stores/study-timer-store.ts` persists timer timestamps.
- `components/exams/`: builder/detail list plus `ExamTabs`, `ExamTakeWorkspace` (timer, debounced autosave, no key before submit), `ExamResultWorkspace`, `ExamAnalyticsWorkspace`.
- `stores/` (Zustand), `components/`, `contexts/`.

## Gateway — `nginx/default.conf`

Single public listener: `/health`, `/ready`, `/docs*`, `/api/` (prefix preserved) → `api:3001`; `/novis/` → MinIO path-style; `/` → `web:3000`. SSE needs buffering off + long timeouts.

## Sources of truth (do not duplicate)

- Behavior/commands/gates → root `AGENTS.md`.
- Agent topology → `.opencode/README.md`.
- Product history/intent → `docs/technical-architecture.md` (current) and `docs/edusmart-*.md` (historical, see `docs/README.md`).
- Staging ops → `ops/staging/README.md`; backup/restore → `ops/postgres/README.md`.

# معماری فنی پلتفرم Novis (وضعیت پیاده‌سازی‌شده)

**محصول:** Novis (نوویس) — پلتفرم هوشمند آموزشی پایه‌های اول تا دوازدهم  
**مخاطبان:** تیم توسعه، Tech Lead، DevOps، مالک محصول  
**وضعیت سند:** معماری as-built اسکوپ ۱ (B2C دانش‌آموز و ولی)  
**تاریخ:** مرداد ۱۴۰۵  
**هم‌راستا با:** `edusmart-mvp.md` · `edusmart-prd.md` · `edusmart-roadmap.md` · `edusmart-backend-architecture.md`

> این سند **وضعیت واقعی کد** را توصیف می‌کند، نه فقط پیشنهاد هدف. سند `edusmart-backend-architecture.md` پیشنهاد تکاملی (Modular Monolith → Microservices-lite) است؛ اینجا مشخص می‌شود چه چیزی امروز ساخته شده، چگونه به هم وصل است، و چه بخش‌هایی هنوز فقط در زیرساخت آماده‌اند.

---

## ۱. خلاصه اجرایی

Novis امروز یک **مونولیت ماژولار (Modular Monolith)** است:

| لایه | فناوری واقعی |
|---|---|
| وب | Next.js ۱۶ + React ۱۹ + TypeScript + Tailwind ۴ |
| API | NestJS ۱۱ روی Fastify، پیشوند `/api/v1` |
| دیتابیس | PostgreSQL ۱۶ (ایمیج `pgvector/pgvector:pg16`) + Prisma ۷ |
| احراز هویت | JWT access (۱۵ دقیقه) + JWT refresh (۷ روز) |
| هوش مصنوعی | Provider سازگار با OpenAI Chat Completions |
| استقرار محلی | Docker Compose برای Postgres / Redis / MinIO؛ API و وب روی میزبان یا کانتینر |

نقش‌های فعال محصول در اسکوپ ۱: **دانش‌آموز** و **ولی**. نقش‌های `teacher`، `school_admin` و `platform_admin` در اسکیما وجود دارند ولی مسیر محصولی ندارند.

قابلیت‌های زنده:

- ثبت‌نام / ورود / نوسازی نشست / خروج / درخواست بازیابی رمز (بدون ارسال ایمیل)
- پروفایل و onboarding دانش‌آموز (پایه، رشته، دروس، کد دعوت)
- پیوند ولی ↔ فرزند با کد `NOVIS-XXXX`
- معلم هوشمند سقراطی با سهمیه ۱۰ پرسش در روز تقویم تهران
- داشبورد پیشرفت دانش‌آموز و ولی (امتیاز از سیگنال گفتگو، نه آزمون جدا)
- گزارش هفتگی PDF با فونت فارسی

---

## ۲. زمینه سیستم

```mermaid
flowchart TB
  subgraph Users["کاربران"]
    S[دانش‌آموز]
    P[ولی]
  end

  subgraph Client["کلاینت"]
    WEB["Next.js PWA<br/>localhost:3000"]
  end

  subgraph Backend["Novis API — NestJS + Fastify<br/>localhost:3001"]
    ID[Identity]
    PR[Profile]
    AI[AI Tutor]
    AN[Analytics]
    H[Health]
  end

  PG[(PostgreSQL 16)]
  LLM["LLM سازگار با OpenAI<br/>مثلاً GapGPT / OpenAI"]
  RD[(Redis 7 — آماده‌سازی)]
  MN[(MinIO — آماده‌سازی)]

  S --> WEB
  P --> WEB
  WEB -->|"rewrite /api/v1/*"| Backend
  ID --> PG
  PR --> PG
  AI --> PG
  AI --> LLM
  AN --> PG
  H --> PG
  Backend -.-> RD
  Backend -.-> MN
```

مرورگر هرگز مستقیم به Postgres یا LLM وصل نمی‌شود. فرانت فقط HTTP JSON (و PDF باینری) می‌زند؛ بازنویسی Next.js درخواست‌های `/api/v1` را به Nest پروکسی می‌کند.

---

## ۳. استک فنی (as-built)

### ۳.۱ هسته

| نقش | انتخاب | محل |
|---|---|---|
| Runtime | Node.js ≥ ۲۲.۱۲ (بک‌اند)، ≥ ۲۰.۹ (فرانت) | `package.json` هر پکیج |
| زبان | TypeScript ۵.x strict | کل ریپو |
| وب | Next.js ۱۶.۳، App Router، `output: standalone` | `frontend/` |
| UI | React ۱۹، Tailwind ۴، Framer Motion، Lucide | `frontend/src/components` |
| حالت کلاینت | Zustand (auth store) | `frontend/src/stores/auth-store.ts` |
| HTTP کلاینت | Axios با interceptor نوسازی توکن | `frontend/src/lib/api/client.ts` |
| API | NestJS ۱۱ + Fastify | `backend/src/main.ts` |
| اعتبارسنجی ورودی | class-validator + ValidationPipe سراسری | whitelist + forbidNonWhitelisted |
| اعتبارسنجی env | Zod | `backend/src/common/config/env.validation.ts` |
| مستند API | Swagger / OpenAPI در `/docs` | Bearer JWT |
| لاگ | Pino (`nestjs-pino`)، redact هدر Authorization | سطح از `LOG_LEVEL` |
| محدودسازی نرخ | `@nestjs/throttler` ثبت شده (۱۲۰ req / ۶۰s) | **Guard سراسری هنوز وصل نیست** |

### ۳.۲ داده و جانبی

| نقش | وضعیت |
|---|---|
| PostgreSQL ۱۶ + pgvector | **در حال استفاده** — منبع حقیقت |
| Prisma ۷ + `@prisma/adapter-pg` | **در حال استفاده** — migration در `backend/prisma/migrations` |
| Redis ۷ | کانتینر و env آماده؛ **کد اپ هنوز به Redis وصل نیست** |
| MinIO | باکت `novis` ساخته می‌شود؛ **ماژول Media وجود ندارد** |
| BullMQ / ioredis | در `package.json` هستند؛ **worker / صف در src نیست** |
| Refresh session | **PostgreSQL** `refresh_sessions` — چرخش jti، خانواده نشست، grace ۱۰ ثانیه؛ Redis هنوز به اپ وصل نیست |

### ۳.۳ هوش مصنوعی

| جزء | پیاده‌سازی |
|---|---|
| قرارداد | `LlmProvider.complete({ messages })` |
| آداپتر | `OpenAiCompatibleLlmProvider` → `POST {baseUrl}/chat/completions` |
| تنظیم | `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL`, `LLM_TIMEOUT_MS` |
| رفتار بدون کلید | خطای دامنه `LLM_UNAVAILABLE` → HTTP ۵۰۳ |
| استریم | **هنوز نیست** — پاسخ کامل برمی‌گردد |
| RAG / pgvector | ایمیج آماده است؛ **ایندکس کتاب درسی در DB نیست** — کاتالوگ در فرانت و prompt سیاست دامنه است |

---

## ۴. ساختار ریپازیتوری

ریپو یک workspace ساده است (نه monorepo با `packages/api-types`؛ تایپ‌ها در هر سمت جدا تکرار شده‌اند).

```
EDU/
  docs/                          # محصول، PRD، پیشنهاد معماری، این سند
  design-system/edusmart/        # مشخصات صفحات UI
  docker-compose.yml             # استک کامل: postgres + redis + minio + api + web
  docker-compose.dev.yml         # فقط infra؛ API و وب روی میزبان
  backend/
    src/
      main.ts                    # bootstrap Fastify، CORS، prefix، Swagger
      app.module.ts              # ترکیب ماژول‌ها
      common/                    # config، AuthGuard، CurrentUser
      prisma/                    # PrismaService سراسری
      generated/prisma/          # کلاینت تولیدشده Prisma
      modules/
        health/
        identity/
        profile/
        ai-tutor/
        analytics/
    prisma/schema.prisma
    prisma/migrations/
    Dockerfile
    docker-entrypoint.sh         # prisma migrate deploy سپس node dist/main.js
  frontend/
    src/
      app/                       # صفحات App Router
      components/
      contexts/
      stores/
      lib/api|auth|chat|dashboard|curriculum
    Dockerfile
```

### ۴.۱ صفحات فرانت

| مسیر | گارد | محتوا |
|---|---|---|
| `/` | عمومی | لندینگ |
| `/login` `/register` `/forgot-password` | `guestOnly` | فرم‌های هویت |
| `/profile` | `requireAuth` | onboarding / ویرایش پروفایل |
| `/home` | `requireAuth` + `requireProfile` | داشبورد دانش‌آموز یا ولی |
| `/chat` | احراز هویت دانش‌آموز | گفتگوی جدید |
| `/chat/[conversationId]` | احراز هویت دانش‌آموز | نخ گفتگو |

اگر پروفایل کامل نباشد، `AuthGuard` کاربر را به `/profile` می‌فرستد.

---

## ۵. استقرار و شبکه

### ۵.۱ توسعه روی میزبان

```mermaid
flowchart LR
  BROWSER["مرورگر :3000"] --> NEXT["next dev"]
  NEXT -->|"rewrite /api/v1"| NEST["nest start:dev :3001"]
  NEST --> PG[(postgres :5432)]
  NEST --> LLM[LLM HTTP]
  COMPOSE["docker-compose.dev.yml"] --> PG
  COMPOSE --> RD[(redis :6379)]
  COMPOSE --> MN[(minio :9000 / :9001)]
```

فرانت `NEXT_PUBLIC_API_URL=/api/v1` دارد؛ Axios به همان origin می‌زند و Next به `API_PROXY_TARGET` (پیش‌فرض `http://localhost:3001`) پروکسی می‌کند. CORS روی API برای `http://localhost:3000` و `127.0.0.1:3000` باز است.

### ۵.۲ استک کامل Docker

```mermaid
flowchart TB
  U[کاربر] --> WEB["novis-web :3000"]
  WEB -->|"API_PROXY_TARGET=http://api:3001"| API["novis-api :3001"]
  API --> PG[(novis-postgres)]
  API --> RD[(novis-redis)]
  API --> MN[(novis-minio)]
  INIT[minio-init] --> MN
  API -->|"healthcheck GET /health"| API
  WEB -->|"healthcheck GET /"| WEB
```

ورود API: `docker-entrypoint.sh` اول `prisma migrate deploy` اجرا می‌کند، بعد `node dist/main.js`. کاربر غیر root (`nestjs` / `nextjs`). ایمیج‌ها multi-stage روی `node:22-alpine` هستند.

پورت‌های پیش‌فرض:

| سرویس | پورت |
|---|---|
| وب | ۳۰۰۰ |
| API | ۳۰۰۱ |
| Swagger | ۳۰۰۱ `/docs` |
| Postgres | ۵۴۳۲ |
| Redis | ۶۳۷۹ |
| MinIO API / Console | ۹۰۰۰ / ۹۰۰۱ |

---

## ۶. معماری بک‌اند: لایه‌ها و قوانین مرزی

هر دامنه کسب‌وکار یک ماژول Nest است با لایه‌های یکسان:

```
modules/<name>/
  <name>.module.ts
  <name>.controller.ts          # HTTP فقط: گارد، DTO، serialize
  <name>.exception-filter.ts    # DomainError → { statusCode, code, message }
  application/
    <name>.facade.ts            # تنها ورودی بین‌ماژولی
    *.use-case.ts
  domain/                       # قوانین خالص، بدون Nest/Prisma
  infrastructure/
    persistence/                # interface + Prisma adapter
    llm/                        # فقط ai-tutor
  dto/
  testing/                      # in-memory برای تست واحد
```

قوانین مرزی (در کد رعایت شده، با یک استثنای Identity):

1. Controller منطق کسب‌وکار ندارد؛ به Facade یا Use Case همان ماژول می‌سپارد.
2. ماژول دیگر **Repository** را import نمی‌کند؛ فقط **Facade** عمومی.
3. Provider خارجی پشت Symbol/Interface است (`CONVERSATION_REPOSITORY`, `LLM_PROVIDER`, `PROFILE_REPOSITORY`).
4. PrismaModule سراسری است، اما Analytics جدول اختصاصی ندارد و از Facadeهای Profile و AI Tutor می‌خواند.
5. **استثنا:** `IdentityFacade` برای ساخت کاربر و بررسی ایمیل مستقیماً `PrismaService` را صدا می‌زند (ثبت‌نام باید ردیف `students`/`parents` بسازد). پروفایل پس از صدور توکن از `ProfileFacade` خوانده می‌شود.

```mermaid
flowchart TB
  CTRL[Controller] --> FAC[Facade]
  FAC --> UC[Use Cases]
  UC --> DOM[Domain policies]
  UC --> REPO["Repository interface"]
  REPO --> PRISMA[Prisma adapter]
  PRISMA --> DB[(PostgreSQL)]
  UC --> EXT[LLM / PDFKit]
```

---

## ۷. نقشه ماژول‌ها و وابستگی‌ها

```mermaid
flowchart TB
  APP[AppModule]
  APP --> CFG[ConfigModule + Zod]
  APP --> JWT[JwtModule سراسری]
  APP --> LOG[LoggerModule Pino]
  APP --> THR[ThrottlerModule]
  APP --> PRISMA[PrismaModule سراسری]
  APP --> H[HealthModule]
  APP --> I[IdentityModule]
  APP --> P[ProfileModule]
  APP --> A[AiTutorModule]
  APP --> N[AnalyticsModule]

  I -->|imports ProfileFacade| P
  A -->|imports ProfileFacade| P
  N -->|imports ProfileFacade| P
  N -->|imports AiTutorFacade| A

  I --> TOK[TokenService]
  TOK --> RTS[PrismaRefreshTokenStore]
  RTS --> PG[(PostgreSQL refresh_sessions)]
  A --> LLM[OpenAiCompatibleLlmProvider]
```

`IdentityModule` فقط `TokenService` را export می‌کند (برای استفاده‌های بعدی). `AuthGuard` در هر ماژول محافظت‌شده به‌صورت provider محلی ثبت شده و کاربر را از JWT (و در `development`/`test` از UUID خام) بارگذاری می‌کند.

### ۷.۱ Health

- مسیر بدون پیشوند API: `GET /health` (liveness) و `GET /ready` (یک `SELECT 1` روی Postgres).
- Healthcheck داکر API همان `/health` است.

### ۷.۲ Identity

**مسئولیت:** ثبت‌نام دانش‌آموز/ولی، ورود، چرخش refresh، خروج، درخواست بازیابی رمز.

| مسیر | توضیح |
|---|---|
| `POST /api/v1/auth/register` | ایمیل یکتا، رمز ≥ ۸، نقش `student` یا `parent`، وضعیت `active`، ساخت پوسته `students` یا `parents` |
| `POST /api/v1/auth/login` | bcrypt؛ حساب `suspended`/`inactive` ممنوع |
| `POST /api/v1/auth/refresh` | verify refresh JWT → بارگذاری کاربر → چرخش jti (یا grace) → صدور جفت جدید |
| `POST /api/v1/auth/logout` | verify refresh JWT و ابطال کل خانواده در `refresh_sessions` |
| `POST /api/v1/auth/password/reset` | اگر ایمیل وجود داشته باشد `{ ok: true }`؛ ایمیلی ارسال نمی‌شود |

توکن‌ها:

| توکن | ادعاها | عمر پیش‌فرض |
|---|---|---|
| Access | `sub`, `role`, `email`, `typ: "access"` | ۱۵ دقیقه |
| Refresh | `sub`, `jti`, `fam`, `typ: "refresh"` | ۷ روز |

رمز عبور با bcrypt (۱۰ round) در `users.password_hash`. نشست refresh در Postgres (`refresh_sessions`) است: چرخش jti در همان `fam`، پذیرش مجدد تا ۱۰ ثانیه پس از چرخش (تب‌های هم‌زمان)، و ابطال کل خانواده در صورت reuse بعد از grace.

کدهای خطا: `INVALID_CREDENTIALS` ۴۰۱، `EMAIL_TAKEN` ۴۰۹، `WEAK_PASSWORD`/`VALIDATION` ۴۰۰، `NOT_FOUND` ۴۰۴، `INACTIVE_ACCOUNT` ۴۰۳، `UNAUTHORIZED` ۴۰۱.

### ۷.۳ Profile

**مسئولیت:** نمای کاربر، تکمیل onboarding، فهرست فرزندان، اسنپ‌شات دانش‌آموز برای آنالیتیک، همگروه هم‌پایه، الزام پیوند ولی–فرزند.

Facade عمومی (`ProfileFacade`):

| متد | مصرف‌کننده |
|---|---|
| `getProfile` | HTTP `/me`، Identity پس از login، AI Tutor برای پایه/رشته در prompt |
| `updateProfile` | HTTP `PATCH /me` |
| `listChildren` | HTTP `/me/children` |
| `studentSnapshot` | Analytics |
| `listCohortStudentIds` | Analytics (میانگین هم‌پایه ناشناس) |
| `requireLinkedChild` | Analytics داشبورد ولی و PDF |

قوانین دامنه:

- پایه ۱–۱۲؛ رشته اجباری برای ۱۰–۱۲: `math-physics`، `experimental`، `humanities`، `islamic`
- حداقل یک درس تمرکز
- موبایل ایران: `09xxxxxxxxx` و یکتا
- کد دعوت دانش‌آموز: `NOVIS-` + ۴ کاراکتر از الفبای بدون ابهام؛ هنگام تکمیل پروفایل دانش‌آموز تخصیص می‌یابد
- ولی با `childInviteCode` به دانش‌آموز وصل می‌شود؛ رکورد `parent_student_links` با `relation=parent`

تکمیل پروفایل:

- دانش‌آموز: `profile_completed_at` روی `students`
- ولی: `completed` وقتی حداقل یک فرزند لینک شده باشد

### ۷.۴ AI Tutor

**مسئولیت:** گفتگو، سهمیه روزانه، سیگنال پیشرفت برای Analytics. فقط نقش `student`.

| مسیر | عمل |
|---|---|
| `GET /conversations` | خلاصه نخ‌ها |
| `POST /conversations` | شروع؛ اختیاری `firstMessage` (مصرف سهمیه) |
| `GET /conversations/quota` | `{ date, used, limit, planCode }` روز تهران؛ سقف از پلن زنده |
| `GET /conversations/:id` | نخ کامل مالک |
| `POST /conversations/:id/messages` | نوبت user+assistant + افزایش سهمیه |
| `DELETE /conversations/:id` | حذف مالک |

سیاست prompt (`prompt-policy.ts`): معلم سقراطی فارسی، مرجع کتاب درسی رسمی، بدون لو دادن جواب نهایی، حداکثر ۲۰ پیام تاریخچه به LLM.

سهمیه: کلید مرکب `(user_id, day)` روی `usage_quotas`؛ روز = تاریخ تقویم `Asia/Tehran` به‌صورت `DATE` UTC. سقف از پلن زندهٔ `BillingFacade` (رایگان ۱۰، پلن دانش‌آموز ۵۰). شمارندهٔ `used` حفظ می‌شود؛ ارتقا همان روز سقف را بالا می‌برد. خطای `DAILY_LIMIT` → ۴۲۹.

سیگنال پیشرفت (بدون جدول جدا):

- `listProgressConversations(studentId)` — شمارش پیام user/assistant per درس
- `listQuestionEvents(studentIds, since)` — هر پیام user به‌عنوان «پرسش» از حدود ۴۸ روز قبل

### ۷.۵ Analytics

**مسئولیت:** مونتاژ داشبورد از پروفایل + سیگنال گفتگو؛ PDF هفتگی. جدول اختصاصی ندارد.

| مسیر | نقش |
|---|---|
| `GET /dashboard/student` | فقط دانش‌آموز برای خودش |
| `GET /dashboard/parent/:studentId` | ولی فقط اگر لینک تأییدشده باشد |
| `GET /reports/weekly/:studentId` | دانش‌آموز برای خودش یا ولی لینک‌شده؛ `application/pdf` |

امتیاز (`progress-score.ts`) پروکسی مشارکت است نه نمره آزمون:

- پایه ۴۵ اگر درسی پرسش نداشته باشد
- `40 + 12·log2(1+questions) + 3·activeDays − 1.5·recency` سپس clamp ۱۸–۹۶
- میانگین هم‌پایه فقط اگر اندازه cohort ≥ ۲؛ وگرنه ۵۸
- تسلط مبحث از عمق پاسخ دستیار در گفتگوها
- تقویم و streak بر اساس `Asia/Tehran`

PDF با PDFKit و فونت `NotoNaskhArabic-Regular.ttf` (asset ماژول analytics که nest-cli کپی می‌کند).

---

## ۸. ارتباط بین‌ماژولی (جزئی)

```mermaid
sequenceDiagram
  participant C as Controller
  participant AN as AnalyticsFacade
  participant AP as AssembleProgress
  participant PF as ProfileFacade
  participant AF as AiTutorFacade
  participant DB as PostgreSQL

  C->>AN: getStudentDashboard / getParentDashboard
  AN->>AP: execute(studentId)
  AP->>PF: studentSnapshot(studentId)
  PF->>DB: students + users
  AP->>PF: listCohortStudentIds(grade, track, exclude)
  PF->>DB: students هم‌پایه
  AP->>AF: listProgressConversations(studentId)
  AF->>DB: conversations + message counts
  AP->>AF: listQuestionEvents([student], since)
  AP->>AF: listQuestionEvents(cohortIds, since)
  AP-->>AN: ProgressDashboard
```

ولی قبل از مونتاژ باید از `requireLinkedChild` عبور کند؛ خطای Profile به `AnalyticsDomainError` نگاشت می‌شود تا فیلتر analytics پاسخ HTTP بسازد.

معلم هوشمند برای prompt، پایه و رشته را از `ProfileFacade.getProfile` می‌گیرد — نه با JOIN مستقیم به جدول پروفایل در use case ارسال پیام.

---

## ۹. جریان‌های محصول

### ۹.۱ ثبت‌نام تا داشبورد

```mermaid
sequenceDiagram
  participant U as مرورگر
  participant FE as Next.js
  participant API as Nest API
  participant DB as Postgres

  U->>FE: POST /api/v1/auth/register
  FE->>API: register email/password/fullName/role
  API->>DB: INSERT users + students|parents
  API-->>FE: accessToken, refreshToken, expiresAt, user
  FE->>FE: localStorage novis.auth.session
  alt پروفایل ناقص
    FE->>U: /profile
    U->>API: PATCH /api/v1/me
    API->>DB: grade/track/subjects یا parent_student_links
  end
  FE->>U: /home
  FE->>API: GET /dashboard/student یا /dashboard/parent/:id
```

نشست کلاینت: `localStorage` کلید `novis.auth.session` شامل access، refresh، `expiresAt` و user. کوکی `novis_session=1` فقط پرچم UX است، نه محل توکن.

Axios روی ۴۰۱ (غیر از login/register/refresh/logout/password) یک‌بار `POST /auth/refresh` می‌زند (قفل بین‌تب + coalescing داخل تب) و درخواست اصلی را تکرار می‌کند. پس از پاسخ، `patchSessionUser` از `localStorage` تازه می‌خواند تا توکن چرخیده‌شده بازنویسی نشود. اگر refresh شکست بخورد ولی تب دیگر توکن را عوض کرده باشد، همان نشست استفاده می‌شود؛ وگرنه نشست پاک می‌شود.

`AuthGuard` سمت سرور: `Authorization: Bearer <access JWT>`. در development/test اگر توکن UUID معتبر کاربر فعال باشد هم پذیرفته می‌شود (ابزار محلی).

### ۹.۲ پیوند ولی و فرزند

```mermaid
flowchart LR
  ST[دانش‌آموز تکمیل پروفایل] --> CODE["invite_code = NOVIS-XXXX"]
  PAR[ولی PATCH /me با childInviteCode] --> FIND[findStudentIdByInviteCode]
  FIND --> LINK["INSERT parent_student_links"]
  LINK --> DASH[داشبورد ولی و PDF]
```

یکتایی لینک: `@@unique([parentId, studentId])`. فهرست فرزندان از همین جدول است.

### ۹.۳ ارسال پیام به معلم هوشمند

```mermaid
sequenceDiagram
  participant ST as دانش‌آموز
  participant API as SendMessageUseCase
  participant Q as usage_quotas
  participant LLM as LlmProvider
  participant DB as conversations/messages

  ST->>API: POST .../messages { content }
  API->>API: assertStudent, طول ≤ 8000
  API->>DB: findByIdForStudent
  API->>Q: getUsage روز تهران
  alt used >= 10
    API-->>ST: 429 DAILY_LIMIT
  else
    API->>LLM: system socratic + history
    LLM-->>API: متن دستیار
    API->>DB: appendTurn user+assistant
    API->>Q: ai_questions_used += 1
    API-->>ST: Conversation کامل
  end
```

ایجاد گفتگو همیشه یک پیام خوش‌آمد دستیار می‌گذارد. اگر `firstMessage` باشد، همان مسیر LLM و سهمیه اجرا می‌شود.

Timeout کلاینت چت ۹۰ ثانیه است (بیش از ۲۰ ثانیه پیش‌فرض Axios) چون LLM ممکن است کند باشد.

### ۹.۴ گزارش PDF

دانش‌آموز فقط `studentId === authUser.id`. ولی باید لینک داشته باشد. بقیه نقش‌ها ۴۰۳. بدنه PDF از همان `ProgressDashboard` ساخته می‌شود؛ نام فایل از `weeklyReport.fileName` می‌آید.

---

## ۱۰. پایگاه داده

منبع حقیقت: `backend/prisma/schema.prisma` — schema `public`، کلیدها UUID، زمان‌ها `created_at` / `updated_at`.

### ۱۰.۱ مهاجرت‌ها

| مهاجرت | محتوا |
|---|---|
| `20260806190000_init` | `users` + enum نقش و وضعیت |
| `20260806194900_profile_family` | نام، اعلان‌ها، `students`, `parents`, `parent_student_links` |
| `20260815080000_ai_tutor` | `conversations`, `messages`, `usage_quotas` |
| `20260816120000_refresh_sessions` | `refresh_sessions` (jti، family، انقضا، consume) |

Analytics از همین جداول مشتق می‌شود؛ جدول `learning_events` / `weakness_stats` پیشنهادی معماری هنوز ساخته نشده.

### ۱۰.۲ مدل موجودیت–رابطه

```mermaid
erDiagram
  users ||--o| students : "1:1 role=student"
  users ||--o| parents : "1:1 role=parent"
  users ||--o{ usage_quotas : "quota per day"
  users ||--o{ refresh_sessions : "refresh family"
  parents ||--o{ parent_student_links : "children"
  students ||--o{ parent_student_links : "parents"
  students ||--o{ conversations : "owns"
  conversations ||--o{ messages : "thread"

  users {
    uuid id PK
    text email UK
    text phone UK
    text password_hash
    text full_name
    enum role
    enum status
    text locale
    bool notify_email
    bool notify_sms
    bool notify_push
    timestamp created_at
    timestamp updated_at
  }

  students {
    uuid user_id PK_FK
    int grade
    text track
    text[] subjects
    text invite_code UK
    text school_name
    int birth_year
    timestamp profile_completed_at
  }

  parents {
    uuid user_id PK_FK
  }

  parent_student_links {
    uuid id PK
    uuid parent_id FK
    uuid student_id FK
    enum relation
    timestamp verified_at
  }

  conversations {
    uuid id PK
    uuid student_id FK
    text subject
    text title
    timestamp last_message_at
  }

  messages {
    uuid id PK
    uuid conversation_id FK
    enum role
    text content
    jsonb meta_json
    timestamp created_at
  }

  usage_quotas {
    uuid user_id PK_FK
    date day PK
    int ai_questions_used
    int ai_questions_limit
  }

  refresh_sessions {
    uuid jti PK
    uuid family_id
    uuid user_id FK
    timestamp expires_at
    timestamp consumed_at
    text replaced_by_jti
  }
```

### ۱۰.۳ ایندکس‌ها و قیود

| جدول | قیود مهم |
|---|---|
| `users` | unique email، unique phone |
| `students` | PK = `user_id`، unique `invite_code`، FK cascade از `users` |
| `parent_student_links` | unique `(parent_id, student_id)`، ایندکس `student_id` |
| `conversations` | ایندکس `(student_id, last_message_at)` |
| `messages` | ایندکس `(conversation_id, created_at)` |
| `usage_quotas` | PK مرکب `(user_id, day)` |
| `refresh_sessions` | PK `jti`، ایندکس `user_id` / `family_id` / `expires_at`، FK cascade از `users` |

حذف کاربر به‌صورت cascade همه پوسته نقش، لینک خانواده، گفتگوها، سهمیه و نشست‌های refresh را پاک می‌کند.

### ۱۰.۴ Enumها

```
UserRole:        student | parent | teacher | school_admin | platform_admin
UserStatus:      active | inactive | suspended | pending
FamilyRelation:  parent | guardian | other
MessageRole:     user | assistant | system
```

ثبت‌نام فعلی فقط `student`/`parent` و وضعیت `active` می‌سازد. `pending` در اسکیما هست ولی مسیر ثبت‌نام از آن استفاده نمی‌کند.

### ۱۰.۵ مالکیت داده به تفکیک ماژول

| ماژول | جداول |
|---|---|
| Identity | می‌نویسد `users` و `refresh_sessions` (+ ایجاد پوسته student/parent هنگام register) |
| Profile | `users` (نام/تلفن/اعلان)، `students`, `parents`, `parent_student_links` |
| AI Tutor | `conversations`, `messages`, `usage_quotas` |
| Analytics | هیچ — فقط خواندن از طریق Facade |
| Health | `SELECT 1` |

### ۱۰.۶ Redis و MinIO (طراحی‌شده، استفاده‌نشده در اپ)

کلیدهای پیشنهادی سند معماری بک‌اند هنوز پیاده نشده‌اند. امروز:

- Redis: AOF روشن در Compose؛ مناسب آینده برای rate limit / کش. نشست refresh دیگر در Postgres است، نه Redis.
- MinIO: باکت `novis`؛ مناسب آپلود تکلیف / OCR که در اسکوپ ۱ محصول هنوز API ندارد

---

## ۱۱. معماری فرانت

```mermaid
flowchart TB
  subgraph AppRouter
    L["/"]
    AUTH["/login /register /forgot-password"]
    PROF["/profile"]
    HOME["/home"]
    CHAT["/chat /chat/:id"]
  end

  subgraph State
    Z[Zustand auth-store]
    LS[localStorage session]
  end

  subgraph APIClient
    AX[Axios api]
    A1[auth.ts]
    A2[profile.ts]
    A3[chat.ts]
    A4[dashboard.ts]
  end

  HOME --> HD[HomeDashboard]
  HD --> SD[StudentDashboard]
  HD --> PH[ParentHome]
  CHAT --> CW[ChatWorkspace]
  PROF --> PW[ProfileWorkspace]

  Z --> LS
  AX --> LS
  A1 --> AX
  A2 --> AX
  A3 --> AX
  A4 --> AX
  Z --> A1
  Z --> A2
```

### ۱۱.۱ کاتالوگ تحصیلی

منبع دروس/پایه/کتاب: `frontend/src/lib/curriculum` (grades، subjects، textbooks). بک‌اند فهرست درس را در `ai-tutor/domain/subjects.ts` تکرار کرده است. همگام‌سازی دستی است — بسته `api-types` مشترک هنوز وجود ندارد.

### ۱۱.۲ نقش در UI

`HomeDashboard` اگر `user.role === "student"` داشبورد دانش‌آموز را نشان می‌دهد، وگرنه `ParentHome`. نقش‌های دیگر در تایپ فرانت مدل نشده‌اند (`UserRole = "student" | "parent"`).

### ۱۱.۳ پروکسی API

```ts
// frontend/next.config.ts
source: "/api/v1/:path*"
destination: `${API_PROXY_TARGET}/api/v1/:path*`
```

در Docker، `NEXT_PUBLIC_API_URL=/api/v1` و `API_PROXY_TARGET=http://api:3001`. مرورگر همان مبدأ وب را می‌بیند.

---

## ۱۲. قرارداد API

پیشوند سراسری: `api/v1` (قابل تنظیم با `API_PREFIX`). استثنا: `health` و `ready`.

سبک: REST JSON. گزارش هفتگی استریم باینری PDF. SSE/WebSocket هنوز نیست.

پاسخ خطای دامنه:

```json
{
  "statusCode": 401,
  "code": "INVALID_CREDENTIALS",
  "message": "Invalid email or password"
}
```

ValidationPipe خطاهای استاندارد Nest (`statusCode`, `message[]`) برمی‌گرداند.

### ۱۲.۱ کاتالوگ مسیرها

| روش | مسیر | احراز | نقش |
|---|---|---|---|
| GET | `/health` | خیر | — |
| GET | `/ready` | خیر | — |
| POST | `/api/v1/auth/register` | خیر | student/parent در بدنه |
| POST | `/api/v1/auth/login` | خیر | — |
| POST | `/api/v1/auth/refresh` | خیر | refresh در بدنه |
| POST | `/api/v1/auth/logout` | خیر | refresh اختیاری |
| POST | `/api/v1/auth/password/reset` | خیر | — |
| GET | `/api/v1/me` | Bearer | همه کاربران فعال |
| PATCH | `/api/v1/me` | Bearer | دانش‌آموز/ولی (سایر نقش‌ها فقط فیلد پایه) |
| GET | `/api/v1/me/children` | Bearer | ولی |
| GET/POST | `/api/v1/conversations` | Bearer | دانش‌آموز |
| GET | `/api/v1/conversations/quota` | Bearer | دانش‌آموز |
| GET/DELETE | `/api/v1/conversations/:id` | Bearer | مالک دانش‌آموز |
| POST | `/api/v1/conversations/:id/messages` | Bearer | مالک دانش‌آموز |
| GET | `/api/v1/dashboard/student` | Bearer | دانش‌آموز |
| GET | `/api/v1/dashboard/parent/:studentId` | Bearer | ولی لینک‌شده |
| GET | `/api/v1/reports/weekly/:studentId` | Bearer | دانش‌آموز خودش یا ولی لینک‌شده |

Swagger: `http://localhost:3001/docs` با `addBearerAuth()`.

---

## ۱۳. امنیت و حریم خصوصی

| کنترل | وضعیت |
|---|---|
| TLS | در Compose محلی خیر؛ الزام تولید طبق PRD |
| Access JWT | امضای جدا از refresh؛ `typ` باید `access` باشد؛ الگوریتم `HS256` |
| Refresh rotation | چرخش jti در خانواده؛ grace ۱۰ ثانیه؛ reuse بعد از grace کل `fam` را باطل می‌کند |
| بارگذاری کاربر در گارد | وضعیت `suspended`/`inactive` رد می‌شود |
| RBAC محصولی | دانش‌آموز فقط داده خودش؛ ولی فقط فرزند لینک‌شده |
| CORS | لیست origin از env، `credentials: true` |
| ValidationPipe | فیلد اضافه ممنوع |
| لاگ | `authorization` و `cookie` redact |
| Rate limit | ماژول Throttler ثبت شده؛ **APP_GUARD اعمال نشده** |
| داده کودک | حداقل فیلد؛ بدون فروش داده؛ سرور هدف داخل ایران (عملیاتی، نه در کد) |
| توکن در کلاینت | localStorage — XSS به نشست دسترسی دارد؛ کوکی HttpOnly برای access هنوز نیست |
| UUID Bearer | فقط development/test |

رمزنگاری فیلد حساس (AES-256 روی کد ملی و مشابه) پیاده نشده؛ کد ملی در اسکیما نیست.

---

## ۱۴. پیکربندی محیط

بک‌اند بدون `DATABASE_URL`، `JWT_*_SECRET` (≥ ۱۶ کاراکتر) و `MINIO_ROOT_PASSWORD` بالا نمی‌آید. `LLM_API_KEY` اختیاری است؛ خالی بودن فقط چت را ۵۰۳ می‌کند.

| متغیر | نقش |
|---|---|
| `PORT` / `API_PREFIX` / `CORS_ORIGIN` | شبکه API |
| `DATABASE_URL` | Postgres |
| `REDIS_*` | رزرو |
| `MINIO_*` | رزرو ذخیره‌سازی |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` / TTL | هویت |
| `LLM_API_KEY` / `LLM_BASE_URL` / `LLM_MODEL` / `LLM_TIMEOUT_MS` | معلم هوشمند |
| `LOG_LEVEL` / `NODE_ENV` | عملیات |

فرانت: `NEXT_PUBLIC_API_URL`, `API_PROXY_TARGET`.

---

## ۱۵. مشاهده‌پذیری و عملیات

| مورد | امروز |
|---|---|
| لاگ درخواست | Pino JSON؛ در non-prod `pino-pretty` |
| requestId | autoLogging Pino |
| Sentry / Prometheus / OTel | نیست |
| سلامت | `/health`, `/ready` + HEALTHCHECK داکر |
| Swagger | `/docs` |

---

## ۱۶. تست

Jest روی `backend/src/**/*.spec.ts` و e2e با `test/app.e2e-spec.ts`.

الگوی غالب: Use Case + in-memory repository / Fake LLM؛ بدون Postgres در واحد.

| حوزه | نمونه |
|---|---|
| Identity/Auth | `auth.guard.spec.ts`، TokenService، refresh store، IdentityFacade.refresh |
| Profile | policies، invite-code، use-cases، controller، unique error mapper |
| AI Tutor | prompt-policy، use-cases، controller |
| Analytics | progress-score، build-progress، use-cases، dashboard controller |
| E2E | سلامت و مسیرهای اصلی اپ |

فرانت اسکریپت تست واحد جدا ندارد؛ `npm run lint` با eslint-config-next.

---

## ۱۷. فاصله با سند پیشنهاد معماری

| پیشنهاد `edusmart-backend-architecture.md` | وضعیت کد |
|---|---|
| Modular Monolith + Facade | پیاده شده |
| PostgreSQL + Prisma | پیاده شده |
| JWT + refresh | پیاده شده؛ store در Postgres (`refresh_sessions`) |
| AI Tutor + سهمیه ۱۰/روز | پیاده شده؛ بدون استریم |
| داشبورد + PDF | پیاده شده از سیگنال چت |
| Redis session / quota cache | فقط کانتینر |
| MinIO آپلود | فقط کانتینر |
| BullMQ گزارش/OCR | وابستگی نصب شده، بدون worker |
| Billing / ZarinPal | نیست |
| OTP SMS / Kavenegar | نیست |
| RAG + pgvector | ایمیج هست، ایندکس محتوا نیست |
| OpenAPI مشترک با فرانت | Swagger هست؛ پکیج تایپ مشترک نیست |
| Event bus دامنه | نیست — فراخوانی همزمان Facade |
| Throttler روی AI/Auth | ماژول هست، گارد سراسری نیست |

این فاصله‌ها مسیر اسکوپ ۱ باقی‌مانده (پرداخت، OCR، استریم، Redis session) را نشان می‌دهند، نه نقص مدل ماژولار فعلی.

---

## ۱۸. توالی استخراج سرویس (آینده)

مرزهای فعلی طوری هستند که بدون شکستن فرانت قابل استخراج‌اند، به‌شرط ثابت ماندن مسیرهای `/api/v1`:

| اولویت | کاندید | محرک |
|---|---|---|
| ۱ | `ai-service` | latency LLM، استریم، GPU |
| ۲ | نشست روی Redis | بیش از یک اینستنس API |
| ۳ | `notification-service` | SMS/Push واقعی |
| ۴ | `billing-service` | اشتراک و درگاه |
| ۵ | Media + MinIO | آپلود تکلیف |

تا آن زمان یک فرآیند Nest، یک Postgres، و Facade به‌جای شبکه داخلی کافی است.

---

## ۱۹. تصمیم‌های معماری تثبیت‌شده در کد

1. **یک زبان (TypeScript)** برای وب و API.
2. **Modular Monolith** با Facade؛ Analytics خواننده خالص است.
3. **Postgres تنها منبع حقیقت** برای هویت، خانواده، گفتگو و سهمیه.
4. **امتیاز پیشرفت = تابع مشارکت در معلم هوشمند** تا وقتی آزمون جدا وجود ندارد.
5. **روز تقویمی تهران** برای سهمیه و نمودار هفتگی.
6. **LLM پشت interface** تا تعویض base URL/مدل بدون تغییر دامنه ممکن باشد.
7. **کد دعوت دانش‌آموز** به‌جای جستجوی ایمیل برای پیوند خانواده.
8. **پروکسی همسان‌مبدأ** تا مرورگر CORS پیچیده برای JSON روزمره نبیند (CORS روی API همچنان برای origin وب تنظیم شده).

---

## ۲۰. نقشه سریع فایل‌های کلیدی

| موضوع | فایل |
|---|---|
| ترکیب ماژول‌ها | `backend/src/app.module.ts` |
| Bootstrap HTTP | `backend/src/main.ts` |
| اسکیما DB | `backend/prisma/schema.prisma` |
| گارد JWT | `backend/src/common/auth/auth.guard.ts` |
| هویت | `backend/src/modules/identity/application/identity.facade.ts` |
| توکن و refresh | `backend/src/modules/identity/infrastructure/token.service.ts` |
| پروفایل عمومی | `backend/src/modules/profile/application/profile.facade.ts` |
| چت | `backend/src/modules/ai-tutor/application/send-message.use-case.ts` |
| مونتاژ پیشرفت | `backend/src/modules/analytics/application/assemble-progress.use-case.ts` |
| کلاینت HTTP | `frontend/src/lib/api/client.ts` |
| نشست | `frontend/src/stores/auth-store.ts` |
| Compose کامل | `docker-compose.yml` |

---

**نگهداری این سند:** با هر ماژول جدید، جدول جدید، یا اتصال واقعی Redis/MinIO/Billing همین فایل را به‌روز کنید تا از سند پیشنهاد (`edusmart-backend-architecture.md`) جدا و قابل اتکا بماند.

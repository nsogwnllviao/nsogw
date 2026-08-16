# EDU / Novis

پلتفرم هوشمند آموزشی **Novis (نوویس)** برای پایه‌های **اول تا دوازدهم** نظام آموزش و پرورش ایران.

## قابلیت‌های پیاده‌سازی‌شده

بک‌اند پروژه با NestJS، Fastify، PostgreSQL و Prisma پیاده‌سازی شده و API مستند Swagger در اختیار کلاینت قرار می‌دهد.

- ثبت‌نام و ورود دانش‌آموز و والد با ایمیل و گذرواژه
- صدور access token و refresh token، نوسازی نشست، خروج و ابطال refresh token
- درخواست بازیابی گذرواژه در سطح MVP (بدون ارسال ایمیل)
- احراز هویت Bearer JWT برای مسیرهای محافظت‌شده
- مشاهده و ویرایش پروفایل کاربر و تکمیل فرایند آغاز به‌کار دانش‌آموز
- ثبت پایه، رشته، دروس، شماره تلفن و کد دعوت دانش‌آموز
- اتصال والد به فرزند با کد دعوت و مشاهده فهرست فرزندان متصل
- گفت‌وگو با معلم هوشمند برای دانش‌آموزان، شامل ایجاد، مشاهده، فهرست‌کردن و حذف گفت‌وگوها
- ارسال پیام به معلم هوشمند با راهنمایی سقراطی فارسی و اعمال سهمیهٔ روزانهٔ پرسش
- داشبورد پیشرفت دانش‌آموز، شامل امتیاز کلی و درسی، روند هفتگی، فعالیت‌ها، نقاط قوت و نیازمند تمرین و برنامهٔ مطالعه
- داشبورد والد برای فرزند متصل و گزارش‌های پیشرفت
- تولید و دریافت گزارش هفتگی پیشرفت در قالب PDF
- endpointهای سلامت سرویس و آمادگی اتصال پایگاه داده
- اعتبارسنجی ورودی‌ها، پاسخ‌های خطای ساخت‌یافته، ثبت لاگ و محدودسازی پایهٔ درخواست‌ها

## پوشش تحصیلی

- دوره ابتدایی: پایه‌های اول تا ششم
- متوسطه اول: پایه‌های هفتم تا نهم
- متوسطه دوم: پایه‌های دهم تا دوازدهم (با رشته‌های نظری)

کتب درسی رسمی سازمان پژوهش در کاتالوگ `frontend/src/lib/curriculum` تعریف شده‌اند.

## API

مسیرهای API با پیشوند `/api/v1` در دسترس‌اند؛ مسیرهای سلامت از این پیشوند مستثنا هستند. مستندات تعاملی Swagger پس از اجرای برنامه در `/docs` ارائه می‌شود.

| حوزه | مسیرهای اصلی |
|---|---|
| سلامت | `GET /health`، `GET /ready` |
| احراز هویت | `POST /api/v1/auth/register`، `/login`، `/refresh`، `/logout`، `/password/reset` |
| پروفایل | `GET/PATCH /api/v1/me`، `GET /api/v1/me/children` |
| معلم هوشمند | `GET/POST /api/v1/conversations`، `GET /api/v1/conversations/quota`، `GET/DELETE /api/v1/conversations/:id`، `POST /api/v1/conversations/:id/messages` |
| تحلیل و گزارش | `GET /api/v1/dashboard/student`، `GET /api/v1/dashboard/parent/:studentId`، `GET /api/v1/reports/weekly/:studentId` |

بیشتر مسیرهای پروفایل، معلم هوشمند، تحلیل و گزارش به هدر `Authorization: Bearer <access-jwt>` نیاز دارند.

## Docker (development — infra only)

PostgreSQL، Redis و MinIO را اجرا می‌کند. API و وب را روی میزبان اجرا کنید.

```bash
cp .env.example .env
docker compose -f docker-compose.dev.yml up -d
```

سپس در دو ترمینال جدا:

```bash
# API — http://localhost:3001
cd backend && cp .env.example .env && npm install && npm run prisma:generate && npm run prisma:migrate && npm run start:dev

# Web — http://localhost:3000
cd frontend && cp .env.example .env.local && npm install && npm run dev
```

| Service | URL |
|---|---|
| Web (local) | http://localhost:3000 |
| API (local) | http://localhost:3001 |
| Swagger | http://localhost:3001/docs |
| MinIO console | http://localhost:9001 |

## Docker (full stack)

وب، API، PostgreSQL، Redis و MinIO را با هم اجرا می‌کند.

```bash
cp .env.example .env
docker compose up --build
```

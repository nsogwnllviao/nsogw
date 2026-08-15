# EDU / Novis

پلتفرم هوشمند آموزشی **Novis (نوویس)** برای پایه‌های **اول تا دوازدهم** نظام آموزش و پرورش ایران.

## پوشش تحصیلی

- دوره ابتدایی: پایه‌های اول تا ششم
- متوسطه اول: پایه‌های هفتم تا نهم
- متوسطه دوم: پایه‌های دهم تا دوازدهم (با رشته‌های نظری)

کتب درسی رسمی سازمان پژوهش در کاتالوگ `frontend/src/lib/curriculum` تعریف شده‌اند.

## Docker (development — infra only)

Starts PostgreSQL, Redis, and MinIO. Run the API and web app on the host.

```bash
cp .env.example .env
docker compose -f docker-compose.dev.yml up -d
```

Then in separate terminals:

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

Runs the web app, API, PostgreSQL, Redis, and MinIO together.

```bash
cp .env.example .env
docker compose up --build
```

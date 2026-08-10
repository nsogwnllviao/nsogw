# EDU / Novis

پلتفرم هوشمند آموزشی **Novis (نوویس)** برای پایه‌های **اول تا دوازدهم** نظام آموزش و پرورش ایران.

## پوشش تحصیلی

- دوره ابتدایی: پایه‌های اول تا ششم
- متوسطه اول: پایه‌های هفتم تا نهم
- متوسطه دوم: پایه‌های دهم تا دوازدهم (با رشته‌های نظری)

کتب درسی رسمی سازمان پژوهش در کاتالوگ `frontend/src/lib/curriculum` تعریف شده‌اند.

## Docker (full stack)

Runs the web app, API, PostgreSQL, Redis, and MinIO together.

```bash
cp .env.example .env
docker compose up --build
```

| Service | URL |
|---|---|
| Web | http://localhost:3000 |
| API | http://localhost:3001 |
| Swagger | http://localhost:3001/docs |
| MinIO console | http://localhost:9001 |

Infrastructure only (for local Node development) still lives in `backend/docker-compose.yml` — see `backend/README.md`.

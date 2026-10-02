# Postgres backup & restore (item 10 / issue #14)

- **Daily backup:** `sh ops/postgres/backup.sh` (cron `0 2 * * *`, plus once before every `prisma migrate`).
- **Retention:** 7 days (`RETENTION_DAYS=7` prunes `backups/novis-*.dump`; override via env).
- **Latest backup time:** file stamp `novis-YYYYMMDD-HHMMSS.dump` + `ls -l` output of the script.
- **Restore (local/staging only):** `CONFIRM_RESTORE=yes sh ops/postgres/restore.sh ./backups/novis-<stamp>.dump`, then verify one user login via `POST /api/v1/auth/login`.
- Safety: restore refuses without `CONFIRM_RESTORE=yes`; never target production without a fresh backup.

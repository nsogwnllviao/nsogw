#!/bin/sh
# Restore a Postgres backup into the local/staging compose database (item 10 / issue #14).
# Run from the repo root:
#   CONFIRM_RESTORE=yes sh ops/postgres/restore.sh ./backups/novis-<stamp>.dump
# Never point this at production without a fresh backup first.
set -eu

if [ "${CONFIRM_RESTORE:-}" != "yes" ]; then
  echo "Refusing to restore without CONFIRM_RESTORE=yes" >&2
  exit 1
fi

BACKUP_FILE="${1:-}"
if [ -z "$BACKUP_FILE" ] || [ ! -f "$BACKUP_FILE" ]; then
  echo "Usage: CONFIRM_RESTORE=yes sh ops/postgres/restore.sh <backup.dump>" >&2
  exit 1
fi

POSTGRES_USER_VAL="${POSTGRES_USER:-novis}"
POSTGRES_DB_VAL="${POSTGRES_DB:-novis}"

docker compose exec -T postgres pg_restore \
  --clean --if-exists \
  -U "$POSTGRES_USER_VAL" \
  -d "$POSTGRES_DB_VAL" < "$BACKUP_FILE"

echo "restored=$BACKUP_FILE"
echo "Next: verify one user can log in (POST /api/v1/auth/login)."

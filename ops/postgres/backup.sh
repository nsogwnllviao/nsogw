#!/bin/sh
# Daily Postgres backup for Novis (item 10 / issue #14).
# Run from the repo root against docker-compose.yml:
#   sh ops/postgres/backup.sh
# cro daily: 0 2 * * * cd /srv/novis && sh ops/postgres/backup.sh
# Before migrate: sh ops/postgres/backup.sh
set -eu

BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-7}"
POSTGRES_USER_VAL="${POSTGRES_USER:-novis}"
POSTGRES_DB_VAL="${POSTGRES_DB:-novis}"

mkdir -p "$BACKUP_DIR"
STAMP="$(date +%Y%m%d-%H%M%S)"
OUT="$BACKUP_DIR/novis-$STAMP.dump"

docker compose exec -T postgres pg_dump \
  -U "$POSTGRES_USER_VAL" \
  -d "$POSTGRES_DB_VAL" \
  -Fc > "$OUT"

find "$BACKUP_DIR" -maxdepth 1 -name 'novis-*.dump' -mtime +"$RETENTION_DAYS" -delete

ls -l "$OUT"
echo "backup=$OUT"

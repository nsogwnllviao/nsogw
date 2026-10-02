#!/bin/sh
# Detect LOCAL vs SERVER checkout. Read-only, prints no secrets.
# Server setup (once per server checkout, by a human):
#   echo staging > .server-marker   # or: production
#   # alternative: export NOVIS_ENV=staging in the shell profile
# Usage: sh ops/staging/env-detect.sh   (run from the repo root)
set -eu

NOVIS_ENV_VAL="${NOVIS_ENV:-}"
MARKER_ENV=""
if [ -f .server-marker ]; then
  MARKER_ENV="$(head -n 1 .server-marker 2>/dev/null || true)"
fi

WHERE="local"
ENV_OUT="${NOVIS_ENV_VAL:-${MARKER_ENV:-local}}"

case "$ENV_OUT" in
  staging|production) WHERE="server" ;;
  local|development|test|"") WHERE="local" ;;
  *)
    echo "NOVIS_WHERE=unknown"
    echo "NOVIS_ENV=$ENV_OUT"
    echo "hint=set NOVIS_ENV or .server-marker to one of: local, staging, production"
    exit 2
    ;;
esac

if [ "$WHERE" = "local" ] && command -v docker >/dev/null 2>&1; then
  if docker ps --format '{{.Names}}' 2>/dev/null | grep -Eq 'novis-(api|web|nginx)'; then
    echo "NOVIS_WHERE=unknown"
    echo "NOVIS_ENV=$ENV_OUT"
    echo "hint=novis containers are running but no marker/var — confirm environment with a human"
    exit 2
  fi
fi

if [ "$ENV_OUT" = "local" ] || [ "$ENV_OUT" = "development" ] || [ "$ENV_OUT" = "test" ]; then
  ENV_OUT="local"
fi

echo "NOVIS_WHERE=$WHERE"
echo "NOVIS_ENV=$ENV_OUT"

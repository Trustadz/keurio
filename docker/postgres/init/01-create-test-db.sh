#!/bin/sh
set -eu

# Local development convenience only. Never point an application at this
# database in production; it exists solely for disposable integration tests.
if [ "${KEURIO_CREATE_TEST_DB:-0}" = "1" ]; then
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
    --command "CREATE DATABASE keurio_test OWNER \"$POSTGRES_USER\";"
fi

#!/usr/bin/env bash

set -Eeuo pipefail
umask 077

require_environment_variable() {
  local name="$1"
  if [[ -z "${!name:-}" ]]; then
    echo "Missing required environment variable: ${name}" >&2
    exit 1
  fi
}

require_environment_variable "SUPABASE_DB_PASSWORD"
require_environment_variable "SUPABASE_URL"
require_environment_variable "SUPABASE_SERVICE_ROLE_KEY"

SUPABASE_CLI_VERSION="$(npx --no-install supabase --version)"
SUPABASE_PROJECT_REF="${SUPABASE_PROJECT_REF:?Set SUPABASE_PROJECT_REF to your Supabase project ref}"
SUPABASE_POOLER_HOST="${SUPABASE_POOLER_HOST:?Set SUPABASE_POOLER_HOST to your Supabase pooler host}"
ENCODED_DB_PASSWORD="$(node -e 'process.stdout.write(encodeURIComponent(process.env.SUPABASE_DB_PASSWORD))')"
SUPABASE_DB_URL="postgresql://postgres.${SUPABASE_PROJECT_REF}:${ENCODED_DB_PASSWORD}@${SUPABASE_POOLER_HOST}:5432/postgres?sslmode=require"
BACKUP_ROOT="${BACKUP_ROOT:-${PWD}/backups}"
BACKUP_TIMESTAMP="${BACKUP_TIMESTAMP:-$(date -u +%Y%m%dT%H%M%SZ)}"
BACKUP_NAME="gather-${BACKUP_TIMESTAMP}"
STAGING_DIRECTORY="${BACKUP_ROOT}/${BACKUP_NAME}"
ARCHIVE_PATH="${BACKUP_ROOT}/${BACKUP_NAME}.backup.tar.gz"

mkdir -p "${STAGING_DIRECTORY}/database" "${STAGING_DIRECTORY}/storage"

cleanup() {
  rm -rf "${STAGING_DIRECTORY}"
}
trap cleanup EXIT

echo "Exporting database roles"
npx --no-install supabase db dump \
  --db-url "${SUPABASE_DB_URL}" \
  --file "${STAGING_DIRECTORY}/database/roles.sql" \
  --role-only

echo "Exporting database schema"
npx --no-install supabase db dump \
  --db-url "${SUPABASE_DB_URL}" \
  --file "${STAGING_DIRECTORY}/database/schema.sql"

echo "Exporting database data, including Auth and Storage metadata"
npx --no-install supabase db dump \
  --db-url "${SUPABASE_DB_URL}" \
  --file "${STAGING_DIRECTORY}/database/data.sql" \
  --use-copy \
  --data-only \
  --exclude "storage.buckets_vectors" \
  --exclude "storage.vector_indexes"

echo "Exporting Supabase migration history"
npx --no-install supabase db dump \
  --db-url "${SUPABASE_DB_URL}" \
  --file "${STAGING_DIRECTORY}/database/migration-history-schema.sql" \
  --schema supabase_migrations
npx --no-install supabase db dump \
  --db-url "${SUPABASE_DB_URL}" \
  --file "${STAGING_DIRECTORY}/database/migration-history-data.sql" \
  --schema supabase_migrations \
  --use-copy \
  --data-only

echo "Exporting Storage files"
BACKUP_OUTPUT_DIR="${STAGING_DIRECTORY}/storage" node scripts/backup-storage.mjs

cat > "${STAGING_DIRECTORY}/backup-metadata.json" <<EOF
{
  "formatVersion": 1,
  "createdAt": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "projectRef": "${SUPABASE_PROJECT_REF}",
  "sourceCommit": "${GITHUB_SHA:-unknown}",
  "supabaseCliVersion": "${SUPABASE_CLI_VERSION}"
}
EOF

(
  cd "${STAGING_DIRECTORY}"
  find . -type f ! -name SHA256SUMS -print0 \
    | sort -z \
    | xargs -0 shasum -a 256 > SHA256SUMS
)

tar -C "${BACKUP_ROOT}" -czf "${ARCHIVE_PATH}" "${BACKUP_NAME}"
echo "Created ${ARCHIVE_PATH}"

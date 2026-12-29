#!/usr/bin/env bash
set -euo pipefail

DB_PATH="${DB_PATH:-data/simpes.db}"
BACKUP_DIR="${BACKUP_DIR:-data/backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
OUT_FILE="${BACKUP_DIR}/simpes-${TIMESTAMP}.db"

if [[ ! -f "${DB_PATH}" ]]; then
  echo "ERROR: SQLite database file not found at '${DB_PATH}'." >&2
  exit 1
fi

mkdir -p "${BACKUP_DIR}"

if command -v sqlite3 >/dev/null 2>&1; then
  sqlite3 "${DB_PATH}" ".backup '${OUT_FILE}'"
else
  cp "${DB_PATH}" "${OUT_FILE}"
fi

find "${BACKUP_DIR}" -type f -name "simpes-*.db" -mtime "+${RETENTION_DAYS}" -delete

echo "Backup saved: ${OUT_FILE} (retention: ${RETENTION_DAYS} days)"

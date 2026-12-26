#!/usr/bin/env bash
# =========================================================================
# Daily backup: Postgres dump + uploads dir, kept 14 days locally.
# Add an off-site sync (rclone to Backblaze B2 / S3) below for safety.
#
# No defaults: ENV_FILE, BACKUP_DIR and UPLOAD_DIR are required. BACKUP_DIR
# and UPLOAD_DIR may come from the environment or from ENV_FILE itself
# (.env.production already defines UPLOAD_DIR).
# Cron suggestion (as root), with your real paths:
#   0 3 * * * ENV_FILE=__APP_DIR__/shared/.env.production BACKUP_DIR=/var/backups/ijro-platform __APP_DIR__/current/deploy/backup.sh >> /var/log/ijro-platform-backup.log 2>&1
# =========================================================================
set -euo pipefail

# Load DB connection (and optionally BACKUP_DIR / UPLOAD_DIR) from the
# production env file.
ENV_FILE="${ENV_FILE:?Set ENV_FILE (path to the production .env file)}"
[ -f "${ENV_FILE}" ] || { echo "✗ ${ENV_FILE} not found" >&2; exit 1; }
set -a; . "${ENV_FILE}"; set +a

BACKUP_DIR="${BACKUP_DIR:?Set BACKUP_DIR (where dumps are written)}"
UPLOAD_DIR="${UPLOAD_DIR:?Set UPLOAD_DIR (uploads dir to archive)}"
: "${DATABASE_URL:?DATABASE_URL not set}"
STAMP="$(date -u +%Y%m%d-%H%M%S)"
KEEP_DAYS="${KEEP_DAYS:-14}"

mkdir -p "${BACKUP_DIR}"

echo "▸ pg_dump"
pg_dump --no-owner --no-acl --format=custom "${DATABASE_URL}" \
  > "${BACKUP_DIR}/db-${STAMP}.dump"

echo "▸ uploads tar"
if [ -d "${UPLOAD_DIR}" ]; then
  tar -czf "${BACKUP_DIR}/uploads-${STAMP}.tar.gz" -C "$(dirname "${UPLOAD_DIR}")" "$(basename "${UPLOAD_DIR}")"
fi

echo "▸ prune older than ${KEEP_DAYS} days"
find "${BACKUP_DIR}" -type f -mtime +${KEEP_DAYS} -delete

# --- Off-site sync (uncomment after configuring rclone; replace the remote
# name and bucket placeholders with the real ones) ---
# rclone copy "${BACKUP_DIR}" __RCLONE_REMOTE__:__BACKUP_BUCKET__/ --include "*-${STAMP}.*"

echo "✓ backup ${STAMP}"
ls -lh "${BACKUP_DIR}" | tail -n 5

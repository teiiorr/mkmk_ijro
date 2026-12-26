#!/usr/bin/env bash
# =========================================================================
# First-time VPS setup for Ijro Platform on a fresh Ubuntu 22.04 / 24.04 box.
# Run as root or with sudo:   DOMAIN=app.example.uz bash deploy/setup-server.sh
# Idempotent: safe to re-run if it fails partway through.
#
# Required:  DOMAIN      public host name of the app (no https://, no path)
# Optional (defaults in brackets):
#   APP_USER   [ijro-platform]                   system user that runs the app
#   APP_DIR    [/opt/ijro-platform]               releases/, shared/, current
#   UPLOAD_DIR [/var/lib/ijro-platform/uploads]   persistent uploads
#   DB_NAME / DB_USER [ijro_platform]            local Postgres db + role
#   APP_PORT   [3000]                              loopback port nginx proxies to
# =========================================================================
set -euo pipefail

DOMAIN="${DOMAIN:?Set DOMAIN=<public host name of the app>, e.g. DOMAIN=app.example.uz}"
APP_USER="${APP_USER:-ijro-platform}"
APP_DIR="${APP_DIR:-/opt/ijro-platform}"
UPLOAD_DIR="${UPLOAD_DIR:-/var/lib/ijro-platform/uploads}"
DB_NAME="${DB_NAME:-ijro_platform}"
DB_USER="${DB_USER:-ijro_platform}"
APP_PORT="${APP_PORT:-3000}"
DB_PASSWORD="${DB_PASSWORD:-$(openssl rand -base64 24 | tr -d '/+=' | head -c 24)}"
NODE_MAJOR=22
ENV_FILE="${APP_DIR}/shared/.env.production"
SRC_DIR="$(cd "$(dirname "$0")" && pwd)"

bold() { printf "\n\033[1;36m>> %s\033[0m\n" "$*"; }
die() { printf "\n\033[1;31m✗ %s\033[0m\n" "$*" >&2; exit 1; }

bold "0/8 Check the values"
case "${DOMAIN}" in
  *[!a-zA-Z0-9.-]*|"") die "DOMAIN must be a bare host name (got '${DOMAIN}')" ;;
esac
case "${APP_PORT}" in
  *[!0-9]*|"") die "APP_PORT must be a number (got '${APP_PORT}')" ;;
esac
echo "ok"

bold "1/8 apt update + base packages"
apt-get update -y
apt-get install -y curl ca-certificates gnupg lsb-release ufw fail2ban \
  build-essential rsync openssl git

bold "1b/8 Swap file (2GB droplet ships with none)"
# Without swap, any memory spike — a big upload, a build, Postgres under load —
# makes the kernel OOM-kill a process outright (often Postgres, since it shares
# the box). A 2GB swapfile turns those spikes into a brief slowdown instead of a
# crash. Idempotent: skips if a swapfile is already active.
if ! swapon --show | grep -q '/swapfile'; then
  fallocate -l 2G /swapfile 2>/dev/null || dd if=/dev/zero of=/swapfile bs=1M count=2048
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  # Prefer RAM; only lean on swap under real pressure.
  sysctl -w vm.swappiness=10 >/dev/null
  grep -q '^vm.swappiness' /etc/sysctl.conf || echo 'vm.swappiness=10' >> /etc/sysctl.conf
  echo "2GB swap enabled."
else
  echo "swap already active — left untouched."
fi

bold "2/8 Node.js ${NODE_MAJOR}.x via NodeSource"
if ! command -v node >/dev/null || ! node -v | grep -q "^v${NODE_MAJOR}\."; then
  curl -fsSL https://deb.nodesource.com/setup_${NODE_MAJOR}.x | bash -
  apt-get install -y nodejs
fi
corepack enable
corepack prepare pnpm@latest --activate

bold "3/8 PostgreSQL 16"
if ! command -v psql >/dev/null; then
  apt-get install -y postgresql postgresql-contrib
fi
systemctl enable --now postgresql

# Create role + database if they don't exist yet.
sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname='${DB_USER}'" | grep -q 1 \
  || sudo -u postgres psql -c "CREATE ROLE ${DB_USER} LOGIN PASSWORD '${DB_PASSWORD}';"
sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='${DB_NAME}'" | grep -q 1 \
  || sudo -u postgres createdb -O ${DB_USER} ${DB_NAME}
echo "DB ready → postgresql://${DB_USER}:${DB_PASSWORD}@127.0.0.1:5432/${DB_NAME}"

bold "4/8 Nginx + Certbot"
apt-get install -y nginx certbot python3-certbot-nginx

bold "5/8 App user + directory layout"
id "${APP_USER}" &>/dev/null || useradd --system --create-home --home-dir /home/${APP_USER} --shell /bin/bash ${APP_USER}
mkdir -p ${APP_DIR}/{releases,shared}
mkdir -p ${UPLOAD_DIR}
chown -R ${APP_USER}:${APP_USER} ${APP_DIR} ${UPLOAD_DIR}

# Fill the placeholders of a template in deploy/ and fail if any is left
# outside comments.
render() {
  sed -e "s|__APP_USER__|${APP_USER}|g" \
      -e "s|__APP_DIR__|${APP_DIR}|g" \
      -e "s|__ENV_FILE__|${ENV_FILE}|g" \
      -e "s|__UPLOAD_DIR__|${UPLOAD_DIR}|g" \
      -e "s|__DOMAIN__|${DOMAIN}|g" \
      -e "s|__PORT__|${APP_PORT}|g" \
      "$1" > "$2.tmp"
  local left
  left="$(grep -v '^[[:space:]]*#' "$2.tmp" | grep -Eo '__[A-Z_]+__' | sort -u | tr '\n' ' ' || true)"
  if [ -n "${left}" ]; then
    rm -f "$2.tmp"
    die "unreplaced placeholder(s) left in $1: ${left}"
  fi
  mv "$2.tmp" "$2"
}

bold "6/8 systemd units (app + worker timer)"
render "${SRC_DIR}/ijro-platform.service"        /etc/systemd/system/ijro-platform.service
render "${SRC_DIR}/ijro-platform-worker.service" /etc/systemd/system/ijro-platform-worker.service
render "${SRC_DIR}/ijro-platform-worker.timer"   /etc/systemd/system/ijro-platform-worker.timer
systemctl daemon-reload
systemctl enable ijro-platform.service
systemctl enable ijro-platform-worker.timer

bold "6b/8 nginx site (rendered, not enabled yet)"
render "${SRC_DIR}/nginx.conf" /etc/nginx/sites-available/ijro-platform

bold "7/8 Firewall (ufw) + fail2ban"
ufw allow OpenSSH || true
ufw allow "Nginx Full" || true
ufw --force enable
systemctl enable --now fail2ban

bold "8/8 .env template"
if [ ! -f "${ENV_FILE}" ]; then
  cp "${SRC_DIR}/../.env.production.example" "${ENV_FILE}"
  # Pre-fill what this script already knows so the first run already works.
  sed -i "s|^DATABASE_URL=.*|DATABASE_URL=postgresql://${DB_USER}:${DB_PASSWORD}@127.0.0.1:5432/${DB_NAME}|" "${ENV_FILE}"
  SECRET=$(openssl rand -base64 32)
  sed -i "s|CHANGE_ME_BASE64_RANDOM_32_BYTES|${SECRET}|" "${ENV_FILE}"
  sed -i "s|CHANGE_ME_DOMAIN|${DOMAIN}|g" "${ENV_FILE}"
  sed -i "s|^UPLOAD_DIR=.*|UPLOAD_DIR=${UPLOAD_DIR}|" "${ENV_FILE}"
  sed -i "s|^PORT=.*|PORT=${APP_PORT}|" "${ENV_FILE}"
  chown ${APP_USER}:${APP_USER} "${ENV_FILE}"
  chmod 600 "${ENV_FILE}"
  echo "Wrote ${ENV_FILE}: fill in the remaining CHANGE_ME values (SMTP) before first deploy."
else
  echo ".env.production already present — left untouched."
fi

cat <<EOF

================================================================
 Setup complete. Next steps:

 1. Edit ${ENV_FILE}
    - fill every remaining CHANGE_ME value (SMTP_*)
    - set OWNER_EMAILS and the other access lists

 2. Enable the nginx site:
      ln -sf /etc/nginx/sites-available/ijro-platform /etc/nginx/sites-enabled/
      nginx -t && systemctl reload nginx

 3. Issue the HTTPS cert:
      certbot --nginx -d ${DOMAIN}

 4. Let the deploy user restart the units without a password
    (/etc/sudoers.d/ijro-platform-deploy), see DEPLOY.md.

 5. From your laptop, deploy the first release (see DEPLOY.md):
      DEPLOY_HOST=${APP_USER}@<this server's IP> DEPLOY_PATH=${APP_DIR} \\
      APP_SERVICE=ijro-platform WORKER_UNIT=ijro-platform-worker \\
      UPLOADS_DIR=${UPLOAD_DIR} HEALTH_URL=https://${DOMAIN}/api/health \\
      bash deploy.sh

 6. Crontab for daily backups (run as root):
      0 3 * * * ENV_FILE=${ENV_FILE} BACKUP_DIR=/var/backups/ijro-platform ${APP_DIR}/current/deploy/backup.sh >> /var/log/ijro-platform-backup.log 2>&1
================================================================
EOF

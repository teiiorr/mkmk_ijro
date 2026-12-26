#!/usr/bin/env bash
# =============================================================================
# Ijro Platform: manual deploy from a Mac to the production server.
#
# NOTHING IS PRESET. Ijro Platform infrastructure is not provisioned yet (see
# DEPLOY.md), so every target value below is REQUIRED and has no default.
#
# HOW IT WORKS
#   1. Source only is rsynced to a fresh release dir on the server; nothing
#      architecture-specific (node_modules, .next) leaves the Mac.
#   2. The server (Linux) runs `pnpm install --frozen-lockfile` + `pnpm build`,
#      so native modules (sharp/esbuild/@parcel/watcher) are built for Linux and
#      the full tree (src/, scripts/, tsconfig.json, devDeps incl. tsx) is there
#      for BOTH the app and the tsx cron worker.
#   3. `pnpm db:migrate` runs BEFORE the swap; a failure aborts with the old
#      release still serving.
#   4. Atomic symlink swap of `current`, restart, then a smoke check that must
#      get HTTP 200 from HEALTH_URL, otherwise automatic rollback + exit 1.
#
# PREFER CI FOR ROUTINE DEPLOYS (.github/workflows/deploy.yml): `next build`
# wants ~4 GB, which a small VPS only has with the swap that
# deploy/setup-server.sh provisions. Use this script for hotfixes / when CI is down.
#
# USAGE (all six are required; there are no defaults)
#   DEPLOY_HOST=deploy@<server-ip> \
#   DEPLOY_PATH=/opt/ijro-platform \
#   APP_SERVICE=ijro-platform \
#   WORKER_UNIT=ijro-platform-worker \
#   UPLOADS_DIR=/var/lib/ijro-platform/uploads \
#   HEALTH_URL=https://<domain>/api/health \
#   bash deploy.sh
#
# ONE-TIME SERVER PREREQUISITES (need root, see DEPLOY.md / deploy/setup-server.sh):
#   * Node 22 + corepack/pnpm, Postgres, nginx already installed.
#   * The systemd unit $APP_SERVICE has WorkingDirectory=$DEPLOY_PATH/current
#     and EnvironmentFile=$DEPLOY_PATH/shared/.env.production.
#   * $DEPLOY_PATH/shared/.env.production exists (secrets; survives deploys).
#   * The deploy user can `sudo systemctl restart $APP_SERVICE` (+ the worker).
# =============================================================================
set -euo pipefail

# ---- Config (required, no defaults) -----------------------------------------
DEPLOY_HOST="${DEPLOY_HOST:?Set DEPLOY_HOST (ssh target, e.g. deploy@<server-ip>). See DEPLOY.md}"
DEPLOY_PATH="${DEPLOY_PATH:?Set DEPLOY_PATH (base dir with releases/, shared/, current). See DEPLOY.md}"
APP_SERVICE="${APP_SERVICE:?Set APP_SERVICE (systemd unit of the web app). See DEPLOY.md}"
WORKER_UNIT="${WORKER_UNIT:?Set WORKER_UNIT (systemd worker service+timer base name). See DEPLOY.md}"
UPLOADS_DIR="${UPLOADS_DIR:?Set UPLOADS_DIR (persistent uploads dir outside releases). See DEPLOY.md}"
HEALTH_URL="${HEALTH_URL:?Set HEALTH_URL (must return HTTP 200, e.g. https://<domain>/api/health). See DEPLOY.md}"
SSH="${SSH:-ssh}"
RELEASE="$(date -u +%Y%m%d-%H%M%S)"

say() { printf "\n\033[1;36m▸ %s\033[0m\n" "$*"; }
die() { printf "\n\033[1;31m✗ %s\033[0m\n" "$*" >&2; exit 1; }

say "Deploy ${RELEASE} → ${DEPLOY_HOST}:${DEPLOY_PATH}"

# ---- 1. Ship SOURCE ONLY to a fresh release dir -----------------------------
# No node_modules, no .next: those are built on the droplet (Linux). This is the
# whole point — nothing architecture-specific leaves the Mac.
RELEASE_DIR="${DEPLOY_PATH}/releases/${RELEASE}"
say "1/6  Uploading source to ${RELEASE_DIR}"
$SSH "${DEPLOY_HOST}" "mkdir -p '${RELEASE_DIR}'"
rsync -az --delete \
  -e "$SSH" \
  --exclude='.git' \
  --exclude='node_modules' \
  --exclude='.next' \
  --exclude='uploads' \
  --exclude='.env' \
  --exclude='.env.*' \
  --exclude='.claude' \
  --exclude='coverage' \
  --exclude='*.log' \
  --exclude='.DS_Store' \
  ./ "${DEPLOY_HOST}:${RELEASE_DIR}/"

# ---- 2–6. Build + migrate + swap + restart + smoke, all on the droplet ------
# Everything below runs on Linux. We pass our config in as shell vars; the
# heredoc is quoted ('REMOTE') so nothing expands locally — values are injected
# via the leading `export`s instead, which keeps remote quoting sane.
say "2/6  Building on the droplet, migrating, swapping, restarting…"
$SSH "${DEPLOY_HOST}" \
  "export RELEASE_DIR='${RELEASE_DIR}' DEPLOY_PATH='${DEPLOY_PATH}' \
          APP_SERVICE='${APP_SERVICE}' WORKER_UNIT='${WORKER_UNIT}' \
          UPLOADS_DIR='${UPLOADS_DIR}' HEALTH_URL='${HEALTH_URL}'; bash -euo pipefail -s" <<'REMOTE'
set -euo pipefail
corepack enable >/dev/null 2>&1 || true

SHARED_ENV="${DEPLOY_PATH}/shared/.env.production"
[ -f "${SHARED_ENV}" ] || { echo "✗ ${SHARED_ENV} missing — create it first (see DEPLOY.md)"; exit 1; }

# Link persistent bits into the new release BEFORE building/running:
#   - uploads: user files live outside releases so a deploy never wipes them.
#   - .env.production: symlinked so `next start` / the worker / migrate all see it.
ln -sfn "${UPLOADS_DIR}" "${RELEASE_DIR}/uploads"
ln -sf  "${SHARED_ENV}"  "${RELEASE_DIR}/.env.production"

cd "${RELEASE_DIR}"

echo "  → pnpm install (Linux-native binaries, incl. devDeps for tsx worker)"
pnpm install --frozen-lockfile

echo "  → next build (standalone)"
CI=true NODE_OPTIONS="--max-old-space-size=4096" pnpm build

# ---- Gated migration: BEFORE swapping traffic to the new release ----
# If this fails, we abort here — the OLD release is still live and untouched.
# (Migrations must be backwards-compatible with the currently-running code for
# the brief window until the swap: expand now, contract in a later release.)
echo "  → db:migrate (gated — abort on failure, old release stays live)"
set -a; . "${SHARED_ENV}"; set +a
pnpm db:migrate

# Remember where to roll back to, then atomically repoint `current`.
PREV="$(readlink -f "${DEPLOY_PATH}/current" 2>/dev/null || true)"
ln -sfn "${RELEASE_DIR}" "${DEPLOY_PATH}/current"

echo "  → restart ${APP_SERVICE}"
sudo systemctl restart "${APP_SERVICE}"
# Reload the worker units so the timer picks up the new release's code/deps.
if [ -n "${WORKER_UNIT}" ]; then
  sudo systemctl restart "${WORKER_UNIT}.timer" 2>/dev/null \
    || echo "  (worker timer ${WORKER_UNIT}.timer not installed yet — see DEPLOY.md)"
fi

# ---- Smoke check: app must actually answer 200 on /api/health ----
# Retry briefly to let the service boot. On failure, roll `current` back to the
# previous release, restart, and exit non-zero so CI/you know the deploy failed.
echo "  → smoke: GET ${HEALTH_URL}"
code=000
for i in 1 2 3 4 5 6; do
  code="$(curl -ksS -o /dev/null -w '%{http_code}' --max-time 10 "${HEALTH_URL}" || echo 000)"
  [ "${code}" = "200" ] && break
  sleep 3
done

if [ "${code}" != "200" ]; then
  echo "✗ smoke failed (HTTP ${code}). Rolling back."
  if [ -n "${PREV}" ] && [ -d "${PREV}" ]; then
    ln -sfn "${PREV}" "${DEPLOY_PATH}/current"
    sudo systemctl restart "${APP_SERVICE}"
    echo "↩ rolled back to $(basename "${PREV}")"
  else
    echo "⚠ no previous release to roll back to — ${APP_SERVICE} may be down."
  fi
  echo "Recent logs:"; sudo journalctl -u "${APP_SERVICE}" -n 20 --no-pager || true
  exit 1
fi
echo "✓ smoke OK (HTTP 200)"

# Keep the last 5 releases for rollback; prune the rest.
cd "${DEPLOY_PATH}/releases"
ls -1t | tail -n +6 | xargs -r rm -rf
REMOTE

say "✓ Deployed release ${RELEASE} — ${HEALTH_URL} returned 200"

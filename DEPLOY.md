# Deploy: Ijro Platform

**Status: infrastructure is not provisioned yet.** There is no server, domain,
database or mail account for Ijro Platform so far. Every deploy script, unit
file and workflow in this repo is a template with required values and no
defaults, so nothing can be deployed until the decisions below are made.

## Decisions needed before the first deploy

| Item | What to decide |
|---|---|
| Server | Provider, public IP, OS (Ubuntu 22.04/24.04), RAM (build needs ~4 GB incl. swap), SSH deploy user |
| Domain | Public host name for the app, DNS record, TLS via certbot |
| Unit names | systemd app unit and worker unit (suggested: `ijro-platform`, `ijro-platform-worker`) |
| Paths | App base dir with `releases/`, `shared/`, `current` (suggested `/opt/ijro-platform`), uploads dir (suggested `/var/lib/ijro-platform/uploads`), backup dir, env file location |
| Database | Local Postgres or managed, DB name/user (suggested `ijro_platform`), backup and off-site copy target |
| SMTP | Provider, host/port, sender address and credentials |
| CI | GitHub repo variables and secrets (listed below) |

## Templates in `deploy/`

| File | Placeholders |
|---|---|
| `deploy/setup-server.sh` | One-time root setup. Run as `DOMAIN=<host> bash deploy/setup-server.sh`; it renders the units and nginx config below with real values |
| `deploy/ijro-platform.service` | `__APP_USER__`, `__APP_DIR__`, `__ENV_FILE__`, `__UPLOAD_DIR__` |
| `deploy/ijro-platform-worker.service` / `.timer` | `__APP_USER__`, `__APP_DIR__`, `__ENV_FILE__` |
| `deploy/nginx.conf` | `__DOMAIN__`, `__PORT__` (`nginx -t` fails until they are replaced) |
| `deploy/backup.sh` | Requires `ENV_FILE`, `BACKUP_DIR`, `UPLOAD_DIR`; off-site `rclone` target is a placeholder |

`.env.production.example` is the template for `<app dir>/shared/.env.production`
(every `CHANGE_ME` value must be filled in, `chmod 600`).

## Deploying (once provisioned)

Manual, from a Mac (builds on the server):

```bash
DEPLOY_HOST=<user>@<server-ip> \
DEPLOY_PATH=/opt/ijro-platform \
APP_SERVICE=ijro-platform \
WORKER_UNIT=ijro-platform-worker \
UPLOADS_DIR=/var/lib/ijro-platform/uploads \
HEALTH_URL=https://<domain>/api/health \
bash deploy.sh
```

CI: `.github/workflows/deploy.yml` runs only from the Actions tab
(`workflow_dispatch`). It needs repo variables `DEPLOY_HOST`, `DEPLOY_PATH`,
`APP_SERVICE`, `WORKER_UNIT`, `UPLOADS_DIR`, `HEALTH_URL`, `SERVER_IP` and the
secret `DEPLOY_SSH_KEY` (optional `DEPLOY_KNOWN_HOSTS`). Other workflows need
`APP_URL` (`sync-status.yml`) and `APP_HOST` (`android-apk.yml`).

Both paths: gated `pnpm db:migrate`, atomic swap of `current`, restart, smoke
check on `HEALTH_URL` (route `src/app/api/health/route.ts`), automatic rollback
on failure. The deploy user needs passwordless `sudo systemctl restart` for the
app unit and the worker timer.

## `deploy/fix-next-externals.sh`

Only needed when a `.next` built on another machine is copied to the server:
it repoints broken Turbopack external-package symlinks to the app's own
`node_modules`. The app dir argument is required:

```bash
bash deploy/fix-next-externals.sh /opt/ijro-platform/current
```

Building on the server or in CI (the normal paths above) does not need it.

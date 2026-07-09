#!/usr/bin/env bash
# Configura buildpacks de monorepo y despliega el backend a Heroku.
# Uso: HEROKU_APP=mi-app ./scripts/heroku-deploy.sh [rama]
set -euo pipefail

APP="${HEROKU_APP:?Define HEROKU_APP (nombre de la app en Heroku)}"
BRANCH="${1:-$(git rev-parse --abbrev-ref HEAD)}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

cd "$ROOT/.."

if ! command -v heroku >/dev/null 2>&1; then
  echo "Instala Heroku CLI: https://devcenter.heroku.com/articles/heroku-cli"
  exit 1
fi

echo "→ App: $APP | Rama: $BRANCH"
heroku git:remote -a "$APP" 2>/dev/null || true

echo "→ Buildpacks (monorepo + Python)"
heroku buildpacks:clear -a "$APP"
heroku buildpacks:add -a "$APP" https://github.com/lstoll/heroku-buildpack-monorepo
heroku buildpacks:add -a "$APP" heroku/python
heroku config:set APP_BASE=backend -a "$APP"

echo "→ Deploy git push heroku $BRANCH"
git push heroku "${BRANCH}:main"

echo "→ Health check"
APP_URL="$(heroku info -a "$APP" -s | grep '^web_url=' | cut -d= -f2 | tr -d "'")"
curl -fsS "${APP_URL}health/db"
echo ""
echo "OK — Backend en $APP_URL"

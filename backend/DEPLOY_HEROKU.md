# Despliegue del backend en Heroku

El código vive en `backend/` dentro de un monorepo. Heroku debe construir **solo esa carpeta**.

## Archivos de despliegue

| Archivo | Propósito |
|---------|-----------|
| `Procfile` | Migraciones en `release`, uvicorn en `web` |
| `.python-version` | Python 3.13 (uv en Heroku; no usar `runtime.txt`) |
| `pyproject.toml` + `uv.lock` | Dependencias (uv; no usar `requirements.txt` junto a `uv.lock`) |
| `.slugignore` | Excluye cachés y datos locales del slug |

## Notas

- Heroku instala dependencias con **uv** (`pyproject.toml` + `uv.lock`). No añadas `requirements.txt` en el mismo directorio.

## Configuración inicial (una vez por app)

Desde la raíz del repositorio, con [Heroku CLI](https://devcenter.heroku.com/articles/heroku-cli) instalado:

```bash
export HEROKU_APP=tu-app-heroku

heroku git:remote -a "$HEROKU_APP"

heroku buildpacks:clear -a "$HEROKU_APP"
heroku buildpacks:add -a "$HEROKU_APP" https://github.com/lstoll/heroku-buildpack-monorepo
heroku buildpacks:add -a "$HEROKU_APP" heroku/python
heroku config:set APP_BASE=backend -a "$HEROKU_APP"
```

## Variables de entorno (Config Vars)

| Variable | Requerida | Notas |
|----------|-----------|-------|
| `DATABASE_URL` | Sí | La inyecta **Heroku Postgres** al añadir el addon |
| `JWT_SECRET` | Sí | Clave larga aleatoria |
| `ENV` | Sí | `production` |
| `CORS_ORIGINS` | Sí | URL del frontend (ej. `https://macroworth.vercel.app`) |
| `GROQ_API_KEY` | Sí | Informes LLM |
| `GROQ_MODEL` | No | Default `llama-3.3-70b-versatile` |
| `FIRECRAWL_API_KEY` | Recomendada | Contexto web en acciones |
| `FMP_API_KEY` | Opcional | Datos de mercado |

Ejemplo:

```bash
heroku config:set -a "$HEROKU_APP" \
  ENV=production \
  JWT_SECRET="$(openssl rand -base64 32)" \
  CORS_ORIGINS="https://tu-frontend.vercel.app" \
  GROQ_API_KEY="gsk_..." \
  FIRECRAWL_API_KEY="fc-..."
```

## Desplegar

```bash
git push heroku main
# o: git push heroku master
```

## Verificar

```bash
heroku logs --tail -a "$HEROKU_APP"
curl "https://$HEROKU_APP.herokuapp.com/health/db"
```

Respuesta esperada: `{"status":"ok"}`.

## Frontend (Vercel)

```env
BACKEND_URL=https://tu-app-heroku.herokuapp.com
```

## Notas

- La caché SQLite en `app/data/` es efímera en Heroku (se pierde al reiniciar el dyno).
- Heroku corta peticiones HTTP largas (~30 s en la mayoría de planes). Los análisis con Groq suelen ir bien; vigila timeouts si Firecrawl es lento.
- El addon Postgres debe estar en **Resources** de la app; no hace falta copiar `DATABASE_URL` a mano si usas el de Heroku.

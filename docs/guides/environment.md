# Environment & Secrets

> Return to the [Documentation Index](../README.md) · [Getting Started](getting-started.md) · [Project README](../../README.md).

Chrony keeps the deployment configuration in a root-level `.env` file. Start with [`.env.example`](../../.env.example), keep the resulting `.env` private, and set production values in the deployment platform's secret store as well.

```bash
cp .env.example .env
```

```powershell
Copy-Item .env.example .env
```

## How configuration is loaded

| Run mode | Where values are read | Notes |
| --- | --- | --- |
| Backend outside Docker | `backend/src/config/config.js` loads the root `.env` | Process environment values take precedence over values in `.env`. |
| Default Compose | `docker-compose.yml` reads the root `.env` for interpolation and passes selected values to containers | The base Compose file forces the backend to production mode and replaces some direct-backend settings with container-safe values. |
| Development Compose | `docker-compose.yml` plus `docker-compose.dev.yml` | The override starts Vite and maps `FRONTEND_API_URL` to `VITE_API_URL`. |
| Frontend production container | `frontend/docker-entrypoint.d/20-runtime-config.sh` reads `API_URL` when the container starts | Compose supplies `API_URL` from `FRONTEND_API_URL`; the script writes a runtime `config.js`. |
| Frontend started with Vite directly | `frontend/vite.config.js` and `frontend/src/config/runtimeConfig.js` read `VITE_*` values | Vite does not automatically load the repository-root `.env` when started from `frontend/`. Export the value or use a frontend Vite env file. |

The frontend resolves its API base URL in this order: runtime `window.__CHRONOS_CONFIG__.apiUrl`, then `VITE_API_URL`, then `http://localhost:3000/api`. All API URLs must include the `/api` suffix.

## Values required by Docker Compose

`docker compose up` refuses to start until these variables have non-empty values:

- `MONGODB_ROOT_USERNAME`
- `MONGODB_ROOT_PASSWORD`
- `API_KEY_HASH_SECRET`
- `CALENDAR_SHARE_HASH_SECRET`
- `CALENDAR_INVITATION_HASH_SECRET`

The example values beginning with `replace_` are placeholders. They are not suitable for production.

## Application, URLs, and browser access

| Variable | Default | Used by | Purpose and how to set it |
| --- | --- | --- | --- |
| `NODE_ENV` | `development` | Backend configuration; Compose sets `production` in the base file and `development` in the dev override | Use `production` for a direct production backend. Do not rely on the value in `.env` to override the Compose mode. |
| `HOST` | `0.0.0.0` | Backend HTTP server | Bind address for a backend started outside Compose. The base Compose file sets `0.0.0.0`; normally leave the example value unchanged. |
| `PORT` | `3000` | Backend HTTP server, Compose port mapping, development Vite proxy target | Choose an unused host/backend port, for example `3000`. With Compose, the same value is exposed as `${PORT}:${PORT}`. |
| `FRONTEND_PORT` | `5173` | Compose frontend port mapping and default CORS origin | Public host port for the frontend. Choose an unused port locally; this is not the API URL. |
| `PUBLIC_API_URL` | `http://localhost:${PORT}` | Backend Swagger/OpenAPI configuration | Public absolute URL of the backend without `/api`, for example `https://api.example.com`. It must start with `http://` or `https://`. |
| `FRONTEND_API_URL` | `http://localhost:3000/api` | Both Compose files | Public absolute API URL **including** `/api`, for example `https://api.example.com/api`. In the production frontend it becomes `API_URL`; in development Compose it becomes `VITE_API_URL`. |
| `LOG_LEVEL` | `INFO` | Backend logger | One of `TRACE`, `DEBUG`, `INFO`, `WARNING`/`WARN`, `ERROR`, `FATAL`, or `SILENT`. Use `INFO` in normal operation and `DEBUG` only while diagnosing a problem. |
| `CORS_ORIGIN` | `http://localhost:5173` | Backend CORS policy and email/link generation | Comma-separated public frontend origins, without paths, for example `https://chrony.example.com,https://staging.chrony.example.com`. Use an exact HTTPS origin in production. The first non-`*` origin is also used to create verification, invitation, pairing, and share-link URLs. |

`CORS_ORIGIN=*` permits any origin for CORS, but it provides no usable frontend URL for emails or generated calendar links. Use a specific origin when email or sharing features are enabled.

## MongoDB

| Variable | Default | Used by | Purpose and how to set it |
| --- | --- | --- | --- |
| `MONGODB_URI` | `mongodb://mongo:27017/chronos` in the example; `mongodb://127.0.0.1:27017/chronos` for a direct backend when unset | Backend database connection | Full MongoDB connection URI for a backend running outside the base Compose network, for example `mongodb+srv://...`. It must begin with `mongodb://` or `mongodb+srv://`. The base Compose file deliberately replaces it with the internal `mongo` service URI. |
| `MONGODB_DATABASE` | `chronos` | Mongo initialization and backend database selection | Database name. Keep the same value for Mongo and backend; use a different name to isolate an environment. |
| `MONGODB_HOST_PORT` | `27017` | Compose MongoDB port mapping | Host port for direct MongoDB access, such as a local database client. Change it if `27017` is occupied; the backend still uses the internal Docker network. |
| `MONGODB_ROOT_USERNAME` | `chronos_root` | Mongo container and backend Compose credentials | Required by Compose. Set a dedicated non-empty MongoDB administrator username. |
| `MONGODB_ROOT_PASSWORD` | placeholder | Mongo container and backend Compose credentials | Required by Compose. Generate a long unique password and never use the example placeholder. |
| `MONGODB_USERNAME` / `MONGODB_PASSWORD` | empty | Direct backend configuration | Optional application credentials when not using the base Compose file. Set both or neither; the backend rejects a partial pair. Base Compose derives these from the root credentials instead. |
| `MONGODB_AUTH_SOURCE` | empty | Direct backend configuration | Authentication database for `MONGODB_USERNAME`, commonly `admin`. Base Compose sets it to `admin`. |
| `DATABASE_AUTO_INITIALIZE` | `true` | Backend database initialization | Set `false` only when the database schema and indexes are managed separately. The Compose default is `true`. |
| `MONGODB_SERVER_SELECTION_TIMEOUT_MS` | `5000` | MongoDB client | Time to wait for server selection, in milliseconds; integer at least `100`. Raise it only for a slow or remote database. |
| `MONGODB_CONNECT_RETRY_DELAY_MS` | `5000` | Database reconnect handling | Delay between connection retries, in milliseconds; integer at least `100`. |
| `MONGODB_MAX_POOL_SIZE` | `10` | MongoDB client | Maximum connections in the MongoDB pool; positive integer. Increase only after accounting for database connection limits. |

## Security secrets and external integration settings

Generate each server-only secret independently. This command prints a suitable 64-byte hexadecimal value:

```bash
node -e "console.log(require('node:crypto').randomBytes(64).toString('hex'))"
```

| Variable | Used by | Purpose and how to set it |
| --- | --- | --- |
| `API_KEY_HASH_SECRET` | `backend/src/utils/apiKey.js` | HMAC secret used to hash external API keys before storage and to verify them. Required in production and by Compose. Generate a unique value and keep it stable: changing it invalidates all existing API keys. |
| `CALENDAR_SHARE_HASH_SECRET` | Calendar-share token service | HMAC secret for public calendar-share tokens. Required in production and by Compose. Use a distinct generated value and keep it stable; rotation invalidates existing share links. When the backend is started outside Compose, an omitted value falls back to `API_KEY_HASH_SECRET`. |
| `CALENDAR_INVITATION_HASH_SECRET` | Calendar-invitation token service | HMAC secret for calendar-invitation tokens. Required in production and by Compose. Use a distinct generated value and keep it stable; rotation invalidates outstanding invitations. Outside Compose, an omitted value falls back to `CALENDAR_SHARE_HASH_SECRET`. |
| `EXTERNAL_SERVICE_CLIENT_ID` / `EXTERNAL_SERVICE_CLIENT_SECRET` | `backend/src/config/config.js` | Optional credentials reserved for a server-side external integration. Set both values supplied by that provider, or leave both empty; the backend rejects a partial pair. No current application flow consumes these values beyond configuration. |

Never put these secrets in client-side `VITE_*` variables, source control, screenshots, logs, or issue comments.

## Email delivery and cookies

Chrony uses Gmail SMTP when both Gmail variables are present. If they are incomplete, it uses Brevo when its API key and sender address are present. If neither provider is fully configured, email-dependent actions report that delivery is unavailable.

| Variable | Used by | Purpose and how to set it |
| --- | --- | --- |
| `GMAIL_USER` | Backend mail configuration | Gmail mailbox address used as the SMTP account. Set together with `GMAIL_APP_PASSWORD`. |
| `GMAIL_APP_PASSWORD` | Backend mail configuration | App password for `GMAIL_USER`, not the ordinary mailbox password. Create it in the Google account that owns the sending mailbox, then keep it secret. |
| `BREVO_API_KEY` | Backend mail configuration | Brevo API key. Set it when using Brevo rather than Gmail. |
| `MAIL_FROM` | Backend mail configuration | Sender address. Optional for Gmail, where it defaults to `GMAIL_USER`; required for Brevo and must be an address verified with Brevo. |
| `COOKIE_SECURE` | Session cookie configuration | Set exactly `true` when browsers reach the API over HTTPS; otherwise cookies receive the `Secure` attribute and HTTP development login will fail. Keep `false` for ordinary `http://localhost` development. |

## Frontend-only variables

These variables are not all entries in the root `.env.example`, but they explain how the frontend receives `FRONTEND_API_URL` and how to run Vite without Compose.

| Variable | Used by | How to set it |
| --- | --- | --- |
| `API_URL` | Production frontend container entrypoint | Internal container variable. Compose sets it from `FRONTEND_API_URL`; set it directly only when deploying the frontend image without Compose. It must be an absolute `http` or `https` API URL including `/api`. |
| `VITE_API_URL` | `frontend/src/config/runtimeConfig.js` | API URL compiled into a Vite development build when no runtime `config.js` is present. Set it in the frontend process environment or a Vite env file, for example `VITE_API_URL=http://localhost:3000/api`. It has lower priority than runtime `API_URL`. |
| `VITE_PORT` | `frontend/vite.config.js` | Vite development-server port; defaults to `5173`. Development Compose fixes it at `5173`. |
| `VITE_API_PROXY_TARGET` | `frontend/vite.config.js` | Backend target for Vite's `/api` and `/uploads` proxy. Development Compose sets `http://backend:${PORT}` automatically. For a frontend started directly on the host, use `http://localhost:3000` or the appropriate backend origin. |

Do not prefix secrets with `VITE_`: Vite exposes those values to browser code.

## Production checklist

- Use HTTPS URLs for `PUBLIC_API_URL`, `FRONTEND_API_URL`, and `CORS_ORIGIN`.
- Set `CORS_ORIGIN` to the exact public frontend origin and set `COOKIE_SECURE=true`.
- Replace the MongoDB password and all three hashing-secret placeholders with unique values.
- Keep the three hashing secrets in a deployment secret manager and do not rotate them without planning for API-key, share-link, and invitation invalidation.
- Configure exactly one complete email provider, then test registration and invitation delivery.
- Redeploy or recreate containers after changing environment variables; existing containers do not automatically read a changed `.env` file.

## Validation failures

The backend fails early when a URL is not absolute HTTP(S), a numeric MongoDB setting is out of range, `LOG_LEVEL` is unsupported, a direct MongoDB credential pair is incomplete, or the optional external-integration credential pair is incomplete. In production it also rejects missing or placeholder hashing secrets, and rejects a placeholder MongoDB password when a MongoDB username is configured.

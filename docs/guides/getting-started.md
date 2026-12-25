# Getting Started

> Return to [Documentation Index](../README.md) · [Project README](../../README.md).

## Prerequisites

Before running the application, make sure you have:

- Git
- Docker Desktop or Docker Engine
- Docker Compose v2 (recent enough to support !override when using docker-compose.dev.yml)
- Gmail SMTP or Brevo credentials for email delivery

## 1. Clone the repository

```bash
git clone [https://github.com/ReedSnake/Chrony.git](https://github.com/ReedSnake/Chrony.git)
cd Chrony
```

## 2. Configure environment variables

Create a .env file based on .env.example:

**macOS / Linux**

```bash
cp .env.example .env
```

**Windows PowerShell**

```powershell
Copy-Item .env.example .env
```

Docker Compose will refuse to start unless these five variables are set in .env:

MONGODB_ROOT_USERNAME, MONGODB_ROOT_PASSWORD, API_KEY_HASH_SECRET, CALENDAR_SHARE_HASH_SECRET, CALENDAR_INVITATION_HASH_SECRET.

For a breakdown of each variable, email provider setup, and secret generation commands, see the [Environment & Secrets Guide](environment.md). Never commit .env or real credentials to the repository.

## 3. Start the application

Chrony provides a base Compose file (docker-compose.yml) and a development override (docker-compose.dev.yml).

| Mode | Backend | Frontend | Live reload |
| --- | --- | --- | --- |
| Default (docker-compose.yml) | Standard Node.js run | Nginx (5173:80) | No |
| Development (base + docker-compose.dev.yml) | Watch mode (node --watch) | Vite (5173:5173) | Yes (bind mounts) |

**Default mode:**

```bash
docker compose up --build -d
```

**Development mode (must pass both files):**

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build
```

Startup follows healthchecks automatically: **mongo (8.0) → backend (/api/health) → frontend (/health)**. The backend container waits for MongoDB to report healthy, and frontend waits for the backend before starting.

## 4. Access the application

Default addresses (adjustable via FRONTEND_PORT, PORT, and MONGODB_HOST_PORT in .env):

| Service | Address |
| --- | --- |
| [Frontend](http://localhost:5173) | localhost:5173 |
| Backend API | localhost:3000/api |
| [Swagger UI](http://localhost:3000/api-docs) | localhost:3000/api-docs |
| [Health check](http://localhost:3000/api/health) | localhost:3000/api/health |
| MongoDB | localhost:27017 |

Register an account, verify your email, and start planning with Chrony.

## Managing containers

```bash
# Check container status and health
docker compose ps

# Follow container logs
docker compose logs -f

# Stop and remove containers (preserves database volumes)
docker compose down

# Stop and wipe local Docker volumes (mongo-data, and frontend-node-modules in dev mode)
docker compose down -v
```

When running in development mode, pass -f docker-compose.yml -f docker-compose.dev.yml to the same commands.

## Tests & database scripts

Both backend and frontend use the built-in Node.js Test Runner (node --test):

```bash
# Backend (from repository root)
cd backend
npm test

# Frontend (from repository root)
cd frontend
npm test
```

Database migrations and seeders live in backend/src/database/ (migrations/ and seeders/), with CLI entrypoints in backend/src/scripts/.

## Troubleshooting

- **Compose fails immediately with a missing variable error:** one of the five required variables listed in step 2 is missing or empty in .env.
- **Running docker-compose.dev.yml alone fails:** it is an override file with no mongo service or build context. Always pair it with -f docker-compose.yml.
- **Port already in use (5173, 3000, or 27017):** stop the conflicting process or change FRONTEND_PORT, PORT, or MONGODB_HOST_PORT in .env.
- **Changes in .env did not apply:** recreate the containers with the start command from step 3. Note that docker-compose.yml overrides certain backend variables (such as NODE_ENV and MongoDB connection settings) regardless of .env.
- **Frontend stays in starting or waiting:** check backend health with docker compose ps and docker compose logs -f backend — frontend only starts once backend passes /api/health.
- **Verification or notification emails do not arrive:** double-check your Gmail SMTP or Brevo settings in .env (see [Environment & Secrets Guide](environment.md)) and inspect backend logs.

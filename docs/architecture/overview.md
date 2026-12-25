# Architecture Overview

> Return to [Documentation Index](../README.md) · [Project README](../../README.md).

## System Architecture

Chrony follows a containerized client-server architecture composed of three runtime services and two external integrations:

- **Frontend (`nginx:1.27` container, internal port `80`):** serves the built React SPA and injects runtime configuration via `frontend/docker-entrypoint.d/` and `public/config.js`. In the local Docker Compose setup, the UI is accessed at `http://localhost:5173`.
- **Backend API (`node:24` container, port `3000`):** Express REST API handling business logic, cookie- and API-key-based authentication, role-based access control, recurrence expansion, notification handling, and mail delivery.
- **Database (`mongo:8.0` container, port `27017`):** primary MongoDB store for domain collections, binary avatars/attachments, and migration history.
- **External services:** SMTP Mail Relay (`Gmail` / `Brevo`, port `587`) for verification, invitations, and reminders; `Nager.Date API` (HTTPS `443`) for country-specific public holidays.

For local run modes and commands, see the [Getting Started Guide](../guides/getting-started.md). API and external-integration documentation is planned for a future update; until the API contract stabilizes, use [Swagger UI](http://localhost:3000/api-docs) as the source of truth for endpoints.

### Deployment Diagram

![Chrony deployment diagram](../diagrams/deployment-diagram.png)

## Technology Stack

Chrony deliberately keeps dependencies minimal - no Redis, JWT library, Redux/Axios, or external object storage.

| Layer | Technologies & Versions |
| --- | --- |
| Frontend | React `19.2`, `react-router-dom` `7.18`, Vite `7.3`, JavaScript, HTML, CSS |
| Backend | Node.js `24`, Express `5.3`, `cors`, `dotenv` |
| Database | MongoDB `8.0`, Mongoose `9.12` |
| Security & Auth | HttpOnly cookie sessions, `bcryptjs` `3.0`, hashed opaque tokens |
| Logging | `pino` `10.4`, `pino-http` `11.0` |
| API Docs | REST API, `swagger-ui-express` `5.0` |
| Email & External APIs | `nodemailer` `10.6` (Gmail SMTP / Brevo), Nager.Date API |
| Infrastructure | Docker, Docker Compose, Nginx `1.27` |
| Testing | Node.js Test Runner (`node --test`) for both backend and frontend |

## Data Model & Key Design Decisions

![Chrony database diagram](../diagrams/database-diagram.png)

- **Hashed opaque tokens without JWT:** session tokens (`auth_sessions.tokenHash`), public share links (`calendar_share_links`), calendar invitations (`calendar_invitations`), integration keys (`api_keys.secretHash`), and `pairing_requests` are stored as hashes — paired with a plaintext `prefix` where lookup is needed without exposing secrets — alongside explicit `expiresAt` / `revokedAt` lifecycle fields.
- **Single-collection `events` model:** meetings, tasks, reminders, and public holidays share the `events` collection, differentiated by `type` (`arrangement`, `task`, `reminder`, `holiday`) with optional type-specific fields (`deadline`, `subCategory`, `remindAt`, `date`, `internationalName`, `attendees`).
- **Lazy recurrence with overrides:** recurring events store only the rule inside `events` (`isRecurring`, `recurrenceInterval`, `recurrenceEndDate`) instead of pre-generating copies. Single-occurrence edits and cancellations are stored separately in `event_occurrence_exceptions` (`originalStartAt`, `isCancelled`, `overrides`).
- **Linked copies for event invitations:** `linkedSourceEventId`, `linkedAttendeeEmail`, and `linkedSourceVersion` on `events` track synchronized copies of invited events across different users' calendars.
- **Binary data stored inside MongoDB:** user avatars live in a separate `user_avatars` collection (`contentType`, `data` as `Buffer`), while `users` stores only `avatarUpdatedAt` so routine profile queries avoid loading image payloads. Event attachments are stored on `events` (`attachments`, `attachmentData`).
- **Decoupled integration ownership and user consent:** `integrations`, `api_keys`, `integration_access_grants`, and `pairing_requests` separate the integration owner from the user granting scoped access. The detailed external-integration guide is planned for a future update.
- **Migration tracking:** schema migrations are tracked separately in `schema_migrations`, outside the domain diagram above.

## Access Control & Use Cases

At the system level, Chrony separates **Guest** flows (register, log in, resend verification email, view a shared calendar via public link) from **Authenticated User** flows (profile/avatar/preferences/account deletion, calendar creation and schedule overview, invitation responses, notifications, API integrations, API keys, and access-grant management), with authenticated users inheriting public link viewing.

![Chrony use case diagram](../diagrams/use-case-diagram.png)

Inside shared calendars, permissions follow strict linear inheritance (**`Viewer` → `Editor` → `Administrator` → `Owner`**):

| Role | Added Capabilities (on top of inherited role) |
| --- | --- |
| **Viewer** | View calendar events, event details, and members; search & filter events; leave the calendar. |
| **Editor** | Create events, configure recurring events, upload attachments, send event invitations; edit **own** events and modify single occurrences of recurring events. |
| **Administrator** | Edit or delete **any** calendar event, update calendar settings, manage calendar share links, cancel pending invitations, and add/invite/remove **non-admin** members or change their role (`Viewer` / `Editor`). |
| **Owner** | Add, invite, remove, or change the role of **Administrator** members; delete the calendar. |

![Chrony use case diagram roles](../diagrams/use-case-diagram-roles.png)

## Project Structure

```text
Chrony/
├── backend/
│   ├── src/
│   │   ├── assets/
│   │   ├── config/            # App config, logger, mail templates, Swagger
│   │   ├── constants/         # API scopes, calendar roles, event types
│   │   ├── controllers/       # Express request handlers
│   │   ├── database/
│   │   │   ├── migrations/    # Schema migration scripts
│   │   │   └── seeders/       # Database seed scripts
│   │   ├── middlewares/       # Auth, API key, CORS/origin, rate limit, errors
│   │   ├── models/            # Mongoose schemas
│   │   ├── routes/            # REST route definitions
│   │   ├── scripts/           # Database CLI scripts
│   │   ├── services/          # Business logic, recurrence, notifications, mail queue
│   │   ├── utils/             # Shared helpers and error classes
│   │   └── validators/        # Request validation rules
│   ├── tests/
│   │   ├── integration/       # API & DB integration tests (node --test)
│   │   └── unit/              # Unit tests (node --test)
│   ├── uploads/
│   └── Dockerfile
├── docs/
│   ├── api/                   # REST API & integrations docs
│   ├── architecture/          # System architecture (this file)
│   ├── diagrams/              # UML and database diagrams (PNG)
│   ├── guides/                # Getting started & environment guides
│   ├── screenshots/           # UI preview screenshots (PNG)
│   └── README.md              # Documentation index
├── frontend/
│   ├── docker-entrypoint.d/   # Runtime config injection script
│   ├── public/                # Static assets, runtime config.js, health file
│   ├── src/
│   │   ├── api/               # HTTP client
│   │   ├── app/               # Application shell and DI container
│   │   ├── components/
│   │   │   ├── auth/
│   │   │   ├── forms/
│   │   │   └── layout/
│   │   ├── config/            # Runtime configuration reader
│   │   ├── features/          # Feature modules
│   │   │   ├── auth/
│   │   │   ├── calendars/
│   │   │   ├── dashboard/
│   │   │   ├── events/
│   │   │   ├── integrations/
│   │   │   ├── tasks/
│   │   │   └── ui/
│   │   ├── hooks/             # Shared React hooks
│   │   ├── i18n/              # EN/UK locales and formatters
│   │   ├── pages/             # Route-level pages
│   │   ├── routes/            # Router and locale path helpers
│   │   ├── services/          # API service layer
│   │   ├── styles/            # Global and feature stylesheets
│   │   └── utils/             # Client helpers
│   ├── tests/                 # Frontend tests (node --test)
│   ├── Dockerfile
│   └── nginx.conf
├── .env.example
├── docker-compose.yml
├── docker-compose.dev.yml
└── README.md
```

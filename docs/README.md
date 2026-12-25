# Chrony Documentation

> Return to the root [README](../README.md).

## Where to Start

| If you want to… | Go to |
| --- | --- |
| Run Chrony locally with Docker | [Getting Started Guide](guides/getting-started.md) |
| Understand `.env.example`, secrets, and email credentials | [Environment & Secrets Guide](guides/environment.md) |
| Understand the architecture, stack, roles, and data model | [Architecture Overview](architecture/overview.md) |
| Explore the current REST endpoints | [Swagger UI](http://localhost:3000/api-docs) |


## Documentation Sections

### Guides (`docs/guides/`)

| Document | Description |
| --- | --- |
| [Getting Started](guides/getting-started.md) | Prerequisites, cloning, running `docker-compose.yml` vs `docker-compose.dev.yml`, running database migrations/seeders and test suites, and common troubleshooting steps. |
| [Environment & Secrets](guides/environment.md) | Variable-by-variable breakdown of `.env.example`, what each secret controls, safe secret generation commands, Gmail SMTP vs Brevo email setup, and security rules. |

### Architecture (`docs/architecture/`)

| Document | Description |
| --- | --- |
| [Architecture Overview](architecture/overview.md) | Full technology stack, client-server architecture, complete repository structure, calendar roles, event types, core MongoDB models, and embedded diagrams. |

## Visual Assets

- **Diagrams** `docs/diagrams/` — UML and database diagrams (PNG), embedded in [Architecture Overview](architecture/overview.md).
- **Screenshots** `docs/screenshots/` — Application UI previews (PNG), displayed in the root [README](../README.md).

## Planned Documentation

These pages are reserved for future documentation and are not yet maintained.

| Page | Planned scope |
| --- | --- |
| [API Overview](api/overview.md) | API reference; deferred to #5 until the API contract stabilizes. Until then, use [Swagger UI](http://localhost:3000/api-docs) as the source of truth. |
| [Integrations](api/integrations.md) | External-integration authentication, permissions, scopes, and connection flow; deferred with the API reference. |
| [Deployment](guides/deployment.md) | Operational deployment runbook; intentionally deferred while production deployment is handled separately. |

Additional planned documentation areas:

- `docs/adr/` — Architecture Decision Records capturing long-lived technical decisions (e.g., schema and pattern changes).
- `docs/audits/` — Time-bound codebase health and technical debt audit reports used to triage follow-up issues.

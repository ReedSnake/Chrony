<div align="center">
  <h3><img src="frontend/public/chronos-logo.png" alt="" width="56" height="56" align="absmiddle" /> chrony.</h3>
  <p><strong>Make time for what matters.</strong></p>
  <p>A full-stack time management and productivity platform for personal planning and team collaboration.</p>
  <p>React · Node.js · Express · MongoDB · Docker</p>
</div>

### About the project

Chrony is a web application designed to simplify time management, organize daily activities, and improve collaboration.

The platform combines calendars, meetings, tasks, reminders, and notifications within a single workspace, allowing users to manage personal schedules and collaborate through shared calendars.

### Key features

<table>
  <tr>
    <td width="50%" valign="top">
      <strong>Calendar management</strong>
      <p>Personal and shared calendars with day, week, month, year and agenda views. Customize, archive and share calendars, manage access and view country-specific public holidays.</p>
    </td>
    <td width="50%" valign="top">
      <strong>Events and tasks</strong>
      <p>Meetings, tasks, reminders and recurring events. Search and filter events, attach files, use checklists, track tasks on a board and invite event participants by email.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <strong>Collaboration</strong>
      <p>Shared calendars with role-based access control, calendar and event invitations, and read-only sharing links.</p>
    </td>
    <td width="50%" valign="top">
      <strong>Notifications</strong>
      <p>In-app and email notifications, event reminders and task deadline alerts.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <strong>User experience</strong>
      <p>Responsive interface in English and Ukrainian, personal profile and preferences, time zone support, email verification and secure authentication.</p>
    </td>
    <td width="50%" valign="top">
      <strong>Integrations</strong>
      <p>REST API, interactive Swagger documentation, API key management and permission-based access for external applications.</p>
    </td>
  </tr>
</table>

### Screenshots

#### Dashboard

An overview of upcoming events, tasks, and daily activities.

![Chrony dashboard](docs/screenshots/dashboard.png)

#### Calendar

An interactive workspace for planning and managing events.

![Chrony calendar](docs/screenshots/calendar.png)

#### Event management

Create and customize meetings, tasks, and reminders.

![Chrony event editor](docs/screenshots/event-editor.png)

#### Task board

Organize tasks and track their progress.

![Chrony task board](docs/screenshots/tasks.png)

### Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | React, JavaScript, Vite, HTML, CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | HttpOnly cookies, bcryptjs |
| API | REST API, Swagger |
| Email services | Gmail SMTP, Brevo |
| External APIs | Nager.Date |
| Infrastructure | Docker, Docker Compose, Nginx |
| Testing | Node.js Test Runner |

### System architecture

Chrony follows a client-server architecture with separate frontend, backend, and database services.

The frontend handles user interactions, while the backend implements business logic, authentication, access control, and data management.

The application is containerized using Docker, providing a consistent development and deployment environment.

#### Use Case Diagrams

![Chrony use case diagram](docs/diagrams/use-case-diagram.png)

![Chrony use case diagram roles](docs/diagrams/use-case-diagram-roles.png)

#### Deployment Diagram

![Chrony deployment diagram](docs/diagrams/deployment-diagram.png)

#### Database Diagram

![Chrony database diagram](docs/diagrams/database-diagram.png)

### Getting started

#### Prerequisites

Before running the application, make sure you have:

- Git
- Docker Desktop or Docker Engine
- Docker Compose v2
- Gmail or Brevo credentials for email delivery

#### 1. Clone the repository

```bash
git clone https://github.com/ReedSnake/Chrony.git
cd Chrony
```

#### 2. Configure environment variables

Create a `.env` file based on `.env.example` and configure the required database credentials, security secrets, and email service credentials.

**macOS / Linux**

```bash
cp .env.example .env
```

**Windows PowerShell**

```powershell
Copy-Item .env.example .env
```

Never commit sensitive credentials or the `.env` file to the repository.

#### 3. Start the application

```bash
docker compose up --build -d
```

#### 4. Access the application

| Service | URL |
| --- | --- |
| Frontend | [http://localhost:5173](http://localhost:5173) |
| Backend API | `http://localhost:3000/api` |
| Swagger | [http://localhost:3000/api-docs](http://localhost:3000/api-docs) |
| Health check | [http://localhost:3000/api/health](http://localhost:3000/api/health) |

Register an account, verify your email, and start planning with Chrony.

#### Stop the application

```bash
docker compose down
```

### Project structure

```text
Chrony/
├── frontend/
│   ├── public/
│   ├── src/
│   └── tests/
├── backend/
│   ├── src/
│   └── tests/
├── docs/
├── .env.example
├── docker-compose.yml
├── docker-compose.dev.yml
└── README.md
```

### API documentation

Chrony provides a REST API for managing users, calendars, events, tasks, notifications, and integrations.

Interactive API documentation is available through [Swagger UI](http://localhost:3000/api-docs) while the backend is running.
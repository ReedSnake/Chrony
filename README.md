<div align="center">
  <h3><img src="frontend/public/chronos-logo.png" alt="" width="42" height="42" align="absmiddle" /> chrony.</h3>
  <p><strong>Make time for what matters.</strong></p>
  <p>A full-stack time management and productivity platform for personal planning and team collaboration.</p>
  <p>React · Node.js · Express · MongoDB · Docker</p>
  <p>
    <a href="#about-the-project">About</a> ·
    <a href="#key-features">Features</a> ·
    <a href="#screenshots">Screenshots</a> ·
    <a href="#getting-started">Quick Start</a> ·
    <a href="docs/README.md"><strong>Documentation</strong></a>
  </p>
</div>

## About the project

Chrony is a web application designed to simplify time management, organize daily activities, and improve collaboration.

The platform combines calendars, meetings, tasks, reminders, and notifications within a single workspace, allowing users to manage personal schedules and collaborate through shared calendars.

## Key features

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

## Screenshots

### Dashboard

An overview of upcoming events, tasks, and daily activities.

![Chrony dashboard](docs/screenshots/dashboard.png)

### Calendar

An interactive workspace for planning and managing events.

![Chrony calendar](docs/screenshots/calendar.png)

### Event management

Create and customize meetings, tasks, and reminders.

![Chrony event editor](docs/screenshots/event-editor.png)

### Task board

Organize tasks and track their progress.

![Chrony task board](docs/screenshots/tasks.png)

## Getting started

> For prerequisites, development mode (`docker-compose.dev.yml`), migrations, tests, and troubleshooting, see the **[full Getting Started Guide](docs/guides/getting-started.md)**.

### 1. Clone the repository

```bash
git clone https://github.com/ReedSnake/Chrony.git
cd Chrony
```

### 2. Configure environment variables

Copy `.env.example` to `.env`:

**macOS / Linux**

```bash
cp .env.example .env
```

**Windows PowerShell**

```powershell
Copy-Item .env.example .env
```

Fill in the required values before starting the containers. For a full explanation of what each variable and secret controls, plus how to generate them safely, see **[Environment & Secrets Guide](docs/guides/environment.md)**.

### 3. Start and stop the application

```bash
docker compose up --build -d
```
```bash
docker compose down
```




## Full documentation
See **[`docs/README`](docs/README.md)** for the full documentation index and where to find architecture notes, diagrams, setup/deployment guides, environment configuration, and API/integration docs.
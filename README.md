# GNIOT CSE Tech Club Website & Management System

A centralized public website and management platform for the GNIOT CSE Tech Club.

## Project Vision

The project provides one platform for club information, student engagement, event management, registrations, and future attendance and reporting workflows. It is intended to replace fragmented Google Forms-based event processes with a maintained system owned by the club.

The target MVP is before mid-January 2027 (expected/assumed).

## Main Objectives

- Publish club information and public events.
- Provide verified students with a student portal.
- Give administrators tools to manage club operations.
- Centralize event creation, discovery, registration, and timelines.
- Establish a maintainable, tested React and FastAPI codebase.

## Access Levels

- **Public visitors:** Planned access to club information, published content, and event discovery.
- **Verified students:** Planned access to the student portal, profile information, and event registrations after college verification.
- **Administrators:** Planned access to the administrative dashboard for event and member management.

These access levels describe the product direction. Features that are not yet present in the codebase remain planned or under development.

## Planned Key Features

- Public club website and published event pages
- College-verified student accounts and role-based access
- Student event discovery and registration
- Event creation, editing, publishing, and timeline management
- Registration management and administrative reporting
- PWA installation (P1)
- Attendance and QR-based attendance (P1; attendance design is not yet finalized)
- Certificate workflows: a standalone system and partial club API exist, but the approved website integration is not implemented yet
- Background jobs (P2 proposal; Redis and Celery are not configured)

## Technology Stack

### Established frontend stack

- React
- JavaScript
- Vite
- Tailwind CSS
- React Router
- Axios or Fetch
- TanStack Query
- React Hook Form
- Zod
- FullCalendar
- Vite PWA plugin

### Established backend stack

- Python
- FastAPI
- SQLAlchemy
- Alembic
- Pydantic
- PyMySQL
- ReportLab
- Python `qrcode`

### Data and infrastructure

- MySQL 8
- Docker Compose + MySQL 8 is the approved team development standard; the root Compose configuration is not yet present
- SQLite is reserved for isolated tests; the legacy media API and standalone certificate app have separate database configurations
- Redis and Celery are proposed for Phase 2 background jobs
- Pytest is used for backend tests; Vitest is the agreed frontend test tool but is not configured in the frontend package yet

Additional frameworks should not be introduced without project approval.

## Repository Structure

```text
backend/                  Python, FastAPI, SQLAlchemy, Alembic, and Pydantic
  app/
    api/v1/               FastAPI API modules
    main.py               FastAPI application entry point
    event_certificate/    Separate legacy certificate application; not integrated into the root website
  requirements.txt        Runtime dependencies only
  requirements-dev.txt    Development AND runtime dependencies
frontend/                 React and Vite application
  src/
  public/
  package.json
  package-lock.json
docs/                     Current architecture, database, API, decision, and onboarding documents
.github/                 Context management
  instructions/
  ISSUE_TEMPLATE/
```

The standalone certificate application has its own frontend, Python API, database configuration, and Docker Compose file. Its Compose file does not configure the root club website.

## Development Setup

Prerequisites:

- Node.js and npm
- Python 3
- Docker with Docker Compose v2
- Git
- GNU Make if using the root Makefile
- An existing Node.js package-lock file for reproducible frontend installs

The team approved Docker Compose with MySQL 8 as the database-backed development standard, but this repository does not yet contain a root Compose configuration. A reproducible Compose-based full-stack setup is still pending. Do not use an arbitrary host database for shared development.

## Dependency Management

The frontend and backend use separate dependency systems:

- `frontend/package.json` declares dependencies and npm scripts.
- `frontend/package-lock.json` locks the npm dependency resolution.
- `frontend/node_modules/` is generated locally and must never be committed.
- `backend/requirements.txt` contains direct runtime dependencies.
- `backend/requirements-dev.txt` contains development and testing dependencies in addition to runtime dependencies.

Use `npm ci` for reproducible frontend installation when the lockfile is unchanged. Use `npm install` only when intentionally adding or changing frontend dependencies.

Use the Makefile from the repository root for common development commands:

```text
make help
make install
make dev-frontend
make dev-backend
make test
make build
```

GNU Make is required for these commands. Windows, Linux, and macOS developers should run the frontend and backend development targets in separate terminals.

## Frontend Setup

```bash
cd frontend
npm ci
npm run dev
```

Available scripts include `npm run build`, `npm run lint`, and `npm run preview`.

## Backend Setup

Create and activate `backend/.venv`, then install runtime and development dependencies.

```bash
cd backend
python -m venv .venv
```

Windows PowerShell:

```powershell
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt -r requirements-dev.txt
python -m alembic upgrade head
python -m uvicorn app.main:app --reload
```

Windows Command Prompt:

```bat
.\.venv\Scripts\activate.bat
python -m pip install -r requirements.txt -r requirements-dev.txt
python -m alembic upgrade head
python -m uvicorn app.main:app --reload
```

Linux or macOS:

```bash
source .venv/bin/activate
python -m pip install -r requirements.txt -r requirements-dev.txt
python -m alembic upgrade head
python -m uvicorn app.main:app --reload
```

The Makefile equivalent is `make install-backend` followed by `make dev-backend`.

The existing backend health endpoints are:

- `GET /`
- `GET /api/v1/health`

The club API requires `DATABASE_URL` and a `SECRET_KEY` of at least 32 characters. A database server must be running separately; the root repository currently has no Compose configuration to start the approved MySQL 8 service. The health endpoint is static and does not verify database connectivity or migration state.

## Media Management Module

The module is available in the existing portals:

- Admin: `/admin/gallery`
- Student: `/student/gallery`
- Public link: `/shared/gallery/:token`

The legacy `/api/v1/media` routes in `backend/app/main.py` store metadata in a separate SQLite database and uploaded files under `backend/uploads/`. This database is independent of the SQLAlchemy/Alembic database used by the versioned club API. A separate SQLAlchemy-backed `/api/v1/gallery` route also exists; these media paths have not yet been consolidated.

Media API endpoints include dashboard and gallery statistics, multi-file
upload, approval/rejection, visibility sharing, individual downloads,
approved-only public galleries, and gallery ZIP downloads.

Supported uploads are JPEG, PNG, WEBP, and GIF images up to 20 MB, plus MP4,
WEBM, and QuickTime videos up to 100 MB. Uploads remain pending until approved.
Public and shared galleries expose only approved media.

The media frontend sends demo `X-Role` and `X-User` headers to the legacy media routes; these headers are not authentication. Before production, connect those routes to the project's authentication and event-assignment permissions.

## Environment Configuration

No root or backend `.env.example` file is currently present. The club API requires `DATABASE_URL` and `SECRET_KEY`; database and application environment variables must not be committed. Keep local values in an ignored `.env` file and replace placeholders locally.

## Project Status

The repository contains a React/Vite frontend and a FastAPI application with mounted, versioned routes for authentication, events, students, registrations, certificates, attendance, profiles, gallery, and notifications. SQLAlchemy models and Alembic migrations exist, but the API's presence does not mean every module is complete or used by the frontend:

- The frontend's shared club data, event and certificate screens currently use seeded data and `localStorage`; notifications is connected to the API.
- The root certificate API is partial. A separate Next.js/Python application remains under `backend/app/event_certificate/`, with its own authentication, database, and certificate workflows. Website integration is an approved direction but is not present in this checkout; standalone data will not be migrated.
- The legacy media API uses a separate SQLite database and demo headers, while `/api/v1/gallery` is a separate SQLAlchemy route.
- Docker Compose + MySQL 8 is the approved team development standard, but root Compose configuration is pending. SQLite is for isolated tests only.

Run the API server and Vite frontend as separate processes. Database-backed API use additionally requires the configured database and applied Alembic migrations; the health endpoint alone does not establish that the database is ready.

## Contributing

We welcome external contributors. Fork the repository, clone your fork, create a focused feature branch, commit and push the changes to your fork, then open a pull request against the original repository. Wait for review before integration.

External contributors do not receive write access automatically. Read [CONTRIBUTING.md](CONTRIBUTING.md) for detailed branch, commit, testing, and pull request requirements. Internal team members follow the workstream process described in [Team Onboarding](docs/TEAM_ONBOARDING.md).

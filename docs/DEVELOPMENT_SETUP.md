# Local Development Setup

This guide starts the club API's MySQL 8 database in Docker Compose. The React/Vite frontend and FastAPI backend run on the developer's host, not in containers. Each developer has a private local MySQL data volume; runtime records are not shared through Git.

## What is the database schema?

For running the current application, use the SQLAlchemy models and Alembic migration history in `backend/`. A fresh database starts with no application tables; `make db-migrate` creates the schema at the current migration head, and `make db-bootstrap` adds the standard roles and the first super-admin account.

`docs/DATABASE.md` is the requirements-based conceptual model, not an instruction to create every proposed table. `docs/DB_PROTOTYPE.md` describes the current code model; it does not prove which migrations have been applied to any live database. Duplicate `registrations` and `event_registrations` structures remain a design issue. Do not redesign or manually alter the schema as part of local setup; schema changes must use reviewed Alembic migrations.

The tracked `backend/dev.db` is not imported. It is being removed from version control; close running backend processes before pulling that one-time removal. The legacy `/api/v1/media` prototype still creates a separate, ignored `backend/media.db` SQLite file. It is not the primary club database and has not yet been consolidated with MySQL.

## Prerequisites

- Docker Desktop on Windows/macOS, or Docker Engine with Docker Compose v2.20+ on Linux.
- Python 3.10 or newer.
- Node.js and npm.
- GNU Make is optional; the commands below are also available directly.

Make sure Docker is running before starting MySQL.

## First-time setup

### 1. Create your local environment file

Copy the example without overwriting an existing local file.

Windows PowerShell:

```powershell
if (-not (Test-Path backend\.env)) { Copy-Item backend\.env.example backend\.env }
```

Linux/macOS:

```sh
test -f backend/.env || cp backend/.env.example backend/.env
```

If `backend/.env` already exists, edit it instead of replacing it. Keep any valid `SECRET_KEY`, set the `MYSQL_*` values, and make `DATABASE_URL` use the same database name, user, password, and host port. Use local-only database passwords and a unique random `SECRET_KEY`; never commit `backend/.env`.

Generate a secret with Python:

```sh
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

The example uses alphanumeric development passwords so its `DATABASE_URL` needs no URL encoding. If you choose a password containing reserved URL characters, percent-encode it in `DATABASE_URL`.

### 2. Start MySQL 8

From the repository root:

```sh
make db-up
```

This starts only the MySQL service and waits for its health check. It binds to `127.0.0.1` and stores data in a Docker-managed named volume, not in the repository. The host API connects through `DATABASE_URL` in `backend/.env`.

Useful database commands:

| Command | Action |
| --- | --- |
| `make db-status` | Show whether MySQL is healthy |
| `make db-logs` | Follow MySQL logs; press Ctrl+C to stop following |
| `make db-stop` | Stop MySQL without deleting its data |
| `make db-up` | Start it again using the same volume |

If port `3306` is already in use, change `MYSQL_PORT` in `backend/.env` and update the port in `DATABASE_URL` to match.

### 3. Install application dependencies

From the repository root:

```sh
make install
```

This installs frontend packages with `npm ci` and creates `backend/.venv` with the backend dependencies.

### 4. Create the schema and first admin

From the repository root:

```sh
make db-migrate
make db-bootstrap
```

`make db-migrate` applies the repository's Alembic migrations to the MySQL database and ensures the Guest role exists. Registration also ensures any missing built-in role records are created; you do not need to configure roles manually to sign up or verify a GNIOT email. `make db-bootstrap` prompts for the initial super-admin email and password; it seeds the standard roles and creates/promotes the first super-admin. Run the bootstrap command once for a fresh local database. Migration alone does not create an administrator. It does not import records from `backend/dev.db` or the former standalone certificate application.

If account registration is still unavailable, confirm the API and Alembic are using the same database configured by `DATABASE_URL` in `backend/.env`, run `make db-migrate`, and restart the backend. `make db-bootstrap` is only needed to create the first administrator; it is not required for Guest signup.

Certificate SMTP passwords are encrypted with `CERTIFICATE_MAIL_ENCRYPTION_KEY`, or `SECRET_KEY` when the optional setting is blank. Keep the chosen key stable after saving SMTP accounts; changing it without re-encrypting credentials prevents those saved passwords from being decrypted. Certificate PDFs, template uploads, and backgrounds default to local files under `backend/storage/certificates` (overridable with `CERTIFICATE_STORAGE_DIR` and `TEMPLATE_UPLOADS_DIR`). These files are not in the MySQL volume and are not shared through Git; back them up separately if needed.

GNIOT email ownership verification uses a separate SMTP sender configured with `AUTH_EMAIL_HOST`, `AUTH_EMAIL_PORT`, `AUTH_EMAIL_USERNAME`, `AUTH_EMAIL_PASSWORD`, `AUTH_EMAIL_FROM`, and `AUTH_EMAIL_STARTTLS` or `AUTH_EMAIL_USE_SSL`. Configure this sender before testing signup with a GNIOT address; do not reuse certificate sender accounts, which are event-specific. OTP codes are valid for 10 minutes and the API limits resend and verification attempts.

### 5. Run the frontend and API

Start each server in a separate terminal at the repository root:

```sh
make dev-backend
```

```sh
make dev-frontend
```

Open the Vite URL (normally `http://localhost:5173`). The FastAPI OpenAPI page is at `http://127.0.0.1:8000/docs`; the health route is `http://127.0.0.1:8000/api/v1/health`. The health route does not check database connectivity. Keep the MySQL container running while using database-backed API features.

## Setup without GNU Make

The same steps can be run directly.

Start MySQL from the repository root:

```sh
docker compose --env-file backend/.env up -d --wait mysql
```

Install backend dependencies and apply migrations/bootstrap from `backend/`:

```sh
python -m venv .venv
```

Activate the virtual environment, then:

```sh
python -m pip install -r requirements.txt -r requirements-dev.txt
python -m alembic upgrade head
python -m app.bootstrap_super_admin
python -m uvicorn app.main:app --reload
```

In another terminal, install and start the frontend:

```sh
cd frontend
npm ci
npm run dev
```

On Windows, activate the backend environment with `.\.venv\Scripts\Activate.ps1` in PowerShell or `.\.venv\Scripts\activate.bat` in Command Prompt. On Linux/macOS, use `source .venv/bin/activate`.

## Data isolation and resets

- Each developer's named volume is local to their Docker installation. Pulling `main` does not copy another developer's runtime database rows.
- Certificate uploads/PDFs and legacy media uploads are local files, separate from MySQL. Git pulls do not synchronize them; reset/backup of the MySQL volume does not automatically delete or back up these files.
- Alembic migrations share schema changes; they do not synchronize ordinary records. To share repeatable development fixtures, add a reviewed seed script rather than committing a database file.
- `make db-stop` and `docker compose --env-file backend/.env down` preserve the volume.
- To intentionally erase this project's local MySQL data, run `docker compose --env-file backend/.env down -v`. This permanently deletes the named volume and all records in it. The next `make db-up` creates a fresh database.
- Do not commit `backend/.env`, database dumps, or database files. `backend/dev.db` is being removed from version control; MySQL data remains outside the repository in Docker's named volume.

## Scope and known exceptions

This Compose setup provides MySQL for the root SQLAlchemy/Alembic database only. It does not containerize the frontend or FastAPI process, or migrate the legacy media SQLite prototype. Certificate workflows are integrated in the root app, but their uploads remain local files outside MySQL. See [DECISIONS.md](./DECISIONS.md), [DATABASE.md](./DATABASE.md), and [DB_PROTOTYPE.md](./DB_PROTOTYPE.md) for the current model and remaining design decisions.

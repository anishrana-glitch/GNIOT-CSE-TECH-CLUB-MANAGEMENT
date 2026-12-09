# Notifications API

This document describes the implemented in-app notification API, the shared backend service used by other modules, and how to run the local demo. The HTTP routes are adapters around the notification domain; event modules can call the shared service directly when they need to notify recipients.

## Scope

- Notifications are stored per recipient. Each account owns its read state.
- The admin demo manually creates a notification for one role, the `super_admin` role, or all active accounts.
- An admin send creates one `manual` notification row for each recipient and an audit log entry in the same transaction.
- Other backend modules can use `add_notifications_for_users(...)` to create notifications in their own transaction.
- Delivery is in-app only. The demo does not publish announcements, send email or push notifications, schedule delivery, or automatically hook into event lifecycle actions.
- Role targeting includes only active accounts whose role assignment has not expired. All-account targeting includes active accounts and excludes suspended/inactive accounts. `super_admin` is selectable as a role.

## Run locally

SQLite is used for local development and does not require a separate database server.

### 1. Install backend dependencies

From the repository root, create and activate a virtual environment and install the backend packages:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend\requirements.txt
```

If the virtual environment already exists, activate it and continue.

### 2. Configure the backend

Create `backend/.env` with:

```dotenv
DATABASE_URL=sqlite:///./dev.db
SECRET_KEY=<a-random-secret-at-least-32-characters-long>
```

Generate a secret with:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Keep the generated value private and do not commit `.env`. The relative SQLite URL stores the database at `backend/dev.db` when backend commands are run from `backend/`.

### 3. Migrate the database and create an admin

From the repository root:

```powershell
Set-Location backend
python -m alembic upgrade head
python -m app.bootstrap_super_admin
```

The bootstrap command asks for the first super-admin email and prompts for a password without displaying it. The password must be 16-72 UTF-8 bytes. If the email already belongs to an active account, the script requires confirmation before granting super-admin access.

### 4. Start the API and frontend

Keep the API running in a terminal opened at `backend/`:

```powershell
python -m uvicorn app.main:app --reload
```

The API base URL is `http://127.0.0.1:8000/api/v1`. Check that it is running at `http://127.0.0.1:8000/api/v1/health`; interactive API documentation is at `http://127.0.0.1:8000/docs`.

In another terminal, start the frontend from `frontend/`:

```powershell
Set-Location frontend
npm.cmd install
npm.cmd run dev
```

`npm.cmd install` is only needed when the frontend dependencies have not already been installed. Open the Vite URL (normally `http://localhost:5173`), sign in with the super-admin account, and open **Admin Console → Notifications**. Preview the audience before sending. Selecting **Super admin account** sends a notification to the signed-in admin, which can be seen in the header notification bell. The bell refreshes after a same-session send and polls for new notifications while signed in.

The backend permits the default Vite origin `http://localhost:5173`. If Vite starts on a different port, update the CORS allowlist in `backend/app/main.py` for that development origin.

## Authentication

All recipient inbox routes require an active signed-in account. Send the login response's bearer token in the `Authorization` header:

```http
Authorization: Bearer <access-token>
```

Get a token from `POST /api/v1/auth/login`. Audience-options, audience-preview, and send routes require the `admin` role or the `super_admin` bypass. A `401` means the request is unauthenticated or the token is invalid; a `403` means the user lacks staff access.

## Recipient inbox endpoints

All paths below are relative to `/api/v1/notifications`.

| Method and path | Purpose |
| --- | --- |
| `GET /` | List the signed-in user's notifications. Supports `page` (default `1`), `page_size` (default `20`, maximum `100`), and `unread_only` (default `false`). |
| `GET /{notification_id}` | Get one of the signed-in user's notifications. Other users' notifications return `404`. |
| `POST /mark-read` | Mark the signed-in user's specified notification IDs as read. |
| `POST /mark-all-read` | Mark all of the signed-in user's unread notifications as read. |
| `DELETE /{notification_id}` | Delete one of the signed-in user's notifications. Other users' notifications return `404`. |

Example list response:

```json
{
  "items": [
    {
      "id": 42,
      "recipient_user_id": 7,
      "title": "Workshop update",
      "body": "The workshop starts at 2 PM.",
      "type": "manual",
      "related_entity_type": null,
      "related_entity_id": null,
      "action_url": "/student/events",
      "announcement_id": null,
      "read_at": null,
      "created_at": "2026-12-09T09:00:00"
    }
  ],
  "total": 1,
  "unread_count": 1,
  "page": 1,
  "page_size": 20,
  "total_pages": 1
}
```

Mark selected notifications read:

```http
POST /api/v1/notifications/mark-read
Content-Type: application/json
```

```json
{
  "notification_ids": [42]
}
```

`POST /mark-all-read` has no request body and returns `{"marked_count": 1}`. Mark-read and delete operations are scoped to the current account; IDs belonging to another account are not changed.

## Admin manual-send endpoints

Admin paths below are also relative to `/api/v1/notifications`.

### `GET /admin/audience-options`

Returns the role records available for targeting. The composer also offers **All active accounts**, which is an audience selector rather than a role.

```json
{
  "roles": [
    {"name": "admin", "description": "Club administrator"},
    {"name": "student", "description": "Verified student account"},
    {"name": "super_admin", "description": "Trusted system administrator"}
  ]
}
```

The actual role list depends on the database's seeded roles.

### `POST /admin/audience-preview`

Resolves the current recipient set and returns its count. The supported audience shapes are:

```json
{
  "audience": {
    "type": "role",
    "role_name": "student"
  }
}
```

or:

```json
{
  "audience": {
    "type": "all_accounts"
  }
}
```

Response:

```json
{
  "recipient_count": 18
}
```

### `POST /admin/send`

Manually creates a notification for every account in the audience. Send the same audience and the previewed count. The server resolves the recipients again and rejects a stale count with `409 Conflict`, so preview again if membership changed.

```json
{
  "title": "Workshop update",
  "body": "The workshop starts at 2 PM.",
  "action_url": "/student/events",
  "audience": {
    "type": "role",
    "role_name": "student"
  },
  "expected_recipient_count": 18
}
```

`title` is limited to 200 characters; `body` is limited to 4000 characters. `action_url` is optional and, when provided, must be an internal path beginning with one `/`; external URLs are rejected. The response is:

```json
{
  "recipient_count": 18
}
```

Other useful errors:

- `404 Not Found`: the requested role does not exist.
- `409 Conflict`: the audience changed since preview; preview again.
- `422 Unprocessable Entity`: invalid content, invalid action URL, or an empty audience.

The server does not accept arbitrary recipient user IDs.

## Shared service for other backend modules

Code that creates a notification from a business event should call the domain service rather than making an HTTP request to the application's own API:

```python
from app.notifications.service import add_notifications_for_users

add_notifications_for_users(
    db,
    recipient_ids=[student.id],
    title="Event reminder",
    body="Your event starts soon.",
    notification_type="event_reminder",
    action_url="/student/events",
    related_entity_type="event",
    related_entity_id=event.id,
)
db.commit()
```

The helper inserts one notification per distinct recipient ID but does **not** commit. The calling module owns the transaction and should commit the notification together with its business operation where appropriate. It should also keep links internal and follow the owning operation's audit requirements.

## API reference and tests

The running FastAPI server exposes OpenAPI/Swagger at `/docs`. Notification endpoint and audience behavior are covered by `backend/tests/test_notifications.py`; install the development dependencies and run the tests from `backend/` with:

```powershell
python -m pip install -r requirements-dev.txt
python -m pytest -q
```

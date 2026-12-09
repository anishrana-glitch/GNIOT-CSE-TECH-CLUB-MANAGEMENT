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

The approved team database standard is Docker Compose with MySQL 8; SQLite is reserved for isolated tests. The root repository does not yet include a Compose configuration, so a reproducible local database setup under the approved standard is pending. The separate Compose file under `backend/app/event_certificate/` belongs to the standalone certificate application and must not be used as the club API database.

After the root Compose configuration is added and MySQL is available, the club API setup is:

1. From `backend/`, create/activate `.venv` and install the required packages:

   ```powershell
   py -m venv .venv
   .\.venv\Scripts\Activate.ps1
   python -m pip install -r requirements.txt -r requirements-dev.txt
   ```

2. Set `DATABASE_URL` to the MySQL 8 service provided by the root Compose configuration and configure a private `SECRET_KEY` of at least 32 characters. Keep both out of source control. The repository currently has no root/backend `.env.example`.

3. From `backend/`, apply migrations and bootstrap the first super-admin:

   ```powershell
   python -m alembic upgrade head
   python -m app.bootstrap_super_admin
   ```

   The bootstrap command asks for the first super-admin email and prompts for a password without displaying it. The password must be 16-72 UTF-8 bytes. If the email already belongs to an active account, the script requires confirmation before granting super-admin access.

4. Start the FastAPI server from `backend/`:

   ```powershell
   python -m uvicorn app.main:app --reload
   ```

   The API base URL is `http://127.0.0.1:8000/api/v1`. Interactive API documentation is at `http://127.0.0.1:8000/docs`.

5. In another terminal, start the frontend from `frontend/`:

   ```powershell
   npm.cmd ci
   npm.cmd run dev
   ```

   Open the Vite URL (normally `http://localhost:5173`), sign in with the super-admin account, and open **Admin Console → Notifications**. Preview the audience before sending. Selecting **Super admin account** sends a notification to the signed-in admin, which can be seen in the header notification bell. The bell refreshes after a same-session send and polls for new notifications while signed in.

Until the root Compose setup exists, the database-backed local run is not reproducible from this repository according to the approved team standard. The backend permits the default Vite origin `http://localhost:5173`; if Vite starts on a different port, update the CORS allowlist in `backend/app/main.py`.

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

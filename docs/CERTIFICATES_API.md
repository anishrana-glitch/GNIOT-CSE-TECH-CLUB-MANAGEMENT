# Certificate Systems and Integration Status

## Current status

Certificates are not yet integrated into the root club website. Two separate implementations exist:

| System | Current implementation |
| --- | --- |
| Club certificate API | FastAPI routes mounted at `/api/v1/certificates`, backed by the club SQLAlchemy models and migrations. It provides template and certificate operations, including issue, revoke, and public verification routes. |
| Campus Certificate Desk | Separate Next.js frontend and Python API under `backend/app/event_certificate/`, with its own MySQL tables, authentication, event/attendee records, file storage, template workflows, and SMTP delivery. See its [README](../backend/app/event_certificate/README.md) for the standalone application's behavior. |

The root React certificate screens under `frontend/src/portals/` still read and update the seeded `ClubDataContext` data; they are not connected to the root certificates API. The standalone app's Compose configuration is only for that separate application and does not provide the club website's database environment.

## Root API routes

The club API is mounted at `/api/v1/certificates`. The current router includes:

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/templates` | List templates |
| `POST` | `/templates` | Create a template |
| `GET` | `/templates/{template_id}` | Get a template |
| `PATCH` | `/templates/{template_id}` | Update a template |
| `DELETE` | `/templates/{template_id}` | Delete a template |
| `GET` | `/` | List certificates |
| `GET` | `/my` | List the signed-in user's certificates |
| `POST` | `/` | Issue a certificate |
| `GET` | `/{certificate_id}` | Get a certificate |
| `POST` | `/{certificate_id}/revoke` | Revoke a certificate |
| `GET` | `/verify/{verification_code}` | Public verification |

The running API's OpenAPI page at `/docs` is the authoritative reference for request/response schemas and role requirements. These routes do not by themselves provide the standalone app's template-submission/review or SMTP workflows.

## Approved integration direction

The agreed target is to move certificate workflows into the root React/FastAPI application:

- Use the club's shared authentication rather than separate certificate passwords. Admin 2 becomes a centrally managed, template-only permission.
- Reuse club events, registrations, and attendance for certificate eligibility and issuance.
- Retain certificate-specific template submissions/reviews and SMTP delivery.
- Start with fresh integrated data. Do not migrate standalone certificate records, templates, uploaded designs, or sender accounts.

This direction is approved, but the integration is not implemented in the current checkout. Until it is completed, do not treat the root screens, root certificate API, and Campus Certificate Desk as one integrated workflow.

## Database and local run status

The root FastAPI application requires `DATABASE_URL`; authentication also requires `SECRET_KEY`. Apply club Alembic migrations before using its database-backed API. The approved team development standard is Docker Compose with MySQL 8, but the root repository does not yet include a Compose configuration. SQLite is reserved for isolated tests.

The separate certificate application has its own setup instructions and Compose configuration under `backend/app/event_certificate/`. Running it does not integrate its data or authentication with the club website. Existing standalone data and sender accounts will not be migrated.

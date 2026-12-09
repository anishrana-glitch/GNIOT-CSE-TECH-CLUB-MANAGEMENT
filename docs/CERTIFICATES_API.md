# Certificate Workflows and API

## Current status

Certificate management is part of the root React/FastAPI application. Student and admin portal screens call the club API; certificate eligibility and issuance use the club's event registrations and attendance records. The former standalone certificate application's database and files were not migrated.

The root API is mounted at `/api/v1/certificates`. The student portal lists and downloads a signed-in student's certificates. The admin portal manages event settings, backgrounds, templates, certificate issues, and SMTP accounts.

## Routes

The API's OpenAPI page at `/docs` is the authoritative reference for request/response schemas.

| Method | Path (relative to `/api/v1/certificates`) | Purpose |
| --- | --- | --- |
| `GET` | `/templates` | List templates, optionally filtered by status |
| `POST` | `/templates` | Create a template record |
| `GET`, `PATCH`, `DELETE` | `/templates/{template_id}` | Read, update, or delete a template |
| `POST` | `/templates/submissions` | Upload a PDF/PNG/JPEG template for review |
| `POST` | `/templates/{template_id}/review` | Approve or reject a submission |
| `GET` | `/templates/{template_id}/file` | Download the private template file |
| `GET` | `/templates/{template_id}/preview` | Generate a private template preview |
| `GET` | `/` | List certificates with optional filters |
| `POST` | `/` | Issue a certificate to an eligible registration |
| `GET` | `/my` | List the signed-in user's certificates |
| `GET` | `/{certificate_id:int}` | Read a certificate record |
| `POST` | `/{certificate_id}/revoke` | Revoke a certificate |
| `GET` | `/verify/{verification_code}` | Public verification using an opaque code |
| `GET` | `/events/{event_id}/eligible` | List eligible event registrations |
| `GET`, `PUT` | `/events/{event_id}/settings` | Read or update event certificate settings |
| `PUT`, `GET`, `DELETE` | `/events/{event_id}/background` | Upload, read, or remove an event background |
| `POST` | `/events/{event_id}/certificate-emails/retry-failed` | Retry failed delivery for an event |
| `GET`, `POST` | `/mail-accounts` | List or add an SMTP sender account |
| `POST` | `/mail-accounts/{account_id}/verify` | Verify SMTP connectivity/credentials |
| `POST` | `/mail-accounts/{account_id}/test` | Send a test message |
| `DELETE` | `/mail-accounts/{account_id}` | Delete an unassigned sender account |
| `GET` | `/{certificate_id}/download` | Download a certificate; owner or authorized admin |
| `GET` | `/my/{certificate_id}/download` | Download the signed-in user's certificate |
| `POST` | `/{certificate_id}/email` | Retry an unsent or failed certificate email |

## Authentication and permissions

Public verification does not require authentication. Student listing and the `/my/.../download` route use the signed-in user's identity. Certificate management endpoints, including template submission and review, currently require the root `super_admin` role. The general certificate download route also permits a certificate owner or an active `super_admin`, `admin`, or `event_manager`.

The separate certificate password login was retired as part of the integration. A centrally managed, template-only Admin 2 permission was approved but is not implemented yet; do not assume a template submitter/reviewer can access only those operations.

## Data and delivery

- Eligibility and issuance validate against club registrations and attendance. Per-event configuration can select an approved template, visual settings/background, and mail account.
- Certificate records and settings are stored in the root MySQL database. PDF files, backgrounds, and template uploads are stored outside MySQL, under `backend/storage/certificates` by default.
- SMTP passwords are stored as authenticated ciphertext in `certificate_mail_accounts`. The encryption key is `CERTIFICATE_MAIL_ENCRYPTION_KEY`, falling back to `SECRET_KEY`. Preserve the chosen key; changing it without re-encrypting saved passwords makes those credentials unreadable.
- When configured, email is queued using FastAPI background tasks. Delivery status is recorded independently of issuance, and authorized staff can retry failed/unsent messages.
- Existing standalone certificate records, templates, uploaded designs, and sender accounts were not migrated.

See [Local Development Setup](./DEVELOPMENT_SETUP.md) for MySQL, environment, and local file-storage details; see [Database Prototype](./DB_PROTOTYPE.md) for the as-built model. The conceptual data design remains a separate, unapproved design reference in [DATABASE.md](./DATABASE.md).

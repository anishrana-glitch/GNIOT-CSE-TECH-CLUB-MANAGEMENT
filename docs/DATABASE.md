# Conceptual MySQL Data Model

**Status:** Requirements-based conceptual target, not a current implementation snapshot or authoritative migration target. The registered SQLAlchemy models and migration history are summarized separately in [DB_PROTOTYPE.md](./DB_PROTOTYPE.md). This document captures desired domain concepts; it does not mean every entity, relationship, or rule here has been approved or implemented.

The team uses the root Docker Compose MySQL 8 service for database-backed development, with SQLite reserved for isolated tests except for the documented legacy media prototype. Certificate workflows are integrated into the root application; the former standalone application's records, templates, uploaded designs, and sender accounts were not migrated. See [DB_PROTOTYPE.md](./DB_PROTOTYPE.md) for the current model, including certificate integration tables.

## Database Conventions

- MySQL 8 with InnoDB and `utf8mb4`; use foreign keys for relational integrity.
- Use unsigned `BIGINT` surrogate primary keys for core records unless a reviewed scale or public-ID requirement calls for another choice.
- Store timestamps as UTC `DATETIME(6)` and convert at the application boundary; retain an IANA timezone for event display.
- Use `created_at` and `updated_at` consistently. Add `deleted_at` only where reversible soft-deactivation is appropriate; do not soft-delete transactional history silently.
- Use explicit status columns with application-validated transitions. Avoid MySQL `ENUM` when statuses are likely to evolve without coordinated migrations; a small lookup table or validated string may be more maintainable.
- Store money only if a future feature requires it; no payment model is implied.
- Store media/PDF bytes outside MySQL. Store private object keys and metadata in MySQL.
- Never store plaintext passwords, raw session/refresh tokens, or QR secrets. If SMTP credentials are stored for the certificate feature, store passwords only as authenticated ciphertext and keep the encryption key outside the database.
- Use migrations as the only supported way to change deployed schemas.

## Entity Groups

### Identity and access control

| Table | Purpose and important fields |
| --- | --- |
| `users` | Login identity and account lifecycle: `id`, normalized unique `email`, `password_hash`, `account_status`, `email_verified_at`, timestamps. |
| `student_profiles` | One-to-one account attributes: `user_id` PK/FK, unique `student_identifier`, `full_name`, optional unique `gniot_email` and `gniot_email_verified_at`, program/department/year as approved, optional contact fields, timestamps. Keep only fields needed by product policy. |
| `student_verifications` | Verification attempts/history: `id`, `user_id`, `status`, method, reviewer user ID, decision time, minimal non-sensitive review note. Do not store identity document images unless separately approved. |
| `gniot_email_verifications` | Short-lived email ownership challenges: `id`, `user_id`, GNIOT email, keyed OTP hash, expiry, attempt count, consumed time, timestamps. Never store OTP plaintext. |
| `gniot_email_verification_locks` | Per-GNIOT-email lock rows serialize concurrent OTP rate checks; rows contain only the email key. |
| `student_import_batches` (optional) | If bulk import is implemented: actor, start/finish time, status, accepted/rejected counts, and a sanitized result summary. Do not retain raw import files by default. |
| `roles` | Named role definitions including guest, student, event manager, attendance manager, certificate manager, support staff, admin, and super-admin. |
| `permissions` | Fine-grained capability keys, for example `event.publish` or `attendance.correct`. |
| `user_roles` | User-to-role assignments, grantor, grant time, optional expiry. |
| `role_permissions` | Role-to-permission relation. |
| `user_sessions` | Revocable sessions if opaque refresh/session tokens are selected: user, token hash, expiry, revoked time, limited device metadata. |

New registrations receive the Guest role. A GNIOT student email is accepted only when its domain is exactly `gniot.net.in`; an OTP delivered to that mailbox proves control and automatically grants Student. The GNIOT address is distinct from the login email and may be added later. Admins may promote Guests as a reviewed exception; record the actor and action.

Recommendation: use role/permission relations rather than hard-coding authorization in UI routes. Seed a minimal approved role set; keep high-privilege assignments auditable. OTPs should be short-lived, one-use, attempt-limited, and rate-limited; delivery credentials belong in environment/secret management.

### Events and registration

| Table | Purpose and important fields |
| --- | --- |
| `events` | `id`, unique slug, title, description, venue, `starts_at`, `ends_at`, IANA `timezone`, registration open/close times, nullable capacity (unlimited only if approved), visibility, status, approval/waitlist flags, creator/updater, timestamps. |
| `event_status_history` | Previous/new status, actor, reason, timestamp for publish/cancel/archive transitions. |
| `event_registrations` | One current row per event/student: event ID, user ID, status, registered/cancelled timestamps, waitlist position where applicable, decision actor/time, timestamps. |
| `registration_status_history` | Registration transition history, actor, reason, timestamp. |

Constraints and rules:

- Unique `events.slug`.
- Unique `(event_id, user_id)` in `event_registrations` to prevent duplicate active rows. Preserve cancelled state/history on that row instead of deleting it.
- Index event discovery by `(status, visibility, starts_at)` and registrations by `(event_id, status)` and `(user_id, status)`.
- Validate `starts_at < ends_at` and registration open/close ordering in application code and where practical through database constraints.
- Allocate capacity and waitlist position inside a transaction with appropriate locking; a check-then-insert outside a transaction can overbook under concurrent requests.
- If approval-pending registrations reserve seats, define timeout/promotion behavior before implementation.

### Attendance

| Table | Purpose and important fields |
| --- | --- |
| `attendance_sessions` | Event, opened/closed by, open/close times, status. |
| `attendance_qr_tokens` | Session, token hash, issue/expiry time, revocation/use policy. Never store the raw QR secret. |
| `attendance_records` | Registration ID, check-in time, method (`qr`/`manual`), marking actor, status. A unique registration reference prevents duplicate effective check-in. |
| `attendance_corrections` | Attendance record, actor, reason, before/after values, timestamp. Append corrections; do not erase original decisions. |

Use unique constraints and transaction logic to prevent duplicate check-in even when two scans arrive together. Decide whether QR tokens are one-time or short-lived rotating tokens before finalizing token storage.

### Certificates

| Table | Purpose and important fields |
| --- | --- |
| `certificate_templates` | Name, version, private file key, status, creator, timestamps. |
| `certificates` | Registration/event/user, template version, private PDF object key, unique opaque verification code, issue/revocation/reissue state and timestamps. |

Index certificate lookup by `(user_id, status)` and unique verification code. Public verification must use the opaque code and return minimal details, not expose internal user IDs or student identifiers. Keep historical/revoked issues traceable.

**Current implementation note:** the integrated application also has `event_certificate_settings` for per-event appearance/template/mail configuration and `certificate_mail_accounts` for encrypted SMTP credentials. The conceptual target does not yet settle the long-term schema, key management, or retention policy for these implementation-specific tables; review them before treating them as the final design.

### Photography and media

| Table | Purpose and important fields |
| --- | --- |
| `media_albums` | Optional event relation, title, visibility, status, ordering, creator, timestamps. |
| `media_assets` | Private object key, original safe display name, MIME type, byte size, checksum, uploader, moderation/visibility state, timestamps. |
| `media_album_items` | Album/asset relation, sort order, caption/alt text. |

Use a unique object key and indexes for event/album browsing. Validate file contents and size in the API; do not trust extensions or client MIME headers.

### Notifications

| Table | Purpose and important fields |
| --- | --- |
| `announcements` | Optional staff-authored announcement batch metadata from the earlier MVP design. The current manual notification composer does not create announcement records. |
| `notifications` | Per-user in-app message: recipient, optional future announcement relation, type, content, related record reference, action URL, and created/read times. Manual notifications are individual rows with no announcement relation; read state belongs to each recipient row. |
| `notification_deliveries` | Optional future per-channel delivery attempt/status, provider reference, attempt time, and sanitized error code. Do not store provider credentials. Not part of the in-app MVP. |

The manual notification demo resolves role audiences to active users with a current role assignment, or selects all active accounts, then stores one notification per recipient. Preview recipient counts before sending; sending is transactional and audited. If volume requires bulk fan-out, revisit the model after actual usage is understood. Avoid a raw polymorphic `related_id` unless the API validates the referenced resource and authorization.

### Suggestions and queries

| Table | Purpose and important fields |
| --- | --- |
| `support_requests` | Submitter, type (`suggestion`/`query`), subject, status, priority, assignee, created/updated/resolved times. |
| `support_request_messages` | Request, author, message body, visibility, timestamp. Keep student/staff correspondence private and auditable. |

Prefer authenticated submitters initially. If anonymous submissions are approved, specify abuse prevention, retention, and response behavior before adding nullable ownership.

### Audit and settings

| Table | Purpose and important fields |
| --- | --- |
| `audit_logs` | Actor, action key, target type/ID, timestamp, request/correlation ID, and carefully minimized before/after metadata. Do not capture passwords, tokens, or unnecessary personal data. |
| `system_settings` | Optional non-secret configuration only, with key, typed value, updater, and timestamp. Store secrets outside the database; the encrypted SMTP password fields described above are a feature-specific exception, with their key held outside MySQL. |

Audit logs should cover role/verification changes, event publish/cancel, registration decisions, attendance corrections, certificate issue/revoke, media moderation, exports, and security-sensitive settings.

## Relationship Overview

```mermaid
erDiagram
    USERS ||--o| STUDENT_PROFILES : has
    USERS ||--o{ STUDENT_VERIFICATIONS : requests
    USERS ||--o{ STUDENT_IMPORT_BATCHES : imports
    USERS ||--o{ USER_ROLES : receives
    ROLES ||--o{ USER_ROLES : assigned
    ROLES ||--o{ ROLE_PERMISSIONS : grants
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : included
    USERS ||--o{ EVENTS : creates
    EVENTS ||--o{ EVENT_REGISTRATIONS : accepts
    EVENTS ||--o{ EVENT_STATUS_HISTORY : records
    USERS ||--o{ EVENT_REGISTRATIONS : submits
    EVENT_REGISTRATIONS ||--o{ REGISTRATION_STATUS_HISTORY : changes
    EVENTS ||--o{ ATTENDANCE_SESSIONS : checks_in
    ATTENDANCE_SESSIONS ||--o{ ATTENDANCE_QR_TOKENS : issues
    EVENT_REGISTRATIONS ||--o| ATTENDANCE_RECORDS : records
    ATTENDANCE_RECORDS ||--o{ ATTENDANCE_CORRECTIONS : corrects
    EVENT_REGISTRATIONS ||--o{ CERTIFICATES : may_receive
    CERTIFICATE_TEMPLATES ||--o{ CERTIFICATES : renders
    EVENTS ||--o{ MEDIA_ALBUMS : groups
    MEDIA_ALBUMS ||--o{ MEDIA_ALBUM_ITEMS : contains
    MEDIA_ASSETS ||--o{ MEDIA_ALBUM_ITEMS : appears_in
    USERS ||--o{ NOTIFICATIONS : receives
    ANNOUNCEMENTS ||--o{ NOTIFICATIONS : generates
    NOTIFICATIONS ||--o{ NOTIFICATION_DELIVERIES : attempts
    USERS ||--o{ SUPPORT_REQUESTS : submits
    SUPPORT_REQUESTS ||--o{ SUPPORT_REQUEST_MESSAGES : contains
    USERS ||--o{ SUPPORT_REQUEST_MESSAGES : authors
    USERS ||--o{ AUDIT_LOGS : acts
```

## Docker and Operations

- Use the root Docker Compose MySQL 8 service for team development. It stores data in a Docker-managed named volume outside the repository.
- Keep SQLite to isolated tests; do not treat the tracked `backend/dev.db` or legacy media SQLite database as the team development database.
- Run MySQL as a separate service/container with a named persistent volume; never rely on the writable container layer for database persistence.
- Keep application and migration credentials least-privileged and separate from administrative credentials.
- Apply schema migrations as a controlled deployment step; do not have every API replica independently create or mutate schema at startup.
- Back up the database and separately back up file/object storage; test restore procedures.
- Keep database ports private in deployed environments. Local developer exposure is a separate configuration decision.
- Production topology, backup schedule, and file-storage provider are not yet established. The root development Compose service runs MySQL only; it does not containerize the API or frontend.

## Not Yet in the Initial Model

No payment/fee records, face templates, geolocation history, external SSO integration, or Redis/Celery task tables are proposed for the MVP schema. The conceptual model still needs a reviewed decision on the integrated certificate settings and encrypted SMTP sender-account tables; the current implementation is not by itself a final schema approval. Add other data structures only after product, security, and operational approval.

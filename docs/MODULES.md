# Module Responsibilities and Contracts

**Status:** Target functional boundaries. The status notes below distinguish current code from the proposed website behavior; mounted routes and screens do not by themselves mean a module is complete.

## Current Implementation Snapshot

| Area | Current repository state |
| --- | --- |
| Backend API | FastAPI mounts versioned routes for authentication, events, students, registrations, certificates, attendance, profiles, gallery, and notifications. SQLAlchemy models and Alembic migrations exist. Auth supports Guest registration, GNIOT mailbox OTP verification and Student promotion, and administrator Guest promotion. |
| Frontend | The Admin Students directory uses the API for accounts and roles, while its Requests tab is intentionally empty. Other shared event, registration, and profile screens still use seeded data and `localStorage`; notifications and certificate screens use the club API. |
| Certificates | Integrated root React student/admin screens and FastAPI routes use club registration and attendance data, with template submission/review and SMTP workflows. The former standalone data was not migrated. |
| Media | Legacy `/api/v1/media` routes use a separate SQLite database, with management access now derived from authenticated account roles; public gallery downloads require the gallery share token. `/api/v1/gallery` is a separate SQLAlchemy-backed route. |
| Database development | Docker Compose + MySQL 8 is the approved team standard, but the root Compose configuration is not present yet. |

## Shared Rules

- The backend is authoritative for state, validation, authorization, and ownership checks.
- Every protected operation identifies the actor from the authenticated session, not a client-supplied user ID.
- Use versioned API contracts and validated request/response schemas.
- Return stable, actionable errors for invalid input, unauthorized access, conflicts, and missing records.
- Multi-step changes use a database transaction and preserve an audit trail where listed below.
- Do not return password/session secrets, private media keys, unnecessary student identifiers, or another user's private records.

## Authentication, Verification, and Roles

**Owns:** account registration, sign-in/out, session revocation, student verification, role assignment, and permission checks.

**Behavior:** public registration creates an active Guest account. A GNIOT student email ending in `@gniot.net.in` is verified by a short-lived, one-use OTP sent to that mailbox; successful verification grants Student automatically. Guests may add and verify the GNIOT email later. Admins may promote Guests as a reviewed exception. Public registration cannot self-assign privileged roles. Role and permission changes are authorized and audited. Deactivated/suspended accounts cannot use protected student or staff operations.

**Depends on:** student profile, notification (verification/update messages), audit.

**Key constraints:** normalized login identity is unique; verification decisions record status, reviewer, and timestamps; session secrets are never stored in plaintext.

### Student Administration

Authorized staff can search/filter accounts by role, view permitted profile fields, and promote Guests to Student as a reviewed exception. The directory is ordered by account ID. The Requests tab is currently a placeholder for a future user-facing application-to-join feature and must remain empty until that flow is implemented. Import, profile edits, and suspension/deactivation remain future work.

## Student Dashboard and Profile

**Owns:** personal overview and permitted student profile changes.

**Behavior:** aggregates upcoming registrations, relevant notifications, participation, and issued certificates from their source modules. Students may only retrieve or update permitted fields for their own account. Do not maintain a second mutable copy of event or certificate state in dashboard data.

**Depends on:** identity, events/registrations, attendance, certificates, notifications.

## Event Management

**Owns:** event draft, publishing, event details, schedule, venue, audience/eligibility, registration window, capacity, and lifecycle.

**Behavior:** authorized staff create/update drafts; publish only valid events; prevent invalid date sequences; preserve cancellation/archive state and history. Public discovery returns only published events in the permitted visibility range.

**Depends on:** identity/permissions, registration, notification, media.

## Registration Management

**Owns:** student registration requests, approval, capacity allocation, waitlisting, cancellation, and participant lists.

**Behavior:** enforce one current registration per event/student, event window and eligibility, capacity, approval and waitlist policy. Allocate seats transactionally; update history on each meaningful state change. Staff exports are permission-checked and limited to necessary fields.

**Depends on:** identity, event, notification, audit.

## Attendance

**Owns:** check-in sessions, QR tokens, attendance records, duplicate prevention, exceptions, and corrections.

**Behavior:** only authorized staff open/close sessions; QR tokens expire and are validated server-side; only eligible registered students check in; one effective check-in per registration. Manual corrections require permission and a reason and preserve before/after history.

**Depends on:** identity, events, registrations, notification, audit.

**Deferred options:** geolocation and face verification are not enabled by this proposal.

## Certificates

**Owns:** template versioning, eligibility selection, PDF generation, issuance, download authorization, public verification, reissue, and revocation.

**Approved integration direction:** use club events, registrations, attendance, and shared authentication; retain template submissions/reviews and SMTP delivery. Admin 2 is intended to be a centrally managed template-only permission. Start with fresh integrated data; do not migrate standalone records, templates, uploaded designs, or sender accounts.

**Current state:** the API and portal workflows are integrated. Certificate management endpoints currently require the root `super_admin` role, including template submission and review; the approved, narrower template-only permission is not implemented yet. Student certificate listing/download is scoped to the signed-in user, and public verification uses an opaque code. Certificate files are stored outside MySQL.

**Target behavior:** one active certificate per eligible event registration unless an authorized reissue supersedes it; each public verification code is unpredictable and opaque. Public verification discloses only minimum validity information. Generated file bytes are stored outside MySQL.

**Depends on:** identity, events, registrations, attendance, media/file storage, audit, optional notification.

**Recommendation:** use approved templates and record the template version used for each issue.

## Photography and Media Gallery

**Owns:** albums, uploaded media metadata, event associations, visibility, ordering, and moderation/removal.

**Behavior:** authorized upload only; validate type and size; store file bytes outside MySQL; apply access policy before returning media URLs. Define consent, moderation, retention, and deletion rules before public launch.

**Depends on:** identity, events, file storage, audit.

## Notification Center

**Owns:** in-app notifications, recipients, read state, and delivery status.

**Behavior:** provide a shared backend service for other modules to create per-user in-app notifications. The demo admin composer manually sends a notification to a previewed role, the super-admin account, or all active accounts; fan-out is transactional and audited, and each user owns their notification read state. Announcement publishing and event-triggered sends are separate integrations. Email, push, scheduled delivery, and background processing are not included in the MVP.

**Depends on:** identity and event/registration/attendance/certificate/support events.

## Suggestions and Query Management

**Owns:** student-submitted suggestions/questions, triage, assignment, staff responses, and resolution.

**Behavior:** keep requests private to the submitter and authorized support roles; record status and response history; avoid exposing records through public event APIs.

**Depends on:** identity, notification, audit.

**Recommendation:** begin with signed-in student submissions. Anonymous reporting needs separate abuse/privacy rules.

## Reporting and Administration

**Owns:** authorized operational summaries, exports, and non-secret settings.

**Behavior:** reports derive from source records and publish their definitions (for example, registered vs. attended). Exports must be scoped and audited. Secrets and credentials are configured outside the application database; do not place secrets in settings rows.

**Depends on:** scoped access to the modules being reported.

## Cross-Module State Ownership

| Fact | Owning module/source |
| --- | --- |
| Who the user is and whether their account is active | Identity |
| Student verification status and student profile | Identity/student profile |
| Event visibility, dates, and lifecycle | Event |
| Whether a student has a place or waitlist position | Registration |
| Whether a student checked in | Attendance |
| Whether a certificate is valid | Certificates |
| File metadata and media visibility | Media/file storage |
| Whether a user's notification is read | Notification |
| Support request status and correspondence | Suggestions/queries |

## Proposed State Lifecycles

These are recommended initial state names and transitions, not finalized API constants. Reject invalid transitions in the backend and record actor/reason where appropriate.

| Entity | Proposed states and typical transitions |
| --- | --- |
| Account | New accounts are `active` with Guest role. Guest → Student occurs after GNIOT email OTP verification or audited admin promotion. Active accounts may be `suspended` or `deactivated`; reactivation requires an authorized action. |
| Event | `draft` → `published` → `cancelled` or `archived`; a draft may be archived. Publishing requires valid schedule and registration settings. Reopening cancelled events needs an explicit policy. |
| Registration | `pending_approval` → `confirmed` or `rejected`; `confirmed` → `cancelled`; when enabled, `waitlisted` → `confirmed` after promotion or `cancelled`. Registration retries must respect the unique event/student record and retain history. |
| Attendance session | `open` → `closed`; closed sessions reject new QR check-ins. Reopening requires an authorized, audited action if permitted. |
| Attendance record | `present` may be corrected or voided only through an authorized reasoned correction; retain the effective state and correction history. |
| Certificate | `issued` → `revoked` or `superseded`; a reissue creates a traceable replacement and invalidates the old verification code. |
| Support request | `open` → `triaged` → `in_progress` or `waiting_on_student` → `resolved` → `closed`; reopening policy is configurable and must be approved. |
| Notification | Unread until the recipient marks it read. Read state belongs to the individual recipient. |


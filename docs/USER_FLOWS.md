# User Flows

**Status:** Mostly proposed target behavior. Notifications and certificate flows have API-backed implementations; most other flows are not fully connected end-to-end. Decisions identified as open must be approved before they become API or UI requirements.

## Access Classes

- **Public visitor:** Reads approved public club and event content.
- **Guest:** A registered account that can sign in and use guest-allowed portal features. Student-only actions remain locked until a GNIOT student email is verified or an administrator promotes the account.
- **Student:** Uses a verified GNIOT email account to manage personal registrations, attendance, certificates, notifications, and profile.
- **Staff/admin:** Performs only the management tasks authorized by assigned roles and permissions.

## Registration and Sign-In

1. Visitor registers with a login email, password, and required profile details, and answers whether they have a GNIOT student email.
2. The system creates an active account with the Guest role. The login email can be any valid email and is separate from the GNIOT student email.
3. If supplied, the GNIOT address must end exactly in `@gniot.net.in`. The system sends a one-time code to that address; it does not infer a person's identity from the address format or contact GNIOT to validate the account.
4. The user submits the code. A successful, unexpired verification proves mailbox access and automatically changes Guest to Student. A Guest can also add and verify the address later in Profile settings.
5. An authorized admin may promote a Guest as a reviewed exception; this action is recorded in the audit log.
6. A Guest may sign in and use Guest-allowed features, but student-only actions remain unavailable. A verified Student can use the Student portal.
7. Staff accounts and elevated permissions are provisioned by an authorized administrator; public registration cannot assign privileged roles.

The GNIOT mailbox is managed by GNIOT, not by this site. Domain validation is only a format gate; OTP verification establishes control of the supplied address. Codes are stored as keyed hashes, expire after 10 minutes, allow at most five attempts, and are rate-limited for resend. SMTP delivery must be configured by the operator.

The **Admin Console → Students → Requests** tab is intentionally empty until a user-facing application-to-join flow is approved and implemented. Account rows come from the API, display assigned roles, and are ordered by unique account ID.

## Student Event Registration

```mermaid
flowchart TD
    A[Browse published events] --> B[Open event details]
    B --> C{Signed in and verified?}
    C -- No --> D[Sign in or complete verification]
    D --> B
    C -- Yes --> E{Registration open and eligible?}
    E -- No --> F[Show reason and next action]
    E -- Yes --> G{Already registered?}
    G -- Yes --> H[Show current registration and allow permitted cancellation]
    G -- No --> I[Submit registration]
    I --> J{Capacity available?}
    J -- Yes --> K{Approval required?}
    K -- Yes --> L[Pending approval and reserve seat]
    K -- No --> M[Confirm registration]
    J -- No --> N{Waitlist enabled?}
    N -- Yes --> O[Add to waitlist]
    N -- No --> P[Show event full]
```

**Recommended default:** one current registration per student/event; no manual approval unless enabled for that event; waitlisting is configurable and initially off. Capacity allocation must be atomic so concurrent requests cannot overbook an event. If an approval-required seat is reserved while pending, the reservation policy and expiry must be explicit.

## Attendance Check-In

1. An authorized staff member opens a check-in session for an event.
2. The student signs in and presents the event QR scanner.
3. The app scans a short-lived session QR; the backend validates the session, token, event timing, student identity, and confirmed registration.
4. The backend creates at most one valid attendance record for that registration and returns confirmation.
5. Invalid, expired, closed, or duplicate scans return a clear outcome without disclosing another student's information.
6. Authorized staff can correct attendance only with a reason; the original and corrected values remain auditable.

**Recommended default:** use a rotating, short-lived QR token and require a verified account with a confirmed registration. Geolocation and face verification are not part of the initial flow; geolocation requires a separate privacy/product decision, and face verification is deferred unless explicitly approved.

## Certificate

Certificate management is integrated into the root React/FastAPI application and uses the club's registration and attendance records. The former standalone certificate data, templates, uploaded designs, and sender accounts were not migrated.

1. A staff member selects the event and eligible participants after attendance/eligibility review.
2. The backend generates an individual PDF using the event's certificate settings and stores the file outside MySQL.
3. The database records the recipient, event, template version, file key, issue time, and opaque verification code.
4. The student sees the issued certificate in their portal and can download it.
5. A verifier scans the certificate QR or enters its code; a public verification page returns only the minimum certificate validity details.
6. Authorized staff may revoke or reissue a certificate; the action is recorded and the old code no longer validates as active.

The API currently derives eligibility from club registration and attendance data. When an event has a configured mail account, issuance queues delivery through FastAPI background tasks; staff can verify/test SMTP accounts and retry failed messages. Certificate access does not depend on email delivery succeeding. Certificate admin routes currently require `super_admin`; the approved template-only permission is not implemented.

## Notifications

- The notification center stores recipient-specific in-app notifications; other modules can create them through the shared backend service.
- Students can list and mark their own notifications as read.
- Administrators can manually compose a notification and preview delivery to one role, the super-admin account, or all active accounts. Event managers do not receive send privileges by default.
- The backend resolves only active users and records the audience and recipient count in an audit entry. The send and per-recipient notification rows are committed together.
- The composer does not create announcements or support event-registration targeting; those are separate future integrations. Arbitrary user-ID lists are not accepted.
- Signed-in users see their inbox in the header notification button. It refreshes when opened, after a notification is sent in the same session, and periodically while signed in.

**MVP boundary:** in-app delivery only. Email, push, scheduled reminders, and background jobs require separate channel and operational approval.

The HTTP contract is under `/api/v1/notifications`: authenticated users list/get their own messages and mark one or all as read; staff use `GET /admin/audience-options`, `POST /admin/audience-preview`, and `POST /admin/send`.

To try the staff composer locally, configure the backend database and `SECRET_KEY`, run `alembic upgrade head` from `backend/`, then run `python -m app.bootstrap_super_admin` to create the first staff account. Start the API with `python -m uvicorn app.main:app --reload` from `backend/`. In a separate terminal, run `npm run dev` from `frontend/` (the default API URL is `http://127.0.0.1:8000/api/v1`; set `VITE_API_BASE_URL` if needed). Sign in through the public page and open **Admin Console → Notifications**. Delivery requires active accounts with the selected role; the guest preview uses local mock data.

## Media Gallery

1. Authorized staff creates or selects an event gallery.
2. Staff uploads media; the API validates file constraints and writes bytes to configured file storage.
3. MySQL stores metadata and links the asset to an event/gallery.
4. Public or student visibility follows the gallery's approved visibility setting.
5. Authorized staff can hide or remove media; deletion/retention behavior must account for references and backups.

Consent, public visibility, retention, and permitted file formats require an approved policy before public media upload is enabled.

## Suggestions and Queries

1. A signed-in student submits a suggestion or query.
2. The system creates a private support record with status `open` and acknowledges receipt.
3. Authorized support staff triages, assigns, responds, and changes status.
4. The student sees updates only for their own request; staff actions are auditable.
5. Resolved requests can be reopened according to a team-approved policy.

**Recommended default:** require sign-in so staff can respond and prevent anonymous personal-data collection. Anonymous submissions are an open product decision.

## Administrator Workflows

- **Dashboard:** show authorized operational summaries and recent activity; counts must use consistent definitions.
- **Students:** search/filter and view only necessary profile fields; changes to verification or account status require permissions and audit history.
- **Events:** create drafts, validate date/window/capacity data, publish, cancel, or archive. Cancellation communicates status to registrants.
- **Registrations:** inspect event participants, manage approvals/waitlists, and export only authorized fields.
- **Attendance:** open/close sessions, monitor check-ins, review exceptions, and make reasoned corrections.
- **Certificates:** manage approved templates, issue/revoke, and review verification status.
- **Media:** manage event galleries and visibility.
- **Notifications and support:** publish approved announcements and process assigned requests.
- **Reports/settings:** export scoped reports; sensitive settings changes require elevated authorization and audit.

The exact admin portal layout and role permissions are not finalized. See [Module behavior](./MODULES.md) and [Open decisions](./DECISIONS.md).

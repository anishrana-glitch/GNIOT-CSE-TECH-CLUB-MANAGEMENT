# User Flows

**Status:** Mostly proposed target behavior. The notifications flow has a working API-backed implementation; most other flows are not fully connected end-to-end. The root certificate API is partial, and the standalone certificate application remains separate from the club website. Decisions identified as open must be approved before they become API or UI requirements.

## Access Classes

- **Public visitor:** Reads approved public club and event content.
- **Student:** Uses a verified student account to manage personal registrations, attendance, certificates, notifications, and profile.
- **Staff/admin:** Performs only the management tasks authorized by assigned roles and permissions.

## Registration and Sign-In

1. Visitor opens registration and submits the approved identity fields.
2. The system creates an account in `pending_verification`; protected student features remain unavailable.
3. The student completes the approved college verification process.
4. On successful verification, the account becomes active with the student role.
5. The student signs in, opens the student dashboard, and can manage their own data.
6. Staff accounts and elevated permissions are provisioned by an authorized administrator; public self-registration must not grant staff roles.

**Recommended default:** verification by an official college email challenge, with a manual admin review fallback. Do not assume a college email domain or integration until confirmed. See [Open decisions](./DECISIONS.md).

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

The flow below is the approved integration target, not the current website behavior. The legacy Campus Certificate Desk has its own event/attendee database and separate admin credentials; it has not been integrated into the root frontend or shared authentication. Existing standalone data, templates, uploaded designs, and sender accounts will not be migrated.

1. A staff member selects the event and eligible participants after attendance/eligibility review.
2. The backend generates an individual PDF from an approved template and stores the file outside MySQL.
3. The database records the recipient, event, template version, file key, issue time, and opaque verification code.
4. The student sees the issued certificate in their portal and can download it.
5. A verifier scans the certificate QR or enters its code; a public verification page returns only the minimum certificate validity details.
6. Authorized staff may revoke or reissue a certificate; the action is recorded and the old code no longer validates as active.

**Recommended default:** attendance-confirmed participation is the eligibility baseline, configurable per event if needed. SMTP delivery is a retained certificate workflow and remains separate from issuance; certificate availability should not depend on email delivery succeeding.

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

# Architecture Decisions and Open Questions

**Status:** Recommendations below are proposals, not approved implementation requirements. The project lead and relevant owners should record approval or replace each recommendation before dependent implementation begins.

| ID | Topic | Recommended default for discussion | Status / approval needed |
| --- | --- | --- | --- |
| DEC-001 | Student verification | Verify through an official college email challenge, with an authorized manual-review fallback. Confirm the email domain and proof requirements; store verification outcome and reviewer, not unnecessary identity documents. | Open; Project Lead and authentication owner approve the actual method. |
| DEC-002 | Roles | Use database-backed roles and permissions. Every student has the student role; staff receive only explicitly granted module permissions. No self-service privileged roles. | Open; Project Lead approves role names, assignment authority, and permission matrix. |
| DEC-003 | Authentication/session | Use a maintained password-hashing library and revocable sessions. Prefer secure HTTP-only cookies for browser sessions if deployment/API constraints permit; never store raw tokens or passwords. | Open; authentication owner and Project Lead approve session transport, expiry, recovery, and MFA policy. |
| DEC-004 | Event registration | Enforce one current registration per student/event. Approval is off by default and configurable per event. Capacity is enforced transactionally. | Open; event owner and Project Lead approve registration eligibility, approval and capacity rules. |
| DEC-005 | Waitlists | Waitlists are off by default, configurable per event, FIFO, and promoted transactionally after a seat is released. | Open; event owner approves promotion, expiry, and notification behavior. |
| DEC-006 | Pending approvals | If approval is enabled, reserve a seat while a request is pending, then release it on rejection/expiry. | Open; event owner approves reservation duration and expiration behavior. |
| DEC-007 | Attendance QR | Require a signed-in verified student with a valid registration; use short-lived rotating QR tokens and enforce one effective check-in per registration. | Open; attendance owner and Project Lead approve token lifetime, session schedule, and offline behavior. |
| DEC-008 | Geolocation / face verification | Exclude both from initial attendance. Consider geolocation only after privacy/accuracy review; defer face verification unless a separate explicit necessity, consent, and legal/security review supports it. | Open; any later use requires Project Lead and privacy/security approval. |
| DEC-009 | Certificate eligibility | Default to attendance-confirmed participants; allow an event-specific eligibility rule if approved. Generate an individual PDF and a QR code with an opaque verification code. | Open; certificate owner and event owner approve exceptions, reissue, and revocation policy. |
| DEC-010 | Certificate email | Make email delivery optional and independent of certificate generation; student portal remains the canonical download location. | Open; Project Lead approves provider, consent, and retry/retention policy before delivery is implemented. |
| DEC-011 | Media storage and privacy | Store binaries in private object/file storage and metadata in MySQL. Require moderator-controlled visibility and a consent/retention policy before public galleries. | Open; media owner and Project Lead approve provider, upload limits, consent, and deletion policy. |
| DEC-012 | Notifications | T-046 demo: manually composed in-app notifications targeted to one role, the super-admin account, or all active accounts. Announcement publishing, event-triggered sends, email, push, scheduling, Redis/Celery, and other background processing remain separate later integrations. | In-app MVP approved by implementation request; external channels and delivery guarantees remain open. |
| DEC-013 | Suggestions and queries | Require a signed-in student initially; keep submissions private and provide staff responses through a request thread. | Open; support owner and Project Lead decide whether anonymous submissions are allowed. |
| DEC-014 | PWA | Build responsive web flows first; treat installability/offline behavior as optional P1 until the team approves a concrete offline requirement. | Open; Project Lead confirms release priority and offline scope. |
| DEC-015 | Admin portal | Use permission-gated modules rather than assuming every staff account is a full administrator. Exact dashboard widgets, editable settings, and export permissions require a role matrix. | Open; Project Lead and module owners approve admin personas and capability matrix. |
| DEC-016 | Docker and deployment | Target separate frontend, FastAPI, and MySQL services; persist database and media independently; do not expose production MySQL publicly. | Open; Project Lead approves deployment target, Compose/dev setup, backups, and storage. |
| DEC-017 | Data retention | Keep registration and attendance audit history; define retention periods for student data, support messages, logs, and deleted media before production. | Open; Project Lead and relevant data owners approve retention and deletion procedures. |

## Approval Process

1. The relevant module owner reviews the recommendation and its implementation impact.
2. The Project Lead approves project-wide behavior, access policy, P0 scope, and integration-impacting decisions.
3. Authentication, student privacy, geolocation/biometrics, and deployment/security decisions also require security/privacy review.
4. Record the decision, approver, date, and consequences in this file before treating it as final.
5. Update [Architecture](./ARCHITECTURE.md), [User flows](./USER_FLOWS.md), [Module behavior](./MODULES.md), and [Database model](./DATABASE.md) when approval changes their assumptions.

Do not implement a recommendation solely because it appears in this document; its status remains open until approved.

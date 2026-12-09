# Application Architecture

**Status:** Proposed target architecture for review. The current backend is a FastAPI health-check scaffold; it does not yet include authentication, persistence, feature APIs, or database models. The frontend has React routes and portal UI, but those routes do not by themselves establish backend behavior or authorization.

## Goals

- Define common boundaries so frontend and backend work against the same behavior and data contracts.
- Keep identity, authorization, event, registration, attendance, certificate, media, notification, and support responsibilities explicit.
- Use MySQL 8 as the authoritative relational store for application records.
- Keep sensitive operations enforceable in the backend; the frontend is never an authorization boundary.
- Make the initial architecture small enough for the MVP and extensible without implementing unapproved Phase 2 services.

## System Context

```mermaid
flowchart LR
    Visitor[Public visitor]
    Student[Verified student]
    Staff[Club administrator or staff]
    Web[React web application]
    API[FastAPI application]
    DB[(MySQL 8)]
    Files[Private media and certificate storage]
    Mail[Optional email provider]

    Visitor --> Web
    Student --> Web
    Staff --> Web
    Web -->|HTTPS API requests| API
    API --> DB
    API -->|Upload/download metadata and objects| Files
    API -.->|Optional delivery integration| Mail
```

The diagram is a target design, not a deployment that exists today. Redis and Celery are Phase 2 proposals, not MVP prerequisites. Email delivery and the concrete file-storage provider remain decisions.

## Application Boundaries

### Frontend

The React application presents public pages, the student portal, and staff/admin screens. It collects input, displays server state, and provides navigation. It may hide unavailable actions for usability, but the backend must independently authenticate and authorize every protected operation.

Current code includes public, student, and admin route groups in `frontend/src/routes/AppRouter.jsx`, plus shared theme, toast, and club-data contexts. Treat these as UI scaffolding until each screen is connected to an agreed API and verified access policy.

### Backend API

FastAPI is the application and policy boundary. Organize versioned HTTP endpoints under `/api/v1`; group routes around the modules in [Module behavior](./MODULES.md). Keep request/response validation in Pydantic schemas and persistence in SQLAlchemy models/repositories. Use service-level transactions for multi-record operations such as capacity allocation, QR check-in, certificate issuance, and audited corrections.

The API owns:

- Authentication, session lifecycle, and role/permission checks.
- Validation of event, registration, attendance, and media state transitions.
- Enforcement of uniqueness, ownership, visibility, and capacity rules.
- Auditable administrative actions and student-data access controls.
- Stable API responses that do not expose internal database fields or secrets.

These are architectural recommendations. The repository contains partially implemented versioned API routes and database migrations; treat each module as incomplete until its contracts, authorization, and tests are verified.

### MySQL

MySQL 8 is the proposed system of record for users, permissions, event operations, attendance, certificates, media metadata, notifications, support requests, and audit history. SQLAlchemy models and Alembic migrations are partially implemented; compare the deployed model with the conceptual entities in [Conceptual MySQL model](./DATABASE.md) and [database prototype](./DB_PROTOTYPE.md) before treating the conceptual schema as authoritative.

### File storage

Store references, ownership, MIME type, size, checksums, and lifecycle state in MySQL. Keep uploaded image bytes and generated PDF bytes in a private file/object store, not in relational rows. The storage provider, public-image delivery, retention, and backup policy require approval.

### Deployment boundary

The intended containerized shape is a frontend web container, FastAPI container, and MySQL 8 container with persistent database storage. Local development may use Docker Compose once the team defines it. No Docker deployment or Compose configuration is currently established. Secrets belong in deployment environment/secret management, never in images or committed files. Redis/Celery may be evaluated for Phase 2.

## Main Request Flow

```mermaid
sequenceDiagram
    actor User
    participant UI as React UI
    participant API as FastAPI
    participant DB as MySQL
    User->>UI: Submit action
    UI->>API: HTTPS request + authenticated session (if required)
    API->>API: Authenticate, authorize, validate
    API->>DB: Execute transaction and enforce constraints
    DB-->>API: Result
    API-->>UI: Validated response
    UI-->>User: Confirmation or actionable error
```

For externally visible side effects (email, file generation, or delivery), persist the application state first and represent the side effect's status explicitly. Do not report a side effect as successful until its result is known. A transactional outbox is a future option if asynchronous delivery is approved; it is not required by the present scaffold.

## Security and Reliability Principles

- Use TLS in deployed environments and secure, HTTP-only session cookies if cookie-based sessions are selected. Final session transport remains an approval decision.
- Store password hashes, never plaintext passwords. Use a maintained password-hashing algorithm and library; do not design one.
- Store only hashes of refresh/session secrets when using opaque tokens. Never log credentials, QR secrets, tokens, or unnecessary student personal data.
- Enforce least privilege and deny protected actions by default. UI route guards are supplemental only.
- Validate file size, content type, and content; use generated object keys and private storage defaults.
- Use foreign keys, unique constraints, transactions, and indexes for correctness under concurrent requests.
- Use UTC for stored instants and retain the IANA timezone used to present event schedules.
- Keep administrative changes and attendance corrections attributable and auditable.
- Provide clear errors for expired registration windows, full events, duplicate registration, invalid QR scans, and unavailable certificates.

## Implementation Sequence

1. Approve core policy decisions in [Open decisions](./DECISIONS.md).
2. Define authentication/session, role, and student verification contracts.
3. Create migrations and database constraints for identity, events, and registrations.
4. Connect existing frontend screens to versioned API contracts and protect access server-side.
5. Add attendance, certificates, media, notifications, and support as cohesive modules.
6. Define Docker development and deployment configuration, backups, and operational checks before deployment.

Do not treat this sequence as a release commitment; prioritize against the approved MVP and team capacity.

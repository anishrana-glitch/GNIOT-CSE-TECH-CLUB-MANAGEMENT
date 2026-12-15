# Database Prototype: ER Diagrams and Comparison

This document compares the database represented by the club backend's SQLAlchemy models with the requirements-based conceptual model in [DATABASE.md](./DATABASE.md). The first diagram reflects the model registry in this checkout; the second reflects the proposed entities and relationships in `DATABASE.md`.

These are model-level diagrams, not a live inspection of a deployed database. They do not prove which migrations have been applied or what data exists. The conceptual diagram is a proposal, not an approved migration target.

The former standalone certificate application is no longer part of the repository. Its records, templates, uploaded designs, and sender accounts were not migrated. The current diagram includes the integrated certificate tables from the club model registry.

## Current backend model

```mermaid
erDiagram
    USERS {
        int id PK
        string email
        string password_hash
        string account_status
    }
    STUDENT_PROFILES {
        int user_id PK, FK
        string student_identifier
        string college_id
        string gniot_email UK
        datetime gniot_email_verified_at
        string full_name
    }
    GNIOT_EMAIL_VERIFICATIONS {
        string id PK
        int user_id FK
        string email
        string code_hash
        datetime expires_at
        int attempt_count
        datetime consumed_at
    }
    STUDENT_VERIFICATIONS {
        int id PK
        int student_user_id FK
        int reviewer_user_id FK
        string status
    }
    ROLES {
        int id PK
        string name
    }
    PERMISSIONS {
        int id PK
        string key
    }
    USER_ROLES {
        int id PK
        int user_id FK
        int role_id FK
        int grantor_user_id FK
    }
    ROLE_PERMISSIONS {
        int id PK
        int role_id FK
        int permission_id FK
    }
    USER_SESSIONS {
        int id PK
        int user_id FK
        string session_token_hash
    }
    EVENTS {
        int id PK
        string slug
        int created_by FK
        int updated_by FK
    }
    EVENT_STATUS_HISTORY {
        int id PK
        int event_id FK
        int actor_user_id FK
    }
    EVENT_REGISTRATIONS {
        int id PK
        int event_id FK
        int student_user_id FK
        int decision_actor_user_id FK
    }
    REGISTRATION_STATUS_HISTORY {
        int id PK
        int registration_id FK
        int actor_user_id FK
    }
    REGISTRATIONS {
        int id PK
        int event_id FK
        int student_id FK
    }
    ATTENDANCE_SESSIONS {
        int id PK
        int event_id FK
        string qr_code_data
    }
    ATTENDANCE_RECORDS {
        int id PK
        int session_id FK
        int registration_id FK
        int student_user_id FK
        int marking_actor_user_id FK
    }
    CERTIFICATE_TEMPLATES {
        int id PK
        int creator_user_id FK
        int reviewed_by_user_id FK
        string version
        string status
    }
    CERTIFICATES {
        int id PK
        int registration_id FK
        int event_id FK
        int user_id FK
        string template_version
        string private_pdf_object_key
        string verification_code
        string issue_state
        string email_status
        int reissued_from FK
    }
    CERTIFICATE_MAIL_ACCOUNTS {
        int id PK
        string host
        string username
        string encrypted_password
        string password_iv
        string password_auth_tag
    }
    EVENT_CERTIFICATE_SETTINGS {
        int id PK
        int event_id FK
        int certificate_template_id FK
        int mail_account_id FK
        string background_key
    }
    MEDIA_ALBUMS {
        int id PK
        int event_id FK
        string code
    }
    MEDIA_FRAMES {
        int id PK
        int album_id FK
        string image_key
    }
    NOTIFICATIONS {
        int id PK
        int recipient_user_id FK
        string related_entity_type
        int related_entity_id
    }
    SUPPORT_REQUESTS {
        int id PK
        int submitter_user_id FK
        int assignee_user_id FK
    }
    SUPPORT_REQUEST_MESSAGES {
        int id PK
        int request_id FK
        int author_user_id FK
    }
    AUDIT_LOGS {
        int id PK
        int actor_user_id FK
        string entity_type
        int entity_id
    }

    USERS ||--o| STUDENT_PROFILES : has
    USERS ||--o{ GNIOT_EMAIL_VERIFICATIONS : verifies
    USERS ||--o{ STUDENT_VERIFICATIONS : student
    USERS o|--o{ STUDENT_VERIFICATIONS : reviewer
    USERS ||--o{ USER_ROLES : receives
    USERS o|--o{ USER_ROLES : grants
    ROLES ||--o{ USER_ROLES : assigned
    ROLES ||--o{ ROLE_PERMISSIONS : has
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : granted
    USERS ||--o{ USER_SESSIONS : owns
    USERS o|--o{ EVENTS : creates
    USERS o|--o{ EVENTS : updates
    EVENTS ||--o{ EVENT_STATUS_HISTORY : records
    USERS o|--o{ EVENT_STATUS_HISTORY : acts
    EVENTS ||--o{ EVENT_REGISTRATIONS : accepts
    USERS ||--o{ EVENT_REGISTRATIONS : registers
    USERS o|--o{ EVENT_REGISTRATIONS : decides
    EVENT_REGISTRATIONS ||--o{ REGISTRATION_STATUS_HISTORY : records
    USERS o|--o{ REGISTRATION_STATUS_HISTORY : acts
    EVENTS ||--o{ REGISTRATIONS : has_legacy
    STUDENT_PROFILES ||--o{ REGISTRATIONS : has_legacy
    EVENTS ||--o{ ATTENDANCE_SESSIONS : schedules
    ATTENDANCE_SESSIONS ||--o{ ATTENDANCE_RECORDS : records
    EVENT_REGISTRATIONS ||--o{ ATTENDANCE_RECORDS : attends
    USERS ||--o{ ATTENDANCE_RECORDS : attends
    USERS ||--o{ ATTENDANCE_RECORDS : marks
    EVENT_REGISTRATIONS ||--o{ CERTIFICATES : earns
    EVENTS ||--o{ CERTIFICATES : awards
    USERS ||--o{ CERTIFICATES : receives
    CERTIFICATES o|--o{ CERTIFICATES : reissues
    USERS o|--o{ CERTIFICATE_TEMPLATES : creates
    USERS o|--o{ CERTIFICATE_TEMPLATES : reviews
    EVENTS ||--o| EVENT_CERTIFICATE_SETTINGS : configures
    CERTIFICATE_TEMPLATES o|--o{ EVENT_CERTIFICATE_SETTINGS : selected_by
    CERTIFICATE_MAIL_ACCOUNTS o|--o{ EVENT_CERTIFICATE_SETTINGS : selected_by
    EVENTS o|--o{ MEDIA_ALBUMS : groups
    MEDIA_ALBUMS ||--o{ MEDIA_FRAMES : contains
    USERS ||--o{ NOTIFICATIONS : receives
    USERS ||--o{ SUPPORT_REQUESTS : submits
    USERS o|--o{ SUPPORT_REQUESTS : assigned
    SUPPORT_REQUESTS ||--o{ SUPPORT_REQUEST_MESSAGES : contains
    USERS ||--o{ SUPPORT_REQUEST_MESSAGES : authors
    USERS o|--o{ AUDIT_LOGS : acts
```

`REGISTRATIONS` is a separate, older event-registration model: it points to `STUDENT_PROFILES`, while `EVENT_REGISTRATIONS` points directly to `USERS` and carries status and decision history. Both are currently present in the model registry.

## Planned conceptual model

```mermaid
erDiagram
    USERS {
        bigint id PK
        string email
        string password_hash
        string account_status
    }
    STUDENT_PROFILES {
        bigint user_id PK, FK
        string student_identifier
        string full_name
    }
    STUDENT_VERIFICATIONS {
        bigint id PK
        bigint user_id FK
        bigint reviewer_user_id FK
        string status
    }
    STUDENT_IMPORT_BATCHES {
        bigint id PK
        bigint actor_user_id FK
        string status
    }
    ROLES {
        bigint id PK
        string name
    }
    PERMISSIONS {
        bigint id PK
        string key
    }
    USER_ROLES {
        bigint id PK
        bigint user_id FK
        bigint role_id FK
    }
    ROLE_PERMISSIONS {
        bigint id PK
        bigint role_id FK
        bigint permission_id FK
    }
    USER_SESSIONS {
        bigint id PK
        bigint user_id FK
        string token_hash
    }
    EVENTS {
        bigint id PK
        string slug
        bigint creator_user_id FK
    }
    EVENT_STATUS_HISTORY {
        bigint id PK
        bigint event_id FK
        bigint actor_user_id FK
    }
    EVENT_REGISTRATIONS {
        bigint id PK
        bigint event_id FK
        bigint user_id FK
    }
    REGISTRATION_STATUS_HISTORY {
        bigint id PK
        bigint registration_id FK
        bigint actor_user_id FK
    }
    ATTENDANCE_SESSIONS {
        bigint id PK
        bigint event_id FK
    }
    ATTENDANCE_QR_TOKENS {
        bigint id PK
        bigint session_id FK
        string token_hash
    }
    ATTENDANCE_RECORDS {
        bigint id PK
        bigint registration_id FK
        bigint marking_actor_user_id FK
    }
    ATTENDANCE_CORRECTIONS {
        bigint id PK
        bigint attendance_record_id FK
        bigint actor_user_id FK
    }
    CERTIFICATE_TEMPLATES {
        bigint id PK
        bigint creator_user_id FK
        string version
    }
    CERTIFICATES {
        bigint id PK
        bigint registration_id FK
        bigint template_id FK
        string verification_code
    }
    MEDIA_ALBUMS {
        bigint id PK
        bigint event_id FK
    }
    MEDIA_ASSETS {
        bigint id PK
        string object_key
        bigint uploader_user_id FK
    }
    MEDIA_ALBUM_ITEMS {
        bigint album_id PK, FK
        bigint asset_id PK, FK
    }
    ANNOUNCEMENTS {
        bigint id PK
        bigint creator_user_id FK
    }
    NOTIFICATIONS {
        bigint id PK
        bigint user_id FK
        bigint announcement_id FK
    }
    NOTIFICATION_DELIVERIES {
        bigint id PK
        bigint notification_id FK
    }
    SUPPORT_REQUESTS {
        bigint id PK
        bigint submitter_user_id FK
        bigint assignee_user_id FK
    }
    SUPPORT_REQUEST_MESSAGES {
        bigint id PK
        bigint request_id FK
        bigint author_user_id FK
    }
    AUDIT_LOGS {
        bigint id PK
        bigint actor_user_id FK
    }
    SYSTEM_SETTINGS {
        string key PK
        string value
    }

    USERS ||--o| STUDENT_PROFILES : has
    USERS ||--o{ STUDENT_VERIFICATIONS : requests
    USERS o|--o{ STUDENT_VERIFICATIONS : reviews
    USERS o|--o{ STUDENT_IMPORT_BATCHES : acts
    USERS ||--o{ USER_ROLES : receives
    ROLES ||--o{ USER_ROLES : assigned
    ROLES ||--o{ ROLE_PERMISSIONS : grants
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : included
    USERS ||--o{ USER_SESSIONS : owns
    USERS o|--o{ EVENTS : creates
    EVENTS ||--o{ EVENT_STATUS_HISTORY : records
    USERS o|--o{ EVENT_STATUS_HISTORY : acts
    EVENTS ||--o{ EVENT_REGISTRATIONS : accepts
    USERS ||--o{ EVENT_REGISTRATIONS : submits
    EVENT_REGISTRATIONS ||--o{ REGISTRATION_STATUS_HISTORY : changes
    USERS o|--o{ REGISTRATION_STATUS_HISTORY : acts
    EVENTS ||--o{ ATTENDANCE_SESSIONS : schedules
    ATTENDANCE_SESSIONS ||--o{ ATTENDANCE_QR_TOKENS : issues
    EVENT_REGISTRATIONS ||--o{ ATTENDANCE_RECORDS : records
    USERS o|--o{ ATTENDANCE_RECORDS : marks
    ATTENDANCE_RECORDS ||--o{ ATTENDANCE_CORRECTIONS : corrected_by
    USERS ||--o{ ATTENDANCE_CORRECTIONS : acts
    EVENT_REGISTRATIONS ||--o{ CERTIFICATES : receives
    CERTIFICATE_TEMPLATES ||--o{ CERTIFICATES : renders
    EVENTS ||--o{ MEDIA_ALBUMS : groups
    MEDIA_ALBUMS ||--o{ MEDIA_ALBUM_ITEMS : contains
    MEDIA_ASSETS ||--o{ MEDIA_ALBUM_ITEMS : appears_in
    USERS ||--o{ MEDIA_ASSETS : uploads
    USERS ||--o{ ANNOUNCEMENTS : creates
    USERS ||--o{ NOTIFICATIONS : receives
    ANNOUNCEMENTS o|--o{ NOTIFICATIONS : generates
    NOTIFICATIONS ||--o{ NOTIFICATION_DELIVERIES : attempts
    USERS ||--o{ SUPPORT_REQUESTS : submits
    USERS o|--o{ SUPPORT_REQUESTS : assigned
    SUPPORT_REQUESTS ||--o{ SUPPORT_REQUEST_MESSAGES : contains
    USERS ||--o{ SUPPORT_REQUEST_MESSAGES : authors
    USERS o|--o{ AUDIT_LOGS : acts
```

## Main differences

| Area | Backend models currently present | Planned model in `DATABASE.md` |
| --- | --- | --- |
| Status | SQLAlchemy model classes and Alembic migrations are present in the repository; this is a code snapshot, not deployed-schema evidence. | Requirements-based conceptual schema; not an approved schema or migration target. |
| IDs and timestamps | Models use integer IDs and a shared timestamp mixin; field declarations use timezone-aware datetimes where defined. | Recommends unsigned `BIGINT` IDs and UTC `DATETIME(6)` timestamps. |
| Student registration | Contains both `registrations` (linked to `student_profiles`) and `event_registrations` (linked to `users`). | Defines one `event_registrations` model linked to the user. |
| Attendance | Has event attendance sessions and records; sessions contain `qr_code_data`. Records are unique per session and student. | Adds hashed, expiring/revocable QR-token records and append-only correction history. |
| Certificates | Includes template submission/review fields, event-specific settings, and encrypted SMTP account fields. Certificates store a `template_version` string rather than a template foreign key, plus PDF key, verification, issue, and email state. | Relates certificates to a template and represents the template version in the certificate model; the conceptual model does not yet settle the integrated mail/settings tables. |
| Media | Models albums with ordered `media_frames`. | Models reusable `media_assets` and a join table `media_album_items`. |
| Notifications | Stores user notifications with a polymorphic related-entity type and ID; the manual notification demo stores one row per recipient and does not create announcement records. | Adds optional per-channel delivery records, which remain deferred until a non-in-app channel is approved. |
| Other planned tables | No import-batch or system-settings model is registered. | Proposes optional `student_import_batches` and `system_settings`. |
| Prototype-only detail | Has fields such as `college_id`, `roll_no`, `seat`, and notification `action_url`; certificate reissues link to a prior certificate. | Keeps profile fields subject to policy approval and does not specify those implementation details in the diagrammed relationships. |
| Certificate integration | The root frontend and API use club registrations and attendance and include template review and SMTP delivery. Most certificate management actions currently require `super_admin`; the approved template-only permission is not implemented. | The conceptual model remains a requirements reference and needs a reviewed design for event-specific settings and encrypted SMTP account storage. No standalone records, templates, uploaded designs, or sender accounts were migrated. |

The backend is therefore a partial implementation with some additional transitional and implementation-specific structures; it is not a direct realization of every planned entity. GNIOT mailbox ownership verification now has a dedicated challenge table and a unique optional email on student profiles; it stores only a keyed code hash, not the OTP. In particular, reconcile the two registration tables and decide on the attendance, certificate-template/settings, media, and notification differences before treating the conceptual model as the migration target.

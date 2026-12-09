# Certificates API

The certificate feature is part of the club's FastAPI service and React/Vite website. It uses club events, event registrations, attendance records, accounts, and the shared `super_admin` role. The former standalone Next.js/Flask certificate application and its separate Core Admin/Admin 2 logins are not used. Standalone records and uploaded files are not migrated.

## Workflow

- Certificates are issued only for an active event registration with a present attendance record. Recording attendance can issue the certificate automatically; an administrator can also issue or reissue one from **Admin Console → Certificates Studio**.
- Students view and download their own issued certificates from **Student Portal → My Certificates**. Public verification is available at `/verify/{verification_code}` and does not expose student identifiers.
- Administrators manage per-event certificate design, approved template selection, and email content in Certificates Studio.
- The shared `super_admin` account can submit templates, review and approve submissions, and manage SMTP senders. There is no separate certificate-only Admin 2 login.
- SMTP delivery is scheduled after issuance when a verified sender is assigned. Failed deliveries can be retried from the event workspace. Administrators can revoke issued certificates from the event workspace.

## Local setup

From the repository root, install backend dependencies if needed, configure `backend/.env`, then migrate the database:

```powershell
Set-Location backend
python -m pip install -r requirements.txt
python -m alembic upgrade head
```

Configure the shared backend settings:

```dotenv
DATABASE_URL=sqlite:///./dev.db
SECRET_KEY=<a-random-secret-at-least-32-characters-long>
PUBLIC_APP_URL=http://localhost:5173
```

`CERTIFICATE_STORAGE_DIR` optionally overrides the private certificate storage root. By default, PDFs are stored below `backend/storage/certificates/pdfs/` and uploaded template assets below `backend/storage/certificates/templates/`. `TEMPLATE_UPLOADS_DIR` optionally overrides the template asset root. These directories must be writable by the API process, excluded from public static hosting, and persisted in deployments.

SMTP passwords are encrypted at rest using `CERTIFICATE_MAIL_ENCRYPTION_KEY`; if it is not set, the API derives the encryption key from `SECRET_KEY`. Use a stable, secret value of at least 32 characters and preserve it in secure backups. Changing or losing the key makes saved SMTP passwords unreadable. Never commit either key or `.env`.

Run the API from `backend/`:

```powershell
python -m uvicorn app.main:app --reload
```

Start the website separately from `frontend/`:

```powershell
npm.cmd run dev
```

Authenticate using the shared login flow and an account with the `super_admin` role to manage certificate settings. Student certificate endpoints use the signed-in student's identity.

## API groups

All API paths are under `/api/v1/certificates`.

| Endpoint | Purpose |
| --- | --- |
| `GET /my` | List the signed-in student's certificates. |
| `GET /my/{certificate_id}/download` | Download the student's issued PDF. A different student is denied. |
| `GET /verify/{verification_code}` | Public verification without student identifiers. |
| `GET /events/{event_id}/eligible` | List active registrations and attendance eligibility for administrators. |
| `GET /events/{event_id}/settings` and `PUT` | Read or save per-event design and email settings. |
| `PUT /events/{event_id}/background` and `DELETE` | Upload or remove the event's PNG/JPEG background. |
| `GET /templates`, `POST /templates/submissions`, `POST /templates/{id}/review` | Manage, submit, and review certificate designs. |
| `/mail-accounts` | Create, list, verify, test, or remove encrypted SMTP sender accounts. |
| `POST /events/{event_id}/certificate-emails/retry-failed` | Queue retries for failed deliveries for one event. |

Administrators can also list certificates, issue eligible certificates, revoke or reissue certificates, and download an issued PDF using the corresponding routes shown in the interactive API documentation at `/docs`.

## Validation

From the repository root:

```powershell
Set-Location backend
python -m pytest tests\test_certificates.py tests\test_notifications.py
python -m alembic heads
```

The migration should report one head. Focused API tests cover attendance eligibility, private PDF downloads, public verification, template review/preview, and encrypted SMTP credentials.

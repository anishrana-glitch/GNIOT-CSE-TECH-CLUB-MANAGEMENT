# Campus Certificate Desk

A small event-management app for creating events, registering attendees, recording attendance, and issuing QR-verifiable participation certificates.

## What it does

- Separate password-protected Core Admin and Admin 2 sign-ins. Core Admin can manage events and approve templates; Admin 2 is restricted to the template library and submitting designs.
- Event creation and attendee registration.
- Bulk attendee import from CSV or Excel `.xlsx` (up to 1,000 per file), with a server-validated preview, row-level duplicate/invalid reporting, and a downloadable 20-student sample at `/attendees-template.csv`.
- Per-event certificate templates: classic, modern, or minimal styles; heading, organization name, accent color, and signatory.
- Upload a finished landscape PNG or JPEG design and drag the student name, event, date, verification QR, and unique ID into position.
- Admin 2 media-team page for submitting PDF, PNG, or JPEG designs with a generated snake_case template key, category, tags, notes, and optional submitter name. Core Admin reviews submissions before they become assignable to events.
- Approved designs use rendered image previews and can be explicitly selected for each event. Generated PDFs retain the submitted design and add participant-specific fields. Existing built-in and PNG/JPEG event designs remain available.
- Add and verify multiple institutional SMTP accounts with College SMTP, Gmail, or Custom SMTP presets, then choose which sender is used for each event. Port 587 uses STARTTLS and port 465 uses SSL/TLS. SMTP passwords are encrypted before database storage and never sent back to the browser.
- Attendance confirmation automatically issues a certificate with a unique ID.
- Attendance reversal revokes the certificate; the public verification page reflects the current status.
- Each certificate has its own persistent unique ID and QR code linking to a public verification page.
- Event management is organized into Participants, Certificate template, and Email & sending tabs. The sending tab includes delivery status, download links, manual send/retry actions, and a confirmed retry-all action for failed eligible deliveries; resending a delivered certificate requires confirmation.
- Each event has its own editable certificate-email subject and message. Compose and save it from that event's Email & sending tab; the message applies to future automatic sends, retries, and resends for that event, with that participant's certificate attached.
- Certificates are emailed in the background after issue; delivery status is pending, sent, or failed. Failed sends can be retried from Email & sending. Pending sends resume after an API restart; an interrupted in-progress send is marked failed for deliberate manual retry rather than sent automatically twice.
- Send a test message with a sample PDF attachment from the verified sender account settings.
- Public certificate lookup without an administrator account.

## Run locally

1. Install Node.js 20.9 or newer, Python 3.10 or newer, and Docker Desktop.
2. Copy `.env.example` to `.env` (PowerShell: `Copy-Item .env.example .env`). Set different strong values for `ADMIN_PASSWORD` and `ADMIN2_PASSWORD`, a random `JWT_SECRET` of at least 32 characters, and database passwords. Optionally set a separate random `MAIL_ENCRYPTION_KEY` (at least 32 characters); without it the app derives the encryption key from `JWT_SECRET`.
3. Optionally add an institution sender account from the event page. Choose College SMTP, Gmail, or Custom SMTP; Gmail requires an App Password, while College SMTP host details may need to come from your college email administrator. SMTP is verified before an account is saved. Verify older accounts again after upgrading.
4. Alternatively configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM` in `.env` as the default sender.
5. Start MySQL and wait for it to be ready with `docker compose up -d --wait mysql`.
6. Install the frontend and Python API dependencies, then start both app services:

   ```sh
   npm install
   python -m pip install -r requirements.txt
   npm run dev
   ```

7. Open [http://localhost:3000](http://localhost:3000) and choose Core Admin or Admin 2. Core Admin signs in with `ADMIN_PASSWORD`; Admin 2 signs in with `ADMIN2_PASSWORD` and is directed to `/admin2/templates`.
8. Admin 2 can submit PDFs at `/admin2/templates/submit` and view approved templates. Core Admin reviews submissions at `/admin/templates`. Admin 2 cannot access event, attendee, SMTP, or review/deletion functions.

Docker creates the configured database; the API creates and migrates its tables on startup. The Next.js frontend is served on port 3000 and the Python API on port 4000. The Python API preserves the existing endpoints, MySQL tables, and encrypted sender credentials. New events default to the verified account matching `DEFAULT_SENDER_EMAIL` (default: `manifest2611@gmail.com`); existing events retain their selected sender. For deployment, configure `PUBLIC_APP_URL` to the public frontend origin, use HTTPS and a persistent MySQL instance, retain `JWT_SECRET`, any `MAIL_ENCRYPTION_KEY`, and the template-upload directory in secure backups, and keep credentials private.

The browser UI intentionally remains on Next.js/React so its current interactions and layout are unchanged; the API, database access, SMTP, certificate PDF generation, and background email delivery run in Python. Run the Python API tests with `npm test` or `python -m unittest discover -s . -p "test_*.py" -t .`.

## Notes

- Participant import previews all rows before confirmation. CSV and the first worksheet in `.xlsx` workbooks accept `full_name,email,roll_number,team_name,attended`; `full_name` and `email` are required, while `roll_number`, `team_name`, and `attended` are optional. The manual participant form also accepts an optional team name. Common alternate headers such as `team`, `teamname`, and `group` are accepted. Rows with `attended=true` receive a unique certificate and queue email delivery; other rows are added to the event roster without a certificate until attendance is confirmed. Duplicate and invalid rows are reported and can be downloaded with their reasons.
- For scanned landscape artwork embedded in a portrait PDF, preview and certificate generation crop to the same artwork bounds. Only the participant name, optional team name, verification QR, and certificate ID are added to that artwork; its original event/date copy, signatures, labels, and decorations remain unchanged.
- In an event's Certificate template tab, drag the name/team/QR/ID layers on the selected submitted design, hide or show dynamic fields, save the layout, or reset to its starting positions. This edits only generated overlays; it does not erase or crop static text or artwork in the uploaded template.
- The sample CSV contains 20 fictional participants and uses reserved `example.edu` addresses; it is for preview/import testing, not real email delivery.
- Gmail accounts require an App Password and SMTP access; a regular Google password will be rejected. Turn on 2-Step Verification, create an App Password at [Google Account App Passwords](https://myaccount.google.com/apppasswords), and use `smtp.gmail.com`, port `587`, and `SMTP_SECURE=false` when your institution permits Gmail SMTP. A Google Workspace administrator may need to allow App Passwords and SMTP.
- To use `manifest2611@gmail.com`, open an event's **Email & sending** tab, choose **Gmail / Google Workspace**, confirm the sender address and display name, paste the App Password into the password field, and click **Verify and save sender**. The account is verified and selected for that event only after Gmail accepts the SMTP login. The test recipient defaults to the same mailbox; click **Send test email** only when you want to send an actual test message with a sample PDF.
- For a prepared design, export a landscape PNG/JPEG and upload it under the event's certificate template. Leave clear spaces for the participant name, event, date, QR, and ID, then drag the preview labels over those spaces. Supported files are PNG/JPEG, up to 8 MB, landscape aspect ratio 1.2:1 to 2:1, and 6,000 pixels maximum per dimension. Files are stored locally under `storage/templates`; include that directory in your deployment's persistent storage and backups.
- Admin 2 PDF submissions must be valid, unlocked, single-page PDFs no larger than 8 MB, with page dimensions between 200 and 2,000 points. PNG/JPEG submissions must be landscape images with an aspect ratio of 1.2:1 to 2:1, up to 8 MB and 6,000 pixels per dimension. Core Admin approves or rejects each submission and can delete unassigned templates. Assign an approved design from an event's **Certificate template** tab using **Use this template**; it takes precedence over that event's built-in or event-specific image design. Submitted assets are stored under `storage/templates/pdf-submissions`, so keep the full `storage/templates` directory on persistent storage and include it in backups.
- Each event can select a different verified sender account. Configure SPF/DKIM and use an app password as advised by your institution. Review institutional branding and approval requirements before issuing official certificates.
- Compose an event-specific email in **Email & sending**. Optional placeholders are `{name}`, `{event}`, `{event_date}`, `{team}`, `{roll_number}`, `{certificate_id}`, and `{verify_url}`. The message is plain text; HTML is escaped for safe email display. Existing events without a saved message use the current default until you compose and save your own.
- A certificate is created once per attendee. Duplicate CSV imports do not issue duplicate certificates or send duplicate emails. Failed deliveries can be retried individually or as a confirmed event batch from Email & sending; manually sending another copy of an already delivered certificate requires confirmation.
- Remove unused sender accounts from Email & sending. An account assigned to the current event must be unassigned before it can be removed; the UI provides a separate confirmation and cancel step.
- Certificate emails are queued in the background when a certificate is issued. Without valid SMTP settings, the certificate remains issued, the email failure is shown to the administrator, and sending can be retried after SMTP is configured.
- The workflow is administrator-managed; attendee self-registration and QR check-in scanning are not included.
- Review institutional branding and approval requirements before issuing official certificates.

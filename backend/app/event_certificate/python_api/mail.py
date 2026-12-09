import html
import os
import re
import smtplib
import ssl
import threading
from concurrent.futures import ThreadPoolExecutor
from email.message import EmailMessage
from email.utils import formataddr
from io import BytesIO

from reportlab.lib.pagesizes import A4, landscape
from reportlab.pdfgen import canvas

from .certificates import create_certificate_pdf, format_event_date, get_certificate
from .database import connect
from .security import decrypt_secret, encrypt_secret


_executor = ThreadPoolExecutor(max_workers=5, thread_name_prefix="certificate-email")
_queued = set()
_queue_lock = threading.Lock()
DEFAULT_CERTIFICATE_EMAIL_SUBJECT = "Your certificate for {event}"
DEFAULT_CERTIFICATE_EMAIL_BODY = (
    "Hello {name},\n\n"
    "Thank you for participating in {event}. Your certificate is attached.\n"
    "Certificate ID: {certificate_id}\n"
    "Verify it at {verify_url}."
)
EMAIL_TEMPLATE_VARIABLES = {
    "name",
    "event",
    "event_date",
    "team",
    "roll_number",
    "certificate_id",
    "verify_url",
}


def validate_event_email_template(subject, body):
    if not isinstance(subject, str):
        raise ValueError("Email subject must be text.")
    subject = subject.strip()
    if not subject or len(subject) > 200:
        raise ValueError("Email subject must contain 1 to 200 characters.")
    if "\r" in subject or "\n" in subject:
        raise ValueError("Email subject must be a single line.")
    if not isinstance(body, str):
        raise ValueError("Email message must be text.")
    body = body.strip()
    if not body or len(body) > 10000:
        raise ValueError("Email message must contain 1 to 10,000 characters.")
    for value in (subject, body):
        unknown = next(
            (match.group(1) for match in re.finditer(r"\{([A-Za-z_][A-Za-z0-9_]*)\}", value)
             if match.group(1) not in EMAIL_TEMPLATE_VARIABLES),
            None,
        )
        if unknown:
            raise ValueError(f'Unknown email placeholder "{{{unknown}}}".')
    return subject, body


def render_email_template(template, values):
    return re.sub(
        r"\{([A-Za-z_][A-Za-z0-9_]*)\}",
        lambda match: str(values[match.group(1)]),
        template,
    )


def create_certificate_email_message(certificate, settings, pdf, verify_url):
    template_values = {
        "name": certificate["full_name"],
        "event": certificate["event_title"],
        "event_date": format_event_date(certificate["event_date"]),
        "team": certificate.get("team_name") or "",
        "roll_number": certificate.get("roll_number") or "",
        "certificate_id": certificate["public_id"],
        "verify_url": verify_url,
    }
    subject_template = certificate.get("email_subject") or DEFAULT_CERTIFICATE_EMAIL_SUBJECT
    body_template = certificate.get("email_body") or DEFAULT_CERTIFICATE_EMAIL_BODY
    subject_template, body_template = validate_event_email_template(subject_template, body_template)
    subject = " ".join(render_email_template(subject_template, template_values).split())
    body = render_email_template(body_template, template_values)

    message = EmailMessage()
    message["From"] = (
        formataddr((settings["fromName"], settings["fromEmail"]))
        if settings["fromName"]
        else settings["fromEmail"]
    )
    message["To"] = certificate["email"]
    message["Subject"] = subject
    message.set_content(body)
    html_body = html.escape(body).replace("\n", "<br>\n")
    message.add_alternative(f"<p>{html_body}</p>", subtype="html")
    message.add_attachment(
        pdf,
        maintype="application",
        subtype="pdf",
        filename=f"certificate-{certificate['public_id']}.pdf",
    )
    return message


def get_transport_settings(account=None):
    if account:
        if "password" in account:
            password = account["password"]
        else:
            password = decrypt_secret({
                "ciphertext": account["encrypted_password"],
                "iv": account["password_iv"],
                "authTag": account["password_auth_tag"],
            })
        return {
            "name": account.get("name", ""),
            "host": account.get("host", ""),
            "port": int(account.get("port", 587)),
            "secure": bool(account.get("secure")),
            "username": account.get("username", ""),
            "password": password,
            "fromEmail": account.get("fromEmail", account.get("from_email", "")),
            "fromName": account.get("fromName", account.get("from_name", "")) or account.get("name", ""),
        }

    host = os.getenv("SMTP_HOST")
    username = os.getenv("SMTP_USER")
    password = os.getenv("SMTP_PASSWORD")
    from_email = os.getenv("SMTP_FROM")
    if not all((host, username, password, from_email)):
        raise ValueError(
            "No sender email is selected. Add and verify an institution SMTP account in this event's mail settings."
        )
    try:
        port = int(os.getenv("SMTP_PORT", "587"))
    except ValueError as error:
        raise ValueError("SMTP_PORT must be a valid port number.") from error
    if not 1 <= port <= 65535:
        raise ValueError("SMTP_PORT must be a valid port number.")
    return {
        "name": "Institution SMTP settings",
        "host": host,
        "port": port,
        "secure": os.getenv("SMTP_SECURE", "").lower() == "true",
        "username": username,
        "password": password,
        "fromEmail": from_email,
        "fromName": "",
    }


def verify_mail_account(account):
    settings = get_transport_settings(account)
    with _smtp_connection(settings) as smtp:
        smtp.login(settings["username"], settings["password"])
    return {"verified": True, "sender": settings["fromEmail"]}


def verify_stored_mail_account(account_id):
    account = _get_mail_account(account_id)
    if not account:
        raise LookupError("Mail account not found.")
    result = verify_mail_account(account)
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute(
                "UPDATE mail_accounts SET verified_at = CURRENT_TIMESTAMP WHERE id = %s",
                (account_id,),
            )
        connection.commit()
    finally:
        connection.close()
    return result


def send_test_email(account_id, recipient):
    account = _get_mail_account(account_id)
    if not account:
        raise LookupError("Mail account not found.")
    if not account.get("verified_at"):
        raise ValueError("Verify this sender's SMTP connection before sending a test email.")
    settings = get_transport_settings(account)
    attachment = _create_test_pdf()
    message = EmailMessage()
    message["From"] = formataddr((settings["fromName"] or settings["name"], settings["fromEmail"]))
    message["To"] = recipient
    message["Subject"] = "Campus Certificate Desk — test email"
    message.set_content("Your institution sender is connected. The sample PDF is attached.")
    message.add_attachment(
        attachment,
        maintype="application",
        subtype="pdf",
        filename="smtp-test.pdf",
    )
    with _smtp_connection(settings) as smtp:
        smtp.login(settings["username"], settings["password"])
        smtp.send_message(message)
    return {"sent": True}


def enqueue_certificate_email(public_id):
    with _queue_lock:
        if public_id in _queued:
            return False
        _queued.add(public_id)
    future = _executor.submit(send_certificate_email, public_id)
    future.add_done_callback(lambda _future: _finish_queue_item(public_id, _future))
    return True


def queue_pending_certificate_emails():
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT public_id FROM certificates WHERE email_status = 'pending'")
            certificates = cursor.fetchall()
    finally:
        connection.close()
    for certificate in certificates:
        enqueue_certificate_email(certificate["public_id"])


def send_certificate_email(public_id):
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute(
                "UPDATE certificates SET email_status = 'sending' WHERE public_id = %s AND email_status = 'pending'",
                (public_id,),
            )
            claimed = cursor.rowcount == 1
        connection.commit()
        if not claimed:
            certificate = get_certificate(public_id)
            if not certificate:
                return {"sent": False, "error": "Certificate not found.", "status": "not_found"}
            message = (
                "This certificate email has already been sent."
                if certificate["email_status"] == "sent"
                else "This certificate email is already queued or cannot be retried in its current state."
            )
            return {"sent": False, "error": message, "status": certificate["email_status"]}
    finally:
        connection.close()

    try:
        certificate = get_certificate(public_id)
        if not certificate:
            raise ValueError("Certificate not found.")
        if certificate["status"] != "active" or not certificate["attended_at"]:
            _update_email_status(public_id, "not_sent", None, expected="sending")
            return {
                "sent": False,
                "error": "Cannot email a certificate unless the participant is eligible and attended.",
                "status": "not_sent",
            }

        account = None
        if certificate["smtp_account_id"]:
            account = _get_mail_account(certificate["smtp_account_id"])
            if not account:
                raise ValueError("The selected sender account was not found. Choose another account in the event settings.")
            if not account.get("verified_at"):
                raise ValueError(
                    "The selected sender account has not passed SMTP verification. Verify it in the event email settings."
                )
        settings = get_transport_settings(account)
        pdf = create_certificate_pdf(certificate)
        verify_url = (
            f"{os.getenv('PUBLIC_APP_URL', 'http://localhost:3000')}/verify/{certificate['public_id']}"
        )
        message = create_certificate_email_message(
            certificate,
            settings,
            pdf,
            verify_url,
        )
        with _smtp_connection(settings) as smtp:
            smtp.login(settings["username"], settings["password"])
            smtp.send_message(message)
        updated = _update_email_status(public_id, "sent", None, expected="sending", active_only=True)
        if not updated:
            return {
                "sent": False,
                "error": "Certificate was revoked while its email was being delivered.",
                "status": "not_sent",
            }
        return {"sent": True, "error": None}
    except Exception as error:
        message = str(error)[:1000]
        _update_email_status(public_id, "failed", message, expected="sending")
        return {"sent": False, "error": message, "status": "failed"}


def format_mail_verification_error(error, host):
    message = str(error) or "Unknown SMTP error."
    auth_rejected = (
        isinstance(error, smtplib.SMTPAuthenticationError)
        or getattr(error, "smtp_code", None) == 535
        or "535" in message
        or "badcredentials" in message.lower()
    )
    if host.lower() == "smtp.gmail.com" and auth_rejected:
        return (
            "Google rejected the SMTP login. Use a Google App Password, not your usual Google password: "
            "turn on 2-Step Verification, create an App Password at https://myaccount.google.com/apppasswords, "
            "and enter that code here. The email address must match the Google account. For a college Google "
            "Workspace account, ask your administrator to allow App Passwords and SMTP access."
        )
    return message[:500]


def _smtp_connection(settings):
    host = settings["host"]
    port = int(settings["port"])
    timeout = 20
    tls_context = ssl.create_default_context()
    tls_context.minimum_version = ssl.TLSVersion.TLSv1_2
    implicit_tls = bool(settings["secure"]) or port == 465
    if implicit_tls:
        return smtplib.SMTP_SSL(host, port, timeout=timeout, context=tls_context)
    smtp = smtplib.SMTP(host, port, timeout=timeout)
    try:
        smtp.ehlo()
        if port == 587:
            smtp.starttls(context=tls_context)
            smtp.ehlo()
        return smtp
    except Exception:
        smtp.close()
        raise


def _get_mail_account(account_id):
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT id, name, host, port, secure, username, encrypted_password,
                       password_iv, password_auth_tag, from_email, from_name, verified_at
                  FROM mail_accounts WHERE id = %s
            """, (account_id,))
            return cursor.fetchone()
    finally:
        connection.close()


def _update_email_status(public_id, status, error, expected, active_only=False):
    connection = connect()
    try:
        with connection.cursor() as cursor:
            query = """
                UPDATE certificates
                   SET email_status = %s, email_error = %s
                 WHERE public_id = %s AND email_status = %s
            """
            values = [status, error, public_id, expected]
            if active_only:
                query += " AND status = 'active'"
            cursor.execute(query, values)
            changed = cursor.rowcount == 1
        connection.commit()
        return changed
    finally:
        connection.close()


def _finish_queue_item(public_id, future):
    try:
        result = future.result()
        if not result.get("sent") and result.get("status") != "not_sent":
            print(f"Certificate email {public_id} was not sent: {result.get('error')}")
    except Exception as error:
        print(f"Certificate email {public_id} failed: {error}")
    finally:
        with _queue_lock:
            _queued.discard(public_id)


def _create_test_pdf():
    output = BytesIO()
    document = canvas.Canvas(output, pagesize=landscape(A4))
    width, height = landscape(A4)
    document.setFont("Helvetica", 28)
    document.drawCentredString(width / 2, height - 90, "Campus Certificate Desk")
    document.setFont("Helvetica", 18)
    document.drawCentredString(width / 2, height - 140, "SMTP test attachment")
    document.setFont("Helvetica", 12)
    document.drawCentredString(
        width / 2, height - 180,
        "This sample PDF confirms that the sender can deliver file attachments.",
    )
    document.showPage()
    document.save()
    return output.getvalue()

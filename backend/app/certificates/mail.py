"""Certificate SMTP credential encryption and delivery."""

import base64
import hashlib
import html
import os
import re
import smtplib
import ssl
from email.message import EmailMessage
from email.utils import formataddr

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from app.certificates.rendering import format_event_date
from app.certificates.service import certificate_payload, pdf_file_path
from app.database import SessionLocal
from app.models.certificate import Certificate
from app.models.certificate_mail_account import CertificateMailAccount
from app.models.event_certificate_settings import EventCertificateSettings
from app.models.event_registration import EventRegistration


_TEMPLATE_VARIABLES = {
    "name", "event", "event_date", "team", "roll_number", "certificate_id", "verify_url",
}


def _encryption_key():
    secret = os.getenv("CERTIFICATE_MAIL_ENCRYPTION_KEY") or os.getenv("SECRET_KEY", "")
    if len(secret) < 32:
        raise RuntimeError(
            "Set CERTIFICATE_MAIL_ENCRYPTION_KEY or a SECRET_KEY of at least 32 characters."
        )
    return hashlib.sha256(secret.encode("utf-8")).digest()


def encrypt_password(password: str):
    import secrets

    nonce = secrets.token_bytes(12)
    encrypted = AESGCM(_encryption_key()).encrypt(nonce, password.encode("utf-8"), None)
    return (
        base64.b64encode(encrypted[:-16]).decode("ascii"),
        base64.b64encode(nonce).decode("ascii"),
        base64.b64encode(encrypted[-16:]).decode("ascii"),
    )


def decrypt_password(account: CertificateMailAccount):
    ciphertext = base64.b64decode(account.encrypted_password)
    nonce = base64.b64decode(account.password_iv)
    tag = base64.b64decode(account.password_auth_tag)
    return AESGCM(_encryption_key()).decrypt(nonce, ciphertext + tag, None).decode("utf-8")


def validate_email_template(subject: str, body: str):
    subject = subject.strip()
    body = body.strip()
    if not subject or len(subject) > 200 or "\r" in subject or "\n" in subject:
        raise ValueError("Email subject must contain 1 to 200 single-line characters.")
    if not body or len(body) > 10000:
        raise ValueError("Email message must contain 1 to 10,000 characters.")
    for text in (subject, body):
        unknown = next(
            (
                match.group(1)
                for match in re.finditer(r"\{([A-Za-z_][A-Za-z0-9_]*)\}", text)
                if match.group(1) not in _TEMPLATE_VARIABLES
            ),
            None,
        )
        if unknown:
            raise ValueError(f'Unknown email placeholder "{{{unknown}}}".')
    return subject, body


def _smtp_connection(account):
    context = ssl.create_default_context()
    context.minimum_version = ssl.TLSVersion.TLSv1_2
    if account.secure or account.port == 465:
        return smtplib.SMTP_SSL(account.host, account.port, timeout=20, context=context)
    smtp = smtplib.SMTP(account.host, account.port, timeout=20)
    try:
        smtp.ehlo()
        if account.port == 587:
            smtp.starttls(context=context)
            smtp.ehlo()
        return smtp
    except Exception:
        smtp.close()
        raise


def verify_account(account: CertificateMailAccount):
    with _smtp_connection(account) as smtp:
        smtp.login(account.username, decrypt_password(account))


def send_test_email(account_id: int, recipient: str):
    with SessionLocal() as db:
        account = db.query(CertificateMailAccount).filter_by(id=account_id).first()
        if not account:
            raise LookupError("Mail account not found.")
        if not account.verified_at:
            raise ValueError("Verify the sender before sending a test email.")
        message = EmailMessage()
        message["From"] = formataddr((account.from_name or account.name, account.from_email))
        message["To"] = recipient
        message["Subject"] = "GNIOT CSE Tech Club certificate mail test"
        message.set_content("The certificate sender is connected.")
        with _smtp_connection(account) as smtp:
            smtp.login(account.username, decrypt_password(account))
            smtp.send_message(message)


def send_certificate_email(certificate_id: int):
    with SessionLocal() as db:
        certificate = db.query(Certificate).filter_by(id=certificate_id).first()
        if not certificate or certificate.issue_state != "issued":
            return
        if certificate.email_status not in {"pending", "failed"}:
            return
        registration = db.query(EventRegistration).filter_by(id=certificate.registration_id).first()
        settings = db.query(EventCertificateSettings).filter_by(event_id=certificate.event_id).first()
        account = (
            db.query(CertificateMailAccount).filter_by(id=settings.mail_account_id).first()
            if settings and settings.mail_account_id
            else None
        )
        if not registration or not account or not account.verified_at:
            certificate.email_status = "failed"
            certificate.email_error = "Select and verify a sender account in this event's certificate settings."
            db.commit()
            return
        certificate.email_status = "sending"
        certificate.email_error = None
        db.commit()

        payload = certificate_payload(db, registration, certificate.verification_code)
        path = pdf_file_path(certificate.private_pdf_object_key)
        try:
            pdf_bytes = path.read_bytes()
            values = {
                "name": payload["full_name"],
                "event": payload["event_title"],
                "event_date": format_event_date(payload["event_date"]),
                "team": payload["team_name"],
                "roll_number": payload["roll_number"],
                "certificate_id": certificate.verification_code,
                "verify_url": f"{os.getenv('PUBLIC_APP_URL', 'http://localhost:5173')}/verify/{certificate.verification_code}",
            }
            subject_template, body_template = validate_email_template(
                settings.email_subject or "Your certificate for {event}",
                settings.email_body or "Hello {name},\n\nYour certificate for {event} is attached.\nVerify it at {verify_url}.",
            )
            render = lambda text: re.sub(
                r"\{([A-Za-z_][A-Za-z0-9_]*)\}",
                lambda match: str(values[match.group(1)]),
                text,
            )
            message = EmailMessage()
            message["From"] = formataddr((account.from_name or account.name, account.from_email))
            message["To"] = payload["email"]
            message["Subject"] = " ".join(render(subject_template).split())
            text = render(body_template)
            message.set_content(text)
            message.add_alternative(html.escape(text).replace("\n", "<br>\n"), subtype="html")
            message.add_attachment(
                pdf_bytes,
                maintype="application",
                subtype="pdf",
                filename=f"certificate-{certificate.verification_code}.pdf",
            )
            with _smtp_connection(account) as smtp:
                smtp.login(account.username, decrypt_password(account))
                smtp.send_message(message)
            db.refresh(certificate)
            if certificate.issue_state != "issued":
                certificate.email_status = "not_sent"
                certificate.email_error = None
                db.commit()
                return
            certificate.email_status = "sent"
            certificate.email_error = None
        except Exception as error:
            certificate.email_status = "failed"
            certificate.email_error = str(error)[:1000]
        db.commit()

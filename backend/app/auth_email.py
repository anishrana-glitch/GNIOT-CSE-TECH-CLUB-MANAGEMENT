"""Delivery and hashing helpers for GNIOT email ownership verification."""

import hashlib
import hmac
import os
import smtplib
import ssl
from email.message import EmailMessage

from app.auth import SECRET_KEY


class AuthEmailDeliveryError(Exception):
    """Raised when authentication email cannot be delivered."""


def hash_verification_code(challenge_id: str, email: str, code: str) -> str:
    message = f"{challenge_id}:{email.lower()}:{code}".encode("utf-8")
    return hmac.new(SECRET_KEY.encode("utf-8"), message, hashlib.sha256).hexdigest()


def verification_code_matches(
    challenge_id: str, email: str, code: str, expected_hash: str
) -> bool:
    actual_hash = hash_verification_code(challenge_id, email, code)
    return hmac.compare_digest(actual_hash, expected_hash)


def send_gniot_verification_code(email: str, code: str) -> None:
    host = os.getenv("AUTH_EMAIL_HOST")
    sender = os.getenv("AUTH_EMAIL_FROM")
    if not host or not sender:
        raise AuthEmailDeliveryError(
            "GNIOT email verification is not configured; contact the site administrator."
        )

    try:
        port = int(os.getenv("AUTH_EMAIL_PORT", "587"))
        username = os.getenv("AUTH_EMAIL_USERNAME")
        password = os.getenv("AUTH_EMAIL_PASSWORD")
        use_ssl = os.getenv("AUTH_EMAIL_USE_SSL", "false").strip().lower() == "true"
        use_starttls = os.getenv("AUTH_EMAIL_STARTTLS", "true").strip().lower() == "true"
        if use_ssl and use_starttls:
            raise AuthEmailDeliveryError(
                "Configure either AUTH_EMAIL_USE_SSL or AUTH_EMAIL_STARTTLS, not both."
            )
        if not use_ssl and not use_starttls:
            raise AuthEmailDeliveryError("Authentication email SMTP must use TLS.")

        message = EmailMessage()
        message["From"] = sender
        message["To"] = email
        message["Subject"] = "Verify your GNIOT CSE Tech Club account"
        message.set_content(
            f"Your GNIOT student email verification code is {code}.\n\n"
            "It expires in 10 minutes. If you did not request this code, you can ignore this email."
        )

        context = ssl.create_default_context()
        context.minimum_version = ssl.TLSVersion.TLSv1_2
        if use_ssl:
            smtp = smtplib.SMTP_SSL(host, port, timeout=15, context=context)
        else:
            smtp = smtplib.SMTP(host, port, timeout=15)
        with smtp:
            if use_starttls:
                smtp.starttls(context=context)
            if username or password:
                if not username or not password:
                    raise AuthEmailDeliveryError(
                        "Both AUTH_EMAIL_USERNAME and AUTH_EMAIL_PASSWORD are required for SMTP authentication."
                    )
                smtp.login(username, password)
            smtp.send_message(message)
    except AuthEmailDeliveryError:
        raise
    except (OSError, smtplib.SMTPException, ValueError) as error:
        raise AuthEmailDeliveryError(
            "Could not deliver the GNIOT email verification code."
        ) from error

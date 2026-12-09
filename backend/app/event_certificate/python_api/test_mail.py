import smtplib
import unittest
from unittest.mock import patch

from .mail import (
    _smtp_connection,
    create_certificate_email_message,
    format_mail_verification_error,
    render_email_template,
    validate_event_email_template,
)


class MailErrorTests(unittest.TestCase):
    def test_gmail_authentication_failure_explains_app_password(self):
        error = smtplib.SMTPAuthenticationError(535, b"BadCredentials")
        result = format_mail_verification_error(error, "smtp.gmail.com")
        self.assertIn("Google App Password", result)
        self.assertNotIn("BadCredentials", result)

    def test_custom_smtp_failure_retains_provider_diagnostic(self):
        result = format_mail_verification_error(ConnectionError("Connection timed out"), "smtp.example.net")
        self.assertEqual(result, "Connection timed out")

    def test_port_465_uses_implicit_tls_and_port_587_uses_starttls(self):
        with patch("python_api.mail.smtplib.SMTP_SSL") as smtp_ssl:
            connection = _smtp_connection({
                "host": "smtp.example.net", "port": 465, "secure": False,
            })
            connection.close()
            smtp_ssl.assert_called_once()
        with patch("python_api.mail.smtplib.SMTP") as smtp_plain:
            connection = _smtp_connection({
                "host": "smtp.example.net", "port": 587, "secure": False,
            })
            connection.close()
            smtp_plain.return_value.starttls.assert_called_once()


class CertificateEmailTemplateTests(unittest.TestCase):
    def test_event_email_content_renders_personalized_fields_and_keeps_attachment(self):
        certificate = {
            "public_id": "certificate-123",
            "full_name": "Aditi Verma",
            "email": "aditi@example.edu",
            "team_name": "Media Team",
            "roll_number": "CS-14",
            "event_title": "Innovation Week",
            "event_date": "2026-12-06",
            "email_subject": "Welcome {name} to {event}",
            "email_body": "Hello {name},\nYour {team} certificate is attached. {verify_url}",
        }
        message = create_certificate_email_message(
            certificate,
            {"fromName": "Campus Desk", "fromEmail": "desk@example.edu"},
            b"sample PDF",
            "https://certificates.example/verify/certificate-123",
        )
        self.assertEqual(message["Subject"], "Welcome Aditi Verma to Innovation Week")
        self.assertIn("Aditi Verma", message.get_body(preferencelist=("plain",)).get_content())
        self.assertIn("Media Team", message.get_body(preferencelist=("plain",)).get_content())
        self.assertIn("https://certificates.example/verify/certificate-123",
                      message.get_body(preferencelist=("plain",)).get_content())
        attachment = next(part for part in message.iter_attachments())
        self.assertEqual(attachment.get_content(), b"sample PDF")
        self.assertEqual(attachment.get_filename(), "certificate-certificate-123.pdf")
        unsafe_certificate = {**certificate, "full_name": "<script>alert(1)</script>"}
        safe_message = create_certificate_email_message(
            unsafe_certificate,
            {"fromName": "", "fromEmail": "desk@example.edu"},
            b"sample PDF",
            "https://certificates.example/verify/certificate-123",
        )
        self.assertIn(
            "&lt;script&gt;alert(1)&lt;/script&gt;",
            safe_message.get_body(preferencelist=("html",)).get_content(),
        )

    def test_email_templates_validate_known_fields_and_render_untrusted_values_as_text(self):
        subject, body = validate_event_email_template(
            " Certificate for {event} ",
            "Hello {name}, team: {team}",
        )
        self.assertEqual(subject, "Certificate for {event}")
        self.assertEqual(body, "Hello {name}, team: {team}")
        self.assertEqual(
            render_email_template("Hello {name}", {"name": "<script>alert(1)</script>"}),
            "Hello <script>alert(1)</script>",
        )
        with self.assertRaisesRegex(ValueError, "Unknown email placeholder"):
            validate_event_email_template("Certificate for {event}", "Hello {student}")
        with self.assertRaisesRegex(ValueError, "single line"):
            validate_event_email_template("Certificate\nfor {event}", "Hello {name}")
        with self.assertRaisesRegex(ValueError, "1 to 10,000"):
            validate_event_email_template("Certificate for {event}", " ")


if __name__ == "__main__":
    unittest.main()

"""Certificate eligibility, PDF generation, and private storage helpers."""

import os
import re
from datetime import datetime
from pathlib import Path
from uuid import uuid4

from app.certificates.rendering import create_certificate_pdf
from app.models.attendance import AttendanceRecord
from app.models.audit import AuditLog
from app.models.certificate import Certificate
from app.models.certificate_template import CertificateTemplate
from app.models.event_certificate_settings import EventCertificateSettings
from app.models.event_registration import EventRegistration


_PRIVATE_PDF_KEY = re.compile(r"^[0-9a-f]{32}\.pdf$")


def storage_root() -> Path:
    configured = os.getenv("CERTIFICATE_STORAGE_DIR")
    if configured:
        return Path(configured).resolve()
    return Path(__file__).resolve().parents[2] / "storage" / "certificates"


def template_root() -> Path:
    configured = os.getenv("TEMPLATE_UPLOADS_DIR")
    if configured:
        return Path(configured).resolve()
    return storage_root() / "templates"


def template_file_path(filename: str) -> Path:
    if not re.fullmatch(r"[0-9a-f]{32}\.(?:pdf|png|jpg)", filename or ""):
        raise ValueError("Certificate template has an invalid filename.")
    return template_root() / "submissions" / filename


def background_file_path(event_id: int, filename: str) -> Path:
    if not re.fullmatch(rf"{event_id}-[0-9a-f-]{{36}}\.(?:png|jpg)", filename or ""):
        raise ValueError("Event certificate background has an invalid filename.")
    return template_root() / filename


def pdf_file_path(object_key: str) -> Path:
    if not _PRIVATE_PDF_KEY.fullmatch(object_key or ""):
        raise ValueError("Certificate file reference is invalid.")
    return storage_root() / "pdfs" / object_key


def certificate_payload(db, registration: EventRegistration, verification_code: str):
    event = registration.event
    profile = registration.student.student_profile
    settings = (
        db.query(EventCertificateSettings)
        .filter(EventCertificateSettings.event_id == event.id)
        .first()
    )
    template = None
    if settings and settings.certificate_template_id:
        template = db.query(CertificateTemplate).filter(
            CertificateTemplate.id == settings.certificate_template_id,
            CertificateTemplate.status == "approved",
        ).first()

    return {
        "public_id": verification_code,
        "event_id": event.id,
        "event_title": event.title,
        "event_date": event.starts_at.date() if isinstance(event.starts_at, datetime) else event.starts_at,
        "issued_at": datetime.utcnow(),
        "full_name": profile.full_name if profile else registration.student.email,
        "email": registration.student.email,
        "roll_number": (profile.roll_no or profile.student_identifier) if profile else "",
        "team_name": "",
        "certificate_heading": settings.heading if settings else "Certificate of Participation",
        "certificate_organization": settings.organization if settings else "GNIOT CSE TECH CLUB",
        "certificate_style": settings.style if settings else "classic",
        "accent_color": settings.accent_color if settings else "#b28a44",
        "signatory_name": settings.signatory_name if settings else "",
        "signatory_title": settings.signatory_title if settings else "",
        "template_background": settings.background_key if settings else None,
        "template_positions": settings.template_positions if settings else None,
        "pdf_template_filename": template.private_file_key if template else None,
        "email_subject": settings.email_subject if settings else None,
        "email_body": settings.email_body if settings else None,
        "mail_account_id": settings.mail_account_id if settings else None,
        "certificate_template_id": template.id if template else None,
        "template_version": template.version if template else "1.0",
    }


def issue_certificate(db, registration: EventRegistration, actor_user_id: int):
    """Create a certificate only for an actively registered student with present attendance."""
    if registration.status not in {"registered", "approved"}:
        raise ValueError("Certificate requires an active event registration.")

    attended = (
        db.query(AttendanceRecord.id)
        .join(AttendanceRecord.session)
        .filter(
            AttendanceRecord.registration_id == registration.id,
            AttendanceRecord.student_user_id == registration.student_user_id,
            AttendanceRecord.status == "present",
            AttendanceRecord.session.has(event_id=registration.event_id),
        )
        .first()
    )
    if attended is None:
        raise ValueError("Certificate can only be issued after attendance is recorded.")

    previous = (
        db.query(Certificate)
        .filter(Certificate.registration_id == registration.id)
        .order_by(Certificate.id.desc())
        .first()
    )
    if previous and previous.issue_state == "issued":
        raise ValueError("An active certificate already exists for this registration.")

    verification_code = uuid4().hex
    payload = certificate_payload(db, registration, verification_code)
    pdf_bytes = create_certificate_pdf(payload)
    object_key = f"{uuid4().hex}.pdf"
    pdf_path = pdf_file_path(object_key)
    pdf_path.parent.mkdir(parents=True, exist_ok=True)
    with pdf_path.open("xb") as output:
        output.write(pdf_bytes)

    certificate = Certificate(
        registration_id=registration.id,
        event_id=registration.event_id,
        user_id=registration.student_user_id,
        template_version=payload["template_version"],
        private_pdf_object_key=object_key,
        verification_code=verification_code,
        issue_state="issued",
        reissued_from=previous.id if previous and previous.issue_state == "revoked" else None,
        email_status="pending" if payload["mail_account_id"] else "not_sent",
    )
    if previous and previous.issue_state == "revoked":
        previous.issue_state = "reissued"
    db.add(certificate)
    try:
        db.flush()
        db.add(
            AuditLog(
                actor_user_id=actor_user_id,
                action="certificate.issue",
                entity_type="certificate",
                entity_id=certificate.id,
                details=f'{{"event_id":{registration.event_id},"registration_id":{registration.id}}}',
            )
        )
        db.flush()
    except Exception:
        pdf_path.unlink(missing_ok=True)
        raise
    return certificate, pdf_path


def is_registration_attended(db, registration_id: int, student_user_id: int, event_id: int) -> bool:
    return (
        db.query(AttendanceRecord.id)
        .join(AttendanceRecord.session)
        .filter(
            AttendanceRecord.registration_id == registration_id,
            AttendanceRecord.student_user_id == student_user_id,
            AttendanceRecord.status == "present",
            AttendanceRecord.session.has(event_id=event_id),
        )
        .first()
        is not None
    )

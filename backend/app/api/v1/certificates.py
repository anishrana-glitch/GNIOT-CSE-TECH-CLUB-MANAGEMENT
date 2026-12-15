"""Certificates API routes."""

import re
from datetime import datetime
from typing import Optional, List
from uuid import uuid4
from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, Query, Response, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session, joinedload

from app.auth import require_role
from app.database import get_db
from app.models.certificate import Certificate
from app.models.certificate_template import CertificateTemplate
from app.models.certificate_mail_account import CertificateMailAccount
from app.models.event_certificate_settings import EventCertificateSettings as EventCertificateSettingsModel
from app.models.event_registration import EventRegistration
from app.models.event import Event
from app.models.attendance import AttendanceRecord
from app.models.audit import AuditLog
from app.models.user import User
from app.models.role import Role
from app.models.user_role import UserRole
from app.schemas.certificate import (
    CertificateTemplateCreate,
    CertificateTemplateUpdate,
    CertificateTemplateResponse,
    CertificateTemplateListResponse,
    CertificateCreate,
    CertificateIssueResponse,
    CertificateResponse,
    CertificateListResponse,
    CertificateRevokeRequest,
    CertificateVerifyResponse,
)
from app.schemas.base import MessageResponse
from app.schemas.certificate_management import (
    CertificateEventSettings as CertificateEventSettingsSchema,
    CertificateMailAccountCreate,
    CertificateMailAccountResponse,
    CertificateMailTestRequest,
    CertificateTemplateReviewRequest,
)
from app.certificates.mail import encrypt_password, send_certificate_email, send_test_email, verify_account
from app.certificates.rendering import (
    create_background_filename,
    create_pdf_template_filename,
    create_submitted_template_preview,
    inspect_certificate_background,
    inspect_submitted_certificate_template,
)
from app.certificates.service import (
    background_file_path,
    certificate_payload,
    is_registration_attended,
    issue_certificate as create_attendance_certificate,
    pdf_file_path,
    template_file_path,
)

router = APIRouter(tags=["certificates"])

_CERTIFICATE_ADMIN_ROLES = {"super_admin", "admin", "event_manager"}


def _has_active_certificate_admin_role(current_user: User, db: Session) -> bool:
    active_roles = (
        db.query(Role.name)
        .join(UserRole, UserRole.role_id == Role.id)
        .filter(UserRole.user_id == current_user.id)
        .filter((UserRole.expiry.is_(None)) | (UserRole.expiry > datetime.utcnow()))
        .all()
    )
    return bool(
        _CERTIFICATE_ADMIN_ROLES.intersection(role_name for (role_name,) in active_roles)
    )


# Certificate Templates
@router.get("/templates", response_model=CertificateTemplateListResponse)
def list_certificate_templates(
    status_filter: Optional[str] = Query(None, alias="status"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: User = Depends(require_role("super_admin")),
    db: Session = Depends(get_db),
):
    """List certificate templates (admin/event_manager only)."""
    query = db.query(CertificateTemplate).options(
        joinedload(CertificateTemplate.creator).joinedload(User.student_profile)
    )

    if status_filter:
        query = query.filter(CertificateTemplate.status == status_filter)

    total = query.count()
    templates = query.order_by(CertificateTemplate.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()

    items = []
    for t in templates:
        creator_name = None
        if t.creator and t.creator.student_profile:
            creator_name = t.creator.student_profile.full_name

        items.append(CertificateTemplateResponse(
            id=t.id,
            name=t.name,
            version=t.version,
            private_file_key=t.private_file_key,
            status=t.status,
            creator_user_id=t.creator_user_id,
            created_at=t.created_at,
            updated_at=t.updated_at,
            template_key=t.template_key,
            category=t.category,
            tags=t.tags,
            description=t.description,
            submitted_by=t.submitted_by,
            original_filename=t.original_filename,
            review_note=t.review_note,
            reviewed_at=t.reviewed_at,
        ))

    return CertificateTemplateListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=(total + page_size - 1) // page_size,
    )


@router.post("/templates", response_model=CertificateTemplateResponse, status_code=status.HTTP_201_CREATED)
def create_certificate_template(
    template_data: CertificateTemplateCreate,
    current_user: User = Depends(require_role("super_admin")),
    db: Session = Depends(get_db),
):
    """Create a certificate template."""
    template = CertificateTemplate(
        **template_data.model_dump(),
        creator_user_id=current_user.id,
    )
    db.add(template)
    db.commit()
    db.refresh(template)

    return CertificateTemplateResponse.model_validate(template)


@router.get("/templates/{template_id}", response_model=CertificateTemplateResponse)
def get_certificate_template(
    template_id: int,
    current_user: User = Depends(require_role("super_admin")),
    db: Session = Depends(get_db),
):
    """Get a certificate template."""
    template = db.query(CertificateTemplate).filter(CertificateTemplate.id == template_id).first()
    if not template:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Template not found")

    return CertificateTemplateResponse.model_validate(template)


@router.patch("/templates/{template_id}", response_model=CertificateTemplateResponse)
def update_certificate_template(
    template_id: int,
    template_data: CertificateTemplateUpdate,
    current_user: User = Depends(require_role("super_admin")),
    db: Session = Depends(get_db),
):
    """Update a certificate template."""
    template = db.query(CertificateTemplate).filter(CertificateTemplate.id == template_id).first()
    if not template:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Template not found")

    update_data = template_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(template, field, value)

    db.commit()
    db.refresh(template)

    return CertificateTemplateResponse.model_validate(template)


@router.delete("/templates/{template_id}", response_model=MessageResponse)
def delete_certificate_template(
    template_id: int,
    current_user: User = Depends(require_role("super_admin")),
    db: Session = Depends(get_db),
):
    """Delete a certificate template."""
    template = db.query(CertificateTemplate).filter(CertificateTemplate.id == template_id).first()
    if not template:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Template not found")

    assigned = db.query(EventCertificateSettingsModel.id).filter_by(
        certificate_template_id=template_id
    ).first()
    if assigned:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Unassign this template from its events before deleting it",
        )
    file_path = template_file_path(template.private_file_key)
    db.delete(template)
    db.commit()
    file_path.unlink(missing_ok=True)

    return MessageResponse(message="Template deleted successfully")


# Certificates
@router.get("", response_model=CertificateListResponse)
def list_certificates(
    event_id: Optional[int] = Query(None, description="Filter by event"),
    user_id: Optional[int] = Query(None, description="Filter by user"),
    issue_state: Optional[str] = Query(None, description="Filter by issue state"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: User = Depends(require_role("super_admin")),
    db: Session = Depends(get_db),
):
    """List certificates (admin/event_manager only)."""
    query = (
        db.query(Certificate)
        .options(
            joinedload(Certificate.event),
            joinedload(Certificate.user).joinedload(User.student_profile),
            joinedload(Certificate.registration).joinedload(EventRegistration.event),
        )
    )

    if event_id:
        query = query.filter(Certificate.event_id == event_id)
    if user_id:
        query = query.filter(Certificate.user_id == user_id)
    if issue_state:
        query = query.filter(Certificate.issue_state == issue_state)

    total = query.count()
    certificates = query.order_by(Certificate.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()

    items = []
    for cert in certificates:
        event_title = None
        student_name = None
        student_identifier = None

        if cert.event:
            event_title = cert.event.title

        if cert.user and cert.user.student_profile:
            student_name = cert.user.student_profile.full_name
            student_identifier = cert.user.student_profile.student_identifier

        items.append(CertificateResponse(
            id=cert.id,
            registration_id=cert.registration_id,
            event_id=cert.event_id,
            user_id=cert.user_id,
            template_version=cert.template_version,
            private_pdf_object_key=cert.private_pdf_object_key,
            verification_code=cert.verification_code,
            issue_state=cert.issue_state,
            email_status=cert.email_status,
            email_error=cert.email_error,
            revoked_at=cert.revoked_at,
            reissued_from=cert.reissued_from,
            created_at=cert.created_at,
            updated_at=cert.updated_at,
            event_title=event_title,
            student_name=student_name,
            student_identifier=student_identifier,
        ))

    return CertificateListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=(total + page_size - 1) // page_size,
    )


@router.get("/my", response_model=List[CertificateResponse])
def get_my_certificates(
    current_user: User = Depends(require_role("student", "admin", "event_manager")),
    db: Session = Depends(get_db),
):
    """Get current user's certificates."""
    certificates = (
        db.query(Certificate)
        .options(
            joinedload(Certificate.event),
            joinedload(Certificate.user).joinedload(User.student_profile),
        )
        .filter(Certificate.user_id == current_user.id)
        .order_by(Certificate.created_at.desc())
        .all()
    )

    items = []
    for cert in certificates:
        event_title = None
        student_name = None
        student_identifier = None

        if cert.event:
            event_title = cert.event.title

        if cert.user and cert.user.student_profile:
            student_name = cert.user.student_profile.full_name
            student_identifier = cert.user.student_profile.student_identifier

        items.append(CertificateResponse(
            id=cert.id,
            registration_id=cert.registration_id,
            event_id=cert.event_id,
            user_id=cert.user_id,
            template_version=cert.template_version,
            private_pdf_object_key=cert.private_pdf_object_key,
            verification_code=cert.verification_code,
            issue_state=cert.issue_state,
            email_status=cert.email_status,
            email_error=cert.email_error,
            revoked_at=cert.revoked_at,
            reissued_from=cert.reissued_from,
            created_at=cert.created_at,
            updated_at=cert.updated_at,
            event_title=event_title,
            student_name=student_name,
            student_identifier=student_identifier,
        ))

    return items


@router.post("", response_model=CertificateIssueResponse, status_code=status.HTTP_201_CREATED)
def issue_certificate(
    cert_data: CertificateCreate,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(require_role("super_admin")),
    db: Session = Depends(get_db),
):
    """Generate a PDF certificate for an attended registration."""
    registration = (
        db.query(EventRegistration)
        .options(
            joinedload(EventRegistration.event),
            joinedload(EventRegistration.student).joinedload(User.student_profile),
        )
        .filter(EventRegistration.id == cert_data.registration_id)
        .first()
    )
    if not registration:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Registration not found")

    pdf_path = None
    try:
        certificate, pdf_path = create_attendance_certificate(
            db, registration, current_user.id
        )
        db.commit()
    except ValueError as exc:
        db.rollback()
        if pdf_path:
            pdf_path.unlink(missing_ok=True)
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except Exception:
        db.rollback()
        if pdf_path:
            pdf_path.unlink(missing_ok=True)
        raise

    db.refresh(certificate)

    student_name = None
    student_identifier = None
    if registration.student.student_profile:
        student_name = registration.student.student_profile.full_name
        student_identifier = registration.student.student_profile.student_identifier

    if certificate.email_status == "pending":
        background_tasks.add_task(send_certificate_email, certificate.id)

    return CertificateIssueResponse(
        id=certificate.id,
        registration_id=certificate.registration_id,
        event_id=certificate.event_id,
        user_id=certificate.user_id,
        template_version=certificate.template_version,
        private_pdf_object_key=certificate.private_pdf_object_key,
        verification_code=certificate.verification_code,
        issue_state=certificate.issue_state,
        issued_at=certificate.created_at,
        event_title=registration.event.title,
        student_name=student_name,
        student_identifier=student_identifier,
    )


@router.get("/{certificate_id:int}", response_model=CertificateResponse)
def get_certificate(
    certificate_id: int,
    current_user: User = Depends(require_role("student", "admin", "event_manager")),
    db: Session = Depends(get_db),
):
    """Get a certificate by ID."""
    certificate = (
        db.query(Certificate)
        .options(
            joinedload(Certificate.event),
            joinedload(Certificate.user).joinedload(User.student_profile),
        )
        .filter(Certificate.id == certificate_id)
        .first()
    )
    if not certificate:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Certificate not found")

    # Check ownership or admin
    if certificate.user_id != current_user.id and not _has_active_certificate_admin_role(current_user, db):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")

    event_title = None
    student_name = None
    student_identifier = None

    if certificate.event:
        event_title = certificate.event.title

    if certificate.user and certificate.user.student_profile:
        student_name = certificate.user.student_profile.full_name
        student_identifier = certificate.user.student_profile.student_identifier

    return CertificateResponse(
        id=certificate.id,
        registration_id=certificate.registration_id,
        event_id=certificate.event_id,
        user_id=certificate.user_id,
        template_version=certificate.template_version,
        private_pdf_object_key=certificate.private_pdf_object_key,
        verification_code=certificate.verification_code,
        issue_state=certificate.issue_state,
        email_status=certificate.email_status,
        email_error=certificate.email_error,
        revoked_at=certificate.revoked_at,
        reissued_from=certificate.reissued_from,
        created_at=certificate.created_at,
        updated_at=certificate.updated_at,
        event_title=event_title,
        student_name=student_name,
        student_identifier=student_identifier,
    )


@router.post("/{certificate_id}/revoke", response_model=CertificateResponse)
def revoke_certificate(
    certificate_id: int,
    revoke_data: CertificateRevokeRequest,
    current_user: User = Depends(require_role("super_admin")),
    db: Session = Depends(get_db),
):
    """Revoke a certificate."""
    certificate = db.query(Certificate).filter(Certificate.id == certificate_id).first()
    if not certificate:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Certificate not found")

    if certificate.issue_state == "revoked":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Certificate already revoked")

    certificate.issue_state = "revoked"
    certificate.revoked_at = datetime.utcnow()
    if certificate.email_status in {"pending", "failed"}:
        certificate.email_status = "not_sent"
        certificate.email_error = None
    db.commit()
    db.refresh(certificate)

    event_title = None
    student_name = None
    student_identifier = None

    if certificate.event:
        event_title = certificate.event.title

    if certificate.user and certificate.user.student_profile:
        student_name = certificate.user.student_profile.full_name
        student_identifier = certificate.user.student_profile.student_identifier

    return CertificateResponse(
        id=certificate.id,
        registration_id=certificate.registration_id,
        event_id=certificate.event_id,
        user_id=certificate.user_id,
        template_version=certificate.template_version,
        private_pdf_object_key=certificate.private_pdf_object_key,
        verification_code=certificate.verification_code,
        issue_state=certificate.issue_state,
        email_status=certificate.email_status,
        email_error=certificate.email_error,
        revoked_at=certificate.revoked_at,
        reissued_from=certificate.reissued_from,
        created_at=certificate.created_at,
        updated_at=certificate.updated_at,
        event_title=event_title,
        student_name=student_name,
        student_identifier=student_identifier,
    )


@router.get("/verify/{verification_code}", response_model=CertificateVerifyResponse)
def verify_certificate(
    verification_code: str,
    db: Session = Depends(get_db),
):
    """Public certificate verification by code."""
    certificate = (
        db.query(Certificate)
        .options(
            joinedload(Certificate.event),
            joinedload(Certificate.user).joinedload(User.student_profile),
        )
        .filter(Certificate.verification_code == verification_code)
        .first()
    )

    if not certificate:
        return CertificateVerifyResponse(
            valid=False,
            verification_code=verification_code,
            issue_state="not_found",
        )

    student_name = None
    event_title = None

    if certificate.user and certificate.user.student_profile:
        student_name = certificate.user.student_profile.full_name

    if certificate.event:
        event_title = certificate.event.title

    return CertificateVerifyResponse(
        valid=certificate.issue_state == "issued",
        verification_code=certificate.verification_code,
        student_name=student_name,
        student_identifier=None,
        event_title=event_title,
        issued_at=certificate.created_at,
        issue_state=certificate.issue_state,
        template_version=certificate.template_version,
    )


@router.get("/events/{event_id}/eligible")
def list_certificate_eligible_registrations(
    event_id: int,
    current_user: User = Depends(require_role("super_admin")),
    db: Session = Depends(get_db),
):
    """List active event registrations and their attendance/certificate state."""
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    registrations = (
        db.query(EventRegistration)
        .options(joinedload(EventRegistration.student).joinedload(User.student_profile))
        .filter(
            EventRegistration.event_id == event_id,
            EventRegistration.status.in_(["registered", "approved"]),
        )
        .order_by(EventRegistration.registered_at.desc())
        .all()
    )
    existing = {
        certificate.registration_id: certificate
        for certificate in db.query(Certificate).filter(Certificate.event_id == event_id).all()
    }

    return {
        "event_id": event_id,
        "event_title": event.title,
        "items": [
            {
                "registration_id": registration.id,
                "student_user_id": registration.student_user_id,
                "student_name": (
                    registration.student.student_profile.full_name
                    if registration.student.student_profile
                    else registration.student.email
                ),
                "student_identifier": (
                    registration.student.student_profile.student_identifier
                    if registration.student.student_profile
                    else None
                ),
                "attended": is_registration_attended(
                    db,
                    registration.id,
                    registration.student_user_id,
                    event_id,
                ),
                "certificate_id": (
                    existing[registration.id].id if registration.id in existing else None
                ),
                "certificate_state": (
                    existing[registration.id].issue_state if registration.id in existing else None
                ),
            }
            for registration in registrations
        ],
    }


@router.get("/events/{event_id}/settings", response_model=CertificateEventSettingsSchema)
def get_event_certificate_settings(
    event_id: int,
    current_user: User = Depends(require_role("super_admin")),
    db: Session = Depends(get_db),
):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")
    settings_record = (
        db.query(EventCertificateSettingsModel)
        .filter(EventCertificateSettingsModel.event_id == event_id)
        .first()
    )
    if not settings_record:
        return CertificateEventSettingsSchema()
    return settings_record


@router.put("/events/{event_id}/settings", response_model=CertificateEventSettingsSchema)
def update_event_certificate_settings(
    event_id: int,
    data: CertificateEventSettingsSchema,
    current_user: User = Depends(require_role("super_admin")),
    db: Session = Depends(get_db),
):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    if data.certificate_template_id is not None:
        template = db.query(CertificateTemplate).filter(
            CertificateTemplate.id == data.certificate_template_id,
            CertificateTemplate.status == "approved",
        ).first()
        if not template:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Choose an approved certificate template")
    if data.mail_account_id is not None:
        account = db.query(CertificateMailAccount).filter(
            CertificateMailAccount.id == data.mail_account_id,
            CertificateMailAccount.verified_at.is_not(None),
        ).first()
        if not account:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Choose a verified mail sender")

    settings_record = (
        db.query(EventCertificateSettingsModel)
        .filter(EventCertificateSettingsModel.event_id == event_id)
        .first()
    )
    if not settings_record:
        settings_record = EventCertificateSettingsModel(event_id=event_id)
        db.add(settings_record)
    for field, value in data.model_dump(exclude={"background_key"}).items():
        setattr(settings_record, field, value)
    db.add(
        AuditLog(
            actor_user_id=current_user.id,
            action="certificate.event_settings.update",
            entity_type="event",
            entity_id=event_id,
        )
    )
    db.commit()
    db.refresh(settings_record)
    return settings_record


@router.put("/events/{event_id}/background", status_code=status.HTTP_201_CREATED)
async def upload_event_certificate_background(
    event_id: int,
    background: UploadFile = File(...),
    current_user: User = Depends(require_role("super_admin")),
    db: Session = Depends(get_db),
):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")
    file_bytes = await background.read(8 * 1024 * 1024 + 1)
    try:
        details = inspect_certificate_background(file_bytes)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc

    settings_record = (
        db.query(EventCertificateSettingsModel)
        .filter(EventCertificateSettingsModel.event_id == event_id)
        .first()
    )
    if not settings_record:
        settings_record = EventCertificateSettingsModel(event_id=event_id)
        db.add(settings_record)
        db.flush()
    filename = create_background_filename(event_id, details["extension"])
    path = background_file_path(event_id, filename)
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("xb") as output:
        output.write(file_bytes)
    old_key = settings_record.background_key
    settings_record.background_key = filename
    try:
        db.commit()
    except Exception:
        db.rollback()
        path.unlink(missing_ok=True)
        raise
    if old_key:
        background_file_path(event_id, old_key).unlink(missing_ok=True)
    return {"background_key": filename, "width": details["width"], "height": details["height"]}


@router.get("/events/{event_id}/background")
def get_event_certificate_background(
    event_id: int,
    current_user: User = Depends(require_role("super_admin")),
    db: Session = Depends(get_db),
):
    settings_record = (
        db.query(EventCertificateSettingsModel)
        .filter(EventCertificateSettingsModel.event_id == event_id)
        .first()
    )
    if not settings_record or not settings_record.background_key:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No event certificate background is set")
    path = background_file_path(event_id, settings_record.background_key)
    if not path.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Certificate background file is missing")
    media_type = "image/png" if path.suffix == ".png" else "image/jpeg"
    return FileResponse(path, media_type=media_type, headers={"Cache-Control": "private, no-store"})


@router.delete("/events/{event_id}/background", response_model=MessageResponse)
def delete_event_certificate_background(
    event_id: int,
    current_user: User = Depends(require_role("super_admin")),
    db: Session = Depends(get_db),
):
    settings_record = (
        db.query(EventCertificateSettingsModel)
        .filter(EventCertificateSettingsModel.event_id == event_id)
        .first()
    )
    if not settings_record or not settings_record.background_key:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No event certificate background is set")
    path = background_file_path(event_id, settings_record.background_key)
    settings_record.background_key = None
    db.commit()
    path.unlink(missing_ok=True)
    return MessageResponse(message="Event certificate background removed")


@router.post("/templates/submissions", status_code=status.HTTP_201_CREATED)
async def submit_certificate_template(
    template: UploadFile = File(...),
    display_name: str = Form(..., min_length=3, max_length=120),
    category: str = Form(..., min_length=1, max_length=60),
    tags: str = Form(""),
    description: str = Form(""),
    submitted_by: str = Form(""),
    current_user: User = Depends(require_role("super_admin")),
    db: Session = Depends(get_db),
):
    original_filename = re.split(r"[\\/]", template.filename or "")[-1]
    if not original_filename or len(original_filename) > 255:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Choose a PDF, PNG, or JPEG template")
    if category not in {"participation", "workshop", "volunteer", "achievement", "other"}:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Choose a valid template category")
    if len(tags) > 500 or len(description) > 2000 or len(submitted_by) > 120:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Template submission fields exceed their limits")
    file_bytes = await template.read(8 * 1024 * 1024 + 1)
    if len(file_bytes) > 8 * 1024 * 1024:
        raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="Certificate templates must be 8 MB or smaller")
    try:
        file_type = inspect_submitted_certificate_template(file_bytes, original_filename)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc

    normalized = re.sub(r"[^a-z0-9]+", "_", display_name.lower()).strip("_")[:120]
    if not normalized:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Certificate name must contain letters or numbers")
    filename = create_pdf_template_filename(file_type["extension"])
    path = template_file_path(filename)
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("xb") as output:
        output.write(file_bytes)
    template_record = CertificateTemplate(
        name=display_name.strip(),
        version="1.0",
        private_file_key=filename,
        status="pending",
        template_key=normalized,
        category=category,
        tags=", ".join(part.strip() for part in tags.split(",") if part.strip()),
        description=description.strip() or None,
        submitted_by=submitted_by.strip() or None,
        original_filename=original_filename,
        creator_user_id=current_user.id,
    )
    db.add(template_record)
    db.add(
        AuditLog(
            actor_user_id=current_user.id,
            action="certificate.template.submit",
            entity_type="certificate_template",
            details=f'{{"name":"{normalized}"}}',
        )
    )
    try:
        db.commit()
    except Exception:
        db.rollback()
        path.unlink(missing_ok=True)
        raise
    db.refresh(template_record)
    return CertificateTemplateResponse.model_validate(template_record)


@router.post("/templates/{template_id}/review", response_model=CertificateTemplateResponse)
def review_certificate_template(
    template_id: int,
    request: CertificateTemplateReviewRequest,
    current_user: User = Depends(require_role("super_admin")),
    db: Session = Depends(get_db),
):
    template = db.query(CertificateTemplate).filter(CertificateTemplate.id == template_id).first()
    if not template:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Certificate template not found")
    if request.action == "reject":
        assigned = db.query(EventCertificateSettingsModel.id).filter(
            EventCertificateSettingsModel.certificate_template_id == template_id
        ).first()
        if assigned:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Unassign this template before rejecting it")
    template.status = "approved" if request.action == "approve" else "rejected"
    template.review_note = request.review_note
    template.reviewed_at = datetime.utcnow()
    template.reviewed_by_user_id = current_user.id
    db.add(
        AuditLog(
            actor_user_id=current_user.id,
            action=f"certificate.template.{request.action}",
            entity_type="certificate_template",
            entity_id=template.id,
        )
    )
    db.commit()
    db.refresh(template)
    return CertificateTemplateResponse.model_validate(template)


@router.get("/templates/{template_id}/file")
def download_certificate_template(
    template_id: int,
    current_user: User = Depends(require_role("super_admin")),
    db: Session = Depends(get_db),
):
    template = db.query(CertificateTemplate).filter(CertificateTemplate.id == template_id).first()
    if not template:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Certificate template not found")
    path = template_file_path(template.private_file_key)
    if not path.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Certificate template file is missing")
    return FileResponse(
        path,
        filename=template.original_filename or template.name,
        headers={"Cache-Control": "private, no-store"},
    )


@router.get("/templates/{template_id}/preview")
def preview_certificate_template(
    template_id: int,
    current_user: User = Depends(require_role("super_admin")),
    db: Session = Depends(get_db),
):
    template = db.query(CertificateTemplate).filter(CertificateTemplate.id == template_id).first()
    if not template:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Certificate template not found")
    path = template_file_path(template.private_file_key)
    if not path.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Certificate template file is missing")
    try:
        preview = create_submitted_template_preview(path.read_bytes(), path.name)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
    return Response(content=preview, media_type="image/png", headers={"Cache-Control": "private, no-store"})


@router.get("/my/{certificate_id}/download")
@router.get("/{certificate_id}/download")
def download_certificate_pdf(
    certificate_id: int,
    current_user: User = Depends(require_role("student", "admin", "event_manager")),
    db: Session = Depends(get_db),
):
    certificate = db.query(Certificate).filter(Certificate.id == certificate_id).first()
    if not certificate:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Certificate not found")
    if certificate.user_id != current_user.id and not _has_active_certificate_admin_role(current_user, db):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")
    if certificate.issue_state != "issued":
        raise HTTPException(status_code=status.HTTP_410_GONE, detail="This certificate is no longer valid")
    try:
        path = pdf_file_path(certificate.private_pdf_object_key)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Certificate file reference is invalid") from exc
    if not path.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Certificate PDF is unavailable")
    return FileResponse(
        path,
        media_type="application/pdf",
        filename=f"certificate-{certificate.verification_code}.pdf",
        headers={"Cache-Control": "private, no-store"},
    )


@router.get("/mail-accounts", response_model=List[CertificateMailAccountResponse])
def list_certificate_mail_accounts(
    current_user: User = Depends(require_role("super_admin")),
    db: Session = Depends(get_db),
):
    return db.query(CertificateMailAccount).order_by(CertificateMailAccount.name).all()


@router.post("/mail-accounts", response_model=CertificateMailAccountResponse, status_code=status.HTTP_201_CREATED)
def create_certificate_mail_account(
    request: CertificateMailAccountCreate,
    current_user: User = Depends(require_role("super_admin")),
    db: Session = Depends(get_db),
):
    ciphertext, iv, auth_tag = encrypt_password(request.password)
    account = CertificateMailAccount(
        name=request.name.strip(),
        host=request.host.strip(),
        port=request.port,
        secure=request.secure,
        username=request.username.strip(),
        encrypted_password=ciphertext,
        password_iv=iv,
        password_auth_tag=auth_tag,
        from_email=request.from_email.strip(),
        from_name=request.from_name.strip(),
    )
    db.add(account)
    db.commit()
    db.refresh(account)
    return account


@router.post("/mail-accounts/{account_id}/verify", response_model=MessageResponse)
def verify_certificate_mail_account(
    account_id: int,
    current_user: User = Depends(require_role("super_admin")),
    db: Session = Depends(get_db),
):
    account = db.query(CertificateMailAccount).filter_by(id=account_id).first()
    if not account:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Mail account not found")
    try:
        verify_account(account)
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=f"SMTP verification failed: {str(exc)[:400]}") from exc
    account.verified_at = datetime.utcnow()
    db.commit()
    return MessageResponse(message="SMTP sender verified")


@router.post("/mail-accounts/{account_id}/test", response_model=MessageResponse)
def test_certificate_mail_account(
    account_id: int,
    request: CertificateMailTestRequest,
    current_user: User = Depends(require_role("super_admin")),
):
    try:
        send_test_email(account_id, request.recipient)
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=f"SMTP test failed: {str(exc)[:400]}") from exc
    return MessageResponse(message="Test email sent")


@router.delete("/mail-accounts/{account_id}", response_model=MessageResponse)
def delete_certificate_mail_account(
    account_id: int,
    current_user: User = Depends(require_role("super_admin")),
    db: Session = Depends(get_db),
):
    account = db.query(CertificateMailAccount).filter_by(id=account_id).first()
    if not account:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Mail account not found")
    linked = db.query(EventCertificateSettingsModel.id).filter_by(mail_account_id=account_id).first()
    if linked:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Unassign the sender from its events before deleting it")
    db.delete(account)
    db.commit()
    return MessageResponse(message="Mail account deleted")


@router.post("/{certificate_id}/email", response_model=MessageResponse)
def retry_certificate_email(
    certificate_id: int,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(require_role("super_admin")),
    db: Session = Depends(get_db),
):
    certificate = db.query(Certificate).filter_by(id=certificate_id).first()
    if not certificate:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Certificate not found")
    if certificate.issue_state != "issued":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Cannot email a revoked certificate")
    if certificate.email_status not in {"failed", "not_sent"}:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Only failed or unsent certificate emails can be retried")
    certificate.email_status = "pending"
    certificate.email_error = None
    db.commit()
    background_tasks.add_task(send_certificate_email, certificate.id)
    return MessageResponse(message="Certificate email queued")


@router.post("/events/{event_id}/certificate-emails/retry-failed")
def retry_failed_event_certificate_emails(
    event_id: int,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(require_role("super_admin")),
    db: Session = Depends(get_db),
):
    event = db.query(Event).filter_by(id=event_id).first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")
    certificates = db.query(Certificate).filter(
        Certificate.event_id == event_id,
        Certificate.issue_state == "issued",
        Certificate.email_status == "failed",
    ).all()
    for certificate in certificates:
        certificate.email_status = "pending"
        certificate.email_error = None
        background_tasks.add_task(send_certificate_email, certificate.id)
    db.commit()
    return {"queued_count": len(certificates)}
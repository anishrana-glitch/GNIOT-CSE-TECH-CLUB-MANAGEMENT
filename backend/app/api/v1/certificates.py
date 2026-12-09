"""Certificates API routes."""

from datetime import datetime
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user, require_role
from app.database import get_db
from app.models.certificate import Certificate
from app.models.certificate_template import CertificateTemplate
from app.models.event_registration import EventRegistration
from app.models.event import Event
from app.models.user import User
from app.models.student_profile import StudentProfile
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
import uuid

router = APIRouter(tags=["certificates"])


# Certificate Templates
@router.get("/templates", response_model=CertificateTemplateListResponse)
def list_certificate_templates(
    status_filter: Optional[str] = Query(None, alias="status"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: User = Depends(require_role("admin", "event_manager")),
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
    current_user: User = Depends(require_role("admin", "event_manager")),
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
    current_user: User = Depends(require_role("admin", "event_manager")),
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
    current_user: User = Depends(require_role("admin", "event_manager")),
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
    current_user: User = Depends(require_role("admin")),
    db: Session = Depends(get_db),
):
    """Delete a certificate template."""
    template = db.query(CertificateTemplate).filter(CertificateTemplate.id == template_id).first()
    if not template:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Template not found")

    db.delete(template)
    db.commit()

    return MessageResponse(message="Template deleted successfully")


# Certificates
@router.get("", response_model=CertificateListResponse)
def list_certificates(
    event_id: Optional[int] = Query(None, description="Filter by event"),
    user_id: Optional[int] = Query(None, description="Filter by user"),
    issue_state: Optional[str] = Query(None, description="Filter by issue state"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: User = Depends(require_role("admin", "event_manager")),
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
    current_user: User = Depends(get_current_user),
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
    current_user: User = Depends(require_role("admin", "event_manager")),
    db: Session = Depends(get_db),
):
    """Issue a certificate for a registration."""
    # Verify registration exists and is approved
    registration = db.query(EventRegistration).filter(
        EventRegistration.id == cert_data.registration_id,
        EventRegistration.status.in_(["approved", "registered"]),
    ).first()
    if not registration:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Registration not found or not approved")

    # Check if certificate already exists
    existing = db.query(Certificate).filter(Certificate.registration_id == cert_data.registration_id).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Certificate already issued for this registration")

    # Verify event
    event = db.query(Event).filter(Event.id == registration.event_id).first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    # Verify user
    user = db.query(User).filter(User.id == registration.student_user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found")

    # Generate unique verification code
    verification_code = f"GTC-{uuid.uuid4().hex[:12].upper()}"

    # Create certificate
    certificate = Certificate(
        registration_id=cert_data.registration_id,
        event_id=registration.event_id,
        user_id=registration.student_user_id,
        template_version=cert_data.template_version,
        private_pdf_object_key=cert_data.private_pdf_object_key,
        verification_code=verification_code,
        issue_state="issued",
    )
    db.add(certificate)
    db.commit()
    db.refresh(certificate)

    student_name = None
    student_identifier = None
    if user.student_profile:
        student_name = user.student_profile.full_name
        student_identifier = user.student_profile.student_identifier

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
        event_title=event.title,
        student_name=student_name,
        student_identifier=student_identifier,
    )


@router.get("/{certificate_id}", response_model=CertificateResponse)
def get_certificate(
    certificate_id: int,
    current_user: User = Depends(get_current_user),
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
    if certificate.user_id != current_user.id:
        user_roles = [ur.role.name for ur in current_user.user_roles]
        if not any(r in user_roles for r in ["admin", "event_manager"]):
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
    current_user: User = Depends(require_role("admin", "event_manager")),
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
    student_identifier = None
    event_title = None

    if certificate.user and certificate.user.student_profile:
        student_name = certificate.user.student_profile.full_name
        student_identifier = certificate.user.student_profile.student_identifier

    if certificate.event:
        event_title = certificate.event.title

    return CertificateVerifyResponse(
        valid=certificate.issue_state == "issued",
        verification_code=certificate.verification_code,
        student_name=student_name,
        student_identifier=student_identifier,
        event_title=event_title,
        issued_at=certificate.created_at,
        issue_state=certificate.issue_state,
        template_version=certificate.template_version,
    )
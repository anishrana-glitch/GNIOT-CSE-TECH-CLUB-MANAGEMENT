"""Registrations API routes."""

from datetime import datetime
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_
from sqlalchemy.orm import Session, joinedload

from app.auth import require_role
from app.database import get_db
from app.models.event import Event
from app.models.event_registration import EventRegistration
from app.models.registration import Registration
from app.models.registration_status_history import RegistrationStatusHistory
from app.models.user import User
from app.models.student_profile import StudentProfile
from app.schemas.registration import (
    RegistrationResponse,
    RegistrationStatusHistoryResponse,
    RegistrationListResponse,
    StudentRegistrationResponse,
    CheckInResponse,
)
from app.schemas.base import MessageResponse

router = APIRouter(tags=["registrations"])


@router.get("", response_model=RegistrationListResponse)
def list_registrations(
    event_id: Optional[int] = Query(None, description="Filter by event"),
    student_id: Optional[int] = Query(None, description="Filter by student"),
    status_filter: Optional[str] = Query(None, alias="status"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: User = Depends(require_role("admin", "event_manager")),
    db: Session = Depends(get_db),
):
    """List all registrations (admin/event_manager only)."""
    query = (
        db.query(Registration)
        .options(
            joinedload(Registration.event),
            joinedload(Registration.student).joinedload(StudentProfile.user),
        )
    )

    if event_id:
        query = query.filter(Registration.event_id == event_id)
    if student_id:
        query = query.filter(Registration.student_id == student_id)
    if status_filter:
        # This would need a status field on Registration model
        pass

    total = query.count()
    registrations = query.order_by(Registration.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    checked_in_registration_ids = {
        registration_id
        for (registration_id,) in db.query(AttendanceRecord.registration_id)
        .filter(
            AttendanceRecord.student_user_id == current_user.id,
            AttendanceRecord.status == "present",
        )
        .all()
    }

    items = []
    for reg in registrations:
        event_title = None
        event_slug = None
        student_name = None
        student_identifier = None

        if reg.event:
            event_title = reg.event.title
            event_slug = reg.event.slug

        if reg.student and reg.student.user:
            student_name = reg.student.full_name
            student_identifier = reg.student.student_identifier

        items.append(RegistrationResponse(
            id=reg.id,
            event_id=reg.event_id,
            student_user_id=reg.student_id,
            seat=reg.seat,
            mode=reg.mode,
            checked_in=reg.checked_in,
            created_at=reg.created_at,
            updated_at=reg.updated_at,
            event_title=event_title,
            event_slug=event_slug,
            student_name=student_name,
            student_identifier=student_identifier,
        ))

    return RegistrationListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=(total + page_size - 1) // page_size,
    )


@router.get("/my", response_model=List[StudentRegistrationResponse])
def get_my_registrations(
    current_user: User = Depends(require_role("student")),
    db: Session = Depends(get_db),
):
    """Get current user's registrations with event details."""
    from app.models.attendance import AttendanceRecord

    # Get EventRegistrations for the current user
    event_regs = (
        db.query(EventRegistration)
        .options(
            joinedload(EventRegistration.event),
        )
        .filter(EventRegistration.student_user_id == current_user.id)
        .order_by(EventRegistration.registered_at.desc())
        .all()
    )
    checked_in_registration_ids = {
        registration_id
        for (registration_id,) in db.query(AttendanceRecord.registration_id)
        .filter(
            AttendanceRecord.student_user_id == current_user.id,
            AttendanceRecord.status == "present",
        )
        .all()
    }

    items = []
    for er in event_regs:
        if not er.event:
            continue

        # Check if certificate exists
        from app.models.certificate import Certificate
        cert = db.query(Certificate).filter(
            Certificate.registration_id == er.id,
            Certificate.issue_state == "issued",
        ).first()

        items.append(StudentRegistrationResponse(
            id=er.id,
            event_id=er.event.id,
            event_title=er.event.title,
            event_slug=er.event.slug,
            event_date=er.event.starts_at.strftime("%Y-%m-%d"),
            event_time=er.event.starts_at.strftime("%H:%M"),
            event_venue=er.event.venue,
            event_category="Club event",
            event_mentor=None,
            status=er.status,
            registered_at=er.registered_at,
            checked_in=er.id in checked_in_registration_ids,
            seat=(
                current_user.student_profile.seat
                if current_user.student_profile
                else None
            ),
            certificate_issued=cert is not None,
            certificate_verification_code=cert.verification_code if cert else None,
        ))

    return items


@router.get("/my/legacy", response_model=List[RegistrationResponse])
def get_my_legacy_registrations(
    current_user: User = Depends(require_role("student")),
    db: Session = Depends(get_db),
):
    """Get current user's legacy registrations."""
    # Get student profile
    profile = db.query(StudentProfile).filter(StudentProfile.user_id == current_user.id).first()
    if not profile:
        return []

    registrations = (
        db.query(Registration)
        .options(
            joinedload(Registration.event),
            joinedload(Registration.student),
        )
        .filter(Registration.student_id == current_user.id)
        .order_by(Registration.created_at.desc())
        .all()
    )

    items = []
    for reg in registrations:
        event_title = None
        event_slug = None
        student_name = None
        student_identifier = None

        if reg.event:
            event_title = reg.event.title
            event_slug = reg.event.slug

        if reg.student:
            student_name = reg.student.full_name
            student_identifier = reg.student.student_identifier

        items.append(RegistrationResponse(
            id=reg.id,
            event_id=reg.event_id,
            student_user_id=reg.student_id,
            seat=reg.seat,
            mode=reg.mode,
            checked_in=reg.checked_in,
            created_at=reg.created_at,
            updated_at=reg.updated_at,
            event_title=event_title,
            event_slug=event_slug,
            student_name=student_name,
            student_identifier=student_identifier,
        ))

    return items


@router.get("/{registration_id}/status-history", response_model=List[RegistrationStatusHistoryResponse])
def get_registration_status_history(
    registration_id: int,
    current_user: User = Depends(require_role("student")),
    db: Session = Depends(get_db),
):
    """Get status history for a registration."""
    # Check ownership or admin
    reg = db.query(EventRegistration).filter(EventRegistration.id == registration_id).first()
    if not reg:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Registration not found")

    if reg.student_user_id != current_user.id:
        # Check if admin/event_manager
        user_roles = [ur.role.name for ur in current_user.user_roles]
        if not any(r in user_roles for r in ["admin", "event_manager"]):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")

    history = (
        db.query(RegistrationStatusHistory)
        .options(joinedload(RegistrationStatusHistory.actor).joinedload(User.student_profile))
        .filter(RegistrationStatusHistory.registration_id == registration_id)
        .order_by(RegistrationStatusHistory.changed_at.desc())
        .all()
    )

    items = []
    for h in history:
        actor_name = None
        if h.actor and h.actor.student_profile:
            actor_name = h.actor.student_profile.full_name

        items.append(RegistrationStatusHistoryResponse(
            id=h.id,
            registration_id=h.registration_id,
            previous_status=h.previous_status,
            new_status=h.new_status,
            actor_user_id=h.actor_user_id,
            reason=h.reason,
            changed_at=h.changed_at,
            actor_name=actor_name,
        ))

    return items


@router.post("/{event_id}/check-in", response_model=CheckInResponse)
def check_in_event(
    event_id: int,
    current_user: User = Depends(require_role("student")),
    db: Session = Depends(get_db),
):
    """Check in to an event (student self check-in)."""
    # Verify registration exists and is approved
    event_reg = (
        db.query(EventRegistration)
        .filter(
            EventRegistration.event_id == event_id,
            EventRegistration.student_user_id == current_user.id,
            EventRegistration.status.in_(["registered", "approved"]),
        )
        .first()
    )
    if not event_reg:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No active registration found")

    # Check for existing attendance record
    from app.models.attendance import AttendanceRecord, AttendanceSession
    session = db.query(AttendanceSession).filter(
        AttendanceSession.event_id == event_id,
        AttendanceSession.is_active == True,
    ).first()

    if session:
        existing_attendance = db.query(AttendanceRecord).filter(
            AttendanceRecord.session_id == session.id,
            AttendanceRecord.student_user_id == current_user.id,
        ).first()
        if existing_attendance:
            return CheckInResponse(
                checked_in=True,
                message="Already checked in",
                seat=current_user.student_profile.seat if current_user.student_profile else None,
                points_awarded=0,
                registration_id=event_reg.id,
            )

        # Create attendance record
        attendance = AttendanceRecord(
            session_id=session.id,
            registration_id=event_reg.id,
            student_user_id=current_user.id,
            marking_actor_user_id=current_user.id,
            method="qr_scan",
            status="present",
        )
        db.add(attendance)

    # Also update legacy registration
    legacy_reg = db.query(Registration).filter(
        Registration.event_id == event_id,
        Registration.student_id == current_user.id,
    ).first()
    if legacy_reg:
        legacy_reg.checked_in = True

    db.commit()

    seat = current_user.student_profile.seat if current_user.student_profile else None
    points_awarded = 50

    return CheckInResponse(
        checked_in=True,
        message=f"Checked in successfully! +{points_awarded} points",
        seat=seat,
        points_awarded=points_awarded,
        registration_id=event_reg.id,
    )


@router.delete("/{event_id}/check-in", response_model=CheckInResponse)
def cancel_check_in(
    event_id: int,
    current_user: User = Depends(require_role("student")),
    db: Session = Depends(get_db),
):
    """Cancel check-in for an event."""
    event_reg = (
        db.query(EventRegistration)
        .filter(
            EventRegistration.event_id == event_id,
            EventRegistration.student_user_id == current_user.id,
        )
        .first()
    )
    if not event_reg:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No registration found")

    # Remove attendance record
    from app.models.attendance import AttendanceRecord, AttendanceSession
    session = db.query(AttendanceSession).filter(
        AttendanceSession.event_id == event_id,
        AttendanceSession.is_active == True,
    ).first()

    if session:
        attendance = db.query(AttendanceRecord).filter(
            AttendanceRecord.session_id == session.id,
            AttendanceRecord.student_user_id == current_user.id,
        ).first()
        if attendance:
            db.delete(attendance)

    # Update legacy registration
    legacy_reg = db.query(Registration).filter(
        Registration.event_id == event_id,
        Registration.student_id == current_user.id,
    ).first()
    if legacy_reg:
        legacy_reg.checked_in = False

    db.commit()

    return CheckInResponse(
        checked_in=False,
        message="Check-in cancelled",
        seat=None,
        points_awarded=0,
        registration_id=event_reg.id,
    )


# Admin check-in
@router.post("/admin/{event_id}/check-in/{student_user_id}", response_model=CheckInResponse)
def admin_check_in_student(
    event_id: int,
    student_user_id: int,
    current_user: User = Depends(require_role("admin", "event_manager")),
    db: Session = Depends(get_db),
):
    """Admin check-in a student (admin/event_manager only)."""
    event_reg = (
        db.query(EventRegistration)
        .filter(
            EventRegistration.event_id == event_id,
            EventRegistration.student_user_id == student_user_id,
            EventRegistration.status.in_(["registered", "approved"]),
        )
        .first()
    )
    if not event_reg:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No active registration found")

    from app.models.attendance import AttendanceRecord, AttendanceSession
    session = db.query(AttendanceSession).filter(
        AttendanceSession.event_id == event_id,
        AttendanceSession.is_active == True,
    ).first()

    if session:
        existing_attendance = db.query(AttendanceRecord).filter(
            AttendanceRecord.session_id == session.id,
            AttendanceRecord.student_user_id == student_user_id,
        ).first()
        if existing_attendance:
            student = db.query(User).filter(User.id == student_user_id).first()
            seat = student.student_profile.seat if student and student.student_profile else None
            return CheckInResponse(
                checked_in=True,
                message="Already checked in",
                seat=seat,
                points_awarded=0,
                registration_id=event_reg.id,
            )

        attendance = AttendanceRecord(
            session_id=session.id,
            registration_id=event_reg.id,
            student_user_id=student_user_id,
            marking_actor_user_id=current_user.id,
            method="manual",
            status="present",
        )
        db.add(attendance)

    legacy_reg = db.query(Registration).filter(
        Registration.event_id == event_id,
        Registration.student_id == student_user_id,
    ).first()
    if legacy_reg:
        legacy_reg.checked_in = True

    db.commit()

    student = db.query(User).filter(User.id == student_user_id).first()
    seat = student.student_profile.seat if student and student.student_profile else None

    return CheckInResponse(
        checked_in=True,
        message="Student checked in by admin",
        seat=seat,
        points_awarded=50,
        registration_id=event_reg.id,
    )
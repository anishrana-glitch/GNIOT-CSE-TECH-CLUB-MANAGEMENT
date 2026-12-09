"""Attendance API routes."""

from datetime import datetime
from typing import Optional, List
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user, require_role
from app.database import get_db
from app.models.attendance import AttendanceSession, AttendanceRecord
from app.models.certificate import Certificate
from app.models.event import Event
from app.models.event_registration import EventRegistration
from app.models.user import User
from app.models.student_profile import StudentProfile
from app.schemas.attendance import (
    AttendanceSessionCreate,
    AttendanceSessionUpdate,
    AttendanceSessionResponse,
    AttendanceSessionListResponse,
    AttendanceRecordCreate,
    AttendanceRecordUpdate,
    AttendanceRecordResponse,
    AttendanceRecordListResponse,
    CheckInRequest,
    CheckInResponse,
    AttendanceRosterResponse,
    RosterItem,
)
from app.schemas.base import MessageResponse
from app.certificates.mail import send_certificate_email
from app.certificates.service import issue_certificate as create_attendance_certificate

router = APIRouter(tags=["attendance"])


@router.get("/sessions", response_model=AttendanceSessionListResponse)
def list_attendance_sessions(
    event_id: Optional[int] = Query(None, description="Filter by event"),
    is_active: Optional[bool] = Query(None, description="Filter by active status"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: User = Depends(require_role("admin", "event_manager")),
    db: Session = Depends(get_db),
):
    """List attendance sessions (admin/event_manager only)."""
    query = (
        db.query(AttendanceSession)
        .options(joinedload(AttendanceSession.event))
    )

    if event_id:
        query = query.filter(AttendanceSession.event_id == event_id)
    if is_active is not None:
        query = query.filter(AttendanceSession.is_active == is_active)

    total = query.count()
    sessions = query.order_by(AttendanceSession.starts_at.desc()).offset((page - 1) * page_size).limit(page_size).all()

    items = []
    for session in sessions:
        checked_in_count = db.query(AttendanceRecord).filter(
            AttendanceRecord.session_id == session.id,
            AttendanceRecord.status == "present",
        ).count()

        event_title = None
        if session.event:
            event_title = session.event.title

        items.append(AttendanceSessionResponse(
            id=session.id,
            event_id=session.event_id,
            session_name=session.session_name,
            starts_at=session.starts_at,
            ends_at=session.ends_at,
            location=session.location,
            qr_code_data=session.qr_code_data,
            is_active=session.is_active,
            created_at=session.created_at,
            updated_at=session.updated_at,
            event_title=event_title,
            checked_in_count=checked_in_count,
        ))

    return AttendanceSessionListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=(total + page_size - 1) // page_size,
    )


@router.post("/sessions", response_model=AttendanceSessionResponse, status_code=status.HTTP_201_CREATED)
def create_attendance_session(
    session_data: AttendanceSessionCreate,
    current_user: User = Depends(require_role("admin", "event_manager")),
    db: Session = Depends(get_db),
):
    """Create an attendance session."""
    event = db.query(Event).filter(Event.id == session_data.event_id).first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    # Generate QR code data if not provided
    qr_code_data = session_data.qr_code_data or f"checkin:{session_data.event_id}:{datetime.utcnow().timestamp()}"

    session = AttendanceSession(
        event_id=session_data.event_id,
        session_name=session_data.session_name,
        starts_at=session_data.starts_at,
        ends_at=session_data.ends_at,
        location=session_data.location,
        qr_code_data=qr_code_data,
        is_active=True,
    )
    db.add(session)
    db.commit()
    db.refresh(session)

    return AttendanceSessionResponse(
        id=session.id,
        event_id=session.event_id,
        session_name=session.session_name,
        starts_at=session.starts_at,
        ends_at=session.ends_at,
        location=session.location,
        qr_code_data=session.qr_code_data,
        is_active=session.is_active,
        created_at=session.created_at,
        updated_at=session.updated_at,
        event_title=event.title,
        checked_in_count=0,
    )


@router.get("/sessions/{session_id}", response_model=AttendanceSessionResponse)
def get_attendance_session(
    session_id: int,
    current_user: User = Depends(require_role("admin", "event_manager")),
    db: Session = Depends(get_db),
):
    """Get an attendance session."""
    session = (
        db.query(AttendanceSession)
        .options(joinedload(AttendanceSession.event))
        .filter(AttendanceSession.id == session_id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")

    checked_in_count = db.query(AttendanceRecord).filter(
        AttendanceRecord.session_id == session.id,
        AttendanceRecord.status == "present",
    ).count()

    event_title = None
    if session.event:
        event_title = session.event.title

    return AttendanceSessionResponse(
        id=session.id,
        event_id=session.event_id,
        session_name=session.session_name,
        starts_at=session.starts_at,
        ends_at=session.ends_at,
        location=session.location,
        qr_code_data=session.qr_code_data,
        is_active=session.is_active,
        created_at=session.created_at,
        updated_at=session.updated_at,
        event_title=event_title,
        checked_in_count=checked_in_count,
    )


@router.patch("/sessions/{session_id}", response_model=AttendanceSessionResponse)
def update_attendance_session(
    session_id: int,
    session_data: AttendanceSessionUpdate,
    current_user: User = Depends(require_role("admin", "event_manager")),
    db: Session = Depends(get_db),
):
    """Update an attendance session."""
    session = db.query(AttendanceSession).filter(AttendanceSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")

    update_data = session_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(session, field, value)

    db.commit()
    db.refresh(session)

    checked_in_count = db.query(AttendanceRecord).filter(
        AttendanceRecord.session_id == session.id,
        AttendanceRecord.status == "present",
    ).count()

    event_title = None
    if session.event:
        event_title = session.event.title

    return AttendanceSessionResponse(
        id=session.id,
        event_id=session.event_id,
        session_name=session.session_name,
        starts_at=session.starts_at,
        ends_at=session.ends_at,
        location=session.location,
        qr_code_data=session.qr_code_data,
        is_active=session.is_active,
        created_at=session.created_at,
        updated_at=session.updated_at,
        event_title=event_title,
        checked_in_count=checked_in_count,
    )


@router.delete("/sessions/{session_id}", response_model=MessageResponse)
def delete_attendance_session(
    session_id: int,
    current_user: User = Depends(require_role("admin")),
    db: Session = Depends(get_db),
):
    """Delete an attendance session."""
    session = db.query(AttendanceSession).filter(AttendanceSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")

    db.delete(session)
    db.commit()

    return MessageResponse(message="Session deleted successfully")


@router.get("/records", response_model=AttendanceRecordListResponse)
def list_attendance_records(
    session_id: Optional[int] = Query(None, description="Filter by session"),
    student_id: Optional[int] = Query(None, description="Filter by student"),
    status_filter: Optional[str] = Query(None, alias="status"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: User = Depends(require_role("admin", "event_manager")),
    db: Session = Depends(get_db),
):
    """List attendance records (admin/event_manager only)."""
    query = (
        db.query(AttendanceRecord)
        .options(
            joinedload(AttendanceRecord.session).joinedload(AttendanceSession.event),
            joinedload(AttendanceRecord.student).joinedload(User.student_profile),
            joinedload(AttendanceRecord.marking_actor).joinedload(User.student_profile),
            joinedload(AttendanceRecord.registration).joinedload(EventRegistration.event),
        )
    )

    if session_id:
        query = query.filter(AttendanceRecord.session_id == session_id)
    if student_id:
        query = query.filter(AttendanceRecord.student_user_id == student_id)
    if status_filter:
        query = query.filter(AttendanceRecord.status == status_filter)

    total = query.count()
    records = query.order_by(AttendanceRecord.marked_at.desc()).offset((page - 1) * page_size).limit(page_size).all()

    items = []
    for record in records:
        student_name = None
        student_identifier = None
        student_seat = None
        event_title = None
        session_name = None
        marking_actor_name = None

        if record.student and record.student.student_profile:
            student_name = record.student.student_profile.full_name
            student_identifier = record.student.student_profile.student_identifier
            student_seat = record.student.student_profile.seat

        if record.session and record.session.event:
            event_title = record.session.event.title

        if record.session:
            session_name = record.session.session_name

        if record.marking_actor and record.marking_actor.student_profile:
            marking_actor_name = record.marking_actor.student_profile.full_name

        items.append(AttendanceRecordResponse(
            id=record.id,
            session_id=record.session_id,
            registration_id=record.registration_id,
            student_user_id=record.student_user_id,
            marking_actor_user_id=record.marking_actor_user_id,
            method=record.method,
            status=record.status,
            notes=record.notes,
            marked_at=record.marked_at,
            student_name=student_name,
            student_identifier=student_identifier,
            student_seat=student_seat,
            event_title=event_title,
            session_name=session_name,
            marking_actor_name=marking_actor_name,
        ))

    return AttendanceRecordListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=(total + page_size - 1) // page_size,
    )


@router.post("/records", response_model=AttendanceRecordResponse, status_code=status.HTTP_201_CREATED)
def create_attendance_record(
    record_data: AttendanceRecordCreate,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(require_role("admin", "event_manager")),
    db: Session = Depends(get_db),
):
    """Create an attendance record (manual check-in)."""
    session = db.query(AttendanceSession).filter(AttendanceSession.id == record_data.session_id).first()
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")

    registration = db.query(EventRegistration).filter(EventRegistration.id == record_data.registration_id).first()
    if not registration:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Registration not found")
    if registration.event_id != session.event_id:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Registration does not belong to this attendance session's event")

    # Check if already exists
    existing = db.query(AttendanceRecord).filter(
        AttendanceRecord.session_id == record_data.session_id,
        AttendanceRecord.student_user_id == registration.student_user_id,
    ).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Attendance record already exists")

    record = AttendanceRecord(
        session_id=record_data.session_id,
        registration_id=record_data.registration_id,
        student_user_id=registration.student_user_id,
        marking_actor_user_id=current_user.id,
        method=record_data.method,
        status=record_data.status,
        notes=record_data.notes,
    )
    db.add(record)
    pdf_path = None
    certificate = None
    try:
        db.flush()
        if record.status == "present":
            existing_certificate = db.query(Certificate).filter(
                Certificate.registration_id == registration.id,
                Certificate.issue_state == "issued",
            ).first()
            if not existing_certificate:
                certificate, pdf_path = create_attendance_certificate(
                    db, registration, current_user.id
                )
        db.commit()
    except Exception:
        db.rollback()
        if pdf_path:
            pdf_path.unlink(missing_ok=True)
        raise
    db.refresh(record)
    if certificate and certificate.email_status == "pending":
        background_tasks.add_task(send_certificate_email, certificate.id)

    student_name = None
    student_identifier = None
    student_seat = None
    event_title = None
    session_name = None
    marking_actor_name = None

    if record.student and record.student.student_profile:
        student_name = record.student.student_profile.full_name
        student_identifier = record.student.student_profile.student_identifier
        student_seat = record.student.student_profile.seat

    if record.session and record.session.event:
        event_title = record.session.event.title

    if record.session:
        session_name = record.session.session_name

    if record.marking_actor and record.marking_actor.student_profile:
        marking_actor_name = record.marking_actor.student_profile.full_name

    return AttendanceRecordResponse(
        id=record.id,
        session_id=record.session_id,
        registration_id=record.registration_id,
        student_user_id=record.student_user_id,
        marking_actor_user_id=record.marking_actor_user_id,
        method=record.method,
        status=record.status,
        notes=record.notes,
        marked_at=record.marked_at,
        student_name=student_name,
        student_identifier=student_identifier,
        student_seat=student_seat,
        event_title=event_title,
        session_name=session_name,
        marking_actor_name=marking_actor_name,
    )


@router.get("/roster/{session_id}", response_model=AttendanceRosterResponse)
def get_attendance_roster(
    session_id: int,
    current_user: User = Depends(require_role("admin", "event_manager")),
    db: Session = Depends(get_db),
):
    """Get attendance roster for a session."""
    session = (
        db.query(AttendanceSession)
        .options(joinedload(AttendanceSession.event))
        .filter(AttendanceSession.id == session_id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")

    # Get all registrations for the event
    registrations = (
        db.query(EventRegistration)
        .options(
            joinedload(EventRegistration.student).joinedload(User.student_profile),
        )
        .filter(
            EventRegistration.event_id == session.event_id,
            EventRegistration.status.in_(["registered", "approved"]),
        )
        .all()
    )

    # Get attendance records for this session
    attendance_records = {
        ar.student_user_id: ar
        for ar in db.query(AttendanceRecord).filter(AttendanceRecord.session_id == session_id).all()
    }

    roster = []
    checked_in_count = 0
    for reg in registrations:
        student_name = ""
        student_identifier = ""
        student_seat = None
        if reg.student and reg.student.student_profile:
            student_name = reg.student.student_profile.full_name
            student_identifier = reg.student.student_profile.student_identifier
            student_seat = reg.student.student_profile.seat

        ar = attendance_records.get(reg.student_user_id)
        status = "absent"
        checked_in_at = None
        method = None

        if ar:
            status = ar.status
            checked_in_at = ar.marked_at
            method = ar.method
            if ar.status == "present":
                checked_in_count += 1

        roster.append(RosterItem(
            registration_id=reg.id,
            student_user_id=reg.student_user_id,
            student_name=student_name,
            student_identifier=student_identifier,
            student_seat=student_seat,
            status=status,
            checked_in_at=checked_in_at,
            method=method,
        ))

    return AttendanceRosterResponse(
        session_id=session.id,
        session_name=session.session_name,
        event_id=session.event_id,
        event_title=session.event.title if session.event else "",
        starts_at=session.starts_at,
        ends_at=session.ends_at,
        location=session.location,
        total_registered=len(registrations),
        total_checked_in=checked_in_count,
        roster=roster,
    )


@router.post("/check-in", response_model=CheckInResponse)
def student_check_in(
    request: CheckInRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Student self check-in via QR code."""
    session = db.query(AttendanceSession).filter(
        AttendanceSession.id == request.session_id,
        AttendanceSession.is_active == True,
    ).first()
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found or not active")

    # Verify registration
    registration = db.query(EventRegistration).filter(
        EventRegistration.event_id == session.event_id,
        EventRegistration.student_user_id == current_user.id,
        EventRegistration.status.in_(["registered", "approved"]),
    ).first()
    if not registration:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not registered for this event")

    # Check if already checked in
    existing = db.query(AttendanceRecord).filter(
        AttendanceRecord.session_id == session.id,
        AttendanceRecord.student_user_id == current_user.id,
    ).first()
    if existing:
        seat = current_user.student_profile.seat if current_user.student_profile else None
        return CheckInResponse(
            checked_in=True,
            message="Already checked in",
            session_id=session.id,
            student_user_id=current_user.id,
            student_name=current_user.student_profile.full_name if current_user.student_profile else None,
            student_seat=seat,
            points_awarded=0,
        )

    # Create attendance record
    record = AttendanceRecord(
        session_id=session.id,
        registration_id=registration.id,
        student_user_id=current_user.id,
        marking_actor_user_id=current_user.id,
        method="qr_scan",
        status="present",
    )
    db.add(record)
    pdf_path = None
    certificate = None
    try:
        db.flush()
        existing_certificate = db.query(Certificate).filter(
            Certificate.registration_id == registration.id,
            Certificate.issue_state == "issued",
        ).first()
        if not existing_certificate:
            certificate, pdf_path = create_attendance_certificate(
                db, registration, current_user.id
            )
        db.commit()
    except Exception:
        db.rollback()
        if pdf_path:
            pdf_path.unlink(missing_ok=True)
        raise
    if certificate and certificate.email_status == "pending":
        background_tasks.add_task(send_certificate_email, certificate.id)

    seat = current_user.student_profile.seat if current_user.student_profile else None

    return CheckInResponse(
        checked_in=True,
        message=f"Checked in successfully! +50 points",
        session_id=session.id,
        student_user_id=current_user.id,
        student_name=current_user.student_profile.full_name if current_user.student_profile else None,
        student_seat=seat,
        points_awarded=50,
    )
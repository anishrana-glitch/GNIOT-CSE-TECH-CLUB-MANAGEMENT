"""Events API routes."""

from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user_optional, require_role
from app.database import get_db
from app.models.event import Event
from app.models.event_registration import EventRegistration
from app.models.registration import Registration
from app.models.event_status_history import EventStatusHistory
from app.models.user import User
from app.models.student_profile import StudentProfile
from app.schemas.event import (
    EventCreate,
    EventUpdate,
    EventStatusUpdate,
    EventResponse,
    EventListResponse,
    EventRegistrationResponse,
    EventRegistrationListResponse,
    RegistrationToggleResponse,
    CheckInResponse,
)
from app.schemas.base import MessageResponse

router = APIRouter(tags=["events"])


def _build_event_response(event: Event, current_user_id: Optional[int] = None) -> EventResponse:
    """Build event response with computed fields."""
    registered_count = sum(
        registration.status in {"registered", "approved"}
        for registration in event.registrations
    )

    is_registered = False
    registration_status = None
    if current_user_id:
        reg = next(
            (
                r
                for r in event.registrations
                if r.student_user_id == current_user_id
                and r.status in {"registered", "approved", "pending", "waitlisted"}
            ),
            None,
        )
        if reg:
            is_registered = True
            registration_status = reg.status

    creator_name = None
    if event.creator and event.creator.student_profile:
        creator_name = event.creator.student_profile.full_name

    return EventResponse(
        id=event.id,
        slug=event.slug,
        title=event.title,
        description=event.description,
        venue=event.venue,
        starts_at=event.starts_at,
        ends_at=event.ends_at,
        timezone=event.timezone,
        registration_open_at=event.registration_open_at,
        registration_close_at=event.registration_close_at,
        capacity=event.capacity,
        visibility=event.visibility,
        status=event.status,
        approval_required=event.approval_required,
        waitlist_enabled=event.waitlist_enabled,
        created_by=event.created_by,
        updated_by=event.updated_by,
        created_at=event.created_at,
        updated_at=event.updated_at,
        creator_name=creator_name,
        registered_count=registered_count,
        is_registered=is_registered,
        registration_status=registration_status,
    )


@router.get("", response_model=EventListResponse)
def list_events(
    status: Optional[str] = Query(None, description="Filter by event status"),
    visibility: Optional[str] = Query(None, description="Filter by visibility"),
    search: Optional[str] = Query(None, description="Search in title/description"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    """List events with filtering and pagination."""
    query = db.query(Event).options(
        joinedload(Event.registrations),
        joinedload(Event.creator).joinedload(User.student_profile),
    )

    if status:
        query = query.filter(Event.status == status)
    if visibility:
        query = query.filter(Event.visibility == visibility)
    if search:
        query = query.filter(
            or_(
                Event.title.ilike(f"%{search}%"),
                Event.description.ilike(f"%{search}%"),
            )
        )

    total = query.count()
    events = query.order_by(Event.starts_at.desc()).offset((page - 1) * page_size).limit(page_size).all()

    current_user_id = current_user.id if current_user else None
    items = [_build_event_response(e, current_user_id) for e in events]

    return EventListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=(total + page_size - 1) // page_size,
    )


@router.get("/{event_id}", response_model=EventResponse)
def get_event(
    event_id: int,
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    """Get event by ID."""
    event = (
        db.query(Event)
        .options(
            joinedload(Event.registrations),
            joinedload(Event.creator).joinedload(User.student_profile),
        )
        .filter(Event.id == event_id)
        .first()
    )
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    current_user_id = current_user.id if current_user else None
    return _build_event_response(event, current_user_id)


@router.get("/slug/{slug}", response_model=EventResponse)
def get_event_by_slug(
    slug: str,
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    """Get event by slug."""
    event = (
        db.query(Event)
        .options(
            joinedload(Event.registrations),
            joinedload(Event.creator).joinedload(User.student_profile),
        )
        .filter(Event.slug == slug)
        .first()
    )
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    current_user_id = current_user.id if current_user else None
    return _build_event_response(event, current_user_id)


@router.post("", response_model=EventResponse, status_code=status.HTTP_201_CREATED)
def create_event(
    event_data: EventCreate,
    current_user: User = Depends(require_role("admin", "event_manager")),
    db: Session = Depends(get_db),
):
    """Create a new event."""
    # Check slug uniqueness
    existing = db.query(Event).filter(Event.slug == event_data.slug).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Slug already exists")

    event = Event(
        **event_data.model_dump(),
        created_by=current_user.id,
        updated_by=current_user.id,
        status="draft",
    )
    db.add(event)
    db.commit()
    db.refresh(event)

    return _build_event_response(event, current_user.id)


@router.put("/{event_id}", response_model=EventResponse)
def update_event(
    event_id: int,
    event_data: EventUpdate,
    current_user: User = Depends(require_role("admin", "event_manager")),
    db: Session = Depends(get_db),
):
    """Update an event."""
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    update_data = event_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(event, field, value)
    event.updated_by = current_user.id

    db.commit()
    db.refresh(event)

    return _build_event_response(event, current_user.id)


@router.patch("/{event_id}/status", response_model=EventResponse)
def update_event_status(
    event_id: int,
    status_data: EventStatusUpdate,
    current_user: User = Depends(require_role("admin", "event_manager")),
    db: Session = Depends(get_db),
):
    """Update event status with history tracking."""
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    previous_status = event.status
    event.status = status_data.status
    event.updated_by = current_user.id

    # Record status history
    history = EventStatusHistory(
        event_id=event.id,
        previous_status=previous_status,
        new_status=status_data.status,
        actor_user_id=current_user.id,
        reason=status_data.reason,
    )
    db.add(history)

    db.commit()
    db.refresh(event)

    return _build_event_response(event, current_user.id)


@router.delete("/{event_id}", response_model=MessageResponse)
def delete_event(
    event_id: int,
    current_user: User = Depends(require_role("admin")),
    db: Session = Depends(get_db),
):
    """Delete an event (admin only)."""
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    db.delete(event)
    db.commit()

    return MessageResponse(message="Event deleted successfully")


# Registration endpoints
@router.post("/{event_id}/register", response_model=RegistrationToggleResponse)
def register_for_event(
    event_id: int,
    current_user: User = Depends(require_role("student")),
    db: Session = Depends(get_db),
):
    """Register current user for an event."""
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    if event.status != "published":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Event is not open for registration")

    # Check if already registered (using EventRegistration)
    existing = (
        db.query(EventRegistration)
        .filter(
            EventRegistration.event_id == event_id,
            EventRegistration.student_user_id == current_user.id,
        )
        .first()
    )
    if existing and existing.status in {"registered", "approved", "pending", "waitlisted"}:
        # Cancel registration
        existing.status = "cancelled"
        existing.cancelled_at = datetime.utcnow()
        db.commit()
        return RegistrationToggleResponse(
            registered=False,
            message="Registration cancelled",
            registration_id=existing.id,
            status="cancelled",
        )

    # Check capacity
    if event.capacity:
        current_count = db.query(EventRegistration).filter(
            EventRegistration.event_id == event_id,
            EventRegistration.status.in_(["registered", "approved"]),
        ).count()
        if current_count >= event.capacity:
            if event.waitlist_enabled:
                # Add to waitlist
                if existing:
                    existing.status = "waitlisted"
                    existing.cancelled_at = None
                    existing.waitlist_position = current_count - event.capacity + 1
                    db.commit()
                    return RegistrationToggleResponse(
                        registered=True,
                        message=f"Added to waitlist (position {existing.waitlist_position})",
                        registration_id=existing.id,
                        status=existing.status,
                    )
                waitlist_pos = current_count - event.capacity + 1
                registration = EventRegistration(
                    event_id=event_id,
                    student_user_id=current_user.id,
                    status="waitlisted",
                    waitlist_position=waitlist_pos,
                )
                db.add(registration)
                db.commit()
                db.refresh(registration)
                return RegistrationToggleResponse(
                    registered=True,
                    message=f"Added to waitlist (position {waitlist_pos})",
                    registration_id=registration.id,
                    status="waitlisted",
                )
            else:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Event is full")

    if existing:
        existing.status = "pending" if event.approval_required else "registered"
        existing.cancelled_at = None
        existing.waitlist_position = None
        existing.registered_at = datetime.utcnow()
        db.commit()
        return RegistrationToggleResponse(
            registered=True,
            message="Registration restored",
            registration_id=existing.id,
            status=existing.status,
        )

    # Create registration
    registration = EventRegistration(
        event_id=event_id,
        student_user_id=current_user.id,
        status="registered" if not event.approval_required else "pending",
    )
    db.add(registration)
    db.commit()
    db.refresh(registration)

    # Also create legacy Registration record for backward compatibility
    legacy_reg = Registration(
        event_id=event_id,
        student_id=current_user.id,
        mode="Solo",
    )
    db.add(legacy_reg)
    db.commit()

    return RegistrationToggleResponse(
        registered=True,
        message="Registered successfully",
        registration_id=registration.id,
        status=registration.status,
    )


@router.delete("/{event_id}/register", response_model=RegistrationToggleResponse)
def cancel_registration(
    event_id: int,
    current_user: User = Depends(require_role("student")),
    db: Session = Depends(get_db),
):
    """Cancel current user's registration for an event."""
    registration = (
        db.query(EventRegistration)
        .filter(
            EventRegistration.event_id == event_id,
            EventRegistration.student_user_id == current_user.id,
        )
        .first()
    )
    if not registration:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Registration not found")

    registration.status = "cancelled"
    registration.cancelled_at = datetime.utcnow()
    db.commit()

    return RegistrationToggleResponse(
        registered=False,
        message="Registration cancelled",
        registration_id=registration.id,
        status="cancelled",
    )


@router.get("/{event_id}/registrations", response_model=EventRegistrationListResponse)
def list_event_registrations(
    event_id: int,
    status_filter: Optional[str] = Query(None, alias="status"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: User = Depends(require_role("admin", "event_manager")),
    db: Session = Depends(get_db),
):
    """List registrations for an event (admin/event_manager only)."""
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    query = (
        db.query(EventRegistration)
        .options(
            joinedload(EventRegistration.student).joinedload(User.student_profile),
        )
        .filter(EventRegistration.event_id == event_id)
    )

    if status_filter:
        query = query.filter(EventRegistration.status == status_filter)

    total = query.count()
    registrations = query.order_by(EventRegistration.registered_at.desc()).offset((page - 1) * page_size).limit(page_size).all()

    items = []
    for reg in registrations:
        student_name = None
        student_identifier = None
        student_seat = None
        if reg.student and reg.student.student_profile:
            student_name = reg.student.student_profile.full_name
            student_identifier = reg.student.student_profile.student_identifier
            student_seat = reg.student.student_profile.seat

        items.append(EventRegistrationResponse(
            id=reg.id,
            event_id=reg.event_id,
            student_user_id=reg.student_user_id,
            status=reg.status,
            registered_at=reg.registered_at,
            cancelled_at=reg.cancelled_at,
            waitlist_position=reg.waitlist_position,
            decision_actor_user_id=reg.decision_actor_user_id,
            decision_time=reg.decision_time,
            student_name=student_name,
            student_identifier=student_identifier,
            student_seat=student_seat,
        ))

    return EventRegistrationListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=(total + page_size - 1) // page_size,
    )


@router.patch("/{event_id}/registrations/{registration_id}/approve", response_model=EventRegistrationResponse)
def approve_registration(
    event_id: int,
    registration_id: int,
    current_user: User = Depends(require_role("admin", "event_manager")),
    db: Session = Depends(get_db),
):
    """Approve a registration."""
    registration = (
        db.query(EventRegistration)
        .filter(EventRegistration.id == registration_id, EventRegistration.event_id == event_id)
        .first()
    )
    if not registration:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Registration not found")

    registration.status = "approved"
    registration.decision_actor_user_id = current_user.id
    registration.decision_time = datetime.utcnow()
    db.commit()
    db.refresh(registration)

    student_name = None
    student_identifier = None
    student_seat = None
    if registration.student and registration.student.student_profile:
        student_name = registration.student.student_profile.full_name
        student_identifier = registration.student.student_profile.student_identifier
        student_seat = registration.student.student_profile.seat

    return EventRegistrationResponse(
        id=registration.id,
        event_id=registration.event_id,
        student_user_id=registration.student_user_id,
        status=registration.status,
        registered_at=registration.registered_at,
        cancelled_at=registration.cancelled_at,
        waitlist_position=registration.waitlist_position,
        decision_actor_user_id=registration.decision_actor_user_id,
        decision_time=registration.decision_time,
        student_name=student_name,
        student_identifier=student_identifier,
        student_seat=student_seat,
    )


@router.patch("/{event_id}/registrations/{registration_id}/reject", response_model=EventRegistrationResponse)
def reject_registration(
    event_id: int,
    registration_id: int,
    current_user: User = Depends(require_role("admin", "event_manager")),
    db: Session = Depends(get_db),
):
    """Reject a registration."""
    registration = (
        db.query(EventRegistration)
        .filter(EventRegistration.id == registration_id, EventRegistration.event_id == event_id)
        .first()
    )
    if not registration:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Registration not found")

    registration.status = "rejected"
    registration.decision_actor_user_id = current_user.id
    registration.decision_time = datetime.utcnow()
    db.commit()
    db.refresh(registration)

    student_name = None
    student_identifier = None
    student_seat = None
    if registration.student and registration.student.student_profile:
        student_name = registration.student.student_profile.full_name
        student_identifier = registration.student.student_profile.student_identifier
        student_seat = registration.student.student_profile.seat

    return EventRegistrationResponse(
        id=registration.id,
        event_id=registration.event_id,
        student_user_id=registration.student_user_id,
        status=registration.status,
        registered_at=registration.registered_at,
        cancelled_at=registration.cancelled_at,
        waitlist_position=registration.waitlist_position,
        decision_actor_user_id=registration.decision_actor_user_id,
        decision_time=registration.decision_time,
        student_name=student_name,
        student_identifier=student_identifier,
        student_seat=student_seat,
    )


# Student's own registrations
@router.get("/my/registrations", response_model=EventRegistrationListResponse)
def get_my_registrations(
    status_filter: Optional[str] = Query(None, alias="status"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: User = Depends(require_role("student")),
    db: Session = Depends(get_db),
):
    """Get current user's event registrations."""
    query = (
        db.query(EventRegistration)
        .options(joinedload(EventRegistration.event))
        .filter(EventRegistration.student_user_id == current_user.id)
    )

    if status_filter:
        query = query.filter(EventRegistration.status == status_filter)

    total = query.count()
    registrations = query.order_by(EventRegistration.registered_at.desc()).offset((page - 1) * page_size).limit(page_size).all()

    items = []
    for reg in registrations:
        items.append(EventRegistrationResponse(
            id=reg.id,
            event_id=reg.event_id,
            student_user_id=reg.student_user_id,
            status=reg.status,
            registered_at=reg.registered_at,
            cancelled_at=reg.cancelled_at,
            waitlist_position=reg.waitlist_position,
            decision_actor_user_id=reg.decision_actor_user_id,
            decision_time=reg.decision_time,
        ))

    return EventRegistrationListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=(total + page_size - 1) // page_size,
    )
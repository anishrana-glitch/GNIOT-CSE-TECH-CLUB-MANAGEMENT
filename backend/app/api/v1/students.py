"""Students API routes."""

from datetime import datetime
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user, require_role
from app.database import get_db
from app.models.audit import AuditLog
from app.models.user import User
from app.models.student_profile import StudentProfile
from app.models.student_verification import StudentVerification
from app.models.role import Role
from app.models.user_role import UserRole
from app.schemas.student import (
    StudentProfileResponse,
    StudentListResponse,
    StudentProfileUpdate,
    JoinRequestResponse,
    JoinRequestAction,
    JoinRequestListResponse,
    UserDirectoryItem,
    UserDirectoryResponse,
)
from app.schemas.base import MessageResponse

router = APIRouter(tags=["students"])


def _build_student_response(profile: StudentProfile, user: User) -> StudentProfileResponse:
    """Build student profile response with computed fields."""
    attended_count = 0
    points = 0
    track = None
    github = None
    linkedin = None
    skills = []
    notify_events = True
    notify_checkin = True

    # Count attended events (checked-in registrations)
    from app.models.registration import Registration
    attended_count = (
        db.query(Registration)
        .join(StudentProfile, Registration.student_id == StudentProfile.user_id)
        .filter(StudentProfile.user_id == user.id, Registration.checked_in == True)
        .count()
    ) if 'db' in dir() else 0

    return StudentProfileResponse(
        user_id=profile.user_id,
        student_identifier=profile.student_identifier,
        college_id=profile.college_id,
        full_name=profile.full_name,
        program=profile.program,
        department=profile.department,
        year=profile.year,
        section=profile.section,
        roll_no=profile.roll_no,
        phone=profile.phone,
        seat=profile.seat,
        photo_url=profile.photo_url,
        created_at=profile.created_at,
        updated_at=profile.updated_at,
        user_email=user.email,
        attended_count=attended_count,
        points=points,
        track=track,
        github=github,
        linkedin=linkedin,
        skills=skills,
        notify_events=notify_events,
        notify_checkin=notify_checkin,
    )


@router.get("", response_model=UserDirectoryResponse)
def list_students(
    search: Optional[str] = Query(None, description="Search by account ID, name, identifier, or email"),
    role: Optional[str] = Query(None, description="Filter by assigned role"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: User = Depends(require_role("admin", "event_manager")),
    db: Session = Depends(get_db),
):
    """List accounts with assigned roles, ordered by account ID."""
    query = (
        db.query(User)
        .join(UserRole, UserRole.user_id == User.id)
        .join(Role, Role.id == UserRole.role_id)
        .outerjoin(StudentProfile, StudentProfile.user_id == User.id)
        .options(
            joinedload(User.user_roles).joinedload(UserRole.role),
            joinedload(User.student_profile),
        )
        .filter((UserRole.expiry.is_(None)) | (UserRole.expiry > datetime.utcnow()))
    )

    if search:
        filters = [
            User.email.ilike(f"%{search}%"),
            StudentProfile.full_name.ilike(f"%{search}%"),
            StudentProfile.student_identifier.ilike(f"%{search}%"),
        ]
        if search.isdecimal():
            filters.append(User.id == int(search))
        query = query.filter(or_(*filters))
    if role:
        query = query.filter(Role.name == role)

    total = query.distinct().count()
    users = (
        query.distinct()
        .order_by(User.id.asc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    now = datetime.utcnow()
    items = [
        UserDirectoryItem(
            user_id=user.id,
            email=user.email,
            account_status=user.account_status,
            roles=[
                assignment.role.name
                for assignment in user.user_roles
                if assignment.expiry is None or assignment.expiry > now
            ],
            full_name=user.student_profile.full_name if user.student_profile else None,
            student_identifier=(
                user.student_profile.student_identifier
                if user.student_profile
                else None
            ),
        )
        for user in users
    ]

    return UserDirectoryResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=(total + page_size - 1) // page_size,
    )



# Join Requests (Student Verification)
@router.get("/join-requests", response_model=JoinRequestListResponse)
def list_join_requests(
    status_filter: Optional[str] = Query(None, alias="status"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: User = Depends(require_role("admin", "event_manager")),
    db: Session = Depends(get_db),
):
    """List join requests (admin/event_manager only)."""
    query = (
        db.query(StudentVerification)
        .options(
            joinedload(StudentVerification.student).joinedload(User.student_profile),
            joinedload(StudentVerification.reviewer).joinedload(User.student_profile),
        )
        .order_by(StudentVerification.created_at.desc())
    )

    if status_filter:
        query = query.filter(StudentVerification.status == status_filter)

    total = query.count()
    requests = query.offset((page - 1) * page_size).limit(page_size).all()

    items = []
    for req in requests:
        student_name = None
        student_identifier = None
        college_id = None
        student_email = None
        program = None
        roll_no = None
        reviewer_name = None

        if req.student:
            student_email = req.student.email
            if req.student.student_profile:
                student_name = req.student.student_profile.full_name
                student_identifier = req.student.student_profile.student_identifier
                college_id = req.student.student_profile.college_id
                program = req.student.student_profile.program
                roll_no = req.student.student_profile.roll_no

        if req.reviewer and req.reviewer.student_profile:
            reviewer_name = req.reviewer.student_profile.full_name

        items.append(JoinRequestResponse(
            id=req.id,
            student_user_id=req.student_user_id,
            student_name=student_name or "",
            student_identifier=student_identifier or "",
            college_id=college_id,
            student_email=student_email or "",
            program=program,
            roll_no=roll_no,
            status=req.status,
            requested_at=req.created_at,
            reviewed_at=req.decision_time,
            reviewer_name=reviewer_name,
            review_note=req.review_note,
        ))

    return JoinRequestListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=(total + page_size - 1) // page_size,
    )


@router.patch("/join-requests/{request_id}", response_model=JoinRequestResponse)
def process_join_request(
    request_id: int,
    action: JoinRequestAction,
    current_user: User = Depends(require_role("admin", "event_manager")),
    db: Session = Depends(get_db),
):
    """Approve or reject a join request."""
    join_request = db.query(StudentVerification).filter(StudentVerification.id == request_id).first()
    if not join_request:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Join request not found")

    if join_request.status != "pending":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Request already processed")

    if action.action == "approve":
        join_request.status = "approved"
        # Activate user account if needed
        user = db.query(User).filter(User.id == join_request.student_user_id).first()
        if user:
            user.account_status = "active"
    else:
        join_request.status = "rejected"

    join_request.reviewer_user_id = current_user.id
    join_request.decision_time = datetime.utcnow()
    join_request.review_note = action.note

    db.commit()
    db.refresh(join_request)

    student_name = None
    student_identifier = None
    college_id = None
    student_email = None
    program = None
    roll_no = None
    reviewer_name = None

    if join_request.student:
        student_email = join_request.student.email
        if join_request.student.student_profile:
            student_name = join_request.student.student_profile.full_name
            student_identifier = join_request.student.student_profile.student_identifier
            college_id = join_request.student.student_profile.college_id
            program = join_request.student.student_profile.program
            roll_no = join_request.student.student_profile.roll_no

    if join_request.reviewer and join_request.reviewer.student_profile:
        reviewer_name = join_request.reviewer.student_profile.full_name

    return JoinRequestResponse(
        id=join_request.id,
        student_user_id=join_request.student_user_id,
        student_name=student_name or "",
        student_identifier=student_identifier or "",
        college_id=college_id,
        student_email=student_email or "",
        program=program,
        roll_no=roll_no,
        status=join_request.status,
        requested_at=join_request.created_at,
        reviewed_at=join_request.decision_time,
        reviewer_name=reviewer_name,
        review_note=join_request.review_note,
    )


@router.post("/{student_id}/promote", response_model=UserDirectoryItem)
def promote_guest_to_student(
    student_id: int,
    current_user: User = Depends(require_role("admin")),
    db: Session = Depends(get_db),
):
    """Allow an administrator to promote a Guest as a reviewed exception."""
    user = (
        db.query(User)
        .options(
            joinedload(User.user_roles).joinedload(UserRole.role),
            joinedload(User.student_profile),
        )
        .filter(User.id == student_id)
        .first()
    )
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Account not found")

    guest_role = db.query(Role).filter(Role.name == "guest").first()
    student_role = db.query(Role).filter(Role.name == "student").first()
    if not guest_role or not student_role:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Guest and Student roles must be initialized.",
        )
    active_roles = {
        assignment.role.name
        for assignment in user.user_roles
        if assignment.expiry is None or assignment.expiry > datetime.utcnow()
    }
    if "student" in active_roles:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This account already has the Student role.",
        )
    if "guest" not in active_roles:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only Guest accounts can be promoted through this action.",
        )

    now = datetime.utcnow()
    student_assignment = (
        db.query(UserRole)
        .filter(
            UserRole.user_id == user.id,
            UserRole.role_id == student_role.id,
        )
        .first()
    )
    guest_assignment = (
        db.query(UserRole)
        .filter(
            UserRole.user_id == user.id,
            UserRole.role_id == guest_role.id,
        )
        .first()
    )
    if student_assignment:
        student_assignment.expiry = None
        student_assignment.grantor_user_id = current_user.id
        student_assignment.grant_time = now
        if guest_assignment:
            db.delete(guest_assignment)
    elif guest_assignment:
        guest_assignment.role = student_role
        guest_assignment.grantor_user_id = current_user.id
        guest_assignment.grant_time = now
        guest_assignment.expiry = None
    else:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This account is no longer a Guest.",
        )
    db.add(
        AuditLog(
            actor_user_id=current_user.id,
            action="user.role.promote_guest_to_student",
            entity_type="user",
            entity_id=user.id,
            details='{"role_granted":"student"}',
        )
    )
    db.commit()
    db.refresh(user)
    db.expire(user, ["user_roles"])
    return UserDirectoryItem(
        user_id=user.id,
        email=user.email,
        account_status=user.account_status,
        roles=[
            assignment.role.name
            for assignment in user.user_roles
            if assignment.expiry is None or assignment.expiry > datetime.utcnow()
        ],
        full_name=user.student_profile.full_name if user.student_profile else None,
        student_identifier=(
            user.student_profile.student_identifier
            if user.student_profile
            else None
        ),
    )


@router.get("/{student_id}", response_model=StudentProfileResponse)
def get_student(
    student_id: int,
    current_user: User = Depends(require_role("admin", "event_manager")),
    db: Session = Depends(get_db),
):
    """Get student by user ID (admin/event_manager only)."""
    profile = (
        db.query(StudentProfile)
        .join(User, StudentProfile.user_id == User.id)
        .options(joinedload(StudentProfile.user))
        .filter(StudentProfile.user_id == student_id)
        .first()
    )
    if not profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found")

    from app.models.registration import Registration
    attended_count = db.query(Registration).filter(
        Registration.student_id == profile.user_id,
        Registration.checked_in == True,
    ).count()

    return StudentProfileResponse(
        user_id=profile.user_id,
        student_identifier=profile.student_identifier,
        college_id=profile.college_id,
        full_name=profile.full_name,
        program=profile.program,
        department=profile.department,
        year=profile.year,
        section=profile.section,
        roll_no=profile.roll_no,
        phone=profile.phone,
        seat=profile.seat,
        photo_url=profile.photo_url,
        created_at=profile.created_at,
        updated_at=profile.updated_at,
        user_email=profile.user.email,
        attended_count=attended_count,
        points=0,
        track=None,
        github=None,
        linkedin=None,
        skills=[],
        notify_events=True,
        notify_checkin=True,
    )


@router.patch("/{student_id}", response_model=StudentProfileResponse)
def update_student(
    student_id: int,
    student_data: StudentProfileUpdate,
    current_user: User = Depends(require_role("admin")),
    db: Session = Depends(get_db),
):
    """Update student profile (admin only)."""
    profile = db.query(StudentProfile).filter(StudentProfile.user_id == student_id).first()
    if not profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found")

    update_data = student_data.model_dump(exclude_unset=True)
    if "college_id" in update_data and update_data["college_id"] is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="College ID cannot be cleared",
        )
    if "college_id" in update_data:
        duplicate = db.query(StudentProfile).filter(
            StudentProfile.college_id == update_data["college_id"],
            StudentProfile.user_id != student_id,
        ).first()
        if duplicate:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="College ID already belongs to another student",
            )
    if "roll_no" in update_data and update_data["roll_no"] is not None:
        duplicate_roll = db.query(StudentProfile).filter(
            StudentProfile.roll_no == update_data["roll_no"],
            StudentProfile.user_id != student_id,
        ).first()
        if duplicate_roll:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="University roll number already belongs to another student",
            )

    for field, value in update_data.items():
        setattr(profile, field, value)

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="College ID or university roll number is already registered",
        ) from exc
    db.refresh(profile)

    # Get user for email
    user = db.query(User).filter(User.id == student_id).first()

    return StudentProfileResponse(
        user_id=profile.user_id,
        student_identifier=profile.student_identifier,
        college_id=profile.college_id,
        full_name=profile.full_name,
        program=profile.program,
        department=profile.department,
        year=profile.year,
        section=profile.section,
        roll_no=profile.roll_no,
        phone=profile.phone,
        seat=profile.seat,
        photo_url=profile.photo_url,
        created_at=profile.created_at,
        updated_at=profile.updated_at,
        user_email=user.email if user else None,
        attended_count=0,
        points=0,
        track=None,
        github=None,
        linkedin=None,
        skills=[],
        notify_events=True,
        notify_checkin=True,
    )



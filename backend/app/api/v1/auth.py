"""Authentication API routes."""

import secrets
import uuid
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.dialects.mysql import insert as mysql_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.orm import Session

from app.auth import (
    create_access_token,
    get_password_hash,
    verify_password,
    get_current_user,
    ACCESS_TOKEN_EXPIRE_MINUTES,
)
from app.auth_email import (
    AuthEmailDeliveryError,
    hash_verification_code,
    send_gniot_verification_code,
    verification_code_matches,
)
from app.database import get_db
from app.models.audit import AuditLog
from app.models.gniot_email_verification import GniotEmailVerification
from app.models.gniot_email_verification_lock import GniotEmailVerificationLock
from app.models.user import User
from app.models.student_profile import StudentProfile
from app.models.student_verification import StudentVerification
from app.models.role import Role
from app.models.user_role import UserRole
from app.seed_roles import seed_roles
from app.schemas.auth import (
    LoginRequest,
    RegisterRequest,
    RegistrationResponse,
    GniotEmailVerificationStartRequest,
    GniotEmailVerificationStartResponse,
    GniotEmailVerificationConfirmRequest,
    GniotEmailVerificationResponse,
    ChangePasswordRequest,
    Token,
    UserResponse,
    StudentProfileResponse,
    RoleResponse,
)
from app.schemas.base import MessageResponse

router = APIRouter(tags=["auth"])

GNIOT_CODE_TTL_MINUTES = 10
GNIOT_CODE_MAX_ATTEMPTS = 5
GNIOT_CODE_MAX_SENDS_PER_HOUR = 5
GNIOT_CODE_RESEND_DELAY_SECONDS = 60


def _lock_gniot_verification_email(db: Session, email: str) -> None:
    dialect = db.get_bind().dialect.name
    if dialect == "mysql":
        statement = mysql_insert(GniotEmailVerificationLock).values(email=email)
        statement = statement.on_duplicate_key_update(
            email=statement.inserted.email
        )
    elif dialect == "sqlite":
        statement = (
            sqlite_insert(GniotEmailVerificationLock)
            .values(email=email)
            .on_conflict_do_nothing(index_elements=["email"])
        )
    else:
        raise RuntimeError(
            f"Unsupported database dialect for GNIOT email verification: {dialect}"
        )
    db.execute(statement)
    db.query(GniotEmailVerificationLock).filter(
        GniotEmailVerificationLock.email == email
    ).with_for_update().one()


def _create_gniot_email_challenge(
    db: Session, user: User, email: str
) -> GniotEmailVerification:
    now = datetime.utcnow()
    _lock_gniot_verification_email(db, email)
    recent_challenges = (
        db.query(GniotEmailVerification)
        .filter(
            GniotEmailVerification.email == email,
            GniotEmailVerification.created_at >= now - timedelta(hours=1),
        )
        .order_by(GniotEmailVerification.created_at.desc())
        .all()
    )
    if len(recent_challenges) >= GNIOT_CODE_MAX_SENDS_PER_HOUR:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many verification codes were requested. Try again later.",
        )
    if recent_challenges and (
        now - recent_challenges[0].created_at
    ).total_seconds() < GNIOT_CODE_RESEND_DELAY_SECONDS:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Please wait before requesting another verification code.",
        )
    db.query(GniotEmailVerification).filter(
        GniotEmailVerification.user_id == user.id,
        GniotEmailVerification.consumed_at.is_(None),
    ).update(
        {GniotEmailVerification.consumed_at: now},
        synchronize_session=False,
    )

    challenge_id = str(uuid.uuid4())
    code = f"{secrets.randbelow(1_000_000):06d}"
    challenge = GniotEmailVerification(
        id=challenge_id,
        user_id=user.id,
        email=email,
        code_hash=hash_verification_code(challenge_id, email, code),
        expires_at=now + timedelta(minutes=GNIOT_CODE_TTL_MINUTES),
    )
    db.add(challenge)
    db.flush()
    send_gniot_verification_code(email, code)
    return challenge


def _user_response(user: User) -> UserResponse:
    student_profile = (
        StudentProfileResponse.model_validate(user.student_profile)
        if user.student_profile
        else None
    )
    now = datetime.utcnow()
    roles = [
        RoleResponse.model_validate(user_role.role)
        for user_role in user.user_roles
        if user_role.expiry is None or user_role.expiry > now
    ]
    return UserResponse(
        id=user.id,
        email=user.email,
        account_status=user.account_status,
        email_verified_at=user.email_verified_at,
        created_at=user.created_at,
        updated_at=user.updated_at,
        student_profile=student_profile,
        roles=roles,
    )


@router.post("/login", response_model=Token)
def login(request: LoginRequest, db: Session = Depends(get_db)):
    """Authenticate user and return access token."""
    user = db.query(User).filter(User.email == request.email).first()
    if not user or not verify_password(request.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if user.account_status != "active":
        verification = (
            db.query(StudentVerification)
            .filter(StudentVerification.student_user_id == user.id)
            .order_by(StudentVerification.created_at.desc())
            .first()
        )
        if verification and verification.status == "rejected":
            detail = "College verification was rejected; contact the club administrators."
        elif user.account_status == "pending_verification":
            detail = "Your account is awaiting college verification."
        else:
            detail = "Account is not active"
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=detail,
        )

    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": str(user.id), "email": user.email, "auth_version": user.auth_version},
        expires_delta=access_token_expires,
    )

    return Token(
        access_token=access_token,
        token_type="bearer",
        expires_in=ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=_user_response(user),
    )


@router.post(
    "/register",
    response_model=RegistrationResponse,
    status_code=status.HTTP_201_CREATED,
)
def register(request: RegisterRequest, db: Session = Depends(get_db)):
    """Create an active Guest account and optionally send a GNIOT email OTP."""
    guest_role = db.query(Role).filter(Role.name == "guest").first()
    if not guest_role:
        seed_roles(db)
        guest_role = db.query(Role).filter(Role.name == "guest").first()
    if not guest_role:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Account registration is temporarily unavailable. Please try again later or contact the club administrator.",
        )

    existing_user = db.query(User).filter(User.email == request.email).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email already registered",
        )

    existing_profile = db.query(StudentProfile).filter(
        (StudentProfile.student_identifier == request.student_identifier)
        | (StudentProfile.college_id == request.college_id)
    ).first()
    if existing_profile:
        if existing_profile.college_id == request.college_id:
            detail = "College ID already registered"
        else:
            detail = "Student identifier already exists"
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=detail)
    if request.gniot_email and db.query(StudentProfile).filter(
        StudentProfile.gniot_email == request.gniot_email
    ).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This GNIOT email is already associated with another account.",
        )

    user = User(
        email=request.email,
        password_hash=get_password_hash(request.password),
        account_status="active",
    )
    db.add(user)
    try:
        db.flush()
        profile = StudentProfile(
            user_id=user.id,
            student_identifier=request.student_identifier,
            college_id=request.college_id,
            full_name=request.full_name,
            program=request.program,
            department=request.department,
            year=request.year,
            section=request.section,
            roll_no=request.roll_no,
            phone=request.phone,
        )
        db.add(profile)
        db.add(UserRole(user_id=user.id, role_id=guest_role.id))
        challenge = None
        if request.gniot_email:
            challenge = _create_gniot_email_challenge(
                db, user, request.gniot_email
            )
        db.commit()
    except AuthEmailDeliveryError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email, student identifier, College ID, or roll number is already registered",
        ) from exc

    return RegistrationResponse(
        user_id=user.id,
        email=user.email,
        account_status=user.account_status,
        role="guest",
        verification_challenge_id=challenge.id if challenge else None,
        message=(
            "Guest account created. Verify your GNIOT student email to receive the Student role."
            if challenge
            else "Guest account created. Add and verify your GNIOT student email in Profile settings to become a Student."
        ),
    )


@router.post(
    "/gniot-email/verification",
    response_model=GniotEmailVerificationStartResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
def start_gniot_email_verification(
    request: GniotEmailVerificationStartRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Send an OTP to the signed-in user's GNIOT student email address."""
    profile = current_user.student_profile
    if not profile:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A student profile is required before adding a GNIOT email.",
        )
    if profile.gniot_email == request.email and profile.gniot_email_verified_at:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This GNIOT email is already verified.",
        )
    owner = (
        db.query(StudentProfile)
        .filter(StudentProfile.gniot_email == request.email)
        .first()
    )
    if owner and owner.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This GNIOT email is already associated with another account.",
        )

    try:
        challenge = _create_gniot_email_challenge(
            db, current_user, request.email
        )
        db.commit()
    except AuthEmailDeliveryError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc

    return GniotEmailVerificationStartResponse(
        challenge_id=challenge.id,
        email=challenge.email,
        expires_in=GNIOT_CODE_TTL_MINUTES * 60,
        message="Verification code sent. It expires in 10 minutes.",
    )


@router.post(
    "/gniot-email/verify",
    response_model=GniotEmailVerificationResponse,
)
def verify_gniot_email(
    request: GniotEmailVerificationConfirmRequest,
    db: Session = Depends(get_db),
):
    """Verify control of a GNIOT email and grant the Student role."""
    challenge = (
        db.query(GniotEmailVerification)
        .filter(GniotEmailVerification.id == request.challenge_id)
        .with_for_update()
        .first()
    )
    if not challenge:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Verification challenge not found.",
        )
    if challenge.consumed_at:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This verification code has already been used.",
        )
    now = datetime.utcnow()
    if challenge.expires_at <= now:
        raise HTTPException(
            status_code=status.HTTP_410_GONE,
            detail="Verification code expired. Request a new code.",
        )
    if challenge.attempt_count >= GNIOT_CODE_MAX_ATTEMPTS:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many incorrect codes. Request a new code.",
        )
    if not verification_code_matches(
        challenge.id, challenge.email, request.code, challenge.code_hash
    ):
        challenge.attempt_count += 1
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Verification code is incorrect.",
        )

    user = db.query(User).filter(User.id == challenge.user_id).first()
    profile = db.query(StudentProfile).filter_by(user_id=challenge.user_id).first()
    student_role = db.query(Role).filter(Role.name == "student").first()
    if not user or not profile or not student_role:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Account or Student role is not configured for verification.",
        )
    if user.account_status != "active":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account is not active.",
        )
    email_owner = (
            db.query(StudentProfile)
            .filter(
                StudentProfile.gniot_email == challenge.email,
                StudentProfile.user_id != user.id,
            )
            .first()
    )
    if email_owner:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This GNIOT email is already associated with another account.",
        )

    profile.gniot_email = challenge.email
    profile.gniot_email_verified_at = now
    student_assignment = (
            db.query(UserRole)
            .filter(
                UserRole.user_id == user.id,
                UserRole.role_id == student_role.id,
            )
            .first()
    )
    guest_role = db.query(Role).filter(Role.name == "guest").first()
    guest_assignment = (
        db.query(UserRole)
        .filter(
            UserRole.user_id == user.id,
            UserRole.role_id == guest_role.id,
        )
        .first()
        if guest_role
        else None
    )
    if student_assignment:
        student_assignment.expiry = None
        student_assignment.grant_time = now
        if guest_assignment:
            db.delete(guest_assignment)
    elif guest_assignment:
        guest_assignment.role = student_role
        guest_assignment.expiry = None
        guest_assignment.grant_time = now
    else:
        db.add(UserRole(user_id=user.id, role_id=student_role.id, grant_time=now))

    challenge.consumed_at = now
    db.add(
        AuditLog(
            actor_user_id=user.id,
            action="user.gniot_email.verified",
            entity_type="user",
            entity_id=user.id,
            details='{"role_granted":"student"}',
        )
    )
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This GNIOT email is already associated with another account.",
        ) from exc

    return GniotEmailVerificationResponse(
        email=profile.gniot_email,
        verified_at=profile.gniot_email_verified_at,
        role="student",
        message="GNIOT email verified. Student access is now enabled.",
    )


@router.post("/change-password", response_model=MessageResponse)
def change_password(
    request: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Change the authenticated user's password and invalidate existing tokens."""
    if not verify_password(request.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect",
        )
    if verify_password(request.new_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must differ from the current password",
        )

    current_user.password_hash = get_password_hash(request.new_password)
    current_user.auth_version += 1
    db.commit()
    return MessageResponse(message="Password changed. Sign in again with the new password.")


@router.get("/me", response_model=UserResponse)
def get_current_user_info(current_user: User = Depends(get_current_user)):
    """Get current user info."""
    return _user_response(current_user)


@router.post("/refresh", response_model=Token)
def refresh_token(current_user: User = Depends(get_current_user)):
    """Refresh access token."""
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": str(current_user.id), "email": current_user.email, "auth_version": current_user.auth_version},
        expires_delta=access_token_expires,
    )

    return Token(
        access_token=access_token,
        token_type="bearer",
        expires_in=ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=_user_response(current_user),
    )


@router.post("/logout", response_model=MessageResponse)
def logout():
    """Logout (client-side token removal)."""
    return MessageResponse(message="Logged out successfully")

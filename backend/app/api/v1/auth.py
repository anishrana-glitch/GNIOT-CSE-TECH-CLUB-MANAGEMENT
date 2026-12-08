"""Authentication API routes."""

from datetime import timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth import (
    create_access_token,
    get_password_hash,
    verify_password,
    get_current_user,
    ACCESS_TOKEN_EXPIRE_MINUTES,
)
from app.database import get_db
from app.models.user import User
from app.models.student_profile import StudentProfile
from app.models.student_verification import StudentVerification
from app.models.role import Role
from app.models.user_role import UserRole
from app.schemas.auth import (
    LoginRequest,
    RegisterRequest,
    RegistrationPendingResponse,
    ChangePasswordRequest,
    Token,
    UserResponse,
    StudentProfileResponse,
    RoleResponse,
)
from app.schemas.base import MessageResponse

router = APIRouter(tags=["auth"])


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

    # Build user response with profile and roles
    student_profile = None
    if user.student_profile:
        student_profile = StudentProfileResponse.model_validate(user.student_profile)

    roles = [
        RoleResponse.model_validate(ur.role)
        for ur in user.user_roles
    ]

    user_response = UserResponse(
        id=user.id,
        email=user.email,
        account_status=user.account_status,
        email_verified_at=user.email_verified_at.isoformat() if user.email_verified_at else None,
        created_at=user.created_at.isoformat(),
        updated_at=user.updated_at.isoformat(),
        student_profile=student_profile,
        roles=roles,
    )

    return Token(
        access_token=access_token,
        token_type="bearer",
        expires_in=ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=user_response,
    )


@router.post(
    "/register",
    response_model=RegistrationPendingResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
def register(request: RegisterRequest, db: Session = Depends(get_db)):
    """Create a student account and queue it for manual college verification."""
    student_role = db.query(Role).filter(Role.name == "student").first()
    if not student_role:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Student role is not configured; initialize the role data before registration",
        )

    # Check if email already exists
    existing_user = db.query(User).filter(User.email == request.email).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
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

    # Create user
    hashed_password = get_password_hash(request.password)
    user = User(
        email=request.email,
        password_hash=hashed_password,
        account_status="pending_verification",
    )
    db.add(user)
    try:
        db.flush()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email is already registered",
        ) from exc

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

    verification = StudentVerification(
        student_user_id=user.id,
        status="pending",
        method="manual_review",
    )
    db.add(verification)

    # Assign default "student" role
    user_role = UserRole(user_id=user.id, role_id=student_role.id)
    db.add(user_role)

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email, student identifier, College ID, or roll number is already registered",
        ) from exc

    return RegistrationPendingResponse(
        user_id=user.id,
        email=user.email,
        account_status=user.account_status,
        verification_status=verification.status,
        message="Registration received. Sign-in will be available after college verification.",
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
    student_profile = None
    if current_user.student_profile:
        student_profile = StudentProfileResponse.model_validate(current_user.student_profile)

    roles = [
        RoleResponse.model_validate(ur.role)
        for ur in current_user.user_roles
    ]

    return UserResponse(
        id=current_user.id,
        email=current_user.email,
        account_status=current_user.account_status,
        email_verified_at=current_user.email_verified_at.isoformat() if current_user.email_verified_at else None,
        created_at=current_user.created_at.isoformat(),
        updated_at=current_user.updated_at.isoformat(),
        student_profile=student_profile,
        roles=roles,
    )


@router.post("/refresh", response_model=Token)
def refresh_token(current_user: User = Depends(get_current_user)):
    """Refresh access token."""
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": str(current_user.id), "email": current_user.email, "auth_version": current_user.auth_version},
        expires_delta=access_token_expires,
    )

    student_profile = None
    if current_user.student_profile:
        student_profile = StudentProfileResponse.model_validate(current_user.student_profile)

    roles = [
        RoleResponse.model_validate(ur.role)
        for ur in current_user.user_roles
    ]

    user_response = UserResponse(
        id=current_user.id,
        email=current_user.email,
        account_status=current_user.account_status,
        email_verified_at=current_user.email_verified_at.isoformat() if current_user.email_verified_at else None,
        created_at=current_user.created_at.isoformat(),
        updated_at=current_user.updated_at.isoformat(),
        student_profile=student_profile,
        roles=roles,
    )

    return Token(
        access_token=access_token,
        token_type="bearer",
        expires_in=ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=user_response,
    )


@router.post("/logout", response_model=MessageResponse)
def logout():
    """Logout (client-side token removal)."""
    return MessageResponse(message="Logged out successfully")

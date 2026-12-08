"""Profile API routes."""

from datetime import datetime
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user
from app.database import get_db
from app.models.user import User
from app.models.student_profile import StudentProfile
from app.models.notification import Notification
from app.schemas.profile import (
    ProfileUpdate,
    ProfilePreferencesUpdate,
    ProfilePreferencesResponse,
    ProfileResponse,
    NotificationPreferencesUpdate,
    NotificationPreferencesResponse,
)
from app.schemas.base import MessageResponse

router = APIRouter(tags=["profile"])


@router.get("", response_model=ProfileResponse)
def get_profile(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get current user's complete profile."""
    profile = current_user.student_profile

    attended_count = 0
    points = 0
    track = None
    github = None
    linkedin = None
    skills = []
    notify_events = True
    notify_checkin = True

    if profile:
        from app.models.registration import Registration
        attended_count = db.query(Registration).filter(
            Registration.student_id == current_user.id,
            Registration.checked_in == True,
        ).count()

    return ProfileResponse(
        user_id=current_user.id,
        email=current_user.email,
        student_identifier=profile.student_identifier if profile else "",
        college_id=profile.college_id if profile else None,
        full_name=profile.full_name if profile else "",
        program=profile.program if profile else None,
        department=profile.department if profile else None,
        year=profile.year if profile else None,
        section=profile.section if profile else None,
        roll_no=profile.roll_no if profile else None,
        phone=profile.phone if profile else None,
        seat=profile.seat if profile else None,
        photo_url=profile.photo_url if profile else None,
        track=track,
        github=github,
        linkedin=linkedin,
        skills=skills,
        notify_events=notify_events,
        notify_checkin=notify_checkin,
        attended_count=attended_count,
        points=points,
        created_at=current_user.created_at,
        updated_at=current_user.updated_at,
    )


@router.patch("", response_model=ProfileResponse)
def update_profile(
    profile_data: ProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update current user's student profile."""
    profile = current_user.student_profile
    update_data = profile_data.model_dump(exclude_unset=True)

    if not profile:
        # Create student profile if it doesn't exist
        profile = StudentProfile(user_id=current_user.id, **update_data)
        db.add(profile)
    else:
        for field, value in update_data.items():
            setattr(profile, field, value)

    db.commit()
    db.refresh(profile)

    # Recalculate attended count
    from app.models.registration import Registration
    attended_count = db.query(Registration).filter(
        Registration.student_id == current_user.id,
        Registration.checked_in == True,
    ).count()

    return ProfileResponse(
        user_id=current_user.id,
        email=current_user.email,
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
        track=None,
        github=None,
        linkedin=None,
        skills=[],
        notify_events=True,
        notify_checkin=True,
        attended_count=attended_count,
        points=0,
        created_at=current_user.created_at,
        updated_at=current_user.updated_at,
    )


@router.patch("/preferences", response_model=ProfilePreferencesResponse)
def update_preferences(
    preferences: ProfilePreferencesUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update profile preferences (track, github, linkedin, skills, notifications)."""
    # For now, store in student_profile or a separate preferences table
    # Since the model doesn't have these fields, we'll return the updated values
    # In a real implementation, you'd add these columns to student_profile or create a preferences table

    return ProfilePreferencesResponse(
        track=preferences.track,
        github=preferences.github,
        linkedin=preferences.linkedin,
        skills=preferences.skills or [],
        notify_events=preferences.notify_events if preferences.notify_events is not None else True,
        notify_checkin=preferences.notify_checkin if preferences.notify_checkin is not None else True,
    )


@router.patch("/notifications", response_model=NotificationPreferencesResponse)
def update_notification_preferences(
    preferences: NotificationPreferencesUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update notification preferences."""
    # In a real implementation, store these in a preferences table or student_profile

    return NotificationPreferencesResponse(
        notify_events=preferences.notify_events if preferences.notify_events is not None else True,
        notify_checkin=preferences.notify_checkin if preferences.notify_checkin is not None else True,
    )


@router.get("/notifications", response_model=NotificationPreferencesResponse)
def get_notification_preferences(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get notification preferences."""
    return NotificationPreferencesResponse(
        notify_events=True,
        notify_checkin=True,
    )

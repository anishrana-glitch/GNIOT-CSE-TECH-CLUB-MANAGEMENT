"""Profile schemas."""

from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field, ConfigDict, EmailStr


class ProfileUpdate(BaseModel):
    """Profile update schema for student profile fields."""
    student_identifier: Optional[str] = Field(None, max_length=30)
    full_name: Optional[str] = Field(None, max_length=200)
    program: Optional[str] = Field(None, max_length=100)
    department: Optional[str] = Field(None, max_length=100)
    year: Optional[str] = Field(None, max_length=20)
    section: Optional[str] = Field(None, max_length=10)
    roll_no: Optional[str] = Field(None, max_length=30)
    phone: Optional[str] = Field(None, max_length=20)
    seat: Optional[str] = Field(None, max_length=20)
    photo_url: Optional[str] = Field(None, max_length=500)


class ProfilePreferencesUpdate(BaseModel):
    """Profile preferences update schema."""
    track: Optional[str] = Field(None, max_length=100)
    github: Optional[str] = Field(None, max_length=500)
    linkedin: Optional[str] = Field(None, max_length=500)
    skills: Optional[List[str]] = None
    notify_events: Optional[bool] = None
    notify_checkin: Optional[bool] = None


class ProfilePreferencesResponse(BaseModel):
    """Profile preferences response schema."""
    model_config = ConfigDict(from_attributes=True)

    track: Optional[str] = None
    github: Optional[str] = None
    linkedin: Optional[str] = None
    skills: List[str] = []
    notify_events: bool = True
    notify_checkin: bool = True


class ProfileResponse(BaseModel):
    """Complete profile response schema."""
    model_config = ConfigDict(from_attributes=True)

    user_id: int
    email: str
    student_identifier: str
    college_id: Optional[str] = None
    full_name: str
    program: Optional[str] = None
    department: Optional[str] = None
    year: Optional[str] = None
    section: Optional[str] = None
    roll_no: Optional[str] = None
    phone: Optional[str] = None
    seat: Optional[str] = None
    photo_url: Optional[str] = None
    track: Optional[str] = None
    github: Optional[str] = None
    linkedin: Optional[str] = None
    skills: List[str] = []
    notify_events: bool = True
    notify_checkin: bool = True
    attended_count: int = 0
    points: int = 0
    created_at: datetime
    updated_at: datetime


class NotificationPreferencesUpdate(BaseModel):
    """Notification preferences update schema."""
    notify_events: Optional[bool] = None
    notify_checkin: Optional[bool] = None


class NotificationPreferencesResponse(BaseModel):
    """Notification preferences response schema."""
    notify_events: bool
    notify_checkin: bool

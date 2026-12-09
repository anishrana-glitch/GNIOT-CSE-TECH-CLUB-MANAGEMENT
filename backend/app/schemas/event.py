"""Event schemas."""

from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field, ConfigDict


class EventBase(BaseModel):
    """Base event schema."""
    title: str = Field(..., min_length=1, max_length=200)
    description: Optional[str] = None
    venue: str = Field(..., min_length=1, max_length=200)
    starts_at: datetime
    ends_at: datetime
    timezone: str = "Asia/Kolkata"
    registration_open_at: Optional[datetime] = None
    registration_close_at: Optional[datetime] = None
    capacity: Optional[int] = Field(None, ge=0)
    visibility: str = Field("public", pattern="^(public|club_only|invite_only)$")
    approval_required: bool = False
    waitlist_enabled: bool = False


class EventCreate(EventBase):
    """Event creation schema."""
    slug: str = Field(..., min_length=1, max_length=100)


class EventUpdate(BaseModel):
    """Event update schema."""
    title: Optional[str] = Field(None, min_length=1, max_length=200)
    description: Optional[str] = None
    venue: Optional[str] = Field(None, min_length=1, max_length=200)
    starts_at: Optional[datetime] = None
    ends_at: Optional[datetime] = None
    timezone: Optional[str] = None
    registration_open_at: Optional[datetime] = None
    registration_close_at: Optional[datetime] = None
    capacity: Optional[int] = Field(None, ge=0)
    visibility: Optional[str] = Field(None, pattern="^(public|club_only|invite_only)$")
    approval_required: Optional[bool] = None
    waitlist_enabled: Optional[bool] = None


class EventStatusUpdate(BaseModel):
    """Event status update schema."""
    status: str = Field(..., pattern="^(draft|published|live|completed|cancelled|archived)$")
    reason: Optional[str] = None


class EventResponse(EventBase):
    """Event response schema."""
    model_config = ConfigDict(from_attributes=True)

    id: int
    slug: str
    status: str
    created_by: Optional[int] = None
    updated_by: Optional[int] = None
    created_at: datetime
    updated_at: datetime
    creator_name: Optional[str] = None
    registered_count: int = 0
    is_registered: bool = False
    registration_status: Optional[str] = None


class EventListResponse(BaseModel):
    """Event list response with pagination."""
    items: List[EventResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class EventRegistrationResponse(BaseModel):
    """Event registration response schema."""
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_id: int
    student_user_id: int
    status: str
    registered_at: datetime
    cancelled_at: Optional[datetime] = None
    waitlist_position: Optional[int] = None
    decision_actor_user_id: Optional[int] = None
    decision_time: Optional[datetime] = None
    student_name: Optional[str] = None
    student_identifier: Optional[str] = None
    student_seat: Optional[str] = None


class EventRegistrationListResponse(BaseModel):
    """Event registration list response with pagination."""
    items: List[EventRegistrationResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class RegistrationCreate(BaseModel):
    """Registration creation schema."""
    event_id: int


class RegistrationToggleResponse(BaseModel):
    """Registration toggle response."""
    registered: bool
    message: str
    registration_id: Optional[int] = None
    status: Optional[str] = None


class CheckInResponse(BaseModel):
    """Check-in response."""
    checked_in: bool
    message: str
    seat: Optional[str] = None
    points_awarded: int = 0
"""Registration schemas."""

from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field, ConfigDict


class RegistrationBase(BaseModel):
    """Base registration schema."""
    event_id: int
    student_user_id: int
    seat: Optional[str] = Field(None, max_length=30)
    mode: str = Field("Solo", pattern="^(Solo|Team)$")
    checked_in: bool = False


class RegistrationCreate(BaseModel):
    """Registration creation schema."""
    event_id: int


class RegistrationResponse(RegistrationBase):
    """Registration response schema."""
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    updated_at: datetime
    event_title: Optional[str] = None
    event_slug: Optional[str] = None
    student_name: Optional[str] = None
    student_identifier: Optional[str] = None


class RegistrationStatusHistoryResponse(BaseModel):
    """Registration status history response schema."""
    model_config = ConfigDict(from_attributes=True)

    id: int
    registration_id: int
    previous_status: Optional[str] = None
    new_status: str
    actor_user_id: Optional[int] = None
    reason: Optional[str] = None
    changed_at: datetime
    actor_name: Optional[str] = None


class RegistrationListResponse(BaseModel):
    """Registration list response with pagination."""
    items: List[RegistrationResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class StudentRegistrationResponse(BaseModel):
    """Student's own registration response."""
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_id: int
    event_title: str
    event_slug: str
    event_date: str
    event_time: str
    event_venue: str
    event_category: str
    event_mentor: Optional[str] = None
    status: str
    registered_at: datetime
    checked_in: bool
    seat: Optional[str] = None
    certificate_issued: bool = False
    certificate_verification_code: Optional[str] = None


class CheckInRequest(BaseModel):
    """Check-in request schema."""
    event_id: int


class CheckInResponse(BaseModel):
    """Check-in response schema."""
    checked_in: bool
    message: str
    seat: Optional[str] = None
    points_awarded: int = 0
    registration_id: int
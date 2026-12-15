"""Student schemas."""

from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field, ConfigDict


class StudentProfileBase(BaseModel):
    """Base student profile schema."""
    student_identifier: str = Field(..., min_length=1, max_length=30)
    college_id: Optional[str] = Field(None, min_length=1, max_length=50)
    full_name: str = Field(..., min_length=1, max_length=200)
    program: Optional[str] = Field(None, max_length=100)
    department: Optional[str] = Field(None, max_length=100)
    year: Optional[str] = Field(None, max_length=20)
    section: Optional[str] = Field(None, max_length=10)
    roll_no: Optional[str] = Field(None, max_length=30)
    phone: Optional[str] = Field(None, max_length=20)
    seat: Optional[str] = Field(None, max_length=30)
    photo_url: Optional[str] = Field(None, max_length=500)


class StudentProfileUpdate(BaseModel):
    """Student profile update schema."""
    college_id: Optional[str] = Field(None, min_length=1, max_length=50)
    program: Optional[str] = Field(None, max_length=100)
    department: Optional[str] = Field(None, max_length=100)
    year: Optional[str] = Field(None, max_length=20)
    section: Optional[str] = Field(None, max_length=10)
    roll_no: Optional[str] = Field(None, max_length=30)
    phone: Optional[str] = Field(None, max_length=20)
    seat: Optional[str] = Field(None, max_length=30)
    photo_url: Optional[str] = Field(None, max_length=500)


class StudentProfileResponse(StudentProfileBase):
    """Student profile response schema."""
    model_config = ConfigDict(from_attributes=True)

    user_id: int
    created_at: datetime
    updated_at: datetime
    user_email: Optional[str] = None
    attended_count: int = 0
    points: int = 0
    track: Optional[str] = None
    github: Optional[str] = None
    linkedin: Optional[str] = None
    skills: List[str] = []
    notify_events: bool = True
    notify_checkin: bool = True


class StudentListResponse(BaseModel):
    """Student list response with pagination."""
    items: List[StudentProfileResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class UserDirectoryItem(BaseModel):
    user_id: int
    email: str
    account_status: str
    roles: List[str]
    full_name: Optional[str] = None
    student_identifier: Optional[str] = None


class UserDirectoryResponse(BaseModel):
    items: List[UserDirectoryItem]
    total: int
    page: int
    page_size: int
    total_pages: int


class JoinRequestResponse(BaseModel):
    """Join request response schema."""
    model_config = ConfigDict(from_attributes=True)

    id: int
    student_user_id: int
    student_name: str
    student_identifier: str
    college_id: Optional[str] = None
    student_email: str
    program: Optional[str] = None
    roll_no: Optional[str] = None
    status: str
    requested_at: datetime
    reviewed_at: Optional[datetime] = None
    reviewer_name: Optional[str] = None
    review_note: Optional[str] = None


class JoinRequestAction(BaseModel):
    """Join request action schema."""
    action: str = Field(..., pattern="^(approve|reject)$")
    note: Optional[str] = None


class JoinRequestListResponse(BaseModel):
    """Join request list response with pagination."""
    items: List[JoinRequestResponse]
    total: int
    page: int
    page_size: int
    total_pages: int

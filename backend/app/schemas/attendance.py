"""Attendance schemas."""

from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field, ConfigDict


class AttendanceSessionBase(BaseModel):
    """Base attendance session schema."""
    event_id: int
    session_name: str = Field(..., min_length=1, max_length=100)
    starts_at: datetime
    ends_at: datetime
    location: Optional[str] = Field(None, max_length=200)
    qr_code_data: Optional[str] = None


class AttendanceSessionCreate(AttendanceSessionBase):
    """Attendance session creation schema."""
    pass


class AttendanceSessionUpdate(BaseModel):
    """Attendance session update schema."""
    session_name: Optional[str] = Field(None, min_length=1, max_length=100)
    starts_at: Optional[datetime] = None
    ends_at: Optional[datetime] = None
    location: Optional[str] = Field(None, max_length=200)
    qr_code_data: Optional[str] = None
    is_active: Optional[bool] = None


class AttendanceSessionResponse(AttendanceSessionBase):
    """Attendance session response schema."""
    model_config = ConfigDict(from_attributes=True)

    id: int
    is_active: bool
    created_at: datetime
    updated_at: datetime
    event_title: Optional[str] = None
    checked_in_count: int = 0


class AttendanceSessionListResponse(BaseModel):
    """Attendance session list response with pagination."""
    items: List[AttendanceSessionResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class AttendanceRecordBase(BaseModel):
    """Base attendance record schema."""
    session_id: int
    registration_id: int
    student_user_id: int
    marking_actor_user_id: int
    method: str = Field("qr_scan", pattern="^(qr_scan|manual|bulk)$")
    status: str = Field("present", pattern="^(present|absent|late|excused)$")
    notes: Optional[str] = None


class AttendanceRecordCreate(BaseModel):
    """Attendance record creation schema."""
    session_id: int
    registration_id: int
    method: str = Field("qr_scan", pattern="^(qr_scan|manual|bulk)$")
    status: str = Field("present", pattern="^(present|absent|late|excused)$")
    notes: Optional[str] = None


class AttendanceRecordUpdate(BaseModel):
    """Attendance record update schema."""
    status: Optional[str] = Field(None, pattern="^(present|absent|late|excused)$")
    notes: Optional[str] = None


class AttendanceRecordResponse(AttendanceRecordBase):
    """Attendance record response schema."""
    model_config = ConfigDict(from_attributes=True)

    id: int
    marked_at: datetime
    student_name: Optional[str] = None
    student_identifier: Optional[str] = None
    student_seat: Optional[str] = None
    event_title: Optional[str] = None
    session_name: Optional[str] = None
    marking_actor_name: Optional[str] = None


class AttendanceRecordListResponse(BaseModel):
    """Attendance record list response with pagination."""
    items: List[AttendanceRecordResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class CheckInRequest(BaseModel):
    """Check-in request schema."""
    session_id: int
    qr_code_data: Optional[str] = None


class CheckInResponse(BaseModel):
    """Check-in response schema."""
    checked_in: bool
    message: str
    session_id: int
    student_user_id: int
    student_name: Optional[str] = None
    student_seat: Optional[str] = None
    points_awarded: int = 0


class AttendanceRosterResponse(BaseModel):
    """Attendance roster response for admin view."""
    model_config = ConfigDict(from_attributes=True)

    session_id: int
    session_name: str
    event_id: int
    event_title: str
    starts_at: datetime
    ends_at: datetime
    location: Optional[str] = None
    total_registered: int
    total_checked_in: int
    roster: List["RosterItem"]


class RosterItem(BaseModel):
    """Roster item schema."""
    registration_id: int
    student_user_id: int
    student_name: str
    student_identifier: str
    student_seat: Optional[str] = None
    status: str
    checked_in_at: Optional[datetime] = None
    method: Optional[str] = None
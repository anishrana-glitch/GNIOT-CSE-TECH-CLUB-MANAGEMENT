"""Certificate schemas."""

from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field, ConfigDict


class CertificateTemplateBase(BaseModel):
    """Base certificate template schema."""
    name: str = Field(..., min_length=1, max_length=100)
    version: str = Field("1.0", max_length=20)
    private_file_key: str = Field(..., min_length=1, max_length=255)
    status: str = Field("pending", pattern="^(pending|approved|rejected|archived|draft|active)$")


class CertificateTemplateCreate(CertificateTemplateBase):
    """Certificate template creation schema."""
    pass


class CertificateTemplateUpdate(BaseModel):
    """Certificate template update schema."""
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    version: Optional[str] = Field(None, max_length=20)
    private_file_key: Optional[str] = Field(None, min_length=1, max_length=255)
    status: Optional[str] = Field(None, pattern="^(draft|active|archived)$")


class CertificateTemplateResponse(CertificateTemplateBase):
    """Certificate template response schema."""
    model_config = ConfigDict(from_attributes=True)

    id: int
    creator_user_id: Optional[int] = None
    created_at: datetime
    updated_at: datetime
    template_key: Optional[str] = None
    category: Optional[str] = None
    tags: str = ""
    description: Optional[str] = None
    submitted_by: Optional[str] = None
    original_filename: Optional[str] = None
    review_note: Optional[str] = None
    reviewed_at: Optional[datetime] = None


class CertificateTemplateListResponse(BaseModel):
    """Certificate template list response with pagination."""
    items: List[CertificateTemplateResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class CertificateBase(BaseModel):
    """Base certificate schema."""
    registration_id: int
    event_id: int
    user_id: int
    template_version: str = Field(..., max_length=20)
    private_pdf_object_key: str = Field(..., min_length=1, max_length=255)
    verification_code: str = Field(..., min_length=1, max_length=100)
    issue_state: str = Field("issued", pattern="^(issued|revoked|reissued)$")
    email_status: str = "not_sent"
    email_error: Optional[str] = None
    revoked_at: Optional[datetime] = None
    reissued_from: Optional[int] = None


class CertificateCreate(BaseModel):
    """Certificate creation schema."""
    registration_id: int


class CertificateIssueResponse(BaseModel):
    """Certificate issue response schema."""
    model_config = ConfigDict(from_attributes=True)

    id: int
    registration_id: int
    event_id: int
    user_id: int
    template_version: str
    private_pdf_object_key: str
    verification_code: str
    issue_state: str
    issued_at: datetime
    event_title: Optional[str] = None
    student_name: Optional[str] = None
    student_identifier: Optional[str] = None


class CertificateResponse(CertificateBase):
    """Certificate response schema."""
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    updated_at: datetime
    event_title: Optional[str] = None
    student_name: Optional[str] = None
    student_identifier: Optional[str] = None


class CertificateListResponse(BaseModel):
    """Certificate list response with pagination."""
    items: List[CertificateResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class CertificateRevokeRequest(BaseModel):
    """Certificate revoke request schema."""
    reason: Optional[str] = None


class CertificateVerifyResponse(BaseModel):
    """Certificate verification response schema."""
    valid: bool
    verification_code: str
    student_name: Optional[str] = None
    student_identifier: Optional[str] = None
    event_title: Optional[str] = None
    issued_at: Optional[datetime] = None
    issue_state: str
    template_version: Optional[str] = None
"""Certificate templates, event settings, and mail account API schemas."""

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


class CertificateTemplateSubmissionResponse(BaseModel):
    id: int
    name: str
    template_key: str
    category: str
    tags: str
    description: Optional[str] = None
    submitted_by: Optional[str] = None
    original_filename: str
    status: str
    review_note: Optional[str] = None
    created_at: datetime
    file_type: str


class CertificateTemplateReviewRequest(BaseModel):
    action: str = Field(pattern="^(approve|reject)$")
    review_note: Optional[str] = Field(None, max_length=500)


class CertificateEventSettings(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    heading: str = Field("Certificate of Participation", min_length=1, max_length=120)
    organization: str = Field("", max_length=160)
    style: str = Field("classic", pattern="^(classic|modern|minimal)$")
    accent_color: str = Field("#b28a44", pattern=r"^#[0-9a-fA-F]{6}$")
    signatory_name: str = Field("", max_length=120)
    signatory_title: str = Field("", max_length=120)
    template_positions: dict = Field(default_factory=dict)
    background_key: Optional[str] = None
    certificate_template_id: Optional[int] = Field(None, ge=1)
    mail_account_id: Optional[int] = Field(None, ge=1)
    email_subject: Optional[str] = Field(None, max_length=200)
    email_body: Optional[str] = Field(None, max_length=10000)

    @field_validator("email_subject")
    @classmethod
    def validate_subject(cls, value):
        if value is not None and ("\r" in value or "\n" in value):
            raise ValueError("Email subject must be a single line")
        return value


class CertificateMailAccountCreate(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    host: str = Field(min_length=1, max_length=255)
    port: int = Field(ge=1, le=65535)
    secure: bool = False
    username: str = Field(min_length=1, max_length=254)
    password: str = Field(min_length=1, max_length=512)
    from_email: str = Field(min_length=3, max_length=254)
    from_name: str = Field("", max_length=120)

    @field_validator("from_email")
    @classmethod
    def validate_email(cls, value):
        if "@" not in value or any(char.isspace() for char in value):
            raise ValueError("Enter a valid sender email address")
        return value


class CertificateMailAccountResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    host: str
    port: int
    secure: bool
    username: str
    from_email: str
    from_name: str
    verified_at: Optional[datetime] = None


class CertificateMailTestRequest(BaseModel):
    recipient: str = Field(min_length=3, max_length=254)

    @field_validator("recipient")
    @classmethod
    def validate_email(cls, value):
        if "@" not in value or any(char.isspace() for char in value):
            raise ValueError("Enter a valid recipient email address")
        return value


class CertificateIssueRequest(BaseModel):
    registration_id: int = Field(ge=1)

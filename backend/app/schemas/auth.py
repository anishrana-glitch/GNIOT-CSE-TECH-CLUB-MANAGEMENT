"""Authentication schemas."""

from datetime import datetime
from typing import Optional
from pydantic import BaseModel, EmailStr, Field, ConfigDict, field_validator, model_validator


def _validate_bcrypt_password_length(value: str) -> str:
    if len(value.encode("utf-8")) > 72:
        raise ValueError("Password must not exceed 72 UTF-8 bytes")
    return value


class TokenBase(BaseModel):
    """Base token schema."""
    access_token: str
    token_type: str = "bearer"
    expires_in: int


class Token(TokenBase):
    """Token response with user info."""
    user: "UserResponse"


class TokenRefresh(BaseModel):
    """Token refresh request."""
    refresh_token: str


class LoginRequest(BaseModel):
    """Login request schema."""
    email: EmailStr
    password: str

    @field_validator("password")
    @classmethod
    def password_fits_hash_scheme(cls, value: str) -> str:
        return _validate_bcrypt_password_length(value)


class ChangePasswordRequest(BaseModel):
    """Authenticated password change request."""
    current_password: str = Field(..., min_length=1, max_length=128)
    new_password: str = Field(..., min_length=12, max_length=128)

    @field_validator("current_password", "new_password")
    @classmethod
    def password_fits_hash_scheme(cls, value: str) -> str:
        return _validate_bcrypt_password_length(value)


class RegisterRequest(BaseModel):
    """Registration request schema."""
    email: EmailStr
    has_gniot_email: bool
    gniot_email: Optional[EmailStr] = None
    password: str = Field(..., min_length=8, max_length=128)
    full_name: str = Field(..., min_length=2, max_length=200)
    student_identifier: str = Field(..., min_length=1, max_length=30)
    college_id: str = Field(..., min_length=1, max_length=50)
    program: Optional[str] = Field(None, max_length=100)
    department: Optional[str] = Field(None, max_length=100)
    year: Optional[str] = Field(None, max_length=20)
    section: Optional[str] = Field(None, max_length=10)
    roll_no: Optional[str] = Field(None, max_length=30)
    phone: Optional[str] = Field(None, max_length=20)

    @field_validator("password")
    @classmethod
    def password_fits_hash_scheme(cls, value: str) -> str:
        return _validate_bcrypt_password_length(value)

    @field_validator("student_identifier", "college_id", mode="before")
    @classmethod
    def strip_identifiers(cls, value):
        return value.strip() if isinstance(value, str) else value

    @field_validator("email", "gniot_email")
    @classmethod
    def normalize_email(cls, value):
        return str(value).strip().lower() if value is not None else value

    @model_validator(mode="after")
    def validate_gniot_email_selection(self):
        if self.has_gniot_email != (self.gniot_email is not None):
            raise ValueError(
                "Provide a GNIOT email when selected, and leave it blank otherwise."
            )
        if self.gniot_email and not self.gniot_email.endswith("@gniot.net.in"):
            raise ValueError("GNIOT student emails must end with @gniot.net.in.")
        return self


class RegistrationResponse(BaseModel):
    """Confirmation returned after creating a Guest account."""
    user_id: int
    email: EmailStr
    account_status: str
    role: str
    verification_challenge_id: Optional[str] = None
    message: str


class GniotEmailVerificationStartRequest(BaseModel):
    email: EmailStr

    @field_validator("email")
    @classmethod
    def normalize_and_validate_domain(cls, value):
        normalized = str(value).strip().lower()
        if not normalized.endswith("@gniot.net.in"):
            raise ValueError("GNIOT student emails must end with @gniot.net.in.")
        return normalized


class GniotEmailVerificationConfirmRequest(BaseModel):
    challenge_id: str = Field(..., min_length=36, max_length=36)
    code: str = Field(..., pattern=r"^\d{6}$")


class GniotEmailVerificationStartResponse(BaseModel):
    challenge_id: str
    email: EmailStr
    expires_in: int
    message: str


class GniotEmailVerificationResponse(BaseModel):
    email: EmailStr
    verified_at: datetime
    role: str
    message: str


class UserResponse(BaseModel):
    """User response schema."""
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    account_status: str
    email_verified_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    student_profile: Optional["StudentProfileResponse"] = None
    roles: list["RoleResponse"] = []


class RoleResponse(BaseModel):
    """Role response schema."""
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: Optional[str] = None


class StudentProfileResponse(BaseModel):
    """Student profile response schema."""
    model_config = ConfigDict(from_attributes=True)

    user_id: int
    student_identifier: str
    college_id: Optional[str] = None
    gniot_email: Optional[EmailStr] = None
    gniot_email_verified_at: Optional[datetime] = None
    full_name: str
    program: Optional[str] = None
    department: Optional[str] = None
    year: Optional[str] = None
    section: Optional[str] = None
    roll_no: Optional[str] = None
    phone: Optional[str] = None
    seat: Optional[str] = None
    photo_url: Optional[str] = None
    created_at: datetime
    updated_at: datetime


# Forward references
Token.model_rebuild()
UserResponse.model_rebuild()

"""Notification schemas."""

from datetime import datetime
from typing import Literal, Optional, List
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class NotificationBase(BaseModel):
    """Base notification schema."""
    recipient_user_id: int
    title: str = Field(..., min_length=1, max_length=200)
    body: str = Field(..., min_length=1)
    type: str = Field(..., min_length=1, max_length=50)
    related_entity_type: Optional[str] = Field(None, max_length=50)
    related_entity_id: Optional[int] = None
    action_url: Optional[str] = Field(None, max_length=500)


class NotificationCreate(NotificationBase):
    """Notification creation schema."""
    pass


class NotificationResponse(NotificationBase):
    """Notification response schema."""
    model_config = ConfigDict(from_attributes=True)

    id: int
    announcement_id: Optional[int] = None
    read_at: Optional[datetime] = None
    created_at: datetime


class NotificationAudience(BaseModel):
    """A supported recipient selector; never accepts arbitrary user IDs."""

    model_config = ConfigDict(extra="forbid")

    type: Literal["role", "all_accounts"]
    role_name: Optional[str] = Field(None, min_length=1, max_length=50)

    @model_validator(mode="after")
    def validate_selector(self):
        if self.type == "role" and not self.role_name:
            raise ValueError("Role audiences require role_name")
        if self.type == "all_accounts" and self.role_name is not None:
            raise ValueError("All-account audiences cannot include role_name")
        return self


class NotificationPreviewRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    audience: NotificationAudience


class ManualNotificationCreateRequest(NotificationPreviewRequest):
    title: str = Field(..., min_length=1, max_length=200)
    body: str = Field(..., min_length=1, max_length=4000)
    action_url: Optional[str] = Field(None, max_length=500)
    expected_recipient_count: int = Field(..., ge=1)

    @field_validator("title", "body")
    @classmethod
    def strip_required_text(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("This field must not be blank")
        return value

    @field_validator("action_url")
    @classmethod
    def require_internal_action_url(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return value
        if (
            not value.startswith("/")
            or value.startswith("//")
            or "\\" in value
            or any(ord(char) < 32 for char in value)
        ):
            raise ValueError("Action URL must be an internal path beginning with a single slash")
        return value


class NotificationPreviewResponse(BaseModel):
    recipient_count: int


class AudienceRoleOption(BaseModel):
    name: str
    description: Optional[str] = None


class AudienceOptionsResponse(BaseModel):
    roles: List[AudienceRoleOption]


class ManualNotificationSendResponse(BaseModel):
    recipient_count: int


class NotificationListResponse(BaseModel):
    """Notification list response with pagination."""
    items: List[NotificationResponse]
    total: int
    unread_count: int
    page: int
    page_size: int
    total_pages: int


class NotificationMarkReadRequest(BaseModel):
    """Mark notification as read request."""
    notification_ids: List[int] = Field(..., min_length=1)


class NotificationMarkAllReadResponse(BaseModel):
    """Mark all notifications as read response."""
    marked_count: int
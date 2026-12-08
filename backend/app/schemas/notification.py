"""Notification schemas."""

from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field, ConfigDict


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
    read_at: Optional[datetime] = None
    created_at: datetime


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
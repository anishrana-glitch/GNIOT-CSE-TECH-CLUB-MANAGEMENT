"""Base Pydantic schemas with common configuration."""

from datetime import datetime
from typing import Any, Generic, Optional, TypeVar
from pydantic import BaseModel, ConfigDict, Field


T = TypeVar("T")


class BaseSchema(BaseModel):
    """Base schema with common configuration."""
    model_config = ConfigDict(
        from_attributes=True,
        populate_by_name=True,
        str_strip_whitespace=True,
    )


class TimestampedSchema(BaseSchema):
    """Schema with created_at and updated_at fields."""
    created_at: datetime
    updated_at: datetime


class ResponseSchema(BaseSchema, Generic[T]):
    """Standard API response wrapper."""
    success: bool = True
    data: Optional[T] = None
    message: Optional[str] = None
    errors: Optional[list[str]] = None


class PaginatedResponse(BaseSchema, Generic[T]):
    """Paginated response wrapper."""
    items: list[T]
    total: int
    page: int
    page_size: int
    total_pages: int


class ErrorResponse(BaseSchema):
    """Error response schema."""
    success: bool = False
    message: str
    errors: Optional[list[str]] = None
    error_code: Optional[str] = None


class MessageResponse(BaseSchema):
    """Simple message response."""
    success: bool = True
    message: str
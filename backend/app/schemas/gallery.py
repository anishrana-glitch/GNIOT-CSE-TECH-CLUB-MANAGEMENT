"""Gallery schemas."""

from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field, ConfigDict


class MediaAlbumBase(BaseModel):
    """Base media album schema."""
    event_id: Optional[int] = None
    title: str = Field(..., min_length=1, max_length=200)
    description: Optional[str] = None
    category: str = Field(..., min_length=1, max_length=50)
    cover_image_key: Optional[str] = Field(None, max_length=255)
    accent: Optional[str] = Field(None, max_length=20)


class MediaAlbumCreate(MediaAlbumBase):
    """Media album creation schema."""
    code: str = Field(..., min_length=1, max_length=20)
    photos_count: int = 0


class MediaAlbumUpdate(BaseModel):
    """Media album update schema."""
    title: Optional[str] = Field(None, min_length=1, max_length=200)
    description: Optional[str] = None
    category: Optional[str] = Field(None, min_length=1, max_length=50)
    cover_image_key: Optional[str] = Field(None, max_length=255)
    accent: Optional[str] = Field(None, max_length=20)
    photos_count: Optional[int] = None


class MediaAlbumResponse(MediaAlbumBase):
    """Media album response schema."""
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    photos_count: int
    created_at: datetime
    updated_at: datetime
    event_title: Optional[str] = None


class MediaAlbumListResponse(BaseModel):
    """Media album list response with pagination."""
    items: List[MediaAlbumResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class MediaFrameBase(BaseModel):
    """Base media frame schema."""
    album_id: int
    label: str = Field(..., min_length=1, max_length=100)
    caption: Optional[str] = None
    sort_order: int = 0
    image_key: str = Field(..., min_length=1, max_length=255)
    width: Optional[int] = None
    height: Optional[int] = None


class MediaFrameCreate(MediaFrameBase):
    """Media frame creation schema."""
    pass


class MediaFrameUpdate(BaseModel):
    """Media frame update schema."""
    label: Optional[str] = Field(None, min_length=1, max_length=100)
    caption: Optional[str] = None
    sort_order: Optional[int] = None
    image_key: Optional[str] = Field(None, min_length=1, max_length=255)
    width: Optional[int] = None
    height: Optional[int] = None


class MediaFrameResponse(MediaFrameBase):
    """Media frame response schema."""
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    updated_at: datetime


class MediaFrameListResponse(BaseModel):
    """Media frame list response."""
    items: List[MediaFrameResponse]
    total: int


class AlbumDetailResponse(BaseModel):
    """Album detail response with frames."""
    model_config = ConfigDict(from_attributes=True)

    album: MediaAlbumResponse
    frames: List[MediaFrameResponse]
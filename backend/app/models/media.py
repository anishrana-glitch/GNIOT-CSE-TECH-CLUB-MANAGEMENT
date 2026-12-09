"""Media/Gallery models."""

from typing import List, Optional

from sqlalchemy import ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class MediaAlbum(Base, TimestampMixin):
    """Media album for event photos/gallery."""

    __tablename__ = "media_albums"

    id: Mapped[int] = mapped_column(Integer(), primary_key=True, index=True)
    event_id: Mapped[Optional[int]] = mapped_column(
        Integer(), ForeignKey("events.id", ondelete="SET NULL"), nullable=True, index=True
    )
    code: Mapped[str] = mapped_column(String(20), unique=True, index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(String(1000), nullable=True)
    category: Mapped[str] = mapped_column(String(50), nullable=False)
    cover_image_key: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    accent: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    photos_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    # Relationships
    event: Mapped[Optional["Event"]] = relationship(back_populates="media_albums")
    frames: Mapped[List["MediaFrame"]] = relationship(
        back_populates="album", cascade="all, delete-orphan", order_by="MediaFrame.sort_order"
    )

    def __repr__(self) -> str:
        return f"<MediaAlbum(code={self.code!r}, title={self.title!r})>"


class MediaFrame(Base, TimestampMixin):
    """Individual media frame/photo in an album."""

    __tablename__ = "media_frames"

    id: Mapped[int] = mapped_column(Integer(), primary_key=True, index=True)
    album_id: Mapped[int] = mapped_column(
        Integer(), ForeignKey("media_albums.id", ondelete="CASCADE"), nullable=False, index=True
    )
    label: Mapped[str] = mapped_column(String(100), nullable=False)
    caption: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    image_key: Mapped[str] = mapped_column(String(255), nullable=False)
    width: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    height: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)

    # Relationships
    album: Mapped["MediaAlbum"] = relationship(back_populates="frames")

    def __repr__(self) -> str:
        return f"<MediaFrame(album={self.album_id}, label={self.label!r})>"
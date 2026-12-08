"""Event model — workshops, talks, hackathons, club sessions, etc."""

from datetime import date, datetime, time
from typing import List, Optional

from sqlalchemy import Date, DateTime, ForeignKey, Integer, String, Text, Time
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class Event(Base, TimestampMixin):
    """Events with publication lifecycle and registration windows."""

    __tablename__ = "events"

    id: Mapped[int] = mapped_column(Integer(), primary_key=True, index=True)
    slug: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False, index=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    venue: Mapped[str] = mapped_column(String(200), nullable=False)
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    ends_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    timezone: Mapped[str] = mapped_column(String(64), nullable=False, default="Asia/Kolkata")
    registration_open_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    registration_close_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    capacity: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    visibility: Mapped[str] = mapped_column(
        String(30), default="public", nullable=False
    )  # public | club_only | invite_only
    status: Mapped[str] = mapped_column(
        String(30), default="draft", nullable=False, index=True
    )  # draft | published | live | completed | cancelled | archived
    approval_required: Mapped[bool] = mapped_column(default=False, nullable=False)
    waitlist_enabled: Mapped[bool] = mapped_column(default=False, nullable=False)
    created_by: Mapped[Optional[int]] = mapped_column(
        Integer(), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    updated_by: Mapped[Optional[int]] = mapped_column(
        Integer(), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )

    # Relationships
    creator: Mapped[Optional["User"]] = relationship(
        foreign_keys=[created_by]
    )
    updater: Mapped[Optional["User"]] = relationship(
        foreign_keys=[updated_by]
    )
    status_history: Mapped[List["EventStatusHistory"]] = relationship(
        back_populates="event", cascade="all, delete-orphan"
    )
    registrations: Mapped[List["EventRegistration"]] = relationship(
        back_populates="event", cascade="all, delete-orphan"
    )
    legacy_registrations: Mapped[List["Registration"]] = relationship(
        back_populates="event", cascade="all, delete-orphan"
    )
    attendance_sessions: Mapped[List["AttendanceSession"]] = relationship(
        back_populates="event", cascade="all, delete-orphan"
    )
    certificates: Mapped[List["Certificate"]] = relationship(
        back_populates="event", cascade="all, delete-orphan"
    )
    media_albums: Mapped[List["MediaAlbum"]] = relationship(
        back_populates="event", cascade="all, delete-orphan"
    )

    def __repr__(self) -> str:  # pragma: no cover
        return f"<Event(slug={self.slug!r}, status={self.status!r})>"
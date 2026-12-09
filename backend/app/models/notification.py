"""Notification model."""

from datetime import datetime
from typing import Optional

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class Notification(Base, TimestampMixin):
    """User notifications."""

    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(Integer(), primary_key=True, index=True)
    recipient_user_id: Mapped[int] = mapped_column(
        Integer(), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    announcement_id: Mapped[Optional[int]] = mapped_column(
        Integer(), ForeignKey("announcements.id", ondelete="SET NULL"), nullable=True, index=True
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    type: Mapped[str] = mapped_column(String(50), nullable=False)  # event_reminder, registration_confirmed, etc.
    related_entity_type: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)  # event, registration, certificate
    related_entity_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    action_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    read_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    # Relationships
    recipient: Mapped["User"] = relationship(back_populates="notifications")

    def __repr__(self) -> str:
        return f"<Notification(id={self.id}, type={self.type!r}, read={self.read_at is not None})>"
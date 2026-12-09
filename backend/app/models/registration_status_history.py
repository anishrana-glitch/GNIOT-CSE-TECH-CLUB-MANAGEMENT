"""Registration transition history."""

from datetime import datetime
from typing import Optional

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class RegistrationStatusHistory(Base, TimestampMixin):
    """Registration transition history, actor, reason, timestamp."""

    __tablename__ = "registration_status_history"

    id: Mapped[int] = mapped_column(Integer(), primary_key=True, index=True)
    registration_id: Mapped[int] = mapped_column(
        Integer(), ForeignKey("event_registrations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    previous_status: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    new_status: Mapped[str] = mapped_column(String(30), nullable=False)
    actor_user_id: Mapped[Optional[int]] = mapped_column(
        Integer(), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    changed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    # Relationships
    registration: Mapped["EventRegistration"] = relationship(back_populates="status_history")
    actor: Mapped[Optional["User"]] = relationship(foreign_keys=[actor_user_id])

    def __repr__(self) -> str:  # pragma: no cover
        return f"<RegistrationStatusHistory(reg={self.registration_id}, {self.previous_status} -> {self.new_status})>"

"""Event registration — links a student profile to an event with seat and check-in state."""

from sqlalchemy import (
    DateTime,
    ForeignKey,
    Integer,
    String,
    func,
    Index,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class Registration(Base, TimestampMixin):
    __tablename__ = "registrations"
    __table_args__ = (
        Index("uq_registration_event_student", "event_id", "student_id", unique=True),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    event_id: Mapped[int] = mapped_column(
        ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True
    )
    student_id: Mapped[int] = mapped_column(
        ForeignKey("student_profiles.user_id", ondelete="CASCADE"), nullable=False, index=True
    )
    seat: Mapped[str] = mapped_column(String(30), nullable=True)
    mode: Mapped[str] = mapped_column(String(20), default="Solo", nullable=False)  # Solo | Team
    checked_in: Mapped[bool] = mapped_column(default=False, nullable=False)
    # created_at (from TimestampMixin) doubles as registered_at

    event: Mapped["Event"] = relationship(back_populates="legacy_registrations")
    student: Mapped["StudentProfile"] = relationship(back_populates="registrations")

    def __repr__(self) -> str:  # pragma: no cover
        return f"<Registration(event_id={self.event_id}, student_id={self.student_id})>"
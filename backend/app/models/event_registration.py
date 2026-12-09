"""Event registration — one current row per event/student."""

from datetime import datetime
from typing import List, Optional

from sqlalchemy import DateTime, ForeignKey, Integer, String, func, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class EventRegistration(Base, TimestampMixin):
    """One current row per event/student: status, waitlist position, decision timestamps."""

    __tablename__ = "event_registrations"

    id: Mapped[int] = mapped_column(Integer(), primary_key=True, index=True)
    event_id: Mapped[int] = mapped_column(
        Integer(), ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True
    )
    student_user_id: Mapped[int] = mapped_column(
        Integer(), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    status: Mapped[str] = mapped_column(
        String(30), default="registered", nullable=False
    )  # registered | approved | cancelled | waitlisted | rejected
    registered_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    cancelled_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    waitlist_position: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    decision_actor_user_id: Mapped[Optional[int]] = mapped_column(
        Integer(), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    decision_time: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    # Relationships
    event: Mapped["Event"] = relationship(back_populates="registrations")
    student: Mapped["User"] = relationship(
        back_populates="registrations", foreign_keys=[student_user_id]
    )
    decision_actor: Mapped[Optional["User"]] = relationship(
        foreign_keys=[decision_actor_user_id]
    )
    status_history: Mapped[List["RegistrationStatusHistory"]] = relationship(
        back_populates="registration", cascade="all, delete-orphan"
    )
    attendance_record: Mapped[Optional["AttendanceRecord"]] = relationship(
        back_populates="registration", uselist=False, cascade="all, delete-orphan"
    )
    certificate: Mapped[Optional["Certificate"]] = relationship(
        back_populates="registration", uselist=False, cascade="all, delete-orphan"
    )

    __table_args__ = (
        # Prevent duplicate active registration per event/student
        Index("uq_event_registration_event_student", "event_id", "student_user_id", unique=True),
    )

    def __repr__(self) -> str:  # pragma: no cover
        return f"<Registration(event={self.event_id}, student={self.student_user_id}, status={self.status!r})>"
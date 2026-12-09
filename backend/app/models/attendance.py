"""Attendance models."""

from datetime import datetime
from typing import Optional, List

from sqlalchemy import DateTime, ForeignKey, Integer, String, Boolean, Index, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class AttendanceSession(Base, TimestampMixin):
    """Attendance session for an event (e.g., morning session, afternoon session)."""

    __tablename__ = "attendance_sessions"

    id: Mapped[int] = mapped_column(Integer(), primary_key=True, index=True)
    event_id: Mapped[int] = mapped_column(
        Integer(), ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True
    )
    session_name: Mapped[str] = mapped_column(String(100), nullable=False)
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    ends_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    location: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    qr_code_data: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    # Relationships
    event: Mapped["Event"] = relationship(back_populates="attendance_sessions")
    attendance_records: Mapped[List["AttendanceRecord"]] = relationship(
        back_populates="session", cascade="all, delete-orphan"
    )

    def __repr__(self) -> str:
        return f"<AttendanceSession(event={self.event_id}, name={self.session_name!r})>"


class AttendanceRecord(Base, TimestampMixin):
    """Individual attendance record for a student in a session."""

    __tablename__ = "attendance_records"

    id: Mapped[int] = mapped_column(Integer(), primary_key=True, index=True)
    session_id: Mapped[int] = mapped_column(
        Integer(), ForeignKey("attendance_sessions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    registration_id: Mapped[int] = mapped_column(
        Integer(), ForeignKey("event_registrations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    student_user_id: Mapped[int] = mapped_column(
        Integer(), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    marking_actor_user_id: Mapped[int] = mapped_column(
        Integer(), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    method: Mapped[str] = mapped_column(
        String(20), default="qr_scan", nullable=False
    )  # qr_scan | manual | bulk
    status: Mapped[str] = mapped_column(
        String(20), default="present", nullable=False
    )  # present | absent | late | excused
    notes: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    marked_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    # Relationships
    session: Mapped["AttendanceSession"] = relationship(back_populates="attendance_records")
    registration: Mapped["EventRegistration"] = relationship(
        back_populates="attendance_record", foreign_keys=[registration_id]
    )
    student: Mapped["User"] = relationship(
        foreign_keys=[student_user_id]
    )
    marking_actor: Mapped["User"] = relationship(
        foreign_keys=[marking_actor_user_id]
    )

    __table_args__ = (
        Index(
            "uq_attendance_session_student",
            "session_id",
            "student_user_id",
            unique=True,
        ),
    )

    def __repr__(self) -> str:
        return f"<AttendanceRecord(session={self.session_id}, student={self.student_user_id}, status={self.status!r})>"

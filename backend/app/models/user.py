"""Account model — one login identity per person (student, staff, or admin)."""

from datetime import datetime
from typing import List, Optional

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class User(Base, TimestampMixin):
    """Login identity and account lifecycle."""

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(
        Integer().with_variant(Integer, "mysql"),  # surrogate PK; DATABASE.md suggests BIGINT
        primary_key=True,
        index=True,
    )
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    auth_version: Mapped[int] = mapped_column(
        Integer, default=0, server_default="0", nullable=False
    )
    account_status: Mapped[str] = mapped_column(
        String(50), default="active", nullable=False
    )  # active | suspended | deleted | pending_verification
    email_verified_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    # Relationships
    student_profile: Mapped[Optional["StudentProfile"]] = relationship(
        back_populates="user", uselist=False, cascade="all, delete-orphan"
    )
    user_roles: Mapped[List["UserRole"]] = relationship(
        back_populates="user", cascade="all, delete-orphan", foreign_keys="[UserRole.user_id]"
    )
    user_sessions: Mapped[List["UserSession"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    created_events: Mapped[List["Event"]] = relationship(
        back_populates="creator", foreign_keys="[Event.created_by]"
    )
    registrations: Mapped[List["EventRegistration"]] = relationship(
        back_populates="student", foreign_keys="[EventRegistration.student_user_id]"
    )
    attendance_records: Mapped[List["AttendanceRecord"]] = relationship(
        back_populates="marking_actor", foreign_keys="[AttendanceRecord.marking_actor_user_id]"
    )
    certificates: Mapped[List["Certificate"]] = relationship(
        back_populates="user"
    )
    notifications: Mapped[List["Notification"]] = relationship(
        back_populates="recipient"
    )
    support_requests: Mapped[List["SupportRequest"]] = relationship(
        back_populates="submitter", foreign_keys="[SupportRequest.submitter_user_id]"
    )
    support_messages: Mapped[List["SupportRequestMessage"]] = relationship(
        back_populates="author"
    )
    audit_logs: Mapped[List["AuditLog"]] = relationship(
        back_populates="actor"
    )

    def __repr__(self) -> str:  # pragma: no cover
        return f"<User(email={self.email!r}, status={self.account_status!r})>"

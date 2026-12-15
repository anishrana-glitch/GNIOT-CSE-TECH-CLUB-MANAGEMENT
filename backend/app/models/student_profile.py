"""Student profile — one-to-one attributes linked to a user account."""

from datetime import datetime
from typing import List, Optional

from sqlalchemy import DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class StudentProfile(Base, TimestampMixin):
    """Student-only attributes, linked one-to-one to users."""

    __tablename__ = "student_profiles"

    user_id: Mapped[int] = mapped_column(
        Integer(), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True, index=True
    )
    student_identifier: Mapped[str] = mapped_column(
        String(30), unique=True, index=True, nullable=False
    )  # e.g. GTC-2026-019
    college_id: Mapped[Optional[str]] = mapped_column(
        String(50), unique=True, index=True, nullable=True
    )  # College-issued identifier; make non-null after existing students are backfilled.
    gniot_email: Mapped[Optional[str]] = mapped_column(
        String(255), unique=True, index=True, nullable=True
    )
    gniot_email_verified_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    full_name: Mapped[str] = mapped_column(String(200), nullable=False)
    program: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)  # B.Tech CSE, MCA, …
    department: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    year: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)  # 1st | 2nd | 3rd | 4th
    section: Mapped[Optional[str]] = mapped_column(String(10), nullable=True)
    roll_no: Mapped[Optional[str]] = mapped_column(String(30), unique=True, nullable=True)
    phone: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    seat: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    photo_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)

    # Relationships
    user: Mapped["User"] = relationship(back_populates="student_profile")
    registrations: Mapped[List["Registration"]] = relationship(
        back_populates="student", cascade="all, delete-orphan"
    )

    def __repr__(self) -> str:  # pragma: no cover
        return f"<StudentProfile(identifier={self.student_identifier!r}, name={self.full_name!r})>"

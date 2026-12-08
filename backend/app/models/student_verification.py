"""Student verification attempts / history."""

from datetime import datetime
from typing import List, Optional

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class StudentVerification(Base, TimestampMixin):
    """Verification attempts/history for student accounts."""

    __tablename__ = "student_verifications"

    id: Mapped[int] = mapped_column(Integer(), primary_key=True, index=True)
    student_user_id: Mapped[int] = mapped_column(
        Integer(), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    status: Mapped[str] = mapped_column(
        String(30), nullable=False
    )  # pending | approved | rejected
    method: Mapped[str] = mapped_column(String(50), nullable=False)  # email_challenge | manual_review
    reviewer_user_id: Mapped[Optional[int]] = mapped_column(
        Integer(), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    decision_time: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    review_note: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Relationships
    student: Mapped["User"] = relationship(foreign_keys=[student_user_id])
    reviewer: Mapped[Optional["User"]] = relationship(
        foreign_keys=[reviewer_user_id]
    )

    def __repr__(self) -> str:  # pragma: no cover
        return f"<StudentVerification(student={self.student_user_id}, status={self.status!r})>"

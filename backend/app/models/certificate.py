"""Certificate issued to a student for an event."""

from datetime import datetime
from typing import List, Optional

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class Certificate(Base, TimestampMixin):
    """Registration/event/user, template version, private PDF object key, opaque verification code."""

    __tablename__ = "certificates"

    id: Mapped[int] = mapped_column(Integer(), primary_key=True, index=True)
    registration_id: Mapped[int] = mapped_column(
        Integer(), ForeignKey("event_registrations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    event_id: Mapped[int] = mapped_column(
        Integer(), ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True
    )
    user_id: Mapped[int] = mapped_column(
        Integer(), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    template_version: Mapped[str] = mapped_column(String(20), nullable=False)
    private_pdf_object_key: Mapped[str] = mapped_column(String(255), nullable=False)
    verification_code: Mapped[str] = mapped_column(
        String(100), unique=True, index=True, nullable=False
    )  # opaque code for public verification
    issue_state: Mapped[str] = mapped_column(
        String(30), default="issued", nullable=False
    )  # issued | revoked | reissued
    email_status: Mapped[str] = mapped_column(
        String(30), default="not_sent", nullable=False
    )  # not_sent | pending | sending | sent | failed
    email_error: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    revoked_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    reissued_from: Mapped[Optional[int]] = mapped_column(
        Integer(), ForeignKey("certificates.id", ondelete="SET NULL"), nullable=True
    )

    # Relationships
    registration: Mapped["EventRegistration"] = relationship(
        back_populates="certificates", foreign_keys=[registration_id]
    )
    event: Mapped["Event"] = relationship(back_populates="certificates")
    user: Mapped["User"] = relationship(back_populates="certificates")
    reissued_from_cert: Mapped[Optional["Certificate"]] = relationship(
        remote_side=[id], foreign_keys=[reissued_from]
    )

    def __repr__(self) -> str:  # pragma: no cover
        return f"<Certificate(code={self.verification_code!r}, state={self.issue_state!r})>"

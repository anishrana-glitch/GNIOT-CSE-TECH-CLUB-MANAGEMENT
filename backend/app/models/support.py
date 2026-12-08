"""Support request models."""

from datetime import datetime
from typing import List, Optional

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class SupportRequest(Base, TimestampMixin):
    """Support/help requests from users."""

    __tablename__ = "support_requests"

    id: Mapped[int] = mapped_column(Integer(), primary_key=True, index=True)
    submitter_user_id: Mapped[int] = mapped_column(
        Integer(), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    assignee_user_id: Mapped[Optional[int]] = mapped_column(
        Integer(), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    subject: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(
        String(30), default="open", nullable=False
    )  # open | in_progress | resolved | closed
    priority: Mapped[str] = mapped_column(
        String(20), default="medium", nullable=False
    )  # low | medium | high | urgent
    resolved_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    # Relationships
    submitter: Mapped["User"] = relationship(
        foreign_keys=[submitter_user_id], back_populates="support_requests"
    )
    assignee: Mapped[Optional["User"]] = relationship(
        foreign_keys=[assignee_user_id]
    )
    messages: Mapped[List["SupportRequestMessage"]] = relationship(
        back_populates="request", cascade="all, delete-orphan"
    )

    def __repr__(self) -> str:
        return f"<SupportRequest(id={self.id}, subject={self.subject!r}, status={self.status!r})>"


class SupportRequestMessage(Base, TimestampMixin):
    """Messages in a support request thread."""

    __tablename__ = "support_request_messages"

    id: Mapped[int] = mapped_column(Integer(), primary_key=True, index=True)
    request_id: Mapped[int] = mapped_column(
        Integer(), ForeignKey("support_requests.id", ondelete="CASCADE"), nullable=False, index=True
    )
    author_user_id: Mapped[int] = mapped_column(
        Integer(), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    body: Mapped[str] = mapped_column(Text, nullable=False)
    is_internal: Mapped[bool] = mapped_column(default=False, nullable=False)

    # Relationships
    request: Mapped["SupportRequest"] = relationship(back_populates="messages")
    author: Mapped["User"] = relationship(back_populates="support_messages")

    def __repr__(self) -> str:
        return f"<SupportRequestMessage(request={self.request_id}, author={self.author_user_id})>"
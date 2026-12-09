"""Staff-authored in-app announcements."""

from typing import Optional

from sqlalchemy import ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin


class Announcement(Base, TimestampMixin):
    """An announcement sent to a resolved audience of user accounts."""

    __tablename__ = "announcements"

    id: Mapped[int] = mapped_column(Integer(), primary_key=True, index=True)
    creator_user_id: Mapped[Optional[int]] = mapped_column(
        Integer(), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    audience_type: Mapped[str] = mapped_column(String(30), nullable=False)
    audience_role_name: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    audience_event_id: Mapped[Optional[int]] = mapped_column(
        Integer(), ForeignKey("events.id", ondelete="SET NULL"), nullable=True, index=True
    )
    recipient_count: Mapped[int] = mapped_column(Integer(), nullable=False)


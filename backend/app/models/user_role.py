"""User-to-role assignments (RBAC)."""

from datetime import datetime
from typing import Optional

from sqlalchemy import DateTime, ForeignKey, Index, Integer, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class UserRole(Base, TimestampMixin):
    """User-to-role assignments, with optional expiry."""

    __tablename__ = "user_roles"

    id: Mapped[int] = mapped_column(Integer(), primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        Integer(), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    role_id: Mapped[int] = mapped_column(
        Integer(), ForeignKey("roles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    grantor_user_id: Mapped[Optional[int]] = mapped_column(
        Integer(), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    grant_time: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    expiry: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    # Relationships
    user: Mapped["User"] = relationship(
        back_populates="user_roles", foreign_keys=[user_id]
    )
    role: Mapped["Role"] = relationship(back_populates="user_roles")
    grantor: Mapped[Optional["User"]] = relationship(
        foreign_keys=[grantor_user_id]
    )

    __table_args__ = (
        Index("uq_user_roles_user_role", "user_id", "role_id", unique=True),
    )

    def __repr__(self) -> str:  # pragma: no cover
        return f"<UserRole(user={self.user_id}, role={self.role_id})>"

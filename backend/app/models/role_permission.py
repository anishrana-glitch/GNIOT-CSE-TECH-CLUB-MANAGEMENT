"""Role-to-permission relation (RBAC)."""

from sqlalchemy import ForeignKey, Index, Integer
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class RolePermission(Base, TimestampMixin):
    """Role-to-permission relation."""

    __tablename__ = "role_permissions"

    id: Mapped[int] = mapped_column(Integer(), primary_key=True, index=True)
    role_id: Mapped[int] = mapped_column(
        Integer(), ForeignKey("roles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    permission_id: Mapped[int] = mapped_column(
        Integer(), ForeignKey("permissions.id", ondelete="CASCADE"), nullable=False, index=True
    )

    # Relationships
    role: Mapped["Role"] = relationship(back_populates="role_permissions")
    permission: Mapped["Permission"] = relationship(back_populates="role_permissions")

    __table_args__ = (
        Index(
            "uq_role_permissions_role_permission",
            "role_id",
            "permission_id",
            unique=True,
        ),
    )

    def __repr__(self) -> str:  # pragma: no cover
        return f"<RolePermission(role={self.role_id}, permission={self.permission_id})>"

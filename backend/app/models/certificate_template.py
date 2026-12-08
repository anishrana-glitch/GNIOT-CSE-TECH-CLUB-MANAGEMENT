"""Certificate templates."""

from typing import Optional

from sqlalchemy import ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class CertificateTemplate(Base, TimestampMixin):
    """Name, version, private file key, status, creator."""

    __tablename__ = "certificate_templates"

    id: Mapped[int] = mapped_column(Integer(), primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    version: Mapped[str] = mapped_column(String(20), nullable=False, default="1.0")
    private_file_key: Mapped[str] = mapped_column(String(255), nullable=False)
    status: Mapped[str] = mapped_column(
        String(30), default="draft", nullable=False
    )  # draft | active | archived
    creator_user_id: Mapped[Optional[int]] = mapped_column(
        Integer(), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )

    # Relationships
    creator: Mapped[Optional["User"]] = relationship(foreign_keys=[creator_user_id])

    def __repr__(self) -> str:  # pragma: no cover
        return f"<CertificateTemplate(name={self.name!r}, version={self.version!r})>"

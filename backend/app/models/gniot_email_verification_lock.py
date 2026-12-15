"""Per-email lock rows used to serialize verification-code rate checks."""

from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class GniotEmailVerificationLock(Base):
    __tablename__ = "gniot_email_verification_locks"

    email: Mapped[str] = mapped_column(String(255), primary_key=True)

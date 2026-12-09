"""Encrypted SMTP sender credentials used by certificate delivery."""

from datetime import datetime
from typing import Optional

from sqlalchemy import Boolean, DateTime, Integer, SmallInteger, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin


class CertificateMailAccount(Base, TimestampMixin):
    __tablename__ = "certificate_mail_accounts"

    id: Mapped[int] = mapped_column(Integer(), primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(80), nullable=False)
    host: Mapped[str] = mapped_column(String(255), nullable=False)
    port: Mapped[int] = mapped_column(SmallInteger(), nullable=False)
    secure: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    username: Mapped[str] = mapped_column(String(254), nullable=False)
    encrypted_password: Mapped[str] = mapped_column(String(1024), nullable=False)
    password_iv: Mapped[str] = mapped_column(String(64), nullable=False)
    password_auth_tag: Mapped[str] = mapped_column(String(64), nullable=False)
    from_email: Mapped[str] = mapped_column(String(254), nullable=False)
    from_name: Mapped[str] = mapped_column(String(120), default="", nullable=False)
    verified_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

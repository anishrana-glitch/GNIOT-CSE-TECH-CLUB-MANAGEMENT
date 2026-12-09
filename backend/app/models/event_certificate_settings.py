"""Per-event certificate appearance, template, and delivery settings."""

from typing import Optional

from sqlalchemy import ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class EventCertificateSettings(Base, TimestampMixin):
    __tablename__ = "event_certificate_settings"

    id: Mapped[int] = mapped_column(Integer(), primary_key=True, index=True)
    event_id: Mapped[int] = mapped_column(
        Integer(), ForeignKey("events.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    heading: Mapped[str] = mapped_column(
        String(120), default="Certificate of Participation", nullable=False
    )
    organization: Mapped[str] = mapped_column(String(160), default="", nullable=False)
    style: Mapped[str] = mapped_column(String(20), default="classic", nullable=False)
    accent_color: Mapped[str] = mapped_column(String(7), default="#b28a44", nullable=False)
    signatory_name: Mapped[str] = mapped_column(String(120), default="", nullable=False)
    signatory_title: Mapped[str] = mapped_column(String(120), default="", nullable=False)
    template_positions: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    background_key: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    certificate_template_id: Mapped[Optional[int]] = mapped_column(
        Integer(), ForeignKey("certificate_templates.id", ondelete="SET NULL"), nullable=True
    )
    mail_account_id: Mapped[Optional[int]] = mapped_column(
        Integer(), ForeignKey("certificate_mail_accounts.id", ondelete="SET NULL"), nullable=True
    )
    email_subject: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    email_body: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    event = relationship("Event")
    certificate_template = relationship("CertificateTemplate")
    mail_account = relationship("CertificateMailAccount")

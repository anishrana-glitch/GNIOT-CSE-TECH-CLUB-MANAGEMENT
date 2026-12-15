"""Domain models package. Import every model here so SQLAlchemy metadata
is fully registered (needed by Alembic autogenerate).
"""

from app.models.attendance import AttendanceRecord, AttendanceSession  # noqa: F401
from app.models.announcement import Announcement  # noqa: F401
from app.models.audit import AuditLog  # noqa: F401
from app.models.certificate import Certificate  # noqa: F401
from app.models.certificate_template import CertificateTemplate  # noqa: F401
from app.models.certificate_mail_account import CertificateMailAccount  # noqa: F401
from app.models.event_certificate_settings import EventCertificateSettings  # noqa: F401
from app.models.event import Event  # noqa: F401
from app.models.event_registration import EventRegistration  # noqa: F401
from app.models.event_status_history import EventStatusHistory  # noqa: F401
from app.models.gniot_email_verification import GniotEmailVerification  # noqa: F401
from app.models.gniot_email_verification_lock import GniotEmailVerificationLock  # noqa: F401
from app.models.media import MediaAlbum, MediaFrame  # noqa: F401
from app.models.notification import Notification  # noqa: F401
from app.models.permission import Permission  # noqa: F401
from app.models.registration import Registration  # noqa: F401
from app.models.registration_status_history import RegistrationStatusHistory  # noqa: F401
from app.models.role import Role  # noqa: F401
from app.models.role_permission import RolePermission  # noqa: F401
from app.models.student_profile import StudentProfile  # noqa: F401
from app.models.student_verification import StudentVerification  # noqa: F401
from app.models.support import SupportRequest, SupportRequestMessage  # noqa: F401
from app.models.user import User  # noqa: F401
from app.models.user_role import UserRole  # noqa: F401
from app.models.user_session import UserSession  # noqa: F401

__all__ = [
    "AttendanceRecord",
    "AttendanceSession",
    "Announcement",
    "AuditLog",
    "Certificate",
    "CertificateTemplate",
    "CertificateMailAccount",
    "EventCertificateSettings",
    "Event",
    "EventRegistration",
    "EventStatusHistory",
    "GniotEmailVerification",
    "GniotEmailVerificationLock",
    "MediaAlbum",
    "MediaFrame",
    "Notification",
    "Permission",
    "Registration",
    "RegistrationStatusHistory",
    "Role",
    "RolePermission",
    "StudentProfile",
    "StudentVerification",
    "SupportRequest",
    "SupportRequestMessage",
    "User",
    "UserRole",
    "UserSession",
]
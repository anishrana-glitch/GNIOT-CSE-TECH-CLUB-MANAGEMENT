"""API v1 router exports."""

from app.api.v1.auth import router as auth_router
from app.api.v1.events import router as events_router
from app.api.v1.students import router as students_router
from app.api.v1.registrations import router as registrations_router
from app.api.v1.certificates import router as certificates_router
from app.api.v1.attendance import router as attendance_router
from app.api.v1.profile import router as profile_router
from app.api.v1.gallery import router as gallery_router
from app.api.v1.notifications import router as notifications_router

__all__ = [
    "auth_router",
    "events_router",
    "students_router",
    "registrations_router",
    "certificates_router",
    "attendance_router",
    "profile_router",
    "gallery_router",
    "notifications_router",
]
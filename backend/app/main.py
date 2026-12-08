from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.v1 import (
    auth_router,
    events_router,
    students_router,
    registrations_router,
    certificates_router,
    attendance_router,
    profile_router,
    gallery_router,
    notifications_router,
)

app = FastAPI(
    title="Tech Club Management API",
    description="Backend API for the Tech Club Management App",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include all routers
app.include_router(auth_router, prefix="/api/v1/auth", tags=["auth"])
app.include_router(events_router, prefix="/api/v1/events", tags=["events"])
app.include_router(students_router, prefix="/api/v1/students", tags=["students"])
app.include_router(registrations_router, prefix="/api/v1/registrations", tags=["registrations"])
app.include_router(certificates_router, prefix="/api/v1/certificates", tags=["certificates"])
app.include_router(attendance_router, prefix="/api/v1/attendance", tags=["attendance"])
app.include_router(profile_router, prefix="/api/v1/profile", tags=["profile"])
app.include_router(gallery_router, prefix="/api/v1/gallery", tags=["gallery"])
app.include_router(notifications_router, prefix="/api/v1/notifications", tags=["notifications"])


@app.get("/")
def home():
    return {
        "success": True,
        "message": "Tech Club Management API is running"
    }


@app.get("/api/v1/health")
def health_check():
    return {
        "success": True,
        "status": "healthy",
        "application": "Tech Club Management"
    }
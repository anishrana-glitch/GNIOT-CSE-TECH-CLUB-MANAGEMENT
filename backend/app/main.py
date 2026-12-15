
import io
import mimetypes
import os
import secrets
import sqlite3
import zipfile
from datetime import datetime
from pathlib import Path
from typing import Literal

from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models.role import Role
from app.models.user import User
from app.models.user_role import UserRole

BASE_DIR = Path(__file__).resolve().parent.parent
DATABASE_PATH = Path(os.getenv("MEDIA_DATABASE_PATH", BASE_DIR / "media.db"))
UPLOAD_DIR = Path(os.getenv("MEDIA_UPLOAD_DIR", BASE_DIR / "uploads"))
MAX_IMAGE_SIZE = 20 * 1024 * 1024
MAX_VIDEO_SIZE = 100 * 1024 * 1024
ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}
ALLOWED_VIDEO_TYPES = {"video/mp4", "video/webm", "video/quicktime"}
MEDIA_CATEGORIES = [
    "Event Highlights", "Opening Ceremony", "Technical Events",
    "Cultural Events", "Workshops", "Guest Sessions",
    "Award Ceremonies", "Closing Ceremony",
]

UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)


def db():
    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def initialize_database():
    with db() as connection:
        connection.executescript(
            """
            CREATE TABLE IF NOT EXISTS event_galleries (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                event_id TEXT NOT NULL,
                title TEXT NOT NULL,
                event_date TEXT,
                visibility TEXT NOT NULL DEFAULT 'private',
                share_token TEXT UNIQUE,
                created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS media_categories (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT UNIQUE NOT NULL
            );
            CREATE TABLE IF NOT EXISTS media_files (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                gallery_id INTEGER NOT NULL,
                event_id TEXT NOT NULL,
                filename TEXT NOT NULL,
                stored_name TEXT NOT NULL,
                original_name TEXT NOT NULL,
                media_type TEXT NOT NULL,
                mime_type TEXT NOT NULL,
                category TEXT NOT NULL,
                caption TEXT,
                size_bytes INTEGER NOT NULL,
                approval_status TEXT NOT NULL DEFAULT 'pending',
                rejection_reason TEXT,
                uploaded_by TEXT NOT NULL,
                reviewed_by TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                FOREIGN KEY (gallery_id) REFERENCES event_galleries(id) ON DELETE CASCADE
            );
            CREATE TABLE IF NOT EXISTS media_approvals (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                media_id INTEGER NOT NULL,
                actor TEXT NOT NULL,
                status TEXT NOT NULL,
                reason TEXT,
                created_at TEXT NOT NULL,
                FOREIGN KEY (media_id) REFERENCES media_files(id) ON DELETE CASCADE
            );
            CREATE TABLE IF NOT EXISTS gallery_shares (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                gallery_id INTEGER NOT NULL,
                token TEXT UNIQUE NOT NULL,
                is_active INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL,
                FOREIGN KEY (gallery_id) REFERENCES event_galleries(id) ON DELETE CASCADE
            );
            CREATE TABLE IF NOT EXISTS media_activity_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                media_id INTEGER,
                actor TEXT NOT NULL,
                action TEXT NOT NULL,
                details TEXT,
                created_at TEXT NOT NULL
            );
            """
        )
        connection.executemany(
            "INSERT OR IGNORE INTO media_categories(name) VALUES (?)",
            [(name,) for name in MEDIA_CATEGORIES],
        )


initialize_database()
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
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/api/v1/media/files", StaticFiles(directory=str(UPLOAD_DIR)), name="media-files")


def now_iso():
    return datetime.utcnow().isoformat(timespec="seconds") + "Z"


def current_principal(
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
):
    role_names = {
        role_name
        for (role_name,) in (
            session.query(Role.name)
            .join(UserRole, UserRole.role_id == Role.id)
            .filter(UserRole.user_id == current_user.id)
            .filter(
                (UserRole.expiry.is_(None))
                | (UserRole.expiry > datetime.utcnow())
            )
            .all()
        )
    }
    if "super_admin" in role_names or "admin" in role_names:
        role = "super_admin"
    elif "event_manager" in role_names:
        role = "event_coordinator"
    else:
        role = next(
            (
                role_name
                for role_name in ("media_team", "faculty", "student", "guest")
                if role_name in role_names
            ),
            "guest",
        )
    return {"role": role, "name": current_user.email}


def require_role(principal, allowed):
    if principal["role"] not in allowed:
        raise HTTPException(status_code=403, detail="You do not have permission for this action.")


def add_log(connection, actor, action, media_id=None, details=None):
    connection.execute(
        "INSERT INTO media_activity_logs(media_id, actor, action, details, created_at) VALUES (?, ?, ?, ?, ?)",
        (media_id, actor, action, details, now_iso()),
    )


def gallery_row(row):
    if not row:
        return None
    item = dict(row)
    item["share_token"] = item.get("share_token")
    item["share_url"] = f"/shared/gallery/{item['share_token']}" if item["share_token"] else None
    return item


def media_row(row):
    item = dict(row)
    item["url"] = f"/api/v1/media/files/{item['stored_name']}"
    item["download_url"] = f"/api/v1/media/{item['id']}/download"
    return item


class GalleryCreate(BaseModel):
    event_id: str
    title: str
    event_date: str | None = None
    visibility: Literal["public", "private"] = "private"


class GalleryVisibility(BaseModel):
    visibility: Literal["public", "private"]


class ApprovalDecision(BaseModel):
    status: Literal["approved", "rejected"]
    reason: str | None = None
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


@app.get("/api/v1/media/categories")
def get_media_categories():
    with db() as connection:
        rows = connection.execute("SELECT name FROM media_categories ORDER BY id").fetchall()
    return {"success": True, "categories": [row["name"] for row in rows]}


@app.get("/api/v1/media/dashboard")
def media_dashboard(principal: dict = Depends(current_principal)):
    require_role(principal, {"super_admin", "event_coordinator", "media_team", "faculty"})
    with db() as connection:
        photos = connection.execute(
            "SELECT COUNT(*) AS count FROM media_files WHERE media_type = 'image'"
        ).fetchone()["count"]
        videos = connection.execute(
            "SELECT COUNT(*) AS count FROM media_files WHERE media_type = 'video'"
        ).fetchone()["count"]
        galleries = connection.execute("SELECT COUNT(*) AS count FROM event_galleries").fetchone()["count"]
        pending = connection.execute(
            "SELECT COUNT(*) AS count FROM media_files WHERE approval_status = 'pending'"
        ).fetchone()["count"]
        storage = connection.execute("SELECT COALESCE(SUM(size_bytes), 0) AS total FROM media_files").fetchone()["total"]
        recent = connection.execute(
            "SELECT * FROM media_files ORDER BY id DESC LIMIT 8"
        ).fetchall()
    return {
        "success": True,
        "totals": {
            "photos": photos,
            "videos": videos,
            "galleries": galleries,
            "pending": pending,
            "storageBytes": storage,
        },
        "recentUploads": [media_row(row) for row in recent],
    }


@app.get("/api/v1/media/galleries")
def list_galleries(
    include_pending: bool = False,
    principal: dict = Depends(current_principal),
):
    require_role(principal, {"super_admin", "event_coordinator", "media_team", "faculty"})
    with db() as connection:
        galleries = connection.execute("SELECT * FROM event_galleries ORDER BY id DESC").fetchall()
        result = []
        for gallery in galleries:
            query = "SELECT * FROM media_files WHERE gallery_id = ?"
            params = [gallery["id"]]
            if not include_pending:
                query += " AND approval_status = 'approved'"
            query += " ORDER BY id DESC"
            media = connection.execute(query, params).fetchall()
            item = gallery_row(gallery)
            item["media"] = [media_row(row) for row in media]
            item["counts"] = {
                "photos": sum(row["media_type"] == "image" for row in media),
                "videos": sum(row["media_type"] == "video" for row in media),
            }
            result.append(item)
    return {"success": True, "galleries": result}


@app.post("/api/v1/media/galleries")
def create_gallery(
    payload: GalleryCreate, principal: dict = Depends(current_principal)
):
    require_role(principal, {"super_admin", "event_coordinator", "media_team"})
    with db() as connection:
        existing = connection.execute(
            "SELECT * FROM event_galleries WHERE event_id = ?", (payload.event_id,)
        ).fetchone()
        if existing:
            return {"success": True, "gallery": gallery_row(existing)}
        share_token = secrets.token_urlsafe(18) if payload.visibility == "public" else None
        cursor = connection.execute(
            "INSERT INTO event_galleries(event_id, title, event_date, visibility, share_token, created_at) VALUES (?, ?, ?, ?, ?, ?)",
            (payload.event_id, payload.title, payload.event_date, payload.visibility, share_token, now_iso()),
        )
        gallery_id = cursor.lastrowid
        if share_token:
            connection.execute(
                "INSERT INTO gallery_shares(gallery_id, token, is_active, created_at) VALUES (?, ?, 1, ?)",
                (gallery_id, share_token, now_iso()),
            )
        gallery = connection.execute("SELECT * FROM event_galleries WHERE id = ?", (gallery_id,)).fetchone()
        add_log(connection, principal["name"], "gallery_created", details=f"gallery_id={gallery_id}")
    return {"success": True, "gallery": gallery_row(gallery)}


@app.post("/api/v1/media/upload")
async def upload_media(
    event_id: str = Form(...),
    title: str = Form(...),
    category: str = Form("Event Highlights"),
    caption: str = Form(""),
    event_date: str = Form(None),
    visibility: str = Form("private"),
    files: list[UploadFile] = File(...),
    principal: dict = Depends(current_principal),
):
    require_role(principal, {"super_admin", "event_coordinator", "media_team"})
    if category not in MEDIA_CATEGORIES:
        raise HTTPException(status_code=400, detail="Unknown media category.")
    if visibility not in {"public", "private"}:
        raise HTTPException(status_code=400, detail="Visibility must be public or private.")
    if not files:
        raise HTTPException(status_code=400, detail="No files supplied.")

    with db() as connection:
        gallery = connection.execute("SELECT * FROM event_galleries WHERE event_id = ?", (event_id,)).fetchone()
        if gallery:
            gallery_id = gallery["id"]
        else:
            share_token = secrets.token_urlsafe(18) if visibility == "public" else None
            cursor = connection.execute(
                "INSERT INTO event_galleries(event_id, title, event_date, visibility, share_token, created_at) VALUES (?, ?, ?, ?, ?, ?)",
                (event_id, title, event_date, visibility, share_token, now_iso()),
            )
            gallery_id = cursor.lastrowid
            if share_token:
                connection.execute(
                    "INSERT INTO gallery_shares(gallery_id, token, is_active, created_at) VALUES (?, ?, 1, ?)",
                    (gallery_id, share_token, now_iso()),
                )

        uploaded = []
        for upload in files:
            content_type = upload.content_type or mimetypes.guess_type(upload.filename or "")[0] or ""
            if content_type in ALLOWED_IMAGE_TYPES:
                media_type = "image"
                max_size = MAX_IMAGE_SIZE
            elif content_type in ALLOWED_VIDEO_TYPES:
                media_type = "video"
                max_size = MAX_VIDEO_SIZE
            else:
                raise HTTPException(status_code=400, detail=f"Unsupported file type: {upload.filename}")

            content = await upload.read()
            if len(content) > max_size:
                raise HTTPException(status_code=413, detail=f"{upload.filename} exceeds the size limit.")
            if not content:
                raise HTTPException(status_code=400, detail=f"{upload.filename} is empty.")

            extension = Path(upload.filename or "").suffix.lower() or (
                ".jpg" if media_type == "image" else ".mp4"
            )
            stored_name = f"{secrets.token_hex(16)}{extension}"
            target = UPLOAD_DIR / stored_name
            target.write_bytes(content)

            cursor = connection.execute(
                """
                INSERT INTO media_files(
                    gallery_id, event_id, filename, stored_name, original_name, media_type,
                    mime_type, category, caption, size_bytes, approval_status, uploaded_by, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)
                """,
                (
                    gallery_id, event_id, stored_name, stored_name, upload.filename or stored_name,
                    media_type, content_type, category, caption, len(content),
                    principal["name"], now_iso(), now_iso(),
                ),
            )
            media_id = cursor.lastrowid
            add_log(connection, principal["name"], "uploaded", media_id, f"{media_type}:{upload.filename}")
            row = connection.execute("SELECT * FROM media_files WHERE id = ?", (media_id,)).fetchone()
            uploaded.append(media_row(row))
    return {"success": True, "galleryId": gallery_id, "uploaded": uploaded}


@app.patch("/api/v1/media/{media_id}/approval")
def review_media(
    media_id: int,
    payload: ApprovalDecision,
    principal: dict = Depends(current_principal),
):
    require_role(principal, {"super_admin", "event_coordinator", "faculty"})
    with db() as connection:
        media = connection.execute("SELECT * FROM media_files WHERE id = ?", (media_id,)).fetchone()
        if not media:
            raise HTTPException(status_code=404, detail="Media file not found.")
        connection.execute(
            "UPDATE media_files SET approval_status = ?, rejection_reason = ?, reviewed_by = ?, updated_at = ? WHERE id = ?",
            (payload.status, payload.reason if payload.status == "rejected" else None, principal["name"], now_iso(), media_id),
        )
        connection.execute(
            "INSERT INTO media_approvals(media_id, actor, status, reason, created_at) VALUES (?, ?, ?, ?, ?)",
            (media_id, principal["name"], payload.status, payload.reason, now_iso()),
        )
        add_log(connection, principal["name"], payload.status, media_id, payload.reason)
        updated = connection.execute("SELECT * FROM media_files WHERE id = ?", (media_id,)).fetchone()
    return {"success": True, "media": media_row(updated)}


@app.patch("/api/v1/media/galleries/{gallery_id}/visibility")
def set_gallery_visibility(
    gallery_id: int,
    payload: GalleryVisibility,
    principal: dict = Depends(current_principal),
):
    require_role(principal, {"super_admin", "event_coordinator"})
    with db() as connection:
        gallery = connection.execute("SELECT * FROM event_galleries WHERE id = ?", (gallery_id,)).fetchone()
        if not gallery:
            raise HTTPException(status_code=404, detail="Gallery not found.")
        share_token = gallery["share_token"]
        if payload.visibility == "public" and not share_token:
            share_token = secrets.token_urlsafe(18)
            connection.execute(
                "INSERT INTO gallery_shares(gallery_id, token, is_active, created_at) VALUES (?, ?, 1, ?)",
                (gallery_id, share_token, now_iso()),
            )
        elif payload.visibility == "private":
            connection.execute("UPDATE gallery_shares SET is_active = 0 WHERE gallery_id = ?", (gallery_id,))
            share_token = None
        connection.execute(
            "UPDATE event_galleries SET visibility = ?, share_token = ? WHERE id = ?",
            (payload.visibility, share_token, gallery_id),
        )
        add_log(connection, principal["name"], "visibility_changed", details=f"gallery_id={gallery_id}:{payload.visibility}")
        updated = connection.execute("SELECT * FROM event_galleries WHERE id = ?", (gallery_id,)).fetchone()
    return {"success": True, "gallery": gallery_row(updated)}


@app.delete("/api/v1/media/{media_id}")
def delete_media(
    media_id: int,
    principal: dict = Depends(current_principal),
):
    require_role(principal, {"super_admin", "event_coordinator", "media_team"})
    with db() as connection:
        media = connection.execute("SELECT * FROM media_files WHERE id = ?", (media_id,)).fetchone()
        if not media:
            raise HTTPException(status_code=404, detail="Media file not found.")
        add_log(connection, principal["name"], "deleted", media_id, media["original_name"])
        connection.execute("DELETE FROM media_files WHERE id = ?", (media_id,))
    target = UPLOAD_DIR / media["stored_name"]
    if target.exists():
        target.unlink()
    return {"success": True}


@app.get("/api/v1/media/{media_id}/download")
def download_media(media_id: int):
    with db() as connection:
        media = connection.execute("SELECT * FROM media_files WHERE id = ?", (media_id,)).fetchone()
    if not media:
        raise HTTPException(status_code=404, detail="Media file not found.")
    target = UPLOAD_DIR / media["stored_name"]
    if not target.exists():
        raise HTTPException(status_code=404, detail="Stored file not found.")
    return FileResponse(
        target,
        media_type=media["mime_type"],
        filename=media["original_name"],
        headers={"Content-Disposition": f"attachment; filename*=UTF-8''{media['original_name']}"},
    )


@app.get("/api/v1/media/galleries/{gallery_id}/download")
def download_gallery_zip(
    gallery_id: int,
    principal: dict = Depends(current_principal),
):
    require_role(principal, {"super_admin", "event_coordinator", "media_team", "faculty", "student"})
    with db() as connection:
        gallery = connection.execute("SELECT * FROM event_galleries WHERE id = ?", (gallery_id,)).fetchone()
        rows = connection.execute(
            "SELECT * FROM media_files WHERE gallery_id = ? AND approval_status = 'approved'",
            (gallery_id,),
        ).fetchall()
    if not gallery:
        raise HTTPException(status_code=404, detail="Gallery not found.")
    return gallery_zip_response(gallery, rows)


@app.get("/api/v1/media/public/galleries/{token}/download")
def download_public_gallery_zip(token: str):
    with db() as connection:
        gallery = connection.execute(
            "SELECT * FROM event_galleries WHERE share_token = ? AND visibility = 'public'",
            (token,),
        ).fetchone()
        if not gallery:
            raise HTTPException(status_code=404, detail="Public gallery not found.")
        rows = connection.execute(
            "SELECT * FROM media_files WHERE gallery_id = ? AND approval_status = 'approved'",
            (gallery["id"],),
        ).fetchall()
    return gallery_zip_response(gallery, rows)


def gallery_zip_response(gallery, rows):
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
        for row in rows:
            target = UPLOAD_DIR / row["stored_name"]
            if target.exists():
                archive.write(target, row["original_name"])
    buffer.seek(0)
    safe_title = "".join(ch if ch.isalnum() or ch in "-_" else "-" for ch in gallery["title"])
    return StreamingResponse(
        buffer,
        media_type="application/zip",
        headers={"Content-Disposition": f"attachment; filename=\"{safe_title or 'event-gallery'}.zip\""},
    )


@app.get("/api/v1/media/public/galleries")
def public_galleries():
    with db() as connection:
        galleries = connection.execute(
            "SELECT * FROM event_galleries WHERE visibility = 'public' ORDER BY id DESC"
        ).fetchall()
        result = []
        for gallery in galleries:
            media = connection.execute(
                "SELECT * FROM media_files WHERE gallery_id = ? AND approval_status = 'approved' ORDER BY id DESC",
                (gallery["id"],),
            ).fetchall()
            item = gallery_row(gallery)
            item["media"] = [media_row(row) for row in media]
            result.append(item)
    return {"success": True, "galleries": result}


@app.get("/api/v1/media/public/galleries/{token}")
def public_gallery(token: str):
    with db() as connection:
        gallery = connection.execute(
            "SELECT * FROM event_galleries WHERE share_token = ? AND visibility = 'public'",
            (token,),
        ).fetchone()
        if not gallery:
            raise HTTPException(status_code=404, detail="Public gallery not found.")
        media = connection.execute(
            "SELECT * FROM media_files WHERE gallery_id = ? AND approval_status = 'approved' ORDER BY id DESC",
            (gallery["id"],),
        ).fetchall()
    item = gallery_row(gallery)
    item["media"] = [media_row(row) for row in media]
    return {"success": True, "gallery": item}

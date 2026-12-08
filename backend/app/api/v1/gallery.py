"""Gallery API routes."""

from datetime import datetime
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user, get_current_user_optional, require_role
from app.database import get_db
from app.models.media import MediaAlbum, MediaFrame
from app.models.event import Event
from app.schemas.gallery import (
    MediaAlbumCreate,
    MediaAlbumUpdate,
    MediaAlbumResponse,
    MediaAlbumListResponse,
    MediaFrameCreate,
    MediaFrameUpdate,
    MediaFrameResponse,
    MediaFrameListResponse,
    AlbumDetailResponse,
)
from app.schemas.base import MessageResponse

router = APIRouter(tags=["gallery"])


@router.get("/albums", response_model=MediaAlbumListResponse)
def list_albums(
    event_id: Optional[int] = Query(None, description="Filter by event"),
    category: Optional[str] = Query(None, description="Filter by category"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    """List media albums (public or authenticated)."""
    query = (
        db.query(MediaAlbum)
        .options(joinedload(MediaAlbum.event))
    )

    if event_id:
        query = query.filter(MediaAlbum.event_id == event_id)
    if category:
        query = query.filter(MediaAlbum.category == category)

    total = query.count()
    albums = query.order_by(MediaAlbum.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()

    items = []
    for album in albums:
        event_title = None
        if album.event:
            event_title = album.event.title

        items.append(MediaAlbumResponse(
            id=album.id,
            event_id=album.event_id,
            code=album.code,
            title=album.title,
            description=album.description,
            category=album.category,
            cover_image_key=album.cover_image_key,
            accent=album.accent,
            photos_count=album.photos_count,
            created_at=album.created_at,
            updated_at=album.updated_at,
            event_title=event_title,
        ))

    return MediaAlbumListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=(total + page_size - 1) // page_size,
    )


@router.get("/albums/{album_id}", response_model=AlbumDetailResponse)
def get_album(
    album_id: int,
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    """Get album with frames."""
    album = (
        db.query(MediaAlbum)
        .options(
            joinedload(MediaAlbum.event),
            joinedload(MediaAlbum.frames),
        )
        .filter(MediaAlbum.id == album_id)
        .first()
    )
    if not album:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Album not found")

    event_title = None
    if album.event:
        event_title = album.event.title

    album_response = MediaAlbumResponse(
        id=album.id,
        event_id=album.event_id,
        code=album.code,
        title=album.title,
        description=album.description,
        category=album.category,
        cover_image_key=album.cover_image_key,
        accent=album.accent,
        photos_count=album.photos_count,
        created_at=album.created_at,
        updated_at=album.updated_at,
        event_title=event_title,
    )

    frames = []
    for frame in sorted(album.frames, key=lambda f: f.sort_order):
        frames.append(MediaFrameResponse(
            id=frame.id,
            album_id=frame.album_id,
            label=frame.label,
            caption=frame.caption,
            sort_order=frame.sort_order,
            image_key=frame.image_key,
            width=frame.width,
            height=frame.height,
            created_at=frame.created_at,
            updated_at=frame.updated_at,
        ))

    return AlbumDetailResponse(album=album_response, frames=frames)


@router.post("/albums", response_model=MediaAlbumResponse, status_code=status.HTTP_201_CREATED)
def create_album(
    album_data: MediaAlbumCreate,
    current_user: User = Depends(require_role("admin", "event_manager")),
    db: Session = Depends(get_db),
):
    """Create a media album."""
    if album_data.event_id:
        event = db.query(Event).filter(Event.id == album_data.event_id).first()
        if not event:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    # Check code uniqueness
    existing = db.query(MediaAlbum).filter(MediaAlbum.code == album_data.code).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Album code already exists")

    album = MediaAlbum(
        event_id=album_data.event_id,
        code=album_data.code,
        title=album_data.title,
        description=album_data.description,
        category=album_data.category,
        cover_image_key=album_data.cover_image_key,
        accent=album_data.accent,
        photos_count=album_data.photos_count,
    )
    db.add(album)
    db.commit()
    db.refresh(album)

    event_title = None
    if album.event:
        event_title = album.event.title

    return MediaAlbumResponse(
        id=album.id,
        event_id=album.event_id,
        code=album.code,
        title=album.title,
        description=album.description,
        category=album.category,
        cover_image_key=album.cover_image_key,
        accent=album.accent,
        photos_count=album.photos_count,
        created_at=album.created_at,
        updated_at=album.updated_at,
        event_title=event_title,
    )


@router.patch("/albums/{album_id}", response_model=MediaAlbumResponse)
def update_album(
    album_id: int,
    album_data: MediaAlbumUpdate,
    current_user: User = Depends(require_role("admin", "event_manager")),
    db: Session = Depends(get_db),
):
    """Update a media album."""
    album = db.query(MediaAlbum).filter(MediaAlbum.id == album_id).first()
    if not album:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Album not found")

    update_data = album_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(album, field, value)

    db.commit()
    db.refresh(album)

    event_title = None
    if album.event:
        event_title = album.event.title

    return MediaAlbumResponse(
        id=album.id,
        event_id=album.event_id,
        code=album.code,
        title=album.title,
        description=album.description,
        category=album.category,
        cover_image_key=album.cover_image_key,
        accent=album.accent,
        photos_count=album.photos_count,
        created_at=album.created_at,
        updated_at=album.updated_at,
        event_title=event_title,
    )


@router.delete("/albums/{album_id}", response_model=MessageResponse)
def delete_album(
    album_id: int,
    current_user: User = Depends(require_role("admin")),
    db: Session = Depends(get_db),
):
    """Delete a media album."""
    album = db.query(MediaAlbum).filter(MediaAlbum.id == album_id).first()
    if not album:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Album not found")

    db.delete(album)
    db.commit()

    return MessageResponse(message="Album deleted successfully")


@router.post("/albums/{album_id}/frames", response_model=MediaFrameResponse, status_code=status.HTTP_201_CREATED)
def add_frame(
    album_id: int,
    frame_data: MediaFrameCreate,
    current_user: User = Depends(require_role("admin", "event_manager")),
    db: Session = Depends(get_db),
):
    """Add a frame to an album."""
    album = db.query(MediaAlbum).filter(MediaAlbum.id == album_id).first()
    if not album:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Album not found")

    frame = MediaFrame(
        album_id=album_id,
        label=frame_data.label,
        caption=frame_data.caption,
        sort_order=frame_data.sort_order,
        image_key=frame_data.image_key,
        width=frame_data.width,
        height=frame_data.height,
    )
    db.add(frame)

    # Update album photos count
    album.photos_count = db.query(MediaFrame).filter(MediaFrame.album_id == album_id).count() + 1

    db.commit()
    db.refresh(frame)

    return MediaFrameResponse.model_validate(frame)


@router.patch("/frames/{frame_id}", response_model=MediaFrameResponse)
def update_frame(
    frame_id: int,
    frame_data: MediaFrameUpdate,
    current_user: User = Depends(require_role("admin", "event_manager")),
    db: Session = Depends(get_db),
):
    """Update a frame."""
    frame = db.query(MediaFrame).filter(MediaFrame.id == frame_id).first()
    if not frame:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Frame not found")

    update_data = frame_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(frame, field, value)

    db.commit()
    db.refresh(frame)

    return MediaFrameResponse.model_validate(frame)


@router.delete("/frames/{frame_id}", response_model=MessageResponse)
def delete_frame(
    frame_id: int,
    current_user: User = Depends(require_role("admin", "event_manager")),
    db: Session = Depends(get_db),
):
    """Delete a frame."""
    frame = db.query(MediaFrame).filter(MediaFrame.id == frame_id).first()
    if not frame:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Frame not found")

    album_id = frame.album_id
    db.delete(frame)

    # Update album photos count
    album = db.query(MediaAlbum).filter(MediaAlbum.id == album_id).first()
    if album:
        album.photos_count = db.query(MediaFrame).filter(MediaFrame.album_id == album_id).count()

    db.commit()

    return MessageResponse(message="Frame deleted successfully")
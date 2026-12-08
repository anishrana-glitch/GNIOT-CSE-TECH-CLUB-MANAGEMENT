"""Notifications API routes."""

from datetime import datetime
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user
from app.database import get_db
from app.models.notification import Notification
from app.schemas.notification import (
    NotificationResponse,
    NotificationListResponse,
    NotificationMarkReadRequest,
    NotificationMarkAllReadResponse,
)
from app.schemas.base import MessageResponse

router = APIRouter(tags=["notifications"])


@router.get("", response_model=NotificationListResponse)
def list_notifications(
    unread_only: bool = Query(False, description="Show only unread notifications"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List current user's notifications."""
    query = db.query(Notification).filter(Notification.recipient_user_id == current_user.id)

    if unread_only:
        query = query.filter(Notification.read_at.is_(None))

    total = query.count()
    unread_count = db.query(Notification).filter(
        Notification.recipient_user_id == current_user.id,
        Notification.read_at.is_(None),
    ).count()

    notifications = query.order_by(Notification.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()

    items = [NotificationResponse.model_validate(n) for n in notifications]

    return NotificationListResponse(
        items=items,
        total=total,
        unread_count=unread_count,
        page=page,
        page_size=page_size,
        total_pages=(total + page_size - 1) // page_size,
    )


@router.get("/{notification_id}", response_model=NotificationResponse)
def get_notification(
    notification_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get a notification by ID."""
    notification = db.query(Notification).filter(
        Notification.id == notification_id,
        Notification.recipient_user_id == current_user.id,
    ).first()
    if not notification:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found")

    return NotificationResponse.model_validate(notification)


@router.post("/mark-read", response_model=MessageResponse)
def mark_notifications_read(
    request: NotificationMarkReadRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Mark notifications as read."""
    notifications = db.query(Notification).filter(
        Notification.id.in_(request.notification_ids),
        Notification.recipient_user_id == current_user.id,
        Notification.read_at.is_(None),
    ).all()

    for notification in notifications:
        notification.read_at = datetime.utcnow()

    db.commit()

    return MessageResponse(message=f"Marked {len(notifications)} notifications as read")


@router.post("/mark-all-read", response_model=NotificationMarkAllReadResponse)
def mark_all_notifications_read(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Mark all notifications as read."""
    count = db.query(Notification).filter(
        Notification.recipient_user_id == current_user.id,
        Notification.read_at.is_(None),
    ).update({Notification.read_at: datetime.utcnow()})

    db.commit()

    return NotificationMarkAllReadResponse(marked_count=count)


@router.delete("/{notification_id}", response_model=MessageResponse)
def delete_notification(
    notification_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Delete a notification."""
    notification = db.query(Notification).filter(
        Notification.id == notification_id,
        Notification.recipient_user_id == current_user.id,
    ).first()
    if not notification:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found")

    db.delete(notification)
    db.commit()

    return MessageResponse(message="Notification deleted")
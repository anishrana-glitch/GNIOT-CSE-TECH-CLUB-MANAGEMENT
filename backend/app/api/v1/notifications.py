"""Versioned HTTP routes for the notification center."""

from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.auth import get_current_user, require_role
from app.database import get_db
from app.models.notification import Notification
from app.models.role import Role
from app.models.user import User
from app.notifications.service import create_manual_notifications, resolve_recipient_ids
from app.schemas.base import MessageResponse
from app.schemas.notification import (
    ManualNotificationCreateRequest,
    ManualNotificationSendResponse,
    AudienceOptionsResponse,
    AudienceRoleOption,
    NotificationListResponse,
    NotificationMarkAllReadResponse,
    NotificationMarkReadRequest,
    NotificationPreviewRequest,
    NotificationPreviewResponse,
    NotificationResponse,
)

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

    notifications = (
        query.order_by(Notification.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    return NotificationListResponse(
        items=[NotificationResponse.model_validate(item) for item in notifications],
        total=total,
        unread_count=unread_count,
        page=page,
        page_size=page_size,
        total_pages=(total + page_size - 1) // page_size,
    )


@router.get("/admin/audience-options", response_model=AudienceOptionsResponse)
def get_audience_options(
    current_user: User = Depends(require_role("admin")),
    db: Session = Depends(get_db),
):
    """Return selectable roles for authorized manual notification sends."""
    roles = (
        db.query(Role)
        .order_by(Role.name)
        .all()
    )
    return AudienceOptionsResponse(
        roles=[AudienceRoleOption(name=role.name, description=role.description) for role in roles],
    )


@router.post(
    "/admin/audience-preview",
    response_model=NotificationPreviewResponse,
)
def preview_notification_audience(
    request: NotificationPreviewRequest,
    current_user: User = Depends(require_role("admin")),
    db: Session = Depends(get_db),
):
    """Preview the number of active users matching a supported audience."""
    try:
        recipient_ids = resolve_recipient_ids(db, request.audience)
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    return NotificationPreviewResponse(recipient_count=len(recipient_ids))


@router.post(
    "/admin/send",
    response_model=ManualNotificationSendResponse,
    status_code=status.HTTP_200_OK,
)
def send_manual_notification(
    request: ManualNotificationCreateRequest,
    current_user: User = Depends(require_role("admin")),
    db: Session = Depends(get_db),
):
    """Create a manual notification and fan it out to the selected audience."""
    try:
        recipient_ids = resolve_recipient_ids(db, request.audience)
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc

    if len(recipient_ids) != request.expected_recipient_count:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Audience membership changed; preview the audience again before sending",
        )
    if not recipient_ids:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Cannot send a notification to an empty audience",
        )

    recipient_count = create_manual_notifications(
        db,
        creator_user_id=current_user.id,
        title=request.title,
        body=request.body,
        action_url=request.action_url,
        audience=request.audience,
        recipient_ids=recipient_ids,
    )
    return ManualNotificationSendResponse(recipient_count=recipient_count)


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

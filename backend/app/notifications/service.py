"""Notification audience resolution and fan-out."""

import json
from datetime import datetime

from sqlalchemy.orm import Session

from app.models.audit import AuditLog
from app.models.notification import Notification
from app.models.role import Role
from app.models.user import User
from app.models.user_role import UserRole
from app.schemas.notification import NotificationAudience


def add_notifications_for_users(
    db: Session,
    *,
    recipient_ids: list[int],
    title: str,
    body: str,
    notification_type: str,
    action_url: str | None = None,
    related_entity_type: str | None = None,
    related_entity_id: int | None = None,
    announcement_id: int | None = None,
) -> list[Notification]:
    """Add per-user notification records to the caller's transaction."""
    notifications = [
        Notification(
            recipient_user_id=recipient_id,
            announcement_id=announcement_id,
            title=title,
            body=body,
            type=notification_type,
            related_entity_type=related_entity_type,
            related_entity_id=related_entity_id,
            action_url=action_url,
        )
        for recipient_id in dict.fromkeys(recipient_ids)
    ]
    db.add_all(notifications)
    return notifications


def resolve_recipient_ids(db: Session, audience: NotificationAudience) -> list[int]:
    """Resolve a role or all-account audience to active users."""
    now = datetime.utcnow()
    if audience.type == "all_accounts":
        rows = db.query(User.id).filter(User.account_status == "active").all()
        return [user_id for (user_id,) in rows]

    if audience.type == "role":
        role = db.query(Role).filter(Role.name == audience.role_name).first()
        if role is None:
            raise LookupError("Audience role not found")

        rows = (
            db.query(User.id)
            .join(UserRole, UserRole.user_id == User.id)
            .filter(
                User.account_status == "active",
                UserRole.role_id == role.id,
                (UserRole.expiry.is_(None)) | (UserRole.expiry > now),
            )
            .distinct()
            .all()
        )
        return [user_id for (user_id,) in rows]

def create_manual_notifications(
    db: Session,
    *,
    creator_user_id: int,
    title: str,
    body: str,
    action_url: str | None,
    audience: NotificationAudience,
    recipient_ids: list[int],
) -> int:
    """Persist one manually composed notification per recipient and audit the send."""
    add_notifications_for_users(
        db,
        recipient_ids=recipient_ids,
        title=title,
        body=body,
        notification_type="manual",
        action_url=action_url,
    )
    db.add(
        AuditLog(
            actor_user_id=creator_user_id,
            action="notification.manual.send",
            entity_type="notification",
            details=json.dumps(
                {
                    "audience_type": audience.type,
                    "role_name": audience.role_name,
                    "recipient_count": len(recipient_ids),
                }
            ),
        )
    )
    db.commit()
    return len(recipient_ids)

from app.models import AuditLog, Notification
from app.auth import get_password_hash


def test_staff_can_sign_in_and_select_the_super_admin_account(
    client, db_session, actors
):
    actors["admin"].password_hash = get_password_hash("NotificationDemoPassword123!")
    db_session.commit()

    login = client.post(
        "/api/v1/auth/login",
        json={
            "email": actors["admin"].email,
            "password": "NotificationDemoPassword123!",
        },
    )
    assert login.status_code == 200, login.text
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    response = client.get(
        "/api/v1/notifications/admin/audience-options",
        headers=headers,
    )
    assert response.status_code == 200
    assert "super_admin" in [role["name"] for role in response.json()["roles"]]


def test_manual_role_notification_reaches_only_active_role_members(
    client, db_session, actors, auth_headers
):
    admin_headers = auth_headers(actors["admin"])
    audience = {"type": "role", "role_name": "student"}

    preview = client.post(
        "/api/v1/notifications/admin/audience-preview",
        json={"audience": audience},
        headers=admin_headers,
    )
    assert preview.status_code == 200
    assert preview.json()["recipient_count"] == 2

    expired_role_preview = client.post(
        "/api/v1/notifications/admin/audience-preview",
        json={"audience": {"type": "role", "role_name": "event_manager"}},
        headers=admin_headers,
    )
    assert expired_role_preview.status_code == 200
    assert expired_role_preview.json()["recipient_count"] == 0

    send = client.post(
        "/api/v1/notifications/admin/send",
        json={
            "title": "Club update",
            "body": "The next workshop schedule is available.",
            "action_url": "/student/events",
            "audience": audience,
            "expected_recipient_count": 2,
        },
        headers=admin_headers,
    )
    assert send.status_code == 200
    assert send.json()["recipient_count"] == 2
    assert db_session.query(Notification).count() == 2
    assert all(
        item.type == "manual" and item.announcement_id is None
        for item in db_session.query(Notification).all()
    )
    assert db_session.query(AuditLog).filter_by(action="notification.manual.send").count() == 1

    first_inbox = client.get(
        "/api/v1/notifications",
        headers=auth_headers(actors["student_one"]),
    )
    assert first_inbox.status_code == 200
    assert first_inbox.json()["total"] == 1
    assert first_inbox.json()["items"][0]["body"] == "The next workshop schedule is available."

    other_student_cannot_read_first_users_notification = client.get(
        f"/api/v1/notifications/{first_inbox.json()['items'][0]['id']}",
        headers=auth_headers(actors["student_two"]),
    )
    assert other_student_cannot_read_first_users_notification.status_code == 404

    mark_read = client.post(
        "/api/v1/notifications/mark-read",
        json={"notification_ids": [first_inbox.json()["items"][0]["id"]]},
        headers=auth_headers(actors["student_one"]),
    )
    assert mark_read.status_code == 200
    refreshed_inbox = client.get(
        "/api/v1/notifications",
        headers=auth_headers(actors["student_one"]),
    )
    assert refreshed_inbox.json()["unread_count"] == 0


def test_manual_notification_targets_super_admin_and_all_active_accounts(
    client, db_session, actors, auth_headers
):
    headers = auth_headers(actors["admin"])
    super_admin_audience = {"type": "role", "role_name": "super_admin"}
    all_accounts_audience = {"type": "all_accounts"}

    admin_preview = client.post(
        "/api/v1/notifications/admin/audience-preview",
        json={"audience": super_admin_audience},
        headers=headers,
    )
    assert admin_preview.status_code == 200
    assert admin_preview.json()["recipient_count"] == 1

    all_preview = client.post(
        "/api/v1/notifications/admin/audience-preview",
        json={"audience": all_accounts_audience},
        headers=headers,
    )
    assert all_preview.status_code == 200
    assert all_preview.json()["recipient_count"] == 3

    send = client.post(
        "/api/v1/notifications/admin/send",
        json={
            "title": "Demo notification",
            "body": "This notification should appear in the admin inbox.",
            "audience": super_admin_audience,
            "expected_recipient_count": 1,
        },
        headers=headers,
    )
    assert send.status_code == 200
    admin_inbox = client.get("/api/v1/notifications", headers=headers)
    assert admin_inbox.status_code == 200
    assert admin_inbox.json()["unread_count"] == 1
    assert admin_inbox.json()["items"][0]["title"] == "Demo notification"

    all_accounts_send = client.post(
        "/api/v1/notifications/admin/send",
        json={
            "title": "All-account demo",
            "body": "Delivered to every active account.",
            "audience": all_accounts_audience,
            "expected_recipient_count": 3,
        },
        headers=headers,
    )
    assert all_accounts_send.status_code == 200
    assert all_accounts_send.json()["recipient_count"] == 3
    assert db_session.query(Notification).count() == 4


def test_manual_notification_send_requires_staff_and_fresh_audience_count(
    client, actors, auth_headers
):
    request = {
        "title": "Club update",
        "body": "Please check the portal.",
        "audience": {"type": "role", "role_name": "student"},
        "expected_recipient_count": 2,
    }
    unauthorized = client.post(
        "/api/v1/notifications/admin/send",
        json=request,
        headers=auth_headers(actors["student_one"]),
    )
    assert unauthorized.status_code == 403

    stale_preview = client.post(
        "/api/v1/notifications/admin/send",
        json={**request, "expected_recipient_count": 1},
        headers=auth_headers(actors["admin"]),
    )
    assert stale_preview.status_code == 409


def test_manual_notification_rejects_external_action_url(client, actors, auth_headers):
    response = client.post(
        "/api/v1/notifications/admin/send",
        json={
            "title": "Club update",
            "body": "Please check the portal.",
            "action_url": "https://example.com",
            "audience": {"type": "role", "role_name": "student"},
            "expected_recipient_count": 2,
        },
        headers=auth_headers(actors["admin"]),
    )
    assert response.status_code == 422

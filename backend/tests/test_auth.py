from app.models.audit import AuditLog
from app.models.gniot_email_verification import GniotEmailVerification
from app.models.gniot_email_verification_lock import GniotEmailVerificationLock
from app.models.event_registration import EventRegistration
from app.models.role import Role
from app.models.student_profile import StudentProfile
from app.models.user import User
from app.models.user_role import UserRole


def registration_payload(**overrides):
    payload = {
        "full_name": "Test Student",
        "email": "new.account@example.com",
        "password": "valid-password-123",
        "has_gniot_email": False,
        "gniot_email": None,
        "student_identifier": "GTC-TEST-1",
        "college_id": "COLLEGE-TEST-1",
        "program": "B.Tech CSE",
    }
    payload.update(overrides)
    return payload


def test_registration_creates_guest_account(client, db_session, actors):
    response = client.post(
        "/api/v1/auth/register",
        json=registration_payload(),
    )

    assert response.status_code == 201
    assert response.json()["role"] == "guest"
    assert response.json()["verification_challenge_id"] is None

    user = db_session.query(User).filter_by(email="new.account@example.com").one()
    roles = [
        assignment.role.name
        for assignment in db_session.query(UserRole).filter_by(user_id=user.id).all()
    ]
    assert user.account_status == "active"
    assert roles == ["guest"]
    assert db_session.query(GniotEmailVerification).count() == 0


def test_registration_restores_missing_guest_role(client, db_session, actors):
    db_session.query(Role).filter(Role.name == "guest").delete(
        synchronize_session=False
    )
    db_session.commit()

    response = client.post(
        "/api/v1/auth/register",
        json=registration_payload(),
    )

    assert response.status_code == 201
    assert response.json()["role"] == "guest"
    assert db_session.query(Role).filter(Role.name == "guest").one()


def test_gniot_otp_verification_promotes_guest_to_student(
    client, db_session, actors, monkeypatch
):
    import app.api.v1.auth as auth_routes

    sent_codes = []
    monkeypatch.setattr(auth_routes.secrets, "randbelow", lambda _: 123456)
    monkeypatch.setattr(
        auth_routes,
        "send_gniot_verification_code",
        lambda email, code: sent_codes.append((email, code)),
    )

    response = client.post(
        "/api/v1/auth/register",
        json=registration_payload(
            has_gniot_email=True,
            gniot_email="firstname_123@gniot.net.in",
        ),
    )

    assert response.status_code == 201
    challenge_id = response.json()["verification_challenge_id"]
    assert sent_codes == [("firstname_123@gniot.net.in", "123456")]

    verified = client.post(
        "/api/v1/auth/gniot-email/verify",
        json={"challenge_id": challenge_id, "code": "123456"},
    )

    assert verified.status_code == 200
    assert verified.json()["role"] == "student"
    user = db_session.query(User).filter_by(email="new.account@example.com").one()
    profile = db_session.query(StudentProfile).filter_by(user_id=user.id).one()
    roles = {
        assignment.role.name
        for assignment in db_session.query(UserRole).filter_by(user_id=user.id).all()
    }
    challenge = db_session.query(GniotEmailVerification).filter_by(id=challenge_id).one()
    assert profile.gniot_email == "firstname_123@gniot.net.in"
    assert profile.gniot_email_verified_at is not None
    assert roles == {"student"}
    assert challenge.consumed_at is not None
    assert challenge.code_hash != "123456"
    assert db_session.query(AuditLog).filter_by(
        action="user.gniot_email.verified",
        entity_id=user.id,
    ).count() == 1
    assert db_session.query(GniotEmailVerificationLock).filter_by(
        email="firstname_123@gniot.net.in"
    ).one()


def test_guest_can_add_gniot_email_later_and_become_student(
    client, db_session, auth_headers, monkeypatch
):
    import app.api.v1.auth as auth_routes

    sent_codes = []
    monkeypatch.setattr(auth_routes.secrets, "randbelow", lambda _: 234567)
    monkeypatch.setattr(
        auth_routes,
        "send_gniot_verification_code",
        lambda email, code: sent_codes.append((email, code)),
    )
    registered = client.post(
        "/api/v1/auth/register",
        json=registration_payload(),
    )
    assert registered.status_code == 201
    user = db_session.query(User).filter_by(email="new.account@example.com").one()

    challenge = client.post(
        "/api/v1/auth/gniot-email/verification",
        json={"email": "firstname_789@gniot.net.in"},
        headers=auth_headers(user),
    )
    assert challenge.status_code == 202
    assert sent_codes == [("firstname_789@gniot.net.in", "234567")]

    verified = client.post(
        "/api/v1/auth/gniot-email/verify",
        json={
            "challenge_id": challenge.json()["challenge_id"],
            "code": "234567",
        },
    )

    assert verified.status_code == 200
    assert verified.json()["role"] == "student"
    roles = {
        assignment.role.name
        for assignment in db_session.query(UserRole).filter_by(user_id=user.id).all()
    }
    assert roles == {"student"}


def test_gniot_verification_resend_is_throttled(
    client, db_session, actors, auth_headers, monkeypatch
):
    import app.api.v1.auth as auth_routes

    monkeypatch.setattr(auth_routes, "send_gniot_verification_code", lambda *_: None)
    email = "firstname_456@gniot.net.in"
    registered = client.post(
        "/api/v1/auth/register",
        json=registration_payload(
            has_gniot_email=True,
            gniot_email=email,
        ),
    )
    assert registered.status_code == 201
    user = db_session.query(User).filter_by(email="new.account@example.com").one()

    resend = client.post(
        "/api/v1/auth/gniot-email/verification",
        json={"email": email},
        headers=auth_headers(user),
    )

    assert resend.status_code == 429
    assert db_session.query(GniotEmailVerificationLock).filter_by(
        email=email
    ).count() == 1


def test_gniot_address_requires_exact_domain(client):
    response = client.post(
        "/api/v1/auth/register",
        json=registration_payload(
            has_gniot_email=True,
            gniot_email="student@notgniot.net.in",
        ),
    )

    assert response.status_code == 422


def test_admin_directory_is_role_filtered_and_sorted_by_user_id(
    client, db_session, actors, auth_headers
):
    first_guest = User(
        email="guest.one@example.test",
        password_hash="unused",
        account_status="active",
    )
    second_guest = User(
        email="guest.two@example.test",
        password_hash="unused",
        account_status="active",
    )
    db_session.add_all([first_guest, second_guest])
    db_session.flush()
    db_session.add_all(
        [
            UserRole(user_id=first_guest.id, role_id=actors["guest_role"].id),
            UserRole(user_id=second_guest.id, role_id=actors["guest_role"].id),
        ]
    )
    db_session.commit()

    response = client.get(
        "/api/v1/students",
        params={"role": "guest", "page_size": 100},
        headers=auth_headers(actors["admin"]),
    )

    assert response.status_code == 200
    users = response.json()["items"]
    assert [item["user_id"] for item in users] == sorted(
        [first_guest.id, second_guest.id]
    )
    assert all(item["roles"] == ["guest"] for item in users)


def test_admin_can_promote_guest_and_action_is_audited(
    client, db_session, actors, auth_headers
):
    guest = User(
        email="promote.me@example.test",
        password_hash="unused",
        account_status="active",
    )
    db_session.add(guest)
    db_session.flush()
    db_session.add(UserRole(user_id=guest.id, role_id=actors["guest_role"].id))
    db_session.commit()

    response = client.post(
        f"/api/v1/students/{guest.id}/promote",
        headers=auth_headers(actors["admin"]),
    )

    assert response.status_code == 200
    assert response.json()["roles"] == ["student"]
    assert db_session.query(AuditLog).filter_by(
        action="user.role.promote_guest_to_student",
        actor_user_id=actors["admin"].id,
        entity_id=guest.id,
    ).count() == 1


def test_event_manager_cannot_promote_guest(
    client, db_session, actors, auth_headers
):
    event_manager = User(
        email="event.manager@example.test",
        password_hash="unused",
        account_status="active",
    )
    guest = User(
        email="another.guest@example.test",
        password_hash="unused",
        account_status="active",
    )
    db_session.add_all([event_manager, guest])
    db_session.flush()
    db_session.add_all(
        [
            UserRole(user_id=event_manager.id, role_id=actors["event_manager_role"].id),
            UserRole(user_id=guest.id, role_id=actors["guest_role"].id),
        ]
    )
    db_session.commit()

    response = client.post(
        f"/api/v1/students/{guest.id}/promote",
        headers=auth_headers(event_manager),
    )

    assert response.status_code == 403


def test_guest_cannot_register_for_events_or_read_student_registrations(
    client, db_session, actors, auth_headers
):
    guest = User(
        email="event.guest@example.com",
        password_hash="unused",
        account_status="active",
    )
    db_session.add(guest)
    db_session.flush()
    db_session.add(UserRole(user_id=guest.id, role_id=actors["guest_role"].id))
    db_session.commit()
    headers = auth_headers(guest)

    register_response = client.post(
        f"/api/v1/events/{actors['event'].id}/register",
        headers=headers,
    )
    registrations_response = client.get(
        "/api/v1/registrations/my",
        headers=headers,
    )

    assert register_response.status_code == 403
    assert registrations_response.status_code == 403


def test_student_registration_summary_and_cancel_then_reregister(
    client, db_session, actors, auth_headers
):
    headers = auth_headers(actors["student_one"])
    event_id = actors["event"].id

    cancelled = client.delete(
        f"/api/v1/events/{event_id}/register",
        headers=headers,
    )
    restored = client.post(
        f"/api/v1/events/{event_id}/register",
        headers=headers,
    )
    summary = client.get("/api/v1/registrations/my", headers=headers)

    assert cancelled.status_code == 200
    assert cancelled.json()["registered"] is False
    assert restored.status_code == 200
    assert restored.json()["registered"] is True
    assert summary.status_code == 200
    assert summary.json()[0]["status"] == "registered"
    assert db_session.query(EventRegistration).filter_by(
        event_id=event_id,
        student_user_id=actors["student_one"].id,
    ).count() == 1


def test_media_admin_routes_require_database_roles(
    client, actors, auth_headers
):
    anonymous_response = client.get(
        "/api/v1/media/dashboard",
        headers={"X-Role": "super_admin", "X-User": "forged-admin"},
    )
    student_response = client.get(
        "/api/v1/media/dashboard",
        headers=auth_headers(actors["student_one"]),
    )
    admin_response = client.get(
        "/api/v1/media/dashboard",
        headers=auth_headers(actors["admin"]),
    )

    assert anonymous_response.status_code == 401
    assert student_response.status_code == 403
    assert admin_response.status_code == 200

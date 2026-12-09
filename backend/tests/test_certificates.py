from io import BytesIO

from PIL import Image

from app.certificates.mail import decrypt_password, encrypt_password
from app.certificates.service import pdf_file_path
from app.models.attendance import AttendanceSession
from app.models.certificate import Certificate
from app.models.certificate_mail_account import CertificateMailAccount
from app.models.event_registration import EventRegistration


def _registration_id(db_session, student_id):
    registration = (
        db_session.query(EventRegistration)
        .filter(EventRegistration.student_user_id == student_id)
        .first()
    )
    return registration.id


def test_certificate_issue_requires_present_attendance(client, actors, auth_headers, db_session):
    registration_id = _registration_id(db_session, actors["student_one"].id)

    response = client.post(
        "/api/v1/certificates",
        json={"registration_id": registration_id},
        headers=auth_headers(actors["admin"]),
    )

    assert response.status_code == 409
    assert "attendance" in response.json()["detail"].lower()


def test_attendance_issues_private_pdf_and_public_verification(
    client, actors, auth_headers, db_session, monkeypatch, tmp_path
):
    monkeypatch.setenv("CERTIFICATE_STORAGE_DIR", str(tmp_path))
    registration_id = _registration_id(db_session, actors["student_one"].id)
    session = AttendanceSession(
        event_id=actors["event"].id,
        session_name="Main session",
        starts_at=actors["event"].starts_at,
        ends_at=actors["event"].ends_at,
        is_active=True,
    )
    db_session.add(session)
    db_session.commit()

    response = client.post(
        "/api/v1/attendance/records",
        json={"session_id": session.id, "registration_id": registration_id, "status": "present"},
        headers=auth_headers(actors["admin"]),
    )

    assert response.status_code == 201
    certificate = db_session.query(Certificate).one()
    assert certificate.issue_state == "issued"
    assert pdf_file_path(certificate.private_pdf_object_key).read_bytes().startswith(b"%PDF-")

    owner_download = client.get(
        f"/api/v1/certificates/my/{certificate.id}/download",
        headers=auth_headers(actors["student_one"]),
    )
    other_download = client.get(
        f"/api/v1/certificates/my/{certificate.id}/download",
        headers=auth_headers(actors["student_two"]),
    )
    other_details = client.get(
        f"/api/v1/certificates/{certificate.id}",
        headers=auth_headers(actors["student_two"]),
    )
    public_verification = client.get(
        f"/api/v1/certificates/verify/{certificate.verification_code}"
    )

    assert owner_download.status_code == 200
    assert owner_download.headers["content-type"] == "application/pdf"
    assert other_download.status_code == 403
    assert other_details.status_code == 403
    assert public_verification.status_code == 200
    assert public_verification.json()["valid"] is True
    assert public_verification.json()["student_identifier"] is None


def test_template_submission_review_and_preview(
    client, actors, auth_headers, monkeypatch, tmp_path
):
    monkeypatch.setenv("TEMPLATE_UPLOADS_DIR", str(tmp_path))
    image = Image.new("RGB", (1600, 900), "white")
    output = BytesIO()
    image.save(output, format="PNG")

    submitted = client.post(
        "/api/v1/certificates/templates/submissions",
        data={
            "display_name": "Workshop design",
            "category": "workshop",
            "tags": "club, workshop",
            "description": "Test design",
        },
        files={"template": ("workshop.png", output.getvalue(), "image/png")},
        headers=auth_headers(actors["admin"]),
    )

    assert submitted.status_code == 201
    template = submitted.json()
    assert template["status"] == "pending"

    reviewed = client.post(
        f"/api/v1/certificates/templates/{template['id']}/review",
        json={"action": "approve"},
        headers=auth_headers(actors["admin"]),
    )
    preview = client.get(
        f"/api/v1/certificates/templates/{template['id']}/preview",
        headers=auth_headers(actors["admin"]),
    )

    assert reviewed.status_code == 200
    assert reviewed.json()["status"] == "approved"
    assert preview.status_code == 200
    assert preview.headers["content-type"] == "image/png"


def test_mail_account_route_does_not_match_certificate_id_route(client, actors, auth_headers):
    response = client.get(
        "/api/v1/certificates/mail-accounts",
        headers=auth_headers(actors["admin"]),
    )

    assert response.status_code == 200
    assert response.json() == []


def test_mail_account_password_is_encrypted_and_recoverable(monkeypatch):
    monkeypatch.setenv("CERTIFICATE_MAIL_ENCRYPTION_KEY", "a" * 48)
    encrypted_password, password_iv, password_auth_tag = encrypt_password("smtp-secret")
    account = CertificateMailAccount(
        name="Club sender",
        host="smtp.example.test",
        port=587,
        username="sender@example.test",
        encrypted_password=encrypted_password,
        password_iv=password_iv,
        password_auth_tag=password_auth_tag,
        from_email="sender@example.test",
    )

    assert encrypted_password != "smtp-secret"
    assert decrypt_password(account) == "smtp-secret"

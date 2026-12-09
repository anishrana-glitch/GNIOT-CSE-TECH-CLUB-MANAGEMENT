import os
import tempfile
import unittest
from datetime import date, datetime
from contextlib import contextmanager
from io import BytesIO
from unittest.mock import MagicMock, patch

from PIL import Image
from .app import app
from .security import COOKIE_NAME
from reportlab.pdfgen import canvas


class _InsertCursor:
    lastrowid = 41

    def __init__(self):
        self.query = None
        self.parameters = None

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False

    def execute(self, query, parameters=None):
        self.query = query
        self.parameters = parameters


class _InsertConnection:
    def __init__(self):
        self.insert_cursor = _InsertCursor()

    def cursor(self):
        return self.insert_cursor


class ApiContractTests(unittest.TestCase):
    def setUp(self):
        self.client = app.test_client()

    def test_health_endpoint_keeps_existing_response_shape(self):
        response = self.client.get("/api/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json(), {"status": "ok"})

    def test_login_and_session_keep_existing_cookie_contract(self):
        with patch.dict(
            os.environ,
            {"ADMIN_PASSWORD": "test-admin-password", "JWT_SECRET": "j" * 48},
        ):
            failed = self.client.post("/api/auth/login", json={"password": "wrong"})
            self.assertEqual(failed.status_code, 401)
            response = self.client.post("/api/auth/login", json={"password": "test-admin-password"})
            self.assertEqual(response.status_code, 200)
            self.assertIn(f"{COOKIE_NAME}=", response.headers.get("Set-Cookie", ""))
            self.assertEqual(response.get_json()["role"], "core_admin")
            session = self.client.get("/api/auth/session")
            self.assertEqual(session.get_json(), {"authenticated": True, "role": "core_admin"})

    def test_protected_routes_require_admin_session(self):
        response = self.client.get("/api/events")
        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.get_json(), {"error": "Sign in to manage this section."})

    def test_event_email_template_can_be_saved_and_validates_placeholders(self):
        with patch.dict(os.environ, {
            "ADMIN_PASSWORD": "test-admin-password",
            "JWT_SECRET": "j" * 48,
        }):
            login = self.client.post("/api/auth/login", json={"password": "test-admin-password"})
            self.assertEqual(login.status_code, 200)

            connection = MagicMock()
            cursor = MagicMock()
            cursor.__enter__.return_value = cursor
            cursor.rowcount = 1
            connection.cursor.return_value = cursor
            with patch("python_api.app.connect", return_value=connection):
                saved = self.client.patch("/api/events/7/email-template", json={
                    "subject": "You're invited to {event}",
                    "message": "Hello {name}, your certificate is attached.",
                })
            self.assertEqual(saved.status_code, 200)
            self.assertEqual(saved.get_json(), {
                "subject": "You're invited to {event}",
                "message": "Hello {name}, your certificate is attached.",
            })
            self.assertIn("UPDATE events SET email_subject", cursor.execute.call_args.args[0])

            invalid = self.client.patch("/api/events/7/email-template", json={
                "subject": "Certificate for {event}",
                "message": "Hello {student}",
            })
            self.assertEqual(invalid.status_code, 400)
            self.assertIn("Unknown email placeholder", invalid.get_json()["error"])

    def test_create_attendee_enforces_event_required_fields(self):
        with patch.dict(os.environ, {
            "ADMIN_PASSWORD": "test-admin-password",
            "JWT_SECRET": "j" * 48,
        }):
            login = self.client.post("/api/auth/login", json={"password": "test-admin-password"})
            self.assertEqual(login.status_code, 200)
            with patch(
                "python_api.app._event_participant_requirements",
                return_value={"rollNumber": False, "teamName": True},
            ):
                response = self.client.post("/api/events/7/attendees", json={
                    "fullName": "Student Example",
                    "email": "student@example.edu",
                })
            self.assertEqual(response.status_code, 400)
            self.assertEqual(
                response.get_json()["error"],
                "Team name must contain at least 1 character(s).",
            )

    def test_delete_attendee_refuses_pending_email_and_removes_finished_participant(self):
        with patch.dict(os.environ, {
            "ADMIN_PASSWORD": "test-admin-password",
            "JWT_SECRET": "j" * 48,
        }):
            login = self.client.post("/api/auth/login", json={"password": "test-admin-password"})
            self.assertEqual(login.status_code, 200)

            pending_connection = MagicMock()
            pending_cursor = MagicMock()
            pending_cursor.__enter__.return_value = pending_cursor
            pending_cursor.fetchone.return_value = {"id": 41, "email_status": "sending"}
            pending_connection.cursor.return_value = pending_cursor
            with patch("python_api.app.connect", return_value=pending_connection):
                pending = self.client.delete("/api/attendees/41")
            self.assertEqual(pending.status_code, 409)
            self.assertNotIn(
                "DELETE FROM attendees WHERE id = %s",
                [call.args[0] for call in pending_cursor.execute.call_args_list],
            )

            finished_connection = MagicMock()
            finished_cursor = MagicMock()
            finished_cursor.__enter__.return_value = finished_cursor
            finished_cursor.fetchone.return_value = {"id": 41, "email_status": "sent"}
            finished_connection.cursor.return_value = finished_cursor
            with patch("python_api.app.connect", return_value=finished_connection):
                removed = self.client.delete("/api/attendees/41")
            self.assertEqual(removed.status_code, 200)
            self.assertEqual(removed.get_json(), {"removed": True})
            self.assertIn(
                "DELETE FROM attendees WHERE id = %s",
                [call.args[0] for call in finished_cursor.execute.call_args_list],
            )

    def test_admin2_session_is_restricted_to_template_library(self):
        environment = {
            "ADMIN_PASSWORD": "core-admin-password",
            "ADMIN2_PASSWORD": "template-admin-password",
            "JWT_SECRET": "j" * 48,
        }
        with patch.dict(os.environ, environment, clear=True):
            core_with_admin2_password = self.client.post("/api/auth/login", json={
                "password": "template-admin-password",
                "role": "core_admin",
            })
            self.assertEqual(core_with_admin2_password.status_code, 401)
            login = self.client.post("/api/auth/login", json={
                "password": "template-admin-password",
                "role": "admin2",
            })
            self.assertEqual(login.status_code, 200)
            self.assertEqual(login.get_json()["role"], "admin2")
            self.assertEqual(self.client.get("/api/events").status_code, 403)
            self.assertEqual(self.client.get("/api/certificate-templates").status_code, 403)

            connection = MagicMock()
            cursor = MagicMock()
            cursor.__enter__.return_value = cursor
            cursor.fetchall.return_value = []
            connection.cursor.return_value = cursor
            with patch("python_api.app.connect", return_value=connection):
                approved = self.client.get("/api/certificate-templates/approved")
            self.assertEqual(approved.status_code, 200)
            self.assertEqual(approved.get_json(), {"templates": []})
            self.assertEqual(
                self.client.post("/api/certificate-templates/submissions").status_code,
                400,
            )

    def test_admin2_pdf_submission_stores_pending_template(self):
        pdf_buffer = BytesIO()
        document = canvas.Canvas(pdf_buffer, pagesize=(842, 595))
        document.drawString(40, 550, "Template")
        document.save()
        connection = _InsertConnection()

        @contextmanager
        def fake_transaction():
            yield connection

        with tempfile.TemporaryDirectory() as directory:
            with patch.dict(os.environ, {
                "TEMPLATE_UPLOADS_DIR": directory,
                "ADMIN2_PASSWORD": "template-admin-password",
                "JWT_SECRET": "j" * 48,
            }):
                self.client.post("/api/auth/login", json={
                    "password": "template-admin-password",
                    "role": "admin2",
                })
                with patch("python_api.app.transaction", fake_transaction):
                    response = self.client.post("/api/certificate-templates/submissions", data={
                        "displayName": "Annual Tech Event",
                        "category": "participation",
                        "tags": "annual, technology",
                        "description": "Use for the annual tech event",
                        "submittedBy": "Media team",
                        "template": (BytesIO(pdf_buffer.getvalue()), "annual-template.pdf"),
                    }, content_type="multipart/form-data")
            self.assertEqual(response.status_code, 201)
            self.assertEqual(response.get_json()["status"], "pending")
            self.assertEqual(response.get_json()["templateKey"], "annual_tech_event")
            self.assertEqual(connection.insert_cursor.parameters[1], "annual_tech_event")
            saved_path = os.path.join(
                directory,
                "pdf-submissions",
                connection.insert_cursor.parameters[7],
            )
            self.assertTrue(os.path.isfile(saved_path))

    def test_admin2_can_submit_an_image_design(self):
        image_buffer = BytesIO()
        Image.new("RGB", (1200, 600), "#e8d8ae").save(image_buffer, format="PNG")
        connection = _InsertConnection()

        @contextmanager
        def fake_transaction():
            yield connection

        with tempfile.TemporaryDirectory() as directory:
            with patch.dict(os.environ, {
                "TEMPLATE_UPLOADS_DIR": directory,
                "ADMIN2_PASSWORD": "template-admin-password",
                "JWT_SECRET": "j" * 48,
            }):
                self.client.post("/api/auth/login", json={
                    "password": "template-admin-password",
                    "role": "admin2",
                })
                with patch("python_api.app.transaction", fake_transaction):
                    response = self.client.post("/api/certificate-templates/submissions", data={
                        "displayName": "Image Design",
                        "category": "achievement",
                        "template": (BytesIO(image_buffer.getvalue()), "image-design.png"),
                    }, content_type="multipart/form-data")
            self.assertEqual(response.status_code, 201)
            self.assertEqual(connection.insert_cursor.parameters[7].split(".")[-1], "png")
            saved_path = os.path.join(
                directory,
                "pdf-submissions",
                connection.insert_cursor.parameters[7],
            )
            self.assertTrue(os.path.isfile(saved_path))

    def test_template_library_and_submission_require_sign_in(self):
        response = self.client.get("/api/certificate-templates")
        self.assertEqual(response.status_code, 401)
        public_response = self.client.post("/api/certificate-templates/submissions")
        self.assertEqual(public_response.status_code, 401)

    def test_date_json_remains_compatible_with_next_ui(self):
        value = app.json.dumps({"event_date": date(2026, 12, 6), "created_at": datetime(2026, 12, 6, 10, 30)})
        self.assertIn('"event_date": "2026-12-06"', value)
        self.assertIn('"created_at": "2026-12-06 10:30:00"', value)


if __name__ == "__main__":
    unittest.main()

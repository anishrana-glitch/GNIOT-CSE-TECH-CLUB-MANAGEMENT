import json
import hmac
import os
import re
import threading
import time
import unicodedata
from datetime import date, datetime
from functools import wraps
from io import BytesIO
from pathlib import Path
from uuid import uuid4

from flask import Flask, jsonify, make_response, request, send_file
from flask.json.provider import DefaultJSONProvider
from werkzeug.exceptions import BadRequest, HTTPException, RequestEntityTooLarge

from .certificates import (
    MAX_BACKGROUND_BYTES,
    MAX_PDF_TEMPLATE_BYTES,
    create_background_filename,
    create_pdf_template_filename,
    create_submitted_template_preview,
    create_certificate_pdf,
    get_certificate,
    inspect_certificate_background,
    inspect_certificate_pdf_template,
    inspect_submitted_certificate_template,
    resolve_background_path,
    resolve_pdf_template_path,
)
from .database import connect, initialize_database, transaction
from .mail import (
    DEFAULT_CERTIFICATE_EMAIL_BODY,
    DEFAULT_CERTIFICATE_EMAIL_SUBJECT,
    enqueue_certificate_email,
    format_mail_verification_error,
    queue_pending_certificate_emails,
    send_test_email,
    validate_event_email_template,
    verify_mail_account,
)
from .participants import analyze_attendee_file
from .security import (
    COOKIE_NAME,
    SESSION_DURATION_SECONDS,
    create_session,
    get_session_claims,
    get_session_role,
    hash_password,
    verify_password,
    verify_unknown_password,
)


class ISOJSONProvider(DefaultJSONProvider):
    @staticmethod
    def default(value):
        if isinstance(value, datetime):
            return value.strftime("%Y-%m-%d %H:%M:%S")
        if isinstance(value, date):
            return value.isoformat()
        return DefaultJSONProvider.default(value)


app = Flask(__name__)
app.json = ISOJSONProvider(app)
app.config["MAX_CONTENT_LENGTH"] = 12 * 1024 * 1024
LOGIN_ATTEMPTS = {}
LOGIN_ATTEMPTS_LOCK = threading.Lock()
EMAIL_PATTERN = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
DEFAULT_TEMPLATE_POSITIONS = {
    "name": {"x": 50, "y": 54},
    "event": {"x": 50, "y": 71},
    "date": {"x": 50, "y": 80},
    "qr": {"x": 89, "y": 84},
    "certificateId": {"x": 50, "y": 94},
    "team": {"x": 56, "y": 48},
}
DEFAULT_PARTICIPANT_REQUIREMENTS = {"rollNumber": False, "teamName": False}
DEFAULT_TEMPLATE_FIELD_SIZES = {"certificateId": 10}
ADMIN_MEMBER_ROLES = {
    "core_admin": {
        "lead_member": "Lead Member",
        "team_member": "Team Member",
    },
    "admin2": {
        "media_management_team": "Media Management Team",
        "lead_member": "Lead Member",
        "technical_member": "Technical Member",
    },
}


def _json_body():
    if not request.is_json:
        return {}
    try:
        body = request.get_json(silent=False)
    except BadRequest as error:
        raise ValueError("Request body must be valid JSON.") from error
    return body if isinstance(body, dict) else {}


def _role_required(allowed_roles, access_message):
    def decorate(handler):
        @wraps(handler)
        def wrapped(*args, **kwargs):
            token = request.cookies.get(COOKIE_NAME, "")
            if not token:
                return jsonify(error="Sign in to manage this section."), 401
            try:
                role = get_session_role(token)
            except ValueError:
                role = None
            if not role:
                response = make_response(jsonify(error="Your session has expired. Sign in again."), 401)
                response.delete_cookie(COOKIE_NAME, httponly=True, samesite="Lax", path="/")
                return response
            if role not in allowed_roles:
                return jsonify(error=access_message), 403
            return handler(*args, **kwargs)
        return wrapped
    return decorate


_admin_required = _role_required({"core_admin"}, "Core Admin access is required.")
_template_admin_required = _role_required(
    {"core_admin", "admin2"},
    "Sign in as Admin 2 or Core Admin to view approved templates.",
)
_admin2_required = _role_required({"admin2"}, "Admin 2 access is required.")


def _positive_id(value):
    try:
        parsed = int(value)
    except (TypeError, ValueError):
        return None
    return parsed if parsed > 0 else None


def _valid_email(value):
    return isinstance(value, str) and len(value) <= 254 and EMAIL_PATTERN.fullmatch(value) is not None


def _string(value, label, minimum, maximum, optional=False):
    if value is None and optional:
        value = ""
    if not isinstance(value, str):
        raise ValueError(f"{label} must be text.")
    value = value.strip()
    if not optional and len(value) < minimum:
        raise ValueError(f"{label} must contain at least {minimum} character(s).")
    if len(value) > maximum:
        raise ValueError(f"{label} must contain at most {maximum} character(s).")
    return value


def _validate_admin_account_input(body, account_type):
    if account_type not in ADMIN_MEMBER_ROLES:
        raise ValueError("Choose Core Admin or Admin 2.")
    full_name = _string(body.get("fullName"), "Full name", 2, 120)
    member_role = body.get("memberRole")
    if member_role not in ADMIN_MEMBER_ROLES[account_type]:
        raise ValueError("Choose a valid role for this administrator category.")
    password = body.get("password")
    if not isinstance(password, str) or len(password) < 12:
        raise ValueError("Password must contain at least 12 characters.")
    if len(password.encode("utf-8")) > 72:
        raise ValueError("Password must be no more than 72 UTF-8 bytes.")
    if body.get("confirmPassword") != password:
        raise ValueError("Passwords do not match.")
    return full_name, member_role, password


def _auth_rate_limited():
    now = time.time()
    address = request.remote_addr or "unknown"
    with LOGIN_ATTEMPTS_LOCK:
        recent = [stamp for stamp in LOGIN_ATTEMPTS.get(address, []) if now - stamp < 900]
        if len(recent) >= 10:
            LOGIN_ATTEMPTS[address] = recent
            return True
        recent.append(now)
        LOGIN_ATTEMPTS[address] = recent
        return False


def _public_admin_account(account):
    return {
        "id": account["id"],
        "accountType": account["account_type"],
        "fullName": account["full_name"],
        "memberRole": account["member_role"],
        "memberRoleLabel": ADMIN_MEMBER_ROLES[account["account_type"]][account["member_role"]],
        "createdAt": account.get("created_at"),
    }


def _existing_event(event_id):
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT id FROM events WHERE id = %s", (event_id,))
            return cursor.fetchone()
    finally:
        connection.close()


def _existing_emails(event_id):
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT email FROM attendees WHERE event_id = %s", (event_id,))
            return {row["email"].lower() for row in cursor.fetchall()}
    finally:
        connection.close()


def _participant_requirements_from_positions(positions):
    if isinstance(positions, str):
        try:
            positions = json.loads(positions)
        except (json.JSONDecodeError, TypeError):
            positions = None
    requirements = positions.get("participantRequirements", {}) if isinstance(positions, dict) else {}
    if not isinstance(requirements, dict):
        requirements = {}
    return {
        field: requirements.get(field, enabled)
        if isinstance(requirements.get(field, enabled), bool)
        else enabled
        for field, enabled in DEFAULT_PARTICIPANT_REQUIREMENTS.items()
    }


def _event_participant_requirements(event_id):
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT template_positions FROM events WHERE id = %s", (event_id,))
            event = cursor.fetchone()
            return None if not event else _participant_requirements_from_positions(event["template_positions"])
    finally:
        connection.close()


def _analyze_event_upload(event_id):
    file_bytes, filename = _read_participant_upload()
    requirements = _event_participant_requirements(event_id)
    if requirements is None:
        raise ValueError("Event not found.")
    return analyze_attendee_file(
        file_bytes,
        filename,
        _existing_emails(event_id),
        required_fields=requirements,
    )


def _ensure_active_certificate(cursor, attendee_id):
    cursor.execute(
        "SELECT public_id, status, email_status FROM certificates WHERE attendee_id = %s FOR UPDATE",
        (attendee_id,),
    )
    certificates = cursor.fetchall()
    if not certificates:
        public_id = str(uuid4())
        cursor.execute(
            "INSERT INTO certificates (attendee_id, public_id, status, email_status) "
            "VALUES (%s, %s, 'active', 'pending')",
            (attendee_id, public_id),
        )
        return {"public_id": public_id, "newly_issued": True}
    certificate = certificates[0]
    if certificate["status"] == "revoked":
        cursor.execute("""
            UPDATE certificates
               SET status = 'active',
                   email_status = CASE WHEN email_status = 'not_sent' THEN 'pending' ELSE email_status END,
                   email_error = CASE WHEN email_status IN ('not_sent', 'pending') THEN NULL ELSE email_error END
             WHERE attendee_id = %s
        """, (attendee_id,))
        return {
            "public_id": certificate["public_id"],
            "newly_issued": certificate["email_status"] == "not_sent",
        }
    return {"public_id": certificate["public_id"], "newly_issued": False}


def _read_participant_upload():
    uploaded = request.files.get("participants")
    if uploaded is not None:
        data = uploaded.stream.read(2 * 1024 * 1024 + 1)
        filename = re.split(r"[\\/]", uploaded.filename or "")[-1]
    else:
        data = request.get_data(cache=False)
        filename = request.headers.get("X-Filename", "participants.csv")
    if not data:
        raise ValueError("Choose a non-empty participant file.")
    if len(data) > 2 * 1024 * 1024:
        raise RequestEntityTooLarge()
    return data, filename


def _validate_event_input(body):
    title = _string(body.get("title"), "Event name", 2, 120)
    description = _string(body.get("description", ""), "Description", 0, 2000, optional=True)
    event_date = body.get("eventDate")
    if not isinstance(event_date, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", event_date):
        raise ValueError("Enter a valid event date.")
    try:
        parsed_date = date.fromisoformat(event_date)
    except ValueError as error:
        raise ValueError("Enter a valid event date.") from error
    if parsed_date.year < 1000:
        raise ValueError("Enter a valid event date.")
    return title, description, event_date


def _template_key(display_name):
    normalized = unicodedata.normalize("NFKD", display_name)
    ascii_name = normalized.encode("ascii", "ignore").decode("ascii").lower()
    key = re.sub(r"[^a-z0-9]+", "_", ascii_name).strip("_")
    if not key:
        raise ValueError("Certificate name must contain letters or numbers.")
    return key[:120].rstrip("_")


def _validate_template_submission(form, uploaded):
    if uploaded is None or not uploaded.filename:
        raise ValueError("Choose a PDF certificate template.")
    filename = re.split(r"[\\/]", uploaded.filename.strip())[-1]
    if not filename or len(filename) > 255:
        raise ValueError("Choose a PDF, PNG, or JPEG certificate template.")
    display_name = _string(form.get("displayName"), "Certificate name", 3, 120)
    category = _string(form.get("category"), "Category", 1, 60)
    if category not in {"participation", "workshop", "volunteer", "achievement", "other"}:
        raise ValueError("Choose a valid certificate category.")
    tags = _string(form.get("tags", ""), "Tags", 0, 500, optional=True)
    if any(len(tag.strip()) > 40 for tag in tags.split(",")):
        raise ValueError("Each tag must contain at most 40 characters.")
    description = _string(form.get("description", ""), "Description", 0, 2000, optional=True)
    submitted_by = _string(form.get("submittedBy", ""), "Submitter name", 0, 120, optional=True)
    return {
        "display_name": display_name,
        "template_key": _template_key(display_name),
        "category": category,
        "tags": ", ".join(tag.strip() for tag in tags.split(",") if tag.strip()),
        "description": description,
        "submitted_by": submitted_by,
        "original_filename": filename,
    }


def _validate_attendee_input(body, required_fields=None):
    required_fields = {
        **DEFAULT_PARTICIPANT_REQUIREMENTS,
        **(required_fields or {}),
    }
    name = _string(body.get("fullName"), "Full name", 2, 160)
    email = body.get("email")
    if not isinstance(email, str):
        raise ValueError("Enter a valid email address.")
    email = email.strip()
    if not _valid_email(email):
        raise ValueError("Enter a valid email address.")
    roll_number = _string(
        body.get("rollNumber", ""),
        "Roll number",
        1 if required_fields["rollNumber"] else 0,
        80,
        optional=not required_fields["rollNumber"],
    )
    team_name = _string(
        body.get("teamName", ""),
        "Team name",
        1 if required_fields["teamName"] else 0,
        120,
        optional=not required_fields["teamName"],
    )
    return name, email.lower(), roll_number, team_name


def _validate_template(body):
    heading = _string(body.get("certificateHeading"), "Certificate heading", 3, 120)
    organization = _string(body.get("certificateOrganization", ""), "Organization name", 0, 160, optional=True)
    style = body.get("certificateStyle")
    if style not in {"classic", "modern", "minimal"}:
        raise ValueError("Choose a valid certificate style.")
    accent = body.get("accentColor")
    if not isinstance(accent, str) or not re.fullmatch(r"#[0-9a-fA-F]{6}", accent):
        raise ValueError("Choose a valid six-digit color.")
    signatory_name = _string(body.get("signatoryName", ""), "Signatory name", 0, 120, optional=True)
    signatory_title = _string(body.get("signatoryTitle", ""), "Signatory title", 0, 120, optional=True)
    account_id = body.get("smtpAccountId")
    if account_id is not None:
        if isinstance(account_id, bool):
            raise ValueError("Choose a valid sender account.")
        account_id = _positive_id(account_id)
        if not account_id:
            raise ValueError("Choose a valid sender account.")
    certificate_template_id = body.get("certificateTemplateId")
    if certificate_template_id is not None:
        if isinstance(certificate_template_id, bool):
            raise ValueError("Choose a valid approved PDF template.")
        certificate_template_id = _positive_id(certificate_template_id)
        if not certificate_template_id:
            raise ValueError("Choose a valid approved PDF template.")
    positions = body.get("templatePositions")
    if positions is not None:
        if not isinstance(positions, dict):
            raise ValueError("Choose valid positions for the certificate fields.")
        for field in ("name", "event", "date", "qr", "certificateId", "team"):
            point = positions.get(field)
            if field == "team" and point is None:
                point = DEFAULT_TEMPLATE_POSITIONS[field]
            if not isinstance(point, dict):
                raise ValueError("Choose valid positions for the certificate fields.")
            for axis in ("x", "y"):
                value = point.get(axis)
                if isinstance(value, bool) or not isinstance(value, (int, float)) or not 0 <= value <= 100:
                    raise ValueError("Choose valid positions for the certificate fields.")
        visibility = positions.get("visibility", {})
        if not isinstance(visibility, dict) or any(
            field in visibility and not isinstance(visibility[field], bool)
            for field in ("name", "team", "event", "date", "qr", "certificateId")
        ):
            raise ValueError("Choose valid visibility settings for the certificate fields.")
        participant_requirements = positions.get("participantRequirements", {})
        if not isinstance(participant_requirements, dict) or any(
            field in participant_requirements and not isinstance(participant_requirements[field], bool)
            for field in DEFAULT_PARTICIPANT_REQUIREMENTS
        ):
            raise ValueError("Choose valid participant detail requirements.")
        field_sizes = positions.get("fieldSizes", {})
        if not isinstance(field_sizes, dict) or any(
            field in field_sizes
            and (
                isinstance(field_sizes[field], bool)
                or not isinstance(field_sizes[field], (int, float))
                or not 6 <= field_sizes[field] <= 16
            )
            for field in DEFAULT_TEMPLATE_FIELD_SIZES
        ):
            raise ValueError("Certificate ID size must be between 6 and 16 points.")
        positions = {
            field: positions.get(field, DEFAULT_TEMPLATE_POSITIONS[field])
            for field in DEFAULT_TEMPLATE_POSITIONS
        }
        positions["visibility"] = {
            field: visibility.get(field, True)
            for field in ("name", "team", "event", "date", "qr", "certificateId")
        }
        positions["participantRequirements"] = {
            field: participant_requirements.get(field, enabled)
            for field, enabled in DEFAULT_PARTICIPANT_REQUIREMENTS.items()
        }
        positions["fieldSizes"] = {
            field: field_sizes.get(field, size)
            for field, size in DEFAULT_TEMPLATE_FIELD_SIZES.items()
        }
    return {
        "certificateHeading": heading,
        "certificateOrganization": organization,
        "certificateStyle": style,
        "accentColor": accent,
        "signatoryName": signatory_name,
        "signatoryTitle": signatory_title,
        "smtpAccountId": account_id,
        "certificateTemplateId": certificate_template_id,
        "templatePositions": positions,
    }


def _verified_account(account_id):
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT id, verified_at FROM mail_accounts WHERE id = %s", (account_id,))
            account = cursor.fetchone()
    finally:
        connection.close()
    if not account:
        return None, "The selected sender account does not exist."
    if not account["verified_at"]:
        return None, "Verify the selected sender's SMTP connection before assigning it to this event."
    return account, None


def _account_rows():
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT id, name, from_email, from_name, host, port, secure, verified_at
                  FROM mail_accounts ORDER BY name
            """)
            accounts = cursor.fetchall()
    finally:
        connection.close()
    for account in accounts:
        account["verified"] = bool(account["verified_at"])
    return accounts


def _environment_smtp_configured():
    return all(os.getenv(name) for name in ("SMTP_HOST", "SMTP_USER", "SMTP_PASSWORD", "SMTP_FROM"))


@app.get("/api/health")
def health():
    return jsonify(status="ok")


@app.get("/api/auth/session")
def auth_session():
    token = request.cookies.get(COOKIE_NAME, "")
    claims = get_session_claims(token) if token else None
    if not claims:
        return jsonify(authenticated=False, role=None, account=None)
    return jsonify(
        authenticated=True,
        role=claims["role"],
        account={
            "id": claims["account_id"],
            "fullName": claims["full_name"],
            "memberRole": claims["member_role"],
        },
    )


@app.get("/api/auth/setup")
def auth_setup_status():
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT setup_complete
                FROM admin_setup_state
                WHERE id = 1
            """)
            state = cursor.fetchone()
            cursor.execute("""
                SELECT id
                FROM admin_accounts
                WHERE account_type = 'core_admin'
                LIMIT 1
            """)
            has_core_admin = cursor.fetchone() is not None
            return jsonify(
                initialSetupAvailable=bool(state and not state["setup_complete"] and not has_core_admin)
            )
    finally:
        connection.close()


@app.post("/api/auth/setup")
def auth_initial_setup():
    if _auth_rate_limited():
        return jsonify(error="Too many setup or sign-in attempts. Please try again later."), 429
    body = _json_body()
    try:
        full_name, member_role, password = _validate_admin_account_input(body, "core_admin")
    except (TypeError, ValueError) as error:
        return jsonify(error=str(error)), 400
    setup_password = body.get("setupPassword")
    configured_password = os.getenv("ADMIN_PASSWORD", "")
    if not configured_password:
        return jsonify(error="Initial setup is not configured on this server."), 503
    if not isinstance(setup_password, str) or not hmac.compare_digest(setup_password, configured_password):
        return jsonify(error="The initial setup password is incorrect."), 401

    password_hash = hash_password(password)
    connection = connect()
    try:
        connection.begin()
        with connection.cursor() as cursor:
            cursor.execute("SELECT setup_complete FROM admin_setup_state WHERE id = 1 FOR UPDATE")
            state = cursor.fetchone()
            cursor.execute("""
                SELECT id
                FROM admin_accounts
                WHERE account_type = 'core_admin'
                LIMIT 1
            """)
            has_core_admin = cursor.fetchone() is not None
            if not state or state["setup_complete"] or has_core_admin:
                connection.rollback()
                return jsonify(error="Initial setup has already been completed. Sign in instead."), 409
            cursor.execute("""
                INSERT INTO admin_accounts (account_type, full_name, member_role, password_hash)
                VALUES ('core_admin', %s, %s, %s)
            """, (full_name, member_role, password_hash))
            cursor.execute("UPDATE admin_setup_state SET setup_complete = TRUE WHERE id = 1")
        connection.commit()
        return jsonify(created=True, message="Core Admin account created. Sign in to continue."), 201
    except Exception as error:
        connection.rollback()
        if getattr(error, "args", [None])[0] == 1062:
            return jsonify(error="An account with this name already exists in this category."), 409
        raise
    finally:
        connection.close()


@app.post("/api/auth/login")
def auth_login():
    if _auth_rate_limited():
        return jsonify(error="Too many sign-in attempts. Please try again later."), 429
    body = _json_body()
    account_type = body.get("role")
    if account_type not in ADMIN_MEMBER_ROLES:
        return jsonify(error="Choose Core Admin or Admin 2."), 400
    try:
        full_name = _string(body.get("fullName"), "Full name", 2, 120)
    except (TypeError, ValueError) as error:
        return jsonify(error=str(error)), 400
    password = body.get("password")
    if not isinstance(password, str) or not password or len(password.encode("utf-8")) > 72:
        return jsonify(error="Enter a valid password."), 400
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT id, account_type, full_name, member_role, password_hash
                FROM admin_accounts
                WHERE account_type = %s AND full_name = %s
                LIMIT 1
            """, (account_type, full_name))
            account = cursor.fetchone()
    finally:
        connection.close()
    if account is None:
        verify_unknown_password(password)
        return jsonify(error="Incorrect name or password."), 401
    if not verify_password(password, account["password_hash"]):
        return jsonify(error="Incorrect name or password."), 401
    token = create_session(
        int(account["id"]),
        account["account_type"],
        account["full_name"],
        account["member_role"],
    )
    if not token:
        return jsonify(error="Could not create an administrator session."), 500
    response = make_response(jsonify(
        authenticated=True,
        role=account["account_type"],
        account={
            "id": account["id"],
            "fullName": account["full_name"],
            "memberRole": account["member_role"],
        },
    ))
    response.set_cookie(
        COOKIE_NAME,
        token,
        max_age=SESSION_DURATION_SECONDS,
        httponly=True,
        secure=os.getenv("NODE_ENV") == "production",
        samesite="Lax",
        path="/",
    )
    return response


@app.get("/api/admin-accounts")
@_admin_required
def list_admin_accounts():
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT id, account_type, full_name, member_role, created_at
                FROM admin_accounts
                ORDER BY account_type, full_name
            """)
            accounts = cursor.fetchall()
            return jsonify(accounts=[_public_admin_account(account) for account in accounts])
    finally:
        connection.close()


@app.post("/api/admin-accounts")
@_admin_required
def create_admin_account():
    body = _json_body()
    account_type = body.get("accountType")
    try:
        full_name, member_role, password = _validate_admin_account_input(body, account_type)
    except (TypeError, ValueError) as error:
        return jsonify(error=str(error)), 400
    password_hash = hash_password(password)
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                INSERT INTO admin_accounts (account_type, full_name, member_role, password_hash)
                VALUES (%s, %s, %s, %s)
            """, (account_type, full_name, member_role, password_hash))
            account_id = cursor.lastrowid
            cursor.execute("""
                SELECT id, account_type, full_name, member_role, created_at
                FROM admin_accounts
                WHERE id = %s
            """, (account_id,))
            account = cursor.fetchone()
        connection.commit()
        return jsonify(account=_public_admin_account(account)), 201
    except Exception as error:
        connection.rollback()
        if getattr(error, "args", [None])[0] == 1062:
            return jsonify(error="An account with this name already exists in this category."), 409
        raise
    finally:
        connection.close()


@app.post("/api/auth/logout")
def auth_logout():
    response = make_response(jsonify(authenticated=False))
    response.delete_cookie(COOKIE_NAME, httponly=True, samesite="Lax", path="/")
    return response


@app.get("/api/mail-accounts")
@_admin_required
def list_mail_accounts():
    return jsonify(accounts=_account_rows(), environmentConfigured=_environment_smtp_configured())


@app.post("/api/mail-accounts")
@_admin_required
def create_mail_account():
    body = _json_body()
    try:
        name = _string(body.get("name"), "Sender name", 2, 80)
        host = _string(body.get("host"), "SMTP host", 3, 255)
        try:
            port = int(body.get("port"))
        except (TypeError, ValueError) as error:
            raise ValueError("Enter a valid SMTP port.") from error
        if not 1 <= port <= 65535:
            raise ValueError("Enter a valid SMTP port.")
        secure = body.get("secure")
        if not isinstance(secure, bool):
            raise ValueError("Choose a valid SMTP security mode.")
        username = _string(body.get("username"), "SMTP username", 1, 254)
        password = body.get("password")
        if not isinstance(password, str) or not password or len(password) > 512:
            raise ValueError("Enter the SMTP password or app password.")
        from_email = body.get("fromEmail")
        if not _valid_email(from_email):
            raise ValueError("Enter a valid sender email address.")
        from_email = from_email.strip()
        from_name = _string(body.get("fromName", ""), "Sender display name", 0, 120, optional=True)
    except (TypeError, ValueError) as error:
        return jsonify(error=str(error)), 400

    account = {
        "name": name, "host": host, "port": port, "secure": secure,
        "username": username, "password": password, "fromEmail": from_email, "fromName": from_name,
    }
    try:
        verify_mail_account(account)
    except Exception as error:
        message = format_mail_verification_error(error, host)
        return jsonify(error=f"Could not verify this SMTP account: {message}"), 400

    from .security import encrypt_secret

    encrypted = encrypt_secret(password)
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                INSERT INTO mail_accounts
                  (name, host, port, secure, username, encrypted_password, password_iv,
                   password_auth_tag, from_email, from_name, verified_at)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, CURRENT_TIMESTAMP)
            """, (
                name, host, port, secure, username, encrypted["ciphertext"], encrypted["iv"],
                encrypted["authTag"], from_email, from_name,
            ))
            account_id = cursor.lastrowid
        connection.commit()
    finally:
        connection.close()
    return jsonify(account={
        "id": account_id, "name": name, "from_email": from_email, "from_name": from_name,
        "host": host, "port": port, "secure": secure, "verified": True,
    }, verified=True), 201


@app.post("/api/mail-accounts/<account_id>/verify")
@_admin_required
def verify_mail_account_route(account_id):
    account_id = _positive_id(account_id)
    if not account_id:
        return jsonify(error="Mail account not found."), 404
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT host FROM mail_accounts WHERE id = %s", (account_id,))
            account = cursor.fetchone()
    finally:
        connection.close()
    if not account:
        return jsonify(error="Could not verify this SMTP account: Mail account not found."), 404
    try:
        from .mail import verify_stored_mail_account
        result = verify_stored_mail_account(account_id)
        return jsonify(verified=True, sender=result["sender"])
    except Exception as error:
        connection = connect()
        try:
            with connection.cursor() as cursor:
                cursor.execute("UPDATE mail_accounts SET verified_at = NULL WHERE id = %s", (account_id,))
            connection.commit()
        finally:
            connection.close()
        message = format_mail_verification_error(error, account["host"])
        return jsonify(error=f"Could not verify this SMTP account: {message}"), 400


@app.post("/api/mail-accounts/<account_id>/test")
@_admin_required
def test_mail_account(account_id):
    account_id = _positive_id(account_id)
    if not account_id:
        return jsonify(error="Test email failed: Mail account not found."), 404
    body = _json_body()
    recipient = body.get("recipient")
    if not _valid_email(recipient):
        return jsonify(error="Enter a valid recipient email address for the test message."), 400
    try:
        send_test_email(account_id, recipient.strip())
        return jsonify(sent=True)
    except LookupError as error:
        return jsonify(error=f"Test email failed: {error}"), 404
    except Exception as error:
        connection = connect()
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT host FROM mail_accounts WHERE id = %s", (account_id,))
                account = cursor.fetchone()
        finally:
            connection.close()
        message = format_mail_verification_error(error, account["host"]) if account else str(error)
        return jsonify(error=f"Test email failed: {message}"), 400 if account else 404


@app.delete("/api/mail-accounts/<account_id>")
@_admin_required
def delete_mail_account(account_id):
    account_id = _positive_id(account_id)
    if not account_id:
        return jsonify(error="Mail account not found."), 404
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT COUNT(*) AS event_count FROM events WHERE smtp_account_id = %s", (account_id,))
            linked = cursor.fetchone()["event_count"]
            if linked:
                return jsonify(error="Select a different sender account for each linked event before deleting this account."), 409
            cursor.execute("DELETE FROM mail_accounts WHERE id = %s", (account_id,))
            deleted = cursor.rowcount
        connection.commit()
    finally:
        connection.close()
    if not deleted:
        return jsonify(error="Mail account not found."), 404
    return jsonify(deleted=True)


@app.get("/api/events")
@_admin_required
def list_events():
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT e.id, e.title, e.description, e.event_date, e.created_at,
                       COUNT(DISTINCT a.id) AS attendee_count,
                       COUNT(DISTINCT CASE WHEN a.attended_at IS NOT NULL THEN a.id END) AS attended_count,
                       COUNT(DISTINCT CASE WHEN c.status = 'active' THEN c.id END) AS certificate_count
                  FROM events e
                  LEFT JOIN attendees a ON a.event_id = e.id
                  LEFT JOIN certificates c ON c.attendee_id = a.id
                 GROUP BY e.id
                 ORDER BY e.event_date DESC, e.id DESC
            """)
            events = cursor.fetchall()
    finally:
        connection.close()
    return jsonify(events=events)


@app.post("/api/events")
@_admin_required
def create_event():
    try:
        title, description, event_date = _validate_event_input(_json_body())
    except (TypeError, ValueError) as error:
        return jsonify(error=str(error)), 400
    default_sender_email = os.getenv("DEFAULT_SENDER_EMAIL", "manifest2611@gmail.com").strip()
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT id FROM mail_accounts
                 WHERE LOWER(from_email) = LOWER(%s) AND verified_at IS NOT NULL
                 ORDER BY id LIMIT 1
            """, (default_sender_email,))
            sender = cursor.fetchone()
            cursor.execute(
                "INSERT INTO events (title, description, event_date, smtp_account_id) VALUES (%s, %s, %s, %s)",
                (title, description or None, event_date, sender["id"] if sender else None),
            )
            event_id = cursor.lastrowid
        connection.commit()
    finally:
        connection.close()
    return jsonify(id=event_id), 201


@app.patch("/api/events/<event_id>/template")
@_admin_required
def update_event_template(event_id):
    event_id = _positive_id(event_id)
    if not event_id:
        return jsonify(error="Event not found."), 404
    try:
        template = _validate_template(_json_body())
    except (TypeError, ValueError) as error:
        return jsonify(error=str(error)), 400
    account_id = template["smtpAccountId"]
    if account_id:
        _, error = _verified_account(account_id)
        if error:
            return jsonify(error=error), 400
    connection = connect()
    try:
        with connection.cursor() as cursor:
            if template["certificateTemplateId"]:
                cursor.execute(
                    "SELECT id FROM certificate_templates WHERE id = %s AND status = 'approved'",
                    (template["certificateTemplateId"],),
                )
                if not cursor.fetchone():
                    return jsonify(error="The selected PDF template is no longer approved."), 409
            cursor.execute("""
                UPDATE events
                   SET certificate_heading = %s, certificate_organization = %s,
                       certificate_style = %s, accent_color = %s,
                       signatory_name = %s, signatory_title = %s,
                       smtp_account_id = %s, template_positions = %s,
                       certificate_template_id = %s
                 WHERE id = %s
            """, (
                template["certificateHeading"], template["certificateOrganization"],
                template["certificateStyle"], template["accentColor"], template["signatoryName"],
                template["signatoryTitle"], account_id,
                json.dumps(template["templatePositions"] or DEFAULT_TEMPLATE_POSITIONS),
                template["certificateTemplateId"], event_id,
            ))
            cursor.execute("SELECT id FROM events WHERE id = %s", (event_id,))
            exists = cursor.fetchone()
        connection.commit()
    finally:
        connection.close()
    if not exists:
        return jsonify(error="Event not found."), 404
    return jsonify(template=template)


@app.patch("/api/events/<event_id>/sender")
@_admin_required
def update_event_sender(event_id):
    event_id = _positive_id(event_id)
    if not event_id:
        return jsonify(error="Event not found."), 404
    body = _json_body()
    account_id = body.get("smtpAccountId")
    if account_id is not None:
        if isinstance(account_id, bool):
            return jsonify(error="Choose a valid verified sender account."), 400
        account_id = _positive_id(account_id)
        if not account_id:
            return jsonify(error="Choose a valid verified sender account."), 400
        _, error = _verified_account(account_id)
        if error:
            return jsonify(error=error), 400
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute("UPDATE events SET smtp_account_id = %s WHERE id = %s", (account_id, event_id))
            if cursor.rowcount == 0:
                cursor.execute("SELECT id FROM events WHERE id = %s", (event_id,))
                if not cursor.fetchone():
                    connection.rollback()
                    return jsonify(error="Event not found."), 404
            if account_id:
                cursor.execute("""
                    UPDATE certificates c
                    JOIN attendees a ON a.id = c.attendee_id
                       SET c.email_error = NULL
                     WHERE a.event_id = %s AND c.email_status = 'failed'
                       AND c.email_error LIKE 'No sender email is selected.%%'
                """, (event_id,))
        connection.commit()
    finally:
        connection.close()
    return jsonify(smtpAccountId=account_id)


@app.patch("/api/events/<event_id>/email-template")
@_admin_required
def update_event_email_template(event_id):
    event_id = _positive_id(event_id)
    if not event_id:
        return jsonify(error="Event not found."), 404
    body = _json_body()
    try:
        subject, message = validate_event_email_template(
            body.get("subject"),
            body.get("message"),
        )
    except (TypeError, ValueError) as error:
        return jsonify(error=str(error)), 400
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute(
                "UPDATE events SET email_subject = %s, email_body = %s WHERE id = %s",
                (subject, message, event_id),
            )
            if cursor.rowcount == 0:
                cursor.execute("SELECT id FROM events WHERE id = %s", (event_id,))
                if not cursor.fetchone():
                    connection.rollback()
                    return jsonify(error="Event not found."), 404
        connection.commit()
    finally:
        connection.close()
    return jsonify(subject=subject, message=message)


@app.put("/api/events/<event_id>/template/background")
@_admin_required
def upload_event_background(event_id):
    event_id = _positive_id(event_id)
    if not event_id:
        return jsonify(error="Event not found."), 404
    uploaded = request.files.get("background")
    if not uploaded:
        return jsonify(error="Choose a PNG or JPEG certificate template to upload."), 400
    file_bytes = uploaded.read(MAX_BACKGROUND_BYTES + 1)
    if len(file_bytes) > MAX_BACKGROUND_BYTES:
        return jsonify(error="Certificate template images must be 8 MB or smaller."), 413
    try:
        background = inspect_certificate_background(file_bytes)
    except ValueError as error:
        return jsonify(error=str(error)), 400
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT id, template_background FROM events WHERE id = %s", (event_id,))
            event = cursor.fetchone()
        if not event:
            return jsonify(error="Event not found."), 404
        filename = create_background_filename(event_id, background["extension"])
        directory = Path(os.getenv("TEMPLATE_UPLOADS_DIR", Path.cwd() / "storage" / "templates"))
        directory.mkdir(parents=True, exist_ok=True)
        file_path = resolve_background_path(directory, str(event_id), filename)
        with file_path.open("xb") as file:
            file.write(file_bytes)
        try:
            with connection.cursor() as cursor:
                cursor.execute(
                    "UPDATE events SET template_background = %s WHERE id = %s",
                    (filename, event_id),
                )
            connection.commit()
        except Exception:
            connection.rollback()
            file_path.unlink(missing_ok=True)
            raise
    finally:
        connection.close()
    if event["template_background"]:
        old_path = resolve_background_path(directory, str(event_id), event["template_background"])
        try:
            old_path.unlink(missing_ok=True)
        except OSError as error:
            print(f"Could not remove the replaced certificate template: {error}")
    return jsonify(
        background=f"/api/events/{event_id}/template/background",
        width=background["width"],
        height=background["height"],
    ), 201


@app.get("/api/events/<event_id>/template/background")
@_admin_required
def get_event_background(event_id):
    event_id = _positive_id(event_id)
    if not event_id:
        return jsonify(error="Event not found."), 404
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT template_background FROM events WHERE id = %s", (event_id,))
            event = cursor.fetchone()
    finally:
        connection.close()
    if not event:
        return jsonify(error="Event not found."), 404
    if not event["template_background"]:
        return jsonify(error="This event does not have an uploaded certificate template."), 404
    directory = Path(os.getenv("TEMPLATE_UPLOADS_DIR", Path.cwd() / "storage" / "templates"))
    try:
        file_path = resolve_background_path(directory, str(event_id), event["template_background"])
    except ValueError as error:
        return jsonify(error=str(error)), 500
    if not file_path.is_file():
        return jsonify(error="This event does not have an uploaded certificate template."), 404
    response = send_file(file_path, mimetype="image/png" if file_path.suffix == ".png" else "image/jpeg")
    response.headers["Cache-Control"] = "private, no-store"
    return response


@app.delete("/api/events/<event_id>/template/background")
@_admin_required
def delete_event_background(event_id):
    event_id = _positive_id(event_id)
    if not event_id:
        return jsonify(error="Event not found."), 404
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT template_background FROM events WHERE id = %s", (event_id,))
            event = cursor.fetchone()
        if not event:
            return jsonify(error="Event not found."), 404
        if not event["template_background"]:
            return jsonify(error="This event does not have an uploaded certificate template."), 404
        directory = Path(os.getenv("TEMPLATE_UPLOADS_DIR", Path.cwd() / "storage" / "templates"))
        file_path = resolve_background_path(directory, str(event_id), event["template_background"])
        with connection.cursor() as cursor:
            cursor.execute("UPDATE events SET template_background = NULL WHERE id = %s", (event_id,))
        connection.commit()
    finally:
        connection.close()
    try:
        file_path.unlink(missing_ok=True)
    except OSError as error:
        print(f"Could not remove the certificate template: {error}")
    return jsonify(deleted=True)


@app.post("/api/certificate-templates/submissions")
@_admin2_required
def submit_certificate_template():
    uploaded = request.files.get("template")
    try:
        details = _validate_template_submission(request.form, uploaded)
        file_bytes = uploaded.read(MAX_PDF_TEMPLATE_BYTES + 1)
        if len(file_bytes) > MAX_PDF_TEMPLATE_BYTES:
            return jsonify(error="Certificate templates must be 8 MB or smaller."), 413
        file_type = inspect_submitted_certificate_template(file_bytes, details["original_filename"])
    except ValueError as error:
        return jsonify(error=str(error)), 400

    storage_filename = create_pdf_template_filename(file_type["extension"])
    directory = Path(os.getenv("TEMPLATE_UPLOADS_DIR", Path.cwd() / "storage" / "templates")) / "pdf-submissions"
    directory.mkdir(parents=True, exist_ok=True)
    file_path = resolve_pdf_template_path(directory, storage_filename)
    with file_path.open("xb") as file:
        file.write(file_bytes)
    try:
        with transaction() as connection:
            with connection.cursor() as cursor:
                cursor.execute("""
                    INSERT INTO certificate_templates
                        (display_name, template_key, category, tags, description, submitted_by,
                         original_filename, storage_filename, status)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, 'pending')
                """, (
                    details["display_name"], details["template_key"], details["category"],
                    details["tags"], details["description"] or None, details["submitted_by"],
                    details["original_filename"], storage_filename,
                ))
                template_id = cursor.lastrowid
    except Exception:
        file_path.unlink(missing_ok=True)
        raise
    return jsonify(
        id=template_id,
        name=details["display_name"],
        templateKey=details["template_key"],
        status="pending",
        message="Template submitted for Core Admin review.",
    ), 201


@app.get("/api/certificate-templates/approved")
@_template_admin_required
def list_approved_certificate_templates():
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT id, display_name, template_key, category, tags, description,
                       UPPER(SUBSTRING_INDEX(storage_filename, '.', -1)) AS file_type
                  FROM certificate_templates
                 WHERE status = 'approved'
                 ORDER BY display_name, id
            """)
            templates = cursor.fetchall()
    finally:
        connection.close()
    return jsonify(templates=templates)


@app.get("/api/certificate-templates")
@_admin_required
def list_certificate_templates():
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT t.id, t.display_name, t.template_key, t.category, t.tags,
                       t.description, t.submitted_by, t.original_filename, t.status,
                       t.review_note, t.created_at,
                       UPPER(SUBSTRING_INDEX(t.storage_filename, '.', -1)) AS file_type,
                       COUNT(e.id) AS assigned_event_count
                  FROM certificate_templates t
                  LEFT JOIN events e ON e.certificate_template_id = t.id
                 GROUP BY t.id
                 ORDER BY FIELD(t.status, 'pending', 'approved', 'rejected'), t.created_at DESC
            """)
            templates = cursor.fetchall()
    finally:
        connection.close()
    return jsonify(templates=templates)


@app.post("/api/certificate-templates/<template_id>/review")
@_admin_required
def review_certificate_template(template_id):
    template_id = _positive_id(template_id)
    if not template_id:
        return jsonify(error="Certificate template not found."), 404
    body = _json_body()
    action = body.get("action")
    if action not in {"approve", "reject"}:
        return jsonify(error="Choose approve or reject."), 400
    try:
        review_note = _string(body.get("reviewNote", ""), "Review note", 0, 500, optional=True)
    except ValueError as error:
        return jsonify(error=str(error)), 400
    status = "approved" if action == "approve" else "rejected"
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT id FROM certificate_templates WHERE id = %s", (template_id,))
            if not cursor.fetchone():
                return jsonify(error="Certificate template not found."), 404
            if status == "rejected":
                cursor.execute(
                    "SELECT COUNT(*) AS count FROM events WHERE certificate_template_id = %s",
                    (template_id,),
                )
                if cursor.fetchone()["count"]:
                    return jsonify(error="Unassign this PDF template from its events before rejecting it."), 409
            cursor.execute("""
                UPDATE certificate_templates
                   SET status = %s, review_note = %s
                 WHERE id = %s
            """, (status, review_note or None, template_id))
        connection.commit()
    finally:
        connection.close()
    return jsonify(id=template_id, status=status)


@app.get("/api/certificate-templates/<template_id>/file")
@_template_admin_required
def get_certificate_template_file(template_id):
    template_id = _positive_id(template_id)
    if not template_id:
        return jsonify(error="Certificate template not found."), 404
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT storage_filename, original_filename, status
                  FROM certificate_templates WHERE id = %s
            """, (template_id,))
            template = cursor.fetchone()
    finally:
        connection.close()
    if not template:
        return jsonify(error="Certificate template not found."), 404
    if get_session_role(request.cookies.get(COOKIE_NAME, "")) == "admin2" and template["status"] != "approved":
        return jsonify(error="Admin 2 can preview approved templates only."), 403
    directory = Path(os.getenv("TEMPLATE_UPLOADS_DIR", Path.cwd() / "storage" / "templates")) / "pdf-submissions"
    try:
        file_path = resolve_pdf_template_path(directory, template["storage_filename"])
    except ValueError as error:
        return jsonify(error=str(error)), 500
    if not file_path.is_file():
        return jsonify(error="The submitted template file is missing from storage."), 404
    mime_type = {
        ".pdf": "application/pdf",
        ".png": "image/png",
        ".jpg": "image/jpeg",
    }.get(file_path.suffix.lower())
    response = send_file(
        file_path,
        mimetype=mime_type,
        as_attachment=True,
        download_name=template["original_filename"],
    )
    response.headers["Cache-Control"] = "private, no-store"
    return response


@app.get("/api/certificate-templates/<template_id>/preview")
@_template_admin_required
def get_certificate_template_preview(template_id):
    template_id = _positive_id(template_id)
    if not template_id:
        return jsonify(error="Certificate template not found."), 404
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT storage_filename, status
                  FROM certificate_templates WHERE id = %s
            """, (template_id,))
            template = cursor.fetchone()
    finally:
        connection.close()
    if not template:
        return jsonify(error="Certificate template not found."), 404
    if get_session_role(request.cookies.get(COOKIE_NAME, "")) == "admin2" and template["status"] != "approved":
        return jsonify(error="Admin 2 can preview approved templates only."), 403
    directory = Path(os.getenv("TEMPLATE_UPLOADS_DIR", Path.cwd() / "storage" / "templates")) / "pdf-submissions"
    try:
        file_path = resolve_pdf_template_path(directory, template["storage_filename"])
    except ValueError as error:
        return jsonify(error=str(error)), 500
    if not file_path.is_file():
        return jsonify(error="The submitted template file is missing from storage."), 404
    try:
        preview = create_submitted_template_preview(file_path.read_bytes(), file_path.name)
    except (OSError, ValueError) as error:
        return jsonify(error=f"Could not render template preview: {error}"), 500
    response = send_file(BytesIO(preview), mimetype="image/png", download_name="template-preview.png")
    response.headers["Cache-Control"] = "private, no-store"
    return response


@app.delete("/api/certificate-templates/<template_id>")
@_admin_required
def delete_certificate_template(template_id):
    template_id = _positive_id(template_id)
    if not template_id:
        return jsonify(error="Certificate template not found."), 404
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT storage_filename FROM certificate_templates WHERE id = %s",
                (template_id,),
            )
            template = cursor.fetchone()
            if not template:
                return jsonify(error="Certificate template not found."), 404
            cursor.execute("SELECT COUNT(*) AS count FROM events WHERE certificate_template_id = %s", (template_id,))
            if cursor.fetchone()["count"]:
                return jsonify(error="Unassign this PDF template from its events before deleting it."), 409
            cursor.execute("DELETE FROM certificate_templates WHERE id = %s", (template_id,))
        connection.commit()
    finally:
        connection.close()
    directory = Path(os.getenv("TEMPLATE_UPLOADS_DIR", Path.cwd() / "storage" / "templates")) / "pdf-submissions"
    file_path = resolve_pdf_template_path(directory, template["storage_filename"])
    try:
        file_path.unlink(missing_ok=True)
    except OSError as error:
        print(f"Could not remove the deleted certificate template file: {error}")
    return jsonify(deleted=True)


@app.get("/api/events/<event_id>")
@_admin_required
def get_event(event_id):
    event_id = _positive_id(event_id)
    if not event_id:
        return jsonify(error="Event not found."), 404
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT events.id, events.title, events.description, events.event_date,
                       events.certificate_heading, events.certificate_organization,
                       events.certificate_style, events.accent_color,
                       events.signatory_name, events.signatory_title, events.template_background,
                       events.template_positions, events.smtp_account_id,
                       events.email_subject, events.email_body,
                       events.certificate_template_id,
                       certificate_templates.display_name AS certificate_template_name,
                       certificate_templates.template_key AS certificate_template_key,
                       mail_accounts.name AS smtp_account_name,
                       mail_accounts.from_email AS smtp_account_from_email
                  FROM events
                  LEFT JOIN mail_accounts ON mail_accounts.id = events.smtp_account_id
                  LEFT JOIN certificate_templates
                    ON certificate_templates.id = events.certificate_template_id
                   AND certificate_templates.status = 'approved'
                 WHERE events.id = %s
            """, (event_id,))
            event = cursor.fetchone()
            if not event:
                return jsonify(error="Event not found."), 404
            event["email_subject"] = event["email_subject"] or DEFAULT_CERTIFICATE_EMAIL_SUBJECT
            event["email_body"] = event["email_body"] or DEFAULT_CERTIFICATE_EMAIL_BODY
            cursor.execute("""
                SELECT a.id, a.full_name, a.email, a.roll_number, a.team_name, a.attended_at,
                       c.public_id AS certificate_id, c.status AS certificate_status,
                       CASE WHEN c.status = 'active' THEN 'generated'
                            WHEN c.status = 'revoked' THEN 'revoked'
                            ELSE 'not_generated' END AS certificate_generation_status,
                       c.email_status, c.email_error
                  FROM attendees a
                  LEFT JOIN certificates c ON c.attendee_id = a.id
                 WHERE a.event_id = %s
                 ORDER BY a.full_name
            """, (event_id,))
            attendees = cursor.fetchall()
    finally:
        connection.close()
    return jsonify(event=event, attendees=attendees)


@app.post("/api/events/<event_id>/attendees/import/preview")
@_admin_required
def preview_attendee_import(event_id):
    event_id = _positive_id(event_id)
    if not event_id or not _existing_event(event_id):
        return jsonify(error="Event not found."), 404
    try:
        analysis = _analyze_event_upload(event_id)
    except ValueError as error:
        return jsonify(error=str(error)), 400
    return jsonify(
        totalRows=analysis["totalRows"],
        valid=analysis["valid"],
        duplicates=analysis["duplicates"],
        rejected=analysis["rejected"],
    )


@app.post("/api/events/<event_id>/attendees/import")
@_admin_required
def import_attendees(event_id):
    event_id = _positive_id(event_id)
    if not event_id:
        return jsonify(error="Event not found."), 404
    try:
        analysis = _analyze_event_upload(event_id)
    except ValueError as error:
        return jsonify(error=str(error)), 400

    duplicates = list(analysis["duplicates"])
    rejected = list(analysis["rejected"])
    public_ids_to_email = []
    imported = certificates_issued = 0
    connection = connect()
    try:
        connection.begin()
        with connection.cursor() as cursor:
            cursor.execute("SELECT id FROM events WHERE id = %s FOR UPDATE", (event_id,))
            if not cursor.fetchone():
                connection.rollback()
                return jsonify(error="Event not found."), 404
            for attendee in analysis["valid"]:
                cursor.execute("SAVEPOINT attendee_import_row")
                try:
                    cursor.execute("""
                        INSERT INTO attendees (event_id, full_name, email, roll_number, team_name, attended_at)
                        VALUES (%s, %s, %s, %s, %s, %s)
                    """, (
                        event_id, attendee["fullName"], attendee["email"], attendee["rollNumber"] or None,
                        attendee["teamName"] or None,
                        datetime.now() if attendee["attended"] else None,
                    ))
                    certificate = _ensure_active_certificate(cursor, cursor.lastrowid) if attendee["attended"] else None
                    cursor.execute("RELEASE SAVEPOINT attendee_import_row")
                    imported += 1
                    if certificate and certificate["newly_issued"]:
                        certificates_issued += 1
                        public_ids_to_email.append(certificate["public_id"])
                except Exception as error:
                    cursor.execute("ROLLBACK TO SAVEPOINT attendee_import_row")
                    cursor.execute("RELEASE SAVEPOINT attendee_import_row")
                    row = {
                        "rowNumber": attendee["rowNumber"],
                        "full_name": attendee["fullName"],
                        "email": attendee["email"],
                        "roll_number": attendee["rollNumber"],
                        "team_name": attendee["teamName"],
                    }
                    if getattr(error, "args", [None])[0] == 1062:
                        duplicates.append({**row, "reason": "Already registered for this event."})
                    else:
                        rejected.append({
                            **row,
                            "reason": "Could not save this participant. Check the row and try again.",
                        })
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()
    for public_id in public_ids_to_email:
        enqueue_certificate_email(public_id)
    return jsonify(
        totalRows=analysis["totalRows"],
        imported=imported,
        duplicates=len(duplicates),
        duplicateRows=duplicates,
        invalid=len(rejected),
        rejected=rejected,
        certificatesIssued=certificates_issued,
        certificatesQueued=len(public_ids_to_email),
    ), 201


@app.post("/api/events/<event_id>/attendees")
@_admin_required
def create_attendee(event_id):
    event_id = _positive_id(event_id)
    if not event_id:
        return jsonify(error="Event not found."), 404
    required_fields = _event_participant_requirements(event_id)
    if required_fields is None:
        return jsonify(error="Event not found."), 404
    try:
        full_name, email, roll_number, team_name = _validate_attendee_input(_json_body(), required_fields)
    except (TypeError, ValueError) as error:
        return jsonify(error=str(error)), 400
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute(
                "INSERT INTO attendees (event_id, full_name, email, roll_number, team_name) VALUES (%s, %s, %s, %s, %s)",
                (event_id, full_name, email, roll_number or None, team_name or None),
            )
            attendee_id = cursor.lastrowid
        connection.commit()
    except Exception as error:
        connection.rollback()
        if getattr(error, "args", [None])[0] == 1062:
            return jsonify(error="This email is already registered for the event."), 409
        if getattr(error, "args", [None])[0] == 1452:
            return jsonify(error="Event not found."), 404
        raise
    finally:
        connection.close()
    return jsonify(id=attendee_id), 201


@app.delete("/api/attendees/<attendee_id>")
@_admin_required
def delete_attendee(attendee_id):
    attendee_id = _positive_id(attendee_id)
    if not attendee_id:
        return jsonify(error="Participant not found."), 404
    connection = connect()
    try:
        connection.begin()
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT a.id, c.email_status
                  FROM attendees a
                  LEFT JOIN certificates c ON c.attendee_id = a.id
                 WHERE a.id = %s
                 FOR UPDATE
            """, (attendee_id,))
            attendee = cursor.fetchone()
            if not attendee:
                connection.rollback()
                return jsonify(error="Participant not found."), 404
            if attendee["email_status"] in {"pending", "sending"}:
                connection.rollback()
                return jsonify(error="Wait for the certificate email to finish before removing this participant."), 409
            cursor.execute("DELETE FROM attendees WHERE id = %s", (attendee_id,))
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()
    return jsonify(removed=True)


@app.patch("/api/attendees/<attendee_id>/attendance")
@_admin_required
def update_attendance(attendee_id):
    attendee_id = _positive_id(attendee_id)
    if not attendee_id:
        return jsonify(error="Attendee not found."), 404
    body = _json_body()
    attended = body.get("attended")
    if not isinstance(attended, bool):
        return jsonify(error="Attendance must be true or false."), 400
    public_id = None
    newly_issued = False
    connection = connect()
    try:
        connection.begin()
        with connection.cursor() as cursor:
            cursor.execute("SELECT id FROM attendees WHERE id = %s FOR UPDATE", (attendee_id,))
            if not cursor.fetchone():
                connection.rollback()
                return jsonify(error="Attendee not found."), 404
            cursor.execute(
                "UPDATE attendees SET attended_at = %s WHERE id = %s",
                (datetime.now() if attended else None, attendee_id),
            )
            if attended:
                issued = _ensure_active_certificate(cursor, attendee_id)
                public_id = issued["public_id"]
                newly_issued = issued["newly_issued"]
            else:
                cursor.execute("""
                    UPDATE certificates
                       SET status = 'revoked',
                           email_status = CASE WHEN email_status IN ('pending', 'sending') THEN 'not_sent' ELSE email_status END
                     WHERE attendee_id = %s
                """, (attendee_id,))
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT id, attended_at FROM attendees WHERE id = %s", (attendee_id,))
            attendee = cursor.fetchone()
            cursor.execute(
                "SELECT public_id, status, email_status, email_error FROM certificates WHERE attendee_id = %s",
                (attendee_id,),
            )
            certificate = cursor.fetchone()
    finally:
        connection.close()
    if attended and newly_issued:
        enqueue_certificate_email(public_id)
    return jsonify(
        attendee=attendee,
        certificate=certificate,
        email={"pending": True} if newly_issued and attended else None,
    )


@app.post("/api/certificates/<public_id>/email")
@_admin_required
def send_certificate_email_route(public_id):
    body = _json_body()
    manual_send = body.get("manualSend", False)
    if not isinstance(manual_send, bool):
        return jsonify(error="Manual send must be true or false."), 400
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                UPDATE certificates c
                JOIN attendees a ON a.id = c.attendee_id
                   SET c.email_status = 'pending', c.email_error = NULL
                 WHERE c.public_id = %s AND c.status = 'active' AND a.attended_at IS NOT NULL
                   AND (c.email_status = 'failed'
                        OR (%s = TRUE AND c.email_status IN ('sent', 'not_sent')))
            """, (public_id, manual_send))
            updated = cursor.rowcount == 1
            if not updated:
                cursor.execute("""
                    SELECT c.status, c.email_status, a.attended_at
                      FROM certificates c
                      JOIN attendees a ON a.id = c.attendee_id
                     WHERE c.public_id = %s
                """, (public_id,))
                certificate = cursor.fetchone()
                connection.rollback()
                if not certificate:
                    return jsonify(error="Certificate not found."), 404
                if certificate["status"] != "active":
                    return jsonify(error="Cannot email a revoked certificate."), 410
                if not certificate["attended_at"]:
                    return jsonify(error="This participant must be marked attended before sending a certificate."), 409
                if certificate["email_status"] in {"pending", "sending"}:
                    return jsonify(error="This certificate email is already queued or sending."), 409
                error = (
                    "This certificate email cannot be sent in its current state."
                    if manual_send else "Only failed certificate emails can be retried."
                )
                return jsonify(error=error), 409
        connection.commit()
    finally:
        connection.close()
    enqueue_certificate_email(public_id)
    return jsonify(pending=True), 202


@app.post("/api/events/<event_id>/certificate-emails/retry-failed")
@_admin_required
def retry_failed_emails(event_id):
    event_id = _positive_id(event_id)
    if not event_id:
        return jsonify(error="Event not found."), 404
    public_ids = []
    connection = connect()
    try:
        connection.begin()
        with connection.cursor() as cursor:
            cursor.execute("SELECT id, smtp_account_id FROM events WHERE id = %s FOR UPDATE", (event_id,))
            event = cursor.fetchone()
            if not event:
                connection.rollback()
                return jsonify(error="Event not found."), 404
            cursor.execute("""
                SELECT c.public_id
                  FROM certificates c
                  JOIN attendees a ON a.id = c.attendee_id
                 WHERE a.event_id = %s AND c.status = 'active'
                   AND a.attended_at IS NOT NULL AND c.email_status = 'failed'
                 FOR UPDATE
            """, (event_id,))
            public_ids = [row["public_id"] for row in cursor.fetchall()]
            if not public_ids:
                connection.commit()
                return jsonify(queued=0), 202
            if event["smtp_account_id"]:
                cursor.execute(
                    "SELECT verified_at FROM mail_accounts WHERE id = %s",
                    (event["smtp_account_id"],),
                )
                account = cursor.fetchone()
                if not account or not account["verified_at"]:
                    connection.rollback()
                    return jsonify(error="Verify the sender account selected for this event before retrying certificate emails."), 409
            elif not _environment_smtp_configured():
                connection.rollback()
                return jsonify(error="Choose a verified sender account for this event before retrying certificate emails."), 409
            cursor.execute("""
                UPDATE certificates c
                JOIN attendees a ON a.id = c.attendee_id
                   SET c.email_status = 'pending', c.email_error = NULL
                 WHERE a.event_id = %s AND c.status = 'active'
                   AND a.attended_at IS NOT NULL AND c.email_status = 'failed'
            """, (event_id,))
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()
    for public_id in public_ids:
        enqueue_certificate_email(public_id)
    return jsonify(queued=len(public_ids)), 202


@app.get("/api/certificates/<public_id>")
def verify_certificate(public_id):
    certificate = get_certificate(public_id)
    if not certificate:
        return jsonify(error="Certificate not found."), 404
    return jsonify(
        valid=certificate["status"] == "active",
        certificate={
            "id": certificate["public_id"],
            "status": certificate["status"],
            "recipient": certificate["full_name"],
            "event": certificate["event_title"],
            "eventDate": certificate["event_date"],
            "issuedAt": certificate["issued_at"],
        },
    )


@app.get("/api/certificates/<public_id>/pdf")
def download_certificate(public_id):
    certificate = get_certificate(public_id)
    if not certificate:
        return jsonify(error="Certificate not found."), 404
    if certificate["status"] != "active":
        return jsonify(error="This certificate has been revoked."), 410
    pdf = create_certificate_pdf(certificate)
    response = make_response(pdf)
    response.headers["Content-Type"] = "application/pdf"
    response.headers["Content-Disposition"] = f'attachment; filename="certificate-{certificate["public_id"]}.pdf"'
    return response


@app.errorhandler(RequestEntityTooLarge)
def request_too_large(_error):
    message = (
        "PDF certificate templates must be 8 MB or smaller."
        if "/certificate-templates/submissions" in request.path
        else "Certificate template images must be 8 MB or smaller."
        if "/template/background" in request.path
        else "The participant file is too large. Keep files under 2 MB."
    )
    return jsonify(error=message), 413


@app.errorhandler(ValueError)
def validation_error(error):
    return jsonify(error=str(error)), 400


@app.errorhandler(Exception)
def unexpected_error(error):
    if isinstance(error, HTTPException):
        return jsonify(error=error.description), error.code
    if isinstance(error, BadRequest):
        return jsonify(error="Request body must be valid JSON."), 400
    print(f"API error: {error}")
    return jsonify(error="An unexpected server error occurred."), 500


def start():
    if not os.getenv("JWT_SECRET"):
        raise RuntimeError("Set JWT_SECRET before starting the server.")
    if len(os.getenv("JWT_SECRET", "")) < 32:
        raise RuntimeError("JWT_SECRET must be at least 32 characters long.")
    initialize_database()
    connection = connect()
    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                UPDATE certificates
                   SET email_status = 'failed',
                       email_error = 'Email delivery was interrupted by a server restart. Review the status before retrying.'
                 WHERE email_status = 'sending'
            """)
        connection.commit()
    finally:
        connection.close()
    queue_pending_certificate_emails()
    from waitress import serve

    port = int(os.getenv("PORT", "4000"))
    print(f"Python API listening on port {port}")
    serve(app, host="0.0.0.0", port=port)


if __name__ == "__main__":
    start()

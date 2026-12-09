import base64
import bcrypt
import hashlib
import hmac
import json
import os
import time

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF


COOKIE_NAME = "event_admin_session"
SESSION_DURATION_SECONDS = 8 * 60 * 60


def _b64url_encode(value):
    return base64.urlsafe_b64encode(value).rstrip(b"=").decode("ascii")


def _b64url_decode(value):
    return base64.urlsafe_b64decode(value + "=" * (-len(value) % 4))


def hash_password(password):
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt(rounds=12)).decode("ascii")


_DUMMY_PASSWORD_HASH = bcrypt.hashpw(b"not-a-real-admin-password", bcrypt.gensalt(rounds=12))


def verify_password(password, password_hash):
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("ascii"))
    except (AttributeError, UnicodeEncodeError, ValueError):
        return False


def verify_unknown_password(password):
    try:
        bcrypt.checkpw(password.encode("utf-8"), _DUMMY_PASSWORD_HASH)
    except (AttributeError, UnicodeEncodeError, ValueError):
        pass


def create_session(account_id, role, full_name="", member_role=""):
    if role not in {"core_admin", "admin2"} or not isinstance(account_id, int) or account_id < 1:
        return None
    now = int(time.time())
    header = _b64url_encode(b'{"alg":"HS256","typ":"JWT"}')
    payload = _b64url_encode(json.dumps(
        {
            "sub": str(account_id),
            "role": role,
            "name": full_name,
            "member_role": member_role,
            "iat": now,
            "exp": now + SESSION_DURATION_SECONDS,
        },
        separators=(",", ":"),
    ).encode())
    signing_input = f"{header}.{payload}".encode()
    signature = hmac.new(_jwt_secret(), signing_input, hashlib.sha256).digest()
    return f"{header}.{payload}.{_b64url_encode(signature)}"


def get_session_claims(token):
    try:
        header, payload, signature = token.split(".")
        signing_input = f"{header}.{payload}".encode()
        expected = hmac.new(_jwt_secret(), signing_input, hashlib.sha256).digest()
        if not hmac.compare_digest(expected, _b64url_decode(signature)):
            return None
        header_data = json.loads(_b64url_decode(header))
        claims = json.loads(_b64url_decode(payload))
        account_id = int(claims.get("sub", 0))
        role = claims.get("role")
        if (
            header_data.get("alg") != "HS256"
            or account_id < 1
            or role not in {"core_admin", "admin2"}
            or claims.get("exp", 0) <= time.time()
        ):
            return None
        return {
            "account_id": account_id,
            "role": role,
            "full_name": claims.get("name", ""),
            "member_role": claims.get("member_role", ""),
        }
    except (ValueError, TypeError, json.JSONDecodeError):
        return None


def get_session_role(token):
    claims = get_session_claims(token)
    return claims["role"] if claims else None


def verify_session(token):
    return get_session_role(token) is not None


def _jwt_secret():
    secret = os.getenv("JWT_SECRET", "")
    if len(secret) < 32:
        raise ValueError("JWT_SECRET must be at least 32 characters long.")
    return secret.encode("utf-8")


def _derive_key(secret, variable_name):
    if not secret or len(secret) < 32:
        raise ValueError(f"{variable_name} must contain at least 32 characters to encrypt mail account credentials.")
    return HKDF(
        algorithm=hashes.SHA256(),
        length=32,
        salt=b"campus-certificate-desk",
        info=b"encrypted-mail-account-password",
    ).derive(secret.encode("utf-8"))


def _encryption_keys():
    dedicated = os.getenv("MAIL_ENCRYPTION_KEY")
    jwt_secret = os.getenv("JWT_SECRET")
    keys = [_derive_key(dedicated or jwt_secret, "MAIL_ENCRYPTION_KEY" if dedicated else "JWT_SECRET")]
    if dedicated and jwt_secret:
        keys.append(_derive_key(jwt_secret, "JWT_SECRET"))
    return keys


def encrypt_secret(value):
    iv = os.urandom(12)
    encrypted = AESGCM(_encryption_keys()[0]).encrypt(iv, value.encode("utf-8"), None)
    return {
        "ciphertext": base64.b64encode(encrypted[:-16]).decode("ascii"),
        "iv": base64.b64encode(iv).decode("ascii"),
        "authTag": base64.b64encode(encrypted[-16:]).decode("ascii"),
    }


def decrypt_secret(encrypted):
    ciphertext = base64.b64decode(encrypted["ciphertext"])
    iv = base64.b64decode(encrypted["iv"])
    auth_tag = base64.b64decode(encrypted["authTag"])
    last_error = None
    for key in _encryption_keys():
        try:
            return AESGCM(key).decrypt(iv, ciphertext + auth_tag, None).decode("utf-8")
        except Exception as error:
            last_error = error
    raise last_error

import base64
import hashlib
import hmac
import json
import os
import unittest
from unittest.mock import patch

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from .security import (
    _derive_key,
    create_session,
    decrypt_secret,
    encrypt_secret,
    get_session_role,
    verify_session,
)


class SecurityTests(unittest.TestCase):
    def test_password_encryption_round_trips_and_uses_random_iv(self):
        environment = {"JWT_SECRET": "x" * 48}
        with patch.dict(os.environ, environment, clear=True):
            first = encrypt_secret("private app password")
            second = encrypt_secret("private app password")
            self.assertEqual(decrypt_secret(first), "private app password")
            self.assertEqual(decrypt_secret(second), "private app password")
            self.assertNotEqual(first["iv"], second["iv"])

    def test_decrypts_credentials_encrypted_with_the_previous_jwt_key(self):
        environment = {
            "JWT_SECRET": "j" * 48,
            "MAIL_ENCRYPTION_KEY": "m" * 48,
        }
        key = _derive_key("j" * 48, "JWT_SECRET")
        iv = os.urandom(12)
        value = b"legacy sender password"
        encrypted = AESGCM(key).encrypt(iv, value, None)
        jwt_encrypted = {
            "ciphertext": base64.b64encode(encrypted[:-16]).decode(),
            "iv": base64.b64encode(iv).decode(),
            "authTag": base64.b64encode(encrypted[-16:]).decode(),
        }
        with patch.dict(os.environ, environment, clear=True):
            self.assertEqual(decrypt_secret(jwt_encrypted), "legacy sender password")

    def test_reads_hs256_session_tokens_and_rejects_bad_signatures(self):
        secret = "s" * 48
        now = 1_800_000_000
        header = _encode(b'{"alg":"HS256","typ":"JWT"}')
        payload = _encode(json.dumps({"role": "admin", "iat": now, "exp": now + 3600}).encode())
        signing_input = f"{header}.{payload}".encode()
        signature = _encode(hmac.new(secret.encode(), signing_input, hashlib.sha256).digest())
        token = f"{header}.{payload}.{signature}"
        with patch.dict(os.environ, {"JWT_SECRET": secret}):
            self.assertTrue(verify_session(token))
            self.assertEqual(get_session_role(token), "core_admin")
            first_signature = "A" if token.split(".")[2][0] != "A" else "B"
            self.assertFalse(verify_session(f"{header}.{payload}.{first_signature}{signature[1:]}"))

    def test_session_creation_checks_password_and_expiry(self):
        with patch.dict(
            os.environ,
            {"ADMIN_PASSWORD": "safe-test-password", "JWT_SECRET": "s" * 48},
        ), patch("python_api.security.time.time", return_value=1_800_000_000):
            token = create_session("safe-test-password")
            self.assertIsNotNone(token)
            self.assertIsNone(create_session("wrong-password"))
            self.assertTrue(verify_session(token))

    def test_core_admin_and_admin2_receive_distinct_roles(self):
        environment = {
            "ADMIN_PASSWORD": "core-password",
            "ADMIN2_PASSWORD": "templates-password",
            "JWT_SECRET": "s" * 48,
        }
        with patch.dict(os.environ, environment, clear=True):
            core_token = create_session("core-password", "core_admin")
            admin2_token = create_session("templates-password", "admin2")
            self.assertEqual(get_session_role(core_token), "core_admin")
            self.assertEqual(get_session_role(admin2_token), "admin2")
            self.assertIsNone(create_session("core-password", "admin2"))


def _encode(value):
    return base64.urlsafe_b64encode(value).rstrip(b"=").decode()


if __name__ == "__main__":
    unittest.main()

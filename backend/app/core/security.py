import base64
import hashlib
import hmac
import json
import time
from typing import Any, Dict, Optional

import bcrypt

from app.core.config import settings


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    padding = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode(data + padding)


def hash_password(password: str) -> str:
    """Hash a password using bcrypt (compatible with bcrypt 4.x and 5.x)."""
    pw_bytes = password.encode("utf-8")[:72]
    salt = bcrypt.gensalt(rounds=10)
    return bcrypt.hashpw(pw_bytes, salt).decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a password against its bcrypt hash."""
    try:
        pw_bytes = plain_password.encode("utf-8")[:72]
        return bcrypt.checkpw(pw_bytes, hashed_password.encode("utf-8"))
    except Exception:
        return False


def create_jwt_token(payload: Dict[str, Any], expires_in_seconds: int) -> str:
    """Create a standard RFC 7519 HS256 JWT token without external jose dependency issues."""
    header = {"alg": "HS256", "typ": "JWT"}
    now = int(time.time())
    body = {**payload, "iat": now, "exp": now + expires_in_seconds}

    header_b64 = _b64url_encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    body_b64 = _b64url_encode(json.dumps(body, separators=(",", ":"), default=str).encode("utf-8"))
    signing_input = f"{header_b64}.{body_b64}".encode("ascii")
    signature = hmac.new(
        settings.SECRET_KEY.encode("utf-8"),
        signing_input,
        hashlib.sha256,
    ).digest()
    return f"{header_b64}.{body_b64}.{_b64url_encode(signature)}"


def decode_jwt_token(token: str) -> Optional[Dict[str, Any]]:
    """Verify HS256 signature and expiration of a JWT token."""
    try:
        parts = token.split(".")
        if len(parts) != 3:
            return None
        header_b64, body_b64, sig_b64 = parts
        signing_input = f"{header_b64}.{body_b64}".encode("ascii")
        expected_sig = hmac.new(
            settings.SECRET_KEY.encode("utf-8"),
            signing_input,
            hashlib.sha256,
        ).digest()
        actual_sig = _b64url_decode(sig_b64)
        if not hmac.compare_digest(expected_sig, actual_sig):
            return None
        header = json.loads(_b64url_decode(header_b64).decode("utf-8"))
        if header.get("alg") != "HS256":
            return None
        payload = json.loads(_b64url_decode(body_b64).decode("utf-8"))
        exp = payload.get("exp")
        if exp is None or int(exp) < int(time.time()):
            return None
        return payload
    except Exception:
        return None


def create_access_token(
    subject: str,
    role: str,
    department_id: Optional[str] = None,
) -> str:
    payload: Dict[str, Any] = {
        "sub": str(subject),
        "role": role,
        "type": "access",
    }
    if department_id:
        payload["department_id"] = str(department_id)
    return create_jwt_token(payload, settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60)


def create_refresh_token(
    subject: str,
    role: str,
    department_id: Optional[str] = None,
) -> str:
    payload: Dict[str, Any] = {
        "sub": str(subject),
        "role": role,
        "type": "refresh",
    }
    if department_id:
        payload["department_id"] = str(department_id)
    return create_jwt_token(payload, settings.REFRESH_TOKEN_EXPIRE_DAYS * 86400)

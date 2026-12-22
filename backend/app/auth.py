import os
from functools import lru_cache
from typing import Optional

import httpx
import jwt
from fastapi import Header, HTTPException


GUEST_OWNER = "guest"


def _guest_access_allowed() -> bool:
    return os.getenv("APP_ENV", "production").strip().lower() in {"development", "test"}


@lru_cache(maxsize=1)
def _jwks() -> dict:
    supabase_url = os.getenv("SUPABASE_URL", "").rstrip("/")
    if not supabase_url:
        raise HTTPException(status_code=503, detail="Supabase authentication is not configured")
    with httpx.Client(timeout=10) as client:
        response = client.get(f"{supabase_url}/auth/v1/.well-known/jwks.json")
        response.raise_for_status()
        return response.json()


def clear_auth_cache() -> None:
    _jwks.cache_clear()


def get_owner_id(authorization: Optional[str] = Header(default=None)) -> str:
    if not authorization:
        if os.getenv("SUPABASE_URL"):
            raise HTTPException(status_code=401, detail="Sign in is required")
        if _guest_access_allowed():
            return GUEST_OWNER
        raise HTTPException(status_code=503, detail="Supabase authentication is not configured")
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise HTTPException(status_code=401, detail="Invalid authorization header")

    supabase_url = os.getenv("SUPABASE_URL", "").rstrip("/")
    if not supabase_url:
        raise HTTPException(status_code=503, detail="Supabase authentication is not configured")

    try:
        unverified = jwt.decode(token, options={"verify_signature": False})
        kid = jwt.get_unverified_header(token).get("kid")
        key = next((item for item in _jwks()["keys"] if item.get("kid") == kid), None)
        if not key:
            clear_auth_cache()
            key = next((item for item in _jwks()["keys"] if item.get("kid") == kid), None)
        if not key:
            raise HTTPException(status_code=401, detail="Invalid authentication token")
        signing_key = jwt.algorithms.RSAAlgorithm.from_jwk(key)
        claims = jwt.decode(
            token,
            signing_key,
            algorithms=["RS256", "ES256"],
            audience="authenticated",
            issuer=f"{supabase_url}/auth/v1",
        )
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=401, detail="Invalid or expired authentication token") from exc

    owner_id = claims.get("sub")
    if not owner_id:
        raise HTTPException(status_code=401, detail="Authentication token has no subject")
    return str(owner_id)

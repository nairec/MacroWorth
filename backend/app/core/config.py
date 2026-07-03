import os
import secrets
from functools import lru_cache


def _normalize_database_url(url: str) -> str:
    if url.startswith("postgres://"):
        url = url.replace("postgres://", "postgresql+psycopg://", 1)
    elif url.startswith("postgresql://"):
        url = url.replace("postgresql://", "postgresql+psycopg://", 1)
    if "sslmode=" not in url:
        separator = "&" if "?" in url else "?"
        url = f"{url}{separator}sslmode=require"
    return url


@lru_cache
def get_settings() -> "Settings":
    return Settings()


class Settings:
    def __init__(self) -> None:
        raw_db_url = os.getenv("DATABASE_URL")
        if not raw_db_url:
            raise RuntimeError("DATABASE_URL must be set")
        self.database_url = _normalize_database_url(raw_db_url)

        jwt_secret = os.getenv("JWT_SECRET")
        env = os.getenv("ENV", "development")
        if not jwt_secret:
            if env == "development":
                jwt_secret = secrets.token_urlsafe(32)
            else:
                raise RuntimeError("JWT_SECRET must be set in production")
        self.jwt_secret = jwt_secret
        self.jwt_algorithm = "HS256"
        self.jwt_expire_days = int(os.getenv("JWT_EXPIRE_DAYS", "7"))

        cors_origins = os.getenv("CORS_ORIGINS", "http://localhost:3000")
        self.cors_origins = [
            origin.strip() for origin in cors_origins.split(",") if origin.strip()
        ]

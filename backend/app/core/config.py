import json
from pydantic import field_validator
from pydantic_settings import BaseSettings, NoDecode
from typing import Annotated, Any, List

class Settings(BaseSettings):
    # Database
    DATABASE_URL: str = "postgresql+asyncpg://threads:threads123@localhost:5432/threads"

    # Security — SECRET_KEY must be supplied via environment (no default).
    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30

    # CORS — comma-separated or JSON list. NoDecode hands the raw string to the
    # validator below instead of letting pydantic-settings parse it as JSON.
    CORS_ORIGINS: Annotated[List[str], NoDecode] = ["http://localhost:5173", "http://localhost:3000"]

    # App
    PROJECT_NAME: str = "THREADS API"
    VERSION: str = "1.0.0"
    DEBUG: bool = False

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def _parse_cors_origins(cls, v: Any) -> Any:
        if not isinstance(v, str):
            return v
        if v.strip().startswith("["):
            return json.loads(v)
        return [origin.strip() for origin in v.split(",") if origin.strip()]

    @field_validator("SECRET_KEY")
    @classmethod
    def _validate_secret_key(cls, v: str) -> str:
        if len(v) < 32:
            raise ValueError(
                "SECRET_KEY must be at least 32 characters. "
                "Generate one with: openssl rand -hex 32"
            )
        # Placeholders long enough to pass the length check. They are public in this
        # repository, so anyone could sign valid tokens with them.
        weak = {
            "your-secret-key-here-change-in-production",
            "your-secret-key-change-in-production-use-openssl-rand-hex-32",
        }
        if v in weak:
            raise ValueError(
                "SECRET_KEY is using a publicly known placeholder value. "
                "Generate one with: openssl rand -hex 32"
            )
        return v

    class Config:
        env_file = ".env"
        case_sensitive = True

settings = Settings()

from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import field_validator
from typing import List, Optional
import os


class Settings(BaseSettings):
    # App
    APP_NAME: str = "JanMitra AI"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = False
    API_PREFIX: str = "/api"
    API_V1_PREFIX: str = "/api/v1"
    DEMO_MODE: bool = True

    # Server
    HOST: str = "0.0.0.0"
    PORT: int = 8000

    # Database (defaults to local SQLite for zero-config dev; set PostgreSQL+asyncpg URL for Supabase/production)
    DATABASE_URL: str = "sqlite+aiosqlite:///./janmitra.db"
    DATABASE_POOL_SIZE: int = 10
    DATABASE_MAX_OVERFLOW: int = 20

    # Supabase (Optional)
    SUPABASE_URL: str = ""
    SUPABASE_KEY: str = ""
    SUPABASE_SERVICE_KEY: str = ""

    # JWT (override SECRET_KEY via .env in production!)
    SECRET_KEY: str = os.environ.get("SECRET_KEY", "janmitra-dev-secret-change-in-production-min32chars")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 12  # 12 hours for smooth hackathon demos
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # CORS
    CORS_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:3000",
    ]

    # File Upload
    UPLOAD_DIR: str = "uploads"
    MAX_FILE_SIZE: int = 10 * 1024 * 1024  # 10MB
    ALLOWED_IMAGE_TYPES: List[str] = ["image/jpeg", "image/png", "image/webp"]
    ALLOWED_DOCUMENT_TYPES: List[str] = ["application/pdf", "image/jpeg", "image/png", "image/webp"]

    # AI/ML
    EMBEDDING_MODEL: str = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
    EMBEDDING_DIMENSION: int = 384
    LANGUAGE_DETECTION_THRESHOLD: float = 0.75
    DUPLICATE_SIMILARITY_THRESHOLD: float = 0.62
    CLASSIFICATION_CONFIDENCE_THRESHOLD: float = 0.65

    # LLM (Optional - for advanced classification)
    OPENAI_API_KEY: Optional[str] = None
    OPENAI_MODEL: str = "gpt-4o-mini"
    ANTHROPIC_API_KEY: Optional[str] = None
    USE_LLM_CLASSIFICATION: bool = False

    # Translation
    TRANSLATION_SERVICE: str = "auto"  # auto | googletrans | libretranslate | local
    LIBRETRANSLATE_URL: Optional[str] = None

    # Email (Optional)
    SMTP_HOST: Optional[str] = None
    SMTP_PORT: int = 587
    SMTP_USER: Optional[str] = None
    SMTP_PASSWORD: Optional[str] = None
    EMAIL_FROM: str = "noreply@janmitra.gov.in"

    # Redis (Optional)
    REDIS_URL: Optional[str] = None

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def parse_cors_origins(cls, v):
        if isinstance(v, str):
            v = v.strip()
            if v.startswith("["):
                import json
                return json.loads(v)
            return [origin.strip() for origin in v.split(",") if origin.strip()]
        return v

    model_config = SettingsConfigDict(
        env_file=".env",
        case_sensitive=True,
        extra="ignore",
    )


settings = Settings()

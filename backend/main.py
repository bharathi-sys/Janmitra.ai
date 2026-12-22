from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from app.db.base import init_db
from app.api.routes import api_router
# Import models so SQLAlchemy registers all tables before create_all
import app.models  # noqa: F401


@asynccontextmanager
async def lifespan(app: FastAPI):
    Path(settings.UPLOAD_DIR).mkdir(parents=True, exist_ok=True)
    await init_db()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description=(
        "AI-Assisted Citizen Grievance Classification, Semantic Duplicate Detection, "
        "Multilingual Normalization, and Intelligent Routing Platform."
    ),
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount uploaded files safely under /api/uploads
uploads_path = Path(settings.UPLOAD_DIR)
uploads_path.mkdir(parents=True, exist_ok=True)
app.mount("/api/uploads", StaticFiles(directory=str(uploads_path)), name="uploads")

# Primary REST API prefix matching frontend (/api/*)
app.include_router(api_router, prefix=settings.API_PREFIX)
# Versioned alias (/api/v1/*) hidden from duplicate OpenAPI clutter
app.include_router(api_router, prefix=settings.API_V1_PREFIX, include_in_schema=False)


@app.get("/")
async def root():
    if frontend_index.is_file():
        return FileResponse(frontend_index)
    return {
        "name": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "status": "operational",
        "docs": "/docs",
        "api_prefix": settings.API_PREFIX,
    }


@app.get("/health")
@app.get("/api/health")
async def health_check():
    from app.services.ai_pipeline import ai_pipeline

    return {
        "status": "healthy",
        "database_dialect": "sqlite" if settings.DATABASE_URL.startswith("sqlite") else "postgresql",
        "ai_providers": {
            "embedding": ai_pipeline.embedding_service.provider,
            "fallback_mode": ai_pipeline.embedding_service.fallback_mode,
            "llm_enabled": bool(settings.USE_LLM_CLASSIFICATION and settings.OPENAI_API_KEY),
        },
    }


# Serve the production frontend when it has been built alongside the API.
frontend_dist = Path(__file__).resolve().parent.parent / "frontend" / "dist"
frontend_index = frontend_dist / "index.html"
if frontend_index.is_file():
    app.mount("/assets", StaticFiles(directory=str(frontend_dist / "assets")), name="frontend-assets")

    @app.get("/favicon.svg", include_in_schema=False)
    async def favicon():
        return FileResponse(frontend_dist / "favicon.svg")

    @app.get("/{path:path}", include_in_schema=False)
    async def frontend_page(path: str):
        if path == "api" or path.startswith("api/"):
            raise HTTPException(status_code=404)
        return FileResponse(frontend_index)

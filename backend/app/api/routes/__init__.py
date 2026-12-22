from fastapi import APIRouter

from app.api.routes import (
    auth,
    users,
    departments,
    categories,
    complaints,
    routing,
    analytics,
    notifications,
    upload,
    ai,
)

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(departments.router)
api_router.include_router(categories.router)
api_router.include_router(complaints.router)
api_router.include_router(routing.router)
api_router.include_router(analytics.router)
api_router.include_router(notifications.router)
api_router.include_router(upload.router)
api_router.include_router(ai.router)

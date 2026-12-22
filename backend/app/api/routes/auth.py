from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import decode_jwt_token
from app.db.base import get_db
from app.models.user import User, UserRole
from app.schemas.user import UserCreate, UserLogin, UserUpdate, UserResponse, Token
from app.services.auth_service import AuthService, get_current_user
from app.services.notification_service import AuditService

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", response_model=Token, status_code=status.HTTP_201_CREATED)
async def register(payload: UserCreate, request: Request, db: AsyncSession = Depends(get_db)):
    # Public self-registration is strictly restricted to Citizen role for security.
    # Staff accounts (officer / department_admin / super_admin) must be provisioned by Super Admin.
    assigned_role = UserRole.CITIZEN
    user = await AuthService.register_user(
        db=db,
        email=payload.email,
        password=payload.password,
        full_name=payload.full_name,
        role=assigned_role,
        department_id=None,
        phone=payload.phone,
        preferred_language=payload.preferred_language,
    )
    await AuditService.log(
        db=db,
        user_id=user.id,
        action="user_registered",
        resource_type="user",
        resource_id=str(user.id),
        new_values={"email": user.email, "role": assigned_role.value},
        ip_address=request.client.host if request.client else None,
        user_agent=request.headers.get("user-agent"),
    )
    await db.commit()
    return AuthService.issue_tokens(user)


@router.post("/login", response_model=Token)
async def login(payload: UserLogin, request: Request, db: AsyncSession = Depends(get_db)):
    user = await AuthService.authenticate_user(db, payload.email, payload.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    await AuditService.log(
        db=db,
        user_id=user.id,
        action="user_login",
        resource_type="user",
        resource_id=str(user.id),
        ip_address=request.client.host if request.client else None,
        user_agent=request.headers.get("user-agent"),
    )
    await db.commit()
    return AuthService.issue_tokens(user)


@router.post("/refresh", response_model=Token)
async def refresh_token(body: dict, db: AsyncSession = Depends(get_db)):
    token = body.get("refresh_token")
    if not token:
        raise HTTPException(status_code=400, detail="refresh_token is required.")
    payload = decode_jwt_token(token)
    if not payload or payload.get("type") != "refresh":
        raise HTTPException(status_code=401, detail="Invalid or expired refresh token.")
    import uuid
    user = await AuthService.get_user_by_id(db, uuid.UUID(str(payload["sub"])))
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="Account unavailable.")
    return AuthService.issue_tokens(user)


@router.get("/profile", response_model=UserResponse)
async def get_profile(current_user: User = Depends(get_current_user)):
    return current_user


@router.put("/profile", response_model=UserResponse)
async def update_profile(
    payload: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if payload.full_name is not None:
        current_user.full_name = payload.full_name.strip()
    if payload.phone is not None:
        current_user.phone = payload.phone.strip()
    if payload.preferred_language is not None:
        current_user.preferred_language = payload.preferred_language.strip()
    if payload.avatar_url is not None:
        current_user.avatar_url = payload.avatar_url.strip()
    await db.commit()
    await db.refresh(current_user)
    return current_user


@router.post("/logout")
async def logout(current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    await AuditService.log(
        db=db,
        user_id=current_user.id,
        action="user_logout",
        resource_type="user",
        resource_id=str(current_user.id),
    )
    await db.commit()
    return {"message": "Logged out successfully."}

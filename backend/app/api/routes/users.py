from math import ceil
from typing import Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy import select, func, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.base import get_db
from app.models.user import User, UserRole
from app.schemas.user import UserCreate, UserUpdate, UserResponse
from app.services.auth_service import AuthService, get_current_user, require_roles
from app.services.notification_service import AuditService

router = APIRouter(prefix="/users", tags=["Users"])


class RoleUpdatePayload(BaseModel):
    role: UserRole
    department_id: Optional[uuid.UUID] = None


def _serialize_user(u: User) -> dict:
    return {
        "id": str(u.id),
        "email": u.email,
        "full_name": u.full_name,
        "role": u.role.value if isinstance(u.role, UserRole) else str(u.role),
        "department_id": str(u.department_id) if u.department_id else None,
        "phone": u.phone,
        "preferred_language": u.preferred_language,
        "avatar_url": u.avatar_url,
        "is_active": u.is_active,
        "is_verified": u.is_verified,
        "last_login": u.last_login.isoformat() if u.last_login else None,
        "created_at": u.created_at.isoformat(),
        "updated_at": u.updated_at.isoformat(),
    }


@router.get("/officers")
async def list_officers(
    department_id: Optional[uuid.UUID] = Query(None),
    current_user: User = Depends(require_roles(UserRole.OFFICER, UserRole.DEPARTMENT_ADMIN, UserRole.SUPER_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    query = select(User).where(User.role == UserRole.OFFICER, User.is_active == True)
    if current_user.role == UserRole.DEPARTMENT_ADMIN:
        query = query.where(User.department_id == current_user.department_id)
    elif department_id:
        query = query.where(User.department_id == department_id)
    result = await db.execute(query.order_by(User.full_name))
    return [_serialize_user(u) for u in result.scalars().all()]


@router.get("")
async def list_users(
    role: Optional[str] = Query(None),
    department_id: Optional[uuid.UUID] = Query(None),
    search: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: User = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.DEPARTMENT_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    query = select(User)
    count_query = select(func.count(User.id))
    filters = []
    if current_user.role == UserRole.DEPARTMENT_ADMIN:
        filters.append(User.department_id == current_user.department_id)
    elif department_id:
        filters.append(User.department_id == department_id)
    if role:
        try:
            filters.append(User.role == UserRole(role))
        except ValueError:
            pass
    if search:
        term = f"%{search.strip()}%"
        filters.append(or_(User.full_name.ilike(term), User.email.ilike(term)))

    if filters:
        query = query.where(*filters)
        count_query = count_query.where(*filters)

    total = int(await db.scalar(count_query) or 0)
    result = await db.execute(
        query.order_by(User.created_at.desc()).offset((page - 1) * page_size).limit(page_size)
    )
    users = result.scalars().all()
    return {
        "data": [_serialize_user(u) for u in users],
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": max(1, ceil(total / page_size)) if total else 1,
    }


@router.get("/{user_id}", response_model=UserResponse)
async def get_user(
    user_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.role not in (UserRole.SUPER_ADMIN, UserRole.DEPARTMENT_ADMIN) and current_user.id != user_id:
        raise HTTPException(status_code=403, detail="Not authorized to view this user.")
    user = await AuthService.get_user_by_id(db, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    if current_user.role == UserRole.DEPARTMENT_ADMIN and user.department_id != current_user.department_id and user.id != current_user.id:
        raise HTTPException(status_code=403, detail="Cannot access users outside your department.")
    return user


@router.post("", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def create_user(
    payload: UserCreate,
    current_user: User = Depends(require_roles(UserRole.SUPER_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    user = await AuthService.register_user(
        db=db,
        email=payload.email,
        password=payload.password,
        full_name=payload.full_name,
        role=payload.role,
        department_id=payload.department_id,
        phone=payload.phone,
        preferred_language=payload.preferred_language,
    )
    await AuditService.log(
        db=db,
        user_id=current_user.id,
        action="user_created_by_admin",
        resource_type="user",
        resource_id=str(user.id),
        new_values={"email": user.email, "role": user.role.value, "department_id": str(user.department_id) if user.department_id else None},
    )
    await db.commit()
    return user


@router.put("/{user_id}", response_model=UserResponse)
async def update_user(
    user_id: uuid.UUID,
    payload: UserUpdate,
    current_user: User = Depends(require_roles(UserRole.SUPER_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    user = await AuthService.get_user_by_id(db, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    for field in ("full_name", "phone", "preferred_language", "avatar_url", "is_active"):
        val = getattr(payload, field)
        if val is not None:
            setattr(user, field, val)
    await AuditService.log(
        db=db,
        user_id=current_user.id,
        action="user_updated",
        resource_type="user",
        resource_id=str(user.id),
        new_values=payload.model_dump(exclude_none=True),
    )
    await db.commit()
    await db.refresh(user)
    return user


@router.patch("/{user_id}/role", response_model=UserResponse)
async def update_user_role(
    user_id: uuid.UUID,
    payload: RoleUpdatePayload,
    current_user: User = Depends(require_roles(UserRole.SUPER_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    user = await AuthService.get_user_by_id(db, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    old_role = user.role.value
    user.role = payload.role
    if payload.department_id is not None:
        user.department_id = payload.department_id
    elif payload.role == UserRole.CITIZEN:
        user.department_id = None
    await AuditService.log(
        db=db,
        user_id=current_user.id,
        action="user_role_updated",
        resource_type="user",
        resource_id=str(user.id),
        old_values={"role": old_role},
        new_values={"role": payload.role.value, "department_id": str(user.department_id) if user.department_id else None},
    )
    await db.commit()
    await db.refresh(user)
    return user


@router.delete("/{user_id}")
async def delete_user(
    user_id: uuid.UUID,
    current_user: User = Depends(require_roles(UserRole.SUPER_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    if user_id == current_user.id:
        raise HTTPException(status_code=400, detail="You cannot deactivate your own account.")
    user = await AuthService.get_user_by_id(db, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    user.is_active = False
    await AuditService.log(
        db=db,
        user_id=current_user.id,
        action="user_deactivated",
        resource_type="user",
        resource_id=str(user.id),
    )
    await db.commit()
    return {"message": "User deactivated successfully."}

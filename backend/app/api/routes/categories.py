from typing import List, Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.base import get_db
from app.models.complaint import ComplaintCategory
from app.models.user import User, UserRole
from app.schemas.category import CategoryCreate, CategoryUpdate, CategoryResponse
from app.services.auth_service import require_roles
from app.services.notification_service import AuditService

router = APIRouter(prefix="/categories", tags=["Categories"])


@router.get("", response_model=List[CategoryResponse])
async def list_categories(
    department_id: Optional[uuid.UUID] = Query(None),
    active_only: bool = Query(False),
    db: AsyncSession = Depends(get_db),
):
    query = select(ComplaintCategory)
    if department_id:
        query = query.where(ComplaintCategory.department_id == department_id)
    if active_only:
        query = query.where(ComplaintCategory.is_active == True)
    result = await db.execute(query.order_by(ComplaintCategory.name))
    return list(result.scalars().all())


@router.get("/department/{department_id}", response_model=List[CategoryResponse])
async def get_categories_by_department(department_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(ComplaintCategory)
        .where(ComplaintCategory.department_id == department_id)
        .order_by(ComplaintCategory.name)
    )
    return list(result.scalars().all())


@router.get("/{category_id}", response_model=CategoryResponse)
async def get_category(category_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    cat = (await db.execute(select(ComplaintCategory).where(ComplaintCategory.id == category_id))).scalars().first()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found.")
    return cat


@router.post("", response_model=CategoryResponse, status_code=status.HTTP_201_CREATED)
async def create_category(
    payload: CategoryCreate,
    current_user: User = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.DEPARTMENT_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    target_dept = (
        current_user.department_id
        if current_user.role == UserRole.DEPARTMENT_ADMIN and current_user.department_id
        else payload.department_id
    )
    exists = await db.scalar(select(ComplaintCategory.id).where(ComplaintCategory.code == payload.code.strip().upper()))
    if exists:
        raise HTTPException(status_code=400, detail="Category code already exists.")
    cat = ComplaintCategory(
        name=payload.name.strip(),
        code=payload.code.strip().upper(),
        description=payload.description,
        department_id=target_dept,
        keywords=payload.keywords or [],
        sla_hours=payload.sla_hours,
        is_active=True,
    )
    db.add(cat)
    await db.flush()
    await AuditService.log(
        db=db,
        user_id=current_user.id,
        action="category_created",
        resource_type="category",
        resource_id=str(cat.id),
        new_values={"name": cat.name, "code": cat.code, "sla_hours": cat.sla_hours},
    )
    await db.commit()
    await db.refresh(cat)
    return cat


@router.put("/{category_id}", response_model=CategoryResponse)
async def update_category(
    category_id: uuid.UUID,
    payload: CategoryUpdate,
    current_user: User = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.DEPARTMENT_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    cat = (await db.execute(select(ComplaintCategory).where(ComplaintCategory.id == category_id))).scalars().first()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found.")
    if current_user.role == UserRole.DEPARTMENT_ADMIN and cat.department_id != current_user.department_id:
        raise HTTPException(status_code=403, detail="Cannot edit categories of another department.")
    for field, val in payload.model_dump(exclude_none=True).items():
        setattr(cat, field, val)
    await AuditService.log(
        db=db,
        user_id=current_user.id,
        action="category_updated",
        resource_type="category",
        resource_id=str(cat.id),
        new_values=payload.model_dump(exclude_none=True),
    )
    await db.commit()
    await db.refresh(cat)
    return cat


@router.delete("/{category_id}")
async def delete_category(
    category_id: uuid.UUID,
    current_user: User = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.DEPARTMENT_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    cat = (await db.execute(select(ComplaintCategory).where(ComplaintCategory.id == category_id))).scalars().first()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found.")
    if current_user.role == UserRole.DEPARTMENT_ADMIN and cat.department_id != current_user.department_id:
        raise HTTPException(status_code=403, detail="Cannot delete categories of another department.")
    cat.is_active = False
    await db.commit()
    return {"message": "Category deactivated."}

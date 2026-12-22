from datetime import datetime, timezone
from typing import List
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.base import get_db
from app.models.complaint import Complaint, ComplaintStatus
from app.models.department import Department
from app.models.user import User, UserRole
from app.schemas.department import DepartmentCreate, DepartmentUpdate, DepartmentResponse
from app.services.auth_service import require_roles
from app.services.notification_service import AuditService

router = APIRouter(prefix="/departments", tags=["Departments"])


@router.get("", response_model=List[DepartmentResponse])
async def list_departments(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Department).order_by(Department.name))
    return list(result.scalars().all())


@router.get("/{department_id}", response_model=DepartmentResponse)
async def get_department(department_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    dept = (await db.execute(select(Department).where(Department.id == department_id))).scalars().first()
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found.")
    return dept


@router.post("", response_model=DepartmentResponse, status_code=status.HTTP_201_CREATED)
async def create_department(
    payload: DepartmentCreate,
    current_user: User = Depends(require_roles(UserRole.SUPER_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    exists = await db.scalar(select(Department.id).where(Department.code == payload.code.strip().upper()))
    if exists:
        raise HTTPException(status_code=400, detail="Department code already exists.")
    dept = Department(
        name=payload.name.strip(),
        code=payload.code.strip().upper(),
        description=payload.description,
        head_officer_id=payload.head_officer_id,
        contact_email=payload.contact_email,
        contact_phone=payload.contact_phone,
        address=payload.address,
        is_active=True,
    )
    db.add(dept)
    await db.flush()
    await AuditService.log(
        db=db,
        user_id=current_user.id,
        action="department_created",
        resource_type="department",
        resource_id=str(dept.id),
        new_values={"name": dept.name, "code": dept.code},
    )
    await db.commit()
    await db.refresh(dept)
    return dept


@router.put("/{department_id}", response_model=DepartmentResponse)
async def update_department(
    department_id: uuid.UUID,
    payload: DepartmentUpdate,
    current_user: User = Depends(require_roles(UserRole.SUPER_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    dept = (await db.execute(select(Department).where(Department.id == department_id))).scalars().first()
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found.")
    for field, val in payload.model_dump(exclude_none=True).items():
        setattr(dept, field, val)
    await AuditService.log(
        db=db,
        user_id=current_user.id,
        action="department_updated",
        resource_type="department",
        resource_id=str(dept.id),
        new_values=payload.model_dump(exclude_none=True),
    )
    await db.commit()
    await db.refresh(dept)
    return dept


@router.delete("/{department_id}")
async def delete_department(
    department_id: uuid.UUID,
    current_user: User = Depends(require_roles(UserRole.SUPER_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    dept = (await db.execute(select(Department).where(Department.id == department_id))).scalars().first()
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found.")
    dept.is_active = False
    await AuditService.log(
        db=db,
        user_id=current_user.id,
        action="department_deactivated",
        resource_type="department",
        resource_id=str(dept.id),
    )
    await db.commit()
    return {"message": "Department deactivated."}


@router.get("/{department_id}/officers")
async def get_department_officers(
    department_id: uuid.UUID,
    current_user: User = Depends(require_roles(UserRole.DEPARTMENT_ADMIN, UserRole.SUPER_ADMIN, UserRole.OFFICER)),
    db: AsyncSession = Depends(get_db),
):
    if current_user.role == UserRole.DEPARTMENT_ADMIN and current_user.department_id != department_id:
        raise HTTPException(status_code=403, detail="Cannot view officers of another department.")
    result = await db.execute(
        select(User).where(User.department_id == department_id, User.role == UserRole.OFFICER, User.is_active == True)
    )
    officers = result.scalars().all()
    now = datetime.now(timezone.utc)
    resolved_set = {ComplaintStatus.RESOLVED, ComplaintStatus.CITIZEN_FEEDBACK}
    out = []
    for o in officers:
        comps = list((await db.execute(select(Complaint).where(Complaint.assigned_officer_id == o.id))).scalars().all())
        resolved_cnt = sum(1 for c in comps if c.status in resolved_set)
        overdue_cnt = sum(
            1 for c in comps
            if c.sla_deadline
            and (c.sla_deadline.replace(tzinfo=timezone.utc) if c.sla_deadline.tzinfo is None else c.sla_deadline) < now
            and c.status not in resolved_set and c.status != ComplaintStatus.REJECTED
        )
        res_hours = []
        for c in comps:
            if c.resolved_at and c.created_at:
                r = c.resolved_at.replace(tzinfo=timezone.utc) if c.resolved_at.tzinfo is None else c.resolved_at
                cr = c.created_at.replace(tzinfo=timezone.utc) if c.created_at.tzinfo is None else c.created_at
                res_hours.append(max(0.0, (r - cr).total_seconds() / 3600.0))
        out.append({
            "id": str(o.id),
            "email": o.email,
            "full_name": o.full_name,
            "role": o.role.value,
            "department_id": str(o.department_id) if o.department_id else None,
            "phone": o.phone,
            "preferred_language": o.preferred_language,
            "is_active": o.is_active,
            "created_at": o.created_at.isoformat(),
            "updated_at": o.updated_at.isoformat(),
            "assigned_count": len(comps),
            "active_count": len(comps) - resolved_cnt,
            "resolved_count": resolved_cnt,
            "overdue_count": overdue_cnt,
            "avg_resolution_hours": round(sum(res_hours) / len(res_hours), 1) if res_hours else 0.0,
        })
    return out


@router.get("/{department_id}/stats")
async def get_department_stats(
    department_id: uuid.UUID,
    current_user: User = Depends(require_roles(UserRole.DEPARTMENT_ADMIN, UserRole.SUPER_ADMIN, UserRole.OFFICER)),
    db: AsyncSession = Depends(get_db),
):
    from app.services.analytics_service import AnalyticsService

    return await AnalyticsService.compute_dashboard(db=db, department_id=department_id)

from typing import List, Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.base import get_db
from app.models.complaint import Complaint, ComplaintCategory, ComplaintHistory, ComplaintStatus
from app.models.department import Department
from app.models.notification import NotificationType
from app.models.routing import RoutingRule
from app.models.user import User, UserRole
from app.schemas.routing import RoutingRuleCreate, RoutingRuleUpdate
from app.services.ai_pipeline import ai_pipeline
from app.services.auth_service import require_roles
from app.services.complaint_service import ComplaintService
from app.services.notification_service import NotificationService, AuditService

router = APIRouter(prefix="/routing", tags=["Routing"])


class CorrectRoutingBody(BaseModel):
    correct_department_id: uuid.UUID
    reason: str = Field(..., min_length=5)


def _serialize_rule(r: RoutingRule) -> dict:
    return {
        "id": str(r.id),
        "category_id": str(r.category_id),
        "department_id": str(r.department_id),
        "priority": r.priority,
        "conditions": r.conditions,
        "is_active": r.is_active,
        "category_name": r.category.name if r.category else None,
        "category_code": r.category.code if r.category else None,
        "department_name": r.department.name if r.department else None,
        "department_code": r.department.code if r.department else None,
        "created_at": r.created_at.isoformat(),
        "updated_at": r.updated_at.isoformat(),
    }


@router.get("/rules")
async def list_rules(
    current_user: User = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.DEPARTMENT_ADMIN, UserRole.OFFICER)),
    db: AsyncSession = Depends(get_db),
):
    rows = (
        await db.execute(
            select(RoutingRule)
            .options(selectinload(RoutingRule.category), selectinload(RoutingRule.department))
            .order_by(RoutingRule.priority.desc())
        )
    ).scalars().all()
    return [_serialize_rule(r) for r in rows]


@router.get("/rules/{rule_id}")
async def get_rule(
    rule_id: uuid.UUID,
    current_user: User = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.DEPARTMENT_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    rule = (
        await db.execute(
            select(RoutingRule)
            .options(selectinload(RoutingRule.category), selectinload(RoutingRule.department))
            .where(RoutingRule.id == rule_id)
        )
    ).scalars().first()
    if not rule:
        raise HTTPException(status_code=404, detail="Routing rule not found.")
    return _serialize_rule(rule)


@router.post("/rules", status_code=status.HTTP_201_CREATED)
async def create_rule(
    payload: RoutingRuleCreate,
    current_user: User = Depends(require_roles(UserRole.SUPER_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    rule = RoutingRule(
        category_id=payload.category_id,
        department_id=payload.department_id,
        priority=payload.priority,
        conditions=payload.conditions,
        is_active=True,
    )
    db.add(rule)
    await db.flush()
    await AuditService.log(
        db=db,
        user_id=current_user.id,
        action="routing_rule_created",
        resource_type="routing_rule",
        resource_id=str(rule.id),
        new_values={"category_id": str(rule.category_id), "department_id": str(rule.department_id), "priority": rule.priority},
    )
    await db.commit()
    loaded = (
        await db.execute(
            select(RoutingRule)
            .options(selectinload(RoutingRule.category), selectinload(RoutingRule.department))
            .where(RoutingRule.id == rule.id)
        )
    ).scalars().first()
    return _serialize_rule(loaded)


@router.put("/rules/{rule_id}")
async def update_rule(
    rule_id: uuid.UUID,
    payload: RoutingRuleUpdate,
    current_user: User = Depends(require_roles(UserRole.SUPER_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    rule = (await db.execute(select(RoutingRule).where(RoutingRule.id == rule_id))).scalars().first()
    if not rule:
        raise HTTPException(status_code=404, detail="Routing rule not found.")
    for field, val in payload.model_dump(exclude_none=True).items():
        setattr(rule, field, val)
    await AuditService.log(
        db=db,
        user_id=current_user.id,
        action="routing_rule_updated",
        resource_type="routing_rule",
        resource_id=str(rule.id),
        new_values=payload.model_dump(exclude_none=True, mode="json"),
    )
    await db.commit()
    loaded = (
        await db.execute(
            select(RoutingRule)
            .options(selectinload(RoutingRule.category), selectinload(RoutingRule.department))
            .where(RoutingRule.id == rule.id)
        )
    ).scalars().first()
    return _serialize_rule(loaded)


@router.delete("/rules/{rule_id}")
async def delete_rule(
    rule_id: uuid.UUID,
    current_user: User = Depends(require_roles(UserRole.SUPER_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    rule = (await db.execute(select(RoutingRule).where(RoutingRule.id == rule_id))).scalars().first()
    if not rule:
        raise HTTPException(status_code=404, detail="Routing rule not found.")
    await db.delete(rule)
    await AuditService.log(
        db=db,
        user_id=current_user.id,
        action="routing_rule_deleted",
        resource_type="routing_rule",
        resource_id=str(rule_id),
    )
    await db.commit()
    return {"message": "Routing rule deleted."}


@router.post("/correct/{complaint_id}")
async def correct_routing(
    complaint_id: uuid.UUID,
    payload: CorrectRoutingBody,
    current_user: User = Depends(require_roles(UserRole.DEPARTMENT_ADMIN, UserRole.SUPER_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    comp = await ComplaintService.get_by_id(db, complaint_id)
    if not comp:
        raise HTTPException(status_code=404, detail="Complaint not found.")
    new_dept = (await db.execute(select(Department).where(Department.id == payload.correct_department_id))).scalars().first()
    if not new_dept:
        raise HTTPException(status_code=404, detail="Target department not found.")

    old_dept_name = comp.department.name if comp.department else "Unassigned"
    old_dept_id = comp.department_id

    await ai_pipeline.routing_engine.correct_routing(
        db=db,
        complaint_id=complaint_id,
        correct_department_id=new_dept.id,
        corrected_by=current_user.id,
        reason=payload.reason.strip(),
    )
    # Clear previous officer assignment if moved across departments
    if old_dept_id != new_dept.id:
        comp.assigned_officer_id = None
        comp.status = ComplaintStatus.REASSIGNED

    db.add(
        ComplaintHistory(
            complaint_id=comp.id,
            changed_by=current_user.id,
            field_changed="department_id",
            old_value=old_dept_name,
            new_value=new_dept.name,
            action="routing_corrected",
            notes=f"Routing corrected from '{old_dept_name}' to '{new_dept.name}' by {current_user.full_name}. Reason: {payload.reason.strip()}",
        )
    )
    await NotificationService.notify_department_admins(
        db=db,
        department_id=new_dept.id,
        title=f"Re-routed Complaint: {comp.tracking_id}",
        message=f"Transferred from {old_dept_name}. Reason: {payload.reason.strip()}",
        type=NotificationType.WARNING,
        related_complaint_id=comp.id,
    )
    await NotificationService.create(
        db=db,
        user_id=comp.citizen_id,
        title=f"Department Updated: {comp.tracking_id}",
        message=f"Your complaint has been re-routed to {new_dept.name} for accurate resolution.",
        type=NotificationType.INFO,
        related_complaint_id=comp.id,
    )
    await AuditService.log(
        db=db,
        user_id=current_user.id,
        action="routing_corrected",
        resource_type="complaint",
        resource_id=str(comp.id),
        old_values={"department_id": str(old_dept_id) if old_dept_id else None, "department_name": old_dept_name},
        new_values={"department_id": str(new_dept.id), "department_name": new_dept.name, "reason": payload.reason.strip()},
    )
    await db.commit()
    db.expire_all()
    return ComplaintService.serialize_complaint(await ComplaintService.get_by_id(db, complaint_id))


@router.get("/stats")
async def get_routing_stats(
    current_user: User = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.DEPARTMENT_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    return await ai_pipeline.routing_engine.get_routing_stats(db)

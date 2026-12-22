import csv
import io
import json
from datetime import datetime
from typing import Optional
import uuid

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.base import get_db
from app.models.audit import AuditLog
from app.models.user import User, UserRole
from app.services.analytics_service import AnalyticsService
from app.services.auth_service import require_roles

router = APIRouter(prefix="/analytics", tags=["Analytics"])


def _parse_date(val: Optional[str]) -> Optional[datetime]:
    if not val:
        return None
    try:
        return datetime.fromisoformat(val.replace("Z", "+00:00"))
    except ValueError:
        return None


@router.get("/dashboard")
async def get_dashboard(
    department_id: Optional[uuid.UUID] = Query(None),
    category_id: Optional[uuid.UUID] = Query(None),
    priority: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    ward: Optional[str] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    current_user: User = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.DEPARTMENT_ADMIN, UserRole.OFFICER)),
    db: AsyncSession = Depends(get_db),
):
    scoped_dept = (
        current_user.department_id
        if current_user.role == UserRole.DEPARTMENT_ADMIN and current_user.department_id
        else department_id
    )
    return await AnalyticsService.compute_dashboard(
        db=db,
        department_id=scoped_dept,
        category_id=category_id,
        priority=priority,
        status=status,
        ward=ward,
        date_from=_parse_date(date_from),
        date_to=_parse_date(date_to),
    )


@router.get("/department-performance")
async def get_department_performance(
    department_id: Optional[uuid.UUID] = Query(None),
    current_user: User = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.DEPARTMENT_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    data = await AnalyticsService.compute_dashboard(db=db, department_id=department_id)
    return data["department_performance"]


@router.get("/category-distribution")
async def get_category_distribution(
    department_id: Optional[uuid.UUID] = Query(None),
    current_user: User = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.DEPARTMENT_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    data = await AnalyticsService.compute_dashboard(db=db, department_id=department_id)
    return data["category_distribution"]


@router.get("/monthly-trends")
async def get_monthly_trends(
    department_id: Optional[uuid.UUID] = Query(None),
    current_user: User = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.DEPARTMENT_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    data = await AnalyticsService.compute_dashboard(db=db, department_id=department_id)
    return data["monthly_trends"]


@router.get("/duplicates")
async def get_duplicate_stats(
    current_user: User = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.DEPARTMENT_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    data = await AnalyticsService.compute_dashboard(db=db)
    return data["duplicate_stats"]


@router.get("/routing")
async def get_routing_analytics(
    current_user: User = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.DEPARTMENT_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    data = await AnalyticsService.compute_dashboard(db=db)
    return data["routing_stats"]


@router.get("/sla-compliance")
async def get_sla_compliance(
    department_id: Optional[uuid.UUID] = Query(None),
    current_user: User = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.DEPARTMENT_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    data = await AnalyticsService.compute_dashboard(db=db, department_id=department_id)
    return data["sla_compliance"]


@router.get("/insights")
async def get_ai_insights(
    department_id: Optional[uuid.UUID] = Query(None),
    current_user: User = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.DEPARTMENT_ADMIN, UserRole.OFFICER)),
    db: AsyncSession = Depends(get_db),
):
    scoped_dept = (
        current_user.department_id
        if current_user.role == UserRole.DEPARTMENT_ADMIN and current_user.department_id
        else department_id
    )
    return await AnalyticsService.generate_ai_insights(db=db, department_id=scoped_dept)


@router.get("/audit-logs")
async def get_audit_logs(
    action: Optional[str] = Query(None),
    resource_type: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    current_user: User = Depends(require_roles(UserRole.SUPER_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    filters = []
    if action:
        filters.append(AuditLog.action.ilike(f"%{action.strip()}%"))
    if resource_type:
        filters.append(AuditLog.resource_type == resource_type.strip())
    total = int(await db.scalar(select(func.count(AuditLog.id)).where(*filters) if filters else select(func.count(AuditLog.id))) or 0)
    q = select(AuditLog).options(selectinload(AuditLog.user))
    if filters:
        q = q.where(*filters)
    rows = (
        await db.execute(q.order_by(AuditLog.created_at.desc()).offset((page - 1) * page_size).limit(page_size))
    ).scalars().all()
    return {
        "data": [
            {
                "id": str(r.id),
                "user_id": str(r.user_id) if r.user_id else None,
                "action": r.action,
                "resource_type": r.resource_type,
                "resource_id": r.resource_id,
                "old_values": r.old_values,
                "new_values": r.new_values,
                "ip_address": r.ip_address,
                "user_agent": r.user_agent,
                "created_at": r.created_at.isoformat(),
                "user": {
                    "id": str(r.user.id),
                    "full_name": r.user.full_name,
                    "email": r.user.email,
                    "role": r.user.role.value,
                } if r.user else None,
            }
            for r in rows
        ],
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": max(1, (total + page_size - 1) // page_size) if total else 1,
    }


@router.get("/export/{report_type}")
async def export_report(
    report_type: str,
    department_id: Optional[uuid.UUID] = Query(None),
    priority: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    ward: Optional[str] = Query(None),
    current_user: User = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.DEPARTMENT_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    complaints = await AnalyticsService.fetch_filtered_complaints(
        db=db, department_id=department_id, priority=priority, status=status, ward=ward
    )
    if report_type.lower() == "json":
        summary = await AnalyticsService.compute_dashboard(db=db, department_id=department_id, priority=priority, status=status, ward=ward)
        body = json.dumps(summary, indent=2)
        return StreamingResponse(
            io.BytesIO(body.encode("utf-8")),
            media_type="application/json",
            headers={"Content-Disposition": "attachment; filename=janmitra_report.json"},
        )

    # Default CSV report
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Tracking ID", "Title", "Language", "Category", "Department",
        "Priority", "Status", "Ward", "Routing Confidence", "Routing Corrected",
        "Duplicate Cluster", "Created At", "SLA Deadline", "Resolved At",
    ])
    for c in complaints:
        writer.writerow([
            c.tracking_id,
            c.title,
            c.language,
            c.category.name if c.category else "",
            c.department.name if c.department else "",
            c.priority.value,
            c.status.value,
            c.ward or "",
            c.routing_confidence if c.routing_confidence is not None else "",
            "Yes" if c.routing_corrected_by else "No",
            str(c.cluster_id) if c.cluster_id else "",
            c.created_at.isoformat(),
            c.sla_deadline.isoformat() if c.sla_deadline else "",
            c.resolved_at.isoformat() if c.resolved_at else "",
        ])
    return StreamingResponse(
        io.BytesIO(output.getvalue().encode("utf-8")),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=janmitra_complaints_report.csv"},
    )

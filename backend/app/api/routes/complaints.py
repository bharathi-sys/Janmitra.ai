from datetime import datetime, timezone
from math import ceil
from pathlib import Path
from typing import Optional, List
import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from pydantic import BaseModel, Field
from sqlalchemy import select, func, or_, and_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.db.base import get_db
from app.models.complaint import (
    Complaint,
    ComplaintCategory,
    ComplaintCluster,
    ComplaintHistory,
    ComplaintPriority,
    ComplaintStatus,
    Feedback,
    ResolutionEvidence,
)
from app.models.notification import NotificationType
from app.models.user import User, UserRole
from app.services.ai_pipeline import ai_pipeline
from app.services.auth_service import get_current_user, require_roles
from app.services.complaint_service import ComplaintService
from app.services.notification_service import NotificationService, AuditService

router = APIRouter(prefix="/complaints", tags=["Complaints"])


class ComplaintSubmitPayload(BaseModel):
    title: str = Field(..., min_length=4, max_length=500)
    description: str = Field(..., min_length=8)
    original_description: Optional[str] = None
    language: Optional[str] = None
    category_id: Optional[uuid.UUID] = None
    location_address: Optional[str] = None
    latitude: Optional[float] = Field(None, ge=-90, le=90)
    longitude: Optional[float] = Field(None, ge=-180, le=180)
    ward: Optional[str] = None
    zone: Optional[str] = None
    image_urls: Optional[List[str]] = []


class ComplaintEditPayload(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    location_address: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    ward: Optional[str] = None
    zone: Optional[str] = None
    priority: Optional[ComplaintPriority] = None


class StatusPayload(BaseModel):
    status: ComplaintStatus
    notes: Optional[str] = None


class AssignPayload(BaseModel):
    officer_id: uuid.UUID
    notes: Optional[str] = None


class ReassignPayload(BaseModel):
    officer_id: uuid.UUID
    reason: str = Field(..., min_length=5)
    notes: Optional[str] = None


class ReassignmentRequestPayload(BaseModel):
    reason: str = Field(..., min_length=8)


class NotePayload(BaseModel):
    notes: str = Field(..., min_length=1)
    action: str = "note_added"


class FeedbackPayload(BaseModel):
    rating: int = Field(..., ge=1, le=5)
    comments: Optional[str] = None


class ReopenPayload(BaseModel):
    reason: str = Field(..., min_length=5)


def _check_access(complaint: Complaint, user: User) -> None:
    if user.role == UserRole.SUPER_ADMIN:
        return
    if user.role == UserRole.CITIZEN and complaint.citizen_id != user.id:
        raise HTTPException(status_code=403, detail="Citizens can only access their own complaints.")
    if user.role == UserRole.DEPARTMENT_ADMIN and complaint.department_id != user.department_id:
        raise HTTPException(status_code=403, detail="Access restricted to your department's complaints.")
    if user.role == UserRole.OFFICER:
        if complaint.assigned_officer_id != user.id and complaint.department_id != user.department_id:
            raise HTTPException(status_code=403, detail="Access restricted to your assigned or department complaints.")


@router.get("/track/{tracking_id}")
async def track_complaint_public(tracking_id: str, db: AsyncSession = Depends(get_db)):
    """Public-safe tracking endpoint (masks citizen email and phone)."""
    comp = await ComplaintService.get_by_tracking_id(db, tracking_id)
    if not comp:
        raise HTTPException(status_code=404, detail=f"No complaint found with tracking ID '{tracking_id}'.")
    return ComplaintService.serialize_complaint(comp, include_citizen_contact=False)


@router.get("/clusters")
async def list_duplicate_clusters(
    current_user: User = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.DEPARTMENT_ADMIN, UserRole.OFFICER)),
    db: AsyncSession = Depends(get_db),
):
    query = select(ComplaintCluster).options(
        selectinload(ComplaintCluster.category),
        selectinload(ComplaintCluster.department),
        selectinload(ComplaintCluster.representative_complaint),
        selectinload(ComplaintCluster.complaints).selectinload(Complaint.department),
    )
    if current_user.role in (UserRole.DEPARTMENT_ADMIN, UserRole.OFFICER) and current_user.department_id:
        query = query.where(ComplaintCluster.department_id == current_user.department_id)
    clusters = (await db.execute(query.order_by(ComplaintCluster.complaint_count.desc()))).scalars().all()
    out = []
    for cl in clusters:
        out.append({
            "id": str(cl.id),
            "representative_complaint_id": str(cl.representative_complaint_id),
            "representative_tracking_id": cl.representative_complaint.tracking_id if cl.representative_complaint else None,
            "representative_title": cl.representative_complaint.title if cl.representative_complaint else None,
            "category_id": str(cl.category_id),
            "category_name": cl.category.name if cl.category else "Unknown",
            "department_id": str(cl.department_id) if cl.department_id else None,
            "department_name": cl.department.name if cl.department else "Unassigned",
            "complaint_count": cl.complaint_count,
            "location_cluster": cl.location_cluster,
            "summary": cl.summary,
            "created_at": cl.created_at.isoformat(),
            "updated_at": cl.updated_at.isoformat(),
            "complaints": [
                {
                    "id": str(c.id),
                    "tracking_id": c.tracking_id,
                    "title": c.title,
                    "status": c.status.value,
                    "priority": c.priority.value,
                    "ward": c.ward,
                    "similarity_score": c.similarity_score,
                    "duplicate_confirmed": c.duplicate_confirmed,
                    "created_at": c.created_at.isoformat(),
                }
                for c in (cl.complaints or [])
            ],
        })
    return out


@router.get("")
async def list_complaints(
    status_filter: Optional[str] = Query(None, alias="status"),
    priority: Optional[str] = Query(None),
    department_id: Optional[uuid.UUID] = Query(None),
    category_id: Optional[uuid.UUID] = Query(None),
    assigned_officer_id: Optional[uuid.UUID] = Query(None),
    ward: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    overdue: Optional[bool] = Query(None),
    routing_corrected: Optional[bool] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    filters = []
    # Role-based scoping
    if current_user.role == UserRole.CITIZEN:
        filters.append(Complaint.citizen_id == current_user.id)
    elif current_user.role == UserRole.OFFICER:
        if assigned_officer_id == current_user.id:
            filters.append(Complaint.assigned_officer_id == current_user.id)
        else:
            filters.append(
                or_(
                    Complaint.assigned_officer_id == current_user.id,
                    Complaint.department_id == current_user.department_id,
                )
            )
    elif current_user.role == UserRole.DEPARTMENT_ADMIN:
        filters.append(Complaint.department_id == current_user.department_id)
    elif department_id:
        filters.append(Complaint.department_id == department_id)

    if status_filter:
        statuses = [s.strip().lower() for s in status_filter.split(",") if s.strip()]
        valid_statuses = []
        for s in statuses:
            try:
                valid_statuses.append(ComplaintStatus(s))
            except ValueError:
                pass
        if valid_statuses:
            filters.append(Complaint.status.in_(valid_statuses))

    if priority:
        try:
            filters.append(Complaint.priority == ComplaintPriority(priority.lower()))
        except ValueError:
            pass

    if category_id:
        filters.append(Complaint.category_id == category_id)

    if assigned_officer_id and current_user.role != UserRole.OFFICER:
        filters.append(Complaint.assigned_officer_id == assigned_officer_id)

    if ward:
        filters.append(Complaint.ward.ilike(f"%{ward.strip()}%"))

    if search:
        term = f"%{search.strip()}%"
        filters.append(
            or_(
                Complaint.tracking_id.ilike(term),
                Complaint.title.ilike(term),
                Complaint.description.ilike(term),
                Complaint.translated_description.ilike(term),
                Complaint.ward.ilike(term),
                Complaint.location_address.ilike(term),
            )
        )

    if overdue is True:
        now = datetime.now(timezone.utc)
        filters.append(
            and_(
                Complaint.sla_deadline.is_not(None),
                Complaint.sla_deadline < now,
                Complaint.status.notin_(
                    [ComplaintStatus.RESOLVED, ComplaintStatus.CITIZEN_FEEDBACK, ComplaintStatus.REJECTED]
                ),
            )
        )

    if routing_corrected is True:
        filters.append(Complaint.routing_corrected_by.is_not(None))

    count_q = select(func.count(Complaint.id))
    data_q = select(Complaint).options(*ComplaintService.eager_options())
    if filters:
        count_q = count_q.where(*filters)
        data_q = data_q.where(*filters)

    total = int(await db.scalar(count_q) or 0)
    rows = (
        await db.execute(
            data_q.order_by(Complaint.created_at.desc()).offset((page - 1) * page_size).limit(page_size)
        )
    ).scalars().all()

    include_contact = current_user.role != UserRole.CITIZEN
    return {
        "data": [ComplaintService.serialize_complaint(c, include_citizen_contact=include_contact or c.citizen_id == current_user.id) for c in rows],
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": max(1, ceil(total / page_size)) if total else 1,
    }


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_complaint(
    payload: ComplaintSubmitPayload,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    complaint, ai_out = await ComplaintService.create_complaint(
        db=db,
        citizen=current_user,
        title=payload.title,
        description=payload.original_description or payload.description,
        language=payload.language,
        category_id=payload.category_id,
        location_address=payload.location_address,
        latitude=payload.latitude,
        longitude=payload.longitude,
        ward=payload.ward,
        zone=payload.zone,
        image_urls=payload.image_urls or [],
        run_ai=True,
    )
    data = ComplaintService.serialize_complaint(complaint)
    data["duplicate_matches"] = [
        {
            "complaint_id": str(m.complaint_id),
            "tracking_id": m.tracking_id,
            "title": m.title,
            "similarity_score": m.similarity_score,
            "semantic_score": m.semantic_score,
            "ward": m.ward,
            "distance_km": m.distance_km,
            "status": m.status,
            "created_at": m.created_at,
        }
        for m in (ai_out.duplicates if ai_out else [])
    ]
    return data


@router.get("/{complaint_id}")
async def get_complaint(
    complaint_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    comp = await ComplaintService.get_by_id(db, complaint_id)
    if not comp:
        raise HTTPException(status_code=404, detail="Complaint not found.")
    _check_access(comp, current_user)
    return ComplaintService.serialize_complaint(comp)


@router.put("/{complaint_id}")
async def update_complaint(
    complaint_id: uuid.UUID,
    payload: ComplaintEditPayload,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    comp = await ComplaintService.get_by_id(db, complaint_id)
    if not comp:
        raise HTTPException(status_code=404, detail="Complaint not found.")
    _check_access(comp, current_user)
    if current_user.role == UserRole.CITIZEN and comp.status not in (
        ComplaintStatus.SUBMITTED,
        ComplaintStatus.CLASSIFIED,
    ):
        raise HTTPException(status_code=400, detail="Complaints under active processing cannot be edited.")

    for field, val in payload.model_dump(exclude_none=True).items():
        if field == "priority" and current_user.role == UserRole.CITIZEN:
            continue
        setattr(comp, field, val)
    await AuditService.log(
        db=db,
        user_id=current_user.id,
        action="complaint_updated",
        resource_type="complaint",
        resource_id=str(comp.id),
        new_values=payload.model_dump(exclude_none=True),
    )
    await db.commit()
    return ComplaintService.serialize_complaint(await ComplaintService.get_by_id(db, comp.id))


@router.patch("/{complaint_id}/status")
async def update_complaint_status(
    complaint_id: uuid.UUID,
    payload: StatusPayload,
    current_user: User = Depends(require_roles(UserRole.OFFICER, UserRole.DEPARTMENT_ADMIN, UserRole.SUPER_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    comp = await ComplaintService.get_by_id(db, complaint_id)
    if not comp:
        raise HTTPException(status_code=404, detail="Complaint not found.")
    _check_access(comp, current_user)
    updated = await ComplaintService.update_status(db, comp, current_user, payload.status, payload.notes)
    return ComplaintService.serialize_complaint(updated)


@router.post("/{complaint_id}/assign")
async def assign_complaint(
    complaint_id: uuid.UUID,
    payload: AssignPayload,
    current_user: User = Depends(require_roles(UserRole.DEPARTMENT_ADMIN, UserRole.SUPER_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    comp = await ComplaintService.get_by_id(db, complaint_id)
    if not comp:
        raise HTTPException(status_code=404, detail="Complaint not found.")
    _check_access(comp, current_user)
    officer = (await db.execute(select(User).where(User.id == payload.officer_id))).scalars().first()
    if not officer or officer.role not in (UserRole.OFFICER, UserRole.DEPARTMENT_ADMIN):
        raise HTTPException(status_code=400, detail="Selected user is not a valid officer.")
    updated = await ComplaintService.assign_officer(db, comp, officer, current_user, notes=payload.notes)
    return ComplaintService.serialize_complaint(updated)


@router.post("/{complaint_id}/reassign")
async def reassign_complaint(
    complaint_id: uuid.UUID,
    payload: ReassignPayload,
    current_user: User = Depends(require_roles(UserRole.DEPARTMENT_ADMIN, UserRole.SUPER_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    comp = await ComplaintService.get_by_id(db, complaint_id)
    if not comp:
        raise HTTPException(status_code=404, detail="Complaint not found.")
    _check_access(comp, current_user)
    officer = (await db.execute(select(User).where(User.id == payload.officer_id))).scalars().first()
    if not officer or officer.role not in (UserRole.OFFICER, UserRole.DEPARTMENT_ADMIN):
        raise HTTPException(status_code=400, detail="Selected user is not a valid officer.")
    updated = await ComplaintService.assign_officer(
        db, comp, officer, current_user, notes=payload.notes, is_reassignment=True, reason=payload.reason
    )
    return ComplaintService.serialize_complaint(updated)


@router.post("/{complaint_id}/request-reassignment")
async def request_reassignment(
    complaint_id: uuid.UUID,
    payload: ReassignmentRequestPayload,
    current_user: User = Depends(require_roles(UserRole.OFFICER)),
    db: AsyncSession = Depends(get_db),
):
    comp = await ComplaintService.get_by_id(db, complaint_id)
    if not comp:
        raise HTTPException(status_code=404, detail="Complaint not found.")
    _check_access(comp, current_user)
    comp.reassignment_requested = True
    comp.reassignment_reason = payload.reason.strip()
    db.add(
        ComplaintHistory(
            complaint_id=comp.id,
            changed_by=current_user.id,
            field_changed="reassignment_requested",
            old_value="false",
            new_value="true",
            action="reassignment_requested",
            notes=f"Officer {current_user.full_name} requested reassignment: {payload.reason.strip()}",
        )
    )
    if comp.department_id:
        await NotificationService.notify_department_admins(
            db=db,
            department_id=comp.department_id,
            title=f"Reassignment Requested: {comp.tracking_id}",
            message=f"{current_user.full_name} requested reassignment. Justification: {payload.reason.strip()}",
            type=NotificationType.WARNING,
            related_complaint_id=comp.id,
        )
    await db.commit()
    return ComplaintService.serialize_complaint(await ComplaintService.get_by_id(db, comp.id))


@router.post("/{complaint_id}/notes")
async def add_note(
    complaint_id: uuid.UUID,
    payload: NotePayload,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    comp = await ComplaintService.get_by_id(db, complaint_id)
    if not comp:
        raise HTTPException(status_code=404, detail="Complaint not found.")
    _check_access(comp, current_user)
    entry = ComplaintHistory(
        complaint_id=comp.id,
        changed_by=current_user.id,
        field_changed="notes",
        old_value=None,
        new_value=payload.notes.strip(),
        action=payload.action,
        notes=payload.notes.strip(),
    )
    db.add(entry)
    await db.commit()
    await db.refresh(entry)
    return {
        "id": str(entry.id),
        "complaint_id": str(entry.complaint_id),
        "changed_by": str(entry.changed_by),
        "field_changed": entry.field_changed,
        "new_value": entry.new_value,
        "action": entry.action,
        "notes": entry.notes,
        "created_at": entry.created_at.isoformat(),
        "changed_by_user": {"id": str(current_user.id), "full_name": current_user.full_name, "role": current_user.role.value},
    }


@router.post("/{complaint_id}/evidence")
async def add_resolution_evidence(
    complaint_id: uuid.UUID,
    file: UploadFile = File(...),
    description: Optional[str] = Form(None),
    current_user: User = Depends(require_roles(UserRole.OFFICER, UserRole.DEPARTMENT_ADMIN, UserRole.SUPER_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    comp = await ComplaintService.get_by_id(db, complaint_id)
    if not comp:
        raise HTTPException(status_code=404, detail="Complaint not found.")
    _check_access(comp, current_user)

    from app.api.routes.upload import _save_validated_file, ALLOWED_DOC_EXT
    saved = await _save_validated_file(file, settings.ALLOWED_DOCUMENT_TYPES, ALLOWED_DOC_EXT, "evidence")

    evidence = ResolutionEvidence(
        complaint_id=comp.id,
        uploaded_by=current_user.id,
        file_url=saved["url"],
        file_type=saved["content_type"],
        description=description,
    )
    db.add(evidence)
    db.add(
        ComplaintHistory(
            complaint_id=comp.id,
            changed_by=current_user.id,
            field_changed="evidence",
            new_value=saved["url"],
            action="evidence_uploaded",
            notes=description or "Resolution evidence uploaded.",
        )
    )
    await db.commit()
    await db.refresh(evidence)
    return {
        "id": str(evidence.id),
        "complaint_id": str(evidence.complaint_id),
        "uploaded_by": str(evidence.uploaded_by),
        "file_url": evidence.file_url,
        "file_type": evidence.file_type,
        "description": evidence.description,
        "created_at": evidence.created_at.isoformat(),
    }


@router.get("/{complaint_id}/history")
async def get_history(
    complaint_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    comp = await ComplaintService.get_by_id(db, complaint_id)
    if not comp:
        raise HTTPException(status_code=404, detail="Complaint not found.")
    _check_access(comp, current_user)
    return ComplaintService.serialize_complaint(comp)["history"]


@router.get("/{complaint_id}/duplicates")
async def get_duplicates(
    complaint_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    comp = await ComplaintService.get_by_id(db, complaint_id)
    if not comp:
        raise HTTPException(status_code=404, detail="Complaint not found.")
    _check_access(comp, current_user)
    corpus = f"{comp.title}. {comp.translated_description or comp.description}"
    matches = await ai_pipeline.duplicate_detector.find_duplicates(
        db=db,
        text=corpus,
        category_id=comp.category_id,
        latitude=comp.latitude,
        longitude=comp.longitude,
        ward=comp.ward,
        exclude_complaint_id=comp.id,
        query_embedding=comp.embedding,
        limit=10,
    )
    return [
        {
            "id": str(m.complaint_id),
            "complaint_id": str(m.complaint_id),
            "tracking_id": m.tracking_id,
            "title": m.title,
            "description": m.description,
            "similarity_score": m.similarity_score,
            "semantic_score": m.semantic_score,
            "category_name": m.category,
            "department_name": m.department,
            "location_address": m.location,
            "ward": m.ward,
            "distance_km": m.distance_km,
            "created_at": m.created_at,
            "status": m.status,
            "cluster_id": str(m.cluster_id) if m.cluster_id else None,
        }
        for m in matches
    ]


@router.post("/{complaint_id}/duplicates/{duplicate_id}/confirm")
async def confirm_duplicate(
    complaint_id: uuid.UUID,
    duplicate_id: uuid.UUID,
    current_user: User = Depends(require_roles(UserRole.OFFICER, UserRole.DEPARTMENT_ADMIN, UserRole.SUPER_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    comp = await ComplaintService.get_by_id(db, complaint_id)
    dup = await ComplaintService.get_by_id(db, duplicate_id)
    if not comp or not dup:
        raise HTTPException(status_code=404, detail="Complaint not found.")
    comp.duplicate_of = dup.id
    comp.duplicate_confirmed = True
    if not dup.cluster_id:
        cluster = await ai_pipeline.duplicate_detector.create_or_update_cluster(
            db=db,
            representative_complaint_id=dup.id,
            category_id=dup.category_id,
            department_id=dup.department_id,
            ward=dup.ward or comp.ward or "General",
        )
        dup.cluster_id = cluster.id
        comp.cluster_id = cluster.id
        cluster.complaint_count = max(cluster.complaint_count, 2)
    else:
        comp.cluster_id = dup.cluster_id
        cluster = (await db.execute(select(ComplaintCluster).where(ComplaintCluster.id == dup.cluster_id))).scalars().first()
        if cluster:
            cluster.complaint_count += 1
    db.add(
        ComplaintHistory(
            complaint_id=comp.id,
            changed_by=current_user.id,
            field_changed="duplicate_confirmed",
            new_value=dup.tracking_id,
            action="duplicate_confirmed",
            notes=f"Confirmed as duplicate of {dup.tracking_id} (individual record preserved).",
        )
    )
    await db.commit()
    return {"message": f"Confirmed duplicate grouping with {dup.tracking_id}.", "cluster_id": str(comp.cluster_id)}


@router.post("/{complaint_id}/duplicates/{duplicate_id}/reject")
async def reject_duplicate(
    complaint_id: uuid.UUID,
    duplicate_id: uuid.UUID,
    current_user: User = Depends(require_roles(UserRole.OFFICER, UserRole.DEPARTMENT_ADMIN, UserRole.SUPER_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    comp = await ComplaintService.get_by_id(db, complaint_id)
    if not comp:
        raise HTTPException(status_code=404, detail="Complaint not found.")
    comp.duplicate_confirmed = False
    if comp.duplicate_of == duplicate_id:
        comp.duplicate_of = None
    db.add(
        ComplaintHistory(
            complaint_id=comp.id,
            changed_by=current_user.id,
            field_changed="duplicate_confirmed",
            new_value="false",
            action="duplicate_rejected",
            notes="Duplicate suggestion rejected by official — treated as unique grievance.",
        )
    )
    await db.commit()
    return {"message": "Duplicate suggestion rejected."}


@router.post("/{complaint_id}/feedback")
async def submit_feedback(
    complaint_id: uuid.UUID,
    payload: FeedbackPayload,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    comp = await ComplaintService.get_by_id(db, complaint_id)
    if not comp:
        raise HTTPException(status_code=404, detail="Complaint not found.")
    if comp.citizen_id != current_user.id and current_user.role != UserRole.SUPER_ADMIN:
        raise HTTPException(status_code=403, detail="Only the submitting citizen can give feedback.")
    if comp.status not in (ComplaintStatus.RESOLVED, ComplaintStatus.CITIZEN_FEEDBACK):
        raise HTTPException(status_code=400, detail="Feedback can only be submitted after resolution.")

    existing = (await db.execute(select(Feedback).where(Feedback.complaint_id == comp.id))).scalars().first()
    if existing:
        existing.rating = payload.rating
        existing.comments = payload.comments
        fb = existing
    else:
        fb = Feedback(
            complaint_id=comp.id,
            citizen_id=current_user.id,
            rating=payload.rating,
            comments=payload.comments,
        )
        db.add(fb)

    comp.status = ComplaintStatus.CITIZEN_FEEDBACK
    db.add(
        ComplaintHistory(
            complaint_id=comp.id,
            changed_by=current_user.id,
            field_changed="feedback",
            new_value=f"{payload.rating}/5",
            action="feedback_submitted",
            notes=payload.comments or f"Citizen rated resolution {payload.rating}/5 stars.",
        )
    )
    await db.commit()
    await db.refresh(fb)
    return {
        "id": str(fb.id),
        "complaint_id": str(fb.complaint_id),
        "citizen_id": str(fb.citizen_id),
        "rating": fb.rating,
        "comments": fb.comments,
        "created_at": fb.created_at.isoformat(),
    }


@router.post("/{complaint_id}/reopen")
async def reopen_complaint(
    complaint_id: uuid.UUID,
    payload: ReopenPayload,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    comp = await ComplaintService.get_by_id(db, complaint_id)
    if not comp:
        raise HTTPException(status_code=404, detail="Complaint not found.")
    if comp.citizen_id != current_user.id and current_user.role not in (UserRole.DEPARTMENT_ADMIN, UserRole.SUPER_ADMIN):
        raise HTTPException(status_code=403, detail="Not authorized to reopen this complaint.")
    if comp.status not in (ComplaintStatus.RESOLVED, ComplaintStatus.CITIZEN_FEEDBACK, ComplaintStatus.REJECTED):
        raise HTTPException(status_code=400, detail="Only resolved or rejected complaints can be reopened.")
    updated = await ComplaintService.update_status(
        db, comp, current_user, ComplaintStatus.REOPENED, f"Reopened: {payload.reason.strip()}"
    )
    return ComplaintService.serialize_complaint(updated)

from datetime import datetime, timedelta, timezone
import random
import string
from typing import Optional, List, Dict, Any
import uuid

from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.complaint import (
    Complaint,
    ComplaintCategory,
    ComplaintHistory,
    ComplaintStatus,
    ComplaintPriority,
    Assignment,
    ResolutionEvidence,
    Feedback,
    ComplaintCluster,
)
from app.models.notification import NotificationType
from app.models.user import User, UserRole
from app.services.ai_pipeline import ai_pipeline, AIPipelineOutput
from app.services.notification_service import NotificationService, AuditService


def generate_tracking_id() -> str:
    year = datetime.now(timezone.utc).year
    suffix = "".join(random.choices(string.ascii_uppercase + string.digits, k=6))
    return f"JM-{year}-{suffix}"


def _priority_enum(value: str) -> ComplaintPriority:
    try:
        return ComplaintPriority(value.lower())
    except ValueError:
        return ComplaintPriority.MEDIUM


class ComplaintService:
    @staticmethod
    def eager_options():
        return (
            selectinload(Complaint.citizen),
            selectinload(Complaint.category),
            selectinload(Complaint.department),
            selectinload(Complaint.assigned_officer),
            selectinload(Complaint.original_predicted_department),
            selectinload(Complaint.history).selectinload(ComplaintHistory.changed_by_user),
            selectinload(Complaint.evidence).selectinload(ResolutionEvidence.uploaded_by_user),
            selectinload(Complaint.feedback),
            selectinload(Complaint.cluster),
        )

    @staticmethod
    async def get_by_id(db: AsyncSession, complaint_id: uuid.UUID) -> Optional[Complaint]:
        result = await db.execute(
            select(Complaint)
            .options(*ComplaintService.eager_options())
            .where(Complaint.id == complaint_id)
            .execution_options(populate_existing=True)
        )
        return result.scalars().first()

    @staticmethod
    async def get_by_tracking_id(db: AsyncSession, tracking_id: str) -> Optional[Complaint]:
        result = await db.execute(
            select(Complaint)
            .options(*ComplaintService.eager_options())
            .where(Complaint.tracking_id == tracking_id.strip().upper())
        )
        return result.scalars().first()

    @staticmethod
    async def create_complaint(
        db: AsyncSession,
        citizen: User,
        title: str,
        description: str,
        language: Optional[str] = None,
        category_id: Optional[uuid.UUID] = None,
        location_address: Optional[str] = None,
        latitude: Optional[float] = None,
        longitude: Optional[float] = None,
        ward: Optional[str] = None,
        zone: Optional[str] = None,
        image_urls: Optional[List[str]] = None,
        run_ai: bool = True,
    ) -> tuple[Complaint, Optional[AIPipelineOutput]]:
        # Ensure unique tracking ID
        tracking_id = generate_tracking_id()
        for _ in range(5):
            exists = await db.scalar(select(Complaint.id).where(Complaint.tracking_id == tracking_id))
            if not exists:
                break
            tracking_id = generate_tracking_id()

        ai_out: Optional[AIPipelineOutput] = None
        if run_ai:
            ai_out = await ai_pipeline.process(
                db=db,
                title=title,
                description=description,
                preferred_language=language or citizen.preferred_language,
                category_id_override=category_id,
                latitude=latitude,
                longitude=longitude,
                ward=ward,
            )

        resolved_category_id = (
            ai_out.category_id if (ai_out and ai_out.category_id) else category_id
        )
        if not resolved_category_id:
            cat = (await db.execute(select(ComplaintCategory).limit(1))).scalars().first()
            resolved_category_id = cat.id if cat else None
        if not resolved_category_id:
            raise ValueError("No complaint categories exist in database.")

        category_obj = (
            await db.execute(select(ComplaintCategory).where(ComplaintCategory.id == resolved_category_id))
        ).scalars().first()
        sla_hours = category_obj.sla_hours if category_obj else 72

        detected_lang = ai_out.language if ai_out else (language or "en")
        translated_desc = ai_out.translated_text if ai_out else (description if detected_lang == "en" else None)
        priority = _priority_enum(ai_out.classification.priority) if ai_out else ComplaintPriority.MEDIUM
        department_id = ai_out.department_id if ai_out else (category_obj.department_id if category_obj else None)

        # Tighten SLA slightly for critical/high complaints
        effective_sla_hours = sla_hours
        if priority == ComplaintPriority.CRITICAL:
            effective_sla_hours = min(sla_hours, 12)
        elif priority == ComplaintPriority.HIGH:
            effective_sla_hours = min(sla_hours, 36)

        now = datetime.now(timezone.utc)
        extracted_loc = ward
        if not extracted_loc and ai_out and ai_out.classification.location and "ward" in ai_out.classification.location.lower():
            extracted_loc = ai_out.classification.location.title()

        # Check top duplicate suggestion (never discard citizen complaint!)
        dup_of = None
        top_sim = None
        cluster_id = None
        if ai_out and ai_out.duplicates:
            top = ai_out.duplicates[0]
            dup_of = top.complaint_id
            top_sim = top.similarity_score
            cluster_id = top.cluster_id

        complaint = Complaint(
            tracking_id=tracking_id,
            citizen_id=citizen.id,
            category_id=resolved_category_id,
            department_id=department_id,
            original_predicted_department_id=department_id,
            title=title.strip(),
            description=description.strip(),
            original_description=description.strip(),
            language=detected_lang,
            translated_description=translated_desc,
            location_address=location_address,
            latitude=latitude,
            longitude=longitude,
            ward=extracted_loc,
            zone=zone,
            image_urls=image_urls or [],
            priority=priority,
            status=ComplaintStatus.CLASSIFIED if department_id else ComplaintStatus.SUBMITTED,
            ai_classification=ai_out.to_metadata_dict() if ai_out else None,
            embedding=ai_out.embedding if ai_out else None,
            duplicate_of=dup_of,
            duplicate_confirmed=None,
            cluster_id=cluster_id,
            similarity_score=top_sim,
            routing_confidence=ai_out.routing.confidence if ai_out else None,
            sla_deadline=now + timedelta(hours=effective_sla_hours),
        )
        db.add(complaint)
        await db.flush()

        # Record transparent workflow history entries
        db.add(
            ComplaintHistory(
                complaint_id=complaint.id,
                changed_by=citizen.id,
                field_changed="status",
                old_value=None,
                new_value=ComplaintStatus.SUBMITTED.value,
                action="submitted",
                notes=f"Complaint submitted in {ai_out.language_name if ai_out else detected_lang}.",
                created_at=now,
            )
        )
        if ai_out:
            db.add(
                ComplaintHistory(
                    complaint_id=complaint.id,
                    changed_by=citizen.id,
                    field_changed="status",
                    old_value=ComplaintStatus.SUBMITTED.value,
                    new_value=ComplaintStatus.AI_PROCESSING.value,
                    action="ai_processed",
                    notes=(
                        f"Language detected: {ai_out.language_name} ({int(ai_out.language_confidence * 100)}%). "
                        f"Providers: translation={ai_out.translation_provider}, "
                        f"classification={ai_out.classification.provider}, embedding={ai_out.embedding_provider}."
                    ),
                    created_at=now + timedelta(seconds=1),
                )
            )
            dup_note = (
                f" Found {len(ai_out.duplicates)} similar complaint(s) (top match {int(top_sim * 100)}%). Preserved as individual record."
                if ai_out.duplicates and top_sim
                else ""
            )
            db.add(
                ComplaintHistory(
                    complaint_id=complaint.id,
                    changed_by=citizen.id,
                    field_changed="status",
                    old_value=ComplaintStatus.AI_PROCESSING.value,
                    new_value=ComplaintStatus.CLASSIFIED.value,
                    action="classified_and_routed",
                    notes=(
                        f"Classified as {ai_out.classification.category} | Priority: {priority.value.upper()} | "
                        f"Routed to {ai_out.routing.department_name} ({int(ai_out.routing.confidence * 100)}% confidence).{dup_note}"
                    ),
                    created_at=now + timedelta(seconds=2),
                )
            )

            # Group into existing cluster or create new cluster when similar complaints found
            if ai_out.duplicates:
                target_cluster_id = cluster_id
                if target_cluster_id:
                    cluster = (
                        await db.execute(select(ComplaintCluster).where(ComplaintCluster.id == target_cluster_id))
                    ).scalars().first()
                    if cluster:
                        cluster.complaint_count += 1
                        cluster.updated_at = now
                else:
                    cluster = await ai_pipeline.duplicate_detector.create_or_update_cluster(
                        db=db,
                        representative_complaint_id=ai_out.duplicates[0].complaint_id,
                        category_id=resolved_category_id,
                        department_id=department_id,
                        ward=extracted_loc or ai_out.duplicates[0].ward or "General",
                        summary=f"Cluster of similar {ai_out.classification.category} complaints",
                    )
                    complaint.cluster_id = cluster.id
                    # Also link representative complaint to cluster if not yet linked
                    rep = (
                        await db.execute(select(Complaint).where(Complaint.id == ai_out.duplicates[0].complaint_id))
                    ).scalars().first()
                    if rep and not rep.cluster_id:
                        rep.cluster_id = cluster.id
                        cluster.complaint_count = max(cluster.complaint_count, 2)
                    else:
                        cluster.complaint_count = max(cluster.complaint_count, 2)

        # Notify citizen
        await NotificationService.create(
            db=db,
            user_id=citizen.id,
            title=f"Complaint {tracking_id} Received",
            message=(
                f"Your complaint '{title}' has been classified as {ai_out.classification.category if ai_out else 'General'} "
                f"and routed to {ai_out.routing.department_name if ai_out else 'the relevant department'}."
            ),
            type=NotificationType.SUCCESS,
            related_complaint_id=complaint.id,
        )

        # Notify department admins
        if department_id:
            await NotificationService.notify_department_admins(
                db=db,
                department_id=department_id,
                title=f"New {priority.value.upper()} Complaint: {tracking_id}",
                message=f"'{title}' routed to your department (awaiting officer assignment).",
                type=NotificationType.WARNING if priority in (ComplaintPriority.CRITICAL, ComplaintPriority.HIGH) else NotificationType.INFO,
                related_complaint_id=complaint.id,
            )

        # Alert super admins for critical complaints requiring official judgment
        if priority == ComplaintPriority.CRITICAL:
            await NotificationService.notify_super_admins(
                db=db,
                title=f"CRITICAL Priority Review Needed: {tracking_id}",
                message=f"AI flagged '{title}' as CRITICAL — official judgment required.",
                type=NotificationType.ERROR,
                related_complaint_id=complaint.id,
            )

        await AuditService.log(
            db=db,
            user_id=citizen.id,
            action="complaint_created",
            resource_type="complaint",
            resource_id=str(complaint.id),
            new_values={
                "tracking_id": tracking_id,
                "category": ai_out.classification.category if ai_out else None,
                "priority": priority.value,
                "language": detected_lang,
                "department_id": str(department_id) if department_id else None,
            },
        )

        await db.commit()
        refreshed = await ComplaintService.get_by_id(db, complaint.id)
        return refreshed or complaint, ai_out

    @staticmethod
    async def update_status(
        db: AsyncSession,
        complaint: Complaint,
        actor: User,
        new_status: ComplaintStatus,
        notes: Optional[str] = None,
    ) -> Complaint:
        old_status = complaint.status
        complaint.status = new_status
        now = datetime.now(timezone.utc)
        complaint.updated_at = now

        if new_status == ComplaintStatus.RESOLVED:
            complaint.resolved_at = now
            # Mark active assignment completed
            active_asgn = (
                await db.execute(
                    select(Assignment).where(
                        and_(Assignment.complaint_id == complaint.id, Assignment.status.in_(["active", "accepted"]))
                    )
                )
            ).scalars().all()
            for a in active_asgn:
                a.status = "completed"
                a.completed_at = now
        elif new_status == ComplaintStatus.ACKNOWLEDGED:
            active_asgn = (
                await db.execute(
                    select(Assignment).where(
                        and_(Assignment.complaint_id == complaint.id, Assignment.status == "active")
                    )
                )
            ).scalars().all()
            for a in active_asgn:
                a.status = "accepted"
                a.acknowledged_at = now
        elif new_status == ComplaintStatus.REJECTED and notes:
            complaint.rejection_reason = notes
        elif new_status == ComplaintStatus.REOPENED:
            complaint.resolved_at = None
            if notes:
                complaint.reopen_reason = notes

        db.add(
            ComplaintHistory(
                complaint_id=complaint.id,
                changed_by=actor.id,
                field_changed="status",
                old_value=old_status.value if hasattr(old_status, "value") else str(old_status),
                new_value=new_status.value if hasattr(new_status, "value") else str(new_status),
                action=f"status_{new_status.value}",
                notes=notes or f"Status updated to {new_status.value.replace('_', ' ').title()}.",
            )
        )

        # Notify citizen
        notif_type = (
            NotificationType.SUCCESS if new_status == ComplaintStatus.RESOLVED
            else NotificationType.ERROR if new_status == ComplaintStatus.REJECTED
            else NotificationType.INFO
        )
        await NotificationService.create(
            db=db,
            user_id=complaint.citizen_id,
            title=f"Update on {complaint.tracking_id}",
            message=f"Status changed to {new_status.value.replace('_', ' ').title()}." + (f" Note: {notes}" if notes else ""),
            type=notif_type,
            related_complaint_id=complaint.id,
        )

        await AuditService.log(
            db=db,
            user_id=actor.id,
            action="complaint_status_updated",
            resource_type="complaint",
            resource_id=str(complaint.id),
            old_values={"status": old_status.value},
            new_values={"status": new_status.value, "notes": notes},
        )

        await db.commit()
        return await ComplaintService.get_by_id(db, complaint.id) or complaint

    @staticmethod
    async def assign_officer(
        db: AsyncSession,
        complaint: Complaint,
        officer: User,
        actor: User,
        notes: Optional[str] = None,
        is_reassignment: bool = False,
        reason: Optional[str] = None,
    ) -> Complaint:
        old_officer_id = complaint.assigned_officer_id
        now = datetime.now(timezone.utc)

        # Mark old active assignments as reassigned
        old_asgns = (
            await db.execute(
                select(Assignment).where(
                    and_(Assignment.complaint_id == complaint.id, Assignment.status.in_(["active", "accepted"]))
                )
            )
        ).scalars().all()
        for a in old_asgns:
            a.status = "reassigned"

        # Update complaint
        complaint.assigned_officer_id = officer.id
        if officer.department_id:
            complaint.department_id = officer.department_id
        complaint.reassignment_requested = False
        complaint.reassignment_reason = None
        complaint.status = ComplaintStatus.REASSIGNED if is_reassignment else ComplaintStatus.ASSIGNED
        complaint.updated_at = now

        db.add(
            Assignment(
                complaint_id=complaint.id,
                officer_id=officer.id,
                assigned_by=actor.id,
                department_id=complaint.department_id,
                status="active",
                notes=reason or notes,
                assigned_at=now,
            )
        )

        db.add(
            ComplaintHistory(
                complaint_id=complaint.id,
                changed_by=actor.id,
                field_changed="assigned_officer_id",
                old_value=str(old_officer_id) if old_officer_id else None,
                new_value=str(officer.id),
                action="reassigned" if is_reassignment else "assigned",
                notes=f"{'Reassigned' if is_reassignment else 'Assigned'} to {officer.full_name}."
                + (f" Reason: {reason}" if reason else "")
                + (f" {notes}" if notes else ""),
            )
        )

        # Notify officer and citizen
        await NotificationService.create(
            db=db,
            user_id=officer.id,
            title=f"Complaint Assigned: {complaint.tracking_id}",
            message=f"You have been assigned '{complaint.title}' ({complaint.priority.value.upper()} priority).",
            type=NotificationType.WARNING if complaint.priority in (ComplaintPriority.CRITICAL, ComplaintPriority.HIGH) else NotificationType.INFO,
            related_complaint_id=complaint.id,
        )
        await NotificationService.create(
            db=db,
            user_id=complaint.citizen_id,
            title=f"Officer Assigned: {complaint.tracking_id}",
            message=f"Officer {officer.full_name} has been assigned to resolve your complaint.",
            type=NotificationType.INFO,
            related_complaint_id=complaint.id,
        )

        await AuditService.log(
            db=db,
            user_id=actor.id,
            action="complaint_reassigned" if is_reassignment else "complaint_assigned",
            resource_type="complaint",
            resource_id=str(complaint.id),
            old_values={"assigned_officer_id": str(old_officer_id) if old_officer_id else None},
            new_values={"assigned_officer_id": str(officer.id), "reason": reason},
        )

        await db.commit()
        return await ComplaintService.get_by_id(db, complaint.id) or complaint

    @staticmethod
    def serialize_complaint(c: Complaint, include_citizen_contact: bool = True) -> Dict[str, Any]:
        """Serialize SQLAlchemy Complaint with nested relations cleanly matching frontend TypeScript interfaces."""
        citizen_obj = None
        if c.citizen:
            citizen_obj = {
                "id": str(c.citizen.id),
                "email": c.citizen.email if include_citizen_contact else "hidden",
                "full_name": c.citizen.full_name,
                "role": c.citizen.role.value if hasattr(c.citizen.role, "value") else str(c.citizen.role),
                "phone": c.citizen.phone if include_citizen_contact else None,
                "preferred_language": c.citizen.preferred_language,
                "department_id": str(c.citizen.department_id) if c.citizen.department_id else None,
                "created_at": c.citizen.created_at.isoformat(),
                "updated_at": c.citizen.updated_at.isoformat(),
            }

        officer_obj = None
        if c.assigned_officer:
            officer_obj = {
                "id": str(c.assigned_officer.id),
                "email": c.assigned_officer.email,
                "full_name": c.assigned_officer.full_name,
                "role": c.assigned_officer.role.value if hasattr(c.assigned_officer.role, "value") else str(c.assigned_officer.role),
                "phone": c.assigned_officer.phone,
                "preferred_language": c.assigned_officer.preferred_language,
                "department_id": str(c.assigned_officer.department_id) if c.assigned_officer.department_id else None,
                "created_at": c.assigned_officer.created_at.isoformat(),
                "updated_at": c.assigned_officer.updated_at.isoformat(),
            }

        cat_obj = None
        if c.category:
            cat_obj = {
                "id": str(c.category.id),
                "name": c.category.name,
                "code": c.category.code,
                "description": c.category.description,
                "department_id": str(c.category.department_id),
                "keywords": c.category.keywords or [],
                "sla_hours": c.category.sla_hours,
                "is_active": c.category.is_active,
                "created_at": c.category.created_at.isoformat(),
                "updated_at": c.category.updated_at.isoformat(),
            }

        dept_obj = None
        if c.department:
            dept_obj = {
                "id": str(c.department.id),
                "name": c.department.name,
                "code": c.department.code,
                "description": c.department.description,
                "head_officer_id": str(c.department.head_officer_id) if c.department.head_officer_id else None,
                "contact_email": c.department.contact_email,
                "contact_phone": c.department.contact_phone,
                "address": c.department.address,
                "is_active": c.department.is_active,
                "created_at": c.department.created_at.isoformat(),
                "updated_at": c.department.updated_at.isoformat(),
            }

        orig_dept_obj = None
        if c.original_predicted_department:
            orig_dept_obj = {
                "id": str(c.original_predicted_department.id),
                "name": c.original_predicted_department.name,
                "code": c.original_predicted_department.code,
            }

        history_list = []
        for h in sorted(c.history or [], key=lambda x: x.created_at):
            history_list.append({
                "id": str(h.id),
                "complaint_id": str(h.complaint_id),
                "changed_by": str(h.changed_by),
                "field_changed": h.field_changed,
                "old_value": h.old_value,
                "new_value": h.new_value,
                "action": h.action,
                "notes": h.notes,
                "created_at": h.created_at.isoformat(),
                "changed_by_user": {
                    "id": str(h.changed_by_user.id),
                    "full_name": h.changed_by_user.full_name,
                    "role": h.changed_by_user.role.value if hasattr(h.changed_by_user.role, "value") else str(h.changed_by_user.role),
                } if h.changed_by_user else None,
            })

        evidence_list = []
        for e in (c.evidence or []):
            evidence_list.append({
                "id": str(e.id),
                "complaint_id": str(e.complaint_id),
                "uploaded_by": str(e.uploaded_by),
                "file_url": e.file_url,
                "file_type": e.file_type,
                "description": e.description,
                "created_at": e.created_at.isoformat(),
                "uploaded_by_user": {
                    "id": str(e.uploaded_by_user.id),
                    "full_name": e.uploaded_by_user.full_name,
                } if e.uploaded_by_user else None,
            })

        feedback_obj = None
        if c.feedback:
            feedback_obj = {
                "id": str(c.feedback.id),
                "complaint_id": str(c.feedback.complaint_id),
                "citizen_id": str(c.feedback.citizen_id),
                "rating": c.feedback.rating,
                "comments": c.feedback.comments,
                "created_at": c.feedback.created_at.isoformat(),
            }

        now = datetime.now(timezone.utc)
        sla_dl = c.sla_deadline
        if sla_dl and sla_dl.tzinfo is None:
            sla_dl = sla_dl.replace(tzinfo=timezone.utc)
        is_overdue = bool(
            sla_dl
            and sla_dl < now
            and c.status not in (ComplaintStatus.RESOLVED, ComplaintStatus.CITIZEN_FEEDBACK, ComplaintStatus.REJECTED)
        )

        return {
            "id": str(c.id),
            "tracking_id": c.tracking_id,
            "citizen_id": str(c.citizen_id),
            "category_id": str(c.category_id),
            "department_id": str(c.department_id) if c.department_id else None,
            "title": c.title,
            "description": c.description,
            "original_description": c.original_description,
            "language": c.language,
            "translated_description": c.translated_description,
            "location_address": c.location_address,
            "latitude": c.latitude,
            "longitude": c.longitude,
            "ward": c.ward,
            "zone": c.zone,
            "image_urls": c.image_urls or [],
            "priority": c.priority.value if hasattr(c.priority, "value") else str(c.priority),
            "status": c.status.value if hasattr(c.status, "value") else str(c.status),
            "ai_classification": c.ai_classification,
            "duplicate_of": str(c.duplicate_of) if c.duplicate_of else None,
            "duplicate_confirmed": c.duplicate_confirmed,
            "cluster_id": str(c.cluster_id) if c.cluster_id else None,
            "similarity_score": c.similarity_score,
            "assigned_officer_id": str(c.assigned_officer_id) if c.assigned_officer_id else None,
            "reassignment_requested": c.reassignment_requested,
            "reassignment_reason": c.reassignment_reason,
            "routing_confidence": c.routing_confidence,
            "original_predicted_department_id": str(c.original_predicted_department_id) if c.original_predicted_department_id else None,
            "original_predicted_department": orig_dept_obj,
            "routing_corrected_by": str(c.routing_corrected_by) if c.routing_corrected_by else None,
            "routing_correction_reason": c.routing_correction_reason,
            "routing_corrected_at": c.routing_corrected_at.isoformat() if c.routing_corrected_at else None,
            "rejection_reason": c.rejection_reason,
            "reopen_reason": c.reopen_reason,
            "sla_deadline": c.sla_deadline.isoformat() if c.sla_deadline else None,
            "resolved_at": c.resolved_at.isoformat() if c.resolved_at else None,
            "is_overdue": is_overdue,
            "created_at": c.created_at.isoformat(),
            "updated_at": c.updated_at.isoformat(),
            "citizen": citizen_obj,
            "category": cat_obj,
            "department": dept_obj,
            "assigned_officer": officer_obj,
            "history": history_list,
            "evidence": evidence_list,
            "feedback": feedback_obj,
        }

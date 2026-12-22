from collections import defaultdict, Counter
from datetime import datetime, timezone
from typing import List, Dict, Any, Optional
import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.complaint import Complaint, ComplaintCategory, ComplaintCluster, ComplaintStatus, ComplaintPriority
from app.models.department import Department


def _ensure_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


class AnalyticsService:
    """Computes all dashboard metrics and AI insights directly from live database records."""

    @staticmethod
    async def fetch_filtered_complaints(
        db: AsyncSession,
        department_id: Optional[uuid.UUID] = None,
        category_id: Optional[uuid.UUID] = None,
        priority: Optional[str] = None,
        status: Optional[str] = None,
        ward: Optional[str] = None,
        date_from: Optional[datetime] = None,
        date_to: Optional[datetime] = None,
    ) -> List[Complaint]:
        query = select(Complaint).options(
            selectinload(Complaint.department),
            selectinload(Complaint.category),
            selectinload(Complaint.assigned_officer),
        )
        if department_id:
            query = query.where(Complaint.department_id == department_id)
        if category_id:
            query = query.where(Complaint.category_id == category_id)
        if priority:
            try:
                query = query.where(Complaint.priority == ComplaintPriority(priority.lower()))
            except ValueError:
                pass
        if status:
            try:
                query = query.where(Complaint.status == ComplaintStatus(status.lower()))
            except ValueError:
                pass
        if ward:
            query = query.where(Complaint.ward.ilike(f"%{ward}%"))
        if date_from:
            query = query.where(Complaint.created_at >= date_from)
        if date_to:
            query = query.where(Complaint.created_at <= date_to)

        result = await db.execute(query)
        return list(result.scalars().all())

    @staticmethod
    async def compute_dashboard(
        db: AsyncSession,
        department_id: Optional[uuid.UUID] = None,
        category_id: Optional[uuid.UUID] = None,
        priority: Optional[str] = None,
        status: Optional[str] = None,
        ward: Optional[str] = None,
        date_from: Optional[datetime] = None,
        date_to: Optional[datetime] = None,
    ) -> Dict[str, Any]:
        complaints = await AnalyticsService.fetch_filtered_complaints(
            db, department_id, category_id, priority, status, ward, date_from, date_to
        )
        now = datetime.now(timezone.utc)
        total = len(complaints)

        pending_statuses = {
            ComplaintStatus.SUBMITTED,
            ComplaintStatus.AI_PROCESSING,
            ComplaintStatus.CLASSIFIED,
            ComplaintStatus.ASSIGNED,
            ComplaintStatus.REOPENED,
        }
        in_progress_statuses = {
            ComplaintStatus.ACKNOWLEDGED,
            ComplaintStatus.IN_PROGRESS,
            ComplaintStatus.REASSIGNED,
        }
        resolved_statuses = {
            ComplaintStatus.RESOLVED,
            ComplaintStatus.CITIZEN_FEEDBACK,
        }

        pending = sum(1 for c in complaints if c.status in pending_statuses)
        in_progress = sum(1 for c in complaints if c.status in in_progress_statuses)
        resolved = sum(1 for c in complaints if c.status in resolved_statuses)
        overdue = sum(
            1
            for c in complaints
            if c.sla_deadline
            and _ensure_utc(c.sla_deadline) < now
            and c.status not in resolved_statuses
            and c.status != ComplaintStatus.REJECTED
        )

        # Average resolution time (hours)
        res_hours = []
        for c in complaints:
            if c.resolved_at and c.created_at:
                diff = (_ensure_utc(c.resolved_at) - _ensure_utc(c.created_at)).total_seconds() / 3600.0
                if diff >= 0:
                    res_hours.append(diff)
        avg_res_hours = round(sum(res_hours) / len(res_hours), 1) if res_hours else 0.0

        # Department distribution
        dept_counts: Dict[str, Dict[str, Any]] = {}
        for c in complaints:
            if c.department:
                key = str(c.department.id)
                if key not in dept_counts:
                    dept_counts[key] = {"department_id": key, "department_name": c.department.name, "count": 0}
                dept_counts[key]["count"] += 1
        dept_distribution = [
            {**v, "percentage": round(v["count"] / total * 100, 1) if total else 0.0}
            for v in sorted(dept_counts.values(), key=lambda x: x["count"], reverse=True)
        ]

        # Category distribution
        cat_counts: Dict[str, Dict[str, Any]] = {}
        for c in complaints:
            if c.category:
                key = str(c.category.id)
                if key not in cat_counts:
                    cat_counts[key] = {"category_id": key, "category_name": c.category.name, "count": 0}
                cat_counts[key]["count"] += 1
        cat_distribution = [
            {**v, "percentage": round(v["count"] / total * 100, 1) if total else 0.0}
            for v in sorted(cat_counts.values(), key=lambda x: x["count"], reverse=True)
        ]

        # Monthly trends
        month_buckets: Dict[str, Dict[str, int]] = defaultdict(lambda: {"count": 0, "resolved": 0})
        for c in complaints:
            dt = _ensure_utc(c.created_at)
            if dt:
                mkey = dt.strftime("%Y-%m")
                month_buckets[mkey]["count"] += 1
                if c.status in resolved_statuses:
                    month_buckets[mkey]["resolved"] += 1
        monthly_trends = [
            {
                "month": datetime.strptime(m, "%Y-%m").strftime("%b %Y"),
                "count": vals["count"],
                "resolved": vals["resolved"],
            }
            for m, vals in sorted(month_buckets.items())
        ]

        # Duplicate stats
        clusters = list((await db.execute(select(ComplaintCluster))).scalars().all())
        dup_count = sum(1 for c in complaints if c.duplicate_of is not None or c.cluster_id is not None)
        dup_stats = {
            "total_clusters": len(clusters),
            "total_duplicates": dup_count,
            "duplicate_percentage": round(dup_count / total * 100, 1) if total else 0.0,
        }

        # Routing stats
        corrected_count = sum(1 for c in complaints if c.routing_corrected_by is not None)
        routing_stats = {
            "total_routed": total,
            "corrected_routings": corrected_count,
            "correction_rate": round(corrected_count / total * 100, 1) if total else 0.0,
        }

        # Department performance
        dept_perf = AnalyticsService._compute_dept_performance(complaints, resolved_statuses, now)

        # SLA compliance
        sla_compliance = AnalyticsService._compute_sla_compliance(complaints, resolved_statuses, now)

        # Priority distribution (helpful extra metric)
        prio_counter = Counter(c.priority.value for c in complaints)
        priority_distribution = [
            {"priority": p, "count": prio_counter.get(p, 0)}
            for p in ["critical", "high", "medium", "low"]
        ]

        # Language distribution
        lang_counter = Counter(c.language for c in complaints)
        language_distribution = [
            {"language": lang, "count": cnt}
            for lang, cnt in lang_counter.most_common()
        ]

        return {
            "total_complaints": total,
            "pending_complaints": pending,
            "in_progress_complaints": in_progress,
            "resolved_complaints": resolved,
            "overdue_complaints": overdue,
            "avg_resolution_time_hours": avg_res_hours,
            "department_distribution": dept_distribution,
            "category_distribution": cat_distribution,
            "monthly_trends": monthly_trends,
            "duplicate_stats": dup_stats,
            "routing_stats": routing_stats,
            "department_performance": dept_perf,
            "sla_compliance": sla_compliance,
            "priority_distribution": priority_distribution,
            "language_distribution": language_distribution,
        }

    @staticmethod
    def _compute_dept_performance(complaints: List[Complaint], resolved_statuses: set, now: datetime) -> List[Dict[str, Any]]:
        buckets: Dict[str, Dict[str, Any]] = {}
        for c in complaints:
            if not c.department:
                continue
            key = str(c.department.id)
            if key not in buckets:
                buckets[key] = {
                    "department_id": key,
                    "department_name": c.department.name,
                    "total_assigned": 0,
                    "resolved": 0,
                    "overdue": 0,
                    "within_sla": 0,
                    "res_hours": [],
                }
            b = buckets[key]
            b["total_assigned"] += 1
            sla = _ensure_utc(c.sla_deadline)
            res = _ensure_utc(c.resolved_at)
            crt = _ensure_utc(c.created_at)
            if c.status in resolved_statuses:
                b["resolved"] += 1
                if res and crt:
                    b["res_hours"].append(max(0.0, (res - crt).total_seconds() / 3600.0))
                if not sla or (res and res <= sla):
                    b["within_sla"] += 1
            elif sla and sla < now and c.status != ComplaintStatus.REJECTED:
                b["overdue"] += 1
            else:
                b["within_sla"] += 1

        out = []
        for b in buckets.values():
            avg_h = round(sum(b["res_hours"]) / len(b["res_hours"]), 1) if b["res_hours"] else 0.0
            comp_rate = round(b["within_sla"] / b["total_assigned"] * 100, 1) if b["total_assigned"] else 0.0
            out.append({
                "department_id": b["department_id"],
                "department_name": b["department_name"],
                "total_assigned": b["total_assigned"],
                "resolved": b["resolved"],
                "overdue": b["overdue"],
                "avg_resolution_time_hours": avg_h,
                "sla_compliance_rate": comp_rate,
            })
        return sorted(out, key=lambda x: x["total_assigned"], reverse=True)

    @staticmethod
    def _compute_sla_compliance(complaints: List[Complaint], resolved_statuses: set, now: datetime) -> List[Dict[str, Any]]:
        buckets: Dict[str, Dict[str, Any]] = {}
        for c in complaints:
            if not c.category:
                continue
            key = str(c.category.id)
            if key not in buckets:
                buckets[key] = {
                    "category_id": key,
                    "category_name": c.category.name,
                    "total_complaints": 0,
                    "within_sla": 0,
                    "overdue": 0,
                }
            b = buckets[key]
            b["total_complaints"] += 1
            sla = _ensure_utc(c.sla_deadline)
            res = _ensure_utc(c.resolved_at)
            if c.status in resolved_statuses:
                if not sla or (res and res <= sla):
                    b["within_sla"] += 1
                else:
                    b["overdue"] += 1
            elif sla and sla < now and c.status != ComplaintStatus.REJECTED:
                b["overdue"] += 1
            else:
                b["within_sla"] += 1

        return [
            {
                **b,
                "compliance_rate": round(b["within_sla"] / b["total_complaints"] * 100, 1) if b["total_complaints"] else 0.0,
            }
            for b in sorted(buckets.values(), key=lambda x: x["total_complaints"], reverse=True)
        ]

    @staticmethod
    async def generate_ai_insights(
        db: AsyncSession,
        department_id: Optional[uuid.UUID] = None,
    ) -> List[Dict[str, Any]]:
        """Derive real, evidence-backed AI insights purely from actual DB complaint records."""
        complaints = await AnalyticsService.fetch_filtered_complaints(db, department_id=department_id)
        now = datetime.now(timezone.utc)
        insights: List[Dict[str, Any]] = []
        if not complaints:
            return insights

        resolved_statuses = {ComplaintStatus.RESOLVED, ComplaintStatus.CITIZEN_FEEDBACK}

        # 1. Ward + Category hotspot detection
        ward_cat = Counter(
            (c.ward, c.category.name if c.category else "General", str(c.category_id), str(c.department_id) if c.department_id else None)
            for c in complaints
            if c.ward
        )
        if ward_cat:
            (top_ward, top_cat, cat_id, dept_id), top_count = ward_cat.most_common(1)[0]
            if top_count >= 2:
                insights.append({
                    "id": str(uuid.uuid4()),
                    "type": "trend",
                    "title": f"{top_cat} Hotspot in {top_ward}",
                    "description": (
                        f"{top_cat}-related complaints are concentrated in {top_ward} ({top_count} recorded cases). "
                        f"Consider a targeted field inspection of local infrastructure in {top_ward}."
                    ),
                    "severity": "high" if top_count >= 4 else "medium",
                    "related_department_id": dept_id,
                    "related_category_id": cat_id,
                    "data_points": {"ward": top_ward, "category": top_cat, "count": top_count},
                    "created_at": now.isoformat(),
                })

        # 2. Overdue SLA alert
        overdue_list = [
            c for c in complaints
            if c.sla_deadline and _ensure_utc(c.sla_deadline) < now
            and c.status not in resolved_statuses and c.status != ComplaintStatus.REJECTED
        ]
        if overdue_list:
            dept_over = Counter(c.department.name if c.department else "Unassigned" for c in overdue_list)
            top_dept_name, top_dept_cnt = dept_over.most_common(1)[0]
            insights.append({
                "id": str(uuid.uuid4()),
                "type": "alert",
                "title": f"{len(overdue_list)} Overdue Complaint(s) Past SLA",
                "description": (
                    f"{top_dept_name} accounts for {top_dept_cnt} of {len(overdue_list)} overdue complaint(s). "
                    "Reassigning pending workload or escalating priority can improve SLA compliance."
                ),
                "severity": "critical" if len(overdue_list) >= 5 else "high",
                "data_points": {"total_overdue": len(overdue_list), "by_department": dict(dept_over)},
                "created_at": now.isoformat(),
            })

        # 3. Duplicate cluster insight
        clusters = list((await db.execute(select(ComplaintCluster))).scalars().all())
        if clusters:
            largest = max(clusters, key=lambda cl: cl.complaint_count)
            insights.append({
                "id": str(uuid.uuid4()),
                "type": "anomaly",
                "title": f"{len(clusters)} Active Duplicate Cluster(s) Detected",
                "description": (
                    f"Semantic similarity grouping identified {len(clusters)} recurring issue clusters. "
                    f"The largest cluster in '{largest.location_cluster or 'General'}' links {largest.complaint_count} similar citizen reports."
                ),
                "severity": "medium",
                "related_category_id": str(largest.category_id),
                "related_department_id": str(largest.department_id) if largest.department_id else None,
                "data_points": {"clusters": len(clusters), "largest_cluster_size": largest.complaint_count},
                "created_at": now.isoformat(),
            })

        # 4. Routing accuracy / correction insight
        corrected = [c for c in complaints if c.routing_corrected_by is not None]
        if corrected:
            accuracy = round((1 - len(corrected) / len(complaints)) * 100, 1)
            insights.append({
                "id": str(uuid.uuid4()),
                "type": "recommendation",
                "title": f"AI Routing Accuracy at {accuracy}%",
                "description": (
                    f"{len(corrected)} of {len(complaints)} complaint(s) were manually corrected by administrators. "
                    "Reviewing corrected routing rules can further improve automatic department assignment."
                ),
                "severity": "medium" if accuracy < 85 else "low",
                "data_points": {"corrected": len(corrected), "total": len(complaints), "accuracy_pct": accuracy},
                "created_at": now.isoformat(),
            })

        # 5. Multilingual participation insight
        non_en = [c for c in complaints if c.language != "en"]
        if non_en:
            lang_counts = Counter(c.language for c in non_en)
            lang_summary = ", ".join(f"{k.upper()}: {v}" for k, v in lang_counts.most_common())
            insights.append({
                "id": str(uuid.uuid4()),
                "type": "trend",
                "title": f"{len(non_en)} Multilingual Grievance(s) Processed",
                "description": (
                    f"Regional language submissions account for {round(len(non_en)/len(complaints)*100, 1)}% of complaints ({lang_summary}), "
                    "all automatically normalized while preserving original citizen text."
                ),
                "severity": "low",
                "data_points": {"multilingual_count": len(non_en), "languages": dict(lang_counts)},
                "created_at": now.isoformat(),
            })

        return insights

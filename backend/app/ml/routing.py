from dataclasses import dataclass
from datetime import datetime, timezone
from typing import List, Dict, Any, Optional
import logging
import uuid

from sqlalchemy import select, and_, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.routing import RoutingRule
from app.models.complaint import ComplaintCategory, Complaint
from app.models.department import Department

logger = logging.getLogger(__name__)


@dataclass
class RoutingResult:
    department_id: Optional[uuid.UUID]
    department_name: str
    confidence: float
    rule_id: Optional[uuid.UUID] = None
    reasoning: str = ""


class RoutingEngine:
    async def route_complaint(
        self,
        db: AsyncSession,
        category_id: uuid.UUID,
        ai_predicted_department_id: Optional[uuid.UUID] = None,
        priority: str = "medium",
        keywords: Optional[List[str]] = None,
        ward: Optional[str] = None,
    ) -> RoutingResult:
        """
        Route complaint using:
        1. Highest-priority matching explicit RoutingRule (evaluating optional JSON conditions)
        2. AI-predicted department (if valid in DB)
        3. Category's configured default department
        4. First active department fallback
        """
        # 1. Explicit rules
        rules = await self._get_routing_rules(db, category_id)
        for rule in rules:
            if self._rule_matches(rule.conditions, priority=priority, keywords=keywords or [], ward=ward):
                dept = await self._get_department(db, rule.department_id)
                if dept:
                    cond_note = f" (conditions matched)" if rule.conditions else ""
                    return RoutingResult(
                        department_id=dept.id,
                        department_name=dept.name,
                        confidence=round(min(0.96, 0.88 + min(rule.priority, 10) * 0.008), 3),
                        rule_id=rule.id,
                        reasoning=f"Matched active routing rule (priority {rule.priority}){cond_note} → {dept.name}",
                    )

        # 2. AI predicted department
        if ai_predicted_department_id:
            dept = await self._get_department(db, ai_predicted_department_id)
            if dept:
                return RoutingResult(
                    department_id=dept.id,
                    department_name=dept.name,
                    confidence=0.81,
                    reasoning=f"Routed via AI department recommendation → {dept.name}",
                )

        # 3. Category default department
        category = await self._get_category(db, category_id)
        if category and category.department_id:
            dept = await self._get_department(db, category.department_id)
            if dept:
                return RoutingResult(
                    department_id=dept.id,
                    department_name=dept.name,
                    confidence=0.72,
                    reasoning=f"Routed via default department for category '{category.name}' → {dept.name}",
                )

        # 4. Safe DB fallback
        first_dept = (await db.execute(select(Department).where(Department.is_active == True).limit(1))).scalars().first()
        if first_dept:
            return RoutingResult(
                department_id=first_dept.id,
                department_name=first_dept.name,
                confidence=0.40,
                reasoning="Fallback routing to active municipal administration department",
            )

        return RoutingResult(
            department_id=None,
            department_name="Unassigned",
            confidence=0.0,
            reasoning="No departments configured in database",
        )

    def _rule_matches(
        self,
        conditions: Optional[Dict[str, Any]],
        priority: str,
        keywords: List[str],
        ward: Optional[str],
    ) -> bool:
        if not conditions:
            return True
        if "priority" in conditions:
            req = conditions["priority"]
            if isinstance(req, list) and priority not in [p.lower() for p in req]:
                return False
            if isinstance(req, str) and priority.lower() != req.lower():
                return False
        if "ward" in conditions and conditions["ward"]:
            req_wards = conditions["ward"] if isinstance(conditions["ward"], list) else [conditions["ward"]]
            if not ward or ward.lower() not in [str(w).lower() for w in req_wards]:
                return False
        if "keywords" in conditions and conditions["keywords"]:
            req_kws = [k.lower() for k in conditions["keywords"]]
            lower_kws = [k.lower() for k in keywords]
            if not any(rk in lk for rk in req_kws for lk in lower_kws):
                return False
        return True

    async def _get_routing_rules(self, db: AsyncSession, category_id: uuid.UUID) -> List[RoutingRule]:
        query = (
            select(RoutingRule)
            .where(and_(RoutingRule.category_id == category_id, RoutingRule.is_active == True))
            .order_by(RoutingRule.priority.desc(), RoutingRule.created_at.desc())
        )
        result = await db.execute(query)
        return list(result.scalars().all())

    async def _get_category(self, db: AsyncSession, category_id: uuid.UUID) -> Optional[ComplaintCategory]:
        return (await db.execute(select(ComplaintCategory).where(ComplaintCategory.id == category_id))).scalars().first()

    async def _get_department(self, db: AsyncSession, department_id: uuid.UUID) -> Optional[Department]:
        return (await db.execute(select(Department).where(Department.id == department_id))).scalars().first()

    async def correct_routing(
        self,
        db: AsyncSession,
        complaint_id: uuid.UUID,
        correct_department_id: uuid.UUID,
        corrected_by: uuid.UUID,
        reason: str,
    ) -> Optional[Complaint]:
        """Record an official routing correction preserving original AI prediction."""
        complaint = (await db.execute(select(Complaint).where(Complaint.id == complaint_id))).scalars().first()
        if not complaint:
            return None

        if complaint.original_predicted_department_id is None:
            complaint.original_predicted_department_id = complaint.department_id
        complaint.department_id = correct_department_id
        complaint.routing_corrected_by = corrected_by
        complaint.routing_correction_reason = reason
        complaint.routing_corrected_at = datetime.now(timezone.utc)
        await db.flush()
        return complaint

    async def get_routing_stats(self, db: AsyncSession) -> Dict[str, Any]:
        total = int(await db.scalar(select(func.count(Complaint.id))) or 0)
        corrected = int(
            await db.scalar(
                select(func.count(Complaint.id)).where(Complaint.routing_corrected_by.is_not(None))
            )
            or 0
        )
        return {
            "total_routed": total,
            "corrected_routings": corrected,
            "correction_rate": round((corrected / total * 100), 2) if total else 0.0,
        }

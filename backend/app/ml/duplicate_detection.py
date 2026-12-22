from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from math import radians, sin, cos, sqrt, atan2
from typing import List, Optional
import logging
import uuid

from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.ml.embeddings import EmbeddingService
from app.models.complaint import Complaint, ComplaintCluster, ComplaintStatus

logger = logging.getLogger(__name__)


@dataclass
class DuplicateMatch:
    complaint_id: uuid.UUID
    tracking_id: str
    title: str
    description: str
    similarity_score: float
    semantic_score: float
    category: str
    department: str
    location: Optional[str]
    ward: Optional[str]
    distance_km: Optional[float]
    created_at: str
    status: str
    cluster_id: Optional[uuid.UUID] = None


class DuplicateDetector:
    def __init__(
        self,
        embedding_service: EmbeddingService,
        similarity_threshold: float = 0.62,
        geo_threshold_km: float = 3.0,
        time_window_days: int = 60,
    ):
        self.embedding_service = embedding_service
        self.similarity_threshold = similarity_threshold
        self.geo_threshold_km = geo_threshold_km
        self.time_window_days = time_window_days

    async def find_duplicates(
        self,
        db: AsyncSession,
        text: str,
        category_id: Optional[uuid.UUID] = None,
        latitude: Optional[float] = None,
        longitude: Optional[float] = None,
        ward: Optional[str] = None,
        exclude_complaint_id: Optional[uuid.UUID] = None,
        query_embedding: Optional[List[float]] = None,
        limit: int = 10,
    ) -> List[DuplicateMatch]:
        """Find potential duplicate complaints using semantic cosine similarity + geo proximity + category + time window."""
        new_embedding = query_embedding if query_embedding else self.embedding_service.get_embedding(text)
        cutoff_date = datetime.now(timezone.utc) - timedelta(days=self.time_window_days)

        filters = [
            Complaint.created_at >= cutoff_date,
            Complaint.status.notin_([ComplaintStatus.REJECTED]),
        ]
        if category_id:
            filters.append(Complaint.category_id == category_id)
        if exclude_complaint_id:
            filters.append(Complaint.id != exclude_complaint_id)

        query = (
            select(Complaint)
            .options(selectinload(Complaint.category), selectinload(Complaint.department))
            .where(and_(*filters))
            .order_by(Complaint.created_at.desc())
            .limit(250)
        )
        result = await db.execute(query)
        existing = list(result.scalars().all())
        if not existing:
            return []

        embeddings = []
        for comp in existing:
            if comp.embedding and len(comp.embedding) == self.embedding_service.dimension:
                embeddings.append(comp.embedding)
            else:
                corpus = f"{comp.title} {comp.translated_description or comp.description}"
                embeddings.append(self.embedding_service.get_embedding(corpus))

        sims = self.embedding_service.cosine_similarities(new_embedding, embeddings)
        matches: List[DuplicateMatch] = []

        for comp, semantic_sim in zip(existing, sims):
            distance_km: Optional[float] = None
            geo_bonus = 0.0
            if latitude is not None and longitude is not None and comp.latitude is not None and comp.longitude is not None:
                distance_km = round(self._calculate_distance(latitude, longitude, comp.latitude, comp.longitude), 2)
                if distance_km <= self.geo_threshold_km:
                    geo_bonus = 0.08 * (1.0 - distance_km / max(self.geo_threshold_km, 0.1))

            ward_match = False
            if ward and comp.ward and ward.strip().lower() == comp.ward.strip().lower():
                ward_match = True
                geo_bonus = max(geo_bonus, 0.07)

            # Combined similarity score weighted toward semantic similarity with gentle locality boost
            combined = round(min(0.99, semantic_sim + geo_bonus), 4)

            if combined >= self.similarity_threshold and semantic_sim >= 0.45:
                matches.append(
                    DuplicateMatch(
                        complaint_id=comp.id,
                        tracking_id=comp.tracking_id,
                        title=comp.title,
                        description=(comp.translated_description or comp.description)[:200],
                        similarity_score=combined,
                        semantic_score=round(semantic_sim, 4),
                        category=comp.category.name if comp.category else "Unknown",
                        department=comp.department.name if comp.department else "Unassigned",
                        location=comp.location_address,
                        ward=comp.ward,
                        distance_km=distance_km,
                        created_at=comp.created_at.isoformat(),
                        status=comp.status.value if hasattr(comp.status, "value") else str(comp.status),
                        cluster_id=comp.cluster_id,
                    )
                )

        matches.sort(key=lambda m: m.similarity_score, reverse=True)
        return matches[:limit]

    async def find_cluster(
        self,
        db: AsyncSession,
        category_id: uuid.UUID,
        ward: Optional[str] = None,
    ) -> Optional[ComplaintCluster]:
        query = select(ComplaintCluster).where(ComplaintCluster.category_id == category_id)
        if ward:
            query = query.where(ComplaintCluster.location_cluster == ward)
        result = await db.execute(query)
        return result.scalars().first()

    async def create_or_update_cluster(
        self,
        db: AsyncSession,
        representative_complaint_id: uuid.UUID,
        category_id: uuid.UUID,
        department_id: Optional[uuid.UUID] = None,
        ward: Optional[str] = None,
        summary: Optional[str] = None,
    ) -> ComplaintCluster:
        cluster = await self.find_cluster(db, category_id, ward=ward)
        if cluster:
            cluster.complaint_count += 1
            cluster.updated_at = datetime.now(timezone.utc)
        else:
            cluster = ComplaintCluster(
                representative_complaint_id=representative_complaint_id,
                category_id=category_id,
                department_id=department_id,
                complaint_count=1,
                location_cluster=ward or "General",
                summary=summary,
            )
            db.add(cluster)
        await db.flush()
        return cluster

    def _calculate_distance(self, lat1: float, lon1: float, lat2: float, lon2: float) -> float:
        r = 6371.0
        lat1, lon1, lat2, lon2 = map(radians, [lat1, lon1, lat2, lon2])
        dlat = lat2 - lat1
        dlon = lon2 - lon1
        a = sin(dlat / 2) ** 2 + cos(lat1) * cos(lat2) * sin(dlon / 2) ** 2
        c = 2 * atan2(sqrt(a), sqrt(1 - a))
        return r * c

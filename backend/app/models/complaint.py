from datetime import datetime, timezone
import enum
import uuid

from sqlalchemy import (
    String,
    Boolean,
    DateTime,
    ForeignKey,
    Enum as SQLEnum,
    Text,
    Integer,
    Float,
    JSON,
    Index,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.db.types import GUID, StringArray, EmbeddingVector


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class ComplaintStatus(str, enum.Enum):
    SUBMITTED = "submitted"
    AI_PROCESSING = "ai_processing"
    CLASSIFIED = "classified"
    ASSIGNED = "assigned"
    ACKNOWLEDGED = "acknowledged"
    IN_PROGRESS = "in_progress"
    RESOLVED = "resolved"
    CITIZEN_FEEDBACK = "citizen_feedback"
    REJECTED = "rejected"
    REASSIGNED = "reassigned"
    REOPENED = "reopened"


class ComplaintPriority(str, enum.Enum):
    CRITICAL = "critical"
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"


class Complaint(Base):
    __tablename__ = "complaints"

    id: Mapped[uuid.UUID] = mapped_column(GUID(), primary_key=True, default=uuid.uuid4)
    tracking_id: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    citizen_id: Mapped[uuid.UUID] = mapped_column(GUID(), ForeignKey("users.id"), nullable=False)
    category_id: Mapped[uuid.UUID] = mapped_column(GUID(), ForeignKey("complaint_categories.id"), nullable=False)
    department_id: Mapped[uuid.UUID | None] = mapped_column(GUID(), ForeignKey("departments.id"), nullable=True)

    title: Mapped[str] = mapped_column(String(500), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    original_description: Mapped[str] = mapped_column(Text, nullable=False)
    language: Mapped[str] = mapped_column(String(10), default="en", nullable=False)
    translated_description: Mapped[str | None] = mapped_column(Text, nullable=True)

    location_address: Mapped[str | None] = mapped_column(Text, nullable=True)
    latitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    longitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    ward: Mapped[str | None] = mapped_column(String(100), nullable=True)
    zone: Mapped[str | None] = mapped_column(String(100), nullable=True)
    image_urls: Mapped[list[str]] = mapped_column(StringArray(), default=list, nullable=False)

    priority: Mapped[ComplaintPriority] = mapped_column(
        SQLEnum(ComplaintPriority, native_enum=False, values_callable=lambda e: [m.value for m in e]),
        default=ComplaintPriority.MEDIUM,
        nullable=False,
    )
    status: Mapped[ComplaintStatus] = mapped_column(
        SQLEnum(ComplaintStatus, native_enum=False, values_callable=lambda e: [m.value for m in e]),
        default=ComplaintStatus.SUBMITTED,
        nullable=False,
    )

    # AI Classification & Semantic Embedding
    ai_classification: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    embedding: Mapped[list[float] | None] = mapped_column(EmbeddingVector(384), nullable=True)

    # Duplicate detection
    duplicate_of: Mapped[uuid.UUID | None] = mapped_column(GUID(), ForeignKey("complaints.id"), nullable=True)
    duplicate_confirmed: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    cluster_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(),
        ForeignKey("complaint_clusters.id", use_alter=True, name="fk_complaints_cluster_id"),
        nullable=True,
    )
    similarity_score: Mapped[float | None] = mapped_column(Float, nullable=True)

    # Assignment & reassignment request
    assigned_officer_id: Mapped[uuid.UUID | None] = mapped_column(GUID(), ForeignKey("users.id"), nullable=True)
    reassignment_requested: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    reassignment_reason: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Routing
    routing_confidence: Mapped[float | None] = mapped_column(Float, nullable=True)
    original_predicted_department_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("departments.id"), nullable=True
    )
    routing_corrected_by: Mapped[uuid.UUID | None] = mapped_column(GUID(), ForeignKey("users.id"), nullable=True)
    routing_correction_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    routing_corrected_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    # Rejection / Reopen
    rejection_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    reopen_reason: Mapped[str | None] = mapped_column(Text, nullable=True)

    # SLA
    sla_deadline: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    # Relationships
    citizen: Mapped["User"] = relationship("User", back_populates="complaints", foreign_keys=[citizen_id])
    category: Mapped["ComplaintCategory"] = relationship("ComplaintCategory", back_populates="complaints")
    department: Mapped["Department | None"] = relationship(
        "Department", back_populates="complaints", foreign_keys=[department_id]
    )
    assigned_officer: Mapped["User | None"] = relationship(
        "User", back_populates="assigned_complaints", foreign_keys=[assigned_officer_id]
    )
    original_predicted_department: Mapped["Department | None"] = relationship(
        "Department", foreign_keys=[original_predicted_department_id]
    )
    duplicate_complaint: Mapped["Complaint | None"] = relationship(
        "Complaint", remote_side=[id], foreign_keys=[duplicate_of]
    )
    cluster: Mapped["ComplaintCluster | None"] = relationship(
        "ComplaintCluster", back_populates="complaints", foreign_keys=[cluster_id]
    )
    history: Mapped[list["ComplaintHistory"]] = relationship(
        "ComplaintHistory", back_populates="complaint", order_by="ComplaintHistory.created_at", cascade="all, delete-orphan"
    )
    evidence: Mapped[list["ResolutionEvidence"]] = relationship(
        "ResolutionEvidence", back_populates="complaint", cascade="all, delete-orphan"
    )
    assignments: Mapped[list["Assignment"]] = relationship(
        "Assignment", back_populates="complaint", cascade="all, delete-orphan"
    )
    feedback: Mapped["Feedback | None"] = relationship(
        "Feedback", back_populates="complaint", uselist=False, cascade="all, delete-orphan"
    )

    __table_args__ = (
        Index("ix_complaints_tracking_id", "tracking_id"),
        Index("ix_complaints_citizen_id", "citizen_id"),
        Index("ix_complaints_category_id", "category_id"),
        Index("ix_complaints_department_id", "department_id"),
        Index("ix_complaints_status", "status"),
        Index("ix_complaints_priority", "priority"),
        Index("ix_complaints_assigned_officer_id", "assigned_officer_id"),
        Index("ix_complaints_created_at", "created_at"),
        Index("ix_complaints_ward", "ward"),
        Index("ix_complaints_cluster_id", "cluster_id"),
    )


class ComplaintCategory(Base):
    __tablename__ = "complaint_categories"

    id: Mapped[uuid.UUID] = mapped_column(GUID(), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    code: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    department_id: Mapped[uuid.UUID] = mapped_column(GUID(), ForeignKey("departments.id"), nullable=False)
    keywords: Mapped[list[str]] = mapped_column(StringArray(), default=list, nullable=False)
    sla_hours: Mapped[int] = mapped_column(Integer, default=72, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    # Relationships
    department: Mapped["Department"] = relationship("Department", back_populates="categories")
    complaints: Mapped[list["Complaint"]] = relationship("Complaint", back_populates="category")
    routing_rules: Mapped[list["RoutingRule"]] = relationship("RoutingRule", back_populates="category")

    __table_args__ = (
        Index("ix_complaint_categories_code", "code"),
        Index("ix_complaint_categories_department_id", "department_id"),
        Index("ix_complaint_categories_is_active", "is_active"),
    )


class Assignment(Base):
    __tablename__ = "assignments"

    id: Mapped[uuid.UUID] = mapped_column(GUID(), primary_key=True, default=uuid.uuid4)
    complaint_id: Mapped[uuid.UUID] = mapped_column(GUID(), ForeignKey("complaints.id"), nullable=False)
    officer_id: Mapped[uuid.UUID] = mapped_column(GUID(), ForeignKey("users.id"), nullable=False)
    assigned_by: Mapped[uuid.UUID] = mapped_column(GUID(), ForeignKey("users.id"), nullable=False)
    department_id: Mapped[uuid.UUID | None] = mapped_column(GUID(), ForeignKey("departments.id"), nullable=True)
    status: Mapped[str] = mapped_column(String(50), default="active", nullable=False)  # active | accepted | reassigned | completed
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    assigned_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    acknowledged_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    # Relationships
    complaint: Mapped["Complaint"] = relationship("Complaint", back_populates="assignments")
    officer: Mapped["User"] = relationship("User", foreign_keys=[officer_id])
    assigner: Mapped["User"] = relationship("User", foreign_keys=[assigned_by])
    department: Mapped["Department | None"] = relationship("Department", foreign_keys=[department_id])

    __table_args__ = (
        Index("ix_assignments_complaint_id", "complaint_id"),
        Index("ix_assignments_officer_id", "officer_id"),
        Index("ix_assignments_status", "status"),
    )


class ComplaintHistory(Base):
    __tablename__ = "complaint_history"

    id: Mapped[uuid.UUID] = mapped_column(GUID(), primary_key=True, default=uuid.uuid4)
    complaint_id: Mapped[uuid.UUID] = mapped_column(GUID(), ForeignKey("complaints.id"), nullable=False)
    changed_by: Mapped[uuid.UUID] = mapped_column(GUID(), ForeignKey("users.id"), nullable=False)
    field_changed: Mapped[str] = mapped_column(String(100), nullable=False)
    old_value: Mapped[str | None] = mapped_column(Text, nullable=True)
    new_value: Mapped[str | None] = mapped_column(Text, nullable=True)
    action: Mapped[str] = mapped_column(String(100), nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    # Relationships
    complaint: Mapped["Complaint"] = relationship("Complaint", back_populates="history")
    changed_by_user: Mapped["User"] = relationship("User", back_populates="complaint_history")

    __table_args__ = (
        Index("ix_complaint_history_complaint_id", "complaint_id"),
        Index("ix_complaint_history_changed_by", "changed_by"),
        Index("ix_complaint_history_created_at", "created_at"),
    )


class ResolutionEvidence(Base):
    __tablename__ = "resolution_evidence"

    id: Mapped[uuid.UUID] = mapped_column(GUID(), primary_key=True, default=uuid.uuid4)
    complaint_id: Mapped[uuid.UUID] = mapped_column(GUID(), ForeignKey("complaints.id"), nullable=False)
    uploaded_by: Mapped[uuid.UUID] = mapped_column(GUID(), ForeignKey("users.id"), nullable=False)
    file_url: Mapped[str] = mapped_column(String(500), nullable=False)
    file_type: Mapped[str] = mapped_column(String(100), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    # Relationships
    complaint: Mapped["Complaint"] = relationship("Complaint", back_populates="evidence")
    uploaded_by_user: Mapped["User"] = relationship("User", back_populates="resolution_evidence")

    __table_args__ = (
        Index("ix_resolution_evidence_complaint_id", "complaint_id"),
        Index("ix_resolution_evidence_uploaded_by", "uploaded_by"),
    )


class Feedback(Base):
    __tablename__ = "feedback"

    id: Mapped[uuid.UUID] = mapped_column(GUID(), primary_key=True, default=uuid.uuid4)
    complaint_id: Mapped[uuid.UUID] = mapped_column(GUID(), ForeignKey("complaints.id"), unique=True, nullable=False)
    citizen_id: Mapped[uuid.UUID] = mapped_column(GUID(), ForeignKey("users.id"), nullable=False)
    rating: Mapped[int] = mapped_column(Integer, nullable=False)
    comments: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    # Relationships
    complaint: Mapped["Complaint"] = relationship("Complaint", back_populates="feedback")
    citizen: Mapped["User"] = relationship("User", back_populates="feedback")

    __table_args__ = (
        Index("ix_feedback_complaint_id", "complaint_id"),
        Index("ix_feedback_citizen_id", "citizen_id"),
    )


class ComplaintCluster(Base):
    __tablename__ = "complaint_clusters"

    id: Mapped[uuid.UUID] = mapped_column(GUID(), primary_key=True, default=uuid.uuid4)
    representative_complaint_id: Mapped[uuid.UUID] = mapped_column(
        GUID(),
        ForeignKey("complaints.id", use_alter=True, name="fk_clusters_rep_complaint_id"),
        nullable=False,
    )
    category_id: Mapped[uuid.UUID] = mapped_column(GUID(), ForeignKey("complaint_categories.id"), nullable=False)
    department_id: Mapped[uuid.UUID | None] = mapped_column(GUID(), ForeignKey("departments.id"), nullable=True)
    complaint_count: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    location_cluster: Mapped[str | None] = mapped_column(String(255), nullable=True)
    summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    # Relationships
    representative_complaint: Mapped["Complaint"] = relationship(
        "Complaint", foreign_keys=[representative_complaint_id]
    )
    category: Mapped["ComplaintCategory"] = relationship("ComplaintCategory")
    department: Mapped["Department | None"] = relationship("Department")
    complaints: Mapped[list["Complaint"]] = relationship(
        "Complaint", back_populates="cluster", foreign_keys="Complaint.cluster_id"
    )

    __table_args__ = (
        Index("ix_complaint_clusters_category_id", "category_id"),
        Index("ix_complaint_clusters_department_id", "department_id"),
    )

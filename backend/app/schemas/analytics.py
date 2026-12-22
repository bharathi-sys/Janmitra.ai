from pydantic import BaseModel, Field, ConfigDict
from datetime import datetime
from typing import Optional, List, Dict, Any
import uuid


class DepartmentStat(BaseModel):
    department_id: uuid.UUID
    department_name: str
    count: int
    percentage: float


class CategoryStat(BaseModel):
    category_id: uuid.UUID
    category_name: str
    count: int
    percentage: float


class MonthlyTrend(BaseModel):
    month: str
    count: int
    resolved: int


class DuplicateStats(BaseModel):
    total_clusters: int
    total_duplicates: int
    duplicate_percentage: float


class RoutingStats(BaseModel):
    total_routed: int
    corrected_routings: int
    correction_rate: float


class DepartmentPerformance(BaseModel):
    department_id: uuid.UUID
    department_name: str
    total_assigned: int
    resolved: int
    overdue: int
    avg_resolution_time_hours: float
    sla_compliance_rate: float


class SLACompliance(BaseModel):
    category_id: uuid.UUID
    category_name: str
    total_complaints: int
    within_sla: int
    overdue: int
    compliance_rate: float


class AIInsight(BaseModel):
    id: uuid.UUID
    type: str
    title: str
    description: str
    severity: str
    related_department_id: Optional[uuid.UUID] = None
    related_category_id: Optional[uuid.UUID] = None
    data_points: Dict[str, Any]
    created_at: datetime


class DashboardStats(BaseModel):
    total_complaints: int
    pending_complaints: int
    in_progress_complaints: int
    resolved_complaints: int
    overdue_complaints: int
    avg_resolution_time_hours: float
    department_distribution: List[DepartmentStat]
    category_distribution: List[CategoryStat]
    monthly_trends: List[MonthlyTrend]
    duplicate_stats: DuplicateStats
    routing_stats: RoutingStats
    department_performance: List[DepartmentPerformance]
    sla_compliance: List[SLACompliance]
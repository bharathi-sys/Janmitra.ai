from pydantic import BaseModel, Field, ConfigDict
from datetime import datetime
from typing import Optional, Dict, Any
import uuid


class RoutingRuleBase(BaseModel):
    category_id: uuid.UUID
    department_id: uuid.UUID
    priority: int = 0
    conditions: Optional[Dict[str, Any]] = None


class RoutingRuleCreate(RoutingRuleBase):
    pass


class RoutingRuleUpdate(BaseModel):
    category_id: Optional[uuid.UUID] = None
    department_id: Optional[uuid.UUID] = None
    priority: Optional[int] = None
    conditions: Optional[Dict[str, Any]] = None
    is_active: Optional[bool] = None


class RoutingRuleResponse(RoutingRuleBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    is_active: bool
    created_at: datetime
    updated_at: datetime


class RoutingRuleWithDetails(RoutingRuleResponse):
    category_name: str
    category_code: str
    department_name: str
    department_code: str


class RoutingCorrection(BaseModel):
    complaint_id: uuid.UUID
    correct_department_id: uuid.UUID
    reason: str = Field(..., min_length=10)
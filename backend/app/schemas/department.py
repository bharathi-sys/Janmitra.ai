from pydantic import BaseModel, EmailStr, Field, ConfigDict
from datetime import datetime
from typing import Optional, List
import uuid


class DepartmentBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    code: str = Field(..., min_length=1, max_length=50)
    description: Optional[str] = None
    contact_email: EmailStr
    contact_phone: Optional[str] = Field(None, max_length=20)
    address: Optional[str] = None


class DepartmentCreate(DepartmentBase):
    head_officer_id: Optional[uuid.UUID] = None


class DepartmentUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None
    head_officer_id: Optional[uuid.UUID] = None
    contact_email: Optional[EmailStr] = None
    contact_phone: Optional[str] = Field(None, max_length=20)
    address: Optional[str] = None
    is_active: Optional[bool] = None


class DepartmentResponse(DepartmentBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    head_officer_id: Optional[uuid.UUID]
    is_active: bool
    created_at: datetime
    updated_at: datetime


class DepartmentWithStats(DepartmentResponse):
    complaint_count: int = 0
    officer_count: int = 0
    resolved_count: int = 0
    overdue_count: int = 0
    avg_resolution_hours: float = 0.0
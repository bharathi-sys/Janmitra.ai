from pydantic import BaseModel, Field, ConfigDict
from datetime import datetime
from typing import Optional, List
import uuid


class CategoryBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    code: str = Field(..., min_length=1, max_length=50)
    description: Optional[str] = None
    department_id: uuid.UUID
    keywords: List[str] = []
    sla_hours: int = Field(default=72, ge=1)


class CategoryCreate(CategoryBase):
    pass


class CategoryUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None
    department_id: Optional[uuid.UUID] = None
    keywords: Optional[List[str]] = None
    sla_hours: Optional[int] = Field(None, ge=1)
    is_active: Optional[bool] = None


class CategoryResponse(CategoryBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    is_active: bool
    created_at: datetime
    updated_at: datetime


class CategoryWithDepartment(CategoryResponse):
    department_name: str
    department_code: str
    complaint_count: int = 0
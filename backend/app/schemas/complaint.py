from pydantic import BaseModel, Field, ConfigDict, HttpUrl
from datetime import datetime
from typing import Optional, List, Dict, Any
import uuid
from app.models.complaint import ComplaintStatus, ComplaintPriority


class AIClassificationBase(BaseModel):
    category: str
    department: str
    priority: ComplaintPriority
    keywords: List[str] = []
    problem_description: str
    location: Optional[str] = None
    urgency: str
    confidence: float = Field(..., ge=0, le=1)
    reasoning: str


class AIClassificationResponse(AIClassificationBase):
    pass


class ComplaintBase(BaseModel):
    title: str = Field(..., min_length=5, max_length=500)
    description: str = Field(..., min_length=10)
    original_description: str = Field(..., min_length=10)
    language: str = Field(default="en", max_length=10)
    location_address: Optional[str] = None
    latitude: Optional[float] = Field(None, ge=-90, le=90)
    longitude: Optional[float] = Field(None, ge=-180, le=180)
    ward: Optional[str] = Field(None, max_length=100)
    zone: Optional[str] = Field(None, max_length=100)


class ComplaintCreate(ComplaintBase):
    category_id: uuid.UUID
    translated_description: Optional[str] = None


class ComplaintUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=5, max_length=500)
    description: Optional[str] = Field(None, min_length=10)
    location_address: Optional[str] = None
    latitude: Optional[float] = Field(None, ge=-90, le=90)
    longitude: Optional[float] = Field(None, ge=-180, le=180)
    ward: Optional[str] = Field(None, max_length=100)
    zone: Optional[str] = Field(None, max_length=100)
    priority: Optional[ComplaintPriority] = None


class ComplaintStatusUpdate(BaseModel):
    status: ComplaintStatus
    notes: Optional[str] = None


class ComplaintAssign(BaseModel):
    officer_id: uuid.UUID
    notes: Optional[str] = None


class ComplaintReassign(BaseModel):
    officer_id: uuid.UUID
    reason: str = Field(..., min_length=10)
    notes: Optional[str] = None


class ComplaintNote(BaseModel):
    notes: str = Field(..., min_length=1)
    action: str = Field(default="note_added")


class ComplaintEvidence(BaseModel):
    file_url: HttpUrl
    file_type: str
    description: Optional[str] = None


class ComplaintFeedback(BaseModel):
    rating: int = Field(..., ge=1, le=5)
    comments: Optional[str] = None


class ComplaintDuplicate(BaseModel):
    complaint_id: uuid.UUID
    similarity_score: float = Field(..., ge=0, le=1)
    confirmed: bool


class ComplaintResponse(ComplaintBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    tracking_id: str
    citizen_id: uuid.UUID
    category_id: uuid.UUID
    department_id: Optional[uuid.UUID]
    translated_description: Optional[str]
    priority: ComplaintPriority
    status: ComplaintStatus
    ai_classification: Optional[Dict[str, Any]]
    duplicate_of: Optional[uuid.UUID]
    cluster_id: Optional[uuid.UUID]
    similarity_score: Optional[float]
    assigned_officer_id: Optional[uuid.UUID]
    routing_confidence: Optional[float]
    original_predicted_department_id: Optional[uuid.UUID]
    routing_corrected_by: Optional[uuid.UUID]
    routing_correction_reason: Optional[str]
    routing_corrected_at: Optional[datetime]
    sla_deadline: Optional[datetime]
    resolved_at: Optional[datetime]
    created_at: datetime
    updated_at: datetime


class ComplaintListResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    tracking_id: str
    title: str
    description: str
    priority: ComplaintPriority
    status: ComplaintStatus
    category_name: Optional[str] = None
    department_name: Optional[str] = None
    citizen_name: Optional[str] = None
    assigned_officer_name: Optional[str] = None
    ward: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    sla_deadline: Optional[datetime]


class ComplaintTracking(BaseModel):
    tracking_id: str
    title: str
    status: ComplaintStatus
    priority: ComplaintPriority
    category: str
    department: str
    submitted_at: datetime
    estimated_resolution: Optional[datetime]
    history: List[Dict[str, Any]]
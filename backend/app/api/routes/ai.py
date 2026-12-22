from typing import Optional
import uuid

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.base import get_db
from app.services.ai_pipeline import ai_pipeline

router = APIRouter(prefix="/ai", tags=["AI Intelligence Engine"])


class TextPayload(BaseModel):
    text: str = Field(..., min_length=2)
    language: Optional[str] = None


class TranslatePayload(BaseModel):
    text: str = Field(..., min_length=1)
    target_language: str = "en"
    source_language: Optional[str] = None


class LocationInput(BaseModel):
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    ward: Optional[str] = None


class DuplicateSearchPayload(BaseModel):
    text: str = Field(..., min_length=3)
    category_id: Optional[uuid.UUID] = None
    location: Optional[LocationInput] = None


class AnalyzePayload(BaseModel):
    title: Optional[str] = ""
    description: str = Field(..., min_length=5)
    preferred_language: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    ward: Optional[str] = None


@router.post("/detect-language")
async def detect_language(payload: TextPayload):
    lang, conf = ai_pipeline.language_detector.detect(payload.text)
    return {
        "language": lang,
        "language_name": ai_pipeline.language_detector.get_language_name(lang),
        "confidence": conf,
        "detailed": [
            {"language": code, "confidence": prob}
            for code, prob in ai_pipeline.language_detector.detect_detailed(payload.text)
        ],
    }


@router.post("/translate")
async def translate_text(payload: TranslatePayload):
    translated, provider, fallback = await ai_pipeline.translation_service.translate_with_meta(
        payload.text, target_language=payload.target_language, source_language=payload.source_language
    )
    return {
        "original_text": payload.text,
        "translated_text": translated,
        "target_language": payload.target_language,
        "provider": provider,
        "fallback_mode": fallback,
    }


@router.post("/classify")
async def classify_text(payload: TextPayload):
    lang = payload.language or ai_pipeline.language_detector.detect(payload.text)[0]
    translated = payload.text
    if lang != "en":
        translated, _, _ = await ai_pipeline.translation_service.translate_with_meta(payload.text, "en", lang)
    res = await ai_pipeline.classifier.classify_async(translated, language=lang)
    return {
        "category": res.category,
        "department": res.department,
        "priority": res.priority,
        "keywords": res.keywords,
        "problem_description": res.problem_description,
        "location": res.location,
        "urgency": res.urgency,
        "confidence": res.confidence,
        "reasoning": res.reasoning,
        "priority_explanation": res.priority_explanation,
        "requires_human_review": res.requires_human_review,
        "provider": res.provider,
        "fallback_mode": res.fallback_mode,
        "detected_language": lang,
        "translated_text": translated,
    }


@router.post("/embedding")
async def compute_embedding(payload: TextPayload):
    emb = await ai_pipeline.embedding_service.get_embedding_async(payload.text)
    return {
        "embedding": emb,
        "dimension": len(emb),
        "provider": ai_pipeline.embedding_service.provider,
        "fallback_mode": ai_pipeline.embedding_service.fallback_mode,
    }


@router.post("/find-duplicates")
async def find_duplicates(payload: DuplicateSearchPayload, db: AsyncSession = Depends(get_db)):
    lang, _ = ai_pipeline.language_detector.detect(payload.text)
    query_text = payload.text
    if lang != "en":
        query_text, _, _ = await ai_pipeline.translation_service.translate_with_meta(payload.text, "en", lang)
    matches = await ai_pipeline.duplicate_detector.find_duplicates(
        db=db,
        text=query_text,
        category_id=payload.category_id,
        latitude=payload.location.latitude if payload.location else None,
        longitude=payload.location.longitude if payload.location else None,
        ward=payload.location.ward if payload.location else None,
        limit=8,
    )
    return [
        {
            "id": str(m.complaint_id),
            "complaint_id": str(m.complaint_id),
            "tracking_id": m.tracking_id,
            "title": m.title,
            "description": m.description,
            "similarity_score": m.similarity_score,
            "semantic_score": m.semantic_score,
            "category_name": m.category,
            "department_name": m.department,
            "ward": m.ward,
            "distance_km": m.distance_km,
            "created_at": m.created_at,
            "status": m.status,
            "cluster_id": str(m.cluster_id) if m.cluster_id else None,
        }
        for m in matches
    ]


@router.post("/analyze")
async def analyze_full_pipeline(payload: AnalyzePayload, db: AsyncSession = Depends(get_db)):
    """Run full non-destructive AI pipeline preview (language → translate → classify → duplicates → routing → priority)."""
    out = await ai_pipeline.process(
        db=db,
        title=payload.title or "",
        description=payload.description,
        preferred_language=payload.preferred_language,
        latitude=payload.latitude,
        longitude=payload.longitude,
        ward=payload.ward,
    )
    meta = out.to_metadata_dict()
    meta["category_id"] = str(out.category_id) if out.category_id else None
    meta["department_id"] = str(out.department_id) if out.department_id else None
    meta["original_text"] = out.original_text
    meta["duplicates"] = [
        {
            "complaint_id": str(m.complaint_id),
            "tracking_id": m.tracking_id,
            "title": m.title,
            "similarity_score": m.similarity_score,
            "semantic_score": m.semantic_score,
            "ward": m.ward,
            "distance_km": m.distance_km,
            "status": m.status,
            "created_at": m.created_at,
        }
        for m in out.duplicates
    ]
    return meta

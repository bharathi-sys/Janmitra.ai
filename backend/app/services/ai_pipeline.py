from dataclasses import dataclass, field
from typing import Optional, List, Dict, Any
import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.ml.language_detection import LanguageDetector
from app.ml.translation import TranslationService
from app.ml.classification import ComplaintClassifier, ClassificationResult
from app.ml.embeddings import EmbeddingService
from app.ml.duplicate_detection import DuplicateDetector, DuplicateMatch
from app.ml.routing import RoutingEngine, RoutingResult
from app.models.complaint import ComplaintCategory
from app.models.department import Department


@dataclass
class AIPipelineOutput:
    language: str
    language_name: str
    language_confidence: float
    original_text: str
    translated_text: str
    translation_provider: str
    translation_fallback: bool
    classification: ClassificationResult
    category_id: Optional[uuid.UUID]
    department_id: Optional[uuid.UUID]
    routing: RoutingResult
    embedding: List[float]
    embedding_provider: str
    duplicates: List[DuplicateMatch] = field(default_factory=list)
    fallback_mode: bool = True

    def to_metadata_dict(self) -> Dict[str, Any]:
        return {
            "category": self.classification.category,
            "department": self.routing.department_name or self.classification.department,
            "predicted_department": self.classification.department,
            "priority": self.classification.priority,
            "keywords": self.classification.keywords,
            "problem_description": self.classification.problem_description,
            "location": self.classification.location,
            "urgency": self.classification.urgency,
            "confidence": self.classification.confidence,
            "reasoning": self.classification.reasoning,
            "priority_explanation": self.classification.priority_explanation,
            "requires_human_review": self.classification.requires_human_review,
            "detected_language": self.language,
            "language_name": self.language_name,
            "language_confidence": self.language_confidence,
            "translated_text": self.translated_text,
            "routing_confidence": self.routing.confidence,
            "routing_reasoning": self.routing.reasoning,
            "routing_rule_id": str(self.routing.rule_id) if self.routing.rule_id else None,
            "duplicate_count": len(self.duplicates),
            "providers": {
                "translation": self.translation_provider,
                "classification": self.classification.provider,
                "embedding": self.embedding_provider,
            },
            "fallback_mode": self.fallback_mode,
        }


class AIPipeline:
    """Orchestrates the full 6-step JanMitra AI grievance intelligence pipeline."""

    def __init__(self):
        self.language_detector = LanguageDetector(confidence_threshold=settings.LANGUAGE_DETECTION_THRESHOLD)
        self.translation_service = TranslationService()
        self.classifier = ComplaintClassifier(confidence_threshold=settings.CLASSIFICATION_CONFIDENCE_THRESHOLD)
        self.embedding_service = EmbeddingService(model_name=settings.EMBEDDING_MODEL)
        self.duplicate_detector = DuplicateDetector(
            embedding_service=self.embedding_service,
            similarity_threshold=settings.DUPLICATE_SIMILARITY_THRESHOLD,
        )
        self.routing_engine = RoutingEngine()

    async def process(
        self,
        db: AsyncSession,
        title: str,
        description: str,
        preferred_language: Optional[str] = None,
        category_id_override: Optional[uuid.UUID] = None,
        latitude: Optional[float] = None,
        longitude: Optional[float] = None,
        ward: Optional[str] = None,
        exclude_complaint_id: Optional[uuid.UUID] = None,
    ) -> AIPipelineOutput:
        combined_text = f"{title}. {description}".strip() if title and title not in description else description.strip()

        # STEP 1: Language Detection (preserve original text!)
        detected_lang, lang_conf = self.language_detector.detect(combined_text)
        # Honor non-English script detection strongly; fall back to user's preference when ambiguous
        if detected_lang == "en" and preferred_language and preferred_language != "en" and lang_conf < 0.7:
            detected_lang = preferred_language
        lang_name = self.language_detector.get_language_name(detected_lang)

        # STEP 2: Language Normalization (translate to English for NLP processing)
        if detected_lang != "en":
            translated_text, trans_provider, trans_fallback = await self.translation_service.translate_with_meta(
                combined_text, target_language="en", source_language=detected_lang
            )
            translated_desc, _, _ = await self.translation_service.translate_with_meta(
                description, target_language="en", source_language=detected_lang
            )
        else:
            translated_text = combined_text
            translated_desc = description
            trans_provider = "passthrough"
            trans_fallback = False

        # STEP 3 (initial pass): Classification
        classification = await self.classifier.classify_async(translated_text, language=detected_lang)

        # Resolve category & AI-predicted department against DB records
        matched_category = await self._resolve_category(db, classification.category, category_id_override)
        if matched_category:
            # Keep category label aligned with DB when user explicitly overrode or matched
            if category_id_override:
                classification.category = matched_category.name
        predicted_dept = await self._resolve_department(db, classification.department)
        predicted_dept_id = predicted_dept.id if predicted_dept else (matched_category.department_id if matched_category else None)

        # STEP 4: Embeddings & Semantic Duplicate Detection
        embedding = await self.embedding_service.get_embedding_async(translated_text)
        duplicates: List[DuplicateMatch] = []
        if matched_category:
            duplicates = await self.duplicate_detector.find_duplicates(
                db=db,
                text=translated_text,
                category_id=matched_category.id,
                latitude=latitude,
                longitude=longitude,
                ward=ward,
                exclude_complaint_id=exclude_complaint_id,
                query_embedding=embedding,
                limit=8,
            )

        # STEP 6 (re-score priority with duplicate volume context!)
        if duplicates:
            classification = await self.classifier.classify_async(
                translated_text,
                language=detected_lang,
                duplicate_count=len(duplicates),
            )
            if matched_category and category_id_override:
                classification.category = matched_category.name

        # STEP 5: Intelligent Configurable Routing
        if matched_category:
            routing = await self.routing_engine.route_complaint(
                db=db,
                category_id=matched_category.id,
                ai_predicted_department_id=predicted_dept_id,
                priority=classification.priority,
                keywords=classification.keywords,
                ward=ward,
            )
        else:
            routing = RoutingResult(
                department_id=predicted_dept_id,
                department_name=predicted_dept.name if predicted_dept else classification.department,
                confidence=0.65,
                reasoning="Routed based on AI classification (no matching category row found)",
            )

        overall_fallback = bool(
            trans_fallback or classification.fallback_mode or self.embedding_service.fallback_mode
        )

        return AIPipelineOutput(
            language=detected_lang,
            language_name=lang_name,
            language_confidence=lang_conf,
            original_text=description,
            translated_text=translated_desc,
            translation_provider=trans_provider,
            translation_fallback=trans_fallback,
            classification=classification,
            category_id=matched_category.id if matched_category else None,
            department_id=routing.department_id,
            routing=routing,
            embedding=embedding,
            embedding_provider=self.embedding_service.provider,
            duplicates=duplicates,
            fallback_mode=overall_fallback,
        )

    async def _resolve_category(
        self,
        db: AsyncSession,
        predicted_name: str,
        override_id: Optional[uuid.UUID] = None,
    ) -> Optional[ComplaintCategory]:
        if override_id:
            cat = (
                await db.execute(select(ComplaintCategory).where(ComplaintCategory.id == override_id))
            ).scalars().first()
            if cat:
                return cat
        # Exact or case-insensitive match
        all_cats = list((await db.execute(select(ComplaintCategory).where(ComplaintCategory.is_active == True))).scalars().all())
        if not all_cats:
            return None
        pred_lower = predicted_name.lower()
        for c in all_cats:
            if c.name.lower() == pred_lower:
                return c
        for c in all_cats:
            if pred_lower.split()[0] in c.name.lower() or c.name.lower().split()[0] in pred_lower:
                return c
        return all_cats[0]

    async def _resolve_department(self, db: AsyncSession, predicted_name: str) -> Optional[Department]:
        all_depts = list((await db.execute(select(Department).where(Department.is_active == True))).scalars().all())
        if not all_depts:
            return None
        pred_lower = predicted_name.lower()
        for d in all_depts:
            if d.name.lower() == pred_lower:
                return d
        for d in all_depts:
            if pred_lower.split()[0] in d.name.lower() or d.name.lower().split()[0] in pred_lower:
                return d
        return all_depts[0]


# Shared singleton instance
ai_pipeline = AIPipeline()

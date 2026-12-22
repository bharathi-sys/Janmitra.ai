from dataclasses import dataclass, field
from typing import List, Optional, Dict, Any
import json
import logging
import re

import httpx

from app.core.config import settings
from app.ml.priority import PriorityDetector

logger = logging.getLogger(__name__)


@dataclass
class ClassificationResult:
    category: str
    department: str
    priority: str
    keywords: List[str]
    problem_description: str
    location: Optional[str]
    urgency: str
    confidence: float
    reasoning: str
    priority_explanation: str = ""
    requires_human_review: bool = False
    provider: str = "local-nlp-classifier"
    fallback_mode: bool = True
    extra_factors: List[str] = field(default_factory=list)


class ComplaintClassifier:
    def __init__(self, confidence_threshold: float = 0.65):
        self.confidence_threshold = confidence_threshold
        self.priority_detector = PriorityDetector()
        self._init_keyword_mappings()

    def _init_keyword_mappings(self):
        self.category_keywords: Dict[str, Dict[str, Any]] = {
            "Water Supply": {
                "keywords": [
                    "water", "supply", "shortage", "pipe", "pipeline", "leak", "leakage", "tap",
                    "drinking", "contamination", "contaminated", "water pressure", "no water",
                    "valve", "water meter", "burst", "tanker", "borewell", "potable",
                ],
                "weight": 1.15,
                "department": "Water Department",
                "priority_keywords": {
                    "critical": ["contamination", "contaminated", "poison", "chemical", "sewage mixing"],
                    "high": ["no water", "shortage", "burst", "major leak", "three days", "days"],
                    "medium": ["leak", "low pressure", "quality", "taste", "color"],
                    "low": ["drip", "minor leak", "meter reading"],
                },
            },
            "Roads & Infrastructure": {
                "keywords": [
                    "road", "pothole", "potholes", "crack", "cracks", "asphalt", "tar", "street",
                    "lane", "highway", "bridge", "flyover", "speed breaker", "manhole", "uneven",
                    "damaged road", "broken road", "road repair", "footpath", "pavement", "accident",
                    "road is damaged", "severely damaged",
                ],
                "weight": 1.15,
                "department": "Roads Department",
                "priority_keywords": {
                    "critical": ["bridge collapse", "sinkhole", "major accident"],
                    "high": ["large pothole", "large potholes", "deep crack", "severely damaged", "main road", "highway", "accident"],
                    "medium": ["pothole", "potholes", "crack", "uneven", "speed breaker"],
                    "low": ["minor crack", "patch work", "resurfacing"],
                },
            },
            "Sanitation & Waste": {
                "keywords": [
                    "garbage", "waste", "trash", "rubbish", "dump", "collection", "bin", "bins",
                    "overflow", "overflowing", "litter", "cleanliness", "sweeping", "foul smell",
                    "stink", "hygiene", "sanitation", "filth", "compost", "dead animal", "dirty",
                ],
                "weight": 1.1,
                "department": "Sanitation Department",
                "priority_keywords": {
                    "critical": ["toxic waste", "hazardous", "epidemic", "biomedical"],
                    "high": ["garbage not collected", "overflowing", "dead animal", "pile"],
                    "medium": ["irregular collection", "litter", "bin missing", "sweeping"],
                    "low": ["extra bin", "recycling", "composting"],
                },
            },
            "Street Lighting": {
                "keywords": [
                    "streetlight", "streetlights", "street light", "street lights", "lamp",
                    "lighting", "dark", "bulb", "pole", "flicker", "flickering", "not working",
                    "broken light", "led light", "high mast",
                ],
                "weight": 1.25,
                "department": "Electrical Department",
                "priority_keywords": {
                    "critical": ["accident due to dark", "highway lights"],
                    "high": ["multiple lights", "dark", "women safety", "safety"],
                    "medium": ["single light", "flickering", "dim"],
                    "low": ["new light", "upgrade"],
                },
            },
            "Drainage & Flooding": {
                "keywords": [
                    "drain", "drainage", "flood", "flooding", "waterlogging", "stormwater",
                    "culvert", "nallah", "canal", "rain water", "rainwater", "stagnant",
                    "mosquito", "breeding", "sewage", "sewer", "overflow", "clog", "blockage", "blocked",
                ],
                "weight": 1.2,
                "department": "Public Works Department",
                "priority_keywords": {
                    "critical": ["house flooding", "sewage overflow", "building collapse"],
                    "high": ["road flooding", "waterlogging", "blocked", "sewage"],
                    "medium": ["slow drainage", "stagnant", "mosquito"],
                    "low": ["drain cleaning", "cover missing"],
                },
            },
            "Healthcare": {
                "keywords": [
                    "hospital", "clinic", "doctor", "doctors", "nurse", "medicine", "medicines",
                    "ambulance", "treatment", "phc", "primary health", "vaccination", "maternity",
                    "dengue", "malaria", "fever", "ward boy", "medical", "emergency ward",
                ],
                "weight": 1.25,
                "department": "Health Department",
                "priority_keywords": {
                    "critical": ["medical emergency", "death", "negligence", "epidemic"],
                    "high": ["no doctor", "medicine shortage", "ambulance", "ward closed"],
                    "medium": ["long wait", "unclean", "equipment"],
                    "low": ["new facility", "timing change", "suggestion"],
                },
            },
            "Electricity": {
                "keywords": [
                    "electricity", "power", "current", "voltage", "transformer", "outage",
                    "connection", "disconnection", "fluctuation", "load shedding", "wire",
                    "cable", "sparking", "short circuit", "meter", "bill", "blackout",
                ],
                "weight": 1.15,
                "department": "Electricity Department",
                "priority_keywords": {
                    "critical": ["electrocution", "fire", "sparking wire", "transformer blast"],
                    "high": ["power outage", "no electricity", "voltage fluctuation", "blackout"],
                    "medium": ["frequent tripping", "high bill", "meter issue"],
                    "low": ["bill correction", "tariff", "subsidy"],
                },
            },
            "Public Transport": {
                "keywords": [
                    "bus", "bus stop", "route", "schedule", "driver", "conductor", "fare",
                    "ticket", "pass", "auto", "rickshaw", "metro", "train", "station",
                    "shelter", "overcrowding", "transport",
                ],
                "weight": 1.2,
                "department": "Transport Department",
                "priority_keywords": {
                    "critical": ["crash", "rash driving", "drunk driver"],
                    "high": ["bus not coming", "route cancelled", "overcrowding"],
                    "medium": ["late bus", "fare", "stop missing", "shelter"],
                    "low": ["new route", "schedule change", "ac bus"],
                },
            },
        }

    def classify(
        self,
        text: str,
        language: str = "en",
        duplicate_count: int = 0,
    ) -> ClassificationResult:
        """Classify a complaint using weighted NLP keyword/phrase matching + explainable priority scoring."""
        text_lower = (text or "").lower()

        best_category = "Water Supply"
        best_department = "Water Department"
        best_score = 0.0
        second_score = 0.0
        matched_keywords: List[str] = []

        scores = []
        for category, data in self.category_keywords.items():
            score = 0.0
            cat_matches: List[str] = []
            for kw in data["keywords"]:
                kw_lower = kw.lower()
                # Whole word boundary for short words to prevent false matches (e.g., 'tar' in 'start')
                if " " in kw_lower or len(kw_lower) >= 6:
                    hit = kw_lower in text_lower
                else:
                    hit = re.search(rf"\b{re.escape(kw_lower)}\b", text_lower) is not None
                if hit:
                    weight = 1.6 if " " in kw_lower else 1.0
                    score += weight * data.get("weight", 1.0)
                    cat_matches.append(kw)
            scores.append((score, category, data["department"], cat_matches))

        scores.sort(key=lambda x: x[0], reverse=True)
        if scores and scores[0][0] > 0:
            best_score, best_category, best_department, matched_keywords = scores[0]
            second_score = scores[1][0] if len(scores) > 1 else 0.0
        else:
            best_category = "Roads & Infrastructure"
            best_department = "Public Works Department"
            best_score = 0.0
            matched_keywords = []

        # Hint priority from matched category
        hint_priority = None
        cat_priority_map = self.category_keywords.get(best_category, {}).get("priority_keywords", {})
        for lvl in ["critical", "high", "medium", "low"]:
            if any(kw.lower() in text_lower for kw in cat_priority_map.get(lvl, [])):
                hint_priority = lvl
                break

        priority_res = self.priority_detector.detect(
            text=text,
            category=best_category,
            duplicate_count=duplicate_count,
            category_priority_hint=hint_priority,
        )

        location = self._extract_location(text)
        problem_desc = self._generate_problem_description(text)

        # Calibrated confidence score reflecting signal strength and margin over runner-up
        if best_score <= 0:
            confidence = 0.42
        else:
            margin = (best_score - second_score) / max(best_score, 1.0)
            confidence = min(0.96, 0.56 + min(best_score, 6.0) * 0.055 + margin * 0.14)
        confidence = round(confidence, 3)

        kw_summary = ", ".join(matched_keywords[:6]) if matched_keywords else "contextual fallback"
        reasoning = (
            f"Classified as '{best_category}' → '{best_department}' (matched: {kw_summary}); "
            f"Priority '{priority_res.priority}' ({priority_res.urgency}): {priority_res.explanation}"
        )

        return ClassificationResult(
            category=best_category,
            department=best_department,
            priority=priority_res.priority,
            keywords=matched_keywords[:10],
            problem_description=problem_desc,
            location=location,
            urgency=priority_res.urgency,
            confidence=confidence,
            reasoning=reasoning,
            priority_explanation=priority_res.explanation,
            requires_human_review=priority_res.requires_human_review,
            provider="local-nlp-classifier",
            fallback_mode=True,
            extra_factors=priority_res.factors,
        )

    async def classify_async(
        self,
        text: str,
        language: str = "en",
        duplicate_count: int = 0,
    ) -> ClassificationResult:
        """Optionally calls OpenAI LLM when USE_LLM_CLASSIFICATION=True and OPENAI_API_KEY is configured, else local NLP."""
        if settings.USE_LLM_CLASSIFICATION and settings.OPENAI_API_KEY:
            try:
                llm_res = await self._classify_with_openai(text, language, duplicate_count)
                if llm_res is not None:
                    return llm_res
            except Exception as e:
                logger.warning("LLM classification failed, falling back to local NLP: %s", e)

        return self.classify(text, language=language, duplicate_count=duplicate_count)

    async def _classify_with_openai(
        self,
        text: str,
        language: str,
        duplicate_count: int,
    ) -> Optional[ClassificationResult]:
        categories = list(self.category_keywords.keys())
        prompt = (
            "Classify this municipal citizen grievance and respond ONLY with valid JSON having keys: "
            "category (one of " + ", ".join(categories) + "), department, priority (critical|high|medium|low), "
            "keywords (list of up to 6 strings), problem_description, location (or null), "
            "urgency (Immediate|Urgent|Normal|Low), confidence (0-1 float), reasoning.\n\n"
            f"Complaint ({language}): {text}"
        )
        async with httpx.AsyncClient(timeout=12.0) as client:
            resp = await client.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {settings.OPENAI_API_KEY}"},
                json={
                    "model": settings.OPENAI_MODEL,
                    "messages": [{"role": "user", "content": prompt}],
                    "response_format": {"type": "json_object"},
                    "temperature": 0.1,
                },
            )
            if resp.status_code != 200:
                return None
            content = resp.json()["choices"][0]["message"]["content"]
            parsed = json.loads(content)
            cat = parsed.get("category", "Roads & Infrastructure")
            if cat not in self.category_keywords:
                cat = self.classify(text).category
            priority_res = self.priority_detector.detect(
                text=text,
                category=cat,
                duplicate_count=duplicate_count,
                category_priority_hint=parsed.get("priority"),
            )
            return ClassificationResult(
                category=cat,
                department=parsed.get("department") or self.category_keywords[cat]["department"],
                priority=priority_res.priority,
                keywords=list(parsed.get("keywords", []))[:8],
                problem_description=parsed.get("problem_description") or self._generate_problem_description(text),
                location=parsed.get("location") or self._extract_location(text),
                urgency=priority_res.urgency,
                confidence=round(float(parsed.get("confidence", 0.88)), 3),
                reasoning=parsed.get("reasoning", "Classified via configured LLM provider"),
                priority_explanation=priority_res.explanation,
                requires_human_review=priority_res.requires_human_review,
                provider=f"openai:{settings.OPENAI_MODEL}",
                fallback_mode=False,
                extra_factors=priority_res.factors,
            )

    def _extract_location(self, text: str) -> Optional[str]:
        patterns = [
            r"\b(ward\s*(?:no\.?|number)?\s*\d+)\b",
            r"\b(zone\s*(?:no\.?|number)?\s*[A-Za-z0-9]+)\b",
            r"\b(?:in|at|near|around|on)\s+([A-Z][a-zA-Z0-9]+(?:\s+[A-Z][a-zA-Z0-9]+){0,2})",
            r"\b([A-Za-z]+\s+(?:nagar|colony|layout|enclave|road|street|avenue))\b",
        ]
        for pattern in patterns:
            match = re.search(pattern, text, re.IGNORECASE)
            if match:
                val = match.group(1).strip(" .,")
                if len(val) >= 3 and val.lower() not in {"our area", "our colony", "the road", "this area", "the street"}:
                    return val
        return None

    def _generate_problem_description(self, text: str) -> str:
        clean = re.sub(r"\s+", " ", (text or "").strip())
        sentences = re.split(r"(?<=[.!?])\s+", clean)
        summary = " ".join(sentences[:2]) if len(sentences) > 2 else clean
        return summary[:240] + ("..." if len(summary) > 240 else "")
